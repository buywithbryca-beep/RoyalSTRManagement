import test, { after } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { pathToFileURL, fileURLToPath } from 'node:url';
import { build } from 'esbuild';
const dir = await mkdtemp(join(tmpdir(), 'tenouttaten-work-actors-'));
after(() => rm(dir, { recursive: true, force: true }));
await build({ entryPoints: [fileURLToPath(new URL('../src/manager/workActors.ts', import.meta.url))], outfile: join(dir, 'actors.mjs'), bundle: true, format: 'esm', platform: 'node', logLevel: 'silent' });
const { applyNativeWorkActors: apply, workActorLabel: label, hasAttributedClockDuration: attributed } = await import(pathToFileURL(join(dir, 'actors.mjs')));
const jobId = '123e4567-e89b-42d3-a456-426614174000';
const adminId = '123e4567-e89b-42d3-a456-426614174001';
const cleanerId = '123e4567-e89b-42d3-a456-426614174002';
const otherJob = '123e4567-e89b-42d3-a456-426614174003';
const at = '2026-12-06T10:45:00.000Z';
function fixture() { return { mode: 'ops', jobs: [{ id: jobId, cleanerId, native: { status: 'in_progress' }, attendance: { startedAt: at, durationSeconds: 600 }, recordedAttendance: { checkin: { serverTimestamp: at }, checkout: { serverTimestamp: null } } }] }; }
function payload() { return { jobs: [{ job_id: jobId, checkin_actor_id: adminId, checkout_actor_id: null, checkin: { actor_id: adminId, full_name: 'Actual administrator', role: 'admin', at }, checkout: null }] }; }

test('administrator clock audit does not overwrite assignment or attribute work to the assigned cleaner', () => {
  const source = fixture();
  const result = apply(source, payload(), [jobId]);
  assert.equal(result.jobs[0].cleanerId, cleanerId);
  assert.equal(result.jobs[0].recordedAttendance.checkin.actor.id, adminId);
  assert.equal(source.jobs[0].recordedAttendance.checkin.actor, undefined);
  assert.match(label(result.jobs[0].recordedAttendance.checkin.actor), /Actual administrator · current administrator profile/);
  assert.equal(attributed(result.jobs[0], cleanerId), false);
  assert.equal(attributed(result.jobs[0], adminId), false, 'one clock boundary cannot attribute the full duration');
});

test('matching clock boundaries can identify an actor duration, never an assignee fallback', () => {
  const source = fixture(); source.jobs[0].recordedAttendance.checkout.serverTimestamp = at;
  const data = payload(); data.jobs[0].checkout_actor_id = adminId; data.jobs[0].checkout = { ...data.jobs[0].checkin };
  const job = apply(source, data, [jobId]).jobs[0];
  assert.equal(attributed(job, adminId), true); assert.equal(attributed(job, cleanerId), false);
});

test('missing audit history stays explicitly unknown', () => {
  const data = payload(); data.jobs[0].checkin_actor_id = null; data.jobs[0].checkin = null;
  const job = apply(fixture(), data, [jobId]).jobs[0];
  assert.equal(job.recordedAttendance.checkin.actor, null);
  assert.equal(label(job.recordedAttendance.checkin.actor), 'Not recorded in clock audit');
  assert.equal(attributed(job, cleanerId), false);
});

for (const [name, change] of Object.entries({
  foreign_job: d => { d.jobs[0].job_id = otherJob; },
  duplicate_job: d => { d.jobs.push(d.jobs[0]); },
  missing_job: d => { d.jobs = []; },
  mismatched_actor: d => { d.jobs[0].checkin.actor_id = cleanerId; },
  mismatched_clock: d => { d.jobs[0].checkin.at = '2026-12-06T10:46:00Z'; },
  unknown_role: d => { d.jobs[0].checkin.role = 'owner'; },
  invalid_uuid: d => { d.jobs[0].checkin.actor_id = 'not-an-auth-uuid'; },
  unknown_checkout_clock: d => { d.jobs[0].checkout_actor_id = adminId; d.jobs[0].checkout = d.jobs[0].checkin; },
  id_without_event: d => { d.jobs[0].checkin = null; },
})) test(`rejects ${name}`, () => { const data = payload(); change(data); assert.throws(() => apply(fixture(), data, [jobId])); });

test('request scope is bounded and duplicate identities are rejected', () => {
  assert.throws(() => apply(fixture(), payload(), Array(201).fill(jobId)));
  assert.throws(() => apply(fixture(), payload(), [jobId, jobId]));
  assert.throws(() => apply(fixture(), payload(), ['invalid']));
});
