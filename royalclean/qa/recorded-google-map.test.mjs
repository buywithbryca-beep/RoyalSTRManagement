import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import vm from 'node:vm';
import ts from 'typescript';

const source = await readFile(new URL('../src/manager/RecordedLocationPreview.tsx', import.meta.url), 'utf8');
const compiled = ts.transpileModule(source, { compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.CommonJS, jsx: ts.JsxEmit.ReactJSX }, reportDiagnostics: true });
assert.equal(compiled.diagnostics?.length ?? 0, 0);
const module = { exports: {} };
const jsx = (type, props) => ({ type, props: props ?? {} });
vm.runInNewContext(compiled.outputText, {
  module, exports: module.exports, URLSearchParams,
  require(name) {
    if (name === 'react/jsx-runtime') return { jsx, jsxs: jsx };
    if (name === '@phosphor-icons/react') return { MapPinIcon: 'MapPinIcon' };
    if (name === './helpers') return { formatManagerTime: (stamp, zone) => `Saved ${stamp} (${zone})` };
    throw new Error(`Unexpected import ${name}`);
  },
});
const { recordedGoogleMapData, RecordedLocationPreview } = module.exports;
const stamp = '2026-12-06T11:51:15.894643Z';
const fixture = (overrides = {}) => ({ serverTimestamp: stamp, latitude: 51.01234567, longitude: -114.07654321, accuracyMetres: 12, verification: 'manual_pending', ...overrides });
function nodes(tree) {
  if (Array.isArray(tree)) return tree.flatMap(nodes);
  if (!tree || typeof tree !== 'object') return [];
  return [tree, ...nodes(tree.props?.children)];
}
function text(tree) {
  if (Array.isArray(tree)) return tree.map(text).join('');
  if (tree == null || typeof tree === 'boolean') return '';
  if (typeof tree !== 'object') return String(tree);
  return text(tree.props?.children);
}
const render = (event = fixture(), extra = {}) => RecordedLocationPreview({ event, timeZone: 'America/Edmonton', ...extra });

test('maps exact saved coordinates and event timestamp without geocoding or rounding', () => {
  const event = Object.freeze(fixture());
  const data = recordedGoogleMapData(event);
  assert.equal(data.point, '51.01234567,-114.07654321');
  assert.equal(data.serverTimestamp, stamp);
  const url = new URL(data.embedUrl);
  assert.equal(url.origin, 'https://www.google.com');
  assert.equal(url.searchParams.get('q'), data.point);
  assert.equal(url.searchParams.get('output'), 'embed');
  assert.equal(url.searchParams.get('key'), null);
  assert.equal(new URL(data.openUrl).searchParams.get('query'), data.point);
});

test('scheduled jobs and invalid saved events produce no iframe or Google URL', () => {
  for (const event of [undefined, null, {}, fixture({ serverTimestamp: null }), fixture({ serverTimestamp: 'invalid' }), fixture({ latitude: null }), fixture({ longitude: undefined }), fixture({ latitude: '51' }), fixture({ longitude: '0&job=private' }), fixture({ latitude: NaN }), fixture({ longitude: Infinity }), fixture({ latitude: 91 }), fixture({ longitude: -181 })]) {
    assert.equal(recordedGoogleMapData(event), null);
    assert.equal(RecordedLocationPreview({ event, timeZone: 'America/Edmonton' }), null);
  }
});

test('zero and coordinate boundaries are preserved instead of treated as missing', () => {
  for (const [latitude, longitude] of [[0, 0], [-90, -180], [90, 180]]) {
    assert.equal(recordedGoogleMapData(fixture({ latitude, longitude })).point, `${latitude},${longitude}`);
  }
});

test('visible card carries the saved server time, reported accuracy and manual-pending truth', () => {
  const tree = render();
  assert.equal(nodes(tree).find(n => n.type === 'time').props.dateTime, stamp);
  assert.match(text(tree), /CHECK IN SAVED.*Recorded arrival location/);
  assert.match(text(tree), /Reported accuracy 12 m/);
  assert.match(text(tree), /Manual review pending · not GPS verified/);
  assert.match(text(tree), /not a stored screenshot or independent proof/);
});

test('Google requests expose coordinates only and suppress private page referrers', () => {
  const tree = render(fixture({ actor: { id: 'PRIVATE-ACTOR', name: 'PRIVATE-NAME' }, jobId: 'PRIVATE-JOB', propertyAddress: 'PRIVATE-ADDRESS' }));
  const iframe = nodes(tree).find(n => n.type === 'iframe');
  const link = nodes(tree).find(n => n.type === 'a');
  assert.equal(iframe.props.referrerPolicy, 'no-referrer');
  assert.equal(iframe.props.loading, 'lazy');
  assert.match(iframe.props.title, /saved check in GPS/);
  assert.equal(link.props.referrerPolicy, 'no-referrer');
  assert.equal(link.props.rel, 'noopener noreferrer');
  assert.equal(link.props.target, '_blank');
  for (const url of [iframe.props.src, link.props.href]) assert.doesNotMatch(url, /PRIVATE|token|account|job|key=/i);
});

test('a forced test verified value is never promoted to physical attendance proof', () => {
  const tree = render(fixture({ verification: 'verified' }), { isTest: true });
  assert.match(text(tree), /Test attendance · not physical attendance proof/);
  assert.doesNotMatch(text(tree), /OPS reports verified/);
});

test('missing or invalid accuracy remains unrecorded rather than defaulted', () => {
  for (const accuracyMetres of [null, undefined, NaN, -1, 0, Infinity]) assert.match(text(render(fixture({ accuracyMetres }))), /Accuracy not recorded/);
});

test('saved verification states are displayed without upgrading manual or failed results', () => {
  for (const [verification, label] of [['verified', 'OPS reports verified'], ['failed', 'Location verification failed'], ['manual_approved', 'Manual review approved · not GPS verified'], ['manual_rejected', 'Manual review rejected · not GPS verified'], ['not_checked', 'Location not verified']]) {
    assert.ok(text(render(fixture({ verification }))).includes(label));
  }
});

test('shared attendance card renders the preview from the saved arrival, never a live location or property address', async () => {
  const card = await readFile(new URL('../src/manager/RecordedAttendanceMap.tsx', import.meta.url), 'utf8');
  const worker = await readFile(new URL('../src/cleaner/OpsCleanerPortal.tsx', import.meta.url), 'utf8');
  assert.match(card, /<RecordedLocationPreview event=\{saved\?\.checkin\}/);
  assert.match(worker, /latitude: j\.checkin_lat \?\? null, longitude: j\.checkin_lng \?\? null/);
  assert.match(worker, /After check in, a Google Maps preview displays the saved arrival coordinates/);
  assert.doesNotMatch(source, /getCurrentPosition|watchPosition|localStorage|sessionStorage|fetch\(|supabase|\.rpc\(/);
});
