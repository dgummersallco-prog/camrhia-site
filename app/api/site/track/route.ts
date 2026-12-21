import { NextResponse } from 'next/server'
import { adminDb } from '@/lib/stripeServer'

export async function POST(req: Request) {
  try {
    const ua = req.headers.get('user-agent') ?? ''
    if (!ua || /bot|crawl|spider|headless|preview|facebookexternalhit|slurp/i.test(ua)) return NextResponse.json({ ok: true })
    const b = (await req.json().catch(() => null)) as Record<string, unknown> | null
    const token = String(b?.token ?? '').slice(0, 64)
    if (!/^[A-Za-z0-9_-]{8,64}$/.test(token)) return NextResponse.json({ ok: false }, { status: 400 })
    const clean = (v: unknown, n: number) => String(v ?? '').slice(0, n)
    const device = ['phone', 'tablet', 'desktop'].includes(String(b?.device)) ? String(b?.device) : 'desktop'
    const db = adminDb()
    const { data: prof } = await db.from('profiles').select('id').eq('public_token', token).maybeSingle()
    if (!prof) return NextResponse.json({ ok: false }, { status: 404 })
    await db.from('site_visits').insert({
      profile_id: prof.id,
      path: clean(b?.path, 200) || '/',
      source: clean(b?.source, 60).toLowerCase() || 'direct',
      device,
      visitor: clean(b?.visitor, 40) || null,
    })
    return NextResponse.json({ ok: true })
  } catch {
    return NextResponse.json({ ok: true })
  }
}
