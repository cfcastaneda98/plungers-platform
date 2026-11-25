// Pure helpers for the booking checkout (no network, no database).
// Kept separate from the route handlers so the rules are easy to read and test.

// Must match TIME_SLOTS in src/app/experiences/[id]/ExperienceDetailClient.tsx.
export const BOOKING_TIME_SLOTS = [
  '08:00', '09:00', '10:00', '11:00',
  '12:00', '13:00', '14:00', '15:00',
  '16:00', '17:00', '18:00',
] as const

// INTERIM: this reproduces the fee the live site already charges (10% on top of the price).
// The real fee model is still an open client decision, so it lives in exactly one place.
export const PLATFORM_FEE_RATE = 0.1

const MAX_DAYS_AHEAD = 730
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

export function isUuid(value: unknown): value is string {
  return typeof value === 'string' && UUID_RE.test(value)
}

export interface Pricing {
  unitAmountCents: number
  subtotalCents: number
  platformFeeCents: number
  totalCents: number
  // Dollar amounts with two decimals, as stored in numeric(10,2) columns.
  subtotal: number
  platformFee: number
  hostPayout: number
  total: number
}

// All maths is done in whole cents, so Stripe's total and our stored total can never drift apart.
export function calculatePricing(priceDollars: number, guests: number): Pricing {
  const unitAmountCents = Math.round(priceDollars * 100)
  const subtotalCents = unitAmountCents * guests
  const platformFeeCents = Math.round(subtotalCents * PLATFORM_FEE_RATE)
  const totalCents = subtotalCents + platformFeeCents
  return {
    unitAmountCents,
    subtotalCents,
    platformFeeCents,
    totalCents,
    subtotal: subtotalCents / 100,
    platformFee: platformFeeCents / 100,
    hostPayout: (subtotalCents - platformFeeCents) / 100,
    total: totalCents / 100,
  }
}

export interface BookingInput {
  guests: number
  bookingDate: string
  bookingTime: string
  guestEmail: string | null
}

export type Validation<T> =
  | { ok: true; value: T }
  | { ok: false; status: number; error: string }

function fail(error: string, status = 400): { ok: false; status: number; error: string } {
  return { ok: false, status, error }
}

function utcDateString(d: Date): string {
  return d.toISOString().split('T')[0]
}

function isRealCalendarDate(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false
  const [y, m, d] = value.split('-').map(Number)
  const dt = new Date(Date.UTC(y, m - 1, d))
  return dt.getUTCFullYear() === y && dt.getUTCMonth() === m - 1 && dt.getUTCDate() === d
}

export function validateBookingInput(
  raw: unknown,
  rules: { minGuests: number; maxGuests: number; isSignedIn: boolean; now?: Date }
): Validation<BookingInput> {
  if (typeof raw !== 'object' || raw === null) return fail('Missing required booking details')
  const body = raw as Record<string, unknown>
  const now = rules.now ?? new Date()

  const guests = body.guests
  const minGuests = Math.max(1, rules.minGuests)
  if (typeof guests !== 'number' || !Number.isInteger(guests) || guests < minGuests || guests > rules.maxGuests) {
    return fail(`Number of guests must be between ${minGuests} and ${rules.maxGuests}`)
  }

  const bookingDate = body.bookingDate
  if (typeof bookingDate !== 'string' || !isRealCalendarDate(bookingDate)) {
    return fail('Please choose a valid date')
  }
  const today = utcDateString(now)
  const latest = utcDateString(new Date(now.getTime() + MAX_DAYS_AHEAD * 86_400_000))
  if (bookingDate < today) return fail('That date has already passed')
  if (bookingDate > latest) return fail('That date is too far in the future')

  const bookingTime = body.bookingTime
  if (typeof bookingTime !== 'string' || !(BOOKING_TIME_SLOTS as readonly string[]).includes(bookingTime)) {
    return fail('Please choose a valid time')
  }

  let guestEmail: string | null = null
  if (!rules.isSignedIn) {
    const email = typeof body.guestEmail === 'string' ? body.guestEmail.trim().toLowerCase() : ''
    if (!email || email.length > 254 || !EMAIL_RE.test(email)) {
      return fail('Please enter a valid email address for your receipt')
    }
    guestEmail = email
  }

  return { ok: true, value: { guests, bookingDate, bookingTime, guestEmail } }
}

// For server logs: only the error type/code and message. Never the whole object, which can echo customer
// data (Stripe signature errors include the payload; database errors include the failing row).
export function safeErrorInfo(error: unknown): string {
  if (typeof error !== 'object' || error === null) return String(error)
  const e = error as { name?: unknown; type?: unknown; code?: unknown; message?: unknown }
  const label = [e.type ?? e.name, e.code].filter((x) => typeof x === 'string' && x).join('/')
  const message = typeof e.message === 'string' ? e.message.split('\n')[0].slice(0, 200) : ''
  return [label, message].filter(Boolean).join(': ') || 'unknown error'
}
