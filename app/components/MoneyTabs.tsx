'use client'

import Link from 'next/link'
import { useEffect, useRef } from 'react'

export type MoneyTab = 'payments' | 'proposals' | 'invoices' | 'expenses' | 'goals'

const TABS: { key: MoneyTab; href: string; label: string }[] = [
  { key: 'payments', href: '/payments', label: 'Overview' },
  { key: 'proposals', href: '/proposals', label: 'Proposals' },
  { key: 'invoices', href: '/invoices', label: 'Invoices' },
  { key: 'expenses', href: '/expenses', label: 'Expenses & Mileage' },
  { key: 'goals', href: '/goals', label: 'Goal setter' },
]

export function MoneyTabs({ active }: { active: MoneyTab }) {
  const stripRef = useRef<HTMLDivElement | null>(null)
  const activeRef = useRef<HTMLAnchorElement | null>(null)

  // Keep the current tab in view on small screens without scrolling the page sideways.
  useEffect(() => {
    const strip = stripRef.current
    const el = activeRef.current
    if (!strip || !el) return
    const left = el.offsetLeft - (strip.clientWidth - el.clientWidth) / 2
    strip.scrollTo({ left: Math.max(0, left) })
  }, [active])

  return (
    <div className="w-full min-w-0">
      <div
        ref={stripRef}
        className="relative max-w-full overflow-x-auto overscroll-x-contain [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
      >
        <nav aria-label="Money" className="inline-flex min-w-max items-center gap-1 rounded-full border border-line bg-white/80 p-1 shadow-sm backdrop-blur">
          {TABS.map((t) => {
            const on = t.key === active
            return (
              <Link
                key={t.key}
                href={t.href}
                ref={on ? activeRef : undefined}
                aria-current={on ? 'page' : undefined}
                className={
                  'whitespace-nowrap rounded-full px-4 py-2 text-sm font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-twilight ' +
                  (on ? 'bg-twilight text-white shadow-sm' : 'text-ink-soft hover:bg-black/5 hover:text-ink')
                }
              >
                {t.label}
              </Link>
            )
          })}
        </nav>
      </div>
    </div>
  )
}

export default MoneyTabs
