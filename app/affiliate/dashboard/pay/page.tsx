'use client'

import AffiliateShell, { type ShellAffiliate } from '../../components/AffiliateShell'
import {
  AFFILIATE_RATE,
  MASTER_OVERRIDE_RATE,
  PRICE,
  affiliateCommission,
  masterOverride,
  round2,
  stripeFee,
} from '@/lib/economics'

const usd = (n: number) => new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' }).format(n)
const pct = (n: number) => `${Math.round(n * 100)}%`
const th = 'px-3 py-2 text-left text-xs uppercase tracking-widest text-ink-soft font-normal whitespace-nowrap'
const td = 'px-3 py-2.5 whitespace-nowrap'

function SplitBar({ items, total }: { items: { label: string; value: number; color: string; note: string }[]; total: number }) {
  return (
    <div className="space-y-3">
      <div className="flex h-4 w-full overflow-hidden rounded-full bg-paper-deep">
        {items.map((it) => (
          <div
            key={it.label}
            style={{ width: `${Math.max(0, (it.value / total) * 100)}%`, backgroundColor: it.color }}
            title={`${it.label}: ${usd(it.value)}`}
          />
        ))}
      </div>
      <div className="grid gap-3 sm:grid-cols-2">
        {items.map((it) => (
          <div key={it.label} className="flex items-center justify-between gap-3 rounded-xl border border-line bg-paper px-4 py-3">
            <div className="flex items-center gap-2.5 min-w-0">
              <span className="h-3 w-3 shrink-0 rounded-full" style={{ backgroundColor: it.color }} />
              <div className="min-w-0">
                <p className="text-sm font-medium text-ink truncate">{it.label}</p>
                <p className="text-xs text-ink-soft truncate">{it.note}</p>
              </div>
            </div>
            <p className="font-fraunces text-lg font-semibold text-ink whitespace-nowrap">{usd(it.value)}</p>
          </div>
        ))}
      </div>
    </div>
  )
}

function PayBody({ a }: { a: ShellAffiliate }) {
  const customRate = a.commission_rate != null ? Number(a.commission_rate) : null
  const rate = customRate !== null && customRate > 0 ? customRate : AFFILIATE_RATE
  const customOverride = a.override_rate != null ? Number(a.override_rate) : null
  const overrideRate = customOverride !== null && customOverride > 0 ? customOverride : MASTER_OVERRIDE_RATE

  const fee = stripeFee(PRICE)
  const directEarn = affiliateCommission(PRICE, rate)
  const overrideEarn = masterOverride(PRICE, overrideRate)
  const camKeepDirect = round2(PRICE - fee - directEarn)
  const camKeepTeam = round2(PRICE - fee - directEarn - overrideEarn)

  const directItems = [
    { label: 'You earn (direct)', value: directEarn, color: 'var(--color-twilight)', note: `${pct(rate)} of gross $${PRICE}/mo` },
    { label: 'Stripe fee', value: fee, color: '#9AA0A6', note: '2.9% + $0.30 card fee' },
    { label: 'Camrhia keeps', value: camKeepDirect, color: 'var(--color-brass)', note: 'Runs hosting, AI & support' },
  ]

  const teamItems = [
    { label: 'Recruit earns', value: directEarn, color: 'var(--color-sage)', note: `${pct(rate)} of gross $${PRICE}/mo` },
    { label: 'Master override', value: overrideEarn, color: 'var(--color-twilight)', note: `${pct(overrideRate)} of gross $${PRICE}/mo` },
    { label: 'Stripe fee', value: fee, color: '#9AA0A6', note: '2.9% + $0.30 card fee' },
    { label: 'Camrhia keeps', value: camKeepTeam, color: 'var(--color-brass)', note: 'Runs hosting, AI & support' },
  ]

  return (
    <div className="space-y-6">
      <section className="rounded-2xl border border-line bg-card p-6">
        <p className="font-mono text-xs uppercase tracking-widest text-ink-soft/60">All-in plan — ${PRICE} / month</p>
        <h2 className="mt-2 font-fraunces text-2xl font-semibold text-ink">
          Flat {pct(rate)} recurring from your very first referral.
        </h2>
        <p className="mt-2 max-w-2xl text-sm text-ink-soft">
          No tiers, no Apple fee, no ramp-up. Every active All-in subscriber you bring in on camrhia.com pays you{' '}
          <span className="font-semibold text-ink">{usd(directEarn)}/month</span> for as long as they stay subscribed.
          {a.is_master && (
            <>
              {' '}As a master partner, you also earn a{' '}
              <span className="font-semibold text-ink">{pct(overrideRate)} override ({usd(overrideEarn)}/month)</span>{' '}
              on gross sales from every active subscriber your team brings in.
            </>
          )}
        </p>
      </section>

      <section className="rounded-2xl border border-line bg-card p-6">
        <h3 className="font-fraunces text-xl font-semibold text-ink mb-4">Direct referral split (${PRICE}/month)</h3>
        <SplitBar items={directItems} total={PRICE} />
      </section>

      {a.is_master && (
        <section className="rounded-2xl border border-line bg-card p-6">
          <h3 className="font-fraunces text-xl font-semibold text-ink mb-4">Team referral split (${PRICE}/month)</h3>
          <SplitBar items={teamItems} total={PRICE} />
        </section>
      )}

      <section className="rounded-2xl border border-line bg-card p-6">
        <h3 className="font-fraunces text-xl font-semibold text-ink">What it adds up to</h3>
        <p className="mt-1 text-sm text-ink-soft">
          Monthly recurring payout on active ${PRICE}/month All-in subscribers.
        </p>
        <div className="mt-4 overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr>
                <th className={th}>Active subscribers</th>
                <th className={th}>Your direct referrals ({usd(directEarn)}/mo)</th>
                {a.is_master ? <th className={th}>Team override ({usd(overrideEarn)}/mo)</th> : null}
              </tr>
            </thead>
            <tbody className="divide-y divide-line border-t border-line">
              {[5, 10, 25, 50, 100, 250].map((n) => (
                <tr key={n}>
                  <td className={td + ' text-ink font-medium'}>{n}</td>
                  <td className={td + ' text-ink font-semibold'}>{usd(round2(directEarn * n))}</td>
                  {a.is_master ? <td className={td + ' text-ink font-semibold'}>{usd(round2(overrideEarn * n))}</td> : null}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <section className="rounded-2xl border border-line bg-card p-6 text-sm text-ink-soft space-y-2">
        <p>
          Direct rate: <span className="font-medium text-ink">{pct(rate)}</span>
          {customRate !== null && customRate !== AFFILIATE_RATE ? ' (custom rate)' : ' flat from referral #1'}.{' '}
          On a ${PRICE}/month All-in plan, that is <span className="font-medium text-ink">{usd(directEarn)}/month</span>.
        </p>
        <p>
          Master override: <span className="font-medium text-ink">{pct(overrideRate)} of gross sale</span> ({usd(overrideEarn)}/month on ${PRICE}).
        </p>
        <p>
          Commissions are recorded on every paid subscription invoice after the 14-day free trial ends. Free trials earn $0 until the first real charge succeeds.
        </p>
        <p>
          Payouts are held for 30 days after each invoice before becoming eligible for payout. Affiliates are independent partners responsible for their own taxes (W-9 required before payouts over $600/year).
        </p>
      </section>
    </div>
  )
}

export default function PayPage() {
  return (
    <AffiliateShell title="Pay breakdown" subtitle="Flat 30% direct, 15% master override on gross.">
      {(a) => <PayBody a={a} />}
    </AffiliateShell>
  )
}
