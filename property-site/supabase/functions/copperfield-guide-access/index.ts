/**
 * Copperfield private guest-guide access service.
 * Validates a one-tap opaque guest token server-side and returns short-lived
 * signed private asset URLs only after successful validation.
 * Deploy with: supabase functions deploy copperfield-guide-access
 */
import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "npm:@supabase/supabase-js@2.45.4";

const PRIVATE_BUCKET = "copperfield-guest-guide-private";
const MAX_TOKEN_LENGTH = 256;
const ASSET_ALIASES: Record<string, Record<string, string>> = {
  v1: {
    manifest: "v1-manifest.json",
    houseFront: "v1-house-front.png",
    frontDoor: "v1-front-door.png",
    parkingMap: "v1-parking-map.png",
    streetParking: "v1-street-parking.png",
    chairmansEntrance: "v1-chairmans-entrance.jpeg",
    chairmansDining: "v1-chairmans-dining.jpeg",
    launchpad: "v1-launchpad.jpeg",
  },
  v2: {
    manifest: "v2-manifest.json",
    houseFront: "v2-house-front.png",
    frontDoor: "v2-front-door.webp",
    yaleLock: "v2-yale-lock.png",
    parkingMap: "v2-parking-map.png",
    streetParking: "v2-street-parking.png",
    chairmansEntrance: "v2-chairmans-entrance.jpeg",
    chairmansDining: "v2-chairmans-dining.jpeg",
    launchpad: "v2-launchpad.jpeg",
  },
};

function allowedOrigin(req: Request) {
  const origin = req.headers.get("origin") ?? "";
  const isManusPreview = origin.startsWith("https://3000-") && origin.endsWith(".manus.computer");
  if (origin === "https://premiumstays.vip" || origin === "https://www.premiumstays.vip" || origin === "http://localhost:3000" || isManusPreview) return origin;
  return "";
}

function corsHeaders(req: Request) {
  const origin = allowedOrigin(req);
  return {
    "Access-Control-Allow-Origin": origin || "https://premiumstays.vip",
    "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
    "Access-Control-Allow-Methods": "POST, OPTIONS",
    "Cache-Control": "private, no-store, max-age=0",
    "Content-Type": "application/json",
    Vary: "Origin",
  };
}

function json(req: Request, payload: unknown, status = 200) {
  return new Response(JSON.stringify(payload), { status, headers: corsHeaders(req) });
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders(req) });
  if (req.method !== "POST") return json(req, { error: "Method not allowed" }, 405);

  const body = await req.json().catch(() => null);
  const guestToken = typeof body?.guestToken === "string" ? body.guestToken.trim() : "";
  if (!guestToken || guestToken.length > MAX_TOKEN_LENGTH) return json(req, { authorized: false }, 401);

  const projectUrl = Deno.env.get("SUPABASE_URL");
  const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  if (!projectUrl || !serviceRoleKey) return json(req, { error: "Guide service configuration is incomplete" }, 500);

  const admin = createClient(projectUrl, serviceRoleKey, { auth: { persistSession: false } });
  const { data: validation, error: validationError } = await admin.rpc("validate_copperfield_guest_link", { guest_token: guestToken });
  const assetVersion = typeof validation?.assetVersion === "string" ? validation.assetVersion : "";
  const assetSet = ASSET_ALIASES[assetVersion];
  if (validationError || !validation?.authorized || !assetSet) return json(req, { authorized: false }, 401);

  const paths = Object.values(assetSet);
  const { data: signedFiles, error: signError } = await admin.storage.from(PRIVATE_BUCKET).createSignedUrls(paths, 900);
  if (signError || !signedFiles) return json(req, { error: "Guide visuals are temporarily unavailable" }, 503);

  const assets = Object.fromEntries(
    Object.entries(assetSet).map(([alias, _path], index) => [alias, signedFiles[index]?.signedUrl]).filter((entry) => Boolean(entry[1])),
  );
  if (!assets.manifest) return json(req, { error: "Guide visuals are temporarily unavailable" }, 503);

  return json(req, { authorized: true, assets });
});
