import { NextResponse } from 'next/server'
import { admin, signMap } from '@/lib/galleryServer'
import { isVisible } from '@/lib/galleryAudience'
import { resolveDigitalScope } from '@/lib/galleryOrderDelivery'
import { isMissingSchemaError } from '@/lib/workflowEngine'

export const dynamic = 'force-dynamic'

type Ctx = { params: Promise<{ token: string }> }

const TOKEN_RE = /^[a-f0-9]{32,96}$/i

export async function GET(req: Request, ctx: Ctx) {
  const { token } = await ctx.params
  if (!TOKEN_RE.test(token)) {
    return NextResponse.json({ error: 'This download link is not valid.' }, { status: 404 })
  }

  const sb = admin()
  if (!sb) return NextResponse.json({ error: 'Not configured' }, { status: 500 })

  const { data: order, error: ordErr } = await sb
    .from('gallery_orders')
    .select('id, owner_id, gallery_id, buyer_name, items, status, download_expires_at')
    .eq('download_token', token)
    .maybeSingle()

  if (ordErr) {
    if (isMissingSchemaError(ordErr)) {
      return NextResponse.json({ error: 'Downloads are not available yet.' }, { status: 503 })
    }
    return NextResponse.json({ error: 'Could not look up this order.' }, { status: 500 })
  }
  if (!order) {
    return NextResponse.json({ error: 'This download link is not valid.' }, { status: 404 })
  }
  if (order.status !== 'paid' && order.status !== 'fulfilled') {
    return NextResponse.json({ error: 'This order is not paid.' }, { status: 403 })
  }
  if (order.download_expires_at && Date.parse(order.download_expires_at) < Date.now()) {
    return NextResponse.json(
      { error: 'This download link has expired. Reach out to your photographer for a fresh link.' },
      { status: 410 },
    )
  }

  const scope = resolveDigitalScope(order.items)
  if (!scope.hasDigital) {
    return NextResponse.json({ error: 'This order does not include digital downloads.' }, { status: 404 })
  }

  const [{ data: g }, { data: prof }] = await Promise.all([
    sb.from('galleries').select('id, title, audience').eq('id', order.gallery_id).maybeSingle(),
    sb.from('profiles').select('studio_name, display_name').eq('id', order.owner_id).maybeSingle(),
  ])
  if (!g) {
    return NextResponse.json({ error: 'This gallery is no longer available.' }, { status: 404 })
  }

  const url = new URL(req.url)
  const photoId = url.searchParams.get('photo')

  // Single photo direct download redirect
  if (photoId) {
    if (!scope.isFullGallery && !scope.photoIds.includes(photoId)) {
      return NextResponse.json({ error: 'This photo is not included in your order.' }, { status: 403 })
    }
    const { data: photo } = await sb
      .from('gallery_photos')
      .select('orig_path, full_path, web_path, filename, cull_label')
      .eq('id', photoId)
      .eq('gallery_id', order.gallery_id)
      .maybeSingle()
    if (!photo || !isVisible(photo.cull_label, g.audience)) {
      return NextResponse.json({ error: 'Photo not found.' }, { status: 404 })
    }
    const storagePath = (photo.full_path ?? photo.orig_path ?? photo.web_path) as string
    const rawName = (photo.filename && String(photo.filename).trim()) || 'photo.jpg'
    const jpgName = photo.full_path ? rawName.replace(/\.[^.]+$/, '') + '.jpg' : rawName
    const { data, error } = await sb.storage
      .from('galleries')
      .createSignedUrl(storagePath, 120, { download: jpgName })
    if (error || !data?.signedUrl) {
      return NextResponse.json({ error: 'Could not prepare download.' }, { status: 500 })
    }
    return NextResponse.redirect(data.signedUrl, 302)
  }

  // Manifest JSON for /g/order/[token] page
  const photos: {
    id: string
    filename: string | null
    orig_path: string
    full_path: string | null
    web_path: string | null
    thumb_path: string | null
    size_bytes: number | null
    cull_label: string | null
  }[] = []

  if (scope.isFullGallery) {
    for (let from = 0; ; from += 1000) {
      const { data } = await sb
        .from('gallery_photos')
        .select('id, filename, orig_path, full_path, web_path, thumb_path, size_bytes, cull_label')
        .eq('gallery_id', order.gallery_id)
        .order('sort_order', { ascending: true })
        .range(from, from + 999)
      const batch = (data ?? []) as typeof photos
      photos.push(...batch.filter((p) => isVisible(p.cull_label, g.audience)))
      if (batch.length < 1000) break
    }
  } else if (scope.photoIds.length > 0) {
    const { data } = await sb
      .from('gallery_photos')
      .select('id, filename, orig_path, full_path, web_path, thumb_path, size_bytes, cull_label')
      .eq('gallery_id', order.gallery_id)
      .in('id', scope.photoIds)
      .order('sort_order', { ascending: true })
    const batch = (data ?? []) as typeof photos
    photos.push(...batch.filter((p) => isVisible(p.cull_label, g.audience)))
  }

  const dlPathOf = (p: (typeof photos)[number]) => p.full_path ?? p.orig_path ?? p.web_path ?? ''
  const thumbPathOf = (p: (typeof photos)[number]) => p.thumb_path ?? p.web_path ?? p.full_path ?? p.orig_path ?? ''
  const allPaths = Array.from(
    new Set(photos.flatMap((p) => [dlPathOf(p), thumbPathOf(p)]).filter(Boolean)),
  )
  const SIX_HOURS = 6 * 3600
  const urls = allPaths.length ? await signMap(sb, allPaths, SIX_HOURS) : {}

  const seen = new Map<string, number>()
  const files = photos
    .filter((p) => {
      const k = dlPathOf(p)
      return k && urls[k]
    })
    .map((p, i) => {
      const raw = (p.filename && p.filename.trim()) || `photo-${i + 1}.jpg`
      const base = p.full_path ? raw.replace(/\.[^.]+$/, '') + '.jpg' : raw
      const n = seen.get(base.toLowerCase()) ?? 0
      seen.set(base.toLowerCase(), n + 1)
      let name = base
      if (n > 0) {
        const dot = base.lastIndexOf('.')
        name = dot > 0 ? `${base.slice(0, dot)} (${n + 1})${base.slice(dot)}` : `${base} (${n + 1})`
      }
      return {
        id: p.id,
        name,
        size: p.full_path ? null : p.size_bytes,
        thumbUrl: urls[thumbPathOf(p)] || urls[dlPathOf(p)],
        downloadUrl: `/api/gallery/order-download/${encodeURIComponent(token)}?photo=${encodeURIComponent(p.id)}`,
        zipUrl: urls[dlPathOf(p)],
      }
    })

  return NextResponse.json({
    galleryTitle: g.title || 'Gallery',
    studio: (prof as any)?.studio_name || (prof as any)?.display_name || 'Your photographer',
    buyerName: order.buyer_name,
    isFullGallery: scope.isFullGallery,
    expiresAt: order.download_expires_at,
    purchasedItems: scope.digitalItems.map((it) => ({
      name: it.name || 'Digital download',
      qty: Math.max(1, Number(it.qty) || 1),
    })),
    files,
  })
}
