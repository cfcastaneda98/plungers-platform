// Guest e-mail content. Every value that came from a person or the database is HTML-escaped here, whatever the database
// already checked. To add a notification (for example a reschedule), add one entry to TEMPLATES; nothing else changes.

export interface NotificationPayload {
  locale?: string
  experience_title?: string | null
  booking_date?: string | null
  booking_time?: string | null
  reference?: string | null
  reason?: string | null
  refund_amount?: number | string | null
  currency?: string | null
  refund_state?: 'pending' | 'none' | 'unpaid' | null
}
export interface Rendered { subject: string; html: string; text: string }

export const esc = (v: unknown) =>
  String(v ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;')

type Lang = 'en' | 'es'
const lang = (p: NotificationPayload): Lang => ((p.locale ?? 'en').toLowerCase().startsWith('es') ? 'es' : 'en')

function money(p: NotificationPayload, l: Lang): string {
  const n = Number(p.refund_amount)
  if (!Number.isFinite(n)) return ''
  try { return new Intl.NumberFormat(l === 'es' ? 'es-MX' : 'en-US', { style: 'currency', currency: p.currency || 'USD' }).format(n) } catch { return `${n.toFixed(2)} ${p.currency ?? ''}`.trim() }
}
function when(p: NotificationPayload, l: Lang): string {
  if (!p.booking_date) return ''
  try { return new Intl.DateTimeFormat(l === 'es' ? 'es-MX' : 'en-US', { dateStyle: 'full', timeZone: 'UTC' }).format(new Date(`${p.booking_date}T12:00:00Z`)) } catch { return p.booking_date }
}

const T = {
  en: {
    declined: (t: string) => `Your booking was declined: ${t}`,
    canceled: (t: string) => `Your booking was cancelled: ${t}`,
    refundDone: (t: string) => `Your refund has been issued: ${t}`,
    declinedBody: (t: string, d: string, r: string) => `The host was unable to accept your booking for ${t}${d ? ` on ${d}` : ''} (reference ${r}).`,
    canceledBody: (t: string, d: string, r: string) => `The host has cancelled your booking for ${t}${d ? ` on ${d}` : ''} (reference ${r}).`,
    reason: 'Message from the host',
    pending: (a: string) => `A refund of ${a} is being processed to your original payment method. We will email you again when it has been issued. Your bank may take several business days to show it.`,
    none: 'No refund has been issued for this booking. If you have questions, please contact Plungers support.',
    unpaid: 'No payment was taken for this booking.',
    done: (a: string, t: string, d: string, r: string) => `A refund of ${a} for your booking (${t}${d ? `, ${d}` : ''}, reference ${r}) has been issued to your original payment method. Your bank may take several business days to show it.`,
    footer: 'Plungers Cultural Immersions',
  },
  es: {
    declined: (t: string) => `Tu reserva fue rechazada: ${t}`,
    canceled: (t: string) => `Tu reserva fue cancelada: ${t}`,
    refundDone: (t: string) => `Se emitió tu reembolso: ${t}`,
    declinedBody: (t: string, d: string, r: string) => `El anfitrión no pudo aceptar tu reserva para ${t}${d ? ` el ${d}` : ''} (referencia ${r}).`,
    canceledBody: (t: string, d: string, r: string) => `El anfitrión canceló tu reserva para ${t}${d ? ` el ${d}` : ''} (referencia ${r}).`,
    reason: 'Mensaje del anfitrión',
    pending: (a: string) => `Se está procesando un reembolso de ${a} a tu método de pago original. Te escribiremos de nuevo cuando se emita. Tu banco puede tardar varios días hábiles en reflejarlo.`,
    none: 'No se emitió ningún reembolso para esta reserva. Si tienes dudas, contacta al soporte de Plungers.',
    unpaid: 'No se realizó ningún cobro por esta reserva.',
    done: (a: string, t: string, d: string, r: string) => `Se emitió un reembolso de ${a} por tu reserva (${t}${d ? `, ${d}` : ''}, referencia ${r}) a tu método de pago original. Tu banco puede tardar varios días hábiles en reflejarlo.`,
    footer: 'Plungers Cultural Immersions',
  },
} as const

function wrap(lines: string[], footer: string): { html: string; text: string } {
  const html = `<div style="font-family:Arial,Helvetica,sans-serif;max-width:560px;margin:0 auto;color:#222;line-height:1.5">${lines.map((l) => `<p>${l}</p>`).join('')}<hr style="border:none;border-top:1px solid #ddd"><p style="color:#777;font-size:12px">${esc(footer)}</p></div>`
  const text = lines.map((l) => l.replace(/<[^>]+>/g, '').replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;/g, "'")).join('\n\n') + `\n\n-- ${footer}`
  return { html, text }
}

function refundLine(p: NotificationPayload, l: Lang): string {
  const s = T[l]
  if (p.refund_state === 'pending') return esc(s.pending(money(p, l)))
  if (p.refund_state === 'unpaid') return esc(s.unpaid)
  return esc(s.none)
}

export const TEMPLATES: Record<string, (p: NotificationPayload) => Rendered> = {
  booking_declined: (p) => {
    const l = lang(p), s = T[l], title = p.experience_title ?? '', ref = p.reference ?? ''
    const lines = [esc(s.declinedBody(title, when(p, l), ref))]
    if (p.reason) lines.push(`<strong>${esc(s.reason)}:</strong> ${esc(p.reason)}`)
    lines.push(refundLine(p, l))
    return { subject: s.declined(title), ...wrap(lines, s.footer) }
  },
  booking_canceled: (p) => {
    const l = lang(p), s = T[l], title = p.experience_title ?? '', ref = p.reference ?? ''
    const lines = [esc(s.canceledBody(title, when(p, l), ref))]
    if (p.reason) lines.push(`<strong>${esc(s.reason)}:</strong> ${esc(p.reason)}`)
    lines.push(refundLine(p, l))
    return { subject: s.canceled(title), ...wrap(lines, s.footer) }
  },
  refund_succeeded: (p) => {
    const l = lang(p), s = T[l], title = p.experience_title ?? ''
    return { subject: s.refundDone(title), ...wrap([esc(s.done(money(p, l), title, when(p, l), p.reference ?? ''))], s.footer) }
  },
}

export function renderNotification(kind: string, payload: NotificationPayload): Rendered | null {
  const t = TEMPLATES[kind]
  return t ? t(payload) : null
}
