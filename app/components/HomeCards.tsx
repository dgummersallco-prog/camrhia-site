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
    {
      title: 'Clients & Bookings',
      links: [['Booking requests', '/requests'], ['Pipeline', '/pipeline'], ['Sessions', '/sessions'], ['Clients', '/clients'], ['Messages', '/messages'], ['Calendar', '/calendar'], ['Mini-sessions', '/minis']],
    },
    { title: 'Galleries & Edit', links: [['Galleries', '/galleries'], ['Orders', '/galleries/orders'], ['Editing room', '/edit']] },
    {
      title: 'Money',
      links: [['Overview', '/payments'], ['Proposals', '/proposals'], ['Invoices', '/invoices'], ['Expenses & Mileage', '/expenses'], ['Goal setter', '/goals'], ['Insights', '/insights']],
    },
    {
      title: 'Website & Marketing',
      links: [['Website', '/website'], ['Domains', '/domains'], ['Ad specials', '/specials'], ['Email campaigns', '/campaigns'], ['Rebooking', '/rebooking'], ['Reviews', '/galleries/reviews'], ['SEO', '/website/search']],
    },
    {
      title: 'Templates',
      links: [['Packages', '/portfolio/packages'], ['Contracts', '/contracts'], ['Questionnaires', '/questionnaires'], ['Booking emails', '/emails'], ['Workflows', '/workflows']],
    },
    {
      title: 'Studio & Settings',
      links: [
        ['App notifications', '/reminders'],
        ...(team ? ([['Team', '/team']] as [string, string][]) : []),
        ['Billing', '/billing'],
        ['Settings', '/settings'],
        ['Help', '/help'],
      ],
    },
  ]

  return (
    <div className="grid auto-rows-[1fr] grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
      {cards.map((c) => (
        <section key={c.title} className="flex h-full min-w-0 flex-col rounded-3xl border border-white/60 bg-white/55 p-5 shadow-sm backdrop-blur">
          <h2 className="font-fraunces text-xl font-semibold text-ink">{c.title}</h2>
          {c.title === 'Templates' && <p className="mt-1 text-xs text-ink-soft">Set up once</p>}
          <div className="mt-2 h-px w-8 bg-brass/60" />
          <div className="mt-3 grid grid-cols-1 gap-x-2 gap-y-0.5 min-[420px]:grid-cols-2">
            {c.links.map(([label, href]) => (
              <Link key={href} href={href} className="group flex min-h-9 min-w-0 items-center justify-between gap-2 rounded-lg px-2 py-1.5 text-sm text-ink-soft transition hover:text-ink">
                <span className="min-w-0">{label}</span>
                <span className="shrink-0 opacity-0 transition group-hover:opacity-100">→</span>
              </Link>
            ))}
          </div>
        </section>
      ))}
    </div>
  )
}
