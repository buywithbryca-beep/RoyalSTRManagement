import test, { after } from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { pathToFileURL, fileURLToPath } from "node:url";
import { build } from "esbuild";

const project = fileURLToPath(new URL("../", import.meta.url));
const temporary = await mkdtemp(join(tmpdir(), "royalclean-ops-auth-"));
after(async () => rm(temporary, { recursive: true, force: true }));
const output = join(temporary, "auth.mjs");
await build({ entryPoints: [join(project, "src/manager/opsAuth.ts")], outfile: output, bundle: true, platform: "node", format: "esm", define: { "import.meta.env": "{}" }, logLevel: "silent" });
const { inspectOpsClientInputs: inspect, readOpsManagerIdentity: identity, EXISTING_OPS_ORIGIN: url } = await import(pathToFileURL(output));
const key = "sb_publishable_fictional_test_only";
function fixture(patch = {}) {
  const calls = [];
  const profile = { id: "fictional-admin", full_name: "Fixture manager", role: "admin", active: true, must_change_password: false, is_test: false, ...patch.profile };
  const api = {
    auth: { getUser: async () => { calls.push("server user"); if (patch.throw) throw new Error("fictional network failure"); return { data: { user: patch.noUser ? null : { id: "fictional-admin" } }, error: patch.userError ? {} : null }; } },
    from: (table) => { calls.push(table); return { select: (columns) => { calls.push(columns); return { eq: (column, value) => { calls.push([column, value]); return { single: async () => ({ data: patch.noProfile ? null : profile, error: patch.profileError ? {} : null }) }; } }; } }; },
    rpc: async (name) => { calls.push(name); return { data: patch.adminFalse ? false : true, error: patch.adminError ? {} : null }; },
  };
  return { api, calls };
}
test("client inputs require the existing project and publishable format", () => {
  assert.equal(inspect({}).ok, false);
  const input = Object.freeze({ VITE_SUPABASE_URL: ` ${url}/ `, VITE_SUPABASE_PUBLISHABLE_KEY: key });
  assert.equal(inspect(input).ok, true);
  for (const target of ["http://example.org", "https://xmyipuurzelvuzymimlq.supabase.co", `${url}/rest/v1`, `${url}?x=y`, `${url}#x`, url.replace("https://", "https://user:pass@")]) assert.equal(inspect({ ...input, VITE_SUPABASE_URL: target }).ok, false);
});
test("secret and legacy keys fail without reflecting their value", () => {
  for (const bad of ["sb_secret_fictional", "eyJ.fictional.JWT", "", "sb_publishable_x space"]) {
    const result = inspect({ VITE_SUPABASE_URL: url, VITE_SUPABASE_PUBLISHABLE_KEY: bad });
    assert.equal(result.ok, false);
    if (bad) assert.ok(!result.error.includes(bad));
  }
});
test("active server-confirmed admin is allowed with exact profile and RPC calls", async () => {
  const f = fixture(); const result = await identity(f.api);
  assert.deepEqual(result, { ok: true, value: { id: "fictional-admin", name: "Fixture manager", isTest: false } });
  assert.deepEqual(f.calls, ["server user", "profiles", "id,full_name,role,active,must_change_password,is_test", ["id", "fictional-admin"], "is_admin"]);
});
test("test admin remains explicitly identified", async () => assert.equal((await identity(fixture({ profile: { is_test: true } }).api)).value.isTest, true));
for (const [name, patch] of Object.entries({ "missing server user": { noUser: true }, "server auth error": { userError: true }, "missing profile": { noProfile: true }, "profile read error": { profileError: true }, "inactive admin": { profile: { active: false } }, "cleaner cannot become manager": { profile: { role: "cleaner" } }, "different profile owner": { profile: { id: "other-person" } }, "password change required": { profile: { must_change_password: true } }, "database denies role": { adminFalse: true }, "admin RPC error": { adminError: true }, "offline check": { throw: true } })) {
  test(name, async () => { const f = fixture(patch); const result = await identity(f.api); assert.equal(result.ok, false); assert.equal(result.code, "auth"); assert.ok(result.error.length); assert.ok(!f.calls.includes("jobs")); });
}
