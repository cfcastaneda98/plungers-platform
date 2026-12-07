// The e-mail provider sits behind this one interface. Resend is the first adapter (plain fetch, no new package).
// Another provider = another adapter returning an EmailSender from buildSender().
//
// TWO MODES, so test configuration can never be mistaken for production:
//   NOTIFY_MODE=test (the DEFAULT when unset or anything else)
//     - sends ONLY to NOTIFY_TEST_RECIPIENT (your own address), never to a guest, whoever the booking belongs to
//     - sender is Resend's sandbox address, subject is prefixed "[TEST]", the body carries a visible test banner
//     - no reply-to is set
//     - needs NO DNS: Resend's sandbox only delivers to the e-mail of your own Resend account (docs/RESEND_SETUP.md)
//   NOTIFY_MODE=production
//     - REFUSES to start unless NOTIFY_PRODUCTION_CONFIRMED=yes, a flag you set only after the domain is verified in Resend
//       and the reply-to inbox exists and is monitored
//     - sends to the real guest from Plungers <notifications@travelplungers.com> with reply-to support@travelplungers.com
// No RESEND_API_KEY = nothing is sent and notifications stay queued (decline/cancel also stay blocked by notifications_ready).

export interface EmailMessage { to: string; subject: string; html: string; text: string }
export interface EmailSender { mode: 'test' | 'production'; send(message: EmailMessage): Promise<{ redirected: boolean }> }

export const PRODUCTION_FROM = 'Plungers <notifications@travelplungers.com>'
export const PRODUCTION_REPLY_TO = 'support@travelplungers.com'
export const TEST_FROM = 'Plungers (TEST) <onboarding@resend.dev>'

type Env = Record<string, string | undefined>
type Fetch = (url: string, init: { method: string; headers: Record<string, string>; body: string }) => Promise<{ ok: boolean; status: number }>

export function senderMode(env: Env = process.env): 'test' | 'production' {
  return env.NOTIFY_MODE === 'production' ? 'production' : 'test'
}

export function buildSender(env: Env = process.env, fetchImpl: Fetch = fetch as unknown as Fetch): EmailSender | null {
  const key = env.RESEND_API_KEY // server-side only: never NEXT_PUBLIC_, never sent to the browser
  if (!key) return null
  const mode = senderMode(env)

  if (mode === 'production') {
    if (env.NOTIFY_PRODUCTION_CONFIRMED !== 'yes') return null // domain / inbox not confirmed: send nothing
    const from = env.NOTIFY_FROM_EMAIL || PRODUCTION_FROM
    const replyTo = env.NOTIFY_REPLY_TO || PRODUCTION_REPLY_TO
    return {
      mode,
      async send(m) {
        await post(fetchImpl, key, { from, to: [m.to], reply_to: replyTo, subject: m.subject, html: m.html, text: m.text })
        return { redirected: false }
      },
    }
  }

  const testTo = (env.NOTIFY_TEST_RECIPIENT ?? '').trim()
  if (!testTo) return null // test mode with nowhere safe to send: send nothing
  return {
    mode,
    async send(m) {
      const banner = `TEST MODE: this message would have gone to a guest. It was redirected to you.`
      await post(fetchImpl, key, {
        from: TEST_FROM,
        to: [testTo],
        subject: `[TEST] ${m.subject}`,
        html: `<p style="background:#fff3cd;border:1px solid #e0c46c;padding:8px;font:13px Arial">${banner}</p>${m.html}`,
        text: `${banner}\n\n${m.text}`,
      })
      return { redirected: true }
    },
  }
}

async function post(fetchImpl: Fetch, key: string, body: Record<string, unknown>) {
  const res = await fetchImpl('https://api.resend.com/emails', {
    method: 'POST',
    headers: { Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  })
  if (!res.ok) throw new Error(`e-mail provider answered ${res.status}`)
}

export const getSender = () => buildSender()
