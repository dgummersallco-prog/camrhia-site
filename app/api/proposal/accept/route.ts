import { adminDb } from '@/lib/stripeServer'
import { scheduleSessionWorkflow } from '@/lib/workflowEngine'

export const dynamic = 'force-dynamic'

const r2 = (n: number) => Math.round(n * 100) / 100
const ymd = (d: Date) => d.toISOString().slice(0, 10)
const addMonths = (d: Date, m: number) => { const x = new Date(d); x.setMonth(x.getMonth() + m); return x }

export async function POST(req: Request) {
  try {
    const b: any = await req.json().catch(() => ({}))
    const token = typeof b.token === 'string' ? b.token : ''
    const pkgIdx = Number(b.packageIndex)
    const signerName = typeof b.signerName === 'string' ? b.signerName.trim() : ''

    if (!/^[0-9a-f-]{36}$/i.test(token)) return Response.json({ error: 'Invalid proposal link.' }, { status: 404 })

    const db = adminDb()
    const { data: prop } = await db.from('proposals').select('*').eq('token', token).maybeSingle()
    const p: any = prop
    if (!p || p.status === 'draft' || p.status === 'void') {
      return Response.json({ error: 'This proposal is no longer available.' }, { status: 400 })
    }
    if (p.status === 'accepted' && p.invoice_id) {
      const { data: existingInv } = await db.from('invoices').select('token').eq('id', p.invoice_id).maybeSingle()
      return Response.json({ ok: true, invoiceToken: (existingInv as any)?.token ?? null })
    }
    if (p.expires_at && new Date(p.expires_at + 'T23:59:59Z').getTime() < Date.now()) {
      return Response.json({ error: 'This proposal has expired.' }, { status: 400 })
    }

    const pkgs: any[] = Array.isArray(p.packages) ? p.packages : []
    if (!Number.isInteger(pkgIdx) || pkgIdx < 0 || pkgIdx >= pkgs.length) {
      return Response.json({ error: 'Please pick a package.' }, { status: 400 })
    }
    const chosen = pkgs[pkgIdx]
    const total = r2(Number(chosen.price) || 0)

    if (p.contract_body && !signerName) {
      return Response.json({ error: 'Please type your full name to sign the contract.' }, { status: 400 })
    }

    const now = new Date().toISOString()

    // 1. Save or update signed contract on this session if contract text was included
    if (p.contract_body) {
      const { data: exContract } = await db.from('contracts').select('id').eq('wedding_id', p.wedding_id).maybeSingle()
      if (exContract) {
        await db.from('contracts').update({
          body: p.contract_body,
          status: 'signed',
          signer_name: signerName,
          signed_at: now,
        }).eq('id', (exContract as any).id)
      } else {
        await db.from('contracts').insert({
          wedding_id: p.wedding_id,
          owner_id: p.owner_id,
          body: p.contract_body,
          status: 'signed',
          sent_at: p.sent_at || now,
          signer_name: signerName,
          signed_at: now,
        })
      }
    }

    // 2. Update session total price
    if (total > 0) {
      await db.from('weddings').update({ total_price: total }).eq('id', p.wedding_id)
    }

    // 3. Create matching invoice + invoice_items + payment_schedule
    const { data: lastInv } = await db
      .from('invoices')
      .select('number')
      .eq('owner_id', p.owner_id)
      .order('number', { ascending: false })
      .limit(1)
    const nextNum = ((lastInv as any)?.[0]?.number ?? 0) + 1

    const { data: inv, error: invErr } = await db
      .from('invoices')
      .insert({
        owner_id: p.owner_id,
        wedding_id: p.wedding_id,
        number: nextNum,
        title: p.title || chosen.name || 'Photography package',
        due_date: p.due_date || null,
        discount: 0,
        tax_rate: 0,
        total,
        note: p.note || null,
        plan: p.plan || { type: 'full' },
        status: 'sent',
        sent_at: now,
      })
      .select('id, token, number')
      .single()

    if (invErr || !inv) {
      return Response.json({ error: invErr?.message || 'Could not create invoice.' }, { status: 500 })
    }
    const createdInv: any = inv

    await db.from('invoice_items').insert({
      invoice_id: createdInv.id,
      description: chosen.name + (chosen.covers ? ' — ' + chosen.covers : ''),
      qty: 1,
      unit_price: total,
      amount: total,
      sort_order: 0,
    })

    if (total > 0) {
      const plan: any = p.plan || { type: 'full' }
      const today = new Date()
      const due = p.due_date ? new Date(p.due_date + 'T00:00:00Z') : today
      const tag = 'Invoice #' + createdInv.number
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
        wedding_id: p.wedding_id,
        owner_id: p.owner_id,
        label: l.label,
        amount: l.amount,
        due_date: l.due,
        status: 'unpaid',
        sort_order: k,
        invoice_id: createdInv.id,
        sent_by_couple: false,
      }))
      if (rows.length) await db.from('payment_schedule').insert(rows)
    }

    // 4. Mark proposal accepted
    await db
      .from('proposals')
      .update({
        status: 'accepted',
        selected_package: chosen,
        signer_name: signerName || null,
        accepted_at: now,
        invoice_id: createdInv.id,
      })
      .eq('id', p.id)

    try {
      await db.from('weddings').update({ pipeline_stage: 'booked' }).eq('id', p.wedding_id)
    } catch { /* optional column */ }
    try {
      await scheduleSessionWorkflow(db, { weddingId: p.wedding_id, trigger: 'booked' })
    } catch { /* graceful before SQL migration */ }

    return Response.json({ ok: true, invoiceToken: createdInv.token })
  } catch (err: unknown) {
    return Response.json({ error: err instanceof Error ? err.message : 'Could not accept proposal.' }, { status: 500 })
  }
}
