'use client'

import { useEffect, useMemo, useRef, useState } from 'react'
import { useRouter } from 'next/navigation'
import { supabaseAdmin as supabase } from '@/lib/supabaseAdmin'
import { LIFETIME_CAP_MONTHS, PRICE, monthlyAmountFromProfile, round2, stripeFee } from '@/lib/economics'

type Aff = { name: string; ok: boolean; note: string }
type Gates = { aff: Aff[]; target: string }
type Bill = { id: string; name: string; amount: string }
type MonthData = Record<string, string>
type Months = Record<string, MonthData>
type Live = { trials: number; cancelled: number; comm: number | null }

const DEFAULT_GATES: Gates = { aff: [{ name: '', ok: false, note: '' }, { name: '', ok: false, note: '' }, { name: '', ok: false, note: '' }], target: '25' }

const num = (v: string | undefined) => { const n = parseFloat((v ?? '').replace(/[$,%\s]/g, '')); return Number.isFinite(n) ? n : null }
const money = (n: number | null) => (n === null ? '—' : (n < 0 ? '-$' : '$') + Math.abs(n).toLocaleString(undefined, { maximumFractionDigits: 2 }))
const pct = (n: number | null) => (n === null ? '—' : n.toFixed(1) + '%')
const monthKeyUtc = (d: Date) => d.getUTCFullYear() + '-' + String(d.getUTCMonth() + 1).padStart(2, '0')
const monthLabel = (k: string) => new Date(k + '-01T12:00:00Z').toLocaleString('en-US', { month: 'short', timeZone: 'UTC' })

export default function ScoreboardPage() {
  const router = useRouter()
  const [ready, setReady] = useState(false)
  const [err, setErr] = useState<string | null>(null)
  const [warnings, setWarnings] = useState<string[]>([])
  const [gates, setGates] = useState<Gates>(DEFAULT_GATES)
  const [bills, setBills] = useState<Bill[]>([])
  const [months, setMonths] = useState<Months>({})
  const [live, setLive] = useState<Record<string, Live>>({})
  const [liveNow, setLiveNow] = useState({ active: 0, mrr: 0, commOwed: 0 })

  // Keep refs in sync so onBlur handlers never persist stale React state closures.
  const gatesRef = useRef<Gates>(DEFAULT_GATES)
  const billsRef = useRef<Bill[]>([])
  const monthsRef = useRef<Months>({})

  const keys = useMemo(() => {
    const out: string[] = []
    const now = new Date()
    for (let i = 3; i >= 0; i--) {
      const x = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - i, 1))
      out.push(monthKeyUtc(x))
    }
    return out
  }, [])
  const cur = keys[keys.length - 1]

  useEffect(() => {
    (async () => {
      if (!supabase) { setErr('Supabase is not configured.'); setReady(true); return }
      const { data: { session } } = await supabase.auth.getSession()
      if (!session) { router.replace('/admin/login'); return }
      const w: string[] = []
      try {
        const kv = await supabase.from('admin_kv').select('key, value')
        if (kv.error) setErr('Run the Supabase SQL for the scoreboard first (' + kv.error.message + ')')
        for (const r of (kv.data ?? []) as { key: string; value: unknown }[]) {
          if (r.key === 'gates') {
            const nextG = { ...DEFAULT_GATES, ...(r.value as Gates) }
            gatesRef.current = nextG
            setGates(nextG)
          }
          if (r.key === 'bills') {
            const nextB = r.value as Bill[]
            billsRef.current = nextB
            setBills(nextB)
          }
          if (r.key === 'months') {
            const nextM = r.value as Months
            monthsRef.current = nextM
            setMonths(nextM)
          }
        }

        const lv: Record<string, Live> = {}
        for (const k of keys) {
          const [yy, mm] = k.split('-').map(Number)
          const start = new Date(Date.UTC(yy, mm - 1, 1))
          const end = new Date(Date.UTC(yy, mm, 1))
          const startDateStr = `${yy}-${String(mm).padStart(2, '0')}-01`
          const endDateStr = `${end.getUTCFullYear()}-${String(end.getUTCMonth() + 1).padStart(2, '0')}-01`
          const [t, c, led] = await Promise.all([
            supabase.from('profiles').select('*', { count: 'exact', head: true }).eq('account_type', 'photographer').gte('created_at', start.toISOString()).lt('created_at', end.toISOString()),
            supabase.from('churn_log').select('*', { count: 'exact', head: true }).gte('canceled_at', start.toISOString()).lt('canceled_at', end.toISOString()),
            supabase.from('commission_ledger').select('amount').gte('period', startDateStr).lt('period', endDateStr),
          ])
          if (t.error) w.push(`Trials (${k}): ${t.error.message}`)
          if (c.error) w.push(`Churn (${k}): ${c.error.message}`)
          if (led.error) w.push(`Commissions (${k}): ${led.error.message}`)
          const commSum = led.error
            ? null
            : round2(((led.data ?? []) as { amount: number | string }[]).reduce((s, r) => s + Number(r.amount || 0), 0))
          lv[k] = { trials: t.count ?? 0, cancelled: c.count ?? 0, comm: commSum }
        }
        setLive(lv)

        let activeRows: { billing_interval: string | null; plan_amount_cents?: number | null }[] = []
        const activeRes = await supabase.from('profiles').select('billing_interval, plan_amount_cents').eq('subscription_status', 'active')
        if (activeRes.error) {
          if (/column|schema cache/i.test(activeRes.error.message)) {
            const fb = await supabase.from('profiles').select('billing_interval').eq('subscription_status', 'active')
            if (fb.error) w.push(`Active subs: ${fb.error.message}`)
            else activeRows = (fb.data ?? []) as { billing_interval: string | null }[]
          } else {
            w.push(`Active subs: ${activeRes.error.message}`)
          }
        } else {
          activeRows = (activeRes.data ?? []) as { billing_interval: string | null; plan_amount_cents?: number | null }[]
        }

        const unpaidRes = await supabase.from('commission_ledger').select('amount').eq('paid_out', false)
        if (unpaidRes.error) w.push(`Commissions owed: ${unpaidRes.error.message}`)
        const commOwed = round2(((unpaidRes.data ?? []) as { amount: number | string }[]).reduce((s, r) => s + Number(r.amount || 0), 0))
        const mrr = round2(activeRows.reduce((s, r) => s + monthlyAmountFromProfile(r), 0))

        setLiveNow({ active: activeRows.length, mrr, commOwed })
        setWarnings(w)
      } catch (e) { setErr(e instanceof Error ? e.message : 'Failed to load') }
      setReady(true)
    })()
  }, [router, keys])

  async function save(key: string, value: unknown) {
    if (!supabase) return
    const { error } = await supabase.from('admin_kv').upsert({ key, value, updated_at: new Date().toISOString() })
    setErr(error ? error.message : null)
  }

  function autoVal(k: string, f: string): number | null {
    if (f === 'trials') return live[k]?.trials ?? null
    if (f === 'cancelled') return live[k]?.cancelled ?? null
    if (f === 'comm') return live[k]?.comm ?? null
    if (k === cur && f === 'totalSubs') return liveNow.active
    if (k === cur && f === 'mrr') return Math.round(liveNow.mrr)
    return null
  }
  function val(k: string, f: string): number | null {
    const t = num(months[k]?.[f])
    return t !== null ? t : autoVal(k, f)
  }

  const billsTotal = bills.reduce((s, b) => s + (num(b.amount) ?? 0), 0)

  function calc(k: string) {
    const ad = val(k, 'ad'), trials = val(k, 'trials'), newS = val(k, 'newSubs'), canc = val(k, 'cancelled')
    const tot = val(k, 'totalSubs'), mrr = val(k, 'mrr'), comm = val(k, 'comm') ?? 0
    const cac = ad !== null && newS && newS > 0 ? ad / newS : null
    const cpt = ad !== null && trials && trials > 0 ? ad / trials : null
    const conv = newS !== null && trials && trials > 0 ? (newS / trials) * 100 : null

    // Churn = canceled / paying at the start of the period
    const startPaying = tot !== null && canc !== null ? tot + canc - (newS ?? 0) : null
    const churnRate = startPaying !== null && startPaying > 0 && canc !== null ? canc / startPaying : null
    const churn = churnRate !== null ? churnRate * 100 : null

    const estStripeFees = tot !== null && tot > 0 ? tot * stripeFee(mrr !== null && tot > 0 ? mrr / tot : PRICE) : 0
    const grossProfit = mrr !== null ? mrr - comm - estStripeFees : null
    const grossProfitPerSub = grossProfit !== null && tot !== null && tot > 0 ? grossProfit / tot : null
    const gm = mrr !== null && mrr > 0 && grossProfit !== null ? (grossProfit / mrr) * 100 : null

    // LTV = gross profit per subscriber / churn, capped at 24 months
    const lifetimeMonths =
      churnRate !== null
        ? churnRate > 0 ? Math.min(LIFETIME_CAP_MONTHS, 1 / churnRate) : LIFETIME_CAP_MONTHS
        : null
    const ltv = grossProfitPerSub !== null && lifetimeMonths !== null ? grossProfitPerSub * lifetimeMonths : null
    const ltvcac = ltv !== null && cac !== null && cac > 0 ? ltv / cac : null

    const totalCost = (ad ?? 0) + billsTotal + comm + estStripeFees
    const perPhoto = tot && tot > 0 ? totalCost / tot : null
    const profit = mrr !== null ? mrr - totalCost : null
    return { cac, cpt, conv, churn, fixed: billsTotal, totalCost, perPhoto, gm, ltv, ltvcac, profit }
  }

  const adSpendTotal = keys.reduce((s, k) => s + (val(k, 'ad') ?? 0), 0)
  const affDone = gates.aff.filter((a) => a.ok).length
  const target = num(gates.target) ?? 0
  const g1 = affDone >= 3
  const g2 = target > 0 && liveNow.active >= target

  function setGate(next: Gates, persist = true) {
    gatesRef.current = next
    setGates(next)
    if (persist) void save('gates', next)
  }
  function setBillList(next: Bill[], persist = true) {
    billsRef.current = next
    setBills(next)
    if (persist) void save('bills', next)
  }
  function setCell(k: string, f: string, v: string) {
    const next: Months = { ...monthsRef.current, [k]: { ...(monthsRef.current[k] ?? {}), [f]: v } }
    monthsRef.current = next
    setMonths(next)
  }

  if (!ready) return <div className="min-h-[100svh] flex items-center justify-center"><p className="text-ink-soft text-sm animate-pulse">Loading…</p></div>

  const card = 'rounded-2xl bg-card border border-line p-6'
  const inp = 'w-full rounded-lg border border-line bg-white/70 px-2.5 py-1.5 text-sm text-ink outline-none focus:border-twilight'
  const head = 'font-mono text-xs tracking-widest uppercase text-ink-soft/60'

  const Gate = ({ n, title, done, locked, children }: { n: number; title: string; done: boolean; locked?: boolean; children?: React.ReactNode }) => (
    <div className={card + (locked ? ' opacity-60' : '')}>
      <div className="flex items-center gap-3 mb-4">
        <span className={'flex h-8 w-8 items-center justify-center rounded-full text-sm font-semibold ' + (done ? 'bg-twilight text-white' : 'border border-line text-ink-soft')}>{done ? '✓' : n}</span>
        <p className="font-fraunces text-lg font-semibold text-ink">{title}</p>
      </div>
      {children}
    </div>
  )

  const rows: { label: string; f?: string; get?: (c: ReturnType<typeof calc>) => string }[] = [
    { label: 'Marketing spend', f: 'ad' },
    { label: 'Free trials', f: 'trials' },
    { label: 'New subscribers', f: 'newSubs' },
    { label: 'Cancelled subscribers', f: 'cancelled' },
    { label: 'Total subscribers', f: 'totalSubs' },
    { label: 'MRR', f: 'mrr' },
    { label: 'Affiliate commissions', f: 'comm' },
    { label: 'CAC', get: (c) => money(c.cac) },
    { label: 'Cost per trial', get: (c) => money(c.cpt) },
    { label: 'Trial conversion %', get: (c) => pct(c.conv) },
    { label: 'Monthly churn %', get: (c) => pct(c.churn) },
    { label: 'Fixed operating costs', get: (c) => money(c.fixed) },
    { label: 'Total cost to serve', get: (c) => money(c.totalCost) },
    { label: 'Cost per photographer', get: (c) => money(c.perPhoto) },
    { label: 'Gross margin %', get: (c) => pct(c.gm) },
    { label: 'LTV (24-mo cap)', get: (c) => money(c.ltv) },
    { label: 'LTV : CAC', get: (c) => (c.ltvcac === null ? '—' : c.ltvcac.toFixed(1) + ' : 1') },
    { label: 'Pre-tax profit', get: (c) => money(c.profit) },
  ]

  return (
    <div className="min-h-[100svh] flex flex-col">
      <main className="flex-1 mx-auto w-full max-w-6xl px-6 py-8">
        <h1 className="font-fraunces text-2xl font-semibold text-ink">Scoreboard</h1>
        <p className="text-sm text-ink-soft mt-0.5 mb-6">Three gates before you scale, your bills, and monthly numbers (UTC).</p>
        {err && <p className="mb-4 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">{err}</p>}
        {warnings.length > 0 && (
          <div className="mb-6 rounded-xl border border-amber-300 bg-amber-50 px-4 py-3 text-xs text-amber-900">
            <p className="font-medium">Some live queries returned errors:</p>
            <ul className="mt-1 list-disc pl-4 space-y-0.5">{warnings.map((x) => <li key={x}>{x}</li>)}</ul>
          </div>
        )}

        <p className={head + ' mb-4'}>The plan</p>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-10">
          <Gate n={1} title="Affiliates say it's better" done={g1}>
            <p className="text-xs text-ink-soft mb-3">{affDone} of 3 said yes, this beats the software they had and gives them everything.</p>
            <div className="space-y-3">
              {gates.aff.map((a, i) => (
                <div key={i} className="rounded-xl border border-line p-3">
                  <div className="flex items-center gap-2">
                    <input type="checkbox" checked={a.ok} onChange={(e) => setGate({ ...gatesRef.current, aff: gatesRef.current.aff.map((x, j) => (j === i ? { ...x, ok: e.target.checked } : x)) })} />
                    <input className={inp} placeholder={'Affiliate ' + (i + 1)} value={a.name} onChange={(e) => setGate({ ...gatesRef.current, aff: gatesRef.current.aff.map((x, j) => (j === i ? { ...x, name: e.target.value } : x)) }, false)} onBlur={() => void save('gates', gatesRef.current)} />
                  </div>
                  <input className={inp + ' mt-2'} placeholder="What they said / what's missing" value={a.note} onChange={(e) => setGate({ ...gatesRef.current, aff: gatesRef.current.aff.map((x, j) => (j === i ? { ...x, note: e.target.value } : x)) }, false)} onBlur={() => void save('gates', gatesRef.current)} />
                </div>
              ))}
            </div>
          </Gate>
          <Gate n={2} title="Real paying subscribers" done={g2}>
            <p className="text-xs text-ink-soft mb-3">Bootstrap ads until paying subscribers prove it.</p>
            <p className="font-fraunces text-3xl font-semibold text-ink">{liveNow.active}<span className="text-lg text-ink-soft"> / {target || '—'}</span></p>
            <div className="mt-3 h-2 rounded-full bg-line overflow-hidden"><div className="h-full bg-twilight" style={{ width: Math.min(100, target ? (liveNow.active / target) * 100 : 0) + '%' }} /></div>
            <label className="mt-4 block text-xs text-ink-soft">Paying subscribers target
              <input className={inp + ' mt-1'} value={gates.target} onChange={(e) => setGate({ ...gatesRef.current, target: e.target.value }, false)} onBlur={() => void save('gates', gatesRef.current)} />
            </label>
            <p className="mt-3 text-xs text-ink-soft">Ad spend logged so far: {money(adSpendTotal)} · Unpaid commissions: {money(liveNow.commOwed)}</p>
          </Gate>
          <Gate n={3} title="Scale" done={g1 && g2} locked={!(g1 && g2)}>
            <p className="text-sm text-ink-soft">{g1 && g2 ? 'Both gates are cleared. Time to go big.' : 'Unlocks when gates 1 and 2 are cleared.'}</p>
          </Gate>
        </div>

        <p className={head + ' mb-4'}>Monthly bills</p>
        <div className={card + ' mb-10'}>
          <div className="space-y-2">
            {bills.map((b) => (
              <div key={b.id} className="flex gap-2">
                <input className={inp} placeholder="Bill (Supabase, Netlify, domain…)" value={b.name} onChange={(e) => setBillList(billsRef.current.map((x) => (x.id === b.id ? { ...x, name: e.target.value } : x)), false)} onBlur={() => void save('bills', billsRef.current)} />
                <input className={inp + ' max-w-[130px]'} placeholder="$ / month" value={b.amount} onChange={(e) => setBillList(billsRef.current.map((x) => (x.id === b.id ? { ...x, amount: e.target.value } : x)), false)} onBlur={() => void save('bills', billsRef.current)} />
                <button className="whitespace-nowrap px-2 text-ink-soft hover:text-ink" onClick={() => setBillList(billsRef.current.filter((x) => x.id !== b.id))} aria-label="Remove bill">✕</button>
              </div>
            ))}
          </div>
          <div className="mt-4 flex items-center justify-between gap-3">
            <button className="whitespace-nowrap rounded-full border border-line px-4 py-1.5 text-sm text-ink hover:bg-white/70" onClick={() => setBillList([...billsRef.current, { id: Math.random().toString(36).slice(2), name: '', amount: '' }])}>+ Add a bill</button>
            <p className="text-sm text-ink">Fixed costs per month: <span className="font-semibold">{money(billsTotal)}</span></p>
          </div>
        </div>

        <p className={head + ' mb-4'}>Monthly performance (UTC)</p>
        <div className={card + ' overflow-x-auto'}>
          <table className="w-full text-sm">
            <thead>
              <tr className="text-left text-ink">
                <th className="py-2 pr-4 font-semibold">Metric</th>
                {keys.map((k) => <th key={k} className="py-2 px-2 font-semibold min-w-[110px]">{monthLabel(k)}{k === cur ? ' (now)' : ''}</th>)}
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.label} className="border-t border-line">
                  <td className="py-2 pr-4 text-ink">{r.label}</td>
                  {keys.map((k) => (
                    <td key={k} className="py-1.5 px-2">
                      {r.f ? (
                        <input
                          className={inp}
                          inputMode="decimal"
                          placeholder={autoVal(k, r.f) !== null ? String(autoVal(k, r.f)) : '—'}
                          value={months[k]?.[r.f] ?? ''}
                          onChange={(e) => setCell(k, r.f!, e.target.value)}
                          onBlur={() => void save('months', monthsRef.current)}
                        />
                      ) : (
                        <span className="text-ink-soft">{r.get!(calc(k))}</span>
                      )}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
          <p className="mt-4 text-xs text-ink-soft">Gray placeholders pull live UTC data (trials, cancellations, commissions from ledger, and current paying subs/MRR). Type over one to override. Churn uses canceled ÷ start-of-month paying; LTV is gross profit per subscriber ÷ churn, capped at 24 months.</p>
        </div>
      </main>
    </div>
  )
}
