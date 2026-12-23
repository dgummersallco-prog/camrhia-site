'use client'

import { useEffect, useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { supabase } from '@/lib/supabase'
import { APP_STORE_URL } from '@/lib/appStore'
import { DashboardHeader } from '@/app/components/DashboardHeader'
import { SubTabs } from '@/app/components/SubTabs'

type Step = { title: string; why: string; links: { label: string; href: string; external?: boolean }[]; soon?: boolean }

const STEPS: Step[] = [
  { title: 'Fill in your name and studio name', why: 'Clients see these in your emails.', links: [{ label: 'Open Settings', href: '/settings' }] },
  { title: 'Add your packages and prices', why: 'Your website and booking form use these.', links: [{ label: 'Open Packages', href: '/portfolio/packages' }] },
  { title: 'Connect payments', why: 'This is how deposits get to you.', links: [{ label: 'Open Payments', href: '/payments' }] },
  { title: 'Check your contract', why: 'Clients sign this after you accept a request.', links: [{ label: 'Open Master contract', href: '/contracts/templates' }] },
  { title: 'Check your questionnaire', why: 'Clients answer these before their session.', links: [{ label: 'Open Questionnaires', href: '/questionnaires' }] },
  { title: 'Check your booking emails', why: 'This is what clients get when you accept a request.', links: [{ label: 'Open Booking emails', href: '/emails' }] },
  { title: 'Set the days and times you take sessions', why: 'Clients can only pick from these. You can skip this and approve each request yourself.', links: [{ label: 'Open Calendar', href: '/calendar' }] },
  { title: 'Build your website or ad special', why: 'This is where clients find you and send requests.', links: [{ label: 'Open Website', href: '/website' }, { label: 'Open Ad specials', href: '/specials' }] },
  { title: 'Share your link', why: 'Put your link in your Instagram bio, your ads and your messages.', links: [] },
  { title: 'Get the iPhone app', why: 'Get a ping the moment a request comes in.', links: [{ label: 'Get the app', href: APP_STORE_URL, external: true }] },
]

const KEY = 'camrhia-walkthrough'
const PILL = 'rounded-full border border-line bg-white px-3 py-1.5 text-xs font-medium text-ink transition hover:border-twilight'

export default function WalkthroughPage() {
  const router = useRouter()
  const [done, setDone] = useState<number[]>([])
  const [auto, setAuto] = useState<number[]>([])
  const [ready, setReady] = useState(false)

  useEffect(() => {
    async function run() {
      const sb = supabase
      if (!sb) return
      const { data } = await sb.auth.getSession()
      if (!data.session) { router.replace('/login?next=/walkthrough'); return }
      try {
        const uid = data.session.user.id
        const [pr, pk, fp] = await Promise.all([
          sb.from('profiles').select('studio_name, recurring_blocked_days, avail_hours, avail_notice_days, avail_max_per_day').eq('id', uid).maybeSingle(),
          sb.from('packages').select('id').eq('owner_id', uid).limit(1),
          sb.from('funnel_pages').select('id').eq('owner_id', uid).limit(1),
        ])
        const pf: any = pr.data
        const a: number[] = []
        if (pf?.studio_name) a.push(0)
        if ((pk.data ?? []).length) a.push(1)
        if ((pf?.recurring_blocked_days ?? []).length || pf?.avail_hours || pf?.avail_notice_days != null || pf?.avail_max_per_day != null) a.push(6)
        if ((fp.data ?? []).length) a.push(7)
        setAuto(a)
      } catch {}
      try { setDone(JSON.parse(localStorage.getItem(KEY) || '[]')) } catch {}
      setReady(true)
    }
    run().catch(() => {})
  }, [router])

  function toggle(i: number) {
    setDone((d) => {
      const next = d.includes(i) ? d.filter((x) => x !== i) : [...d, i]
      try { localStorage.setItem(KEY, JSON.stringify(next)) } catch {}
      return next
    })
  }

  return (
    <div className="min-h-screen bg-paper xl:pl-60">
      <DashboardHeader active="settings" />
      <SubTabs group="account" active="walkthrough" />
      <main className="mx-auto w-full max-w-6xl px-6 py-8">
        <h1 className="font-fraunces text-4xl font-bold text-ink">Walkthrough</h1>
        <p className="mt-1 h-5 text-sm text-ink-soft">{ready ? new Set([...done, ...auto]).size + ' of ' + STEPS.length + ' done' : ''}</p>
        <ol className="mt-6 space-y-3">
          {STEPS.map((s, i) => {
            const on = done.includes(i) || auto.includes(i)
            return (
              <li key={s.title} className="flex items-start gap-4 rounded-2xl border border-line bg-card p-5">
                <button type="button" onClick={() => toggle(i)} aria-label={on ? 'Mark as not done' : 'Mark as done'} className={'mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-full border text-sm ' + (on ? 'border-twilight bg-twilight text-white' : 'border-line text-transparent')}>✓</button>
                <div className="min-w-0 flex-1">
                  <p className="font-fraunces text-lg font-semibold text-ink">{i + 1}. {s.title}</p>
                  <p className="mt-1 text-sm text-ink-soft">{s.why}</p>
                  {s.soon ? (
                    <p className="mt-3 text-xs font-medium text-ink-soft">Coming soon</p>
                  ) : s.links.length > 0 && (
                    <div className="mt-3 flex flex-wrap gap-2">
                      {s.links.map((l) => l.external
                        ? <a key={l.label} href={l.href} target="_blank" rel="noopener noreferrer" className={PILL}>{l.label}</a>
                        : <Link key={l.label} href={l.href} className={PILL}>{l.label}</Link>)}
                    </div>
                  )}
                </div>
              </li>
            )
          })}
        </ol>
      </main>
    </div>
  )
}
