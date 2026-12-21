import { NextResponse } from 'next/server'
import { admin, verifyAccess } from '@/lib/galleryServer'

export const dynamic = 'force-dynamic'

export async function GET(req: Request) {
  const sb = admin()
  if (!sb) return NextResponse.json({ error: 'Not configured' }, { status: 500 })
  const url = new URL(req.url)
  const galleryId = verifyAccess(url.searchParams.get('access'))
  const visitorId = String(url.searchParams.get('visitorId') ?? '').slice(0, 64)
  if (!galleryId || visitorId.length < 8) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  const { data } = await sb.from('gallery_favorite_notes').select('photo_id, note').eq('gallery_id', galleryId).eq('visitor_id', visitorId)
  const notes: Record<string, string> = {}
  for (const r of (data ?? []) as { photo_id: string; note: string }[]) notes[r.photo_id] = r.note
  return NextResponse.json({ notes })
}

export async function POST(req: Request) {
  const sb = admin()
  if (!sb) return NextResponse.json({ error: 'Not configured' }, { status: 500 })
  const body = await req.json().catch(() => ({}))
  const galleryId = verifyAccess(body.access)
  const photoId = String(body.photoId ?? '')
  const visitorId = String(body.visitorId ?? '').slice(0, 64)
  const note = String(body.note ?? '').trim().slice(0, 500)
  if (!galleryId || !photoId || visitorId.length < 8) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  const { data: photo } = await sb.from('gallery_photos').select('id').eq('id', photoId).eq('gallery_id', galleryId).maybeSingle()
  if (!photo) return NextResponse.json({ error: 'Not found' }, { status: 404 })
  if (!note) {
    await sb.from('gallery_favorite_notes').delete().eq('photo_id', photoId).eq('visitor_id', visitorId)
    return NextResponse.json({ ok: true })
  }
  const { error } = await sb.from('gallery_favorite_notes').upsert({ gallery_id: galleryId, photo_id: photoId, visitor_id: visitorId, note, updated_at: new Date().toISOString() }, { onConflict: 'photo_id,visitor_id' })
  if (error) return NextResponse.json({ error: error.message }, { status: 500 })
  return NextResponse.json({ ok: true })
}
