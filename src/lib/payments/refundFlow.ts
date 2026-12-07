// The refund procedure, free of Stripe/Supabase imports so every branch can be tested with fakes.
// Order of safety: database claim (permission, exact amount, one-at-a-time) -> check the payment in Stripe
// -> reconcile refunds Stripe already has -> create only if none exists -> record. See docs/REFUND_DESIGN.md.

export interface RefundLite {
  id: string
  status: 'pending' | 'requires_action' | 'succeeded' | 'failed' | 'canceled'
  amount: number // minor units (cents)
  currency: string
  created: number // unix seconds
  paymentIntentId: string
  metadata: Record<string, string>
}

export interface Claim {
  requestId: string
  paymentIntentId: string
  amount: number // dollars, exactly what the person confirmed
  currency: string
  attempt: number
  notNeeded?: boolean
}

export interface PaymentIntentLite {
  status: string
  amountReceived: number // cents
  amountRefunded: number // cents (all refunds Stripe knows about, including Dashboard ones)
  currency: string
  usesConnect: boolean // transfer_data, application fee or on_behalf_of present
}

export type ClaimError = 'unauthenticated' | 'forbidden' | 'nothing_to_refund' | 'amount_changed' | 'error'

export interface RefundDeps {
  claim(bookingId: string, expectedAmount: number): Promise<{ claim: Claim } | { error: ClaimError }>
  retrievePaymentIntent(id: string): Promise<PaymentIntentLite>
  listRefunds(paymentIntentId: string): Promise<RefundLite[]>
  createRefund(params: { paymentIntentId: string; cents: number; requestId: string; bookingId: string }, idempotencyKey: string): Promise<RefundLite>
  record(refund: RefundLite, requestId: string | null, source: 'plungers' | 'external'): Promise<void>
  fail(requestId: string, message: string): Promise<void>
}

export type RefundOutcome =
  | { kind: 'refunded' | 'pending' }
  | { kind: 'not_needed' }
  | { kind: 'recorded_later' } // money moved, our record write failed; the next attempt finds the refund in Stripe and records it
  | { kind: 'manual_review' } // Connect charge: transfers / application fees must be decided by a person
  | { kind: 'failed'; message: string }
  | { kind: 'denied'; error: ClaimError }

export const idempotencyKey = (requestId: string, attempt: number) => `plungers-refund-${requestId}-${attempt}`

export async function runRefund(deps: RefundDeps, bookingId: string, expectedAmount: number): Promise<RefundOutcome> {
  const claimed = await deps.claim(bookingId, expectedAmount)
  if ('error' in claimed) return { kind: 'denied', error: claimed.error }
  const c = claimed.claim
  if (c.notNeeded) return { kind: 'not_needed' }

  const cents = Math.round(c.amount * 100)
  if (!Number.isInteger(cents) || cents <= 0) {
    await deps.fail(c.requestId, 'invalid amount')
    return { kind: 'failed', message: 'invalid amount' }
  }

  try {
    const pi = await deps.retrievePaymentIntent(c.paymentIntentId)
    if (pi.usesConnect) {
      await deps.fail(c.requestId, 'This charge used Stripe Connect transfers or fees; a person must refund it so they can decide how to treat them.')
      return { kind: 'manual_review' }
    }
    if (pi.status !== 'succeeded' || pi.currency.toLowerCase() !== c.currency.toLowerCase()) {
      await deps.fail(c.requestId, 'payment is not refundable')
      return { kind: 'failed', message: 'payment is not refundable' }
    }
    if (cents > pi.amountReceived - pi.amountRefunded) {
      await deps.fail(c.requestId, 'amount exceeds what is still refundable in Stripe')
      return { kind: 'failed', message: 'amount exceeds what is still refundable' }
    }

    // Reconcile first: bring every refund Stripe already has (ours from an earlier attempt, or Dashboard refunds) into our ledger.
    const existing = await deps.listRefunds(c.paymentIntentId)
    for (const r of existing) await deps.record(r, r.metadata?.refund_request_id ?? null, r.metadata?.refund_request_id ? 'plungers' : 'external')
    const mine = existing.find((r) => r.metadata?.refund_request_id === c.requestId && r.status !== 'failed' && r.status !== 'canceled')
    if (mine) return { kind: mine.status === 'succeeded' ? 'refunded' : 'pending' }

    let created: RefundLite
    try {
      created = await deps.createRefund({ paymentIntentId: c.paymentIntentId, cents, requestId: c.requestId, bookingId }, idempotencyKey(c.requestId, c.attempt))
    } catch (e) {
      const message = e instanceof Error ? e.message : 'refund failed'
      await deps.fail(c.requestId, message)
      return { kind: 'failed', message }
    }
    try {
      await deps.record(created, c.requestId, 'plungers')
    } catch {
      return { kind: 'recorded_later' }
    }
    return { kind: created.status === 'succeeded' ? 'refunded' : 'pending' }
  } catch (e) {
    // a lookup failed before anything was created: release the claim so it can be retried
    const message = e instanceof Error ? e.message : 'refund failed'
    await deps.fail(c.requestId, message).catch(() => undefined)
    return { kind: 'failed', message }
  }
}
