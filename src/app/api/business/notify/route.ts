import { NextRequest, NextResponse } from 'next/server'
import { supabaseAdmin } from '@/lib/supabaseAdmin'
import { flushNotifications } from '@/lib/notifications/dispatch'

// Called by the dashboard after an action so guests are told right away. Needs a signed-in user, takes no input,
// and can only send notifications the database already queued (each is handed out once), so it cannot be abused to send e-mail.
export async function POST(request: NextRequest) {
  const token = (request.headers.get('authorization') ?? '').replace(/^Bearer\s+/i, '').trim()
  if (!token) return NextResponse.json({ error: 'Please sign in again.' }, { status: 401 })
  const { data, error } = await supabaseAdmin.auth.getUser(token)
  if (error || !data.user) return NextResponse.json({ error: 'Please sign in again.' }, { status: 401 })
  try {
    const r = await flushNotifications(20)
    return NextResponse.json({ ok: true, configured: r.configured, mode: r.mode })
  } catch (e) {
    console.error('Notification flush failed', e instanceof Error ? e.message : e)
    return NextResponse.json({ error: 'Failed' }, { status: 500 })
  }
}
