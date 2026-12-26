import { NextResponse } from 'next/server'
import { admin, isLive, signAccess, signMap, verifyAccess } from '@/lib/galleryServer'
import { isVisible } from '@/lib/galleryAudience'
import { DEFAULT_STORE_ITEMS, normalizeStoreItems } from '@/lib/galleryStore'
import { cardPaymentsEnabled } from '@/lib/stripeServer'

export const dynamic = 'force-dynamic'

// Only use the studio accent if it is a hex color dark enough for white text.
function usableAccent(c: string | null | undefined): string | null {
  if (!c || !/^#[0-9a-fA-F]{6}$/.test(c)) return null
  const n = parseInt(c.slice(1), 16)
  const lum = (0.299 * ((n >> 16) & 255) + 0.587 * ((n >> 8) & 255) + 0.114 * (n & 255)) / 255
  return lum > 0.72 ? null : c
}

export async function POST(req: Request) {
  const sb = admin()
  if (!sb) return NextResponse.json({ error: 'Not configured' }, { status: 500 })

  const body = await req.json().catch(() => ({}))
  const token = String(body.token ?? '')
  const pin = body.pin ? String(body.pin) : ''
  const visitorId = body.visitorId ? String(body.visitorId).slice(0, 64) : ''
  if (!token) return NextResponse.json({ error: 'Missing token' }, { status: 400 })

  const { data: g } = await sb
    .from('galleries')
    .select('id, owner_id, session_id, title, pin_hash, allow_downloads, expires_at, status, cover_photo_id, audience, moments, design')
    .eq('token', token)
    .maybeSingle()
  if (!g) return NextResponse.json({ error: 'Not found' }, { status: 404 })

  let ownerPreview = false
  if (body.preview) {
    try {
      const jwt0 = (req.headers.get('authorization') ?? '').replace(/^Bearer\s+/i, '')
      if (jwt0) { const { data: u0 } = await sb.auth.getUser(jwt0); ownerPreview = u0.user?.id === g.owner_id }
    } catch { /* ignore */ }
  }
  let clientOk = false
  try {
    const jwt1 = (req.headers.get('authorization') ?? '').replace(/^Bearer\s+/i, '')
    if (jwt1 && g.session_id) {
      const { data: u1 } = await sb.auth.getUser(jwt1)
      if (u1.user?.id) {
        const { data: w1 } = await sb.from('weddings').select('id').eq('id', g.session_id).eq('couple_user_id', u1.user.id).not('gallery_sent_at', 'is', null).maybeSingle()
        clientOk = !!w1
      }
    }
  } catch { /* ignore */ }
  let publicOk = false
  try {
    const cs = body.collection ? String(body.collection).slice(0, 80) : ''
    const gset = ((g.design as { settings?: { showOnSite?: boolean } } | null)?.settings) ?? {}
    if (cs && gset.showOnSite) {
      if (!publicOk) {
        const { data: hp } = await sb.from('gallery_homepages').select('owner_id, enabled, password_hash').eq('slug', cs).maybeSingle()
        publicOk = !!hp && !!hp.enabled && !hp.password_hash && hp.owner_id === g.owner_id
      }
    }
  } catch { /* ignore */ }
  const live = isLive(g)
  if (live === 'missing' && !ownerPreview) return NextResponse.json({ error: 'Not found' }, { status: 404 })
  if (live === 'expired' && !ownerPreview) return NextResponse.json({ error: 'Expired' }, { status: 410 })

  const { data: prof } = await sb
    .from('profiles')
    .select('studio_name, display_name, accent_color')
    .eq('id', g.owner_id)
    .maybeSingle()
  const brand = {
    name: (prof?.studio_name as string | null) || (prof?.display_name as string | null) || null,
    accent: usableAccent(prof?.accent_color as string | null),
  }

  if (g.pin_hash && !ownerPreview && !clientOk && !publicOk) {
    const hasAccess = verifyAccess(body.access) === g.id
    if (!hasAccess) {
      if (!pin) return NextResponse.json({ needsPin: true, title: g.title, brand }, { status: 401 })
      const ip =
        req.headers.get('x-nf-client-connection-ip') ||
        req.headers.get('x-forwarded-for')?.split(',')[0]?.trim() ||
        ''
      const { data, error } = await sb.rpc('check_gallery_pin_limited', { p_token: token, p_pin: pin, p_ip: ip })
      const res = data as { ok?: boolean; locked?: boolean; retry_after?: number; remaining?: number } | null
      if (error || !res) {
        return NextResponse.json({ needsPin: true, title: g.title, brand, error: 'Something went wrong. Please try again.' }, { status: 500 })
      }
      if (res.locked) {
        const mins = Math.max(1, Math.ceil((res.retry_after ?? 600) / 60))
        return NextResponse.json(
          { needsPin: true, title: g.title, brand, locked: true, error: `Too many tries. Please wait ${mins} minute${mins === 1 ? '' : 's'} and try again.` },
          { status: 403 },
        )
      }
      if (!res.ok) {
        const left = res.remaining ?? 0
        return NextResponse.json(
          { needsPin: true, title: g.title, brand, error: left > 0 && left <= 2 ? `Wrong PIN. ${left} ${left === 1 ? 'try' : 'tries'} left.` : 'Wrong PIN' },
          { status: 403 },
        )
      }
    }
  }

  // First open by the client (not the photographer previewing while signed in).
  if (g.session_id && !body.coverOnly) {
    try {
      let viewerId: string | null = null
      const jwt = (req.headers.get('authorization') ?? '').replace(/^Bearer\s+/i, '')
      if (jwt) {
        const { data: u } = await sb.auth.getUser(jwt)
        viewerId = u.user?.id ?? null
      }
      if (viewerId !== g.owner_id) {
        const { data: w } = await sb.from('weddings').select('id, names, gallery_opened_at').eq('id', g.session_id).maybeSingle()
        if (w && !w.gallery_opened_at) {
          await sb.from('weddings').update({ gallery_opened_at: new Date().toISOString() }).eq('id', w.id)
          await sb.from('notifications').insert({
            user_id: g.owner_id,
            wedding_id: w.id,
            type: 'session_update',
            title: 'Gallery opened',
            body: `${w.names || 'Your client'} opened their gallery.`,
          })
        }
      }
    } catch { /* tracking must never block the gallery */ }
  }

  const momentList = (Array.isArray(g.moments) ? g.moments : []) as { id: string; name: string; startId: string; line?: boolean }[]
  const startMap = new Map(momentList.map((m) => [m.startId, m.id]))
  const momentOf: Record<string, string | null> = {}
  let curMoment: string | null = null
  const photos: { id: string; filename: string | null; width: number | null; height: number | null; web_path: string | null; thumb_path: string | null }[] = []
  for (let from = 0; ; from += 1000) {
    const { data } = await sb
      .from('gallery_photos')
      .select('id, filename, width, height, web_path, thumb_path, cull_label')
      .eq('gallery_id', g.id)
      .order('sort_order', { ascending: true })
      .range(from, from + 999)
    const batch = data ?? []
    for (const bp of batch as { id: string }[]) {
      const mid = startMap.get(bp.id)
      if (mid) curMoment = mid
      momentOf[bp.id] = curMoment
    }
    photos.push(...batch.filter((p: { cull_label: string | null }) => isVisible(p.cull_label, g.audience)))
    if (batch.length < 1000) break
  }

  if (body.coverOnly) {
    const dz = (g.design ?? {}) as { slots?: Record<string, string> }
    const keep = new Set<string>([...(g.cover_photo_id ? [g.cover_photo_id as string] : []), ...Object.values(dz.slots ?? {}).map((x) => String(x)), ...photos.slice(0, 8).map((p) => p.id)])
    const kept = photos.filter((p) => keep.has(p.id))
    photos.length = 0
    photos.push(...kept)
  }

  const SIX_HOURS = 6 * 3600
  const urls = await signMap(
    sb,
    photos.flatMap((p) => [p.thumb_path, p.web_path]).filter((x): x is string => !!x),
    SIX_HOURS,
  )

  let favorites: string[] = []
  if (visitorId) {
    const { data } = await sb.from('gallery_favorites').select('photo_id').eq('gallery_id', g.id).eq('visitor_id', visitorId)
    favorites = (data ?? []).map((r: { photo_id: string }) => r.photo_id)
  }

  let tagMap: Record<string, string[]> = {}
  try {
    const { data: pt } = await sb.from('galleries').select('photo_tags').eq('id', g.id).maybeSingle()
    const v = (pt as { photo_tags?: unknown } | null)?.photo_tags
    if (v && typeof v === 'object') tagMap = v as Record<string, string[]>
  } catch { /* tags are optional */ }

  let storeEnabled = false
  let storeItems = DEFAULT_STORE_ITEMS
  let sneakPeekIds: string[] = []
  let canPay = false
  try {
    const { data: gx, error: gxErr } = await sb
      .from('galleries')
      .select('store_enabled, store_prices, sneak_peek_photo_ids')
      .eq('id', g.id)
      .maybeSingle()
    if (!gxErr && gx) {
      storeEnabled = !!(gx as any).store_enabled
      if ((gx as any).store_prices) storeItems = normalizeStoreItems((gx as any).store_prices)
      else if (storeEnabled) {
        const { data: pl } = await sb.from('gallery_price_lists').select('items').eq('owner_id', g.owner_id).maybeSingle()
        if (pl?.items) storeItems = normalizeStoreItems(pl.items)
      }
      if (Array.isArray((gx as any).sneak_peek_photo_ids)) {
        sneakPeekIds = (gx as any).sneak_peek_photo_ids.map(String)
      }
    }
    if (storeEnabled) {
      const { data: op } = await sb.from('profiles').select('stripe_connect_id').eq('id', g.owner_id).maybeSingle()
      canPay = !!(op as any)?.stripe_connect_id && (await cardPaymentsEnabled().catch(() => false))
    }
  } catch { /* optional store columns */ }

  return NextResponse.json({
    title: g.title,
    brand,
    allowDownloads: g.allow_downloads,
    expiresAt: g.expires_at ?? null,
    storeEnabled,
    storeItems: storeEnabled ? storeItems.filter((i) => i.enabled) : [],
    canPay,
    sneakPeekIds,
    coverId: g.cover_photo_id,
    design: g.design ?? null,
    access: signAccess(g.id),
    favorites,
    moments: momentList.map((m) => ({ id: m.id, name: m.name, line: !!m.line })),
    photos: photos.map((p) => ({
      id: p.id,
      moment: momentOf[p.id] ?? null,
      tags: tagMap[p.id] ?? [],
      filename: p.filename,
      width: p.width,
      height: p.height,
      thumb: p.thumb_path ? urls[p.thumb_path] ?? null : null,
      web: p.web_path ? urls[p.web_path] ?? null : null,
    })),
  })
}
