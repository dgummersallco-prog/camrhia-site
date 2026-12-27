'use client'

import { useEffect, useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { supabaseAdmin as supabase } from '@/lib/supabaseAdmin'
import {
  CAC_CEILING,
  CAC_TARGET,
  PRICE,
  cacToneClass,
  formatUsd,
  netAffiliate,
  netDirect,
  netMasterTeam,
  stripeFee,
} from '@/lib/economics'

const SPENDS = [200, 500, 1000, 2500]
const CPVS = [0.5, 1, 1.5, 2]
const LTV_MONTHS = [1, 3, 6, 12, 18, 24]
const LTV_CACS = [50, 75, 100, 125, 150]
const LTV_SUBS = [1, 10, 25, 50, 100, 500, 1000]
const CONVS = [0.5, 1, 1.5, 2, 3, 5]

function pct(n: number): string {
  return `${Number(n.toFixed(1))}%`
}

export default function AdminAdsPage() {
  const router = useRouter()
  const [ready, setReady] = useState(false)
  const net = netDirect(PRICE)
  const netAff = netAffiliate(PRICE)
  const netMaster = netMasterTeam(PRICE)
  const fee = stripeFee(PRICE)
  const [view, setView] = useState<'cac' | 'profit'>('cac')
  const [ltvView, setLtvView] = useState<'back' | 'total'>('back')

  useEffect(() => {
    async function check() {
      if (!supabase) { setReady(true); return }
      const { data: { session } } = await supabase.auth.getSession()
      if (!session) { router.replace('/admin/login'); return }
      setReady(true)
    }
    check()
  }, [router])

  if (!ready) return null

  return (
    <main className="mx-auto max-w-5xl px-4 py-10">
      <div className="mb-6 flex gap-2">
        <Link href="/admin/ads" className="whitespace-nowrap rounded-full border px-4 py-1.5 text-sm transition border-twilight bg-twilight/10 text-twilight">Summary</Link>
        <Link href="/admin/ads/my" className="whitespace-nowrap rounded-full border px-4 py-1.5 text-sm transition border-line text-ink-soft hover:border-twilight">My ads</Link>
      </div>
      <div>
        <h1 className="font-fraunces text-3xl font-semibold text-ink">Ads</h1>
        <p className="mt-1 text-sm text-ink-soft">Unit economics for the ${PRICE}/month All-in plan (web checkout, Stripe fees only).</p>
      </div>

      <section className="mt-8 grid gap-4 sm:grid-cols-3">
        <div className="rounded-2xl border border-line bg-card p-6">
          <p className="font-mono text-xs uppercase tracking-widest text-ink-soft/60">Direct net / mo</p>
          <p className="mt-2 font-fraunces text-3xl font-semibold text-twilight">{formatUsd(net, 2)}</p>
          <p className="mt-1 text-xs text-ink-soft">${PRICE} minus {formatUsd(fee, 2)} Stripe fee</p>
        </div>
        <div className="rounded-2xl border border-line bg-card p-6">
          <p className="font-mono text-xs uppercase tracking-widest text-ink-soft/60">Affiliate net / mo</p>
          <p className="mt-2 font-fraunces text-3xl font-semibold text-ink">{formatUsd(netAff, 2)}</p>
          <p className="mt-1 text-xs text-ink-soft">After Stripe + 30% direct ($16.50)</p>
        </div>
        <div className="rounded-2xl border border-line bg-card p-6">
          <p className="font-mono text-xs uppercase tracking-widest text-ink-soft/60">Master-team net / mo</p>
          <p className="mt-2 font-fraunces text-3xl font-semibold text-ink">{formatUsd(netMaster, 2)}</p>
          <p className="mt-1 text-xs text-ink-soft">After Stripe + 30% + 15% gross ($8.25)</p>
        </div>
      </section>

      <section className="mt-8 rounded-2xl border border-line bg-card p-8">
        <p className="font-mono text-xs uppercase tracking-widest text-ink-soft/60">Before you spend: break-even volume</p>
        <p className="mt-2 text-sm text-ink-soft">
          Visits you get for each ad budget at each cost per visit. Using direct web net of {formatUsd(net, 2)}/month per subscriber (month-1 break-even).
        </p>
        <div className="mt-4 overflow-x-auto">
          <table className="w-full min-w-[34rem] text-base">
            <thead>
              <tr className="border-b border-line text-left text-ink-soft">
                <th className="py-3 pr-5 font-medium">Ad spend</th>
                <th className="py-3 pr-5 font-medium">Subs for mo-1 break-even</th>
                {CPVS.map((c) => (
                  <th key={c} className="py-3 pr-5 text-right font-medium">{formatUsd(c, 2)} per visit</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {SPENDS.map((sp) => (
                <tr key={sp} className="border-b border-line">
                  <td className="py-4 pr-5 font-fraunces text-xl font-semibold text-ink">{formatUsd(sp)}</td>
                  <td className="py-4 pr-5 text-ink">{Math.ceil(sp / net)}</td>
                  {CPVS.map((c) => (
                    <td key={c} className="py-4 pr-5 text-right text-ink">{Math.round(sp / c).toLocaleString('en-US')} visits</td>
                  ))}
                </tr>
              ))}
              <tr>
                <td className="py-4 pr-5 font-medium text-twilight" colSpan={2}>Visit→paid needed for ${CAC_TARGET} target CAC</td>
                {CPVS.map((c) => (
                  <td key={c} className="py-4 pr-5 text-right font-medium text-twilight">{pct((c / CAC_TARGET) * 100)}</td>
                ))}
              </tr>
            </tbody>
          </table>
        </div>
      </section>

      <section className="mt-8 rounded-2xl border border-line bg-card p-8">
        <div className="flex flex-wrap items-center gap-2">
          <button type="button" onClick={() => setView('cac')} className={`whitespace-nowrap rounded-full border px-4 py-1.5 text-sm transition ${view === 'cac' ? 'border-twilight bg-twilight/10 text-twilight' : 'border-line text-ink-soft hover:border-twilight'}`}>What a subscriber costs (CAC)</button>
          <button type="button" onClick={() => setView('profit')} className={`whitespace-nowrap rounded-full border px-4 py-1.5 text-sm transition ${view === 'profit' ? 'border-twilight bg-twilight/10 text-twilight' : 'border-line text-ink-soft hover:border-twilight'}`}>Payback months</button>
        </div>
        <p className="mt-3 text-sm text-ink-soft">
          {view === 'cac'
            ? <>Green: ${CAC_TARGET} or less (target). Amber: ${CAC_TARGET + 1}–${CAC_CEILING} (within ceiling). Red: over ${CAC_CEILING} (over ceiling).</>
            : <>Months for direct net ({formatUsd(net, 2)}/mo) to pay back your CAC.</>}
        </p>
        <div className="mt-4 overflow-x-auto">
          <table className="w-full min-w-[30rem] text-base">
            <thead>
              <tr className="text-left text-ink-soft">
                <th className="pb-1 pr-3" />
                <th className="pb-1 text-center font-mono text-xs uppercase tracking-widest" colSpan={CPVS.length}>Cost per visit</th>
              </tr>
              <tr className="border-b border-line text-left text-ink-soft">
                <th className="py-3 pr-5 font-medium">Visit → paid conversion</th>
                {CPVS.map((c) => (
                  <th key={c} className="py-3 pr-5 text-right font-medium">{formatUsd(c, 2)}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {CONVS.map((v) => (
                <tr key={v} className="border-b border-line last:border-0">
                  <td className="py-4 pr-5 font-fraunces text-xl font-semibold text-ink">{pct(v)}</td>
                  {CPVS.map((c) => {
                    const cac = c / (v / 100)
                    const payback = cac / net
                    return (
                      <td key={c} className={`py-4 pr-5 text-right font-medium ${cacToneClass(cac)}`}>
                        {view === 'cac' ? formatUsd(Math.round(cac)) : `${payback.toFixed(1)} mo`}
                      </td>
                    )
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="mt-3 text-xs text-ink-soft">CAC = cost per visit ÷ visit-to-paid conversion. Example: $1.00 ÷ 1% = $100 CAC (1.9 mo payback).</p>
      </section>

      <section className="mt-8 rounded-2xl border border-line bg-card p-8">
        <p className="font-mono text-xs uppercase tracking-widest text-ink-soft/60">The one formula</p>
        <p className="mt-2 font-fraunces text-2xl font-semibold text-ink">CAC = cost per visit ÷ visit-to-paid rate</p>
        <p className="mt-2 text-sm text-ink-soft">All-in (${PRICE}/mo) keeps {formatUsd(net, 2)}/mo direct after Stripe&apos;s 2.9% + $0.30 fee ({formatUsd(fee, 2)}).</p>

        <div className="mt-5 rounded-xl bg-paper p-4">
          <p className="font-fraunces text-xl font-semibold text-ink">Target CAC: ${CAC_TARGET} · Ceiling: ${CAC_CEILING}</p>
          <p className="mt-1 text-sm text-ink-soft">At ${CAC_TARGET} CAC, a direct subscriber pays back in {(CAC_TARGET / net).toFixed(1)} months (at ${CAC_CEILING}, {(CAC_CEILING / net).toFixed(1)} months).</p>
        </div>

        <p className="mt-5 font-mono text-xs uppercase tracking-widest text-ink-soft/60">Consistent examples</p>
        <div className="mt-2 space-y-2 text-sm text-ink">
          <p>$1.00 per visit ÷ 2% = <span className="font-medium">$50 CAC</span> <span className="text-sage">(target met · {(50 / net).toFixed(1)} mo payback)</span></p>
          <p>$1.00 per visit ÷ 1% = <span className="font-medium">$100 CAC</span> <span className="text-sage">(at target · {(100 / net).toFixed(1)} mo payback)</span></p>
          <p>$1.50 per visit ÷ 1% = <span className="font-medium">$150 CAC</span> <span className="text-amber-700">(at ceiling · {(150 / net).toFixed(1)} mo payback)</span></p>
          <p>$2.00 per visit ÷ 1% = <span className="font-medium">$200 CAC</span> <span className="text-red-700">(over ceiling · {(200 / net).toFixed(1)} mo payback)</span></p>
        </div>
      </section>

      <section className="mt-8 rounded-2xl border border-line bg-card p-8">
        <p className="font-mono text-xs uppercase tracking-widest text-ink-soft/60">Lifetime value (direct net {formatUsd(net, 2)}/mo)</p>
        <div className="mt-3 flex flex-wrap items-center gap-2">
          <button type="button" onClick={() => setLtvView('back')} className={`whitespace-nowrap rounded-full border px-4 py-1.5 text-sm transition ${ltvView === 'back' ? 'border-twilight bg-twilight/10 text-twilight' : 'border-line text-ink-soft hover:border-twilight'}`}>LTV : CAC ratio</button>
          <button type="button" onClick={() => setLtvView('total')} className={`whitespace-nowrap rounded-full border px-4 py-1.5 text-sm transition ${ltvView === 'total' ? 'border-twilight bg-twilight/10 text-twilight' : 'border-line text-ink-soft hover:border-twilight'}`}>Total net kept</button>
        </div>
        <p className="mt-3 text-sm text-ink-soft">
          {ltvView === 'back'
            ? <>Each cell is LTV ÷ CAC (capped at 24 months). 3x or more is healthy; under 1x loses money.</>
            : <>Total kept across that many subscribers if each stays that long ({formatUsd(net, 2)}/mo direct).</>}
        </p>
        <div className="mt-4 overflow-x-auto">
          {ltvView === 'back' ? (
            <table className="w-full min-w-[36rem] text-base">
              <thead>
                <tr className="text-left text-ink-soft">
                  <th className="pb-1 pr-3" colSpan={2} />
                  <th className="pb-1 text-center font-mono text-xs uppercase tracking-widest" colSpan={LTV_CACS.length}>CAC</th>
                </tr>
                <tr className="border-b border-line text-left text-ink-soft">
                  <th className="py-3 pr-5 font-medium">Average stay</th>
                  <th className="py-3 pr-5 text-right font-medium">LTV</th>
                  {LTV_CACS.map((c) => (
                    <th key={c} className="py-3 pr-5 text-right font-medium">{formatUsd(c)}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {LTV_MONTHS.map((mo) => {
                  const ltv = net * mo
                  return (
                    <tr key={mo} className="border-b border-line last:border-0">
                      <td className="py-4 pr-5">
                        <span className="font-fraunces text-xl font-semibold text-ink">{mo} {mo === 1 ? 'month' : 'months'}</span>
                        <span className="ml-2 text-xs text-ink-soft">{pct(100 / mo)} churn</span>
                      </td>
                      <td className="py-4 pr-5 text-right text-ink">{formatUsd(Math.round(ltv))}</td>
                      {LTV_CACS.map((c) => {
                        const back = ltv / c
                        return (
                          <td key={c} className={`py-4 pr-5 text-right font-medium ${back >= 3 ? 'text-sage' : back >= 1 ? 'text-amber-700' : 'text-red-700'}`}>{Number(back.toFixed(1))}x</td>
                        )
                      })}
                    </tr>
                  )
                })}
              </tbody>
            </table>
          ) : (
            <table className="w-full min-w-[36rem] text-base">
              <thead>
                <tr className="text-left text-ink-soft">
                  <th className="pb-1 pr-3" />
                  <th className="pb-1 text-center font-mono text-xs uppercase tracking-widest" colSpan={LTV_SUBS.length}>Paying subscribers</th>
                </tr>
                <tr className="border-b border-line text-left text-ink-soft">
                  <th className="py-3 pr-5 font-medium">Average stay</th>
                  {LTV_SUBS.map((n) => (
                    <th key={n} className="py-3 pr-5 text-right font-medium">{n.toLocaleString('en-US')}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {LTV_MONTHS.map((mo) => (
                  <tr key={mo} className="border-b border-line last:border-0">
                    <td className="py-4 pr-5">
                      <span className="font-fraunces text-xl font-semibold text-ink">{mo} {mo === 1 ? 'month' : 'months'}</span>
                      <span className="ml-2 text-xs text-ink-soft">{pct(100 / mo)} churn</span>
                    </td>
                    {LTV_SUBS.map((n) => (
                      <td key={n} className="py-4 pr-5 text-right font-medium text-ink">{formatUsd(Math.round(net * mo * n))}</td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      </section>
    </main>
  )
}
