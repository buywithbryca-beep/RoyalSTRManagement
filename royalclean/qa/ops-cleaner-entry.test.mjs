import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import vm from "node:vm";
import ts from "typescript";

const source = readFileSync(new URL("../src/cleaner/OpsCleanerPortal.tsx", import.meta.url), "utf8");
const parsed = ts.createSourceFile("OpsCleanerPortal.tsx", source, ts.ScriptTarget.ES2022, true, ts.ScriptKind.TSX);
const helpers = parsed.statements.filter((node) => ts.isFunctionDeclaration(node) && ["opsElapsedEstimate", "formatOpsScheduledTime"].includes(node.name?.text)).map((node) => node.getText(parsed).replace(/^export /, "")).join("\n");
const context = vm.createContext({ Intl, Date, Number, String, Math });
vm.runInContext(ts.transpileModule(helpers, { compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.None } }).outputText, context);

test("elapsed estimate uses saved OPS start and handles missing/future device time", () => {
  const start = "2026-12-05T13:00:00Z";
  assert.equal(context.opsElapsedEstimate(start, Date.parse("2026-12-05T14:02:03Z")), "01:02:03");
  assert.equal(context.opsElapsedEstimate(start, Date.parse("2026-12-05T12:59:00Z")), "Check device clock");
  assert.equal(context.opsElapsedEstimate(null, Date.now()), "Unavailable");
  assert.equal(context.opsElapsedEstimate("bad", Date.now()), "Unavailable");
});
test("scheduled display keeps recorded date and property timezone", () => {
  assert.match(context.formatOpsScheduledTime("2026-12-05T13:00:00Z", "America/Edmonton"), /Dec 5, 2026/);
  assert.match(context.formatOpsScheduledTime("2026-12-05T13:00:00Z", "invalid-zone"), /2026-12-05T13:00:00Z/);
  assert.equal(context.formatOpsScheduledTime("bad"), "Recorded time unavailable");
});
test("existing client and server identity are reused; cleaner profile is explicit and bounded", () => {
  assert.match(source, /getExplicitOpsClient\(\)/);
  assert.match(source, /await api\.auth\.getUser\(\)/);
  assert.match(source, /from\("profiles"\)\.select\("id,full_name,role,active,must_change_password,is_test"\)\.eq\("id", uid\)\.limit\(1\)/);
  assert.match(source, /profile\.data\.role !== "cleaner" \|\| profile\.data\.active !== true/);
  assert.doesNotMatch(source, /createClient\(|\.rpc\(|signUp\(|resetPasswordForEmail\(/);
});
test("auth callback is synchronous and private identity changes invalidate the view", () => {
  const registration = source.slice(source.indexOf("const subscription = api.auth.onAuthStateChange"), source.indexOf("return () => { subscription.data.subscription.unsubscribe()"));
  assert.doesNotMatch(registration, /await|async/);
  assert.match(registration, /\+\+revisionRef\.current/);
  assert.match(registration, /setView\(null\)/);
  assert.match(source, /signOut\(\{ scope: "local" \}\)/);
});
test("assigned job reads are scoped and bounded, active first then accepted scheduled", () => {
  assert.match(source, /eq\("cleaner_id", uid\)\.neq\("status", "cancelled"\)\.in\("status", ACTIVE_STATUSES\)/);
  assert.match(source, /activeJobs\.length > 1/);
  assert.match(source, /eq\("status", "scheduled"\)\.eq\("offer_status", "accepted"\)/);
  assert.match(source, /eq\("id", job\.property_id\)\.limit\(1\)/);
  assert.match(source, /eq\("job_id", job\.id\).*limit\(101\)/);
});
test("storage is private, revocable, uncached; location is explicit and attendance is disabled", () => {
  assert.match(source, /api\.storage\.from\("reference-photos"\)\.download\(path\)/);
  assert.match(source, /URL\.revokeObjectURL\(objectUrl\)/);
  assert.doesNotMatch(source, /createSignedUrl|getPublicUrl|localStorage|sessionStorage|watchPosition|\/admin\//);
  assert.equal((source.match(/await requestFreshLocation\(\)/g) || []).length, 1);
  assert.match(source, /HoldToConfirm label="Hold to Check In" confirmationLabel="Confirm check in" disabled/);
  assert.match(source, /Live self service check in is not enabled yet/);
  assert.match(source, /elapsed time is a device-clock estimate/);
});
