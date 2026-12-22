import { adminDb, cardPaymentsEnabled } from '@/lib/stripeServer'

export const dynamic = 'force-dynamic'

export async function POST(req: Request) {
  try {
    const b: any = await req.json().catch(() => ({}))
    const token = typeof b.token === 'string' ? b.token : ''
    if (!/^[0-9a-f-]{36}$/i.test(token)) return Response.json({ error: 'Not found' }, { status: 404 })
    const db = adminDb()
    const { data: inv } = await db.from('invoices').select('*').eq('token', token).maybeSingle()
    const i: any = inv
    if (!i || i.status === 'draft') return Response.json({ error: 'Not found' }, { status: 404 })
    const [itemsR, linesR, wR, pR] = await Promise.all([
      db.from('invoice_items').select('description, qty, unit_price, amount, sort_order').eq('invoice_id', i.id).order('sort_order'),
      db.from('payment_schedule').select('id, label, amount, due_date, status, paid_at, receipt_url').eq('invoice_id', i.id).order('sort_order'),
      db.from('weddings').select('names, client_email').eq('id', i.wedding_id).maybeSingle(),
      db.from('profiles').select('studio_name, display_name, payment_methods, stripe_connect_id').eq('id', i.owner_id).maybeSingle(),
    ])
    const lines: any[] = linesR.data ?? []
    const p: any = pR.data
    let status = i.status
    if (status !== 'void' && lines.length && lines.every((l) => l.status === 'paid')) {
      status = 'paid'
      if (i.status !== 'paid') await db.from('invoices').update({ status: 'paid', paid_at: new Date().toISOString() }).eq('id', i.id)
    }
    const card = !!p?.stripe_connect_id && (await cardPaymentsEnabled())
    return Response.json({
      invoice: {
        number: i.number, title: i.title, issued_at: i.issued_at, due_date: i.due_date, note: i.note,
        total: Number(i.total), tax_rate: Number(i.tax_rate || 0), discount: Number(i.discount || 0), status,
      },
      items: itemsR.data ?? [],
      lines,
      client: (wR.data as any)?.names ?? '',
      studio: p?.studio_name || p?.display_name || 'Photography',
      payMethods: Array.isArray(p?.payment_methods) ? p.payment_methods : [],
      card,
    })
  } catch (err: unknown) {
    return Response.json({ error: err instanceof Error ? err.message : 'Error' }, { status: 500 })
  }
}
