import { whoami } from "../auth/session";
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
/** Manager access: an admin or TENouttaTEN open access, from the one cached identity check. */
export async function readOpsManagerIdentity(api: SupabaseClient): Promise<ManagerResult<OpsManagerIdentity>> {
  try {
    const who = await whoami(api);
    if (!who) return { ok: false, code: "auth", error: "Open TENouttaTEN again to continue." };
    if (!who.operator) return { ok: false, code: "auth", error: "This account does not have Manager access." };
    if (who.must_change_password) return { ok: false, code: "auth", error: "Choose a new password at /reset-password, then continue." };
    return { ok: true, value: { id: who.id, name: who.name, isTest: who.is_test } };
  } catch {
    return { ok: false, code: "auth", error: "Your account could not be checked. Check your connection and retry." };
  }
}
