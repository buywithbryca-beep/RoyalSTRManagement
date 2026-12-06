import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import type { ManagerResult } from "./model";

export const EXISTING_OPS_ORIGIN = "https://gshyqoxhlzlcscvpecah.supabase.co";
export interface OpsManagerIdentity { id: string; name: string; isTest: boolean }
export function inspectOpsClientInputs(env: Record<string, unknown>): ManagerResult<{ url: string; key: string }> {
  const url = String(env.VITE_SUPABASE_URL ?? "").trim();
  const key = String(env.VITE_SUPABASE_PUBLISHABLE_KEY ?? "").trim();
  try {
    const parsed = new URL(url);
    if (parsed.origin !== EXISTING_OPS_ORIGIN || parsed.username || parsed.password || parsed.search || parsed.hash || parsed.pathname !== "/") throw new Error();
  } catch {
    return { ok: false, code: "validation", error: "The existing OPS project URL must be configured at build time. Practice Mode is still available." };
  }
  if (!/^sb_publishable_[A-Za-z0-9_-]+$/.test(key)) return { ok: false, code: "validation", error: "The existing OPS publishable client key must be configured at build time. No server key is accepted." };
  return { ok: true, value: { url: EXISTING_OPS_ORIGIN, key } };
}
let client: SupabaseClient | null = null;
/** Called only by the lazy, explicitly entered OPS portal. Never from Practice Mode. */
export function getExplicitOpsClient(): ManagerResult<SupabaseClient> {
  const inputs = inspectOpsClientInputs(import.meta.env);
  if (!inputs.ok) return inputs;
  if (!client) client = createClient(inputs.value.url, inputs.value.key, {
    global: { fetch: (input, options) => fetch(input, { ...options, cache: "no-store" }) },
    auth: { persistSession: true, autoRefreshToken: false, detectSessionInUrl: false, storageKey: "royalclean.ops.auth.v1" },
  });
  return { ok: true, value: client };
}
/** The server user, fresh profile and Postgres admin check all have to agree. */
export async function readOpsManagerIdentity(api: SupabaseClient): Promise<ManagerResult<OpsManagerIdentity>> {
  try {
    const user = await api.auth.getUser();
    if (user.error || !user.data.user) return { ok: false, code: "auth", error: "Sign in with your existing OPS account. The current session could not be verified." };
    const profile = await api.from("profiles").select("id,full_name,role,active,must_change_password,is_test").eq("id", user.data.user.id).single();
    if (profile.error || !profile.data) return { ok: false, code: "auth", error: "Your existing OPS profile could not be verified. Reconnect and try again." };
    if (profile.data.id !== user.data.user.id || profile.data.role !== "admin" || profile.data.active !== true) return { ok: false, code: "auth", error: "This manager workspace requires an active existing OPS administrator. Cleaner accounts do not grant manager access." };
    if (profile.data.must_change_password) return { ok: false, code: "auth", error: "Your existing OPS account requires a password change. Choose a new password on TenOuttaTen at /reset-password, then continue with the same account. No reset email was requested." };
    const admin = await api.rpc("is_admin");
    if (admin.error || admin.data !== true) return { ok: false, code: "auth", error: "OPS did not confirm administrator permission. No manager records were loaded." };
    return { ok: true, value: { id: profile.data.id, name: profile.data.full_name || "OPS administrator", isTest: profile.data.is_test === true } };
  } catch {
    return { ok: false, code: "auth", error: "OPS could not verify your account. Check your connection and retry. Cached roles are not used for access." };
  }
}
