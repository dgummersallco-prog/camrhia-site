'use client'

import { useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'
import Link from 'next/link'
import { supabaseAdmin as supabase } from '@/lib/supabaseAdmin'
import { ANNUAL_PRICE, PRICE, formatUsd, monthlyAmountFromProfile, round2 } from '@/lib/economics'
import SiteMetrics from './SiteMetrics'

type Metrics = {
  mrr: number
  monthlySubscribers: number
  annualSubscribers: number
  usedRealAmounts: boolean
  compedAccounts: number
  trialUsers: number
  finishedTrials: number
  finishedTrialsPaid: number
  newSignupsThisMonth: number
  producingAffiliates: number
  activeReferrals: number
  commissionsOwed: number
  warnings: string[]
}

function StatCard({
  label,
  value,
  sub,
  accent = 'text-ink',
}: {
  label: string
  value: string
  sub?: string
  accent?: string
}) {
  return (
    <div className="rounded-2xl bg-card border border-line p-6">
      <p className="font-mono text-xs tracking-widest uppercase text-ink-soft/60 mb-3">{label}</p>
      <p className={`font-fraunces text-3xl font-semibold leading-none mb-1.5 ${accent}`}>{value}</p>
      {sub && <p className="text-xs text-ink-soft">{sub}</p>}
    </div>
  )
}

function SectionHeading({ children }: { children: React.ReactNode }) {
  return (
    <h2 className="font-mono text-xs tracking-widest uppercase text-ink-soft/50 mb-4 mt-10 first:mt-0">
      {children}
    </h2>
  )
}

export default function AdminMetricsPage() {
  const router = useRouter()
  const [metrics, setMetrics] = useState<Metrics | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [view, setView] = useState<'growth' | 'site'>('growth')

  useEffect(() => {
    async function load() {
      if (!supabase) {
        setError('Supabase is not configured.')
        setLoading(false)
        return
      }

      const { data: { session } } = await supabase.auth.getSession()
      if (!session) {
        router.replace('/admin/login')
        return
      }

      try {
        const warnings: string[] = []
        const nowDate = new Date()
        const nowIso = nowDate.toISOString()
        const monthStartUtc = new Date(Date.UTC(nowDate.getUTCFullYear(), nowDate.getUTCMonth(), 1)).toISOString()
        const thirtyDaysAgoUtc = new Date(nowDate.getTime() - 30 * 86400000).toISOString()

        // Active subscribers with real plan amounts when column exists
        let usedRealAmounts = false
        let activeRows: { billing_interval: string | null; plan_amount_cents?: number | null }[] = []
        const activeRes = await supabase
          .from('profiles')
          .select('billing_interval, plan_amount_cents')
          .eq('subscription_status', 'active')

        if (activeRes.error) {
          if (/column|schema cache/i.test(activeRes.error.message)) {
            const fallback = await supabase
              .from('profiles')
              .select('billing_interval')
              .eq('subscription_status', 'active')
            if (fallback.error) warnings.push(`Active subscribers: ${fallback.error.message}`)
            else activeRows = (fallback.data ?? []) as { billing_interval: string | null }[]
          } else {
            warnings.push(`Active subscribers: ${activeRes.error.message}`)
          }
        } else {
          usedRealAmounts = true
          activeRows = (activeRes.data ?? []) as { billing_interval: string | null; plan_amount_cents?: number | null }[]
        }

        const monthlySubscribers = activeRows.filter((r) => r.billing_interval !== 'annual').length
        const annualSubscribers = activeRows.filter((r) => r.billing_interval === 'annual').length
        const mrr = round2(activeRows.reduce((sum, r) => sum + monthlyAmountFromProfile(r), 0))

        const [
          compedResult,
          trialResult,
          finishedTrialsResult,
          churnResult,
          newSignupsResult,
          recentRefsResult,
          activeReferralsResult,
          unpaidLedgerResult,
        ] = await Promise.all([
          // Comped accounts — counted separately, $0 MRR
          supabase
            .from('profiles')
            .select('*', { count: 'exact', head: true })
            .eq('subscription_status', 'comped'),

          // Active trial users (NULL-safe exclusion of active & comped)
          supabase
            .from('profiles')
            .select('*', { count: 'exact', head: true })
            .eq('account_type', 'photographer')
            .or('subscription_status.is.null,subscription_status.not.in.(active,comped)')
            .gt('trial_ends_at', nowIso),

          // Finished trials only (trial_ends_at < now), excluding comped
          supabase
            .from('profiles')
            .select('id, subscription_status, stripe_subscription_id')
            .eq('account_type', 'photographer')
            .or('subscription_status.is.null,subscription_status.neq.comped')
            .not('trial_ends_at', 'is', null)
            .lt('trial_ends_at', nowIso),

          // Churn log to detect users who paid previously then canceled
          supabase
            .from('churn_log')
            .select('user_id'),

          // New photographer signups this UTC month
          supabase
            .from('profiles')
            .select('*', { count: 'exact', head: true })
            .eq('account_type', 'photographer')
            .gte('created_at', monthStartUtc),

          // Producing affiliates (sent at least one trial referral in the last 30 days UTC)
          supabase
            .from('referrals')
            .select('affiliate_id')
            .gte('created_at', thirtyDaysAgoUtc),

          // Active referrals
          supabase
            .from('referrals')
            .select('*', { count: 'exact', head: true })
            .eq('status', 'active'),

          // Commissions owed = SUM of unpaid ledger rows
          supabase
            .from('commission_ledger')
            .select('amount')
            .eq('paid_out', false),
        ])

        if (compedResult.error) warnings.push(`Comped accounts: ${compedResult.error.message}`)
        if (trialResult.error) warnings.push(`Active trials: ${trialResult.error.message}`)
        if (finishedTrialsResult.error) warnings.push(`Finished trials: ${finishedTrialsResult.error.message}`)
        if (churnResult.error) warnings.push(`Churn log: ${churnResult.error.message}`)
        if (newSignupsResult.error) warnings.push(`New signups: ${newSignupsResult.error.message}`)
        if (recentRefsResult.error) warnings.push(`Producing affiliates: ${recentRefsResult.error.message}`)
        if (activeReferralsResult.error) warnings.push(`Active referrals: ${activeReferralsResult.error.message}`)
        if (unpaidLedgerResult.error) warnings.push(`Commissions owed: ${unpaidLedgerResult.error.message}`)

        const churnedIds = new Set(
          ((churnResult.data ?? []) as { user_id: string | null }[])
            .map((c) => c.user_id)
            .filter((id): id is string => Boolean(id))
        )
        const finRows = (finishedTrialsResult.data ?? []) as {
          id: string
          subscription_status: string | null
          stripe_subscription_id: string | null
        }[]
        const finishedTrials = finRows.length
        const finishedTrialsPaid = finRows.filter(
          (r) => r.subscription_status === 'active' || Boolean(r.stripe_subscription_id) || churnedIds.has(r.id)
        ).length

        const producingAffiliates = new Set(
          ((recentRefsResult.data ?? []) as { affiliate_id: string | null }[])
            .map((r) => r.affiliate_id)
            .filter((id): id is string => Boolean(id))
        ).size

        const commissionsOwed = round2(
          ((unpaidLedgerResult.data ?? []) as { amount: number | string }[])
            .reduce((sum, r) => sum + Number(r.amount || 0), 0)
        )

        setMetrics({
          mrr,
          monthlySubscribers,
          annualSubscribers,
          usedRealAmounts,
          compedAccounts: compedResult.count ?? 0,
          trialUsers: trialResult.count ?? 0,
          finishedTrials,
          finishedTrialsPaid,
          newSignupsThisMonth: newSignupsResult.count ?? 0,
          producingAffiliates,
          activeReferrals: activeReferralsResult.count ?? 0,
          commissionsOwed,
          warnings,
        })
      } catch (err: unknown) {
        setError(err instanceof Error ? err.message : 'Failed to load metrics.')
      } finally {
        setLoading(false)
      }
    }

    load()
  }, [router])

  useEffect(() => {
    if (!supabase) return
    const { data: { subscription } } = supabase.auth.onAuthStateChange((event) => {
      if (event === 'SIGNED_OUT') router.replace('/admin/login')
    })
    return () => subscription.unsubscribe()
  }, [router])

  if (loading) {
    return (
      <div className="min-h-[100svh] bg-paper flex items-center justify-center">
        <p className="text-ink-soft text-sm animate-pulse">Loading…</p>
      </div>
    )
  }

  if (error || !metrics) {
    return (
      <div className="min-h-[100svh] bg-paper flex flex-col items-center justify-center gap-4 px-6">
        <p className="font-fraunces text-xl text-ink">Could not load metrics</p>
        <p className="text-sm text-ink-soft">{error}</p>
        <Link href="/admin/login" className="text-sm text-twilight hover:underline">Back to login</Link>
      </div>
    )
  }

  const activeSubscribers = metrics.monthlySubscribers + metrics.annualSubscribers
  const conversionRate =
    metrics.finishedTrials > 0
      ? ((metrics.finishedTrialsPaid / metrics.finishedTrials) * 100).toFixed(1)
      : null

  return (
    <div className="min-h-[100svh] bg-paper flex flex-col">
      <main className="flex-1 mx-auto w-full max-w-6xl px-6 py-8">
        <div className="mb-8">
          <h1 className="font-fraunces text-2xl font-semibold text-ink">Metrics</h1>
          <p className="text-sm text-ink-soft mt-0.5">Live numbers from the database. Date windows are UTC.</p>
        </div>

        {metrics.warnings.length > 0 && (
          <div className="mb-6 rounded-2xl border border-amber-300 bg-amber-50 px-5 py-4 text-sm text-amber-900">
            <p className="font-medium">Some metrics failed to load:</p>
            <ul className="mt-1 list-disc pl-5 text-xs space-y-0.5">
              {metrics.warnings.map((w) => <li key={w}>{w}</li>)}
            </ul>
          </div>
        )}

        <div className="mb-6 flex gap-2">
          {([['growth', 'Growth metrics'], ['site', 'Site metrics']] as const).map(([k, t]) => (
            <button
              key={k}
              type="button"
              onClick={() => setView(k)}
              className={'whitespace-nowrap rounded-full border px-5 py-2 text-sm transition ' + (view === k ? 'border-twilight bg-twilight text-white' : 'border-line bg-white/60 text-ink hover:border-twilight')}
            >
              {t}
            </button>
          ))}
        </div>

        {view === 'site' ? <SiteMetrics /> : (<>
        <SectionHeading>Revenue</SectionHeading>
        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-4 mb-2">
          <StatCard
            label="MRR"
            value={formatUsd(Math.round(metrics.mrr))}
            sub={
              metrics.usedRealAmounts
                ? `From actual plan amounts (${activeSubscribers} paying)`
                : `Fallback: $${PRICE}/mo or $${ANNUAL_PRICE}/12 (${activeSubscribers} paying)`
            }
            accent="text-twilight"
          />
          <StatCard
            label="Active subscribers"
            value={activeSubscribers.toString()}
            sub={`${metrics.monthlySubscribers} monthly · ${metrics.annualSubscribers} annual`}
          />
          <StatCard
            label="Comped accounts"
            value={metrics.compedAccounts.toString()}
            sub="free access granted — $0 MRR"
            accent={metrics.compedAccounts > 0 ? 'text-brass' : 'text-ink'}
          />
          <StatCard
            label="Active trials"
            value={metrics.trialUsers.toString()}
            sub="trial running, not paid or comped"
          />
        </div>

        <SectionHeading>Growth (UTC)</SectionHeading>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 mb-2">
          <StatCard
            label="Matured trial → paid"
            value={conversionRate !== null ? `${conversionRate}%` : '—'}
            sub={
              conversionRate !== null
                ? `${metrics.finishedTrialsPaid} ever paid of ${metrics.finishedTrials} finished trials (comped excluded)`
                : 'No finished trials yet'
            }
          />
          <StatCard
            label="New signups this month"
            value={metrics.newSignupsThisMonth.toString()}
            sub="photographers created since the 1st (UTC)"
          />
        </div>

        <SectionHeading>Affiliates</SectionHeading>
        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-4">
          <StatCard
            label="Producing affiliates"
            value={metrics.producingAffiliates.toString()}
            sub="sent a trial in the last 30 days (UTC)"
          />
          <StatCard
            label="Active referrals"
            value={metrics.activeReferrals.toString()}
            sub="referrals with status = 'active'"
          />
          <StatCard
            label="Commissions owed"
            value={formatUsd(metrics.commissionsOwed, 2)}
            sub="sum of unpaid commission ledger rows"
            accent="text-brass"
          />
        </div>
        </>)}
      </main>
    </div>
  )
}
