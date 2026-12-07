import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@supabase/supabase-js'
import type Stripe from 'stripe'
import { stripe } from '@/lib/stripe'
import { supabaseAdmin } from '@/lib/supabaseAdmin'
import { isUuid } from '@/lib/booking'
import { runRefund, type ClaimError, type RefundDeps, type RefundLite } from '@/lib/payments/refundFlow'
import { refundToLite, recordRefund } from '@/lib/payments/stripeRefunds'

// Sends a refund the database has queued. WHO may do it (owners only: booking.refund), WHICH refund and the exact
// amount are decided by the database function begin_booking_refund running AS THE SIGNED-IN USER. The caller must
// send the exact amount they confirmed on screen; nothing else in the request can change the payment or amount.

function fail(status: number, error: string, code?: string) {
  return NextResponse.json({ error, code }, { status })
}

export async function POST(request: NextRequest) {
  try {
    let body: unknown
    try { body = await request.json() } catch { return fail(400, 'Invalid request') }
    const { bookingId, expectedAmount } = (body ?? {}) as { bookingId?: unknown; expectedAmount?: unknown }
    if (!isUuid(bookingId) || typeof expectedAmount !== 'number' || !Number.isFinite(expectedAmount) || expectedAmount <= 0) return fail(400, 'Invalid request')

    const token = (request.headers.get('authorization') ?? '').replace(/^Bearer\s+/i, '').trim()
    if (!token) return fail(401, 'Please sign in again.')
    const { data: auth, error: authError } = await supabaseAdmin.auth.getUser(token)
    if (authError || !auth.user) return fail(401, 'Please sign in again.')

    const asUser = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!, {
      auth: { persistSession: false, autoRefreshToken: false },
      global: { headers: { Authorization: `Bearer ${token}` } },
    })

    const deps: RefundDeps = {
      async claim(id, expected) {
        const { data, error } = await asUser.rpc('begin_booking_refund', { p_booking_id: id, p_expected_amount: expected })
        if (error) {
          const map: Record<string, ClaimError> = { '28000': 'unauthenticated', '42501': 'forbidden', P0001: 'nothing_to_refund', '40001': 'amount_changed' }
          if (!map[error.code ?? '']) console.error('Refund claim failed', error.code)
          return { error: map[error.code ?? ''] ?? 'error' }
        }
        const d = data as { not_needed?: boolean; request_id?: string; payment_intent_id?: string; amount?: number | string; currency?: string; attempt?: number }
        if (d.not_needed) return { claim: { requestId: '', paymentIntentId: '', amount: 0, currency: '', attempt: 0, notNeeded: true } }
        return { claim: { requestId: d.request_id!, paymentIntentId: d.payment_intent_id!, amount: Number(d.amount), currency: d.currency ?? 'USD', attempt: d.attempt ?? 1 } }
      },
      async retrievePaymentIntent(id) {
        const pi = await stripe.paymentIntents.retrieve(id, { expand: ['latest_charge'] })
        const charge = typeof pi.latest_charge === 'object' && pi.latest_charge ? (pi.latest_charge as Stripe.Charge) : null
        return {
          status: pi.status,
          amountReceived: pi.amount_received,
          amountRefunded: charge?.amount_refunded ?? 0,
          currency: pi.currency,
          usesConnect: Boolean(pi.transfer_data || pi.application_fee_amount || pi.on_behalf_of),
        }
      },
      async listRefunds(pi) {
        const list = await stripe.refunds.list({ payment_intent: pi, limit: 100 })
        return list.data.map(refundToLite)
      },
      async createRefund(p, key) {
        const r = await stripe.refunds.create(
          { payment_intent: p.paymentIntentId, amount: p.cents, reason: 'requested_by_customer', metadata: { refund_request_id: p.requestId, booking_id: p.bookingId } },
          { idempotencyKey: key },
        )
        return refundToLite(r)
      },
      async record(refund: RefundLite, requestId, source) { await recordRefund(refund, requestId, source) },
      async fail(requestId, message) {
        if (!requestId) return
        const { error } = await supabaseAdmin.rpc('fail_booking_refund', { p_request_id: requestId, p_message: message })
        if (error) throw error
      },
    }

    const outcome = await runRefund(deps, bookingId, expectedAmount)
    switch (outcome.kind) {
      case 'refunded':
      case 'pending':
      case 'not_needed':
        return NextResponse.json({ ok: true, state: outcome.kind })
      case 'recorded_later':
        // Stripe has the refund; our record will be completed by the webhook or the next attempt.
        return NextResponse.json({ ok: true, state: 'pending' })
      case 'manual_review':
        return fail(409, 'This payment needs a manual refund in Stripe.', 'manual_review')
      case 'failed':
        console.error('Refund failed', outcome.message)
        return fail(502, 'The refund could not be completed. Please try again.')
      case 'denied':
        if (outcome.error === 'unauthenticated') return fail(401, 'Please sign in again.')
        if (outcome.error === 'forbidden') return fail(403, 'Only an owner can send refunds.')
        if (outcome.error === 'amount_changed') return fail(409, 'The refundable amount changed. Reload and review it again.', 'amount_changed')
        if (outcome.error === 'nothing_to_refund') return fail(409, 'Nothing to refund', 'nothing_to_refund')
        return fail(500, 'Refund failed')
    }
  } catch (err) {
    console.error('Refund route error', err instanceof Error ? err.message : err)
    return fail(500, 'Refund failed')
  }
}
