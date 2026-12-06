import { describe, expect, it, vi } from "vitest";
import {
  createSetonHandler,
  createMailService,
  notificationText,
  validateSeton,
} from "./contact-email";
const id = "12345678-1234-4234-8234-123456789abc";
const valid = {
  requestId: id,
  name: "Test Visitor",
  email: "visitor@example.com",
  phone: "+1 403 555 0123",
  message: "Test enquiry",
  consent: true,
  smsConsent: true,
  website: "",
};
const vars: Record<string, string> = {
  SUPABASE_URL: "https://project.supabase.co",
  SUPABASE_SERVICE_ROLE_KEY: "server-only-test",
  SUPABASE_PUBLISHABLE_KEYS: JSON.stringify({ default: "public-test" }),
  ROYALSTR_RESEND_API_KEY: "sending-test",
  ROYALSTR_CONTACT_HASH_SECRET: "test-secret",
};
const env = (key: string) => vars[key];
const request = (data: unknown = valid, origin = "https://premiumstays.vip") =>
  new Request("https://project.supabase.co/functions/v1/seton-contact", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      apikey: "public-test",
      origin,
    },
    body: JSON.stringify(data),
  });
function network(
  options: {
    providerStatus?: number;
    claim?: unknown;
    throwMail?: boolean;
  } = {}
) {
  return vi.fn(async (url: any, init: any) => {
    if (
      String(url).endsWith("/seton_contact_claim") ||
      String(url).endsWith("/royal_str_claim_lead_email")
    )
      return Response.json(
        options.claim ?? {
          ok: true,
          state: "sending",
          createdAt: "2026-12-06T14:00:00+00:00",
        }
      );
    if (
      String(url).includes("_finish") ||
      String(url).includes("finish_lead_email")
    )
      return new Response(null, { status: 204 });
    if (String(url) === "https://api.resend.com/emails") {
      if (options.throwMail) throw Error("timeout");
      return Response.json(
        options.providerStatus ? { error: "test" } : { id: "provider-test" },
        { status: options.providerStatus ?? 200 }
      );
    }
    throw Error("Unexpected fetch " + url);
  });
}
describe("Seton enquiry validation", () => {
  it("normalizes email and trims entered values", () => {
    expect(
      validateSeton({
        ...valid,
        email: " Visitor@Example.com ",
        name: " Test Visitor ",
      })
    ).toMatchObject({
      payload: { name: "Test Visitor", email: "visitor@example.com" },
    });
  });
  it.each([
    { name: " " },
    { message: " " },
    { email: "bad" },
    { email: "a\nb@example.com" },
    { phone: "not-a-number" },
    { phone: "123" },
    { phone: "", smsConsent: true },
    { consent: false },
    { smsConsent: "yes" },
    { website: "spam.example" },
    { requestId: "no-uuid" },
    { name: "x".repeat(101) },
    { message: "x".repeat(3001) },
    { to: "attacker@example.com" },
  ])("rejects invalid or injected fields %o", change =>
    expect(validateSeton({ ...valid, ...change })).toBeNull()
  );
  it("accepts optional absent phone when no SMS permission is given", () =>
    expect(
      validateSeton({ ...valid, phone: "", smsConsent: false })
    ).not.toBeNull());
});
describe("Seton public endpoint", () => {
  it("sends to the fixed Gmail with visitor Reply-To, phone and consent and stable idempotency", async () => {
    const fetcher = network();
    const response = await createSetonHandler(
      env,
      fetcher as typeof fetch
    )(request());
    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ ok: true });
    const [url, init] = fetcher.mock.calls.find(
      ([url]) => String(url) === "https://api.resend.com/emails"
    )!;
    const body = JSON.parse(init.body);
    expect(body.to).toEqual(["tenouttaten.ca@gmail.com"]);
    expect(body.from).toBe("RoyalSTR <enquiries@mail.royalstr.ca>");
    expect(body.reply_to).toBe("visitor@example.com");
    expect(body.text).toContain("+1 403 555 0123");
    expect(body.text).toContain("Yes, visitor opted in");
    expect(init.headers["Idempotency-Key"]).toBe("royalstr-seton-" + id);
    expect(fetcher.mock.calls[0][0]).toContain("/seton_contact_claim");
    expect(JSON.parse(fetcher.mock.calls[0][1].body)).toHaveProperty(
      "p_payload"
    );
  });
  it("does not send a second email after durable acceptance", async () => {
    const f = network({ claim: { ok: true, state: "accepted" } });
    expect(
      (await createSetonHandler(env, f as typeof fetch)(request())).status
    ).toBe(200);
    expect(f).toHaveBeenCalledTimes(1);
  });
  it.each([400, 401, 422, 429, 500])(
    "never claims success when Resend returns %s",
    async status => {
      const f = network({ providerStatus: status });
      const r = await createSetonHandler(env, f as typeof fetch)(request());
      expect(r.status).toBe(503);
      expect(await r.json()).toMatchObject({ ok: false });
    }
  );
  it("does not claim success after uncertain network delivery", async () => {
    const r = await createSetonHandler(
      env,
      network({ throwMail: true }) as typeof fetch
    )(request());
    expect(r.status).toBe(503);
  });
  it("rejects invalid consent before invoking database/email", async () => {
    const f = network();
    expect(
      (
        await createSetonHandler(
          env,
          f as typeof fetch
        )(request({ ...valid, consent: false }))
      ).status
    ).toBe(422);
    expect(f).not.toHaveBeenCalled();
  });
  it("rejects unknown origins before database/email", async () => {
    const f = network();
    const r = await createSetonHandler(
      env,
      f as typeof fetch
    )(request(valid, "https://unapproved.example"));
    expect(r.status).toBe(403);
    expect(r.headers.has("access-control-allow-origin")).toBe(false);
    expect(f).not.toHaveBeenCalled();
  });
  it("handles browser preflight only for approved origins", async () => {
    const r = await createSetonHandler(env)(
      new Request("https://example.test", {
        method: "OPTIONS",
        headers: { origin: "https://premiumstays.vip" },
      })
    );
    expect(r.status).toBe(204);
    expect(r.headers.get("access-control-allow-origin")).toBe(
      "https://premiumstays.vip"
    );
  });
  it("rejects unauthenticated routing keys", async () => {
    const r = request();
    r.headers.set("apikey", "wrong");
    expect((await createSetonHandler(env)(r)).status).toBe(401);
  });
  it("reports database rate limits and does not email", async () => {
    const f = network({ claim: { ok: false, code: "rate_limited" } });
    const r = await createSetonHandler(env, f as typeof fetch)(request());
    expect(r.status).toBe(429);
    expect(r.headers.get("retry-after")).toBe("900");
    expect(f).toHaveBeenCalledTimes(1);
  });
  it("enforces body size before storage", async () => {
    const r = await createSetonHandler(env)(
      request({ ...valid, message: "x".repeat(25000) })
    );
    expect(r.status).toBe(413);
  });
  it("fails closed without runtime sending configuration", async () => {
    const r = await createSetonHandler(k =>
      k === "ROYALSTR_RESEND_API_KEY" ? undefined : env(k)
    )(request());
    expect(r.status).toBe(503);
  });
});
describe("Company email notification", () => {
  it("uses the existing company intake notification RPC and includes city/stage", async () => {
    const f = network();
    const payload = {
      name: "Company Test",
      email: "owner@example.com",
      phone: "",
      message: "Business enquiry",
      city: "Calgary",
      stage: "exploring",
      consent: true,
    };
    const r = await createMailService(env, f as typeof fetch).deliver(
      "company",
      request(),
      payload,
      id
    );
    expect(r.ok).toBe(true);
    expect(f.mock.calls[0][0]).toContain("/royal_str_claim_lead_email");
    const body = JSON.parse(
      f.mock.calls.find(([u]) => u === "https://api.resend.com/emails")![1].body
    );
    expect(body.text).toContain("Property city/area: Calgary");
    expect(body.reply_to).toBe("owner@example.com");
  });
  it("does not imply SMS consent for a company enquiry", () => {
    expect(
      notificationText(
        "company",
        {
          name: "a",
          email: "a@example.com",
          phone: "",
          message: "",
          city: "Calgary",
          stage: "hosting",
          consent: true,
        },
        id,
        "date"
      )
    ).not.toContain("visitor opted in");
  });
});
