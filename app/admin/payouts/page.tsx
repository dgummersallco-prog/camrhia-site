'use client'

import { Fragment, useCallback, useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'
import { supabaseAdmin as supabase } from '@/lib/supabaseAdmin'
import { PAYOUT_HOLD_DAYS, round2 } from '@/lib/economics'

type Led = {
  id: string
  affiliate_id: string
  amount: number | string
  period: string | null
  kind: string | null
  paid_out?: boolean | null
  paid_out_at?: string | null
  created_at?: string | null
  stripe_invoice_id?: string | null
}

type Aff = {
  id: string
  name: string | null
  email: string | null
  payout_method: string | null
  payout_email: string | null
}

type LineItem = {
  id: string
  amount: number
  period: string | null
  kind: 'direct' | 'override'
  dateIso: string | null
  matured: boolean
  paidOutAt: string | null
}

type Group = {
  id: string
  name: string
  email: string | null
  method: string | null
  handle: string | null
  w9: 'verified' | 'uploaded' | 'none'
  total: number
  maturedTotal: number
  holdTotal: number
  count: number
  first: string | null
  last: string | null
  ids: string[]
  maturedIds: string[]
  items: LineItem[]
}

const usd = (n: number) => new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' }).format(n)

function isMatured(r: Led): boolean {
  const refDate = r.created_at || (r.period ? `${r.period}T00:00:00Z` : null)
  if (!refDate) return false
  const ms = Date.now() - new Date(refDate).getTime()
  return ms >= PAYOUT_HOLD_DAYS * 86400000
}

function downloadCsv(filename: string, rows: string[][]) {
  const esc = (s: string) => '"' + s.replace(/"/g, '""') + '"'
  const csv = rows.map((r) => r.map(esc).join(',')).join('\n')
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = filename
  a.click()
  URL.revokeObjectURL(url)
}

function groupRows(ledRows: Led[], affMap: Map<string, Aff>, docMap: Map<string, boolean>): Group[] {
  const by = new Map<string, Group>()
  for (const r of ledRows) {
    const a = affMap.get(r.affiliate_id)
    let g = by.get(r.affiliate_id)
    if (!g) {
      g = {
        id: r.affiliate_id,
        name: a?.name || a?.email || 'Unknown',
        email: a?.email ?? null,
        method: a?.payout_method ?? null,
        handle: a?.payout_email ?? null,
        w9: docMap.has(r.affiliate_id) ? (docMap.get(r.affiliate_id) ? 'verified' : 'uploaded') : 'none',
        total: 0,
        maturedTotal: 0,
        holdTotal: 0,
        count: 0,
        first: null,
        last: null,
        ids: [],
        maturedIds: [],
        items: [],
      }
      by.set(r.affiliate_id, g)
    }
    const amt = Number(r.amount || 0)
    const mat = isMatured(r)
    g.total += amt
    if (mat) {
      g.maturedTotal += amt
      g.maturedIds.push(r.id)
    } else {
      g.holdTotal += amt
    }
    g.count += 1
    g.ids.push(r.id)
    if (r.period && (!g.first || r.period < g.first)) g.first = r.period
    if (r.period && (!g.last || r.period > g.last)) g.last = r.period
    g.items.push({
      id: r.id,
      amount: round2(amt),
      period: r.period,
      kind: r.kind === 'override' ? 'override' : 'direct',
      dateIso: r.created_at ?? r.period ?? null,
      matured: mat,
      paidOutAt: r.paid_out_at ?? null,
    })
  }
  const list = Array.from(by.values()).map((g) => ({
    ...g,
    total: round2(g.total),
    maturedTotal: round2(g.maturedTotal),
    holdTotal: round2(g.holdTotal),
    items: g.items.sort((a, b) => (b.dateIso ?? '').localeCompare(a.dateIso ?? '')),
  }))
  list.sort((x, y) => y.total - x.total)
  return list
}

export default function AdminPayoutsPage() {
  const router = useRouter()
  const [tab, setTab] = useState<'unpaid' | 'paid'>('unpaid')
  const [unpaidGroups, setUnpaidGroups] = useState<Group[]>([])
  const [paidGroups, setPaidGroups] = useState<Group[]>([])
  const [expanded, setExpanded] = useState<Set<string>>(new Set())
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState<string | null>(null)

  const load = useCallback(async () => {
    if (!supabase) { router.replace('/admin/login'); return }
    const { data: { session } } = await supabase.auth.getSession()
    if (!session) { router.replace('/admin/login'); return }
    setLoading(true)
    setError(null)

    const [aff, dc] = await Promise.all([
      supabase.from('affiliates').select('id, name, email, payout_method, payout_email'),
      supabase.from('affiliate_tax_docs').select('affiliate_id, verified_at'),
    ])

    let ledRows: Led[] = []
    const ledRes = await supabase
      .from('commission_ledger')
      .select('id, affiliate_id, amount, period, kind, paid_out, paid_out_at, created_at, stripe_invoice_id')

    if (ledRes.error) {
      if (/column|schema cache/i.test(ledRes.error.message)) {
        const fb = await supabase.from('commission_ledger').select('id, affiliate_id, amount, period, kind, paid_out, paid_out_at')
        if (fb.error) { setError(fb.error.message); setLoading(false); return }
        ledRows = (fb.data ?? []) as Led[]
      } else {
        setError(ledRes.error.message)
        setLoading(false)
        return
      }
    } else {
      ledRows = (ledRes.data ?? []) as Led[]
    }

    const affMap = new Map<string, Aff>()
    for (const a of (aff.data ?? []) as Aff[]) affMap.set(a.id, a)
    const docMap = new Map<string, boolean>()
    for (const d of (dc.data ?? []) as { affiliate_id: string; verified_at: string | null }[]) docMap.set(d.affiliate_id, !!d.verified_at)

    setUnpaidGroups(groupRows(ledRows.filter((r) => !r.paid_out), affMap, docMap))
    setPaidGroups(groupRows(ledRows.filter((r) => !!r.paid_out), affMap, docMap))
    setLoading(false)
  }, [router])

  useEffect(() => { load() }, [load])

  function toggleExpand(id: string) {
    setExpanded((prev) => {
      const next = new Set(prev)
      if (next.has(id)) next.delete(id)
      else next.add(id)
      return next
    })
  }

  async function markPaid(g: Group, onlyMatured: boolean) {
    if (!supabase) return
    const ids = onlyMatured ? g.maturedIds : g.ids
    const amt = onlyMatured ? g.maturedTotal : g.total
    if (ids.length === 0) return
    const warn = g.w9 !== 'verified' ? '\n\nWarning: their W-9 is not verified yet.' : ''
    const holdWarn = !onlyMatured && g.holdTotal > 0 ? `\n\nNote: ${usd(g.holdTotal)} is still inside the 30-day hold window.` : ''
    if (!window.confirm(`Mark ${usd(amt)} as paid to ${g.name}?\n\nOnly do this after you have sent the money.${holdWarn}${warn}`)) return
    setBusy(g.id)
    setError(null)
    const { data, error: e } = await supabase
      .from('commission_ledger')
      .update({ paid_out: true, paid_out_at: new Date().toISOString() })
      .in('id', ids)
      .select('id')
    setBusy(null)
    if (e) { setError(e.message); return }
    if ((data ?? []).length !== ids.length) { setError('Some rows were not updated. Check the update permission.') }
    await load()
  }

  function exportCsv() {
    const groups = tab === 'unpaid' ? unpaidGroups : paidGroups
    const header = ['Affiliate', 'Email', 'Method', 'Payout handle', 'W-9', 'Type', 'Period', 'Date', 'Status', 'Paid at', 'Amount']
    const body: string[][] = []
    for (const g of groups) {
      for (const it of g.items) {
        body.push([
          g.name,
          g.email ?? '',
          g.method ?? '',
          g.handle ?? '',
          g.w9,
          it.kind,
          it.period ?? '',
          it.dateIso ? it.dateIso.slice(0, 10) : '',
          tab === 'paid' ? 'paid' : it.matured ? 'matured' : 'on_hold',
          it.paidOutAt ? it.paidOutAt.slice(0, 10) : '',
          it.amount.toFixed(2),
        ])
      }
    }
    downloadCsv(`camrhia-payouts-${tab}-${new Date().toISOString().slice(0, 10)}.csv`, [header, ...body])
  }

  const totalOwed = round2(unpaidGroups.reduce((s, g) => s + g.total, 0))
  const totalMatured = round2(unpaidGroups.reduce((s, g) => s + g.maturedTotal, 0))
  const totalHold = round2(unpaidGroups.reduce((s, g) => s + g.holdTotal, 0))
  const totalPaid = round2(paidGroups.reduce((s, g) => s + g.total, 0))
  const activeGroups = tab === 'unpaid' ? unpaidGroups : paidGroups

  return (
    <div className="min-h-[100svh] bg-paper">
      <main className="mx-auto max-w-5xl px-6 py-10">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="font-fraunces text-3xl text-ink">Payouts</h1>
            <p className="mt-1 text-sm text-ink-soft">30-day hold before commissions mature. Pay from your bank, then mark paid.</p>
          </div>
          <button
            type="button"
            onClick={exportCsv}
            disabled={activeGroups.length === 0}
            className="whitespace-nowrap rounded-full border border-line bg-card px-4 py-2 text-sm text-ink hover:border-twilight disabled:opacity-50"
          >
            Export CSV
          </button>
        </div>

        {error ? <p className="mt-4 text-sm text-red-700">{error}</p> : null}

        <div className="mt-6 grid gap-4 sm:grid-cols-3">
          <div className="rounded-2xl border border-line bg-card p-5">
            <p className="font-mono text-xs uppercase tracking-widest text-ink-soft/60">Matured (30+ days)</p>
            <p className="mt-2 font-fraunces text-3xl font-semibold text-twilight">{usd(totalMatured)}</p>
            <p className="mt-1 text-xs text-ink-soft">Ready to pay out</p>
          </div>
          <div className="rounded-2xl border border-line bg-card p-5">
            <p className="font-mono text-xs uppercase tracking-widest text-ink-soft/60">On hold (&lt;30 days)</p>
            <p className="mt-2 font-fraunces text-3xl font-semibold text-ink">{usd(totalHold)}</p>
            <p className="mt-1 text-xs text-ink-soft">Total unpaid: {usd(totalOwed)}</p>
          </div>
          <div className="rounded-2xl border border-line bg-card p-5">
            <p className="font-mono text-xs uppercase tracking-widest text-ink-soft/60">Paid history</p>
            <p className="mt-2 font-fraunces text-3xl font-semibold text-ink">{usd(totalPaid)}</p>
            <p className="mt-1 text-xs text-ink-soft">All-time marked paid</p>
          </div>
        </div>

        <div className="mt-6 flex gap-2">
          <button
            type="button"
            onClick={() => setTab('unpaid')}
            className={`whitespace-nowrap rounded-full border px-4 py-1.5 text-sm transition ${tab === 'unpaid' ? 'border-twilight bg-twilight text-white' : 'border-line bg-card text-ink-soft hover:border-twilight'}`}
          >
            Unpaid ({unpaidGroups.length})
          </button>
          <button
            type="button"
            onClick={() => setTab('paid')}
            className={`whitespace-nowrap rounded-full border px-4 py-1.5 text-sm transition ${tab === 'paid' ? 'border-twilight bg-twilight text-white' : 'border-line bg-card text-ink-soft hover:border-twilight'}`}
          >
            Paid history ({paidGroups.length})
          </button>
        </div>

        {loading ? <p className="mt-6 text-sm text-ink-soft animate-pulse">Loading…</p> : null}

        {!loading && activeGroups.length === 0 ? (
          <p className="mt-6 text-sm text-ink-soft">{tab === 'unpaid' ? 'Nothing owed right now.' : 'No paid payouts yet.'}</p>
        ) : null}

        <div className="mt-6 space-y-3">
          {activeGroups.map((g) => {
            const isOpen = expanded.has(g.id)
            return (
              <Fragment key={g.id}>
                <div className="rounded-2xl border border-line bg-card p-5">
                  <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <p className="font-medium text-ink">{g.name}</p>
                        {g.total >= 600 && (
                          <span className="whitespace-nowrap rounded-full bg-amber-100 px-2 py-0.5 text-[11px] font-medium text-amber-800">
                            1099 threshold ($600+)
                          </span>
                        )}
                      </div>
                      {g.email ? <p className="text-sm text-ink-soft">{g.email}</p> : null}
                      <p className="mt-1 text-sm text-ink">
                        {g.method ? `Pay via ${g.method}${g.handle ? ' · ' + g.handle : ''}` : 'No payout method set'}
                      </p>
                      <p className="mt-1 text-xs text-ink-soft">
                        W-9: {g.w9 === 'verified' ? 'verified' : g.w9 === 'uploaded' ? 'uploaded, not verified' : 'not received'} · {g.count} commission{g.count === 1 ? '' : 's'}
                        {tab === 'unpaid' ? ` · Matured: ${usd(g.maturedTotal)} · On hold: ${usd(g.holdTotal)}` : ''}
                      </p>
                    </div>
                    <div className="flex flex-wrap items-center gap-3">
                      <p className="font-fraunces text-3xl text-ink">{usd(g.total)}</p>
                      <button
                        type="button"
                        onClick={() => toggleExpand(g.id)}
                        className="whitespace-nowrap rounded-full border border-line px-3.5 py-2 text-xs font-medium text-ink hover:border-twilight"
                      >
                        {isOpen ? 'Hide items' : 'Breakdown'}
                      </button>
                      {tab === 'unpaid' && g.maturedIds.length > 0 && g.holdTotal > 0 && (
                        <button
                          onClick={() => markPaid(g, true)}
                          disabled={busy === g.id}
                          className="whitespace-nowrap rounded-full bg-twilight px-4 py-2 text-xs font-semibold text-white disabled:opacity-60"
                        >
                          {busy === g.id ? 'Saving…' : `Pay matured (${usd(g.maturedTotal)})`}
                        </button>
                      )}
                      {tab === 'unpaid' && (
                        <button
                          onClick={() => markPaid(g, false)}
                          disabled={busy === g.id}
                          className={`whitespace-nowrap rounded-full px-4 py-2 text-xs font-semibold disabled:opacity-60 ${g.maturedIds.length > 0 && g.holdTotal > 0 ? 'border border-line text-ink hover:border-twilight' : 'bg-twilight text-white'}`}
                        >
                          {busy === g.id ? 'Saving…' : g.holdTotal > 0 ? 'Mark all paid' : 'Mark paid'}
                        </button>
                      )}
                    </div>
                  </div>

                  {isOpen && (
                    <div className="mt-4 overflow-x-auto border-t border-line pt-4">
                      <table className="w-full min-w-[28rem] text-xs">
                        <thead>
                          <tr className="text-left uppercase tracking-widest text-ink-soft/60">
                            <th className="py-1.5 pr-3 font-normal">Type</th>
                            <th className="py-1.5 pr-3 font-normal">Invoice / Period</th>
                            <th className="py-1.5 pr-3 font-normal">Status</th>
                            <th className="py-1.5 text-right font-normal">Amount</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-line">
                          {g.items.map((it) => (
                            <tr key={it.id}>
                              <td className="py-2 pr-3 capitalize text-ink">{it.kind === 'override' ? 'Master override' : 'Direct'}</td>
                              <td className="py-2 pr-3 font-mono text-ink-soft">{it.dateIso ? it.dateIso.slice(0, 10) : it.period ?? '—'}</td>
                              <td className="py-2 pr-3 text-ink-soft">
                                {tab === 'paid'
                                  ? `Paid ${it.paidOutAt ? it.paidOutAt.slice(0, 10) : ''}`
                                  : it.matured ? 'Matured (30+ days)' : 'On hold (<30 days)'}
                              </td>
                              <td className="py-2 text-right font-medium text-ink">{usd(it.amount)}</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </div>
              </Fragment>
            )
          })}
        </div>
      </main>
    </div>
  )
}
