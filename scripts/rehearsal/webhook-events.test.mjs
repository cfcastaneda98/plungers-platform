import { planSubscription, REFUND_EVENTS } from './webhook-events.mjs'
let pass = 0, fail = 0
const ok = (n, c, d) => { if (c) pass++; else fail++; console.log(`${c ? 'PASS' : 'FAIL'} ${n}${c ? '' : ' ' + JSON.stringify(d)}`) }
const U = 'https://x.example/api/webhooks/stripe'
const base = ['checkout.session.completed', 'checkout.session.expired']
let p = planSubscription([{ id: 'we_1', url: U, enabled_events: base, status: 'enabled' }], U)
ok('adds exactly the five refund events and keeps the existing ones', p.ok && p.add.length === 5 && REFUND_EVENTS.every((e) => p.nextEvents.includes(e)) && base.every((e) => p.nextEvents.includes(e)), p)
p = planSubscription([{ id: 'we_1', url: U, enabled_events: [...base, 'refund.created', 'charge.refunded'], status: 'enabled' }], U)
ok('only adds what is missing', p.add.join() === 'refund.updated,refund.failed,charge.refund.updated', p)
p = planSubscription([{ id: 'we_1', url: U, enabled_events: [...base, ...REFUND_EVENTS], status: 'enabled' }], U)
ok('already complete: nothing to add', p.ok && p.add.length === 0)
p = planSubscription([{ id: 'we_1', url: U, enabled_events: ['*'], status: 'enabled' }], U)
ok('wildcard endpoint is left alone', p.ok && p.add.length === 0)
p = planSubscription([{ id: 'we_9', url: 'https://other.example/x', enabled_events: base, status: 'enabled' }], U)
ok('unknown URL: no change, lists what exists', !p.ok && p.known.length === 1)
p = planSubscription([{ id: 'we_1', url: U, enabled_events: base, status: 'disabled' }], U)
ok('disabled endpoint is flagged', p.ok && p.disabled === true)
console.log(`\n${pass}/${pass + fail} passed`); process.exit(fail ? 1 : 0)
