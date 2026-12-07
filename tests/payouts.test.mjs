// Run from the project root: node --experimental-strip-types tests/payouts.test.mjs
import { readFileSync, readdirSync } from 'node:fs'
import * as p from '../src/lib/business/payoutsForm.ts'
let pass = 0, fail = 0
const ok = (n, c, d) => { if (c) pass++; else fail++; console.log(`${c ? 'PASS' : 'FAIL'} ${n}${c ? '' : ' ' + JSON.stringify(d)}`) }
const en = JSON.parse(readFileSync('src/messages/en.json', 'utf8')).business, es = JSON.parse(readFileSync('src/messages/es-mx.json', 'utf8')).business

const states = ['not_connected', 'onboarding_incomplete', 'action_required', 'under_review', 'connected']
ok('every account state has a badge, message and tone', states.every((s) => { const v = p.accountView(s); return v.badge in en && v.message in en && v.tone in p.TONES }))
ok('only "connected" is green; "action_required" is red', states.filter((s) => p.accountView(s).tone === 'good').join() === 'connected' && p.accountView('action_required').tone === 'bad')
ok('an unknown state falls back to "not set up", never "connected"', p.accountView('something_new').badge === 'poBadgeNone')
ok('transfer states map: created=Sent, reversed=Reversed, failed=Failed', p.transferView('created').badge === 'poTrSent' && p.transferView('reversed').badge === 'poTrReversed' && p.transferView('failed').badge === 'poTrFailed')
ok('an unknown transfer state is shown as failed (never as sent)', p.transferView('weird').badge === 'poTrFailed')
ok('netTransfer', p.netTransfer({ amount: 350, reversed_amount: 100, status: 'reversed' }) === 250 && p.netTransfer({ amount: 200, reversed_amount: 0, status: 'failed' }) === 0 && p.netTransfer({ amount: 50, reversed_amount: 80, status: 'reversed' }) === 0 && p.netTransfer({ amount: '10.50', reversed_amount: '0.50', status: 'created' }) === 10)
const a = [{ id: '1' }, { id: '2' }], b = [{ id: '2' }, { id: '3' }]
ok('mergePages drops repeats, keeps order', JSON.stringify(p.mergePages(a, b)) === '[{"id":"1"},{"id":"2"},{"id":"3"}]' && p.mergePages([], b).length === 2 && p.mergePages(a, []).length === 2)
ok('page size is within the database limit (1-100)', p.PAGE_SIZE >= 1 && p.PAGE_SIZE <= 100)
// no payout wording that promises or invents things
const text = Object.entries(en).filter(([k]) => k.startsWith('po')).map(([, v]) => v).join(' ').toLowerCase()
ok('copy never promises timing or a bank payout date', !/\b(within|business days|tomorrow|next day|guarantee)/.test(text), text.match(/\b(within|business days|tomorrow|guarantee)/))
ok('onboarding entry is OFF until the client approves the architecture', p.PAYOUT_ONBOARDING_ENABLED === false)
ok('onboarding labels exist for every state', states.every((s) => p.onboardingLabel(s) in en) && p.onboardingLabel('not_connected') === 'poOnbSetup' && p.onboardingLabel('action_required') === 'poOnbUpdate')
const allText = Object.entries(en).filter(([k]) => k.startsWith('po')).map(([, v]) => v).join(' ').toLowerCase()
ok('copy never points to a support inbox or contact that is unverified', !/support|@|contact/.test(allText), allText.match(/support|contact/))
ok('copy never states a fee percentage or a schedule', !/\d+\s?%|daily|weekly|monthly|after the experience/.test(allText))
const ek = Object.keys(en), ph = (s) => (s.match(/\{\w+\}/g) || []).sort().join()
ok('i18n parity and placeholders', ek.length === Object.keys(es).length && ek.every((k) => k in es && ph(en[k]) === ph(es[k])), ek.filter((k) => !(k in es) || ph(en[k]) !== ph(es[k])))
const dir = 'src/app/business/[businessId]/payouts', used = new Set()
for (const f of readdirSync(dir).filter((x) => x.endsWith('.tsx'))) for (const m of readFileSync(`${dir}/${f}`, 'utf8').matchAll(/\bt\(\s*"([A-Za-z]+)"/g)) used.add(m[1])
const dyn = ['poBadgeConnected', 'poBadgeReview', 'poBadgeAction', 'poBadgeIncomplete', 'poBadgeNone', 'poMsgConnected', 'poMsgReview', 'poMsgAction', 'poMsgIncomplete', 'poMsgNone', 'poTrSent', 'poTrReversed', 'poTrFailed', 'poNoteTransfers', 'poNoteSent', 'poNoteGross', 'poNoteSensitive', 'poOnbSetup', 'poOnbContinue', 'poOnbUpdate', 'poOnbManage']
const missing = [...used, ...dyn].filter((k) => !(k in en)); ok(`all ${used.size + dyn.length} keys used by the page exist`, missing.length === 0, missing)
console.log(`\n${pass} passed, ${fail} failed`); process.exit(fail ? 1 : 0)
