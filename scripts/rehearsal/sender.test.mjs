// Run from the project root: node --experimental-strip-types scripts/rehearsal/sender.test.mjs
import { buildSender, senderMode, TEST_FROM, PRODUCTION_FROM, PRODUCTION_REPLY_TO } from '../../src/lib/notifications/sender.ts'
let pass = 0, fail = 0
const ok = (n, c, d) => { if (c) pass++; else fail++; console.log(`${c ? 'PASS' : 'FAIL'} ${n}${c ? '' : ' ' + JSON.stringify(d)}`) }
const rec = () => { const calls = []; return { calls, f: async (url, init) => { calls.push({ url, body: JSON.parse(init.body), auth: init.headers.Authorization }); return { ok: true, status: 200 } } } }
const msg = { to: 'guest@real.example', subject: 'Your booking was declined', html: '<p>hi</p>', text: 'hi' }

ok('no API key: no sender', buildSender({}, async () => ({ ok: true, status: 200 })) === null)
ok('unset / unknown mode is TEST (safe default)', senderMode({}) === 'test' && senderMode({ NOTIFY_MODE: 'Production ' }) === 'test' && senderMode({ NOTIFY_MODE: 'production' }) === 'production')
ok('test mode without a test recipient: sends nothing', buildSender({ RESEND_API_KEY: 'k' }) === null)
{ const r = rec(); const s = buildSender({ RESEND_API_KEY: 'k', NOTIFY_TEST_RECIPIENT: 'me@dev.example' }, r.f); const out = await s.send(msg)
  const b = r.calls[0].body
  ok('test mode redirects to the test recipient, never the guest', JSON.stringify(b.to) === '["me@dev.example"]' && !JSON.stringify(b).includes('guest@real.example'), b)
  ok('test mode: sandbox sender, [TEST] subject, banner, no reply-to', b.from === TEST_FROM && b.subject.startsWith('[TEST] ') && b.html.includes('TEST MODE') && b.text.startsWith('TEST MODE') && !('reply_to' in b), b)
  ok('test mode reports redirected=true so the record says the guest was not e-mailed', out.redirected === true && s.mode === 'test') }
{ const r = rec(); ok('production without confirmation sends nothing even with a key and domain env', buildSender({ RESEND_API_KEY: 'k', NOTIFY_MODE: 'production' }, r.f) === null && buildSender({ RESEND_API_KEY: 'k', NOTIFY_MODE: 'production', NOTIFY_PRODUCTION_CONFIRMED: 'true' }, r.f) === null && r.calls.length === 0) }
{ const r = rec(); const s = buildSender({ RESEND_API_KEY: 'k', NOTIFY_MODE: 'production', NOTIFY_PRODUCTION_CONFIRMED: 'yes', NOTIFY_TEST_RECIPIENT: 'me@dev.example' }, r.f); const out = await s.send(msg); const b = r.calls[0].body
  ok('production (confirmed): real guest, approved sender, reply-to, no test markers; the test recipient is ignored', JSON.stringify(b.to) === '["guest@real.example"]' && b.from === PRODUCTION_FROM && b.reply_to === PRODUCTION_REPLY_TO && b.subject === msg.subject && !b.html.includes('TEST MODE') && out.redirected === false, b)
  ok('API key is only sent as the Authorization header to Resend', r.calls[0].url === 'https://api.resend.com/emails' && r.calls[0].auth === 'Bearer k' && !JSON.stringify(b).includes('"k"')) }
{ const s = buildSender({ RESEND_API_KEY: 'k', NOTIFY_TEST_RECIPIENT: 'me@dev.example' }, async () => ({ ok: false, status: 403 })); let err = ''; try { await s.send(msg) } catch (e) { err = e.message } ok('provider error surfaces (message has no recipient address)', err.includes('403') && !err.includes('@'), err) }
console.log(`\n${pass}/${pass + fail} passed`); process.exit(fail ? 1 : 0)
