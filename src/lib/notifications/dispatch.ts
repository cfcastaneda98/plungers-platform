import { supabaseAdmin } from '@/lib/supabaseAdmin'
import { renderNotification, type NotificationPayload } from './templates'
import { getSender, type EmailSender } from './sender'

interface Claimed { id: string; kind: string; payload: NotificationPayload; attempts: number; to_email: string | null; to_name: string | null }

/** Sends queued guest notifications. Safe to call any time and any number of times: the database hands each row out once. */
export async function flushNotifications(limit = 20, sender: EmailSender | null = getSender()): Promise<{ configured: boolean; mode: 'test' | 'production' | null; sent: number; failed: number; skipped: number }> {
  if (!sender) return { configured: false, mode: null, sent: 0, failed: 0, skipped: 0 }
  const { data, error } = await supabaseAdmin.rpc('claim_guest_notifications', { p_limit: limit })
  if (error) throw error
  let sent = 0, failed = 0, skipped = 0
  for (const n of (data ?? []) as Claimed[]) {
    const rendered = renderNotification(n.kind, n.payload ?? {})
    if (!n.to_email || !rendered) {
      await supabaseAdmin.rpc('finish_guest_notification', { p_id: n.id, p_result: 'skipped', p_error: !n.to_email ? 'no recipient' : 'unknown template' })
      skipped++
      continue
    }
    try {
      const r = await sender.send({ to: n.to_email, ...rendered })
      // In test mode the guest received nothing: say so in the record instead of leaving a plain 'sent'.
      await supabaseAdmin.rpc('finish_guest_notification', { p_id: n.id, p_result: 'sent', p_error: r.redirected ? 'TEST MODE: redirected to the test recipient, guest was not e-mailed' : null })
      sent++
    } catch (e) {
      // log the reason, never the recipient
      await supabaseAdmin.rpc('finish_guest_notification', { p_id: n.id, p_result: 'retry', p_error: e instanceof Error ? e.message : 'send failed' })
      failed++
    }
  }
  return { configured: true, mode: sender.mode, sent, failed, skipped }
}
