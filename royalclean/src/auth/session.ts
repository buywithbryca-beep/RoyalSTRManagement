import type { Session, SupabaseClient } from "@supabase/supabase-js";

/** Who is signed in, from one tot_whoami call (migration 0103). operator = an admin or TENouttaTEN open access. */
export type Who = {
  id: string; name: string; role: "admin" | "cleaner"; active: boolean; must_change_password: boolean;
  is_test: boolean; open: boolean; admin: boolean; operator: boolean;
};

// One identity check per access token, shared by every screen (was up to 27 sequential checks per screen).
const cache = new Map<string, { at: number; who: Promise<Who | null> }>();
const TTL = 5 * 60_000;

export async function whoami(api: SupabaseClient, session?: Session | null): Promise<Who | null> {
  const current = session ?? (await api.auth.getSession()).data.session;
  if (!current?.access_token || (current.expires_at !== undefined && current.expires_at * 1000 <= Date.now())) return null;
  const hit = cache.get(current.access_token);
  if (hit && Date.now() - hit.at < TTL) return hit.who;
  const who: Promise<Who | null> = Promise.resolve(api.rpc("tot_whoami")).then(({ data, error }) => (error || !data ? null : (data as Who)));
  cache.set(current.access_token, { at: Date.now(), who });
  who.then((value) => { if (!value) cache.delete(current.access_token); });
  return who;
}

export function forgetIdentity() { cache.clear(); }

const opening = new WeakMap<SupabaseClient, Promise<Who>>();

/** Keeps any signed-in active account (cleaner or admin). With no account, opens TENouttaTEN open access
 *  (a non-admin identity scoped to TENouttaTEN, migration 0103). Login is optional until Bryan enforces it. */
export function ensureAccess(api: SupabaseClient): Promise<Who> {
  const active = opening.get(api);
  if (active) return active;
  const attempt = (async () => {
    const existing = await whoami(api);
    if (existing?.active) return existing;
    const { data, error } = await api.functions.invoke("test-login", { body: { action: "tenouttaten_open" } });
    if (error || data?.error || typeof data?.token_hash !== "string") throw new Error(data?.error || "TENouttaTEN could not be opened. Please retry.");
    const verified = await api.auth.verifyOtp({ token_hash: data.token_hash, type: "magiclink" });
    if (verified.error || !verified.data.session) throw new Error("TENouttaTEN could not be opened. Please retry.");
    const who = await whoami(api, verified.data.session);
    if (!who?.active) throw new Error("TENouttaTEN could not be opened. Please retry.");
    return who;
  })().finally(() => opening.delete(api));
  opening.set(api, attempt);
  return attempt;
}

export async function signInWithPassword(api: SupabaseClient, email: string, password: string): Promise<Who> {
  forgetIdentity();
  const result = await api.auth.signInWithPassword({ email: email.trim(), password });
  if (result.error || !result.data.session) throw new Error("Sign in failed. Check your email and password.");
  const who = await whoami(api, result.data.session);
  if (!who?.active) { await api.auth.signOut({ scope: "local" }); throw new Error("This account is not active. Ask your manager."); }
  return who;
}

export async function signOut(api: SupabaseClient) {
  forgetIdentity();
  await api.auth.signOut({ scope: "local" });
}
