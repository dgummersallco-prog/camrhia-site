import { adminDb, userFromRequest } from '@/lib/stripeServer'
import { sendClientEmail } from '@/lib/sendClientEmail'

export const dynamic = 'force-dynamic'

const r2 = (n: number) => Math.round(n * 100) / 100
const ymd = (d: Date) => d.toISOString().slice(0, 10)
const addMonths = (d: Date, m: number) => { const x = new Date(d); x.setMonth(x.getMonth() + m); return x }

export async function POST(req: Request) {
  try {
    const auth: any = await userFromRequest(req)
    const uid = auth?.user?.id ?? auth?.id
    if (!uid) return Response.json({ error: 'Please sign in again.' }, { status: 401 })
    const b: any = await req.json().catch(() => ({}))
    const id = typeof b.invoiceId === 'string' ? b.invoiceId : ''
    if (!id) return Response.json({ error: 'Missing invoice.' }, { status: 400 })
    const db = adminDb()
    const { data: inv } = await db.from('invoices').select('*').eq('id', id).maybeSingle()
    const i: any = inv
    if (!i || i.owner_id !== uid) return Response.json({ error: 'Not found.' }, { status: 404 })
    if (i.status === 'void') return Response.json({ error: 'This invoice is void.' }, { status: 400 })

    const { data: ex } = await db.from('payment_schedule').select('id').eq('invoice_id', id)
    if (!(ex ?? []).length) {
      const total = Number(i.total)
      const plan: any = i.plan || { type: 'full' }
      const today = new Date()
      const due = i.due_date ? new Date(i.due_date + 'T00:00:00Z') : today
      const tag = 'Invoice #' + i.number
      let lines: { label: string; amount: number; due: string }[] = []
      if (plan.type === 'deposit') {
        const pct = Math.min(99, Math.max(1, Math.round(Number(plan.pct) || 30)))
        const dep = r2((total * pct) / 100)
        lines = [
          { label: tag + ' - Deposit', amount: dep, due: ymd(today) },
          { label: tag + ' - Balance', amount: r2(total - dep), due: ymd(due) },
        ]
      } else if (plan.type === 'split') {
        const n = Math.min(12, Math.max(2, Math.round(Number(plan.n) || 2)))
        const base = Math.floor((total * 100) / n) / 100
        for (let k = 1; k <= n; k++) {
          const amt = k === n ? r2(total - base * (n - 1)) : base
          lines.push({ label: tag + ' - Payment ' + k + ' of ' + n, amount: amt, due: ymd(addMonths(today, k - 1)) })
        }
      } else {
        lines = [{ label: tag, amount: total, due: ymd(due) }]
      }
      const rows = lines.filter((l) => l.amount > 0).map((l, k) => ({
        wedding_id: i.wedding_id, owner_id: uid, label: l.label, amount: l.amount, due_date: l.due,
        status: 'unpaid', sort_order: k, invoice_id: id, sent_by_couple: false,
      }))
      if (rows.length) {
        const { error } = await db.from('payment_schedule').insert(rows)
        if (error) return Response.json({ error: error.message }, { status: 500 })
      }
    }
    await db.from('invoices').update({ status: i.status === 'draft' ? 'sent' : i.status, sent_at: new Date().toISOString() }).eq('id', id)

    const [wR, pR] = await Promise.all([
      db.from('weddings').select('names, client_email').eq('id', i.wedding_id).maybeSingle(),
      db.from('profiles').select('studio_name, display_name').eq('id', uid).maybeSingle(),
    ])
    const w: any = wR.data
    const p: any = pR.data
    const studio = p?.studio_name || p?.display_name || 'Your photographer'
    const first = String(w?.names || '').trim().split(' ')[0] || 'there'
    const money = Number(i.total).toLocaleString('en-US', { style: 'currency', currency: 'USD' })
    const dueTxt = i.due_date ? new Date(i.due_date + 'T00:00:00').toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' }) : ''
    const body = 'Hi ' + first + ',\n\nYour invoice #' + i.number + (i.title ? ' for ' + i.title : '') + ' (' + money + ') is ready.' + (dueTxt ? ' It is due ' + dueTxt + '.' : '') + ' You can view it and pay securely online using the button below.\n\nThank you,\n' + studio
    const res = await sendClientEmail({
      weddingId: i.wedding_id, key: 'message', bodyOverride: body,
      subjectOverride: 'Invoice #' + i.number + ' from ' + studio,
      linkOverride: 'https://camrhia.com/invoice/' + i.token, buttonOverride: 'View invoice',
    })
    return Response.json({ ok: true, emailed: res.sent, reason: res.reason ?? null })
  } catch (err: unknown) {
    return Response.json({ error: err instanceof Error ? err.message : 'Could not send' }, { status: 500 })
  }
}
