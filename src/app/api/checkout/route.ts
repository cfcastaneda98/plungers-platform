import { NextRequest, NextResponse } from 'next/server'
import { stripe } from '@/lib/stripe'
import { supabaseAdmin } from '@/lib/supabaseAdmin'
import { calculatePricing, isUuid, safeErrorInfo, validateBookingInput } from '@/lib/booking'

// Stripe requires a Checkout Session to live at least 30 minutes; abandoned ones then expire
// (checkout.session.expired) and the webhook cancels the pending booking.
const SESSION_MINUTES = 31
// Basic abuse limit: pending (unpaid) bookings per shopper per hour.
const MAX_PENDING_PER_HOUR = 5

function fail(status: number, error: string) {
  return NextResponse.json({ error }, { status })
}

export async function POST(request: NextRequest) {
  try {
    let body: unknown
    try {
      body = await request.json()
    } catch {
      return fail(400, 'Invalid request')
    }

    const experienceId = (body as { experienceId?: unknown } | null)?.experienceId
    if (!isUuid(experienceId)) {
      return fail(400, 'Missing required booking details')
    }

    // 1. Who is paying? Only a VERIFIED login token counts. A traveler id in the request body is ignored.
    let user: { id: string; email: string | null } | null = null
    const authHeader = request.headers.get('authorization')
    if (authHeader) {
      const token = authHeader.replace(/^Bearer\s+/i, '').trim()
      const { data, error } = await supabaseAdmin.auth.getUser(token)
      if (error || !data.user) {
        return fail(401, 'Your session has expired. Please sign in again.')
      }
      user = { id: data.user.id, email: data.user.email ?? null }
    }

    // 2. The experience must be live AND belong to an approved business.
    const { data: experience, error: expError } = await supabaseAdmin
      .from('experiences')
      .select('id, business_id, title, price, min_guests, max_guests, city, country, cover_image_url, businesses(status)')
      .eq('id', experienceId)
      .eq('status', 'active')
      .maybeSingle()

    if (expError) {
      console.error('Checkout: experience lookup failed', expError.code)
      return fail(500, 'Failed to create checkout session')
    }
    const business = Array.isArray(experience?.businesses) ? experience?.businesses[0] : experience?.businesses
    if (!experience || business?.status !== 'approved') {
      return fail(404, 'Experience not found')
    }

    // 3. Validate everything the shopper sent against the experience's own rules.
    const validation = validateBookingInput(body, {
      minGuests: experience.min_guests ?? 1,
      maxGuests: experience.max_guests ?? 10,
      isSignedIn: !!user,
    })
    if (!validation.ok) {
      return fail(validation.status, validation.error)
    }
    const { guests, bookingDate, bookingTime, guestEmail } = validation.value

    // 4. Abuse limit (pending, unpaid bookings in the last hour).
    const since = new Date(Date.now() - 60 * 60 * 1000).toISOString()
    let pendingQuery = supabaseAdmin
      .from('bookings')
      .select('id', { count: 'exact', head: true })
      .eq('status', 'pending')
      .gte('created_at', since)
    pendingQuery = user ? pendingQuery.eq('traveler_id', user.id) : pendingQuery.eq('guest_email', guestEmail as string)
    const { count: pendingCount, error: limitError } = await pendingQuery
    if (limitError) {
      console.error('Checkout: rate-limit lookup failed', limitError.code)
      return fail(500, 'Failed to create checkout session')
    }
    if ((pendingCount ?? 0) >= MAX_PENDING_PER_HOUR) {
      return fail(429, 'Too many booking attempts. Please try again later.')
    }

    // 5. Price in whole cents: what we store is exactly what Stripe will charge.
    const pricing = calculatePricing(Number(experience.price), guests)

    // 6. Record the booking FIRST. If we cannot record it, we do not take payment.
    const { data: booking, error: bookingError } = await supabaseAdmin
      .from('bookings')
      .insert({
        experience_id: experience.id,
        traveler_id: user ? user.id : null,
        guest_email: user ? null : guestEmail,
        business_id: experience.business_id,
        status: 'pending',
        guests,
        booking_date: bookingDate,
        booking_time: bookingTime,
        total_amount: pricing.total,
        currency: 'USD',
        platform_fee: pricing.platformFee,
        host_payout: pricing.hostPayout,
      })
      .select('id')
      .single()

    if (bookingError || !booking) {
      console.error('Checkout: booking insert failed', bookingError?.code)
      return fail(500, 'We could not start your booking. Please try again.')
    }

    // 7. Create the Stripe Checkout Session.
    const appUrl = process.env.NEXT_PUBLIC_APP_URL || 'https://travelplungers.com'
    const customerEmail = user?.email ?? guestEmail ?? undefined
    try {
      const session = await stripe.checkout.sessions.create({
        payment_method_types: ['card'],
        mode: 'payment',
        line_items: [
          {
            price_data: {
              currency: 'usd',
              product_data: {
                name: experience.title,
                description: `${guests} guest${guests > 1 ? 's' : ''} · ${bookingDate} · ${experience.city}, ${experience.country}`,
                images: experience.cover_image_url ? [experience.cover_image_url] : [],
              },
              unit_amount: pricing.unitAmountCents,
            },
            quantity: guests,
          },
          {
            price_data: {
              currency: 'usd',
              product_data: {
                name: 'Platform Fee',
                description: 'Plungers service fee',
              },
              unit_amount: pricing.platformFeeCents,
            },
            quantity: 1,
          },
        ],
        customer_email: customerEmail,
        client_reference_id: booking.id,
        expires_at: Math.floor(Date.now() / 1000) + SESSION_MINUTES * 60,
        payment_intent_data: {
          receipt_email: customerEmail,
          metadata: { bookingId: booking.id },
        },
        success_url: `${appUrl}/booking/success?session_id={CHECKOUT_SESSION_ID}`,
        cancel_url: `${appUrl}/experiences/${experience.id}`,
        metadata: {
          experienceId: experience.id,
          bookingId: booking.id,
          travelerId: user ? user.id : 'guest',
          guests: String(guests),
          bookingDate,
          bookingTime,
        },
      })

      if (!session.url) throw new Error('Stripe returned no checkout URL')

      // Link the session to the booking (a unique key, used for safe replays). The webhook can also
      // find the booking through the metadata above, so a failure here is logged, not fatal.
      const { error: linkError } = await supabaseAdmin
        .from('bookings')
        .update({ stripe_checkout_session_id: session.id })
        .eq('id', booking.id)
      if (linkError) console.error('Checkout: could not link session to booking', linkError.code)

      return NextResponse.json({ url: session.url })
    } catch (stripeError) {
      console.error('Checkout: Stripe session failed:', safeErrorInfo(stripeError))
      // Do not leave an orphan pending booking behind.
      const { error: cancelError } = await supabaseAdmin
        .from('bookings')
        .update({
          status: 'canceled',
          canceled_at: new Date().toISOString(),
          cancellation_reason: 'checkout_creation_failed',
        })
        .eq('id', booking.id)
        .eq('status', 'pending')
      if (cancelError) console.error('Checkout: could not cancel orphan booking', cancelError.code)
      return fail(500, 'Failed to create checkout session')
    }
  } catch (error) {
    console.error('Checkout error:', safeErrorInfo(error))
    return fail(500, 'Failed to create checkout session')
  }
}
