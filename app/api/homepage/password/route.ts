import { NextResponse } from 'next/server'
import { admin } from '@/lib/galleryServer'
import { hashPw } from '@/lib/homepagePw'

export const dynamic = 'force-dynamic'

export async function POST(req: Request) {
  const sb = admin()
  if (!sb) return NextResponse.json({ error: 'Not configured' }, { status: 500 })
  const jwt = (req.headers.get('authorization') ?? '').replace(/^Bearer\s+/i, '')
  if (!jwt) return NextResponse.json({ error: 'Sign in required' }, { status: 401 })
  const { data: u } = await sb.auth.getUser(jwt)
  if (!u.user?.id) return NextResponse.json({ error: 'Sign in required' }, { status: 401 })
  const body = await req.json().catch(() => ({}))
  const pw = body.password ? String(body.password).slice(0, 200) : ''
  const { error } = await sb
    .from('gallery_homepages')
    .upsert({ owner_id: u.user.id, password_hash: pw ? hashPw(pw) : null }, { onConflict: 'owner_id' })
  if (error) return NextResponse.json({ error: 'Could not save' }, { status: 500 })
  return NextResponse.json({ ok: true, hasPassword: !!pw })
}
