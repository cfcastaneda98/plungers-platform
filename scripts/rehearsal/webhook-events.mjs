// Pure planning for the webhook subscription (no network). Used by subscribe-webhook-events.mjs and unit-tested.
export const REQUIRED_EVENTS = ['checkout.session.completed', 'checkout.session.expired', 'payment_intent.succeeded', 'payment_intent.payment_failed',
  'refund.created', 'refund.updated', 'refund.failed', 'charge.refunded', 'charge.refund.updated']
export const REFUND_EVENTS = ['refund.created', 'refund.updated', 'refund.failed', 'charge.refunded', 'charge.refund.updated']

/** endpoints: [{id, url, enabled_events, status}] -> what to change. Never removes an event; a '*' endpoint already receives everything. */
export function planSubscription(endpoints, targetUrl) {
  const ep = endpoints.find((e) => e.url === targetUrl)
  if (!ep) return { ok: false, reason: `no webhook endpoint with URL ${targetUrl}`, known: endpoints.map((e) => e.url) }
  if (ep.enabled_events.includes('*')) return { ok: true, id: ep.id, add: [], keep: ep.enabled_events, nextEvents: ep.enabled_events, note: 'endpoint receives all events' }
  const add = REFUND_EVENTS.filter((e) => !ep.enabled_events.includes(e))
  return { ok: true, id: ep.id, add, keep: ep.enabled_events, nextEvents: [...ep.enabled_events, ...add], disabled: ep.status !== 'enabled' }
}
