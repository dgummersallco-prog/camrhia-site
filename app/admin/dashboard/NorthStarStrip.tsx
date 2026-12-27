'use client'

import { useEffect, useState } from 'react'
import { supabaseAdmin as supabase } from '@/lib/supabaseAdmin'
import { PRICE, formatUsd, monthlyAmountFromProfile, round2 } from '@/lib/economics'

type NorthStar = {
  mrr: number
  netNewMrr: number
  paying: number
  trials7d: number
  trialsMtd: number
  maturedConv: number | null
  finishedTrials: number
  finishedPaid: number
  churnPct: number | null
  commOwed: number
  cac: number | null
  warnings: string[]
}

function Tile({ label, value, sub, accent }: { label: string; value: string; sub?: string; accent?: string }) {
  return (
    <div className="rounded-2xl border border-line bg-card p-4">
      <p className="font-mono text-[11px] uppercase tracking-widest text-ink-soft/60">{label}</p>
      <p className={`mt-1.5 font-fraunces text-2xl font-semibold leading-none ${accent ?? 'text-ink'}`}>{value}</p>
      {sub && <p className="mt-1 text-[11px] text-ink-soft">{sub}</p>}
    </div>
  )
}

export default function NorthStarStrip() {
  const [data, setData] = useState<NorthStar | null>(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    let live = true
    async function load() {
      if (!supabase) { setLoading(false); return }
      const warnings: string[] = []
      const now = new Date()
      const nowIso = now.toISOString()
      const monthStart = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1))
      const monthStartIso = monthStart.toISOString()
      const weekAgoIso = new Date(now.getTime() - 7 * 86400000).toISOString()
      const monthKey = `${now.getUTCFullYear()}-${String(now.getUTCMonth() + 1).padStart(2, '0')}`

      // Active subscribers with graceful fallback if plan_amount_cents isn't migrated yet
      let activeRows: { billing_interval: string | null; plan_amount_cents?: number | null; created_at?: string | null }[] = []
      const actRes = await supabase
        .from('profiles')
        .select('billing_interval, plan_amount_cents, created_at')
        .eq('subscription_status', 'active')
      if (actRes.error) {
        if (/column|schema cache/i.test(actRes.error.message)) {
          const fb = await supabase.from('profiles').select('billing_interval, created_at').eq('subscription_status', 'active')
          if (fb.error) warnings.push(`Active subs: ${fb.error.message}`)
          else activeRows = (fb.data ?? []) as { billing_interval: string | null; created_at?: string | null }[]
        } else {
          warnings.push(`Active subs: ${actRes.error.message}`)
        }
      } else {
        activeRows = (actRes.data ?? []) as { billing_interval: string | null; plan_amount_cents?: number | null; created_at?: string | null }[]
      }

      const [t7Res, tMtdRes, finRes, churnAllRes, churnMtdRes, ledRes, kvRes, adsRes] = await Promise.all([
        supabase.from('profiles').select('*', { count: 'exact', head: true }).eq('account_type', 'photographer').gte('created_at', weekAgoIso),
        supabase.from('profiles').select('*', { count: 'exact', head: true }).eq('account_type', 'photographer').gte('created_at', monthStartIso),
        supabase.from('profiles').select('id, subscription_status, stripe_subscription_id').eq('account_type', 'photographer').or('subscription_status.is.null,subscription_status.neq.comped').not('trial_ends_at', 'is', null).lt('trial_ends_at', nowIso),
        supabase.from('churn_log').select('user_id'),
        supabase.from('churn_log').select('*', { count: 'exact', head: true }).gte('canceled_at', monthStartIso),
        supabase.from('commission_ledger').select('amount').eq('paid_out', false),
        supabase.from('admin_kv').select('key, value').eq('key', 'months').maybeSingle(),
        supabase.from('ad_campaigns').select('cost_total, started_on').gte('started_on', `${monthKey}-01`),
      ])

      if (t7Res.error) warnings.push(`Trials 7d: ${t7Res.error.message}`)
      if (tMtdRes.error) warnings.push(`Trials MTD: ${tMtdRes.error.message}`)
      if (finRes.error) warnings.push(`Finished trials: ${finRes.error.message}`)
      if (churnMtdRes.error) warnings.push(`Churn MTD: ${churnMtdRes.error.message}`)
      if (ledRes.error) warnings.push(`Commissions: ${ledRes.error.message}`)

      const mrr = round2(activeRows.reduce((s, r) => s + monthlyAmountFromProfile(r), 0))
      const paying = activeRows.length
      const newActiveRows = activeRows.filter((r) => r.created_at && r.created_at >= monthStartIso)
      const newMrrMtd = round2(newActiveRows.reduce((s, r) => s + monthlyAmountFromProfile(r), 0))
      const churnedMtd = churnMtdRes.count ?? 0
      const avgArpu = paying > 0 ? mrr / paying : PRICE
      const churnedMrrEst = round2(churnedMtd * avgArpu)
      const netNewMrr = round2(newMrrMtd - churnedMrrEst)

      const startPaying = paying + churnedMtd - newActiveRows.length
      const churnPct = startPaying > 0 ? (churnedMtd / startPaying) * 100 : null

      const churnIds = new Set(((churnAllRes.data ?? []) as { user_id: string | null }[]).map((c) => c.user_id).filter(Boolean) as string[])
      const finRows = (finRes.data ?? []) as { id: string; subscription_status: string | null; stripe_subscription_id: string | null }[]
      const finishedTrials = finRows.length
      const finishedPaid = finRows.filter((r) => r.subscription_status === 'active' || Boolean(r.stripe_subscription_id) || churnIds.has(r.id)).length
      const maturedConv = finishedTrials > 0 ? (finishedPaid / finishedTrials) * 100 : null

      const commOwed = round2(((ledRes.data ?? []) as { amount: number | string }[]).reduce((s, r) => s + Number(r.amount || 0), 0))

      // CAC only if real ad spend data exists for this UTC month
      let adSpend = 0
      if (!kvRes.error && kvRes.data?.value) {
        const months = kvRes.data.value as Record<string, Record<string, string>>
        const rawAd = parseFloat((months?.[monthKey]?.ad ?? '').replace(/[$,\s]/g, ''))
        if (Number.isFinite(rawAd) && rawAd > 0) adSpend += rawAd
      }
      if (!adsRes.error && Array.isArray(adsRes.data)) {
        adSpend += (adsRes.data as { cost_total: number | string }[]).reduce((s, a) => s + Number(a.cost_total || 0), 0)
      }
      const cac = adSpend > 0 && newActiveRows.length > 0 ? round2(adSpend / newActiveRows.length) : null

      if (!live) return
      setData({
        mrr,
        netNewMrr,
        paying,
        trials7d: t7Res.count ?? 0,
        trialsMtd: tMtdRes.count ?? 0,
        maturedConv,
        finishedTrials,
        finishedPaid,
        churnPct,
        commOwed,
        cac,
        warnings,
      })
      setLoading(false)
    }
    void load()
    return () => { live = false }
  }, [])

  if (loading) {
    return (
      <section className="mb-8">
        <p className="font-mono text-xs uppercase tracking-widest text-ink-soft/60 mb-3">Overview (UTC)</p>
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          {Array.from({ length: 7 }).map((_, i) => (
            <div key={i} className="h-20 rounded-2xl border border-line bg-card animate-pulse" />
          ))}
        </div>
      </section>
    )
  }
  if (!data) return null

  return (
    <section className="mb-10">
      <p className="font-mono text-xs uppercase tracking-widest text-ink-soft/60 mb-3">Overview (UTC)</p>
      {data.warnings.length > 0 && (
        <div className="mb-3 rounded-xl border border-amber-300 bg-amber-50 px-4 py-2.5 text-xs text-amber-900">
          Partial load errors: {data.warnings.join(' · ')}
        </div>
      )}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3">
        <Tile label="MRR" value={formatUsd(Math.round(data.mrr))} sub={`${data.paying} paying`} accent="text-twilight" />
        <Tile label="Net new MRR (MTD)" value={(data.netNewMrr > 0 ? '+' : '') + formatUsd(Math.round(data.netNewMrr))} sub="new subs minus churn (UTC)" />
        <Tile label="Paying customers" value={String(data.paying)} sub="active subscriptions" />
        <Tile label="Trial starts" value={`${data.trials7d} / ${data.trialsMtd}`} sub="last 7d / MTD (UTC)" />
        <Tile label="Matured trial → paid" value={data.maturedConv !== null ? `${data.maturedConv.toFixed(1)}%` : '—'} sub={data.finishedTrials > 0 ? `${data.finishedPaid} of ${data.finishedTrials} finished` : 'no finished trials'} />
        <Tile label="Monthly churn" value={data.churnPct !== null ? `${data.churnPct.toFixed(1)}%` : '—'} sub="MTD canceled ÷ start paying" />
        <Tile label="Commissions owed" value={formatUsd(data.commOwed, 2)} sub="unpaid ledger sum" accent="text-brass" />
        {data.cac !== null && (
          <Tile label="CAC (MTD)" value={formatUsd(Math.round(data.cac))} sub="ad spend ÷ new paying" />
        )}
      </div>
    </section>
  )
}
