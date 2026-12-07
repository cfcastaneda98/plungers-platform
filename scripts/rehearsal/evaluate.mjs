const cents = (n) => Math.round(n * 100);
export function evaluate(s, opts) {
    const out = [];
    const add = (name, ok, detail = '') => out.push({ name, ok, detail: ok ? '' : detail });
    const ours = s.stripe.refunds.filter((r) => r.metadata?.refund_request_id);
    const external = s.stripe.refunds.filter((r) => !r.metadata?.refund_request_id);
    add('TEST mode only: Stripe payment and every refund are livemode=false', !s.stripe.livemode && s.stripe.refunds.every((r) => !r.livemode));
    if (opts.expectDeclined)
        add('booking is declined', s.booking.reservation_status === 'declined', s.booking.reservation_status);
    add('exactly one refund request exists for the booking', s.requests.length === 1, `${s.requests.length} requests`);
    const req = s.requests[0];
    if (req) {
        add('the request is a decline refund and is succeeded', req.kind === 'decline' && req.status === 'succeeded', `${req.kind}/${req.status}`);
        const mine = ours.filter((r) => r.metadata.refund_request_id === req.id);
        add('Stripe has exactly ONE refund tagged with our request id (no duplicate)', mine.length === 1, `${mine.length} refunds`);
        add('that Stripe refund succeeded for exactly the requested amount', mine.length === 1 && mine[0].status === 'succeeded' && mine[0].amount === cents(req.amount), JSON.stringify(mine.map((m) => [m.status, m.amount])));
        const row = s.ledger.find((l) => l.request_id === req.id);
        add('our ledger holds that refund as succeeded, source plungers, on the right payment', !!row && row.status === 'succeeded' && row.source === 'plungers' && row.transaction_id === s.transaction.id, JSON.stringify(row));
        add('the request and the ledger point at the same Stripe refund id', !!row && mine.length === 1 && row.stripe_refund_id === mine[0].id);
    }
    add('every Stripe refund on this payment is in the ledger (nothing missing)', s.stripe.refunds.every((r) => s.ledger.some((l) => l.stripe_refund_id === r.id)), s.stripe.refunds.filter((r) => !s.ledger.some((l) => l.stripe_refund_id === r.id)).map((r) => r.id).join(','));
    add('no ledger row is attached to a different payment', s.ledger.every((l) => l.transaction_id === s.transaction.id), JSON.stringify(s.ledger.filter((l) => l.transaction_id !== s.transaction.id)));
    if (opts.expectExternal) {
        add('a refund made outside Plungers exists in Stripe', external.length >= 1, 'none found');
        add('every outside refund is in the ledger as source external, matched to THIS booking payment', external.length >= 1 && external.every((r) => { const l = s.ledger.find((x) => x.stripe_refund_id === r.id); return !!l && l.source === 'external' && l.transaction_id === s.transaction.id && l.request_id === null; }), JSON.stringify(external.map((r) => r.id)));
        add('the outside refund produced an audit entry', s.audit.some((a) => a.action === 'refund_recorded_external'));
    }
    const ledgerSucceeded = s.ledger.filter((l) => l.status === 'succeeded').reduce((a, l) => a + cents(l.amount), 0);
    add('transaction.refund_amount = sum of succeeded ledger refunds', cents(s.transaction.refund_amount) === ledgerSucceeded, `${cents(s.transaction.refund_amount)} vs ${ledgerSucceeded}`);
    add('transaction.refund_amount = what Stripe says is refunded', cents(s.transaction.refund_amount) === s.stripe.amountRefunded, `${cents(s.transaction.refund_amount)} vs ${s.stripe.amountRefunded}`);
    const expectStatus = s.stripe.amountRefunded <= 0 ? 'succeeded' : s.stripe.amountRefunded >= cents(s.transaction.amount) ? 'refunded' : 'partially_refunded';
    add('transaction status matches the refunded total', s.transaction.status === expectStatus, `${s.transaction.status} expected ${expectStatus}`);
    add('never refunded more than was paid', s.stripe.amountRefunded <= s.stripe.amountReceived, `${s.stripe.amountRefunded} > ${s.stripe.amountReceived}`);
    if (opts.expectDeclined)
        add('guest was sent the decline e-mail', s.notifications.some((n) => n.kind === 'booking_declined' && n.status === 'sent'), JSON.stringify(s.notifications));
    add('guest was sent exactly one refund-issued e-mail', s.notifications.filter((n) => n.kind === 'refund_succeeded').length === 1 && s.notifications.filter((n) => n.kind === 'refund_succeeded').every((n) => n.status === 'sent'), JSON.stringify(s.notifications));
    add('no notification is stuck failed or sending', s.notifications.every((n) => n.status === 'sent' || n.status === 'skipped'), JSON.stringify(s.notifications.filter((n) => n.status !== 'sent')));
    add('refund webhooks were received and processed, none failed', s.webhookEvents.length > 0 && s.webhookEvents.every((e) => e.status === 'processed'), JSON.stringify(s.webhookEvents));
    add('audit trail has decline, refund started and refund succeeded', ['booking_decline', 'refund_started', 'refund_succeeded'].every((a) => !opts.expectDeclined && a === 'booking_decline' ? true : s.audit.some((x) => x.action === a)), s.audit.map((a) => a.action).join(','));
    add('audit metadata never contains the host reason text', s.audit.every((a) => !('reason' in (a.metadata ?? {}))));
    return out;
}
