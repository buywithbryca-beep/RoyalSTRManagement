// Portable Supabase/Deno code. No Manus runtime or external package dependency.
export type ContactPayload = {
  name: string;
  email: string;
  phone: string;
  message: string;
  smsConsent?: boolean;
  consent: boolean;
  city?: string;
  stage?: string;
};
export type ContactEnvironment = (name: string) => string | undefined;
export const requestIdPattern =
  /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
export function validateSeton(
  input: unknown
): { requestId: string; payload: ContactPayload } | null {
  if (!input || typeof input !== "object" || Array.isArray(input)) return null;
  const x = input as Record<string, unknown>;
  if (
    Object.keys(x).some(
      k =>
        ![
          "requestId",
          "name",
          "email",
          "phone",
          "message",
          "consent",
          "smsConsent",
          "website",
        ].includes(k)
    )
  )
    return null;
  const field = (k: string, max: number, required = false) =>
    typeof x[k] === "string" &&
    (x[k] as string).trim().length <= max &&
    (!required || !!(x[k] as string).trim())
      ? (x[k] as string).trim()
      : null;
  const name = field("name", 100, true),
    email = field("email", 254, true)?.toLowerCase(),
    phone = field("phone", 40),
    message = field("message", 3000, true);
  if (
    !name ||
    !email ||
    !message ||
    phone === null ||
    !/^[^\s@<>\r\n]+@[^\s@<>\r\n]+\.[^\s@<>\r\n]+$/.test(email) ||
    /[\r\n\x00-\x1f]/.test(name) ||
    (phone !== "" &&
      (!/^[+\d().\s-]+$/.test(phone) ||
        phone.replace(/\D/g, "").length < 7 ||
        phone.replace(/\D/g, "").length > 15)) ||
    x.consent !== true ||
    typeof x.smsConsent !== "boolean" ||
    (x.smsConsent && !phone) ||
    x.website !== "" ||
    typeof x.requestId !== "string" ||
    !requestIdPattern.test(x.requestId)
  )
    return null;
  return {
    requestId: x.requestId,
    payload: {
      name,
      email,
      phone,
      message,
      consent: true,
      smsConsent: x.smsConsent,
    },
  };
}
export async function limitedBody(req: Request): Promise<string> {
  const reader = req.body?.getReader();
  if (!reader) throw Error("invalid");
  let bytes = 0,
    text = "";
  const decoder = new TextDecoder();
  while (true) {
    const part = await reader.read();
    if (part.done) break;
    bytes += part.value.byteLength;
    if (bytes > 24576) {
      await reader.cancel();
      throw Error("too_large");
    }
    text += decoder.decode(part.value, { stream: true });
  }
  return text + decoder.decode();
}
export async function hmac(secret: string, label: string, value: string) {
  const key = await crypto.subtle.importKey(
    "raw",
    new TextEncoder().encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"]
  );
  const bytes = await crypto.subtle.sign(
    "HMAC",
    key,
    new TextEncoder().encode(label + "\0" + value)
  );
  return [...new Uint8Array(bytes)]
    .map(x => x.toString(16).padStart(2, "0"))
    .join("");
}
export function notificationText(
  source: "seton" | "company",
  payload: ContactPayload,
  requestId: string,
  createdAt: string
) {
  return [
    source === "seton"
      ? "New Seton Social enquiry"
      : "New RoyalSTR company/property enquiry",
    "",
    `Name: ${payload.name}`,
    `Email: ${payload.email}`,
    `Phone: ${payload.phone || "Not provided"}`,
    ...(source === "company"
      ? [
          `Property city/area: ${payload.city}`,
          `Hosting stage: ${payload.stage}`,
        ]
      : [
          `SMS follow-up permission: ${payload.smsConsent ? "Yes, visitor opted in" : "No SMS permission given"}`,
          "Automated SMS is not enabled.",
        ]),
    "",
    "Message:",
    payload.message || "(No message supplied)",
    "",
    "Contact permission: visitor agreed to a response about this enquiry.",
    `Source: ${source === "seton" ? "https://premiumstays.vip/seton-social" : "RoyalSTR company enquiry form"}`,
    `Submitted: ${createdAt}`,
    `Reference: ${requestId}`,
    "Use Reply to respond directly to the visitor.",
  ].join("\n");
}
export function createMailService(
  env: ContactEnvironment,
  fetcher: typeof fetch = fetch
) {
  async function rpc(name: string, args: unknown) {
    const url = env("SUPABASE_URL"),
      key = env("SUPABASE_SERVICE_ROLE_KEY");
    if (!url || !key) throw Error("configuration");
    const res = await fetcher(url + "/rest/v1/rpc/" + name, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        apikey: key,
        Authorization: "Bearer " + key,
      },
      body: JSON.stringify(args),
      signal: AbortSignal.timeout(10000),
    });
    if (!res.ok) throw Error("database");
    return res.status === 204 ? null : await res.json();
  }
  async function deliver(
    source: "seton" | "company",
    req: Request,
    payload: ContactPayload,
    requestId: string
  ) {
    const apiKey = env("ROYALSTR_RESEND_API_KEY"),
      secret = env("ROYALSTR_CONTACT_HASH_SECRET");
    if (!apiKey || !secret)
      return { ok: false, code: "unavailable", status: 503 };
    const hash = await hmac(secret, "payload-v1", JSON.stringify(payload));
    let claim: any;
    if (source === "seton") {
      // The IP is HMAC-hashed and never stored raw. Public Origin/key checks are not authentication.
      const ip = (req.headers.get("x-forwarded-for") || "")
        .split(",")[0]
        .trim();
      claim = await rpc("seton_contact_claim", {
        p_request_id: requestId,
        p_payload: payload,
        p_payload_hash: hash,
        p_email_hash: await hmac(secret, "email", payload.email),
        p_ip_hash: ip ? await hmac(secret, "ip", ip) : "",
      });
    } else {
      claim = await rpc("royal_str_claim_lead_email", {
        p_request_id: requestId,
        p_payload_hash: hash,
      });
    }
    if (!claim?.ok)
      return {
        ok: false,
        code: claim?.code || "unavailable",
        status:
          claim?.code === "rate_limited"
            ? 429
            : claim?.code === "conflict"
              ? 409
              : 503,
      };
    if (claim.state === "accepted") return { ok: true, status: 200 };
    const finish = async (
      state: string,
      id: string | null,
      error: string | null
    ) => {
      try {
        await rpc(
          source === "seton"
            ? "seton_contact_finish"
            : "royal_str_finish_lead_email",
          {
            p_request_id: requestId,
            p_state: state,
            p_provider_id: id,
            p_error_code: error,
          }
        );
      } catch {
        console.error("RoyalSTR notification audit update unavailable");
      }
    };
    try {
      const response = await fetcher("https://api.resend.com/emails", {
        method: "POST",
        headers: {
          Authorization: "Bearer " + apiKey,
          "Content-Type": "application/json",
          "Idempotency-Key": `royalstr-${source}-${requestId}`,
        },
        body: JSON.stringify({
          from:
            env("ROYALSTR_CONTACT_FROM") ||
            "RoyalSTR <enquiries@mail.royalstr.ca>",
          to: [env("ROYALSTR_CONTACT_TO") || "tenouttaten.ca@gmail.com"],
          reply_to: payload.email,
          subject:
            source === "seton"
              ? "New Seton Social enquiry | RoyalSTR"
              : "New property enquiry | RoyalSTR",
          text: notificationText(source, payload, requestId, claim.createdAt),
          tags: [
            {
              name: "source",
              value: source === "seton" ? "seton-social" : "royalstr-company",
            },
          ],
        }),
        signal: AbortSignal.timeout(12000),
      });
      const data = await response.json().catch(() => null);
      if (!response.ok || typeof data?.id !== "string") {
        await finish("failed", null, "provider_" + response.status);
        return { ok: false, code: "email_unconfirmed", status: 503 };
      }
      await finish("accepted", data.id, null);
      return { ok: true, status: 200 }; // Provider accepted the message; inbox delivery is checked separately.
    } catch {
      await finish("failed", null, "provider_unconfirmed");
      return { ok: false, code: "email_unconfirmed", status: 503 };
    }
  }
  return { deliver, rpc };
}
export function createSetonHandler(
  env: ContactEnvironment,
  fetcher: typeof fetch = fetch
) {
  const service = createMailService(env, fetcher);
  return async (req: Request): Promise<Response> => {
    const origin = req.headers.get("origin") || "";
    const allowed = (
      env("ROYALSTR_CONTACT_ALLOWED_ORIGINS") ||
      "https://premiumstays.vip,https://www.premiumstays.vip"
    )
      .split(",")
      .map(s => s.trim())
      .filter(Boolean);
    const permitted = !origin || allowed.includes(origin);
    const headers: Record<string, string> = {
      "Content-Type": "application/json",
      "Cache-Control": "no-store",
      "X-Content-Type-Options": "nosniff",
      "Access-Control-Allow-Methods": "POST, OPTIONS",
      "Access-Control-Allow-Headers": "content-type, apikey",
      Vary: "Origin",
    };
    if (origin && permitted) headers["Access-Control-Allow-Origin"] = origin;
    const json = (data: unknown, status = 200) =>
      new Response(JSON.stringify(data), {
        status,
        headers:
          status === 429 ? { ...headers, "Retry-After": "900" } : headers,
      });
    if (!permitted) return json({ ok: false, code: "forbidden" }, 403);
    if (req.method === "OPTIONS")
      return new Response(null, { status: 204, headers });
    if (req.method !== "POST")
      return json({ ok: false, code: "method_not_allowed" }, 405);
    let publicKeys: string[] = [];
    try {
      publicKeys = Object.values(
        JSON.parse(env("SUPABASE_PUBLISHABLE_KEYS") || "{}")
      );
    } catch {}
    if (env("SUPABASE_ANON_KEY")) publicKeys.push(env("SUPABASE_ANON_KEY")!);
    if (!publicKeys.length)
      return json({ ok: false, code: "unavailable" }, 503);
    if (!publicKeys.includes(req.headers.get("apikey") || ""))
      return json({ ok: false, code: "unauthorized" }, 401);
    if (
      !(req.headers.get("content-type") || "")
        .toLowerCase()
        .startsWith("application/json")
    )
      return json({ ok: false, code: "invalid" }, 415);
    let value: unknown;
    try {
      value = JSON.parse(await limitedBody(req));
    } catch (e) {
      return json(
        { ok: false, code: e instanceof Error ? e.message : "invalid" },
        e instanceof Error && e.message === "too_large" ? 413 : 400
      );
    }
    const submission = validateSeton(value);
    if (!submission) return json({ ok: false, code: "invalid" }, 422);
    try {
      const result = await service.deliver(
        "seton",
        req,
        submission.payload,
        submission.requestId
      );
      return json(
        { ok: result.ok, ...(!result.ok ? { code: result.code } : {}) },
        result.status
      );
    } catch {
      console.error("Seton contact service unavailable");
      return json({ ok: false, code: "unavailable" }, 503);
    }
  };
}
