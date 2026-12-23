'use client'

import { useCallback, useEffect, useState } from 'react'
import Link from 'next/link'
import { supabase } from '@/lib/supabase'
import { DashboardHeader } from '@/app/components/DashboardHeader'
import { MoneyTabs } from '@/app/components/MoneyTabs'
import { HoldButton } from '@/app/components/fx/HoldButton'
import { FxButton } from '@/app/components/fx/FxButton'

type Sess = { id: string; names: string; client_email: string | null; wedding_date: string | null; total_price: number | null }
type Inv = { id: string; wedding_id: string; number: number; due_date: string | null; total: number; status: string; token: string; title: string | null }
type Item = { description: string; qty: string; price: string }

const money = (n: number) => '$' + Number(n || 0).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })
const num = (s: string) => { const n = parseFloat(String(s).replace(/[^0-9.]/g, '')); return Number.isFinite(n) ? n : 0 }
const r2 = (n: number) => Math.round(n * 100) / 100
const card = 'rounded-2xl border border-line bg-card p-5'
const field = 'w-full rounded-xl border border-line bg-white px-3 py-2 text-sm text-ink outline-none focus:border-twilight'
const label = 'mb-1 block text-xs font-medium text-ink-soft'
const BADGE: Record<string, string> = {
  draft: 'bg-black/5 text-ink-soft', sent: 'bg-brass/20 text-ink', paid: 'bg-emerald-100 text-emerald-800',
  overdue: 'bg-red-100 text-red-700', void: 'bg-black/5 text-ink-soft line-through',
}

export default function InvoicesPage() {
  const [sessions, setSessions] = useState<Sess[]>([])
  const [invoices, setInvoices] = useState<Inv[]>([])
  const [lineMap, setLineMap] = useState<Record<string, string[]>>({})
  const [ready, setReady] = useState(false)
  const [show, setShow] = useState(false)
  const [busy, setBusy] = useState(false)
  const [msg, setMsg] = useState<string | null>(null)

  const [weddingId, setWeddingId] = useState('')
  const [title, setTitle] = useState('')
  const [items, setItems] = useState<Item[]>([{ description: '', qty: '1', price: '' }])
  const [discount, setDiscount] = useState('')
  const [tax, setTax] = useState('')
  const [due, setDue] = useState('')
  const [note, setNote] = useState('')
  const [plan, setPlan] = useState<'full' | 'deposit' | 'split'>('full')
  const [pct, setPct] = useState('30')
  const [parts, setParts] = useState('3')

  const load = useCallback(async () => {
    const sb = supabase
    if (!sb) return
    const { data: s } = await sb.auth.getSession()
    const uid = s.session?.user.id
    if (!uid) return
    const [wR, iR, lR] = await Promise.all([
      sb.from('weddings').select('id, names, client_email, wedding_date, total_price').eq('owner_id', uid).is('canceled_at', null).order('wedding_date', { ascending: false }),
      sb.from('invoices').select('id, wedding_id, number, due_date, total, status, token, title').eq('owner_id', uid).order('number', { ascending: false }),
      sb.from('payment_schedule').select('invoice_id, status').eq('owner_id', uid).not('invoice_id', 'is', null),
    ])
    setSessions((wR.data ?? []) as Sess[])
    setInvoices((iR.data ?? []) as Inv[])
    const m: Record<string, string[]> = {}
    for (const l of (lR.data ?? []) as { invoice_id: string; status: string }[]) (m[l.invoice_id] ||= []).push(l.status)
    setLineMap(m)
    setReady(true)
  }, [])
  useEffect(() => { load().catch(() => setReady(true)) }, [load])

  const subtotal = r2(items.reduce((s, it) => s + num(it.qty || '1') * num(it.price), 0))
  const disc = Math.min(subtotal, r2(num(discount)))
  const taxAmt = r2(((subtotal - disc) * num(tax)) / 100)
  const total = r2(subtotal - disc + taxAmt)

  const sessionName = (id: string) => sessions.find((x) => x.id === id)?.names ?? 'Client'
  const display = (i: Inv) => {
    if (i.status === 'void' || i.status === 'draft') return i.status
    const ls = lineMap[i.id] ?? []
    if (i.status === 'paid' || (ls.length && ls.every((x) => x === 'paid'))) return 'paid'
    if (i.due_date && i.due_date < new Date().toISOString().slice(0, 10)) return 'overdue'
    return 'sent'
  }

  function pickSession(id: string) {
    setWeddingId(id)
    const s = sessions.find((x) => x.id === id)
    if (!s) return
    if (!due && s.wedding_date) setDue(s.wedding_date)
    if (items.length === 1 && !items[0].description && !items[0].price && s.total_price) {
      setItems([{ description: 'Photography session', qty: '1', price: String(s.total_price) }])
    }
  }

  async function authed(path: string, body: object) {
    const { data } = await supabase!.auth.getSession()
    const res = await fetch(path, { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + (data.session?.access_token ?? '') }, body: JSON.stringify(body) })
    return res.json().catch(() => ({}))
  }

  async function send(id: string) {
    setBusy(true); setMsg(null)
    const r: any = await authed('/api/invoice/send', { invoiceId: id })
    if (r.error) setMsg(r.error)
    else if (r.emailed) setMsg('Invoice sent to your client.')
    else setMsg('Invoice is ready, but it was not emailed (' + (r.reason || 'no reason') + '). Copy the link and send it yourself.')
    await load(); setBusy(false)
  }

  async function create(andSend: boolean) {
    setMsg(null)
    const rows = items.filter((it) => it.description.trim() && num(it.price) > 0)
    if (!weddingId) return setMsg('Pick a session.')
    if (rows.length === 0 || total <= 0) return setMsg('Add at least one item with a price.')
    const sb = supabase
    if (!sb) return
    setBusy(true)
    const { data: s } = await sb.auth.getSession()
    const uid = s.session?.user.id
    if (!uid) { setBusy(false); return setMsg('Please sign in again.') }
    const { data: last } = await sb.from('invoices').select('number').eq('owner_id', uid).order('number', { ascending: false }).limit(1)
    const next = (((last ?? [])[0] as { number: number } | undefined)?.number ?? 0) + 1
    const now = new Date().toISOString()
    const { data: ins, error } = await sb.from('invoices').insert({
      owner_id: uid, wedding_id: weddingId, number: next, issued_at: now, created_at: now, due_date: due || null,
      note: note.trim() || null, total, status: 'draft', title: title.trim() || null, tax_rate: num(tax), discount: disc,
      plan: { type: plan, pct: Math.round(num(pct)) || 30, n: Math.round(num(parts)) || 3 },
    }).select('id').single()
    if (error || !ins) { setBusy(false); return setMsg(error?.message || 'Could not save the invoice.') }
    const id = (ins as { id: string }).id
    const { error: e2 } = await sb.from('invoice_items').insert(rows.map((it, k) => ({
      invoice_id: id, description: it.description.trim(), qty: num(it.qty || '1') || 1, unit_price: num(it.price),
      amount: r2((num(it.qty || '1') || 1) * num(it.price)), sort_order: k,
    })))
    if (e2) { setBusy(false); return setMsg(e2.message) }
    setShow(false); setItems([{ description: '', qty: '1', price: '' }]); setTitle(''); setDiscount(''); setTax(''); setDue(''); setNote(''); setPlan('full'); setWeddingId('')
    if (andSend) await send(id)
    else { await load(); setBusy(false); setMsg('Draft saved.') }
  }

  async function markPaid(i: Inv) {
    const sb = supabase
    if (!sb || !confirm('Mark invoice #' + i.number + ' as paid?')) return
    const now = new Date().toISOString()
    await sb.from('payment_schedule').update({ status: 'paid', paid_at: now, method: 'manual' }).eq('invoice_id', i.id).eq('status', 'unpaid')
    await sb.from('invoices').update({ status: 'paid', paid_at: now }).eq('id', i.id)
    await load()
  }
  async function voidIt(i: Inv) {
    const sb = supabase
    if (!sb) return
    await sb.from('payment_schedule').delete().eq('invoice_id', i.id).eq('status', 'unpaid')
    await sb.from('invoices').update({ status: 'void' }).eq('id', i.id)
    await load()
  }
  async function remove(i: Inv) {
    const sb = supabase
    if (!sb) return
    await sb.from('invoice_items').delete().eq('invoice_id', i.id)
    await sb.from('invoices').delete().eq('id', i.id)
    await load()
  }
  async function copy(i: Inv) {
    try { await navigator.clipboard.writeText(window.location.origin + '/invoice/' + i.token); setMsg('Link copied.') } catch { setMsg('Could not copy the link.') }
  }

  const setItem = (k: number, patch: Partial<Item>) => setItems((a) => a.map((x, j) => (j === k ? { ...x, ...patch } : x)))
  const btn = 'rounded-full border border-line px-3 py-1.5 text-xs text-ink transition hover:bg-black/5'

  return (
    <div className="min-h-screen bg-paper xl:pl-60">
      <DashboardHeader active="payments" />
      <main className="mx-auto w-full max-w-6xl px-6 py-8">
        <div className="mb-6 min-w-0"><MoneyTabs active="invoices" /></div>
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="mb-2 font-mono text-xs uppercase tracking-widest text-brass">Payments</p>
            <h1 className="font-fraunces text-4xl font-semibold tracking-tight text-ink md:text-5xl">Invoices</h1>
            <div className="mt-4 h-px w-16 bg-brass/60" />
          </div>
          <div className="flex gap-3">
            <Link href="/payments" className={btn}>Back to payments</Link>
            <button type="button" onClick={() => setShow((v) => !v)} className="rounded-full bg-twilight px-5 py-2 text-sm font-medium text-white transition hover:opacity-90">{show ? 'Close' : 'New invoice'}</button>
          </div>
        </div>

        {msg && <p className="mt-6 rounded-xl bg-brass/15 px-4 py-3 text-sm text-ink">{msg}</p>}

        {show && (
          <section className={card + ' mt-8 space-y-5'}>
            <div className="grid gap-4 md:grid-cols-2">
              <div>
                <label className={label}>Session</label>
                <select className={field} value={weddingId} onChange={(e) => pickSession(e.target.value)}>
                  <option value="">Choose a session</option>
                  {sessions.map((s) => <option key={s.id} value={s.id}>{s.names}{s.wedding_date ? ' - ' + s.wedding_date : ''}</option>)}
                </select>
              </div>
              <div>
                <label className={label}>Invoice title (optional)</label>
                <input className={field} value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Wedding photography" />
              </div>
            </div>

            <div>
              <label className={label}>Items</label>
              <div className="space-y-2">
                {items.map((it, k) => (
                  <div key={k} className="grid grid-cols-12 gap-2">
                    <input className={field + ' col-span-12 md:col-span-7'} placeholder="Description" value={it.description} onChange={(e) => setItem(k, { description: e.target.value })} />
                    <input className={field + ' col-span-4 md:col-span-1'} inputMode="decimal" placeholder="Qty" value={it.qty} onChange={(e) => setItem(k, { qty: e.target.value })} />
                    <input className={field + ' col-span-6 md:col-span-3'} inputMode="decimal" placeholder="Price" value={it.price} onChange={(e) => setItem(k, { price: e.target.value })} />
                    <button type="button" aria-label="Remove item" onClick={() => setItems((a) => (a.length > 1 ? a.filter((_, j) => j !== k) : a))} className="col-span-2 text-ink-soft hover:text-ink md:col-span-1">x</button>
                  </div>
                ))}
              </div>
              <button type="button" onClick={() => setItems((a) => [...a, { description: '', qty: '1', price: '' }])} className="mt-2 text-sm font-medium text-twilight hover:underline">Add item</button>
            </div>

            <div className="grid gap-4 md:grid-cols-3">
              <div><label className={label}>Discount ($)</label><input className={field} inputMode="decimal" value={discount} onChange={(e) => setDiscount(e.target.value)} /></div>
              <div><label className={label}>Tax (%)</label><input className={field} inputMode="decimal" value={tax} onChange={(e) => setTax(e.target.value)} /></div>
              <div><label className={label}>Due date</label><input type="date" className={field} value={due} onChange={(e) => setDue(e.target.value)} /></div>
            </div>

            <div className="grid gap-4 md:grid-cols-3">
              <div>
                <label className={label}>Payment plan</label>
                <select className={field} value={plan} onChange={(e) => setPlan(e.target.value as 'full' | 'deposit' | 'split')}>
                  <option value="full">Pay in full</option>
                  <option value="deposit">Deposit, then balance</option>
                  <option value="split">Equal payments</option>
                </select>
              </div>
              {plan === 'deposit' && <div><label className={label}>Deposit (%)</label><input className={field} inputMode="numeric" value={pct} onChange={(e) => setPct(e.target.value)} /></div>}
              {plan === 'split' && <div><label className={label}>Number of payments</label><input className={field} inputMode="numeric" value={parts} onChange={(e) => setParts(e.target.value)} /></div>}
            </div>

            <div>
              <label className={label}>Note to client (optional)</label>
              <textarea className={field} rows={3} value={note} onChange={(e) => setNote(e.target.value)} />
            </div>

            <div className="flex flex-wrap items-center justify-between gap-4 border-t border-line pt-4">
              <div className="text-sm text-ink-soft">
                Subtotal {money(subtotal)}{disc > 0 && ' | Discount -' + money(disc)}{taxAmt > 0 && ' | Tax ' + money(taxAmt)}
                <p className="mt-1 font-fraunces text-2xl font-semibold text-ink">{money(total)}</p>
              </div>
              <div className="flex gap-3">
                <button type="button" disabled={busy} onClick={() => create(false)} className={btn + ' py-2 text-sm'}>Save draft</button>
                <FxButton type="button" busy={busy} onClick={() => create(true)} className="rounded-full bg-twilight px-5 py-2 text-sm font-medium text-white">Create and send</FxButton>
              </div>
            </div>
          </section>
        )}

        <section className="mt-8 space-y-3">
          {!ready ? (
            <p className="text-sm text-ink-soft">Loading...</p>
          ) : invoices.length === 0 ? (
            <p className={card + ' text-sm text-ink-soft'}>No invoices yet. Create your first one.</p>
          ) : (
            invoices.map((i) => {
              const st = display(i)
              return (
                <div key={i.id} className={card + ' flex flex-wrap items-center justify-between gap-4'}>
                  <div className="min-w-0">
                    <p className="font-fraunces text-xl font-semibold text-ink">#{i.number} {sessionName(i.wedding_id)}</p>
                    <p className="text-sm text-ink-soft">{i.title ? i.title + ' | ' : ''}{money(i.total)}{i.due_date ? ' | due ' + i.due_date : ''}</p>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <span className={'rounded-full px-3 py-1 text-xs font-medium capitalize ' + (BADGE[st] || BADGE.sent)}>{st}</span>
                    {st !== 'draft' && <a href={'/invoice/' + i.token} target="_blank" rel="noreferrer" className={btn}>View</a>}
                    {st !== 'draft' && <button type="button" onClick={() => copy(i)} className={btn}>Copy link</button>}
                    {st !== 'void' && st !== 'paid' && <button type="button" disabled={busy} onClick={() => send(i.id)} className={btn}>{st === 'draft' ? 'Send' : 'Resend'}</button>}
                    {(st === 'sent' || st === 'overdue') && <button type="button" onClick={() => markPaid(i)} className={btn}>Mark paid</button>}
                    {(st === 'sent' || st === 'overdue') && <HoldButton onConfirm={() => voidIt(i)} className={btn}>Hold to void</HoldButton>}
                    {st === 'draft' && <HoldButton onConfirm={() => remove(i)} className={btn}>Hold to delete</HoldButton>}
                  </div>
                </div>
              )
            })
          )}
        </section>
      </main>
    </div>
  )
}
