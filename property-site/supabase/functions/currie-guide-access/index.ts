/**
 * Currie guest-guide secure access service.
 * Portable Supabase Edge Function source for the protected guest guide.
 * Deploy with: supabase functions deploy currie-guide-access
 */
import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "npm:@supabase/supabase-js@2.45.4";

const CORS_HEADERS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Content-Type": "application/json",
};

const VISUAL_NAMES = [
  ...Array.from({ length: 10 }, (_, index) => `currie-checkin-20260906-${String(index + 1).padStart(2, "0")}.jpg`),
  "currie-garbage-1.jpg",
  "17.png",
  "18.png",
  ...Array.from({ length: 41 }, (_, index) => `currie-welcome-booklet-20260906-${String(index + 1).padStart(2, "0")}.jpg`),
];

function json(payload: unknown, status = 200) {
  return new Response(JSON.stringify(payload), { status, headers: CORS_HEADERS });
}

Deno.serve(async (req) => {
    if (req.method === "OPTIONS") return new Response("ok", { headers: CORS_HEADERS });
    if (req.method !== "POST") return json({ error: "Method not allowed" }, 405);

    const body = await req.json().catch(() => null);
    const accessCode = typeof body?.accessCode === "string" ? body.accessCode.trim() : "";
    const guestToken = typeof body?.guestToken === "string" ? body.guestToken.trim() : "";
    if (!accessCode && !guestToken) return json({ authorized: false }, 400);

    const projectUrl = Deno.env.get("SUPABASE_URL");
    const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
    if (!projectUrl || !serviceRoleKey) return json({ error: "Guide service configuration is incomplete" }, 500);

    const admin = createClient(projectUrl, serviceRoleKey, { auth: { persistSession: false } });
    const validationResult = guestToken
      ? await admin.rpc("validate_currie_guest_link", { guest_token: guestToken })
      : await admin.rpc("validate_currie_guest_guide", { access_code: accessCode });
    const { data: validation, error: validationError } = validationResult;

    if (validationError || !validation?.authorized || !validation.guide) {
      return json({ authorized: false }, 401);
    }

    const { data: signedFiles, error: signError } = await admin.storage
      .from("currie-guest-guide-private")
      .createSignedUrls(VISUAL_NAMES, 900);

    if (signError || !signedFiles) return json({ error: "Guide visuals are temporarily unavailable" }, 503);

  const visuals = Object.fromEntries(
    VISUAL_NAMES.map((name, index) => [name, signedFiles[index]?.signedUrl]).filter((entry) => Boolean(entry[1]))
  );

  // Preserve signed delivery for published client bundles that request either
  // prior Full Welcome Guide key set. Every alias resolves to the newly
  // uploaded September 2026 booklet; no legacy guide files are served.
  Array.from({ length: 41 }, (_, index) => {
    const page = String(index + 1).padStart(2, "0");
    const revisedPage = visuals[`currie-welcome-booklet-20260906-${page}.jpg`];
    visuals[`currie-welcome-sep2026-${page}.jpg`] = revisedPage;
    visuals[`currie-welcome-${page} (1).jpg`] = revisedPage;
  });

  // Preserve uninterrupted signed delivery for the currently published guide
  // client while it transitions from the legacy arrival file names to the
  // new September Check In booklet. These keys resolve only after server-side
  // access validation and never expose the source files publicly.
  const legacyCheckInNames = [
    "currie-arrival-01.jpg",
    "currie-arrival-02.png",
    "currie-arrival-03.jpg",
    "currie-arrival-04.jpg",
    "currie-arrival-05.png",
    "currie-arrival-06.jpg",
    "currie-arrival-07.jpg",
    "currie-arrival-08.png",
    "currie-arrival-09.jpg",
    "currie-arrival-final.jpg",
  ];
  legacyCheckInNames.forEach((legacyName, index) => {
    const page = String(index + 1).padStart(2, "0");
    visuals[legacyName] = visuals[`currie-checkin-20260906-${page}.jpg`];
  });

  return json({ authorized: true, guide: validation.guide, visuals });
});
