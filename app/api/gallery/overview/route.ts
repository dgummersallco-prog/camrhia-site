import { adminDb, userFromRequest } from '@/lib/stripeServer'
import { isMissingSchemaError } from '@/lib/workflowEngine'

export const dynamic = 'force-dynamic'

type ThumbRow = { id: string; thumb_path: string | null; sort_order: number | null }

export async function GET(req: Request) {
  const auth: any = await userFromRequest(req)
  const uid = auth?.user?.id ?? auth?.id
  if (!uid) return Response.json({ error: 'Please sign in again.' }, { status: 401 })

  const db = adminDb()

  // Fetch galleries (with graceful fallback if optional workflow columns aren't present).
  let galleries: any[] = []
  const galFull = await db
    .from('galleries')
    .select('id, title, token, status, created_at, expires_at, pin_hash, cover_photo_id, cover_path, session_id, collection, sneak_peek_sent_at, store_enabled, gallery_photos(count)')
    .eq('owner_id', uid)
    .order('created_at', { ascending: false })

  if (galFull.error && isMissingSchemaError(galFull.error)) {
    const galFallback = await db
      .from('galleries')
      .select('id, title, token, status, created_at, expires_at, pin_hash, cover_photo_id, cover_path, session_id, collection, gallery_photos(count)')
      .eq('owner_id', uid)
      .order('created_at', { ascending: false })
    if (galFallback.error) return Response.json({ error: galFallback.error.message }, { status: 500 })
    galleries = (galFallback.data ?? []) as any[]
  } else if (galFull.error) {
    return Response.json({ error: galFull.error.message }, { status: 500 })
  } else {
    galleries = (galFull.data ?? []) as any[]
  }

  const galleryIds = galleries.map((g) => String(g.id))

  // Batch independent queries in parallel (no N+1).
  const [sesRes, stRes, thumbRes, favRes, ordRes] = await Promise.all([
    db
      .from('weddings')
      .select('id, names, wedding_date, gallery_url, gallery_sent_at, gallery_opened_at, gallery_downloaded_all_at, session_type')
      .eq('owner_id', uid)
      .order('wedding_date', { ascending: false, nullsFirst: false }),
    db.from('session_types').select('key, label'),
    galleryIds.length > 0
      ? db
          .from('galleries')
          .select('id, gallery_photos(id, thumb_path, sort_order)')
          .eq('owner_id', uid)
          .order('sort_order', { referencedTable: 'gallery_photos', ascending: true })
          .limit(4, { referencedTable: 'gallery_photos' })
      : Promise.resolve({ data: [], error: null }),
    galleryIds.length > 0
      ? db.from('gallery_favorites').select('gallery_id').in('gallery_id', galleryIds).range(0, 4999)
      : Promise.resolve({ data: [], error: null }),
    galleryIds.length > 0
      ? db
          .from('gallery_orders')
          .select('gallery_id, total_cents, status')
          .eq('owner_id', uid)
          .in('status', ['paid', 'fulfilled'])
      : Promise.resolve({ data: [], error: null }),
  ])

  const sessions = (sesRes.data ?? []) as any[]
  const typeLabels: Record<string, string> = {}
  for (const t of (stRes.data ?? []) as { key: string; label: string }[]) {
    typeLabels[t.key] = t.label
  }

  // Group up to 4 thumbnails per gallery.
  const thumbsByGal = new Map<string, ThumbRow[]>()
  for (const row of (thumbRes.data ?? []) as { id: string; gallery_photos?: ThumbRow[] }[]) {
    const arr = Array.isArray(row.gallery_photos) ? row.gallery_photos.filter((p) => !!p?.thumb_path) : []
    thumbsByGal.set(String(row.id), arr)
  }

  // Ensure any explicit cover_photo_id not in the first 4 photos is fetched in one batched query.
  const missingCoverIds: string[] = []
  for (const g of galleries) {
    if (!g.cover_photo_id) continue
    const existing = thumbsByGal.get(String(g.id)) ?? []
    if (!existing.some((p) => p.id === g.cover_photo_id)) missingCoverIds.push(String(g.cover_photo_id))
  }
  if (missingCoverIds.length > 0) {
    const { data: extraCovers } = await db
      .from('gallery_photos')
      .select('id, gallery_id, thumb_path, sort_order')
      .in('id', missingCoverIds)
    for (const c of (extraCovers ?? []) as (ThumbRow & { gallery_id: string })[]) {
      if (!c.thumb_path) continue
      const gid = String(c.gallery_id)
      const list = thumbsByGal.get(gid) ?? []
      if (!list.some((p) => p.id === c.id)) thumbsByGal.set(gid, [c, ...list].slice(0, 4))
    }
  }

  // Order cover first for each gallery and collect unique storage paths to sign in bulk.
  const orderedPathsByGal: Record<string, string[]> = {}
  const uniquePaths = new Set<string>()
  for (const g of galleries) {
    const gid = String(g.id)
    const list = [...(thumbsByGal.get(gid) ?? [])]
    if (g.cover_photo_id) {
      const ci = list.findIndex((p) => p.id === g.cover_photo_id)
      if (ci > 0) {
        const [cov] = list.splice(ci, 1)
        list.unshift(cov)
      }
    }
    const paths = list.map((p) => p.thumb_path).filter((x): x is string => !!x).slice(0, 4)
    orderedPathsByGal[gid] = paths
    for (const p of paths) uniquePaths.add(p)
  }

  // Sign all thumbnail URLs in chunks (typically 1 single call).
  const urlByPath: Record<string, string> = {}
  const pathList = Array.from(uniquePaths)
  for (let i = 0; i < pathList.length; i += 250) {
    const chunk = pathList.slice(i, i + 250)
    const { data: signed } = await db.storage.from('galleries').createSignedUrls(chunk, 3600)
    for (const s of signed ?? []) {
      if (s.path && s.signedUrl) urlByPath[s.path] = s.signedUrl
    }
  }

  const thumbs: Record<string, string[]> = {}
  for (const [gid, paths] of Object.entries(orderedPathsByGal)) {
    const urls = paths.map((p) => urlByPath[p]).filter((x): x is string => !!x)
    if (urls.length > 0) thumbs[gid] = urls
  }

  // Count favorites per gallery (fetch remaining pages only if a user has >5,000 favorites).
  const favoritesByGal: Record<string, number> = {}
  if (!favRes.error) {
    const first = (favRes.data ?? []) as { gallery_id: string }[]
    for (const f of first) {
      const gid = String(f.gallery_id)
      favoritesByGal[gid] = (favoritesByGal[gid] ?? 0) + 1
    }
    if (first.length === 5000) {
      for (let from = 5000; ; from += 5000) {
        const { data: next } = await db.from('gallery_favorites').select('gallery_id').in('gallery_id', galleryIds).range(from, from + 4999)
        const batch = (next ?? []) as { gallery_id: string }[]
        for (const f of batch) {
          const gid = String(f.gallery_id)
          favoritesByGal[gid] = (favoritesByGal[gid] ?? 0) + 1
        }
        if (batch.length < 5000) break
      }
    }
  }

  // Sum paid/fulfilled gallery orders per gallery.
  const ordersByGal: Record<string, { count: number; totalCents: number }> = {}
  if (!ordRes.error) {
    for (const o of (ordRes.data ?? []) as { gallery_id: string; total_cents: number | null }[]) {
      const gid = String(o.gallery_id)
      const prev = ordersByGal[gid] ?? { count: 0, totalCents: 0 }
      ordersByGal[gid] = {
        count: prev.count + 1,
        totalCents: prev.totalCents + Math.max(0, Number(o.total_cents ?? 0)),
      }
    }
  }

  const enriched = galleries.map((g) => {
    const gid = String(g.id)
    const ord = ordersByGal[gid]
    return {
      id: gid,
      title: g.title as string,
      token: g.token as string,
      status: g.status as 'draft' | 'published',
      created_at: g.created_at as string,
      expires_at: (g.expires_at ?? null) as string | null,
      has_pin: !!g.pin_hash,
      cover_photo_id: (g.cover_photo_id ?? null) as string | null,
      cover_path: (g.cover_path ?? null) as string | null,
      session_id: (g.session_id ?? null) as string | null,
      collection: (g.collection ?? null) as string | null,
      sneak_peek_sent_at: (g.sneak_peek_sent_at ?? null) as string | null,
      store_enabled: !!g.store_enabled,
      photo_count: g.gallery_photos?.[0]?.count ?? 0,
      favorites_count: favoritesByGal[gid] ?? 0,
      orders_count: ord?.count ?? 0,
      sales_cents: ord?.totalCents ?? 0,
      thumbs: thumbs[gid] ?? [],
    }
  })

  return Response.json({
    galleries: enriched,
    sessions,
    typeLabels,
  })
}
