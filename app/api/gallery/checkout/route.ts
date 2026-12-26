import { adminDb, stripeClient, cardPaymentsEnabled } from '@/lib/stripeServer'
import { verifyAccess } from '@/lib/galleryServer'
import { DEFAULT_STORE_ITEMS, normalizeStoreItems, wholeDollars } from '@/lib/galleryStore'
import { isMissingSchemaError } from '@/lib/workflowEngine'

export const dynamic = 'force-dynamic'

export async function POST(req: Request) {
  try {
    const b: any = await req.json().catch(() => ({}))
    const galleryId = verifyAccess(b.access)
    if (!galleryId) return Response.json({ error: 'Please reopen the gallery and try again.' }, { status: 403 })

    if (!(await cardPaymentsEnabled())) {
      return Response.json({ error: 'Online card payments are not turned on yet. Contact your photographer to place this order.' }, { status: 403 })
    }

    const buyerName = String(b.buyerName ?? '').trim().slice(0, 120)
    const buyerEmail = String(b.buyerEmail ?? '').trim().toLowerCase().slice(0, 180)
    const note = String(b.note ?? '').trim().slice(0, 500) || null
    const shipping = b.shippingAddress && typeof b.shippingAddress === 'object' ? {
      line1: String(b.shippingAddress.line1 ?? '').trim().slice(0, 120),
      city: String(b.shippingAddress.city ?? '').trim().slice(0, 80),
      state: String(b.shippingAddress.state ?? '').trim().slice(0, 40),
      postal: String(b.shippingAddress.postal ?? '').trim().slice(0, 20),
    } : null
    const requested: any[] = Array.isArray(b.items) ? b.items : []

    if (!buyerName || !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(buyerEmail)) {
      return Response.json({ error: 'Please enter your name and a valid email.' }, { status: 400 })
    }
    if (!requested.length) {
      return Response.json({ error: 'Please add at least one item to your order.' }, { status: 400 })
    }

    const db = adminDb()
    const { data: g, error: gErr } = await db
      .from('galleries')
      .select('id, owner_id, session_id, title, token, store_enabled, store_prices')
      .eq('id', galleryId)
      .maybeSingle()
    if (gErr && isMissingSchemaError(gErr)) {
      return Response.json({ error: 'Gallery sales are not active yet.' }, { status: 400 })
    }
    if (!g || !g.store_enabled) {
      return Response.json({ error: 'This gallery shop is not open right now.' }, { status: 400 })
    }

    let catalog = DEFAULT_STORE_ITEMS
    if (g.store_prices) {
      catalog = normalizeStoreItems(g.store_prices)
    } else {
      const { data: pl } = await db.from('gallery_price_lists').select('items').eq('owner_id', g.owner_id).maybeSingle()
      if (pl?.items) catalog = normalizeStoreItems(pl.items)
    }

    const orderItems: { itemId: string; name: string; kind: string; size?: string; photoId?: string; qty: number; priceDollars: number }[] = []
    let totalCents = 0
    for (const r of requested) {
      const qty = Math.max(1, Math.min(25, Math.round(Number(r.qty) || 1)))
      const match = catalog.find((c) => c.id === r.itemId && c.enabled)
      if (!match || match.price <= 0) continue
      const priceDollars = wholeDollars(match.price, 0)
      totalCents += priceDollars * 100 * qty
      orderItems.push({
        itemId: match.id,
        name: match.name,
        kind: match.kind,
        size: match.size,
        photoId: r.photoId ? String(r.photoId).slice(0, 64) : undefined,
        qty,
        priceDollars,
      })
    }

    if (!orderItems.length || totalCents < 50) {
      return Response.json({ error: 'No valid items in your order.' }, { status: 400 })
    }

    const { data: owner } = await db
      .from('profiles')
      .select('stripe_connect_id, studio_name, display_name')
      .eq('id', g.owner_id)
      .single()
    const acct = (owner as any)?.stripe_connect_id as string | null
    if (!acct) {
      return Response.json({ error: 'This photographer has not turned on card payments yet. Reach out directly to place your order.' }, { status: 400 })
    }
    const stripe = stripeClient()
    const account = await stripe.accounts.retrieve(acct)
    if (!account.charges_enabled) {
      return Response.json({ error: 'This photographer has not finished setting up card payments yet.' }, { status: 400 })
    }

    const { data: order, error: insErr } = await db
      .from('gallery_orders')
      .insert({
        owner_id: g.owner_id,
        gallery_id: g.id,
        wedding_id: g.session_id ?? null,
        buyer_name: buyerName,
        buyer_email: buyerEmail,
        items: orderItems,
        total_cents: totalCents,
        status: 'pending',
        shipping_address: shipping,
        note,
      })
      .select('id')
      .single()
    if (insErr || !order) {
      return Response.json({ error: 'Could not create order.' }, { status: 500 })
    }

    const studio = (owner as any)?.studio_name || (owner as any)?.display_name || 'Photography'
    const fee = Math.min(totalCents - 1, Math.round(totalCents * 0.029) + 30)
    const origin = 'https://camrhia.com'

    const session = await stripe.checkout.sessions.create({
      mode: 'payment',
      line_items: orderItems.map((it) => ({
        quantity: it.qty,
        price_data: {
          currency: 'usd',
          unit_amount: it.priceDollars * 100,
          product_data: { name: it.name + (it.photoId ? ' (selected photo)' : '') + ' - ' + studio },
        },
      })),
      payment_intent_data: {
        application_fee_amount: fee,
        transfer_data: { destination: acct },
        metadata: { gallery_order_id: order.id },
      },
      metadata: { gallery_order_id: order.id },
      customer_email: buyerEmail,
      success_url: origin + '/g/' + g.token + '?order=success',
      cancel_url: origin + '/g/' + g.token + '?order=canceled',
    })

    await db.from('gallery_orders').update({ stripe_session_id: session.id }).eq('id', order.id)
    return Response.json({ ok: true, url: session.url })
  } catch (err: unknown) {
    return Response.json({ error: err instanceof Error ? err.message : 'Checkout failed.' }, { status: 500 })
  }
}
