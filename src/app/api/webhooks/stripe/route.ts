import { NextRequest, NextResponse } from 'next/server'
import { stripe } from '@/lib/stripe'
import { supabaseAdmin } from '@/lib/supabaseAdmin'
import { isUuid, safeErrorInfo } from '@/lib/booking'
import Stripe from 'stripe'
import { recordRefund, refundToLite } from '@/lib/payments/stripeRefunds'
import { flushNotifications } from '@/lib/notifications/dispatch'
import { IDENTITY_EVENTS, syncIdentitySession, isIdentityStatus } from '@/lib/identity/identityFlow'

// Rules for this handler:
//  * Every database call is checked. A real failure throws, we answer 500, and Stripe retries.
//  * Every step is safe to repeat (Stripe may deliver the same event more than once).
//  * Business, traveler and amounts come from OUR booking row, never from placeholders or recomputation.

async function handleCheckoutCompleted(session: Stripe.Checkout.Session) {
  if (session.payment_status !== 'paid') {
    console.warn('Checkout completed but not paid yet:', session.id)
    return
  }

  const bookingId = session.metadata?.bookingId
  if (!bookingId || !isUuid(bookingId)) {
    // Sessions created before this version (guest sessions had no booking) cannot be matched.
    console.warn('Paid checkout session without a booking id:', session.id)
    return
  }

  const { data: booking, error: lookupError } = await supabaseAdmin
    .from('bookings')
    .select('id, status, business_id, traveler_id, total_amount, platform_fee, host_payout')
    .eq('id', bookingId)
    .maybeSingle()
  if (lookupError) throw lookupError
  if (!booking) {
    console.error('Paid session for a booking that does not exist:', session.id, bookingId)
    return
  }

  // Safety net: what Stripe charged must equal what we recorded. If not, do not confirm; flag for review.
  const expectedCents = Math.round(Number(booking.total_amount) * 100)
  if (session.amount_total !== expectedCents || (session.currency ?? '').toLowerCase() !== 'usd') {
    console.error('AMOUNT MISMATCH, booking NOT confirmed (manual review needed):', {
      session: session.id,
      booking: booking.id,
      stripeCents: session.amount_total,
      expectedCents,
    })
    return
  }

  if (booking.status === 'pending') {
    const update: Record<string, unknown> = {
      status: 'confirmed',
      confirmed_at: new Date().toISOString(),
      stripe_checkout_session_id: session.id,
    }
    if (!booking.traveler_id) {
      // Guest: Stripe's verified payment details are the authority for who paid.
      const email = session.customer_details?.email?.trim().toLowerCase()
      if (email) update.guest_email = email
      if (session.customer_details?.name) update.guest_name = session.customer_details.name
    }
    const { error: updateError } = await supabaseAdmin
      .from('bookings')
      .update(update)
      .eq('id', booking.id)
      .eq('status', 'pending')
    if (updateError) throw updateError
  } else if (booking.status !== 'confirmed' && booking.status !== 'completed') {
    // e.g. canceled/refunded but money arrived: never silently confirm; a person must look.
    console.error('Paid session for a booking in status', booking.status, ':', session.id, booking.id)
    return
  }

  const paymentIntentId =
    typeof session.payment_intent === 'string' ? session.payment_intent : session.payment_intent?.id
  if (!paymentIntentId) {
    console.error('Paid session without a payment intent id:', session.id)
    return
  }

  // Unique on stripe_payment_intent_id, so a replayed event cannot create a second transaction.
  const { error: txError } = await supabaseAdmin
    .from('transactions')
    .upsert(
      [{
        booking_id: booking.id,
        traveler_id: booking.traveler_id,
        business_id: booking.business_id,
        stripe_payment_intent_id: paymentIntentId,
        amount: booking.total_amount,
        currency: 'USD',
        platform_fee: booking.platform_fee,
        host_payout: booking.host_payout,
        stripe_fee: 0,
        status: 'succeeded',
        payout_status: 'pending',
      }],
      { onConflict: 'stripe_payment_intent_id', ignoreDuplicates: true }
    )
  if (txError) throw txError
}

async function handleCheckoutExpired(session: Stripe.Checkout.Session) {
  const bookingId = session.metadata?.bookingId
  if (!bookingId || !isUuid(bookingId)) return
  const { error } = await supabaseAdmin
    .from('bookings')
    .update({
      status: 'canceled',
      canceled_at: new Date().toISOString(),
      cancellation_reason: 'checkout_expired',
    })
    .eq('id', bookingId)
    .eq('status', 'pending')
  if (error) throw error
}

// Refund events keep our ledger in step with Stripe, including refunds made in the Stripe Dashboard and partial refunds.
// The ledger is recomputed from Stripe's refund objects (never incremented), and the database ignores stale or less-final
// updates, so repeated or out-of-order deliveries cannot double count or downgrade a settled refund.
const REFUND_EVENTS = new Set(['refund.created', 'refund.updated', 'refund.failed', 'charge.refund.updated', 'charge.refunded'])

async function handleRefundEvent(event: Stripe.Event) {
  const recordOne = (r: Stripe.Refund) => {
    const lite = refundToLite(r)
    const requestId = lite.metadata.refund_request_id ?? null
    return recordRefund(lite, requestId, requestId ? 'plungers' : 'external', event.created)
  }
  if (event.type === 'charge.refunded') {
    const charge = event.data.object as Stripe.Charge
    const pi = typeof charge.payment_intent === 'string' ? charge.payment_intent : charge.payment_intent?.id
    if (!pi) return
    const list = await stripe.refunds.list({ payment_intent: pi, limit: 100 })
    for (const r of list.data) await recordOne(r)
    return
  }
  await recordOne(event.data.object as Stripe.Refund)
}

// Stripe Identity: the current status is read back from Stripe (not trusted from the event), and the database only updates
// verification sessions that WE registered, so a forged or stray event can neither create nor change anything.
async function handleIdentityEvent(event: Stripe.Event) {
  const session = event.data.object as Stripe.Identity.VerificationSession
  await syncIdentitySession({
    retrieve: async (id) => {
      const s = await stripe.identity.verificationSessions.retrieve(id)
      return { id: s.id, status: s.status, url: null, errorCode: s.last_error?.code ?? null }
    },
    record: async (id, status, code) => {
      if (!isIdentityStatus(status)) return
      const { error } = await supabaseAdmin.rpc('identity_record', { p_session_id: id, p_status: status, p_error_code: code })
      if (error) throw error
    },
  }, session.id)
}

export async function POST(request: NextRequest) {
  const body = await request.text()
  const signature = request.headers.get('stripe-signature')

  if (!signature) {
    return NextResponse.json({ error: 'Missing stripe signature' }, { status: 400 })
  }

  let event: Stripe.Event
  try {
    event = stripe.webhooks.constructEvent(body, signature, process.env.STRIPE_WEBHOOK_SECRET!)
  } catch (error) {
    console.error('Webhook signature verification failed:', safeErrorInfo(error))
    return NextResponse.json({ error: 'Invalid signature' }, { status: 400 })
  }

  if (REFUND_EVENTS.has(event.type) || IDENTITY_EVENTS.has(event.type)) {
    // Signature already verified above. De-duplicate by event id, then process.
    try {
      const { data: fresh, error: claimError } = await supabaseAdmin.rpc('claim_stripe_event', { p_event_id: event.id, p_type: event.type })
      if (claimError) throw claimError
      if (fresh === false) return NextResponse.json({ received: true, duplicate: true })
      try {
        if (IDENTITY_EVENTS.has(event.type)) {
          await handleIdentityEvent(event)
          await supabaseAdmin.rpc('finish_stripe_event', { p_event_id: event.id, p_ok: true })
        } else {
          await handleRefundEvent(event)
          await supabaseAdmin.rpc('finish_stripe_event', { p_event_id: event.id, p_ok: true })
          // Send the "refund issued" e-mail now instead of waiting for the retry job. Best effort: failures here never fail the webhook.
          await flushNotifications(5).catch((e) => console.error('Notification flush after refund event failed', safeErrorInfo(e)))
        }
      } catch (error) {
        await supabaseAdmin.rpc('finish_stripe_event', { p_event_id: event.id, p_ok: false, p_error: safeErrorInfo(error).toString().slice(0, 200) })
        throw error
      }
      return NextResponse.json({ received: true })
    } catch (error) {
      console.error('Stripe event handler error:', safeErrorInfo(error))
      return NextResponse.json({ error: 'Webhook handler failed' }, { status: 500 })
    }
  }

  try {
    switch (event.type) {
      case 'checkout.session.completed':
        await handleCheckoutCompleted(event.data.object as Stripe.Checkout.Session)
        console.log('✓ Checkout completed:', (event.data.object as Stripe.Checkout.Session).id)
        break

      case 'checkout.session.expired':
        await handleCheckoutExpired(event.data.object as Stripe.Checkout.Session)
        break

      case 'payment_intent.succeeded':
        console.log('✓ Payment succeeded:', (event.data.object as Stripe.PaymentIntent).id)
        break

      case 'payment_intent.payment_failed':
        // A declined card is NOT the end of a booking: Stripe lets the shopper retry in the same session.
        // The booking is cancelled only when the session expires (checkout.session.expired).
        console.log('✗ Payment attempt failed:', (event.data.object as Stripe.PaymentIntent).id)
        break
    }

    return NextResponse.json({ received: true })
  } catch (error) {
    console.error('Webhook handler error:', safeErrorInfo(error))
    return NextResponse.json({ error: 'Webhook handler failed' }, { status: 500 })
  }
}
