import { NextResponse } from 'next/server'
import { admin, verifyAccess } from '@/lib/galleryServer'

export const dynamic = 'force-dynamic'

export async function POST(req: Request) {
  const sb = admin()
  if (!sb) return NextResponse.json({ error: 'Not configured' }, { status: 500 })
  const body = await req.json().catch(() => ({}))
  const galleryId = verifyAccess(body.access)
  const email = String(body.email ?? '').trim().toLowerCase().slice(0, 200)
  const visitorId = String(body.visitorId ?? '').slice(0, 64)
  if (!galleryId) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) return NextResponse.json({ error: 'Invalid email' }, { status: 400 })
  const { error } = await sb.from('gallery_viewers').upsert({ gallery_id: galleryId, email, visitor_id: visitorId || null }, { onConflict: 'gallery_id,email' })
  if (error) return NextResponse.json({ error: error.message }, { status: 500 })
  return NextResponse.json({ ok: true })
}
