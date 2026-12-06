import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

for (const slug of ['link-login', 'password-reset']) {
  test(`${slug}: deployed source is preserved except for the approved TenOuttaTen origins`, async () => {
    const baseline = JSON.parse(await readFile(new URL(`./ops-account-compatibility/${slug}-deployed-baseline.json`, import.meta.url), 'utf8'));
    const source = await readFile(new URL(`../supabase/functions/${slug}/index.ts`, import.meta.url), 'utf8');
    const original = baseline.files.find((file) => file.name === 'index.ts').content;
    assert.equal(source.replace(" 'https://www.tenouttaten.ca', 'https://tenouttaten.ca',", ''), original);
    assert.equal(baseline.verify_jwt, false, 'preserve the existing pre-authentication function contract');
    for (const origin of ['https://www.tenouttaten.ca', 'https://tenouttaten.ca']) assert.ok(source.includes(origin));
    assert.ok(source.includes("'Access-Control-Allow-Methods': 'POST, OPTIONS'"));
    assert.ok(source.includes("Vary: 'Origin'"));
  });
}

test('password recovery does not prematurely move outgoing legacy links or replace the existing mail provider', async () => {
  const source = await readFile(new URL('../supabase/functions/password-reset/index.ts', import.meta.url), 'utf8');
  assert.ok(source.includes("const APP = 'https://royalstr-ops.netlify.app'"));
  assert.ok(source.includes("const ROYAL = 'https://royalstr.ca'"));
  assert.ok(source.includes("const back = [ROYAL, 'https://www.royalstr.ca', 'https://royalstr.netlify.app'].includes(from) ? ROYAL : APP"));
  assert.ok(source.includes('redirectTo: `${back}/reset-password`'));
  assert.ok(source.includes('https://api.resend.com/emails'));
  assert.ok(source.includes('password_reset_log'));
});

test('personal code remains the existing revocable hash exchange, not another account or an owner testing session', async () => {
  const source = await readFile(new URL('../supabase/functions/link-login/index.ts', import.meta.url), 'utf8');
  assert.ok(source.includes(".from('login_links')"));
  assert.ok(source.includes(".eq('token_hash', await sha256(code))"));
  assert.ok(source.includes('link.revoked_at'));
  assert.ok(source.includes('!person?.active'));
  assert.ok(source.includes('return reply({ token_hash: magic.properties.hashed_token })'));
  assert.ok(!source.includes('tenouttaten-internal'));
});
