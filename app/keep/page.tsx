'use client'
import { useEffect, useState } from 'react'
import Link from 'next/link'
import Wordmark from '@/app/components/Wordmark'
import { supabase } from '@/lib/supabase'
import { PRICE } from '@/lib/economics'

const BTN = 'inline-flex items-center justify-center whitespace-nowrap rounded-full bg-twilight px-7 py-3.5 text-sm font-semibold text-white transition hover:opacity-90'

export default function KeepPage() {
  const [left, setLeft] = useState<number | null>(null)
  const [ready, setReady] = useState(false)

  useEffect(() => {
    const sb = supabase
    if (!sb) { setReady(true); return }
    sb.auth.getSession().then(async ({ data }) => {
      if (!data.session) { window.location.href = '/login?next=/keep'; return }
      const { data: p } = await sb.from('profiles').select('trial_ends_at').eq('id', data.session.user.id).maybeSingle()
      const te = (p as { trial_ends_at?: string | null } | null)?.trial_ends_at
      if (te) setLeft(Math.ceil((new Date(te).getTime() - Date.now()) / 86400000))
      setReady(true)
    }).catch(() => setReady(true))
  }, [])

  const msg =
    left === null ? 'Keep your entire photography business running in one place.'
    : left > 0 ? `You have ${left} ${left === 1 ? 'day' : 'days'} left. Nothing is charged until you activate your plan.`
    : 'Your free 14 days are up. Activate All-in and everything will be right where you left it.'

  return (
    <div className="flex min-h-[100svh] flex-col bg-paper">
      <header className="border-b border-line bg-paper px-6 py-4">
        <Link href="/dashboard"><Wordmark className="text-3xl" /></Link>
      </header>
      <main className="mx-auto w-full max-w-2xl flex-1 px-6 py-12 md:py-16">
        <h1 className="font-fraunces text-4xl font-semibold text-ink md:text-5xl">Keep everything running.</h1>
        <p className="mt-4 text-lg text-ink-soft">{ready ? msg : ' '}</p>

        <div className="mt-10 rounded-3xl border-2 border-twilight bg-card p-8">
          <div className="flex items-center justify-between gap-3">
            <p className="font-fraunces text-3xl font-semibold text-ink">All-in</p>
            <span className="whitespace-nowrap rounded-full bg-twilight px-3 py-1 text-xs font-semibold uppercase tracking-wide text-white">One plan</span>
          </div>
          <p className="mt-2 text-sm text-ink-soft">
            Bookings, contracts, invoices, automated workflows, client galleries, your website, specials pages, and the full Editing Room.
          </p>
          <p className="mt-6 font-fraunces text-5xl font-semibold text-ink">
            ${PRICE}<span className="text-lg font-normal text-ink-soft"> /month</span>
          </p>
          <p className="mt-1 text-sm text-ink-soft">Cancel anytime. Free for your clients.</p>
          <div className="mt-7">
            <Link href="/upgrade/showcase" className={BTN}>Activate All-in</Link>
          </div>
        </div>
      </main>
    </div>
  )
}
