import { evaluate } from './evaluate.mjs';
let pass = 0, fail = 0;
const ok = (n, c, d) => { if (c) pass++; else fail++; console.log(`${c ? 'PASS' : 'FAIL'} ${n}${c ? '' : ' ' + JSON.stringify(d)}`); };
const good = () => ({
    booking: { id: 'b1', reference: 'PL-AAAAAA', reservation_status: 'declined' },
    transaction: { id: 't1', amount: 110, status: 'refunded', refund_amount: 110, payment_intent: 'pi_1' },
    stripe: { livemode: false, amountReceived: 11000, amountRefunded: 11000, refunds: [
            { id: 're_ours', status: 'succeeded', amount: 8000, livemode: false, metadata: { refund_request_id: 'rq1' } },
            { id: 're_dash', status: 'succeeded', amount: 3000, livemode: false, metadata: {} }
        ] },
    requests: [{ id: 'rq1', status: 'succeeded', amount: 80, kind: 'decline' }],
    ledger: [
        { stripe_refund_id: 're_ours', status: 'succeeded', amount: 80, source: 'plungers', request_id: 'rq1', transaction_id: 't1' },
        { stripe_refund_id: 're_dash', status: 'succeeded', amount: 30, source: 'external', request_id: null, transaction_id: 't1' }
    ],
    notifications: [{ kind: 'booking_declined', status: 'sent' }, { kind: 'refund_succeeded', status: 'sent' }],
    webhookEvents: [{ type: 'refund.created', status: 'processed' }, { type: 'charge.refunded', status: 'processed' }],
    audit: [{ action: 'booking_decline', metadata: { reason_given: true } }, { action: 'refund_started', metadata: {} }, { action: 'refund_succeeded', metadata: {} }, { action: 'refund_recorded_external', metadata: {} }],
});
const o = { expectExternal: true, expectDeclined: true };
const failing = (s) => evaluate(s, o).filter((c) => !c.ok).map((c) => c.name);
ok('a fully consistent rehearsal passes every check', failing(good()).length === 0, failing(good()));
{
    const s = good();
    s.stripe.refunds.push({ id: 're_dup', status: 'succeeded', amount: 8000, livemode: false, metadata: { refund_request_id: 'rq1' } });
    ok('a duplicate refund for one request is caught', failing(s).some((n) => n.includes('exactly ONE')), failing(s));
}
{
    const s = good();
    s.transaction.refund_amount = 80;
    s.transaction.status = 'partially_refunded';
    ok('transaction not reflecting the outside refund is caught', failing(s).some((n) => n.includes('what Stripe says')), failing(s));
}
{
    const s = good();
    s.ledger = s.ledger.filter((l) => l.stripe_refund_id !== 're_dash');
    s.transaction.refund_amount = 80;
    ok('outside refund missing from ledger is caught', failing(s).some((n) => n.includes('every Stripe refund') || n.includes('outside refund')), failing(s));
}
{
    const s = good();
    s.ledger[1].transaction_id = 't_other';
    ok('outside refund matched to the wrong payment is caught', failing(s).some((n) => n.includes('right payment') || n.includes('different payment') || n.includes('THIS booking')), failing(s));
}
{
    const s = good();
    s.stripe.livemode = true;
    ok('live mode is flagged', failing(s).some((n) => n.includes('TEST mode')), failing(s));
}
{
    const s = good();
    s.webhookEvents.push({ type: 'refund.updated', status: 'failed' });
    ok('a failed webhook event is caught', failing(s).some((n) => n.includes('webhooks')), failing(s));
}
{
    const s = good();
    s.notifications = [{ kind: 'booking_declined', status: 'sent' }];
    ok('missing refund e-mail is caught', failing(s).some((n) => n.includes('refund-issued')), failing(s));
}
{
    const s = good();
    s.audit[0].metadata = { reason: 'sold out' };
    ok('reason text in audit is caught', failing(s).some((n) => n.includes('reason text')), failing(s));
}
{
    const s = good();
    s.stripe.amountRefunded = 12000;
    s.transaction.refund_amount = 120;
    s.ledger[0].amount = 90;
    ok('refunding more than paid is caught', failing(s).some((n) => n.includes('more than was paid')), failing(s));
}
console.log(`\n${pass}/${pass + fail} passed`);
process.exit(fail ? 1 : 0);
