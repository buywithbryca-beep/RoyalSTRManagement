import test from "node:test";
import assert from "node:assert/strict";
import { EXISTING_OPS_ORIGIN as url, inspectOpsBuildConfiguration as inspect } from "../scripts/ops-build-config.mjs";

const key = "sb_publishable_fictional_test_only";
const jwt = (role) => `eyJhbGciOiJIUzI1NiJ9.${Buffer.from(JSON.stringify({ role })).toString("base64url")}.fictional_signature`;

test("no inputs means disconnected practice", () => {
  assert.deepEqual([inspect().ok, inspect().connected, inspect().publicInputs], [true, false, "absent"]);
});
test("existing URL alone can be staged without a key or connection", () => {
  assert.equal(inspect({ VITE_SUPABASE_URL: url }).publicInputs, "url_only");
  assert.equal(inspect({ VITE_SUPABASE_URL: url }).ok, true);
});
test("staged publishable format never establishes authenticated live readiness", () => {
  const r = inspect({ VITE_SUPABASE_URL: url, VITE_SUPABASE_PUBLISHABLE_KEY: key });
  assert.deepEqual([r.ok, r.connected, r.publicInputs, r.mode], [true, false, "staged", "practice"]);
});
test("key without URL is rejected", () => assert.equal(inspect({ VITE_SUPABASE_PUBLISHABLE_KEY: key }).ok, false));
test("different landing Supabase project is rejected", () => assert.equal(inspect({ VITE_SUPABASE_URL: "https://xmyipuurzelvuzymimlq.supabase.co" }).ok, false));
test("malformed and insecure targets are rejected", () => {
  for (const target of ["not a URL", url.replace("https:", "http:"), `${url}/rest/v1`, `${url}?key=bad`, `${url}#fragment`, url.replace("https://", "https://name:password@")]) {
    assert.equal(inspect({ VITE_SUPABASE_URL: target }).ok, false);
  }
});
test("same target trailing slash and surrounding whitespace are safe", () => assert.equal(inspect({ VITE_SUPABASE_URL: ` ${url}/ ` }).ok, true));
test("live mode is blocked even with well formatted public inputs", () => {
  const r = inspect({ VITE_OPS_MODE: "live", VITE_SUPABASE_URL: url, VITE_SUPABASE_PUBLISHABLE_KEY: key });
  assert.equal(r.ok, false); assert.equal(r.connected, false);
});
test("unknown modes are rejected while blank defaults to practice", () => {
  assert.equal(inspect({ VITE_OPS_MODE: "staging" }).ok, false);
  assert.equal(inspect({ VITE_OPS_MODE: " " }).ok, true);
});
test("secret key format is rejected without leaking its value", () => {
  const value = "sb_secret_fictional_do_not_log";
  const r = inspect({ VITE_SUPABASE_URL: url, VITE_SUPABASE_PUBLISHABLE_KEY: value });
  assert.equal(r.ok, false); assert.ok(!JSON.stringify(r).includes(value));
});
test("legacy service role JWT is rejected under any Vite variable", () => assert.equal(inspect({ VITE_OTHER: jwt("service_role") }).ok, false));
test("legacy anon JWT is not mistaken for an existing publishable key", () => assert.equal(inspect({ VITE_SUPABASE_URL: url, VITE_SUPABASE_PUBLISHABLE_KEY: jwt("anon") }).ok, false));
test("known server credential names are rejected even for arbitrary token formats", () => {
  for (const name of ["VITE_HOSPITABLE_TOKEN", "VITE_TWILIO_AUTH_TOKEN", "VITE_DATABASE_PASSWORD", "VITE_SUPABASE_SERVICE_ROLE_KEY", "VITE_SECRET", "VITE_PRIVATE_KEY", "VITE_ACCESS_TOKEN"]) {
    assert.equal(inspect({ [name]: "fictional_test_token" }).ok, false);
  }
});
test("server-only variables are not exposed or treated as browser configuration", () => {
  assert.equal(inspect({ HOSPITABLE_TOKEN: "fictional_server_value", PORT: "8080" }).ok, true);
});
test("empty commented-style server values and harmless public settings do not fail practice", () => {
  assert.equal(inspect({ VITE_HOSPITABLE_TOKEN: "", VITE_DISPLAY_NAME: "RoyalClean" }).ok, true);
});
test("inspection does not mutate environment or return keys", () => {
  const input = Object.freeze({ VITE_SUPABASE_URL: url, VITE_SUPABASE_PUBLISHABLE_KEY: key });
  const r = inspect(input);
  assert.ok(Object.isFrozen(r)); assert.ok(Object.isFrozen(r.errors));
  assert.ok(!JSON.stringify(r).includes(key)); assert.equal(input.VITE_SUPABASE_PUBLISHABLE_KEY, key);
});
