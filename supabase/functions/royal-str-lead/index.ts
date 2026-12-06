// Independently deployable Supabase Edge Function. No external packages.
// Service credentials remain in the Supabase runtime; never in the HTML.
import { createMailService } from "../_shared/contact-email.ts";
const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Cache-Control": "no-store",
  "Content-Type": "application/json",
  "X-Content-Type-Options": "nosniff",
};
function json(data: unknown, status = 200, extra: Record<string, string> = {}) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { ...cors, ...extra },
  });
}
const maxBytes = 24 * 1024;
async function readBody(req: Request): Promise<string> {
  const reader = req.body?.getReader();
  if (!reader) throw new Error("empty");
  const decoder = new TextDecoder();
  let bytes = 0,
    text = "";
  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    bytes += value.byteLength;
    if (bytes > maxBytes) {
      await reader.cancel();
      throw new Error("too_large");
    }
    text += decoder.decode(value, { stream: true });
  }
  return text + decoder.decode();
}
async function hmac(secret: string, label: string, value: string) {
  const key = await crypto.subtle.importKey(
    "raw",
    new TextEncoder().encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"]
  );
  const result = await crypto.subtle.sign(
    "HMAC",
    key,
    new TextEncoder().encode(label + "\0" + value)
  );
  return Array.from(new Uint8Array(result), byte =>
    byte.toString(16).padStart(2, "0")
  ).join("");
}
Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS")
    return new Response(null, { status: 204, headers: cors });
  if (req.method !== "POST")
    return json({ ok: false, code: "method_not_allowed" }, 405);
  const publicKey = Deno.env.get("ROYAL_STR_PUBLIC_KEY");
  const projectUrl = Deno.env.get("SUPABASE_URL");
  const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  const hashSecret = Deno.env.get("ROYAL_STR_HASH_SECRET");
  if (!publicKey || !projectUrl || !serviceKey || !hashSecret)
    return json({ ok: false, code: "unavailable" }, 503);
  // A public project key is routing/abuse friction, not visitor authentication.
  if (req.headers.get("apikey") !== publicKey)
    return json({ ok: false, code: "unauthorized" }, 401);
  if (
    !(req.headers.get("content-type") || "")
      .toLowerCase()
      .startsWith("application/json")
  )
    return json({ ok: false, code: "invalid" }, 415);
  if (Number(req.headers.get("content-length") || 0) > maxBytes)
    return json({ ok: false, code: "too_large" }, 413);
  let input: Record<string, unknown>;
  try {
    const parsed = JSON.parse(await readBody(req));
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed))
      return json({ ok: false, code: "invalid" }, 422);
    input = parsed;
  } catch (error) {
    return json(
      {
        ok: false,
        code:
          error instanceof Error && error.message === "too_large"
            ? "too_large"
            : "invalid",
      },
      error instanceof Error && error.message === "too_large" ? 413 : 400
    );
  }
  const allowed = new Set([
    "requestId",
    "name",
    "email",
    "phone",
    "city",
    "stage",
    "message",
    "consent",
    "website",
  ]);
  if (Object.keys(input).some(key => !allowed.has(key)))
    return json({ ok: false, code: "invalid" }, 422);
  const field = (key: string, max: number, required = false) => {
    const value = input[key];
    if (typeof value !== "string") return null;
    const clean = value.trim();
    return clean.length <= max && (!required || clean.length > 0)
      ? clean
      : null;
  };
  const name = field("name", 100, true),
    email = field("email", 254, true)?.toLowerCase() ?? null;
  const phone = field("phone", 40),
    city = field("city", 120, true),
    message = field("message", 3000);
  const stage = input.stage,
    requestId = input.requestId;
  if (
    name === null ||
    email === null ||
    phone === null ||
    city === null ||
    message === null ||
    !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) ||
    typeof stage !== "string" ||
    !["exploring", "preparing", "hosting", "buying"].includes(stage) ||
    input.consent !== true ||
    input.website !== "" ||
    typeof requestId !== "string" ||
    !/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(
      requestId
    )
  ) {
    return json({ ok: false, code: "invalid" }, 422);
  }
  const payload = { name, email, phone, city, stage, message, consent: true };
  try {
    const response = await fetch(
      projectUrl + "/rest/v1/rpc/royal_str_submit_lead",
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          apikey: serviceKey,
          Authorization: "Bearer " + serviceKey,
        },
        body: JSON.stringify({
          p_request_id: requestId,
          p_payload: payload,
          p_email_hash: await hmac(hashSecret, "email", email),
          p_payload_hash: await hmac(
            hashSecret,
            "payload-v1",
            JSON.stringify(payload)
          ),
        }),
        signal: AbortSignal.timeout(12000),
      }
    );
    if (!response.ok) {
      console.error(
        "Royal STR lead database operation failed",
        response.status
      );
      return json({ ok: false, code: "unavailable" }, 503);
    }
    const result = await response.json();
    if (result?.ok === true) {
      const mail = createMailService(name => Deno.env.get(name));
      const sent = await mail.deliver("company", req, payload, requestId);
      return json(
        { ok: sent.ok, ...(!sent.ok ? { code: sent.code } : {}) },
        sent.status
      );
    }
    if (result?.code === "rate_limited")
      return json({ ok: false, code: "rate_limited" }, 429, {
        "Retry-After": "900",
      });
    if (result?.code === "conflict")
      return json({ ok: false, code: "conflict" }, 409);
    return json({ ok: false, code: "invalid" }, 422);
  } catch {
    console.error("Royal STR lead service unavailable");
    return json({ ok: false, code: "unavailable" }, 503);
  }
});
