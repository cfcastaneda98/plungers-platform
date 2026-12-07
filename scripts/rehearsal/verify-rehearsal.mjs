// Read-only verifier for the Stripe TEST-mode refund rehearsal (see docs/REHEARSAL_RUNBOOK.md).
// Run from the project root:  node scripts/rehearsal/verify-rehearsal.mjs PL-XXXXXX [--simulate-dashboard-refund 1000] [--expect-external]
// It refuses to run with a live Stripe key. --simulate-dashboard-refund creates a refund through the API WITHOUT our metadata,
// which Stripe and our webhook treat exactly like one made in the Dashboard.
import Stripe from 'stripe';
import { createClient } from '@supabase/supabase-js';
import { evaluate } from './evaluate.mjs';
try {
    process.loadEnvFile('.env.local');
}
catch { /* env may already be set */ }
const key = process.env.STRIPE_SECRET_KEY ?? '';
if (!key.startsWith('sk_test_')) {
    console.error('STOP: STRIPE_SECRET_KEY is not a TEST key (sk_test_...). Nothing was done.');
    process.exit(2);
}
const url = process.env.NEXT_PUBLIC_SUPABASE_URL, svc = process.env.SUPABASE_SERVICE_ROLE_KEY;
if (!url || !svc) {
    console.error('Missing NEXT_PUBLIC_SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY');
    process.exit(2);
}
const ref = process.argv[2];
if (!ref || !/^PL-[A-Z0-9]+$/i.test(ref)) {
    console.error('Usage: verify-rehearsal.mjs PL-XXXXXX [--simulate-dashboard-refund CENTS] [--expect-external]');
    process.exit(2);
}
const simIdx = process.argv.indexOf('--simulate-dashboard-refund');
const simCents = simIdx > -1 ? Number(process.argv[simIdx + 1]) : 0;
const expectExternal = process.argv.includes('--expect-external') || simCents > 0;
const stripe = new Stripe(key);
const db = createClient(url, svc, { auth: { persistSession: false, autoRefreshToken: false } });
const must = (r) => { if (r.error || r.data == null) {
    console.error('Database read failed', r.error);
    process.exit(2);
} return r.data; };
async function snapshot() {
    const booking = must(await db.from('bookings').select('id, reference, reservation_status').eq('reference', ref.toUpperCase()).maybeSingle());
    const tx = must(await db.from('transactions').select('id, amount, status, refund_amount, stripe_payment_intent_id').eq('booking_id', booking.id).order('created_at', { ascending: false }).limit(1).maybeSingle());
    const pi = await stripe.paymentIntents.retrieve(tx.stripe_payment_intent_id, { expand: ['latest_charge'] });
    const charge = typeof pi.latest_charge === 'object' && pi.latest_charge ? pi.latest_charge : null;
    const refunds = await stripe.refunds.list({ payment_intent: pi.id, limit: 100 });
    const requests = must(await db.from('booking_refund_requests').select('id, status, amount, kind').eq('booking_id', booking.id));
    const ledger = must(await db.from('stripe_refunds').select('stripe_refund_id, status, amount, source, request_id, transaction_id').eq('payment_intent_id', pi.id));
    const notifications = must(await db.from('guest_notifications').select('kind, status').eq('booking_id', booking.id));
    const events = must(await db.from('stripe_webhook_events').select('type, status').in('type', ['refund.created', 'refund.updated', 'refund.failed', 'charge.refunded', 'charge.refund.updated']));
    const audit = must(await db.from('audit_events').select('action, metadata').eq('entity_id', booking.id));
    return {
        booking: { id: booking.id, reference: booking.reference, reservation_status: booking.reservation_status },
        transaction: { id: tx.id, amount: Number(tx.amount), status: tx.status, refund_amount: Number(tx.refund_amount ?? 0), payment_intent: pi.id },
        stripe: { livemode: pi.livemode, amountReceived: pi.amount_received, amountRefunded: charge?.amount_refunded ?? 0,
            refunds: refunds.data.map((r) => ({ id: r.id, status: r.status ?? 'pending', amount: r.amount, livemode: r.livemode, metadata: (r.metadata ?? {}) })) },
        requests: requests.map((r) => ({ id: r.id, status: r.status, amount: Number(r.amount), kind: r.kind })),
        ledger: ledger.map((l) => ({ ...l, amount: Number(l.amount) })),
        notifications, webhookEvents: events, audit: audit.map((a) => ({ action: a.action, metadata: (a.metadata ?? {}) })),
    };
}
if (simCents > 0) {
    const before = await snapshot();
    console.log(`Creating a TEST refund of ${simCents} cents on ${before.transaction.payment_intent} (no Plungers metadata, like the Dashboard)...`);
    const r = await stripe.refunds.create({ payment_intent: before.transaction.payment_intent, amount: simCents });
    console.log(`  created ${r.id} (${r.status}). Waiting for the webhook...`);
    for (let i = 0; i < 12; i++) {
        await new Promise((res) => setTimeout(res, 5000));
        const { data } = await db.from('stripe_refunds').select('stripe_refund_id').eq('stripe_refund_id', r.id);
        if (data?.length) {
            console.log('  recorded by our webhook.');
            break;
        }
    }
}
const snap = await snapshot();
const checks = evaluate(snap, { expectExternal, expectDeclined: true });
for (const c of checks)
    console.log(`${c.ok ? 'PASS' : 'FAIL'} ${c.name}${c.ok ? '' : '  -> ' + c.detail}`);
const bad = checks.filter((c) => !c.ok).length;
console.log(`\n${checks.length - bad}/${checks.length} checks passed`);
process.exit(bad ? 1 : 0);
