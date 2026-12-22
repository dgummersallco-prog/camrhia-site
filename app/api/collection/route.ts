import { NextResponse } from 'next/server'
import { admin, isLive, signMap } from '@/lib/galleryServer'

export const dynamic = 'force-dynamic'

export async function GET(req: Request) {
  const sb = admin()
  if (!sb) return NextResponse.json({ error: 'Not configured' }, { status: 500 })
  const slug = String(new URL(req.url).searchParams.get('slug') ?? '').slice(0, 80)
  if (!slug) return NextResponse.json({ error: 'Not found' }, { status: 404 })
  const { data: col } = await sb.from('gallery_collections').select('owner_id, name, is_public').eq('slug', slug).maybeSingle()
  if (!col || !col.is_public) return NextResponse.json({ error: 'Not found' }, { status: 404 })
  const { data: rows } = await sb
    .from('galleries')
    .select('title, token, cover_path, created_at, status, expires_at, audience, design')
    .eq('owner_id', col.owner_id)
    .eq('collection', col.name)
    .eq('status', 'published')
    .order('created_at', { ascending: false })
  const live = (rows ?? []).filter((g) => isLive(g) === 'ok' && (g.design as { settings?: { showOnSite?: boolean } } | null)?.settings?.showOnSite === true)
  const paths = live.map((g) => g.cover_path).filter((x): x is string => !!x)
  const urls = paths.length ? await signMap(sb, paths, 3600) : {}
  return NextResponse.json({
    name: col.name,
    galleries: live.map((g) => ({ title: g.title, token: g.token, cover: g.cover_path ? urls[g.cover_path] ?? null : null, date: g.created_at })),
  })
}
