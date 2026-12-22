import { NextResponse } from 'next/server'
import { admin, isLive, signMap } from '@/lib/galleryServer'
import { checkPw } from '@/lib/homepagePw'

export const dynamic = 'force-dynamic'

export async function POST(req: Request) {
  const sb = admin()
  if (!sb) return NextResponse.json({ error: 'Not configured' }, { status: 500 })
  const body = await req.json().catch(() => ({}))
  const slug = String(body.slug ?? '').slice(0, 80)
  const pw = body.password ? String(body.password).slice(0, 200) : ''
  if (!slug) return NextResponse.json({ error: 'Not found' }, { status: 404 })

  const { data: h } = await sb.from('gallery_homepages').select('*').eq('slug', slug).maybeSingle()
  if (!h || !h.enabled) return NextResponse.json({ error: 'Not found' }, { status: 404 })

  const { data: prof } = await sb.from('profiles').select('studio_name, display_name').eq('id', h.owner_id).maybeSingle()
  const title = (h.title as string | null) || (prof?.studio_name as string | null) || (prof?.display_name as string | null) || 'Galleries'

  if (h.password_hash && !(pw && checkPw(pw, h.password_hash as string))) {
    return NextResponse.json({ needsPassword: true, title, error: pw ? 'Wrong password' : undefined }, { status: 401 })
  }

  const { data: rows } = await sb
    .from('galleries')
    .select('title, token, cover_path, created_at, status, expires_at, audience, design')
    .eq('owner_id', h.owner_id)
    .eq('status', 'published')
    .order('created_at', { ascending: false })
  const live = (rows ?? []).filter(
    (g) => isLive(g) === 'ok' && (g.design as { settings?: { showOnSite?: boolean } } | null)?.settings?.showOnSite === true,
  )
  const paths = live.map((g) => g.cover_path).filter((x): x is string => !!x)
  const urls = paths.length ? await signMap(sb, paths, 3600) : {}

  const show = (h.show ?? {}) as Record<string, boolean>
  const on = (k: string) => show[k] !== false
  return NextResponse.json({
    title,
    bio: on('bio') ? h.bio : null,
    website: on('website') ? h.website : null,
    email: on('email') ? h.email : null,
    phone: on('phone') ? h.phone : null,
    address: on('address') ? h.address : null,
    social: on('social') ? { instagram: h.instagram, facebook: h.facebook, tiktok: h.tiktok } : null,
    galleries: live.map((g) => ({ title: g.title, token: g.token, cover: g.cover_path ? urls[g.cover_path] ?? null : null, date: g.created_at })),
  })
}
