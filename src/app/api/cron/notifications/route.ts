import { NextRequest, NextResponse } from 'next/server'
import { timingSafeEqual } from 'node:crypto'
import { flushNotifications } from '@/lib/notifications/dispatch'

// Retries queued/failed guest notifications. Protect with CRON_SECRET (Vercel Cron sends it as a Bearer token).
export async function GET(request: NextRequest) {
  const secret = process.env.CRON_SECRET
  const given = (request.headers.get('authorization') ?? '').replace(/^Bearer\s+/i, '')
  const a = Buffer.from(given), b = Buffer.from(secret ?? '')
  if (!secret || a.length !== b.length || !timingSafeEqual(a, b)) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  try {
    return NextResponse.json({ ok: true, ...(await flushNotifications(50)) })
  } catch (e) {
    console.error('Notification cron failed', e instanceof Error ? e.message : e)
    return NextResponse.json({ error: 'Failed' }, { status: 500 })
  }
}
