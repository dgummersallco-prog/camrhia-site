import { adminDb, stripeClient, cardPaymentsEnabled, userFromRequest } from '@/lib/stripeServer'
import { DEFAULT_STORE_ITEMS, normalizeStoreItems } from '@/lib/galleryStore'
import { isMissingSchemaError } from '@/lib/workflowEngine'
import { deliverGalleryOrderDownloads } from '@/lib/galleryOrderDelivery'

export const dynamic = 'force-dynamic'

export async function GET(req: Request) {
  const auth: any = await userFromRequest(req)
  const uid = auth?.user?.id ?? auth?.id
  if (!uid) return Response.json({ error: 'Please sign in again.' }, { status: 401 })

  const db = adminDb()
  const url = new URL(req.url)
  const galleryId = url.searchParams.get('galleryId')

  let needsMigration = false
  let defaultItems = DEFAULT_STORE_ITEMS
  try {
    const { data: pl, error } = await db.from('gallery_price_lists').select('items').eq('owner_id', uid).maybeSingle()
    if (error && isMissingSchemaError(error)) needsMigration = true
    else if (pl?.items) defaultItems = normalizeStoreItems(pl.items)
  } catch { /* ignore */ }

  let paymentsReady = false
  let connectId: string | null = null
  const { data: prof } = await db.from('profiles').select('stripe_connect_id').eq('id', uid).maybeSingle()
  connectId = (prof as any)?.stripe_connect_id ?? null
  const platformEnabled = await cardPaymentsEnabled().catch(() => false)
  if (connectId && platformEnabled) {
    try {
      const acct = await stripeClient().accounts.retrieve(connectId)
      paymentsReady = !!acct.charges_enabled
    } catch { paymentsReady = false }
  }

  let orders: any[] = []
  try {
    let q = db
      .from('gallery_orders')
      .select('id, gallery_id, wedding_id, buyer_name, buyer_email, items, total_cents, status, shipping_address, note, fulfilled_at, downloads_sent_at, download_expires_at, created_at, galleries(title)')
      .eq('owner_id', uid)
      .order('created_at', { ascending: false })
      .limit(200)
    if (galleryId) q = q.eq('gallery_id', galleryId)
    const { data, error } = await q
    if (error && isMissingSchemaError(error)) {
      needsMigration = true
      let fq = db
        .from('gallery_orders')
        .select('id, gallery_id, wedding_id, buyer_name, buyer_email, items, total_cents, status, shipping_address, note, fulfilled_at, created_at, galleries(title)')
        .eq('owner_id', uid)
        .order('created_at', { ascending: false })
        .limit(200)
      if (galleryId) fq = fq.eq('gallery_id', galleryId)
      const fb = await fq
      if (!fb.error) orders = (fb.data ?? []) as any[]
    } else orders = (data ?? []) as any[]
  } catch { /* ignore */ }

  let galleryConfig: any = null
  if (galleryId) {
    try {
      const { data: g, error } = await db
        .from('galleries')
        .select('id, store_enabled, store_prices, expiry_reminder_days, expiry_reminder_sent_at, sneak_peek_photo_ids, sneak_peek_sent_at')
        .eq('id', galleryId)
        .eq('owner_id', uid)
        .maybeSingle()
      if (error && isMissingSchemaError(error)) needsMigration = true
      else galleryConfig = g
    } catch { /* ignore */ }
  }

  return Response.json({
    needsMigration,
    defaultItems,
    galleryConfig,
    orders,
    payments: {
      platformEnabled,
      connected: !!connectId,
      ready: paymentsReady,
    },
  })
}

export async function POST(req: Request) {
  const auth: any = await userFromRequest(req)
  const uid = auth?.user?.id ?? auth?.id
  if (!uid) return Response.json({ error: 'Please sign in again.' }, { status: 401 })

  const b: any = await req.json().catch(() => ({}))
  const action = String(b.action || '')
  const db = adminDb()

  if (action === 'save_default_prices') {
    const items = normalizeStoreItems(b.items)
    const { error } = await db
      .from('gallery_price_lists')
      .upsert({ owner_id: uid, items, updated_at: new Date().toISOString() }, { onConflict: 'owner_id' })
    if (error) {
      if (isMissingSchemaError(error)) {
        return Response.json({ error: 'Run phase-workflows.sql in the Supabase SQL Editor to save price lists.' }, { status: 400 })
      }
      return Response.json({ error: error.message }, { status: 500 })
    }
    return Response.json({ ok: true, items })
  }

  if (action === 'save_gallery_store') {
    const galleryId = String(b.galleryId || '')
    const patch: Record<string, any> = {}
    if (typeof b.store_enabled === 'boolean') patch.store_enabled = b.store_enabled
    if ('store_prices' in b) patch.store_prices = b.store_prices === null ? null : normalizeStoreItems(b.store_prices)
    if (b.expiry_reminder_days !== undefined) {
      patch.expiry_reminder_days = Math.max(1, Math.min(30, Math.round(Number(b.expiry_reminder_days) || 7)))
    }
    const { error } = await db
      .from('galleries')
      .update(patch)
      .eq('id', galleryId)
      .eq('owner_id', uid)
    if (error) {
      if (isMissingSchemaError(error)) {
        return Response.json({ error: 'Run phase-workflows.sql in the Supabase SQL Editor to enable gallery sales.' }, { status: 400 })
      }
      return Response.json({ error: error.message }, { status: 500 })
    }
    return Response.json({ ok: true })
  }

  if (action === 'update_order') {
    const orderId = String(b.orderId || '')
    const status = String(b.status || '')
    if (!['paid', 'fulfilled', 'canceled'].includes(status)) {
      return Response.json({ error: 'Invalid status.' }, { status: 400 })
    }
    const { error } = await db
      .from('gallery_orders')
      .update({
        status,
        ...(status === 'fulfilled' ? { fulfilled_at: new Date().toISOString() } : {}),
      })
      .eq('id', orderId)
      .eq('owner_id', uid)
    if (error) return Response.json({ error: error.message }, { status: 500 })
    return Response.json({ ok: true })
  }

  if (action === 'resend_downloads') {
    const orderId = String(b.orderId || '')
    if (!orderId) return Response.json({ error: 'Missing order.' }, { status: 400 })
    const result = await deliverGalleryOrderDownloads(db, {
      orderId,
      isResend: true,
      ownerId: uid,
    })
    if (!result.ok) {
      return Response.json({ error: result.reason || 'Could not resend download links.' }, { status: 400 })
    }
    return Response.json({
      ok: true,
      expiresAt: result.expiresAt ?? null,
      status: result.status ?? null,
      sentAt: new Date().toISOString(),
    })
  }

  return Response.json({ error: 'Unknown action.' }, { status: 400 })
}
