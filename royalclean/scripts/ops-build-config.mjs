export const EXISTING_OPS_ORIGIN = "https://gshyqoxhlzlcscvpecah.supabase.co";

function jwtRole(value) {
  const parts = value.split(".");
  if (parts.length !== 3) return null;
  try {
    return JSON.parse(Buffer.from(parts[1], "base64url").toString("utf8")).role ?? null;
  } catch {
    return null;
  }
}

/** Offline format/target guard only. Never validates credentials or calls OPS. */
export function inspectOpsBuildConfiguration(env = {}) {
  const errors = [];
  const mode = String(env.VITE_OPS_MODE ?? "practice").trim() || "practice";
  const url = String(env.VITE_SUPABASE_URL ?? "").trim();
  const key = String(env.VITE_SUPABASE_PUBLISHABLE_KEY ?? "").trim();

  for (const [name, raw] of Object.entries(env)) {
    if (!name.startsWith("VITE_") || raw == null || String(raw).trim() === "") continue;
    const value = String(raw).trim();
    const privilegedName = /(?:SERVICE_ROLE|SECRET|PASSWORD|PRIVATE_KEY|HOSPITABLE_TOKEN|TWILIO_AUTH_TOKEN|ACCESS_TOKEN)/i.test(name);
    if (privilegedName || value.startsWith("sb_secret_") || jwtRole(value) === "service_role") {
      errors.push(`${name}: server credentials must never be public Vite build inputs.`);
    }
  }

  if (mode !== "practice") {
    errors.push("VITE_OPS_MODE: keep practice as the default. Explicit authenticated OPS manager reads use a separate entry; live cleaner writes still require verified contracts and test identities.");
  }
  if (url) {
    try {
      const parsed = new URL(url);
      if (parsed.origin !== EXISTING_OPS_ORIGIN || parsed.username || parsed.password ||
          parsed.search || parsed.hash || parsed.pathname !== "/") {
        errors.push("VITE_SUPABASE_URL: use the existing approved OPS HTTPS origin only, without credentials, query or endpoint paths.");
      }
    } catch {
      errors.push("VITE_SUPABASE_URL: invalid URL.");
    }
  }
  if (key && !/^sb_publishable_[A-Za-z0-9_-]+$/.test(key)) {
    errors.push("VITE_SUPABASE_PUBLISHABLE_KEY: provide an existing sb_publishable_ key, never a legacy JWT, secret or service role key. Do not rotate existing keys for this preparation.");
  }
  if (key && !url) errors.push("VITE_SUPABASE_URL: required when staging a publishable key.");

  return Object.freeze({
    ok: errors.length === 0,
    mode: "practice",
    connected: false,
    publicInputs: url && key ? "staged" : url ? "url_only" : "absent",
    errors: Object.freeze(errors),
    message: "Practice remains local. Configured public inputs permit separately entered existing-account manager reads, never automatic authorization or live synchronization.",
  });
}
