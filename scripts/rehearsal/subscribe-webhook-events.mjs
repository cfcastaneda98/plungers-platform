// Adds the five refund events to your existing Stripe webhook endpoint. NEVER removes an event.
// Dry run by default. Run from the project root:
//   node scripts/rehearsal/subscribe-webhook-events.mjs https://<your-site>/api/webhooks/stripe            (shows the plan)
//   node scripts/rehearsal/subscribe-webhook-events.mjs https://<your-site>/api/webhooks/stripe --apply    (makes the change)
// Uses STRIPE_SECRET_KEY from .env.local, so run it once with the TEST key, and again later with the live key when going live
// (live keys additionally need --allow-live).
import Stripe from 'stripe'
import { planSubscription, REFUND_EVENTS } from './webhook-events.mjs'

try { process.loadEnvFile('.env.local') } catch { /* env may already be set */ }
const key = process.env.STRIPE_SECRET_KEY ?? ''
const url = process.argv[2]
const apply = process.argv.includes('--apply')
if (!url || !url.startsWith('https://')) { console.error('Usage: subscribe-webhook-events.mjs https://<site>/api/webhooks/stripe [--apply] [--allow-live]'); process.exit(2) }
const live = key.startsWith('sk_live_')
if (!key.startsWith('sk_test_') && !live) { console.error('STRIPE_SECRET_KEY missing or not a Stripe secret key.'); process.exit(2) }
if (live && !process.argv.includes('--allow-live')) { console.error('This is a LIVE key. Re-run with --allow-live only when you really intend to change the live webhook.'); process.exit(2) }

const stripe = new Stripe(key)
const list = await stripe.webhookEndpoints.list({ limit: 100 })
const plan = planSubscription(list.data.map((e) => ({ id: e.id, url: e.url, enabled_events: e.enabled_events, status: e.status })), url)
console.log(`Mode: ${live ? 'LIVE' : 'TEST'}`)
if (!plan.ok) { console.error(plan.reason); console.error('Endpoints found:', plan.known.join(', ') || '(none)'); process.exit(1) }
console.log(`Endpoint ${plan.id}${plan.disabled ? '  (WARNING: endpoint is disabled)' : ''}`)
console.log(plan.add.length ? `Will add: ${plan.add.join(', ')}` : `Already subscribed to all of: ${REFUND_EVENTS.join(', ')}`)
if (!plan.add.length) process.exit(0)
if (!apply) { console.log('\nDry run only. Add --apply to make the change.'); process.exit(0) }
const updated = await stripe.webhookEndpoints.update(plan.id, { enabled_events: plan.nextEvents })
console.log('Done. Endpoint now receives:', updated.enabled_events.join(', '))
