'use client'

import { useEffect, useState } from 'react'
import { useParams } from 'next/navigation'

type Item = { description: string; qty: number | null; unit_price: number | null; amount: number }
type Line = { id: string; label: string; amount: number; due_date: string | null; status: string; paid_at: string | null; receipt_url: string | null }
type Data = {
  invoice: { number: number; title: string | null; issued_at: string; due_date: string | null; note: string | null; total: number; tax_rate: number; discount: number; status: string }
  items: Item[]
  lines: Line[]
  client: string
  studio: string
  payMethods: { type: string; handle: string; note: string }[]
  card: boolean
}

const money = (n: number) => Number(n || 0).toLocaleString('en-US', { style: 'currency', currency: 'USD' })
const day = (d: string) => new Date((d.length > 10 ? d.slice(0, 10) : d) + 'T00:00:00').toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' })

export default function InvoicePage() {
  const params = useParams<{ token: string }>()
  const token = params?.token
  const [d, setD] = useState<Data | null>(null)
  const [missing, setMissing] = useState(false)
  const [err, setErr] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    if (!token) return
    fetch('/api/invoice/public', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ token }) })
      .then(async (r) => { if (!r.ok) { setMissing(true); return }; setD(await r.json()) })
      .catch(() => setMissing(true))
  }, [token])

  async function pay(ids: string[]) {
    setBusy(true); setErr(null)
    try {
      const r = await fetch('/api/invoice/pay', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ token, lineIds: ids }) })
      const j = await r.json().catch(() => ({}))
      if (j.url) { window.location.href = j.url; return }
      setErr(j.error || 'Could not start the payment.')
    } catch { setErr('Could not start the payment.') }
    setBusy(false)
  }

  if (missing) return <div className="flex min-h-screen items-center justify-center bg-[#FAF7F2] px-6 text-center text-[#2A1F24]"><p>This invoice link is not valid.</p></div>
  if (!d) return <div className="flex min-h-screen items-center justify-center bg-[#FAF7F2] text-sm text-[#2A1F24]/60">Loading...</div>

  const inv = d.invoice
  const sub = d.items.reduce((s, x) => s + Number(x.amount || 0), 0)
  const taxAmt = Math.round(Math.max(0, sub - inv.discount) * inv.tax_rate) / 100
  const unpaid = d.lines.filter((l) => l.status !== 'paid')
  const paidAll = inv.status === 'paid'
  const voided = inv.status === 'void'

  return (
    <div className="min-h-screen bg-[#FAF7F2] px-4 py-10 text-[#2A1F24]">
      <style>{'@media print { .no-print { display: none !important } body { background: #fff } }'}</style>
      <div className="mx-auto max-w-2xl rounded-3xl bg-white p-8 shadow-sm md:p-12">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <p className="font-fraunces text-3xl font-semibold">{d.studio}</p>
            <p className="mt-1 text-sm text-[#2A1F24]/60">Invoice #{inv.number}{inv.title ? ' - ' + inv.title : ''}</p>
          </div>
          {(paidAll || voided) && (
            <span className={'rounded-full border px-4 py-1 text-sm font-semibold uppercase tracking-widest ' + (paidAll ? 'border-emerald-600 text-emerald-700' : 'border-[#2A1F24]/40 text-[#2A1F24]/60')}>{paidAll ? 'Paid' : 'Void'}</span>
          )}
        </div>

        <div className="mt-8 grid gap-6 text-sm sm:grid-cols-3">
          <div><p className="text-xs uppercase tracking-widest text-[#2A1F24]/50">Billed to</p><p className="mt-1 font-medium">{d.client}</p></div>
          <div><p className="text-xs uppercase tracking-widest text-[#2A1F24]/50">Issued</p><p className="mt-1">{day(inv.issued_at)}</p></div>
          <div><p className="text-xs uppercase tracking-widest text-[#2A1F24]/50">Due</p><p className="mt-1">{inv.due_date ? day(inv.due_date) : 'On receipt'}</p></div>
        </div>

        <table className="mt-8 w-full text-sm">
          <thead>
            <tr className="border-b border-[#2A1F24]/15 text-left text-xs uppercase tracking-widest text-[#2A1F24]/50">
              <th className="py-2 font-medium">Item</th><th className="py-2 text-right font-medium">Qty</th><th className="py-2 text-right font-medium">Price</th><th className="py-2 text-right font-medium">Amount</th>
            </tr>
          </thead>
          <tbody>
            {d.items.map((x, k) => (
              <tr key={k} className="border-b border-[#2A1F24]/10">
                <td className="py-3">{x.description}</td>
                <td className="py-3 text-right">{x.qty ?? 1}</td>
                <td className="py-3 text-right">{x.unit_price != null ? money(x.unit_price) : ''}</td>
                <td className="py-3 text-right">{money(x.amount)}</td>
              </tr>
            ))}
          </tbody>
        </table>

        <div className="ml-auto mt-4 w-full max-w-xs space-y-1 text-sm">
          <div className="flex justify-between"><span className="text-[#2A1F24]/60">Subtotal</span><span>{money(sub)}</span></div>
          {inv.discount > 0 && <div className="flex justify-between"><span className="text-[#2A1F24]/60">Discount</span><span>-{money(inv.discount)}</span></div>}
          {taxAmt > 0 && <div className="flex justify-between"><span className="text-[#2A1F24]/60">Tax ({inv.tax_rate}%)</span><span>{money(taxAmt)}</span></div>}
          <div className="flex justify-between border-t border-[#2A1F24]/15 pt-2 font-fraunces text-xl font-semibold"><span>Total</span><span>{money(inv.total)}</span></div>
        </div>

        {inv.note && <p className="mt-8 whitespace-pre-line rounded-2xl bg-[#FAF7F2] p-4 text-sm">{inv.note}</p>}

        {d.lines.length > 0 && !voided && (
          <div className="mt-10">
            <p className="font-fraunces text-xl font-semibold">Payments</p>
            <div className="mt-3 divide-y divide-[#2A1F24]/10 rounded-2xl border border-[#2A1F24]/10">
              {d.lines.map((l) => (
                <div key={l.id} className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 text-sm">
                  <div>
                    <p className="font-medium">{l.label.replace('Invoice #' + inv.number + ' - ', '').replace('Invoice #' + inv.number, 'Payment')}</p>
                    <p className="text-xs text-[#2A1F24]/60">{l.status === 'paid' ? 'Paid' + (l.paid_at ? ' ' + day(l.paid_at) : '') : l.due_date ? 'Due ' + day(l.due_date) : ''}</p>
                  </div>
                  <div className="flex items-center gap-3">
                    <span className="font-medium">{money(l.amount)}</span>
                    {l.status === 'paid' ? (
                      l.receipt_url ? <a href={l.receipt_url} target="_blank" rel="noreferrer" className="no-print text-xs text-[#2A1F24]/60 underline">Receipt</a> : <span className="text-xs font-medium text-emerald-700">Paid</span>
                    ) : d.card ? (
                      <button type="button" disabled={busy} onClick={() => pay([l.id])} className="no-print rounded-full bg-[#2A1F24] px-4 py-1.5 text-xs font-medium text-white transition hover:opacity-90">Pay now</button>
                    ) : null}
                  </div>
                </div>
              ))}
            </div>
            {d.card && unpaid.length > 1 && (
              <button type="button" disabled={busy} onClick={() => pay(unpaid.map((l) => l.id))} className="no-print mt-3 rounded-full border border-[#2A1F24]/30 px-5 py-2 text-sm font-medium transition hover:bg-[#FAF7F2]">Pay everything remaining ({money(unpaid.reduce((s, l) => s + Number(l.amount), 0))})</button>
            )}
            {err && <p className="mt-3 text-sm text-red-700">{err}</p>}
          </div>
        )}

        {!paidAll && !voided && d.payMethods.length > 0 && (
          <div className="mt-8 text-sm">
            <p className="font-fraunces text-xl font-semibold">Other ways to pay</p>
            <ul className="mt-2 space-y-1">
              {d.payMethods.map((m, k) => <li key={k}><span className="font-medium">{m.type}:</span> {m.handle}{m.note ? ' (' + m.note + ')' : ''}</li>)}
            </ul>
          </div>
        )}

        <div className="no-print mt-10 flex items-center justify-between border-t border-[#2A1F24]/10 pt-4 text-xs text-[#2A1F24]/50">
          <span>Delivered with Camrhia</span>
          <button type="button" onClick={() => window.print()} className="underline hover:text-[#2A1F24]">Print or save as PDF</button>
        </div>
      </div>
    </div>
  )
}
