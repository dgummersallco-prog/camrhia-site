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
  let isOwner = false
  if (body.preview && h) {
    try {
      const jwt = (req.headers.get('authorization') ?? '').replace(/^Bearer\s+/i, '')
      if (jwt) { const { data: u } = await sb.auth.getUser(jwt); isOwner = u.user?.id === h.owner_id }
    } catch { /* ignore */ }
  }
  if (!h || (!h.enabled && !isOwner)) return NextResponse.json({ error: 'Not found' }, { status: 404 })

  const { data: prof } = await sb.from('profiles').select('studio_name, display_name').eq('id', h.owner_id).maybeSingle()
  const title = (h.title as string | null) || (prof?.studio_name as string | null) || (prof?.display_name as string | null) || 'Galleries'

  if (h.password_hash && !isOwner && !(pw && checkPw(pw, h.password_hash as string))) {
    return NextResponse.json({ needsPassword: true, title, error: pw ? 'Wrong password' : undefined }, { status: 401 })
  }

  const { data: rows } = await sb
    .from('galleries')
    .select('id, title, token, cover_path, cover_photo_id, created_at, status, expires_at, audience, design')
    .eq('owner_id', h.owner_id)
    .eq('status', 'published')
    .order('created_at', { ascending: false })
  const live = (rows ?? []).filter(
    (g) => isLive(g) === 'ok' && (g.design as { settings?: { showOnSite?: boolean } } | null)?.settings?.showOnSite === true,
  )
  const sortBy = ((h.style ?? {}) as { sort?: string }).sort
  if (sortBy === 'old') live.reverse()
  else if (sortBy === 'name') live.sort((a, b) => String(a.title ?? '').localeCompare(String(b.title ?? '')))
  const byPhoto: Record<string, string> = {}
  const byGallery: Record<string, string> = {}
  const need = live.filter((g) => !g.cover_path)
  const photoIds = need.map((g) => g.cover_photo_id).filter((x): x is string => !!x)
  if (photoIds.length) {
    const { data: ph } = await sb.from('gallery_photos').select('id, web_path, thumb_path').in('id', photoIds)
    for (const r of ph ?? []) { const p = r.web_path || r.thumb_path; if (p) byPhoto[r.id as string] = p as string }
  }
  const rest = need.filter((g) => !(g.cover_photo_id && byPhoto[g.cover_photo_id as string]))
  if (rest.length) {
    const { data: first } = await sb.from('gallery_photos').select('gallery_id, web_path, thumb_path, filename').in('gallery_id', rest.map((g) => g.id)).order('filename')
    for (const r of first ?? []) { const p = r.web_path || r.thumb_path; if (p && !byGallery[r.gallery_id as string]) byGallery[r.gallery_id as string] = p as string }
  }
  const coverOf = (g: { id: string; cover_path: string | null; cover_photo_id: string | null }): string | null =>
    g.cover_path || (g.cover_photo_id ? byPhoto[g.cover_photo_id] : '') || byGallery[g.id] || null
  const paths = live.map((g) => coverOf(g)).filter((x): x is string => !!x)
  const urls = paths.length ? await signMap(sb, paths, 3600) : {}

  const show = (h.show ?? {}) as Record<string, boolean>
  const on = (k: string) => show[k] !== false
  return NextResponse.json({
    title,
    style: h.style ?? {},
    bio: on('bio') ? h.bio : null,
    website: on('website') ? h.website : null,
    email: on('email') ? h.email : null,
    phone: on('phone') ? h.phone : null,
    address: on('address') ? h.address : null,
    social: on('social') ? { instagram: h.instagram, facebook: h.facebook, tiktok: h.tiktok } : null,
    galleries: live.map((g) => ({ title: g.title, token: g.token, cover: coverOf(g) ? urls[coverOf(g) as string] ?? null : null, date: g.created_at })),
  })
}
