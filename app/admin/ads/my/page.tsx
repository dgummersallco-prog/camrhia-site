'use client'

import { Fragment, useCallback, useEffect, useRef, useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { supabaseAdmin as supabase } from '@/lib/supabaseAdmin'
import { DateInput } from '@/app/components/DateInput'
import {
  CAC_CEILING,
  CAC_TARGET,
  LIFETIME_CAP_MONTHS,
  PRICE,
  cacBgClass,
  cacToneClass,
  cacZone,
  formatUsd,
  netDirect,
} from '@/lib/economics'

type Ad = {
  id: string
  name: string
  started_on: string | null
  cost_total: number
  visits: number
  downloads: number
  trials: number
  paying: number
  retained: number | null
  notes: string | null
}

function pct(n: number): string {
  return `${Number(n.toFixed(1))}%`
}

function ratio(a: number, b: number): number {
  return b > 0 ? a / b : 0
}

function daysSince(dateStr: string | null): number | null {
  if (!dateStr) return null
  const t = new Date(dateStr + 'T00:00:00Z').getTime()
  if (!Number.isFinite(t)) return null
  return Math.floor((Date.now() - t) / 86400000)
}

function verdictLabel(cac: number): string {
  const z = cacZone(cac)
  if (z === 'green') return 'Target met (≤ $100)'
  if (z === 'amber') return 'Within ceiling ($101–$150)'
  return 'Over ceiling (> $150)'
}

async function call(action: string, payload: Record<string, unknown> = {}) {
  const { data: { session } } = await supabase!.auth.getSession()
  const res = await fetch('/api/admin/ads', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${session?.access_token}` },
    body: JSON.stringify({ action, ...payload }),
  })
  const json = await res.json()
  if (!res.ok) throw new Error(json.error || 'Request failed')
  return json
}

function NumIn({ value, onChange, onBlur, prefix, w = 'w-28' }: { value: number | null; onChange: (v: number | null) => void; onBlur: () => void; prefix?: string; w?: string }) {
  return (
    <span className="relative inline-block">
      {prefix && <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-sm text-ink-soft">{prefix}</span>}
      <input
        type="number"
        inputMode="decimal"
        min={0}
        step="any"
        placeholder="0"
        value={value === null || value === 0 ? '' : value}
        onChange={(e) => onChange(e.target.value === '' ? null : Number(e.target.value))}
        onBlur={onBlur}
        className={`${w} rounded-xl border border-line bg-paper py-3 pr-5 font-fraunces text-lg font-semibold text-ink outline-none focus:border-twilight ${prefix ? 'pl-7' : 'pl-3'}`}
      />
    </span>
  )
}

function Row({ n, title, input, result, control }: { n: number; title: string; input: React.ReactNode; result?: React.ReactNode; control: string }) {
  return (
    <div className="flex gap-4 border-t border-line py-4 first:border-0">
      <span className="mt-1.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-twilight text-xs font-medium text-white">{n}</span>
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
          <p className="w-48 text-sm font-medium text-ink">{title}</p>
          {input}
          {result ? <p className="text-sm text-ink-soft">{result}</p> : null}
        </div>
        <p className="mt-1 text-xs italic text-ink-soft/80">You control: {control}</p>
      </div>
    </div>
  )
}

function adMetrics(ad: Ad, net: number) {
  const cac = ad.paying > 0 ? ad.cost_total / ad.paying : 0
  const ageDays = daysSince(ad.started_on)
  const isPendingCohort = ad.paying > 0 && ad.retained === null && (ageDays === null || ageDays < 30)
  const churnKnown = ad.paying > 0 && ad.retained !== null
  const churn = churnKnown ? Math.min(1, Math.max(0, 1 - (ad.retained as number) / ad.paying)) : 1
  const months = churn > 0 ? Math.min(LIFETIME_CAP_MONTHS, 1 / churn) : LIFETIME_CAP_MONTHS
  const ltv = isPendingCohort ? null : net * months
  const paybackMonths = cac > 0 && net > 0 ? cac / net : null
  const ltvCac = ltv !== null && cac > 0 ? ltv / cac : null
  return {
    cac,
    ageDays,
    isPendingCohort,
    churnKnown,
    churn,
    months,
    ltv,
    paybackMonths,
    ltvCac,
    cpv: ratio(ad.cost_total, ad.visits),
    conv: ratio(ad.paying, ad.visits) * 100,
    zone: ad.paying > 0 && ad.cost_total > 0 ? cacZone(cac) : null,
  }
}

function AdCard({ ad, net, onChange, onSave, onDelete, footer }: { ad: Ad; net: number; onChange: (patch: Partial<Ad>) => void; onSave: () => void; onDelete?: () => void; footer?: React.ReactNode }) {
  const cost = ad.cost_total
  const cpv = ratio(cost, ad.visits)
  const cpt = ratio(cost, ad.trials)
  const m = adMetrics(ad, net)

  return (
    <section className="mt-8 rounded-2xl border border-line bg-card p-8">
      <div className="flex flex-wrap items-center gap-3">
        <input
          value={ad.name}
          onChange={(e) => onChange({ name: e.target.value })}
          onBlur={onSave}
          className="min-w-0 flex-1 rounded-xl border border-transparent bg-transparent px-2 py-1 font-fraunces text-xl font-semibold text-ink outline-none hover:border-line focus:border-twilight"
          aria-label="Ad name"
        />
        <DateInput
          value={ad.started_on ?? ''}
          onChange={(e) => onChange({ started_on: e.target.value || null })}
          onBlur={onSave}
          className="rounded-xl border border-line bg-paper px-3 py-1.5 text-sm text-ink-soft outline-none focus:border-twilight"
          aria-label="Start date"
        />
        {onDelete && <button type="button" onClick={onDelete} className="whitespace-nowrap text-xs text-ink-soft underline hover:text-red-700">Delete</button>}
      </div>

      <div className="mt-2">
        <Row
          n={1}
          title="Ad cost (with fees)"
          input={<NumIn value={ad.cost_total} onChange={(v) => onChange({ cost_total: v ?? 0 })} onBlur={onSave} prefix="$" />}
          control="creative, audience, and budget."
        />
        <Row
          n={2}
          title="Visits to the site / /go"
          input={<NumIn value={ad.visits} onChange={(v) => onChange({ visits: v ?? 0 })} onBlur={onSave} />}
          result={ad.visits > 0 && cost > 0 ? `${formatUsd(cpv, 2)} per visit` : undefined}
          control="how well the ad grabs the right photographers."
        />
        <Row
          n={3}
          title="Free trials started"
          input={<NumIn value={ad.trials} onChange={(v) => onChange({ trials: v ?? 0 })} onBlur={onSave} />}
          result={ad.trials > 0 && ad.visits > 0 ? `${pct(ratio(ad.trials, ad.visits) * 100)} of visits started a trial · ${formatUsd(cpt, 2)} per trial` : undefined}
          control="landing page message and /try signup flow."
        />
        <Row
          n={4}
          title="Paying subscribers"
          input={<NumIn value={ad.paying} onChange={(v) => onChange({ paying: v ?? 0 })} onBlur={onSave} />}
          result={ad.paying > 0 && ad.trials > 0 ? `${pct(ratio(ad.paying, ad.trials) * 100)} of trials paid · ${formatUsd(m.cac)} CAC` : ad.trials > 0 ? 'Trials convert after 14 days.' : undefined}
          control="the product, price, and trial reminders."
        />
        <Row
          n={5}
          title="Still paying after 1 month"
          input={<NumIn value={ad.retained} onChange={(v) => onChange({ retained: v })} onBlur={onSave} />}
          result={
            m.churnKnown
              ? `${pct(ratio(ad.retained as number, ad.paying) * 100)} stayed`
              : m.isPendingCohort
                ? 'Pending cohort (under 30 days old — retention not scored yet).'
                : 'Fill in once day 30 passes.'
          }
          control="onboarding, support, and product value."
        />
      </div>

      <div className="mt-2 rounded-xl bg-paper p-4">
        <p className="font-mono text-xs uppercase tracking-widest text-ink-soft/60">Verdict</p>
        {ad.paying > 0 && cost > 0 ? (
          <p className="mt-2 text-sm leading-relaxed text-ink">
            CAC is <span className={`font-semibold ${cacToneClass(m.cac)}`}>{formatUsd(Math.round(m.cac))}</span> — {verdictLabel(m.cac)}.
            {' '}Payback: <span className="font-medium">{m.paybackMonths !== null ? `${m.paybackMonths.toFixed(1)} months` : '—'}</span>.{' '}
            {m.isPendingCohort ? (
              <span className="text-ink-soft">LTV:CAC is Pending cohort (under 30 days old).</span>
            ) : (
              <>
                LTV:CAC is <span className="font-fraunces text-lg font-semibold text-ink">{m.ltvCac !== null ? `${m.ltvCac.toFixed(1)}x` : '—'}</span>{' '}
                <span className="text-ink-soft">({m.ltv !== null ? formatUsd(Math.round(m.ltv)) : '—'} LTV, {m.churnKnown ? `${pct(m.churn * 100)} churn` : 'worst-case 1-month stay'}).</span>
              </>
            )}
          </p>
        ) : (
          <p className="mt-2 text-sm leading-relaxed text-ink-soft">
            No paying subscribers yet.{cost > 0 ? ` At target CAC ($${CAC_TARGET}), ${Math.max(1, Math.ceil(cost / CAC_TARGET))} paying subscriber${Math.ceil(cost / CAC_TARGET) === 1 ? '' : 's'} hits your target.` : ''}
          </p>
        )}
      </div>
      {footer}
    </section>
  )
}

function newDraft(): Ad {
  return { id: '', name: 'New ad', started_on: new Date().toISOString().slice(0, 10), cost_total: 0, visits: 0, downloads: 0, trials: 0, paying: 0, retained: null, notes: null }
}

export default function AdminMyAdsPage() {
  const router = useRouter()
  const [ready, setReady] = useState(false)
  const [ads, setAds] = useState<Ad[]>([])
  const adsRef = useRef<Ad[]>([])
  const [error, setError] = useState<string | null>(null)
  const net = netDirect(PRICE)
  const [open, setOpen] = useState<string | null>(null)
  const [verdictId, setVerdictId] = useState<string | null>(null)
  const [draft, setDraft] = useState<Ad>(newDraft())

  const load = useCallback(async () => {
    try {
      const { ads: rows } = await call('list')
      const list = rows as Ad[]
      adsRef.current = list
      setAds(list)
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not load ads')
    }
  }, [])

  useEffect(() => {
    async function check() {
      if (!supabase) { setReady(true); return }
      const { data: { session } } = await supabase.auth.getSession()
      if (!session) { router.replace('/admin/login'); return }
      setReady(true)
      load()
    }
    check()
  }, [router, load])

  const patch = (id: string, p: Partial<Ad>) => {
    const next = adsRef.current.map((a) => (a.id === id ? { ...a, ...p } : a))
    adsRef.current = next
    setAds(next)
  }

  async function save(id: string) {
    const ad = adsRef.current.find((a) => a.id === id)
    if (!ad) return
    try {
      await call('save', { ad })
      setError(null)
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not save')
    }
  }

  function startNew() {
    setDraft(newDraft())
    setOpen('new')
  }

  async function submitDraft() {
    try {
      const { ad } = await call('save', { ad: draft })
      const next = [ad as Ad, ...adsRef.current]
      adsRef.current = next
      setAds(next)
      setOpen(null)
      setError(null)
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not submit the ad')
    }
  }

  async function remove(id: string) {
    if (!window.confirm('Delete this ad and its numbers?')) return
    try {
      await call('delete', { id })
      const next = adsRef.current.filter((a) => a.id !== id)
      adsRef.current = next
      setAds(next)
      setOpen(null)
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not delete')
    }
  }

  if (!ready) return null

  return (
    <main className="mx-auto max-w-5xl px-4 py-10">
      <div className="mb-6 flex gap-2">
        <Link href="/admin/ads" className="whitespace-nowrap rounded-full border px-4 py-1.5 text-sm transition border-line text-ink-soft hover:border-twilight">Summary</Link>
        <Link href="/admin/ads/my" className="whitespace-nowrap rounded-full border px-4 py-1.5 text-sm transition border-twilight bg-twilight/10 text-twilight">My ads</Link>
      </div>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-fraunces text-3xl font-semibold text-ink">My ads</h1>
          <p className="mt-1 text-sm text-ink-soft">Green ≤ ${CAC_TARGET} CAC · Amber ${CAC_TARGET + 1}–${CAC_CEILING} · Red &gt; ${CAC_CEILING}. Direct net {formatUsd(net, 2)}/mo.</p>
        </div>
        <button type="button" onClick={startNew} className="whitespace-nowrap rounded-full bg-twilight px-5 py-2.5 text-sm font-medium text-white transition hover:opacity-90">+ Add an ad</button>
      </div>

      {error && <p className="mt-4 text-sm text-red-700">{error}</p>}

      {open === 'new' && (
        <AdCard
          ad={draft}
          net={net}
          onChange={(p) => setDraft((d) => ({ ...d, ...p }))}
          onSave={() => {}}
          footer={
            <div className="mt-4 flex items-center gap-3">
              <button type="button" onClick={submitDraft} className="whitespace-nowrap rounded-full bg-twilight px-5 py-2.5 text-sm font-medium text-white transition hover:opacity-90">Submit ad</button>
              <button type="button" onClick={() => setOpen(null)} className="whitespace-nowrap text-sm text-ink-soft underline">Cancel</button>
            </div>
          }
        />
      )}

      {open && open !== 'new' && ads.find((a) => a.id === open) && (
        <AdCard
          ad={ads.find((a) => a.id === open) as Ad}
          net={net}
          onChange={(p) => patch(open, p)}
          onSave={() => save(open)}
          onDelete={() => remove(open)}
          footer={
            <div className="mt-4">
              <button type="button" onClick={() => setOpen(null)} className="whitespace-nowrap rounded-full border border-line px-5 py-2 text-sm text-ink transition hover:border-twilight">Close</button>
            </div>
          }
        />
      )}

      <section className="mt-8 rounded-2xl border border-line bg-card p-8">
        <p className="font-mono text-xs uppercase tracking-widest text-ink-soft/60">Your ads</p>
        <p className="mt-2 text-sm text-ink-soft">{ads.length === 0 ? 'Add your first ad to track web funnel CAC, payback, and LTV:CAC.' : 'Click a row to open and edit that ad.'}</p>
        <div className="mt-4 overflow-x-auto">
          <table className="w-full min-w-[48rem] text-sm">
            <thead>
              <tr className="border-b border-line text-left text-ink-soft">
                <th className="py-3 pr-4 font-medium">Ad</th>
                <th className="py-3 pr-4 text-right font-medium">Cost</th>
                <th className="py-3 pr-4 text-right font-medium">Visits</th>
                <th className="py-3 pr-4 text-right font-medium">Trials</th>
                <th className="py-3 pr-4 text-right font-medium">Paying</th>
                <th className="py-3 pr-4 text-right font-medium">CAC</th>
                <th className="py-3 pr-4 text-right font-medium">Payback</th>
                <th className="py-3 pr-4 text-right font-medium">LTV:CAC</th>
                <th className="py-3 text-center font-medium">Result</th>
              </tr>
            </thead>
            <tbody>
              {ads.length === 0
                ? (
                  <tr><td colSpan={9} className="py-6 text-center text-ink-soft">No ads logged yet.</td></tr>
                )
                : ads.map((ad) => {
                    const m = adMetrics(ad, net)
                    const hasResult = ad.paying > 0 && ad.cost_total > 0
                    return (
                      <Fragment key={ad.id}>
                      <tr onClick={() => setOpen(ad.id)} className="cursor-pointer border-b border-line last:border-0 hover:bg-paper">
                        <td className="py-4 pr-4">
                          <span className="font-fraunces text-lg font-semibold text-ink">{ad.name}</span>
                          {ad.started_on ? <span className="ml-2 text-xs text-ink-soft">{ad.started_on}</span> : null}
                        </td>
                        <td className="py-4 pr-4 text-right text-ink">{formatUsd(ad.cost_total)}</td>
                        <td className="py-4 pr-4 text-right text-ink">{ad.visits.toLocaleString('en-US')}</td>
                        <td className="py-4 pr-4 text-right text-ink">{ad.trials.toLocaleString('en-US')}</td>
                        <td className="py-4 pr-4 text-right text-ink">{ad.paying.toLocaleString('en-US')}</td>
                        <td className={`py-4 pr-4 text-right font-medium ${hasResult ? cacToneClass(m.cac) : 'text-ink-soft'}`}>{hasResult ? formatUsd(Math.round(m.cac)) : '—'}</td>
                        <td className="py-4 pr-4 text-right text-ink">{m.paybackMonths !== null ? `${m.paybackMonths.toFixed(1)} mo` : '—'}</td>
                        <td className="py-4 pr-4 text-right text-ink">{m.isPendingCohort ? <span className="text-xs text-ink-soft">Pending cohort</span> : m.ltvCac !== null ? `${m.ltvCac.toFixed(1)}x` : '—'}</td>
                        <td className="py-4 text-center">
                          {hasResult ? (
                            <button
                              type="button"
                              onClick={(e) => { e.stopPropagation(); setVerdictId(verdictId === ad.id ? null : ad.id) }}
                              title={verdictLabel(m.cac)}
                              className={`whitespace-nowrap inline-flex items-center justify-center rounded-full px-3 py-1 text-xs font-semibold transition hover:opacity-85 ${cacBgClass(m.cac)}`}
                            >
                              {m.zone === 'green' ? 'Good' : m.zone === 'amber' ? 'Watch' : 'High'}
                            </button>
                          ) : (
                            <span className="text-xs text-ink-soft/70">Pending</span>
                          )}
                        </td>
                      </tr>
                      {verdictId === ad.id && hasResult && (
                        <tr className="border-b border-line bg-paper">
                          <td colSpan={9} className="px-5 py-5">
                            <p className={`font-fraunces text-xl font-semibold ${cacToneClass(m.cac)}`}>
                              {verdictLabel(m.cac)}
                            </p>
                            <div className="mt-4 grid grid-cols-2 gap-4 text-sm sm:grid-cols-4">
                              <div><p className="text-ink-soft">CAC</p><p className="font-fraunces text-xl font-semibold text-ink">{formatUsd(Math.round(m.cac))}</p></div>
                              <div><p className="text-ink-soft">Payback</p><p className="font-fraunces text-xl font-semibold text-ink">{m.paybackMonths !== null ? `${m.paybackMonths.toFixed(1)} mo` : '—'}</p></div>
                              <div><p className="text-ink-soft">Visit → paid</p><p className="font-fraunces text-xl font-semibold text-ink">{ad.visits > 0 ? pct(m.conv) : '—'}</p></div>
                              <div><p className="text-ink-soft">LTV:CAC</p><p className="font-fraunces text-xl font-semibold text-ink">{m.isPendingCohort ? 'Pending cohort' : m.ltvCac !== null ? `${m.ltvCac.toFixed(1)}x` : '—'}</p></div>
                            </div>
                          </td>
                        </tr>
                      )}
                      </Fragment>
                    )
                  })}
            </tbody>
          </table>
        </div>
      </section>
    </main>
  )
}
