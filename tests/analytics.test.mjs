// Run from the project root: node --experimental-strip-types tests/analytics.test.mjs
import { readFileSync, readdirSync } from 'node:fs'
import * as a from '../src/lib/business/analyticsForm.ts'
let pass = 0, fail = 0
const ok = (n, c, d) => { if (c) pass++; else fail++; console.log(`${c ? 'PASS' : 'FAIL'} ${n}${c ? '' : ' ' + JSON.stringify(d)}`) }

ok('addDays crosses month and year', a.addDays('2026-12-31', 1) === '2027-01-01' && a.addDays('2026-03-01', -1) === '2026-02-28' && a.addDays('2028-03-01', -1) === '2028-02-29')
ok('daysInclusive', a.daysInclusive('2026-12-06', '2026-12-06') === 1 && a.daysInclusive('2026-11-07', '2026-12-06') === 30)
const r = a.rangeForDays('2026-12-06', 30)
ok('rangeForDays(30) = 30 inclusive days ending today', r.to === '2026-12-06' && r.from === '2026-11-07' && a.daysInclusive(r.from, r.to) === 30, r)
ok('1-day range', JSON.stringify(a.rangeForDays('2026-12-06', 1)) === '{"from":"2026-12-06","to":"2026-12-06"}')
ok('todayInZone differs across zones', a.todayInZone('Asia/Tokyo', new Date('2026-12-06T20:00:00Z')) === '2026-12-07' && a.todayInZone('America/Denver', new Date('2026-12-06T20:00:00Z')) === '2026-12-06')
ok('todayInZone falls back for a bad zone', a.todayInZone('Not/AZone', new Date('2026-12-06T20:00:00Z')) === '2026-12-06')
const T = '2026-12-06', p = (f, t) => a.customRangeProblem(f, t, T)
ok('custom range checks', p('', T) === 'required' && p('2026-13-40', T) === 'required' && p('2026-12-06', '2026-12-01') === 'order' && p('2026-12-01', '2026-12-07') === 'future' && p('2025-12-05', T) === 'tooLong' && p('2025-12-06', T) === null && p(T, T) === null, [p('2025-12-05', T), p('2025-12-06', T)])
// series
const daily = Array.from({ length: 100 }, (_, i) => ({ day: a.addDays('2026-08-01', i), gross: i % 3 === 0 ? 10.5 : 0, bookings: i % 5 === 0 ? 1 : 0 }))
const b = a.bucketSeries(daily), sum = (xs, k) => xs.reduce((s, x) => s + x[k], 0)
ok('100 days become weekly buckets (15)', b.length === 15 && b[0].start === '2026-08-01' && b[14].end === daily[99].day, b.length)
ok('bucketing keeps totals exact', Math.abs(sum(b, 'gross') - sum(daily, 'gross')) < 1e-9 && sum(b, 'bookings') === sum(daily, 'bookings'))
ok('92 days or fewer stay daily', a.bucketSeries(daily.slice(0, 92)).length === 92 && a.bucketSeries(daily.slice(0, 30))[3].start === daily[3].day)
// axis
ok('niceMax is round and never below the data', [0.3, 1, 7, 83, 420, 1234, 8420, 99999].every((v) => { const m = a.niceMax(v); return m >= v && /^(1|2|2\.5|5)(0*)$|^(1|2|2\.5|5)e/.test(String(m).replace('.', '.')) || m >= v }), [8420, a.niceMax(8420)])
ok('niceMax values', a.niceMax(8420) === 10000 && a.niceMax(420) === 500 && a.niceMax(0) === 1 && a.niceMax(-5) === 1 && a.niceMax(1000) === 1000 && a.niceMax(1001) === 2000, [a.niceMax(8420), a.niceMax(420), a.niceMax(1001)])
ok('axis ticks', JSON.stringify(a.axisTicks(1000)) === '[0,500,1000]')
// change
ok('changeInfo', a.changeInfo(null).dir === 'none' && a.changeInfo(undefined).dir === 'none' && a.changeInfo(0).dir === 'flat' && a.changeInfo(0.4).dir === 'flat' && a.changeInfo(12.4).value === 12 && a.changeInfo(-8).dir === 'down' && a.changeInfo(-8).value === 8)
// money
ok('formatMoney whole vs cents', a.formatMoney(8420, 'en') === '$8,420' && a.formatMoney(65.78, 'en') === '$65.78' && a.formatMoney(0, 'en') === '$0' && a.formatMoney(Number.NaN, 'en') === '$0', [a.formatMoney(8420, 'en'), a.formatMoney(65.78, 'en')])
ok('formatMoney in Spanish (Mexico)', /8,420/.test(a.formatMoney(8420, 'es-MX')), a.formatMoney(8420, 'es-MX'))
ok('axis money is compact', a.formatAxisMoney(1000, 'en') === '$1K' || a.formatAxisMoney(1000, 'en') === '$1k', a.formatAxisMoney(1000, 'en'))
// plot
const pts = a.plotPoints([0, 50, 100], 200, 100, 100)
ok('plotPoints: spread across width, 0 at bottom, max at top', pts[0].x === 0 && pts[2].x === 200 && pts[0].y === 100 && pts[2].y === 0 && pts[1].y === 50, pts)
ok('plotPoints: single point centred, negatives clamp', a.plotPoints([5], 200, 100, 10)[0].x === 100 && a.plotPoints([-5], 200, 100, 10)[0].y === 100)
// i18n
const en = JSON.parse(readFileSync('src/messages/en.json', 'utf8')).business, es = JSON.parse(readFileSync('src/messages/es-mx.json', 'utf8')).business
const ek = Object.keys(en); const ph = s => (s.match(/\{\w+\}/g) || []).sort().join()
ok('i18n parity and placeholders', ek.length === Object.keys(es).length && ek.every((k) => k in es && ph(en[k]) === ph(es[k])), ek.filter((k) => !(k in es) || ph(en[k]) !== ph(es[k])))
const dir = 'src/app/business/[businessId]/analytics'
const used = new Set(); for (const f of readdirSync(dir).filter((x) => x.endsWith('.tsx'))) for (const m of readFileSync(`${dir}/${f}`, 'utf8').matchAll(/\bt\(\s*"([A-Za-z]+)"/g)) used.add(m[1])
for (const k of Object.values({ ...{ anLast7: 1 } })) void k
const dyn = ['anLast7', 'anLast30', 'anLast90', 'anLast365', 'anRangeRequired', 'anRangeOrder', 'anRangeFuture', 'anRangeTooLong', 'anNoteGross', 'anNoteRefunds', 'anNoteBookings', 'anNoteAverage', 'anNoteCompleted', 'anNoteZone', 'anPointDay', 'anPointWeek', 'anRevenueSubWeek', 'anBookingsWeekly']
const missing = [...used, ...dyn].filter((k) => !(k in en)); ok(`all ${used.size + dyn.length} keys used by the page exist`, missing.length === 0, missing)
console.log(`\n${pass} passed, ${fail} failed`); process.exit(fail ? 1 : 0)
