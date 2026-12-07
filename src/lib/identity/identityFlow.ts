// Starting and recording Stripe Identity checks. Pure logic with injected dependencies, so it can be tested without Stripe or a database.
//
// Privacy: ID images, selfies, names, dates of birth and document numbers never reach this code or our database. We handle only a session id,
// a status, an error CODE and the short-lived Stripe URL, which is returned to the signed-in owner and never stored or logged.

export type IdentityStatus = 'requires_input' | 'processing' | 'verified' | 'canceled'

const STATUSES: readonly IdentityStatus[] = ['requires_input', 'processing', 'verified', 'canceled']
export const isIdentityStatus = (v: unknown): v is IdentityStatus => typeof v === 'string' && (STATUSES as readonly string[]).includes(v)

/** Stripe webhook event types we act on. `redacted` is deliberately not listed: it changes no status. */
export const IDENTITY_EVENTS = new Set([
  'identity.verification_session.verified',
  'identity.verification_session.requires_input',
  'identity.verification_session.processing',
  'identity.verification_session.canceled',
])

/** Only Stripe's own hosted verification pages may receive the browser. */
export function isStripeIdentityUrl(value: unknown): value is string {
  if (typeof value !== 'string' || value.length > 2048) return false
  try {
    const u = new URL(value)
    return u.protocol === 'https:' && (u.hostname === 'verify.stripe.com' || u.hostname.endsWith('.stripe.com'))
  } catch { return false }
}

export interface StripeSessionLite { id: string; status: string; url: string | null; errorCode: string | null }

export interface IdentityDeps {
  /** Database rule check (owner only, e-mail confirmed, not already verified, attempt limit). Returns a session id to reuse, or null. */
  begin(userId: string, businessId: string): Promise<{ reuseSessionId: string | null } | { error: IdentityError; message?: string }>
  retrieve(sessionId: string): Promise<StripeSessionLite>
  create(userId: string, businessId: string): Promise<StripeSessionLite>
  register(sessionId: string, userId: string, businessId: string): Promise<void>
  record(sessionId: string, status: IdentityStatus, errorCode: string | null): Promise<void>
}

export type IdentityError = 'forbidden' | 'rule' | 'error'
export type StartOutcome = { kind: 'redirect'; url: string } | { kind: 'refused'; error: IdentityError; message?: string }

export async function startIdentity(deps: IdentityDeps, userId: string, businessId: string): Promise<StartOutcome> {
  const begin = await deps.begin(userId, businessId)
  if ('error' in begin) return { kind: 'refused', error: begin.error, message: begin.message }

  if (begin.reuseSessionId) {
    // Reuse the open session (Stripe tracks failed attempts on it). A fresh URL is fetched from Stripe; stored URLs do not exist.
    const live = await deps.retrieve(begin.reuseSessionId)
    if (live.status === 'requires_input' && isStripeIdentityUrl(live.url)) return { kind: 'redirect', url: live.url }
    // Our copy was stale (expired, cancelled or already finished): bring it in line, then start a new one if still allowed.
    if (isIdentityStatus(live.status)) await deps.record(live.id, live.status, live.errorCode)
    const again = await deps.begin(userId, businessId)
    if ('error' in again) return { kind: 'refused', error: again.error, message: again.message }
  }
  return startFresh(deps, userId, businessId)
}

async function startFresh(deps: IdentityDeps, userId: string, businessId: string): Promise<StartOutcome> {
  const created = await deps.create(userId, businessId)
  if (!isStripeIdentityUrl(created.url)) return { kind: 'refused', error: 'error' }
  await deps.register(created.id, userId, businessId)
  return { kind: 'redirect', url: created.url }
}

/** For a webhook event: the CURRENT status comes from Stripe itself (not from the event payload), so late or out-of-order events cannot go backwards. */
export async function syncIdentitySession(deps: Pick<IdentityDeps, 'retrieve' | 'record'>, sessionId: string): Promise<IdentityStatus | null> {
  const live = await deps.retrieve(sessionId)
  if (!isIdentityStatus(live.status)) return null
  await deps.record(live.id, live.status, live.status === 'requires_input' ? live.errorCode : null)
  return live.status
}
