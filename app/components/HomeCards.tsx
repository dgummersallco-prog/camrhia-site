'use client'

import { useEffect, useState } from 'react'
import Link from 'next/link'
import { supabase } from '@/lib/supabase'

type Card = { title: string; links: [string, string][] }

export default function HomeCards() {
  const [team, setTeam] = useState(false)

  useEffect(() => {
    async function run() {
      const sb = supabase
      if (!sb) return
      const { data } = await sb.auth.getSession()
      if (!data.session) return
      const uid = data.session.user.id
      const [pr, mem] = await Promise.all([
        sb.from('profiles').select('plan_tier').eq('id', uid).maybeSingle(),
        sb.from('studio_members').select('role').eq('member_id', uid).eq('status', 'active').maybeSingle(),
      ])
      const tier = (pr.data as { plan_tier?: string | null } | null)?.plan_tier
      const role = (mem.data as { role?: string | null } | null)?.role
      setTeam(tier === 'studio' || role === 'admin')
    }
    run().catch(() => {})
  }, [])

  const cards: Card[] = [
    { title: 'Studio', links: [['Sessions', '/sessions'], ['Calendar', '/calendar'], ['Messages', '/messages']] },
    { title: 'Clients', links: [['Booking requests', '/requests'], ['Clients', '/clients']] },
    {
      title: 'Work',
      links: [
        ['Packages', '/portfolio/packages'],
        ['Contracts', '/contracts'],
        ['Questionnaires', '/questionnaires'],
        ['Booking emails', '/emails'],
        ...(team ? ([['Team', '/team']] as [string, string][]) : []),
      ],
    },
    {
      title: 'Marketing',
      links: [['Website', '/website'], ['Ad specials', '/specials'], ['Email campaigns', '/campaigns'], ['Domains', '/domains'], ['Reviews', '/galleries/reviews']],
    },
    { title: 'Payments', links: [['Payments', '/payments'], ['Invoices', '/invoices'], ['Proposals', '/proposals'], ['Expenses', '/expenses'], ['Goal setter', '/goals']] },
  ]

  return (
    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5">
      {cards.map((c) => (
        <section key={c.title} className="min-w-0 rounded-3xl border border-white/60 bg-white/55 p-5 shadow-sm backdrop-blur">
          <h2 className="font-fraunces text-xl font-semibold text-ink">{c.title}</h2>
          <div className="mt-2 h-px w-8 bg-brass/60" />
          <div className="mt-3 space-y-0.5">
            {c.links.map(([label, href]) => (
              <Link key={href} href={href} className="group flex min-h-9 items-center justify-between gap-2 rounded-lg py-1.5 text-sm text-ink-soft transition hover:text-ink">
                <span className="min-w-0">{label}</span>
                <span className="opacity-0 transition group-hover:opacity-100">→</span>
              </Link>
            ))}
          </div>
        </section>
      ))}
    </div>
  )
}
