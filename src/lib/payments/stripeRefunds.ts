import type Stripe from 'stripe'
import { supabaseAdmin } from '@/lib/supabaseAdmin'
import type { RefundLite } from './refundFlow'

const KNOWN = ['pending', 'requires_action', 'succeeded', 'failed', 'canceled'] as const

export function refundToLite(r: Stripe.Refund): RefundLite {
  const pi = typeof r.payment_intent === 'string' ? r.payment_intent : r.payment_intent?.id ?? ''
  const status = (KNOWN as readonly string[]).includes(r.status ?? '') ? (r.status as RefundLite['status']) : 'pending'
  return { id: r.id, status, amount: r.amount, currency: r.currency, created: r.created, paymentIntentId: pi, metadata: (r.metadata ?? {}) as Record<string, string> }
}

/** Writes one Stripe refund into our ledger (idempotent; the database ignores stale or less-final updates). */
export async function recordRefund(refund: RefundLite, requestId: string | null, source: 'plungers' | 'external', eventCreated?: number): Promise<void> {
  if (!refund.paymentIntentId) return // a refund without a payment intent cannot be matched to a booking
  const { error } = await supabaseAdmin.rpc('record_stripe_refund', {
    p_stripe_refund_id: refund.id,
    p_payment_intent_id: refund.paymentIntentId,
    p_amount_cents: refund.amount,
    p_currency: refund.currency,
    p_status: refund.status,
    p_request_id: requestId,
    p_event_created: eventCreated ?? refund.created,
    p_source: source,
  })
  if (error) throw error
}
