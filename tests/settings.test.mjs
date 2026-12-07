// Run from the project root: node --experimental-strip-types tests/settings.test.mjs
import { readFileSync } from 'node:fs'
import * as f from '../src/lib/business/settingsForm.ts'
let pass = 0, fail = 0
const ok = (n, c, d) => { if (c) pass++; else fail++; console.log(`${c ? 'PASS' : 'FAIL'} ${n}${c ? '' : ' ' + JSON.stringify(d)}`) }
const mem = () => { const m = new Map(); return { getItem: k => m.get(k) ?? null, setItem: (k, v) => void m.set(k, v), removeItem: k => void m.delete(k) } }

// validators
ok('name: empty / ok / long / markup / control', f.nameProblem(' ') === 'required' && f.nameProblem('Ana') === null && f.nameProblem('a'.repeat(121)) === 'tooLong' && f.nameProblem('<b>x') === 'badChars' && f.nameProblem('a\u0007b') === 'badChars')
ok('phone: optional, formats', f.phoneProblem('') === null && f.phoneProblem('+52 (656) 123-4567') === null && f.phoneProblem('12') === 'badFormat' && f.phoneProblem('abc1234567') === 'badFormat')
ok('invite email', f.inviteEmailProblem('') === 'required' && f.inviteEmailProblem('a@b.co') === null && f.inviteEmailProblem('a@b') === 'badFormat' && f.inviteEmailProblem('a b@c.co') === 'badFormat' && f.inviteEmailProblem('<a>@b.co') === 'badFormat')
ok('closure reason', f.closureReasonProblem('') === null && f.closureReasonProblem('ab') === 'tooShort' && f.closureReasonProblem('closing for winter') === null && f.closureReasonProblem('x'.repeat(501)) === 'tooLong' && f.closureReasonProblem('a<b>c') === 'badChars')
ok('password rules', JSON.stringify(f.passwordFailures('abc')) === '["pwLen","pwUpper","pwNumber"]' && f.passwordFailures('Abcdefg1').length === 0 && f.passwordFailures('abcdefg1')[0] === 'pwUpper')

// timezones, link, token
ok('timezone options keep a saved unlisted zone', f.timezoneOptions('Asia/Tokyo')[0] === 'Asia/Tokyo' && f.timezoneOptions('America/Denver').length === f.TIMEZONES.length)
const tok = 'a1'.repeat(32)
ok('invite link uses fragment, trims slash', f.inviteLink('https://x.com/', tok) === `https://x.com/invite#${tok}` && !f.inviteLink('https://x.com', tok).includes('?'))
ok('token shape', f.isValidToken(tok) && !f.isValidToken('abc') && !f.isValidToken(tok.toUpperCase()) && !f.isValidToken(null) && !f.isValidToken(tok + 'g'))
const h = await f.sha256Hex('abc')
ok('sha256 known vector', h === 'ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad', h)

// storage
{ const s = mem(); f.rememberInvite(tok, s, 1000)
  ok('recall returns token', f.recallInvite(s, 2000) === tok)
  ok('recall expires after 7 days', f.recallInvite(s, 1000 + 7 * 86400000 + 1) === null)
  f.forgetInvite(s); ok('forget clears', f.recallInvite(s, 2000) === null)
  const broken = { getItem() { throw new Error('x') }, setItem() { throw new Error('x') }, removeItem() { throw new Error('x') } }
  let threw = false; try { f.rememberInvite(tok, broken); f.recallInvite(broken); f.forgetInvite(broken) } catch { threw = true }
  ok('unavailable storage never throws', !threw) }

// error classes
const c = f.classifyInviteError
ok('invite error classes', c({ code: 'unauthenticated' }) === 'unauthenticated' && c({ code: 'forbidden' }) === 'wrongEmail' && c({ code: 'rule', message: 'You are already a member' }) !== 'wrongEmail' && c({ code: 'weird' }) === 'unknown', [c({ code: 'rule', message: 'You are already a member' })])

// i18n parity and placeholders
const en = JSON.parse(readFileSync('src/messages/en.json', 'utf8')).business, es = JSON.parse(readFileSync('src/messages/es-mx.json', 'utf8')).business
const ek = Object.keys(en), sk = new Set(Object.keys(es))
ok('i18n key parity', ek.length === sk.size && ek.every(k => sk.has(k)))
const ph = s => (s.match(/\{\w+\}/g) || []).sort().join()
ok('i18n placeholders match', ek.filter(k => ph(en[k]) !== ph(es[k])).length === 0, ek.filter(k => ph(en[k]) !== ph(es[k])))
ok('no empty strings', ek.every(k => en[k].trim() && es[k].trim()))
// every key the Settings/invite code uses exists
import { readdirSync } from 'node:fs'
const files = ['src/app/invite/InviteClient.tsx', ...readdirSync('src/app/business/[businessId]/settings').filter(x => x.endsWith('.tsx')).map(x => 'src/app/business/[businessId]/settings/' + x)]
const used = new Set(); for (const p of files) for (const m of readFileSync(p, 'utf8').matchAll(/\bt\(\s*"([A-Za-z]+)"/g)) used.add(m[1])
const missing = [...used].filter(k => !(k in en)); ok(`all ${used.size} literal keys exist`, missing.length === 0, missing)

console.log(`\n${pass} passed, ${fail} failed`); process.exit(fail ? 1 : 0)
