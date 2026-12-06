import test, { after } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, rm, readFile } from 'node:fs/promises';
import { fileURLToPath, pathToFileURL } from 'node:url';
import path from 'node:path';
import { build } from 'esbuild';

const root = fileURLToPath(new URL('..', import.meta.url));
const temp = await mkdtemp(path.join(root, 'node_modules', '.native-cleaner-'));
const originalFetch = globalThis.fetch;
globalThis.fetch = async () => { throw new Error('Focused native tests prohibit real network access.'); };
after(async () => { globalThis.fetch = originalFetch; await rm(temp, { recursive: true, force: true }); });
await build({ stdin: { contents: "export * from './src/cleaner/nativeCleanerApi.ts'; export { nativeHasUnsavedChanges, purchaseMatches, issueCandidates, finishMatches } from './src/cleaner/NativeCleanerWorkflow.tsx';", resolveDir: root }, bundle: true, platform: 'node', format: 'esm', target: 'node22', outfile: path.join(temp, 'native.mjs'), loader: { '.css': 'empty' }, external: ['react', 'react/jsx-runtime', '@phosphor-icons/react'], logLevel: 'silent' });
const { createNativeCleanerApi, emptyNativeDraft, nativeCleanerDatabaseName, NativeCleanerError, nativeHasUnsavedChanges, purchaseMatches, issueCandidates, finishMatches } = await import(pathToFileURL(path.join(temp, 'native.mjs')).href);
const id = n => `98000000-0000-4000-8000-${String(n).padStart(12, '0')}`;
const CLEANER = id(1), JOB = id(2), PROPERTY = id(3), SECTION = id(4), CHECK = id(5), PHOTO = id(6), SUPPLY = id(7);
const JPEG = Uint8Array.of(255, 216, 255, 217);
const file = (type = 'image/jpeg', bytes = JPEG, name = 'selected.jpg') => Object.assign(new Blob([bytes], { type }), { name });
const byteArray = async blob => new Uint8Array(await blob.arrayBuffer());
function localStore() {
  let draft = emptyNativeDraft(); const media = new Map();
  return { async readDraft() { return structuredClone(draft); }, async saveDraft(next) { if (next.revision !== draft.revision) throw new NativeCleanerError('Another tab changed the draft'); draft = structuredClone({ ...next, revision: draft.revision + 1 }); return structuredClone(draft); }, async listMedia() { return [...media.values()].map(m => structuredClone(m)); }, async putMedia(m) { media.set(m.id, structuredClone(m)); } };
}
function harness(options = {}) {
  let uid = CLEANER, sessionUid = CLEANER, counter = 100, status = 'in_progress';
  const calls = [], events = [], uploads = [], downloads = [], objects = new Map();
  const tables = {
    profiles: [{ id: CLEANER, role: 'cleaner', active: true, must_change_password: false }],
    jobs: [{ id: JOB, cleaner_id: CLEANER, property_id: PROPERTY, status, checked_in_at: '2026-12-06T06:00:00Z', checked_out_at: null, submitted_at: null, readiness: null, readiness_note: null, require_arrival_photo: false, special_instructions: null, incomplete_checkout: false, incomplete_reason: null, checkout_verification: 'not_checked' }],
    job_sections: [{ id: SECTION, job_id: JOB, source_section_id: id(8), position: 1, title: 'Configured room', instructions: 'Native instructions', mandatory: true, allow_na: true, status: 'in_progress', not_applicable: false, notes: null, completed_at: null }],
    job_items: [{ id: CHECK, job_id: JOB, job_section_id: SECTION, position: 1, kind: 'check', label: 'Configured check', required: true, allow_gallery: false, checked: false }, { id: PHOTO, job_id: JOB, job_section_id: SECTION, position: 2, kind: 'photo', label: 'Configured photograph', required: true, allow_gallery: false, checked: false }],
    photos: [], issues: [], supply_items: [{ id: SUPPLY, property_id: PROPERTY, name: 'Native supply', par: 4, position: 1 }], supply_counts: [], supply_runs: [], reference_photos: [{ id: id(9), section_id: id(8), property_id: PROPERTY, storage_path: `${PROPERTY}/${id(10)}.jpg`, caption: 'Configured reference', position: 1, media_kind: 'photo' }],
  };
  const store = options.store ?? localStore();
  const sdk = {
    auth: { async getUser() { events.push('getUser'); if (options.offlineIdentity) throw new TypeError('Offline server identity'); return { data: { user: uid ? { id: uid } : null }, error: null }; }, async getSession() { events.push('getSession'); return { data: { session: sessionUid ? { user: { id: sessionUid }, access_token: 'injected-same-ops-session' } : null }, error: null }; } },
    from(table) {
      const filters = []; let start = 0, end = Infinity, single = false;
      const query = { select(fields) { assert.notEqual(fields, '*'); events.push(`select:${table}`); return this; }, eq(key, value) { filters.push([key, value]); return this; }, order() { return this; }, limit(n) { end = n - 1; return this; }, range(a, b) { start = a; end = b; return this; }, maybeSingle() { single = true; return this; }, then(resolve, reject) { let rows = tables[table].filter(row => filters.every(([k, v]) => row[k] === v)).slice(start, end + 1); if (options.readFailure?.(table)) return Promise.resolve({ data: null, error: { message: 'Injected read refusal' } }).then(resolve, reject); if (options.readMutation) rows = options.readMutation(table, rows) ?? rows; return Promise.resolve({ data: single ? rows[0] ?? null : rows, error: null }).then(resolve, reject); } };
      return query;
    },
    async rpc(name, args) {
      calls.push({ name, args: structuredClone(args) }); events.push(`rpc:${name}`);
      if (options.rpc) { const injected = await options.rpc(name, args, tables); if (injected !== undefined) return injected; }
      let data = null;
      switch (name) {
        case 'is_admin': data = false; break;
        case 'toggle_job_item': tables.job_items.find(i => i.id === args.p_item_id).checked = args.p_checked; break;
        case 'save_section_notes': tables.job_sections.find(s => s.id === args.p_section_id).notes = args.p_notes.trim() || null; break;
        case 'section_missing': data = tables.job_items.filter(i => i.job_section_id === args.p_section_id && i.required && (i.kind === 'check' ? !i.checked : !tables.photos.some(p => p.job_item_id === i.id))).map(i => i.label); break;
        case 'complete_section': tables.job_sections.find(s => s.id === args.p_section_id).status = 'completed'; break;
        case 'mark_section_na': { const s = tables.job_sections.find(s => s.id === args.p_section_id); s.status = 'completed'; s.not_applicable = true; s.notes = args.p_reason; break; }
        case 'report_issue': data = id(counter++); tables.issues.push({ id: data, job_id: JOB, property_id: PROPERTY, job_section_id: args.p_section_id, category: args.p_category, urgency: args.p_urgency, notes: args.p_notes.trim() || null, status: 'open', reported_by: CLEANER, created_at: '2026-12-06T07:00:00Z' }); break;
        case 'register_photo': data = id(counter++); tables.photos.push({ id: data, job_id: JOB, property_id: PROPERTY, job_section_id: args.p_section_id, job_item_id: args.p_item_id, issue_id: args.p_issue_id, photo_type: args.p_type, storage_path: args.p_path, caption: args.p_caption.trim() || null, uploaded_by: CLEANER, uploaded_at: '2026-12-06T07:00:00Z' }); break;
        case 'save_supply_counts': tables.supply_counts = args.p_counts.map(c => ({ id: id(counter++), job_id: JOB, supply_item_id: c.item_id, name: 'Native supply', par: 4, count: c.count, counted_at: '2026-12-06T07:00:00Z' })); data = tables.supply_counts.filter(c => c.count < c.par).length; break;
        case 'submit_supply_run': data = id(counter++); tables.supply_runs.push({ id: data, job_id: JOB, cleaner_id: CLEANER, property_id: PROPERTY, amount: args.p_amount, store: args.p_store.trim() || null, note: args.p_note.trim() || null, item_photo_path: args.p_item_path, receipt_photo_path: args.p_receipt_path, status: 'submitted', created_at: '2026-12-06T07:00:00Z' }); break;
        case 'finish_clean': data = { ok: true, minutes: 60, photos: tables.photos.length, issues: tables.issues.length, sections: 1, verified: false }; Object.assign(tables.jobs[0], { status: 'awaiting_qc', checked_out_at: '2026-12-06T07:00:00Z', submitted_at: '2026-12-06T07:00:00Z', readiness: args.p_readiness, readiness_note: args.p_note.trim() || null, checkout_verification: 'failed' }); break;
        case 'clock_out_incomplete': data = { ok: true, minutes: 60, open_rooms: ['Configured room'], verified: false }; Object.assign(tables.jobs[0], { status: 'awaiting_qc', checked_out_at: '2026-12-06T07:00:00Z', submitted_at: '2026-12-06T07:00:00Z', readiness: 'not_guest_ready', incomplete_checkout: true, incomplete_reason: args.p_reason, checkout_verification: 'failed' }); break;
        default: throw new Error(`Unexpected RPC ${name}`);
      }
      return { data, error: null };
    },
    storage: { from(bucket) { assert.ok(['job-photos', 'reference-photos', 'receipts'].includes(bucket)); return {
      async upload(p, blob, opts) { events.push('upload'); uploads.push({ bucket, path: p, blob, opts }); if (options.upload) { const result = await options.upload(p, blob, objects); if (result !== undefined) return result; } if (objects.has(`${bucket}/${p}`)) return { data: null, error: { statusCode: '409', message: 'Duplicate' } }; objects.set(`${bucket}/${p}`, blob); return { data: { path: p }, error: null }; },
      async download(p) { events.push('download'); downloads.push({ bucket, path: p }); const blob = objects.get(`${bucket}/${p}`); return blob ? { data: blob, error: null } : { data: null, error: { message: 'Object not found' } }; },
    }; } },
  };
  const api = createNativeCleanerApi({ client: sdk, cleanerId: CLEANER, jobId: JOB, propertyId: PROPERTY, store, internalTesting: options.internalTesting === true, photoConverter: options.converter ?? (async () => new Blob([JPEG], { type: 'image/jpeg' })) });
  return { api, sdk, tables, store, calls, events, uploads, downloads, objects, setIdentity(user, session = user) { uid = user; sessionUid = session; }, setStatus(next) { status = next; tables.jobs[0].status = next; } };
}
const link = (extra = {}) => ({ sectionId: SECTION, itemId: PHOTO, issueId: null, type: 'completed', caption: 'Native photograph', ...extra });
const freshGps = () => ({ latitude: 51.01, longitude: -114.01, accuracy: 12, capturedAt: Date.now() });

test('requires injected existing client and native UUIDs; namespaces never touch Practice', () => {
  assert.throws(() => createNativeCleanerApi({ client: {}, jobId: JOB, cleanerId: CLEANER, propertyId: PROPERTY }), /existing authenticated OPS SDK/);
  assert.throws(() => nativeCleanerDatabaseName('fictional-cleaner', JOB), /UUID/);
  assert.notEqual(nativeCleanerDatabaseName(CLEANER, JOB), nativeCleanerDatabaseName(id(20), JOB));
  assert.match(nativeCleanerDatabaseName(CLEANER, JOB), /production.*gshyqoxhlzlcscvpecah/);
  assert.deepEqual(harness().calls, []);
});

test('fresh same-account identity and active cleaner assignment or verified administrator authority gate every remote write', async () => {
  for (const [user, session] of [[id(40), id(40)], [CLEANER, id(40)], [null, null]]) { const h = harness(); h.setIdentity(user, session); await assert.rejects(h.api.toggleItem(CHECK, true), /identity|session/); assert.equal(h.calls.length, 0); }
  for (const change of [h => { h.tables.profiles[0].role = 'admin'; }, h => { h.tables.profiles[0].active = false; }, h => { h.tables.profiles[0].must_change_password = true; }, h => { h.tables.jobs[0].property_id = id(80); }, h => h.setStatus('awaiting_qc')]) { const h = harness(); change(h); await assert.rejects(h.api.toggleItem(CHECK, true)); assert.equal(h.calls.filter(call => call.name !== 'is_admin').length, 0); assert.equal(h.calls.length, h.tables.profiles[0].role === 'admin' ? 1 : 0); }
  const h = harness(); await h.api.toggleItem(CHECK, true); const at = h.events.indexOf('rpc:toggle_job_item'); assert.deepEqual(h.events.slice(at - 2, at), ['getUser', 'getSession']);
  h.setStatus('corrections_required'); h.tables.jobs[0].checked_out_at = '2026-12-05T07:00:00Z'; await h.api.toggleItem(CHECK, false); assert.equal(h.calls.length, 2);
});

test('server-scoped testing does not require a new cleaner password change, but keeps identity, active role and assignment checks', async () => {
  const h = harness({ internalTesting: true });
  h.tables.profiles[0].must_change_password = true;
  await h.api.toggleItem(CHECK, true);
  assert.equal(h.calls.length, 1);
  assert.equal(h.tables.profiles[0].must_change_password, true);
  for (const change of [x => { x.tables.profiles[0].active = false; }, x => { x.tables.profiles[0].role = 'admin'; }, x => { x.tables.jobs[0].cleaner_id = id(90); }]) {
    const denied = harness({ internalTesting: true }); change(denied);
    await assert.rejects(denied.api.toggleItem(CHECK, true));
    assert.equal(denied.calls.length, 0);
  }
});

test('read returns actual rooms/items/evidence/references and fails closed on unavailable or cross-job rows', async () => {
  const h = harness(); const snapshot = await h.api.read(); assert.equal(snapshot.sections[0].title, 'Configured room'); assert.equal(snapshot.references[0].storage_path, `${PROPERTY}/${id(10)}.jpg`);
  await assert.rejects(harness({ readFailure: table => table === 'supply_counts' }).api.read(), /read refusal/);
  await assert.rejects(harness({ readMutation: (table, rows) => table === 'job_items' ? rows.map(r => ({ ...r, job_section_id: id(999) })) : rows }).api.read(), /inconsistent/);
});

test('section and item links are scoped, completed sections locked, and real server mandatory rules block completion', async () => {
  const h = harness(); await assert.rejects(h.api.reportIssue({ ...emptyNativeDraft().issue, sectionId: id(999) }), /belong/); assert.equal(h.calls.length, 0);
  await assert.rejects(h.api.toggleItem(PHOTO, true), /correct kind/);
  await assert.rejects(h.api.completeSection(SECTION), /Configured check, Configured photograph/); assert.deepEqual(h.calls.map(c => c.name), ['section_missing']);
  h.tables.job_sections[0].status = 'completed'; await assert.rejects(h.api.saveNotes(SECTION, 'change'), /complete and locked/);
});

test('notes use exact native RPC arguments; NA requires configured permission and real reason', async () => {
  const h = harness(); await h.api.saveNotes(SECTION, ' Original note '); assert.deepEqual(h.calls[0], { name: 'save_section_notes', args: { p_section_id: SECTION, p_notes: ' Original note ' } });
  await assert.rejects(h.api.markSectionNA(SECTION, ' '), /reason/); h.tables.job_sections[0].allow_na = false; await assert.rejects(h.api.markSectionNA(SECTION, 'Not applicable here'), /allow/);
});

test('inventory never defaults to par or invents units/notes/photos; every configured actual count is required', async () => {
  const h = harness(); await assert.rejects(h.api.saveCounts({}), /actual nonnegative whole count/); await assert.rejects(h.api.saveCounts({ [SUPPLY]: '1.2' }), /whole count/); assert.equal(h.calls.length, 0);
  await h.api.saveCounts({ [SUPPLY]: '0', [id(999)]: '5' }); assert.deepEqual(h.calls[0], { name: 'save_supply_counts', args: { p_job_id: JOB, p_counts: [{ item_id: SUPPLY, count: 0 }] } });
});

test('exact original is durable before conversion; offline local save is separate from remote authorization', async () => {
  let h; const selected = file('image/png', Uint8Array.of(137, 80, 78, 71, 9), 'original.png');
  h = harness({ converter: async () => { const [preserved] = await h.store.listMedia(); assert.deepEqual(await byteArray(preserved.original), await byteArray(selected)); h.setIdentity(id(999)); return new Blob([JPEG], { type: 'image/jpeg' }); } });
  const saved = await h.api.preserveMedia(selected, 'job-photos', link()); assert.equal(h.uploads.length, 0); await assert.rejects(h.api.uploadMedia(saved.id), /identity/); assert.equal(h.uploads.length, 0); assert.deepEqual(await byteArray((await h.store.listMedia())[0].original), await byteArray(selected));
  const offline = harness({ offlineIdentity: true }); await offline.api.saveDraft({ ...emptyNativeDraft(), notes: { [SECTION]: 'Offline original text' } }); await offline.api.preserveMedia(selected, 'job-photos', link()); assert.equal((await offline.store.listMedia()).length, 1); assert.equal(offline.calls.length, 0);
});

test('real bytes and correct bucket/path are uploaded without upsert; registration uses native fields only', async () => {
  const h = harness(); const m = await h.api.preserveMedia(file(), 'job-photos', link()); const sent = await h.api.uploadMedia(m.id);
  assert.equal(sent.status, 'registered'); assert.equal(h.uploads[0].bucket, 'job-photos'); assert.equal(h.uploads[0].path, `${JOB}/${m.id}.jpg`); assert.deepEqual(h.uploads[0].opts, { contentType: 'image/jpeg', upsert: false });
  assert.deepEqual(h.calls.find(c => c.name === 'register_photo').args, { p_job_id: JOB, p_section_id: SECTION, p_item_id: PHOTO, p_issue_id: null, p_type: 'completed', p_path: `${JOB}/${m.id}.jpg`, p_caption: 'Native photograph' });
  await h.api.uploadMedia(m.id); assert.equal(h.uploads.length, 1); assert.equal(h.calls.length, 1);
});

test('a lost register response remains uncertain; explicit read verification recovers exact registered row without retry', async () => {
  const h = harness({ rpc: (name, args, tables) => { if (name !== 'register_photo') return; tables.photos.push({ id: id(500), job_id: JOB, property_id: PROPERTY, job_section_id: args.p_section_id, job_item_id: args.p_item_id, issue_id: null, photo_type: args.p_type, storage_path: args.p_path, caption: args.p_caption, uploaded_by: CLEANER, uploaded_at: '2026-12-06T07:00:00Z' }); throw new TypeError('Lost response'); } });
  const m = await h.api.preserveMedia(file(), 'job-photos', link()); await assert.rejects(h.api.uploadMedia(m.id), e => e.ambiguous); assert.equal((await h.store.listMedia())[0].status, 'uncertain');
  const verified = await h.api.verifyMedia(m.id); assert.equal(verified.status, 'registered'); assert.equal(verified.photoId, id(500)); assert.equal(h.calls.length, 1); assert.equal(h.uploads.length, 1);
});

test('duplicate storage conflict must match actual saved upload bytes, never a pretend success', async () => {
  const h = harness({ upload: (p, _blob, objects) => { objects.set(`job-photos/${p}`, new Blob([Uint8Array.of(1, 2, 3, 4)], { type: 'image/jpeg' })); return { data: null, error: { statusCode: '409', message: 'Duplicate' } }; } });
  const m = await h.api.preserveMedia(file(), 'job-photos', link()); await assert.rejects(h.api.uploadMedia(m.id), /differs/); assert.equal(h.calls.length, 0); assert.deepEqual(await byteArray((await h.store.listMedia())[0].original), JPEG);
});

test('unsupported originals remain recoverable and can be explicitly retained unused without deleting bytes', async () => {
  const h = harness(); const original = file('image/gif', Uint8Array.of(71, 73, 70), 'original.gif'); const m = await h.api.preserveMedia(original, 'job-photos', link()); await assert.rejects(h.api.uploadMedia(m.id), /Keep the selected original/); assert.equal(h.uploads.length, 0);
  await h.api.retainUnusedOriginal(m.id); const stored = (await h.store.listMedia())[0]; assert.equal(stored.status, 'retained'); assert.deepEqual(await byteArray(stored.original), await byteArray(original));
});

test('non-idempotent issue errors are not retried or silently matched to an older similar issue', async () => {
  const h = harness({ rpc: name => { if (name === 'report_issue') throw new TypeError('Lost issue response'); } }); const draft = { ...emptyNativeDraft().issue, sectionId: SECTION, notes: 'Observed note', category: 'maintenance', urgency: 'before_next_guest' };
  await assert.rejects(h.api.reportIssue(draft), e => e.ambiguous); assert.equal(h.calls.length, 1); assert.deepEqual(h.calls[0].args, { p_job_id: JOB, p_section_id: SECTION, p_category: 'maintenance', p_urgency: 'before_next_guest', p_notes: 'Observed note' });
  const state = { ...emptyNativeDraft(), issue: { ...draft, phase: 'uncertain', previousIds: [id(100)] } }; const snapshot = await harness().api.read(); snapshot.issues = [{ id: id(100), reported_by: CLEANER, job_section_id: SECTION, category: draft.category, urgency: draft.urgency, notes: draft.notes }, { id: id(101), reported_by: CLEANER, job_section_id: SECTION, category: draft.category, urgency: draft.urgency, notes: draft.notes }]; assert.deepEqual(issueCandidates(snapshot, state, CLEANER).map(i => i.id), [id(101)]);
});

test('purchases use only amount/store/note and two verified caller-prefixed receipt paths; no payments', async () => {
  const h = harness(); const item = await h.api.preserveMedia(file(), 'receipts', null), receipt = await h.api.preserveMedia(file(), 'receipts', null); await h.api.uploadMedia(item.id); await h.api.uploadMedia(receipt.id);
  const p = { ...emptyNativeDraft().purchase, amount: '23.45', store: 'Store', note: 'Supplies', itemMediaId: item.id, receiptMediaId: receipt.id };
  await h.api.submitPurchase(p); const args = h.calls[0].args; assert.deepEqual(args, { p_amount: 23.45, p_store: 'Store', p_note: 'Supplies', p_item_path: `${CLEANER}/${item.id}.jpg`, p_receipt_path: `${CLEANER}/${receipt.id}.jpg`, p_job_id: JOB, p_message_id: null });
  assert.deepEqual(h.calls.map(c => c.name), ['submit_supply_run']); assert.equal(purchaseMatches(await h.api.read(), { ...emptyNativeDraft(), purchase: p }, await h.store.listMedia()).length, 1);
  await assert.rejects(h.api.submitPurchase({ ...p, amount: '23.456' }), /decimal places/);
});

test('finish uses server configured checklist and notes, current GPS, native finish RPC and verified recorded timestamps', async () => {
  const h = harness(); await h.api.toggleItem(CHECK, true); const m = await h.api.preserveMedia(file(), 'job-photos', link()); await h.api.uploadMedia(m.id); await h.api.saveNotes(SECTION, 'Configured room note'); await h.api.completeSection(SECTION);
  const f = { ...emptyNativeDraft().finish, readiness: 'guest_ready_minor', note: 'Minor issue described' }; await h.api.finish(f, freshGps()); const c = h.calls.find(c => c.name === 'finish_clean');
  assert.equal(c.args.p_job_id, JOB); assert.equal(c.args.p_readiness, 'guest_ready_minor'); assert.equal(c.args.p_note, 'Minor issue described'); assert.equal(c.args.p_checklist.sections[0].notes, 'Configured room note'); assert.equal(c.args.p_checklist.items[0].label, 'Configured check'); assert.ok(!h.calls.some(c => c.name === 'check_out'));
  const state = { ...emptyNativeDraft(), finish: { ...f, phase: 'saved' } }; assert.equal(finishMatches(await h.api.read(), state), true);
});

test('pending/failed media, unsaved notes and stale GPS block normal and incomplete finish', async () => {
  const h = harness(); await h.api.preserveMedia(file(), 'job-photos', link()); const f = { ...emptyNativeDraft().finish, readiness: 'guest_ready', kind: 'incomplete', consent: true, reason: 'Unable to finish this clean' }; await assert.rejects(h.api.finish(f, freshGps()), /Pending, failed or uncertain media/); assert.equal(h.calls.length, 0);
  const notes = harness(); await notes.api.saveDraft({ ...emptyNativeDraft(), notes: { [SECTION]: 'Unsaved original' } }); await assert.rejects(notes.api.finish(f, freshGps()), /Save room notes/); assert.equal(notes.calls.length, 0);
  await assert.rejects(harness().api.finish(f, { ...freshGps(), capturedAt: Date.now() - 60_000 }), /fresh/);
});

test('incomplete checkout maps exact consent/reason fields, never revoked legacy checkout or invented timestamp', async () => {
  const h = harness(); const f = { ...emptyNativeDraft().finish, kind: 'incomplete', reason: 'Unable to finish this clean', consent: true }; await h.api.finish(f, freshGps()); const c = h.calls[0]; assert.equal(c.name, 'clock_out_incomplete'); assert.equal(c.args.p_consent, true); assert.equal(c.args.p_reason, f.reason); assert.equal(Object.hasOwn(c.args, 'checked_out_at'), false); assert.equal(finishMatches(await h.api.read(), { ...emptyNativeDraft(), finish: f }), true);
});

test('pure navigation guard checks memory, failed originals and uncertain actions without confirmation or writes', () => {
  const empty = emptyNativeDraft(); assert.equal(nativeHasUnsavedChanges(empty, []), false); assert.equal(nativeHasUnsavedChanges(empty, [], true), true); assert.equal(nativeHasUnsavedChanges(empty, [], false, true), true); assert.equal(nativeHasUnsavedChanges({ ...empty, notes: { [SECTION]: 'Original words' } }, []), true); assert.equal(nativeHasUnsavedChanges({ ...empty, issue: { ...empty.issue, phase: 'uncertain' } }, []), true); assert.equal(nativeHasUnsavedChanges(empty, [{ bucket: 'job-photos', status: 'error' }]), true); assert.equal(nativeHasUnsavedChanges(empty, [{ bucket: 'job-photos', status: 'registered' }]), false); assert.equal(nativeHasUnsavedChanges(empty, [{ bucket: 'job-photos', status: 'retained' }]), false);
});

test('new source never creates clients, auth providers, Practice workflows, service-role writes or legacy check_out', async () => {
  for (const name of ['src/cleaner/nativeCleanerApi.ts', 'src/cleaner/NativeCleanerWorkflow.tsx']) { const source = await readFile(path.join(root, name), 'utf8'); assert.doesNotMatch(source, /import\s+.*(?:Practice|practice|createClient|AuthProvider)/); assert.doesNotMatch(source, /\.rpc\(['"]check_out['"]|signInWithPassword|service_role|\.from\(['"](?:jobs|issues|supply_runs)['"]\)\.update/); }
});
