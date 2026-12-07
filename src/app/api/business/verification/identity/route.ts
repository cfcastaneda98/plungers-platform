import { NextRequest, NextResponse } from 'next/server'
import type Stripe from 'stripe'
import { stripe } from '@/lib/stripe'
import { supabaseAdmin } from '@/lib/supabaseAdmin'
import { isUuid, safeErrorInfo } from '@/lib/booking'
import { startIdentity, isIdentityStatus, type IdentityDeps, type StripeSessionLite } from '@/lib/identity/identityFlow'

// Starts (or resumes) the signed-in OWNER's Stripe Identity check and returns Stripe's hosted-page URL.
// WHO may do it, whether it is allowed now and the attempt limit are decided by the database function identity_begin.
// The request cannot choose a user: the user comes from the verified sign-in token. Nothing sensitive is stored or logged.

const NO_STORE = { 'Cache-Control': 'no-store' }
const fail = (status: number, error: string, code?: string) => NextResponse.json({ error, code }, { status, headers: NO_STORE })

const lite = (s: Stripe.Identity.VerificationSession): StripeSessionLite => ({
  id: s.id, status: s.status, url: s.url ?? null, errorCode: s.last_error?.code ?? null,
})

export async function POST(request: NextRequest) {
  try {
    let body: unknown
    try { body = await request.json() } catch { return fail(400, 'Invalid request') }
    const { businessId } = (body ?? {}) as { businessId?: unknown }
    if (!isUuid(businessId)) return fail(400, 'Invalid request')

    const token = (request.headers.get('authorization') ?? '').replace(/^Bearer\s+/i, '').trim()
    if (!token) return fail(401, 'Please sign in again.')
    const { data: auth, error: authError } = await supabaseAdmin.auth.getUser(token)
    if (authError || !auth.user) return fail(401, 'Please sign in again.')
    const userId = auth.user.id
    const appUrl = process.env.NEXT_PUBLIC_APP_URL || 'https://travelplungers.com'

    const deps: IdentityDeps = {
      async begin(uid, bid) {
        const { data, error } = await supabaseAdmin.rpc('identity_begin', { p_user: uid, p_business: bid })
        if (error) {
          if (error.code === '42501') return { error: 'forbidden' as const }
          if (error.code === 'P0001') return { error: 'rule' as const, message: error.message }
          console.error('identity_begin failed', error.code)
          return { error: 'error' as const }
        }
        return { reuseSessionId: ((data as { reuse_session_id?: string | null })?.reuse_session_id) ?? null }
      },
      async retrieve(id) { return lite(await stripe.identity.verificationSessions.retrieve(id)) },
      async create(uid, bid) {
        const s = await stripe.identity.verificationSessions.create(
          {
            type: 'document',
            options: { document: { require_matching_selfie: true, require_live_capture: true } },
            metadata: { user_id: uid, business_id: bid, app: 'plungers' },
            return_url: `${appUrl}/business/${bid}/verification?identity=return`,
          },
          // A double click within the same minute reuses one session instead of creating two.
          { idempotencyKey: `identity:${uid}:${bid}:${Math.floor(Date.now() / 60000)}` },
        )
        return lite(s)
      },
      async register(id, uid, bid) {
        const { error } = await supabaseAdmin.rpc('identity_register', { p_session_id: id, p_user: uid, p_business: bid })
        if (error) throw error
      },
      async record(id, status, code) {
        if (!isIdentityStatus(status)) return
        const { error } = await supabaseAdmin.rpc('identity_record', { p_session_id: id, p_status: status, p_error_code: code })
        if (error) throw error
      },
    }

    const outcome = await startIdentity(deps, userId, businessId)
    if (outcome.kind === 'redirect') return NextResponse.json({ url: outcome.url }, { headers: NO_STORE })
    if (outcome.error === 'forbidden') return fail(403, 'Only the business owner can verify identity.', 'forbidden')
    if (outcome.error === 'rule') return fail(409, outcome.message || 'Identity verification is not available right now.', 'rule')
    return fail(502, 'We couldn\'t start verification. Please try again.', 'error')
  } catch (error) {
    console.error('Identity start failed:', safeErrorInfo(error))
    return fail(500, 'We couldn\'t start verification. Please try again.', 'error')
  }
}
