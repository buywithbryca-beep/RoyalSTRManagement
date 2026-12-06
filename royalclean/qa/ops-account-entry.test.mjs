import test, { after } from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { build } from "esbuild";

const project = fileURLToPath(new URL("../", import.meta.url));
const temporary = await mkdtemp(join(tmpdir(), "royalclean-ops-entry-"));
after(async () => { delete globalThis.__opsEntryHooks; await rm(temporary, { recursive: true, force: true }); });
const output = join(temporary, "entry.mjs");
await build({ entryPoints: [join(project, "src/auth/opsAccountProtocol.ts")], outfile: output, bundle: true, platform: "node", format: "esm", logLevel: "silent" });
const { parseOpsAccountEntry: parse, createOpsAccountEntry: create, readOpsEntryIdentity: readIdentity } = await import(pathToFileURL(output));
const root = "https://example.invalid";
const code = "fictional-personal-code-1234";
const personal = () => parse(new URL(`${root}/?code=${code}`));
const recovery = () => parse(new URL(`${root}/reset-password#type=recovery&access_token=fictional.access.token&refresh_token=fictional-refresh`));
const pause = () => new Promise((resolve) => setImmediate(resolve));

function fixture(options = {}) {
  const controls = { ...options };
  const calls = [];
  let uid = options.existing ? "old-account" : null;
  let mustChange = options.mustChange ?? false;
  const result = () => ({ data: { session: uid ? { user: { id: uid } } : null, user: uid ? { id: uid } : null }, error: null });
  const exchanged = (method, args) => {
    calls.push([method, args]);
    if (controls.exchangeError) return { data: {}, error: { message: "SECRET-native-error" } };
    uid = "link-account";
    return result();
  };
  const api = {
    auth: {
      getSession: async () => {
        calls.push(["getSession"]);
        controls.onSession?.();
        return { data: { session: uid ? { user: { id: controls.sessionId ?? uid } } : null }, error: controls.sessionError ? {} : null };
      },
      getUser: async () => {
        calls.push(["getUser"]);
        if (controls.throwUser) throw new Error("SECRET-native-error");
        return { data: { user: controls.noUser || !uid ? null : { id: controls.userId ?? uid } }, error: controls.userError ? {} : null };
      },
      verifyOtp: async (args) => exchanged("verifyOtp", args),
      setSession: async (args) => exchanged("setSession", args),
      exchangeCodeForSession: async (args) => exchanged("exchangeCodeForSession", args),
      updateUser: async (args) => {
        calls.push(["updateUser", args]);
        if (controls.updateError) return { data: {}, error: { code: "reauthentication_needed", message: "SECRET-native-error" } };
        return { data: { user: { id: controls.updatedUserId ?? uid } }, error: null };
      },
    },
    functions: { invoke: async (name, args) => {
      calls.push([name, args]);
      if (controls.invokeError) return { data: null, error: { message: "SECRET-native-error" } };
      return { data: controls.invokeData ?? { token_hash: "fictional-otp-hash" }, error: null };
    } },
    from(table) {
      calls.push(["from", table]);
      return { select(columns) {
        calls.push(["select", columns]);
        return { eq(column, value) {
          calls.push(["eq", column, value]);
          return { limit(amount) {
            calls.push(["limit", amount]);
            return { maybeSingle: async () => {
              calls.push(["profile"]);
              controls.onProfile?.();
              return { data: controls.noProfile ? null : { id: controls.profileId ?? uid, role: controls.role ?? "cleaner", active: controls.active ?? true, must_change_password: mustChange }, error: controls.profileError ? {} : null };
            } };
          } };
        } };
      } };
    },
    rpc: async (name) => {
      calls.push([name]);
      if (controls.rpcError) return { data: null, error: { message: "SECRET-native-error" } };
      if (!controls.keepFlag) mustChange = false;
      return { data: null, error: null };
    },
  };
  return { api, calls, controls, setUid: (value) => { uid = value; }, setMustChange: (value) => { mustChange = value; }, count: (name) => calls.filter((call) => call[0] === name).length };
}

test("root personal code and reset PKCE code are different protocols", () => {
  assert.deepEqual(personal(), { kind: "personal", code });
  assert.deepEqual(parse(new URL(`${root}/reset-password?code=${code}`)), { kind: "recovery", protocol: "pkce", code });
  assert.equal(parse(new URL(`${root}/reset-password`)).kind, "password");
  assert.equal(parse(new URL(`${root}/clean/today?view=all#room`)).kind, "none");
  for (const size of [16, 64]) assert.equal(parse(new URL(`${root}/?code=${"a".repeat(size)}`)).kind, "personal");
  for (const size of [0, 15, 65]) assert.equal(parse(new URL(`${root}/?code=${"a".repeat(size)}`)).kind, "invalid");
});

test("actual Supabase recovery fragment with standard metadata is accepted only at reset-password", () => {
  const fragment = "#access_token=fictional.jwt.token&refresh_token=fictional-refresh&type=recovery&token_type=bearer&expires_in=3600&expires_at=2000000000";
  assert.equal(parse(new URL(`${root}/reset-password${fragment}`)).protocol, "fragment");
  assert.equal(parse(new URL(`${root}/${fragment}`)).kind, "invalid");
});

for (const suffix of [
  `/?code=${code}&code=${code}`, `/?code=${code}&Code=${code}`, `/?code=${code}&redirect=https://evil.invalid`,
  `/?code=${code}#type=recovery`, `/?code=${code}&access_token=secret`, "/?code=invalid%XXencoding", "/?code=has%20spaces-1234567890",
  "/reset-password?access_token=secret&refresh_token=secret&type=recovery", "/reset-password?token_hash=secret&type=recovery",
  `/reset-password?code=${code}#type=recovery&access_token=a&refresh_token=b`,
  "/reset-password#type=recovery&type=recovery&access_token=a&refresh_token=b",
  "/reset-password#type=magiclink&access_token=a&refresh_token=b", "/reset-password#type=recovery&access_token=a",
  "/reset-password#type=recovery&access_token=a&refresh_token=b&expires_in=soon",
  "/reset-password#type=recovery&access_token=a&refresh_token=b&token_type=Basic",
  "/reset-password#type=recovery&access_token=a&refresh_token=b&next=https://evil.invalid",
  "/reset-password#error=access_denied&error_description=SECRET-native-error",
]) test(`reject ambiguous/invalid account input ${suffix.split(/[?#]/)[0] || "/"}: ${suffix.length}`, () => {
  assert.deepEqual(parse(new URL(root + suffix)), { kind: "invalid" });
});

test("native personal flow scrubs first, invokes exact protocol, then freshly checks all identities", async () => {
  const f = fixture();
  const controller = create(f.api, personal(), { scrubUrl: () => f.calls.push(["scrub"]), requestNavigation: () => { f.calls.push(["guard"]); return true; } });
  await controller.start();
  assert.equal(controller.getSnapshot().phase, "ready");
  assert.equal(f.calls[0][0], "scrub");
  assert.deepEqual(f.calls.find(([name]) => name === "link-login"), ["link-login", { body: { code } }]);
  assert.deepEqual(f.calls.find(([name]) => name === "verifyOtp"), ["verifyOtp", { token_hash: "fictional-otp-hash", type: "magiclink" }]);
  assert.equal(f.count("exchangeCodeForSession"), 0);
  assert.ok(f.calls.some((call) => call[0] === "select" && call[1] === "id,role,active,must_change_password"));
  assert.ok(f.count("getUser") > 0);
  assert.equal(await controller.complete(), "/");
});

test("protocol mismatch cannot treat a returned session as token_hash or use signInWithOtp", async () => {
  const f = fixture({ invokeData: { session: { user: { id: "wrong" } }, access_token: "secret" } });
  const controller = create(f.api, personal());
  await controller.start();
  assert.equal(controller.getSnapshot().phase, "error");
  assert.equal(f.count("verifyOtp"), 0);
  assert.equal(await controller.complete(), null);
});

test("concurrent starts/effect replays share exactly one exchange; recheck never replays successful credentials", async () => {
  const f = fixture(); const controller = create(f.api, personal());
  const first = controller.start();
  assert.equal(first, controller.start());
  await Promise.all([first, controller.start(), controller.retry()]);
  await controller.start(); await controller.retry();
  assert.equal(f.count("link-login"), 1);
  assert.equal(f.count("verifyOtp"), 1);
});

test("invalid input and failed URL cleanup cannot reach any SDK operation", async () => {
  for (const entry of [{ kind: "invalid" }, personal()]) {
    const f = fixture();
    const controller = create(f.api, entry, entry.kind === "invalid" ? {} : { scrubUrl: () => { throw new Error("blocked history"); } });
    await controller.start();
    assert.equal(f.calls.length, 0);
    assert.ok(["invalid", "error"].includes(controller.getSnapshot().phase));
  }
});

test("retry cannot bypass a failed credential URL scrub", async () => {
  const f = fixture(); let blocked = true;
  const controller = create(f.api, personal(), { scrubUrl: () => { if (blocked) throw new Error("history denied"); } });
  await controller.start(); await controller.retry();
  assert.equal(f.calls.length, 0);
  blocked = false; await controller.retry();
  assert.equal(f.count("verifyOtp"), 1);
});

test("saved session is not silently replaced: explicit account switch is required for both link protocols", async () => {
  for (const entry of [personal(), recovery(), parse(new URL(`${root}/reset-password?code=${code}`))]) {
    const f = fixture({ existing: true }); const controller = create(f.api, entry);
    await controller.start();
    assert.equal(controller.getSnapshot().phase, "confirm");
    assert.equal(f.count("link-login") + f.count("setSession") + f.count("exchangeCodeForSession"), 0);
    await controller.confirmSwitch();
    assert.ok(["password", "ready"].includes(controller.getSnapshot().phase));
    assert.equal(f.count("verifyOtp") + f.count("setSession") + f.count("exchangeCodeForSession"), 1);
  }
});

test("draft guard veto prevents all exchanges and outgoing navigation", async () => {
  let allow = false;
  const f = fixture(); const controller = create(f.api, personal(), { requestNavigation: () => allow });
  await controller.start();
  assert.equal(controller.getSnapshot().phase, "confirm");
  await controller.confirmSwitch();
  assert.equal(f.count("link-login"), 0);
  allow = true; await controller.confirmSwitch();
  allow = false;
  assert.equal(await controller.complete(), null);
  assert.equal(f.count("link-login"), 1);
});

test("recovery explicitly sets session and shows password form without relying on PASSWORD_RECOVERY event", async () => {
  const f = fixture(); const controller = create(f.api, recovery());
  await controller.start();
  assert.deepEqual(f.calls.find(([name]) => name === "setSession"), ["setSession", { access_token: "fictional.access.token", refresh_token: "fictional-refresh" }]);
  assert.equal(controller.getSnapshot().phase, "password");
  assert.equal(await controller.complete(), null);
  assert.equal(f.count("verifyOtp"), 0);
  assert.equal(f.count("exchangeCodeForSession"), 0);
});

test("reset-password code uses genuine SDK PKCE exchange and still requires a password", async () => {
  const f = fixture(); const controller = create(f.api, parse(new URL(`${root}/reset-password?code=${code}`)));
  await controller.start();
  assert.equal(controller.getSnapshot().phase, "password");
  assert.deepEqual(f.calls.find(([name]) => name === "exchangeCodeForSession"), ["exchangeCodeForSession", code]);
  assert.equal(f.count("link-login"), 0);
});

for (const [label, patch] of Object.entries({
  inactive: { active: false }, "wrong profile owner": { profileId: "different" }, "unsupported role": { role: "owner" },
  "mismatched auth user": { userId: "different" }, "mismatched session": { sessionId: "different" },
  "missing auth user": { noUser: true }, "missing profile": { noProfile: true }, "profile error": { profileError: true },
  "user error": { userError: true }, "native exception": { throwUser: true },
})) test(`fresh identity fails closed: ${label}`, async () => {
  const f = fixture(patch); const controller = create(f.api, personal());
  await controller.start();
  assert.equal(controller.getSnapshot().phase, "error");
  assert.equal(await controller.complete(), null);
  assert.ok(!JSON.stringify(controller.getSnapshot()).includes("SECRET"));
});

test("account change during profile read is rejected", async () => {
  const f = fixture({ existing: true });
  f.controls.onProfile = () => f.setUid("new-cross-tab-account");
  await assert.rejects(readIdentity(f.api));
});

test("native personal entry honors must_change_password and password minimum/confirmation", async () => {
  const f = fixture({ mustChange: true }); const controller = create(f.api, personal());
  await controller.start();
  assert.equal(controller.getSnapshot().phase, "password");
  assert.equal(await controller.complete(), null);
  await controller.savePassword("short", "short");
  await controller.savePassword("12345678", "87654321");
  assert.equal(f.count("updateUser"), 0);
  await controller.savePassword("12345678", "12345678");
  assert.equal(f.count("updateUser"), 1);
  assert.equal(f.count("password_changed"), 1);
  assert.equal(controller.getSnapshot().phase, "ready");
  assert.ok(f.calls.findIndex(([name]) => name === "updateUser") < f.calls.findIndex(([name]) => name === "password_changed"));
});

test("password_changed failure is partial success; retries only sync and require a fresh false profile flag", async () => {
  const f = fixture({ mustChange: true, rpcError: true }); const controller = create(f.api, personal());
  await controller.start();
  await Promise.all([controller.savePassword("12345678", "12345678"), controller.savePassword("12345678", "12345678")]);
  assert.equal(controller.getSnapshot().phase, "sync");
  assert.match(controller.getSnapshot().message, /password was saved/);
  assert.equal(await controller.complete(), null);
  f.controls.rpcError = false; f.controls.keepFlag = true;
  await controller.retry();
  assert.equal(controller.getSnapshot().phase, "sync");
  f.controls.keepFlag = false;
  await controller.savePassword("must-not-resend", "must-not-resend");
  assert.equal(controller.getSnapshot().phase, "ready");
  assert.equal(f.count("updateUser"), 1);
  assert.equal(f.count("password_changed"), 3);
  assert.ok(!JSON.stringify(controller.getSnapshot()).includes("SECRET"));
});

test("SDK reauthentication failure never invokes password_changed or claims password saved", async () => {
  const f = fixture({ existing: true, updateError: true }); const controller = create(f.api, { kind: "password" });
  await controller.start();
  await controller.savePassword("12345678", "12345678");
  assert.equal(controller.getSnapshot().phase, "password");
  assert.equal(f.count("password_changed"), 0);
  assert.ok(!controller.getSnapshot().message.includes("SECRET"));
});

test("mismatched updateUser identity cannot synchronize a different profile or retry the auth write", async () => {
  const f = fixture({ existing: true, updatedUserId: "other-account" });
  const controller = create(f.api, { kind: "password" });
  await controller.start(); await controller.savePassword("12345678", "12345678");
  await controller.retry();
  assert.equal(controller.getSnapshot().phase, "sync");
  assert.equal(f.count("password_changed"), 0);
  assert.equal(f.count("updateUser"), 1);
  assert.equal(await controller.complete(), null);
});

test("ordinary password page requires a valid session and no link exchange", async () => {
  const missing = fixture(); const denied = create(missing.api, { kind: "password" });
  await denied.start(); assert.equal(denied.getSnapshot().phase, "error");
  const f = fixture({ existing: true }); const controller = create(f.api, { kind: "password" });
  await controller.start(); assert.equal(controller.getSnapshot().phase, "password");
  await controller.savePassword("12345678", "12345678");
  assert.equal(controller.getSnapshot().phase, "ready");
  assert.equal(f.count("link-login") + f.count("setSession") + f.count("exchangeCodeForSession"), 0);
});

test("fixed role routing is freshly checked again at completion; no URL redirect can supply destination", async () => {
  for (const [role, destination] of [["admin", "/clean/ops"], ["cleaner", "/"]]) {
    const f = fixture({ role }); const controller = create(f.api, personal());
    await controller.start(); assert.equal(await controller.complete(), destination);
    f.controls.active = false; assert.equal(await controller.complete(), null);
    assert.equal(controller.getSnapshot().phase, "error");
  }
});

test("revoked/expired/failed links expose neutral errors and only explicit retry can resend", async () => {
  const f = fixture({ invokeError: true }); const controller = create(f.api, personal());
  await controller.start(); await controller.start();
  assert.equal(f.count("link-login"), 1);
  assert.match(controller.getSnapshot().message, /invalid, revoked, or no longer usable/);
  assert.ok(!controller.getSnapshot().message.includes("SECRET"));
  f.controls.invokeError = false; await controller.retry();
  assert.equal(f.count("link-login"), 2);
  assert.equal(controller.getSnapshot().phase, "ready");
});

// A tiny deterministic hook/JSX harness exercises the REAL component's mount
// bookkeeping without adding a dependency or pretending to be a browser E2E test.
const componentOutput = join(temporary, "component.mjs");
await build({
  entryPoints: [join(project, "src/auth/OpsAccountEntry.tsx")], outfile: componentOutput,
  bundle: true, platform: "node", format: "esm", logLevel: "silent", loader: { ".css": "empty" },
  plugins: [{ name: "deterministic-react-hooks", setup(builder) {
    builder.onResolve({ filter: /^react(?:\/jsx-runtime)?$/ }, (args) => ({ path: args.path, namespace: "test-hooks" }));
    builder.onLoad({ filter: /.*/, namespace: "test-hooks" }, (args) => ({ contents: args.path === "react" ?
      "export const useState=(x)=>{const i=globalThis.__opsEntryStateIndex++;return [globalThis.__opsEntryStateOverrides?.[i]??(typeof x==='function'?x():x),()=>{}]}; export const useEffect=(f)=>globalThis.__opsEntryHooks.push(f); export const useSyncExternalStore=(_s,g)=>g(); export const useCallback=(f)=>f; export const useRef=(x)=>({current:x});" :
      "export const jsx=(type,props)=>({type,props});export const jsxs=jsx;export const Fragment='fragment';" }));
  } }],
});
const { OpsAccountEntry: Component } = await import(pathToFileURL(componentOutput));
function mount(props) {
  globalThis.__opsEntryHooks = [];
  globalThis.__opsEntryStateIndex = 0;
  const tree = Component(props);
  const effects = [...globalThis.__opsEntryHooks];
  let cleanups = effects.map((effect) => effect());
  return { tree, unmount: () => cleanups.forEach((cleanup) => cleanup?.()), replayEffects: () => {
    cleanups.forEach((cleanup) => cleanup?.());
    cleanups = effects.map((effect) => effect());
  } };
}
function text(tree) {
  if (!tree) return "";
  if (Array.isArray(tree)) return tree.map(text).join(" ");
  if (typeof tree !== "object") return String(tree);
  return text(tree.props?.children);
}

test("real component scrubs URL once; effect replay and actual clean-URL remount cannot exchange again", async () => {
  const originalWindow = globalThis.window;
  let href = `${root}/?code=${code}`; const replacements = [];
  globalThis.window = {
    location: { get href() { return href; } },
    history: { state: { parent: "kept" }, replaceState(state, _unused, path) { replacements.push([state, path]); href = root + path; } },
    addEventListener() {}, removeEventListener() {},
  };
  try {
    const f = fixture(); const props = { api: f.api, onComplete: () => {}, onCancel: () => {} };
    const first = mount(props); first.replayEffects(); await pause();
    const reads = f.count("getUser");
    const remount = mount(props); await pause();
    assert.equal(f.count("verifyOtp"), 1);
    assert.equal(f.count("link-login"), 1);
    assert.equal(f.count("getUser"), reads);
    assert.deepEqual(replacements, [[{ parent: "kept" }, "/"]]);
    assert.ok(!JSON.stringify(remount.tree).includes(code));
    assert.match(text(remount.tree), /account is verified/);
  } finally { globalThis.window = originalWindow; }
});

test("component never exposes recovery credentials/provider errors as text, input values or JSX props", async () => {
  const originalWindow = globalThis.window;
  let href = `${root}/reset-password#type=recovery&access_token=TOPSECRET-ACCESS&refresh_token=TOPSECRET-REFRESH`;
  globalThis.window = { location: { get href() { return href; } }, history: { state: null, replaceState(_s, _t, path) { href = root + path; } }, addEventListener() {}, removeEventListener() {} };
  try {
    const f = fixture({ exchangeError: true }); const props = { api: f.api, onComplete: () => {}, onCancel: () => {} };
    mount(props); await pause();
    const remount = mount(props); await pause();
    assert.ok(!JSON.stringify(remount.tree).includes("TOPSECRET"));
    assert.ok(!JSON.stringify(remount.tree).includes("SECRET-native-error"));
    assert.equal(f.count("setSession"), 1);
    assert.equal(href, `${root}/reset-password`);
  } finally { globalThis.window = originalWindow; }
});

test("component registers busy/draft/sync guard and native beforeunload protection", async () => {
  const originalWindow = globalThis.window;
  let href = `${root}/reset-password`;
  let guard = null;
  let discard = false;
  const events = new Map();
  globalThis.window = {
    location: { get href() { return href; } },
    history: { state: null, replaceState(_s, _t, path) { href = root + path; } },
    confirm: () => discard,
    addEventListener: (name, listener) => events.set(name, listener),
    removeEventListener: (name) => events.delete(name),
  };
  const find = (tree, type) => {
    if (!tree || typeof tree !== "object") return null;
    if (Array.isArray(tree)) return tree.map((child) => find(child, type)).find(Boolean);
    return tree.type === type ? tree : find(tree.props?.children, type);
  };
  try {
    const f = fixture({ existing: true, rpcError: true });
    const props = { api: f.api, onComplete: () => {}, onCancel: () => {}, registerNavigationGuard: (value) => { guard = value; } };
    const initial = mount(props);
    assert.equal(guard(), false);
    let prevented = false;
    const event = { preventDefault: () => { prevented = true; }, returnValue: null };
    events.get("beforeunload")(event);
    assert.equal(prevented, true); assert.equal(event.returnValue, "");
    await pause(); initial.unmount();
    globalThis.__opsEntryStateOverrides = [undefined, "12345678", "12345678"];
    const draft = mount(props);
    assert.equal(guard(), false);
    discard = true; assert.equal(guard(), true);
    find(draft.tree, "form").props.onSubmit({ preventDefault() {} });
    await pause(); draft.unmount();
    delete globalThis.__opsEntryStateOverrides;
    const pending = mount(props);
    assert.equal(guard(), false);
    assert.ok(events.has("beforeunload"));
    assert.match(text(pending.tree), /password has already been saved/);
    assert.equal(f.count("updateUser"), 1);
    pending.unmount(); assert.equal(guard, null);
  } finally {
    delete globalThis.__opsEntryStateOverrides;
    globalThis.window = originalWindow;
  }
});
