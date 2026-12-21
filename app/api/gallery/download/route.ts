import { NextResponse } from 'next/server'
import { admin, isLive, verifyAccess } from '@/lib/galleryServer'
import { isVisible } from '@/lib/galleryAudience'

export const dynamic = 'force-dynamic'

export async function GET(req: Request) {
  const sb = admin()
  if (!sb) return NextResponse.json({ error: 'Not configured' }, { status: 500 })

  const url = new URL(req.url)
  const galleryId = verifyAccess(url.searchParams.get('access'))
  const photoId = url.searchParams.get('photo') ?? ''
  if (!galleryId || !photoId) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  const { data: g } = await sb
    .from('galleries')
    .select('allow_downloads, status, expires_at, audience, design')
    .eq('id', galleryId)
    .maybeSingle()
  if (!g || isLive(g) !== 'ok') return NextResponse.json({ error: 'Not found' }, { status: 404 })
  if (!g.allow_downloads) return NextResponse.json({ error: 'Downloads are turned off' }, { status: 403 })
  const st = ((g.design ?? null) as { settings?: { dlHigh?: boolean; dlWeb?: boolean } } | null)?.settings ?? {}
  const hiOk = st.dlHigh !== false
  const webOk = st.dlWeb !== false
  if (!hiOk && !webOk) return NextResponse.json({ error: 'Downloads are turned off' }, { status: 403 })
  const want = url.searchParams.get('size') === 'web' ? 'web' : 'high'
  const size = want === 'web' ? (webOk ? 'web' : 'high') : (hiOk ? 'high' : 'web')

  const { data: photo } = await sb
    .from('gallery_photos')
    .select('orig_path, full_path, web_path, filename, cull_label')
    .eq('id', photoId)
    .eq('gallery_id', galleryId)
    .maybeSingle()
  if (!photo || !isVisible(photo.cull_label, g.audience)) return NextResponse.json({ error: 'Not found' }, { status: 404 })

  const useWeb = size === 'web' && !!photo.web_path
  const jpgName = (useWeb || photo.full_path) && photo.filename ? photo.filename.replace(/\.[^.]+$/, '') + '.jpg' : photo.filename
  const { data, error } = await sb.storage
    .from('galleries')
    .createSignedUrl((useWeb ? photo.web_path : photo.full_path ?? photo.orig_path) as string, 120, { download: jpgName ?? true })
  if (error || !data?.signedUrl) return NextResponse.json({ error: 'Could not prepare download' }, { status: 500 })
  return NextResponse.redirect(data.signedUrl, 302)
}
