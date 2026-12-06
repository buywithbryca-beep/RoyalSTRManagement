import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import vm from "node:vm";
import ts from "typescript";

const source = readFileSync(new URL("../src/cleaner/OpsCleanerPortal.tsx", import.meta.url), "utf8");
const parsed = ts.createSourceFile("OpsCleanerPortal.tsx", source, ts.ScriptTarget.ES2022, true, ts.ScriptKind.TSX);
const helpers = parsed.statements.filter(node => ts.isFunctionDeclaration(node) && ["opsElapsedEstimate", "formatOpsScheduledTime"].includes(node.name?.text)).map(node => node.getText(parsed).replace(/^export /, "")).join("\n");
const context = vm.createContext({ Intl, Date, Number, String, Math });
vm.runInContext(ts.transpileModule(helpers, { compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.None } }).outputText, context);

test("elapsed uses actual saved OPS start and handles unavailable/future device time", () => {
  const start = "2026-12-05T13:00:00Z";
  assert.equal(context.opsElapsedEstimate(start, Date.parse("2026-12-05T14:02:03Z")), "01:02:03");
  assert.equal(context.opsElapsedEstimate(start, Date.parse("2026-12-05T12:59:00Z")), "Check device clock");
  assert.equal(context.opsElapsedEstimate(null, Date.now()), "Unavailable");
  assert.equal(context.opsElapsedEstimate("bad", Date.now()), "Unavailable");
});
test("scheduled display retains date and property timezone", () => {
  assert.match(context.formatOpsScheduledTime("2026-12-05T13:00:00Z", "America/Edmonton"), /Dec 5, 2026/);
  assert.match(context.formatOpsScheduledTime("2026-12-05T13:00:00Z", "invalid-zone"), /2026-12-05T13:00:00Z/);
  assert.equal(context.formatOpsScheduledTime("bad"), "Recorded time unavailable");
});
test("same client/server identity reused; explicit bounded active cleaner profile", () => {
  assert.match(source, /getExplicitOpsClient\(\)/);
  assert.match(source, /await api\.auth\.getUser\(\)/);
  assert.match(source, /from\("profiles"\)\.select\("id,full_name,role,active,must_change_password,is_test"\)\.eq\("id", uid\)\.limit\(1\)/);
  assert.match(source, /profile\.data\.active !== true/);
  assert.match(source, /profile\.data\.role === "admin"/);
  assert.match(source, /await verifyAdministrator\(api, uid\)/);
  assert.match(source, /administrator \|\| profile\.data\.role !== "cleaner"/);
  assert.doesNotMatch(source, /createClient\(|signUp\(|resetPasswordForEmail\(/);
});
test("synchronous auth callback invalidates account changes, retains same-user refresh", () => {
  const callback = source.slice(source.indexOf("const subscription = api.auth.onAuthStateChange"), source.indexOf("return () => { subscription.data.subscription.unsubscribe()"));
  assert.doesNotMatch(callback, /await|async/);
  assert.match(callback, /TOKEN_REFRESHED.*SIGNED_IN/);
  assert.match(callback, /session\?\.user.id === verifiedUid.current/);
  assert.match(callback, /\+\+revisionRef.current/);
  assert.match(callback, /setView\(null\)/);
  assert.match(source, /signOut\(\{ scope: "local" \}\)/);
});
test("bounded own assignments include corrections after previous checkout and explicit offers", () => {
  assert.match(source, /eq\("cleaner_id", uid\)\.neq\("status", "cancelled"\)\.in\("status", ACTIVE_STATUSES\)/);
  assert.match(source, /activeJobs.length > 1/);
  assert.match(source, /in\("offer_status", \["accepted", "offered"\]\)/);
  assert.doesNotMatch(source, /in\("status", ACTIVE_STATUSES\)\.is\("checked_out_at", null\)/);
  assert.match(source, /eq\("id", job.property_id\)\.limit\(1\)/);
  assert.match(source, /eq\("job_id", job.id\).*limit\(101\)/);
});
test("private media, actual foreground location/consent and scoped production Analyzer", () => {
  assert.match(source, /api.storage.from\("reference-photos"\).download\(path\)/);
  assert.match(source, /URL.revokeObjectURL\(objectUrl\)/);
  assert.doesNotMatch(source, /createSignedUrl|getPublicUrl|localStorage|sessionStorage|watchPosition/);
  assert.equal((source.match(/await requestFreshLocation\(\)/g) || []).length, 1);
  assert.match(source, /checkInAssignedJob\(api, \{ cleanerId: current.identity.id, jobId: current.job.id \}, location\)/);
  assert.match(source, /!arrivalConsent \|\| !location/);
  assert.match(source, /confirmationLabel="Confirm actual OPS check in"/);
  assert.match(source, /createProductionAnalyzerClient\(\{ client: api, jobId, cleanerId \}\)/);
  assert.match(source, /call<"context">/);
  assert.match(source, /hasUnsavedChanges/);
  assert.match(source, /elapsed time is a device-clock estimate/);
});

test("native applications use the real SDK/job and preserve Analyzer return workflow", () => {
  assert.match(source, /<NativeCleanerWorkflow key=\{`production:\$\{current\.identity\.id\}:\$\{current\.job\.id\}`\} client=\{api\} jobId=\{current\.job\.id\}/);
  assert.match(source, /onSection: setWorkflowSection/);
  assert.match(source, /setAnalyzerOpen\(false\); setWorkflowSection\(null\)/);
  assert.doesNotMatch(source, /native live cleaning workflow is not connected/);
});
test("manager sign-out consults the child guard before dropping identity or signing out", () => {
  const manager = readFileSync(new URL("../src/manager/OpsManagerPortal.tsx", import.meta.url), "utf8");
  const signOut = manager.slice(manager.indexOf("const signOut = async"), manager.indexOf("if (identity && adapter)"));
  const guarded = signOut.indexOf("if (childGuard.current && !childGuard.current()) return;");
  assert.ok(guarded > 0 && guarded < signOut.indexOf("setIdentity(null)") && guarded < signOut.indexOf("api.auth.signOut"));
  assert.equal((manager.match(/registerNavigationGuard=\{registerChildGuard\}/g) || []).length, 3);
});
