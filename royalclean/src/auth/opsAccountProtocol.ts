import type { SupabaseClient } from "@supabase/supabase-js";

/** Root code is the native personal-link protocol, NOT a Supabase PKCE code. */
export type OpsAccountEntry =
  | { kind: "personal"; code: string }
  | { kind: "recovery"; protocol: "fragment"; accessToken: string; refreshToken: string }
  | { kind: "recovery"; protocol: "pkce"; code: string }
  | { kind: "password" }
  | { kind: "none" }
  | { kind: "invalid" };

const authKeys = new Set(["code", "type", "access_token", "refresh_token", "token_hash", "token", "error", "error_code", "error_description", "expires_in", "expires_at", "token_type", "provider_token", "provider_refresh_token"]);
const opaque = (value: string, min: number, max: number) => value.length >= min && value.length <= max && /^[\x21-\x7e]+$/.test(value);
const invalid = (): OpsAccountEntry => ({ kind: "invalid" });

/** Pure, fail-closed parsing. Never return provider errors or redirect destinations. */
export function parseOpsAccountEntry(url: URL): OpsAccountEntry {
  const query = url.searchParams;
  const fragment = new URLSearchParams(url.hash.slice(1));
  const reset = url.pathname === "/reset-password";
  // Manager pages never receive sign in links; their own ?type= (Reports) is not an auth key there (Dec 6, 2026).
  if (url.pathname.startsWith("/clean/ops/") && !url.hash && ![...query.keys()].some((key) => authKeys.has(key.toLowerCase()) && key.toLowerCase() !== "type")) return { kind: "none" };
  const relevant = reset || [...query.keys(), ...fragment.keys()].some((key) => authKeys.has(key.toLowerCase()));
  if (!relevant) return { kind: "none" };
  if (!/^https?:$/.test(url.protocol) || url.username || url.password) return invalid();
  if (/%(?![\da-f]{2})/i.test(url.search + url.hash)) return invalid();
  for (const params of [query, fragment]) {
    const seen = new Set<string>();
    for (const [key, value] of params) {
      if (seen.has(key.toLowerCase()) || key !== key.toLowerCase() || value.includes("\ufffd")) return invalid();
      seen.add(key.toLowerCase());
    }
  }
  if (!reset) {
    if (!["/", "/clean", "/clean/", "/sign-in"].includes(url.pathname)) return invalid();
    if ([...query.keys()].length !== 1 || !query.has("code") || url.hash) return invalid();
    const code = query.get("code")!;
    return opaque(code, 16, 64) ? { kind: "personal", code } : invalid();
  }
  if (!url.search && !url.hash) return { kind: "password" };
  if (query.size && fragment.size) return invalid();
  if (query.size) {
    const code = query.get("code") ?? "";
    return query.size === 1 && opaque(code, 16, 2048) && !url.hash ? { kind: "recovery", protocol: "pkce", code } : invalid();
  }
  const allowed = new Set(["type", "access_token", "refresh_token", "expires_in", "expires_at", "token_type"]);
  if ([...fragment.keys()].some((key) => !allowed.has(key)) || fragment.get("type") !== "recovery") return invalid();
  for (const name of ["expires_in", "expires_at"]) {
    if (fragment.has(name) && !/^\d{1,16}$/.test(fragment.get(name)!)) return invalid();
  }
  if (fragment.has("token_type") && fragment.get("token_type") !== "bearer") return invalid();
  const accessToken = fragment.get("access_token") ?? "";
  const refreshToken = fragment.get("refresh_token") ?? "";
  return opaque(accessToken, 1, 16384) && opaque(refreshToken, 1, 16384)
    ? { kind: "recovery", protocol: "fragment", accessToken, refreshToken } : invalid();
}

export interface OpsEntryIdentity {
  id: string;
  role: "admin" | "cleaner";
  mustChangePassword: boolean;
}
const VERIFY_ERROR = "Your active OPS account could not be verified. Check your connection and sign in again if needed.";
const LINK_ERROR = "This link could not be used. It may be invalid, revoked, or no longer usable. Retry or ask your manager for a new link.";
const SYNC_ERROR = "Your password was saved, but OPS account setup is not yet confirmed. Retry account synchronization; do not enter the password again.";

/** No cached profile, email match, directory card, or client-supplied role grants access. */
export async function readOpsEntryIdentity(api: SupabaseClient, expectedId?: string): Promise<OpsEntryIdentity> {
  const user = await api.auth.getUser();
  const session = await api.auth.getSession();
  const id = user.data.user?.id;
  if (user.error || session.error || !id || session.data.session?.user.id !== id || (expectedId && expectedId !== id)) throw new Error(VERIFY_ERROR);
  const profile = await api.from("profiles").select("id,role,active,must_change_password").eq("id", id).limit(1).maybeSingle();
  const row = profile.data;
  if (profile.error || !row || row.id !== id || row.active !== true || !["admin", "cleaner"].includes(row.role) || typeof row.must_change_password !== "boolean") throw new Error(VERIFY_ERROR);
  // Detect an account change while the fresh profile was being read.
  const latest = await api.auth.getSession();
  if (latest.error || latest.data.session?.user.id !== id) throw new Error(VERIFY_ERROR);
  return { id, role: row.role, mustChangePassword: row.must_change_password };
}

export interface OpsEntryState {
  phase: "loading" | "confirm" | "password" | "sync" | "ready" | "error" | "invalid" | "none";
  busy: boolean;
  message: string;
  switchingAccount: boolean;
}
export interface OpsEntryOptions {
  /** Called synchronously before ANY credential exchange or outgoing navigation. */
  requestNavigation?: () => boolean;
  /** Remove credentials from the current URL before the first SDK request. Must not navigate. */
  scrubUrl?: () => void;
}

/** One controller per entry. start() is idempotent under React StrictMode/remounts.
 * Explicit retries may resend an unsuccessful exchange; successful exchanges only recheck identity.
 * Credential strings exist only in memory and the SDK's existing session storage contract.
 */
export function createOpsAccountEntry(api: SupabaseClient, initialEntry: OpsAccountEntry, options: OpsEntryOptions = {}) {
  let entry = initialEntry;
  let state: OpsEntryState = { phase: "loading", busy: false, message: "", switchingAccount: false };
  let identity: OpsEntryIdentity | null = null;
  let confirmedSessionId: string | undefined;
  let exchanged = false;
  let attemptedExchange = false;
  let authChanged = false;
  let authWriteConfirmed = false;
  let scrubbed = initialEntry.kind === "none";
  let started: Promise<void> | null = null;
  let operation: Promise<void> | null = null;
  const listeners = new Set<() => void>();
  const publish = (patch: Partial<OpsEntryState>) => {
    state = { ...state, ...patch };
    listeners.forEach((listener) => listener());
  };
  const guarded = () => {
    if (options.requestNavigation && !options.requestNavigation()) {
      publish({ message: "Your current work was kept. Finish or save it before continuing." });
      return false;
    }
    return true;
  };
  const exclusive = (work: () => Promise<void>): Promise<void> => {
    if (operation) return operation;
    publish({ busy: true, message: "" });
    // Defer so even synchronous guard/SDK failures cannot leave the lock occupied.
    operation = Promise.resolve().then(work).catch(() => {
      publish({ phase: authChanged ? "sync" : "error", message: authChanged ? SYNC_ERROR : VERIFY_ERROR });
    }).finally(() => { operation = null; publish({ busy: false }); });
    return operation;
  };
  const verify = async () => {
    identity = await readOpsEntryIdentity(api, identity?.id);
    const passwordRequired = entry.kind === "password" || entry.kind === "recovery" || identity.mustChangePassword;
    publish({ phase: passwordRequired && !authChanged ? "password" : "ready", message: "" });
  };
  const open = async () => {
    if (entry.kind === "invalid") { publish({ phase: "invalid", message: "This account link is not valid. Open the original link or sign in normally." }); return; }
    if (entry.kind === "none") { publish({ phase: "none" }); return; }
    if (entry.kind === "password" || exchanged) { await verify(); return; }
    // No automatic replay, even if an unsuccessful exchange consumed a recovery code.
    if (attemptedExchange) { publish({ phase: "error", message: LINK_ERROR }); return; }
    const local = await api.auth.getSession();
    if (local.error) throw new Error();
    const currentId = local.data.session?.user.id;
    if (currentId && currentId !== confirmedSessionId) {
      publish({ phase: "confirm", switchingAccount: true, message: "An OPS account is already signed in on this device. Continue only if you want this link to replace that sign-in." });
      return;
    }
    if (!guarded()) { publish({ phase: "confirm", switchingAccount: !!currentId }); return; }
    attemptedExchange = true;
    try {
      let result;
      if (entry.kind === "personal") {
        const response = await api.functions.invoke("link-login", { body: { code: entry.code } });
        if (response.error || typeof response.data?.token_hash !== "string" || !opaque(response.data.token_hash, 1, 16384)) throw new Error();
        result = await api.auth.verifyOtp({ token_hash: response.data.token_hash, type: "magiclink" });
      } else if (entry.protocol === "fragment") {
        result = await api.auth.setSession({ access_token: entry.accessToken, refresh_token: entry.refreshToken });
      } else {
        result = await api.auth.exchangeCodeForSession(entry.code);
      }
      if (result.error || !result.data.session?.user.id || result.data.user?.id !== result.data.session.user.id) throw new Error();
      identity = { id: result.data.session.user.id, role: "cleaner", mustChangePassword: true };
      exchanged = true;
      // Drop link secrets once consumed; preserve only why a password form is required.
      entry = entry.kind === "recovery" ? { kind: "password" } : { kind: "none" };
      await verify();
    } catch {
      publish({ phase: "error", message: exchanged ? VERIFY_ERROR : LINK_ERROR });
    }
  };
  const sync = async () => {
    if (!authChanged || !identity) return;
    if (!authWriteConfirmed) { publish({ phase: "sync", message: SYNC_ERROR }); return; }
    try {
      await readOpsEntryIdentity(api, identity.id);
      const result = await api.rpc("password_changed");
      if (result.error) throw new Error();
      identity = await readOpsEntryIdentity(api, identity.id);
      if (identity.mustChangePassword) throw new Error();
      publish({ phase: "ready", message: "" });
    } catch { publish({ phase: "sync", message: SYNC_ERROR }); }
  };
  return {
    getSnapshot: () => state,
    subscribe(listener: () => void) { listeners.add(listener); return () => { listeners.delete(listener); }; },
    start(): Promise<void> {
      if (!started) started = exclusive(async () => {
        // Failure to scrub must fail closed BEFORE SDK calls.
        if (!scrubbed) { options.scrubUrl?.(); scrubbed = true; }
        await open();
      });
      return started;
    },
    retry(): Promise<void> {
      return exclusive(async () => {
        if (!scrubbed) { options.scrubUrl?.(); scrubbed = true; }
        if (authChanged) await sync();
        else if (exchanged) await verify();
        else { attemptedExchange = false; await open(); }
      });
    },
    confirmSwitch(): Promise<void> {
      return exclusive(async () => {
        if (state.phase !== "confirm") return;
        const local = await api.auth.getSession();
        if (local.error) throw new Error();
        confirmedSessionId = local.data.session?.user.id;
        await open();
      });
    },
    savePassword(password: string, confirmation: string): Promise<void> {
      return exclusive(async () => {
        if (authChanged) { await sync(); return; }
        if (state.phase !== "password" || !identity) return;
        if (password.length < 8 || password !== confirmation) {
          publish({ message: password.length < 8 ? "Please use at least 8 characters." : "The two passwords do not match." });
          return;
        }
        try {
          await readOpsEntryIdentity(api, identity.id);
          const result = await api.auth.updateUser({ password });
          if (result.error) {
            publish({ message: "Your password was not saved. Check the password requirements; OPS may require you to sign in again before changing it." });
            return;
          }
          // A confirmed auth write must NEVER be retried just because profile sync failed.
          authChanged = true;
          publish({ phase: "sync", message: SYNC_ERROR });
          authWriteConfirmed = result.data.user?.id === identity.id;
          if (!authWriteConfirmed) return;
          await sync();
        } catch { publish({ phase: authChanged ? "sync" : "password", message: authChanged ? SYNC_ERROR : VERIFY_ERROR }); }
      });
    },
    async complete(): Promise<"/clean/ops" | "/" | null> {
      if (operation || state.phase !== "ready" || !identity || !guarded()) return null;
      let path: "/clean/ops" | "/" | null = null;
      await exclusive(async () => {
        identity = await readOpsEntryIdentity(api, identity!.id);
        if (identity.mustChangePassword) { publish({ phase: authChanged ? "sync" : "password", message: authChanged ? SYNC_ERROR : "Choose your own password to continue." }); return; }
        path = identity.role === "admin" ? "/clean/ops" : "/";
      });
      return path;
    },
  };
}
