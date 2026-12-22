import { stripeClient, adminDb, cardPaymentsEnabled } from '@/lib/stripeServer'

export const dynamic = 'force-dynamic'

export async function POST(req: Request) {
  try {
    if (!(await cardPaymentsEnabled())) return Response.json({ error: 'Card payments are not turned on yet.' }, { status: 403 })
    const b: any = await req.json().catch(() => ({}))
    const token = typeof b.token === 'string' ? b.token : ''
    const ids: string[] = Array.isArray(b.lineIds) ? b.lineIds.filter((x: unknown) => typeof x === 'string') : []
    if (!/^[0-9a-f-]{36}$/i.test(token) || ids.length === 0 || ids.length > 12) return Response.json({ error: 'Missing payment.' }, { status: 400 })
    const db = adminDb()
    const { data: inv } = await db.from('invoices').select('id, owner_id, wedding_id, status').eq('token', token).maybeSingle()
    const i: any = inv
    if (!i || i.status === 'draft' || i.status === 'void') return Response.json({ error: 'Invoice not found.' }, { status: 404 })
    const { data: found } = await db.from('payment_schedule').select('id, label, amount, status').eq('invoice_id', i.id).in('id', ids)
    const lines: any[] = found ?? []
    if (lines.length !== ids.length) return Response.json({ error: 'Payment not found.' }, { status: 404 })
    if (lines.some((l) => l.status === 'paid')) return Response.json({ error: 'This payment is already paid.' }, { status: 400 })
    const [pR, wR] = await Promise.all([
      db.from('profiles').select('stripe_connect_id, studio_name, display_name').eq('id', i.owner_id).single(),
      db.from('weddings').select('client_email').eq('id', i.wedding_id).maybeSingle(),
    ])
    const owner: any = pR.data
    const acct = owner?.stripe_connect_id as string | null
    if (!acct) return Response.json({ error: 'Your photographer has not turned on card payments yet.' }, { status: 400 })
    const stripe = stripeClient()
    const account = await stripe.accounts.retrieve(acct)
    if (!account.charges_enabled) return Response.json({ error: 'Your photographer has not finished setting up card payments yet.' }, { status: 400 })
    const studio = owner?.studio_name || owner?.display_name || 'Photography'
    const items = lines.map((l) => ({ l, cents: Math.round(Number(l.amount) * 100) })).filter((x) => x.cents > 0)
    const totalCents = items.reduce((s, x) => s + x.cents, 0)
    if (!(totalCents >= 50)) return Response.json({ error: 'That amount is too small to charge by card.' }, { status: 400 })
    const fee = Math.min(totalCents - 1, Math.round(totalCents * 0.029) + 30)
    const session = await stripe.checkout.sessions.create({
      mode: 'payment',
      line_items: items.map((x) => ({ quantity: 1, price_data: { currency: 'usd', unit_amount: x.cents, product_data: { name: x.l.label + ' - ' + studio } } })),
      payment_intent_data: { application_fee_amount: fee, transfer_data: { destination: acct }, metadata: { payment_schedule_ids: ids.join(',') } },
      metadata: { payment_schedule_ids: ids.join(',') },
      customer_email: (wR.data as any)?.client_email ?? undefined,
      success_url: 'https://camrhia.com/pay/thanks',
      cancel_url: 'https://camrhia.com/invoice/' + token,
    })
    return Response.json({ url: session.url })
  } catch (err: unknown) {
    return Response.json({ error: err instanceof Error ? err.message : 'Could not start the payment' }, { status: 500 })
  }
}
