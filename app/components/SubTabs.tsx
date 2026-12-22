'use client'

import Link from 'next/link'
import { useLayoutEffect, useRef, useState } from 'react'

const GROUPS: Record<string, { key: string; href: string; label: string }[]> = {
  money: [
    { key: 'payments', href: '/payments', label: 'Payments' },
    { key: 'insights', href: '/insights', label: 'Insights' },
  ],
  packages: [
    { key: 'packages', href: '/portfolio/packages', label: 'Packages' },
    { key: 'minis', href: '/minis', label: 'Mini-sessions' },
  ],
  contracts: [
    { key: 'contracts', href: '/contracts', label: 'Contracts' },
    { key: 'templates', href: '/contracts/templates', label: 'Master contract' },
  ],
  website: [
    { key: 'design', href: '/website', label: 'Design' },
    { key: 'search', href: '/website/search', label: 'Search' },
  ],
  account: [
    { key: 'walkthrough', href: '/walkthrough', label: 'Walkthrough' },
    { key: 'settings', href: '/settings', label: 'Settings' },
    { key: 'billing', href: '/billing', label: 'Billing' },
  ],
}

let lastKey: string | null = null

export function SubTabs({ group, active, floating }: { group: 'money' | 'packages' | 'account' | 'contracts' | 'website'; active: string; floating?: boolean }) {
  const tabs = GROUPS[group]
  const navRef = useRef<HTMLElement | null>(null)
  const refs = useRef<Record<string, HTMLAnchorElement | null>>({})
  const [pill, setPill] = useState<{ l: number; r: number; dir: number } | null>(null)

  useLayoutEffect(() => {
    const measure = (key: string) => {
      const a = refs.current[key]
      const n = navRef.current
      if (!a || !n) return null
      const nr = n.getBoundingClientRect()
      const ar = a.getBoundingClientRect()
      return { l: ar.left - nr.left - n.clientLeft, r: nr.right - ar.right - n.clientLeft }
    }
    const to = measure(active)
    if (!to) return
    const keys = tabs.map((t) => t.key)
    const from = lastKey && lastKey !== active && keys.includes(lastKey) ? measure(lastKey) : null
    const dir = lastKey && keys.indexOf(active) < keys.indexOf(lastKey) ? -1 : 1
    lastKey = active
    if (from) {
      setPill({ ...from, dir })
      const id = requestAnimationFrame(() => requestAnimationFrame(() => setPill({ ...to, dir })))
      return () => cancelAnimationFrame(id)
    }
    setPill({ ...to, dir })
  }, [active, group, tabs])

  const fast = '.18s cubic-bezier(.3,.9,.4,1)'
  const slow = '.36s cubic-bezier(.3,.9,.4,1)'
  return (
    <div className={floating ? 'md:relative md:h-0' : ''}>
    <div className={'flex justify-center px-6 pt-8' + (floating ? ' md:pointer-events-none md:absolute md:inset-x-0 md:top-0 md:z-10 md:pt-12' : '')}>
      <nav ref={navRef} className={'relative inline-flex rounded-full border border-line bg-white p-1' + (floating ? ' md:pointer-events-auto' : '')}>
        {pill && (
          <span
            aria-hidden="true"
            className="absolute bottom-1 top-1 rounded-full bg-twilight"
            style={{ left: pill.l, right: pill.r, transition: 'left ' + (pill.dir === 1 ? slow : fast) + ', right ' + (pill.dir === 1 ? fast : slow) }}
          />
        )}
        {tabs.map((t) => (
          <Link
            key={t.key}
            href={t.href}
            ref={(el) => { refs.current[t.key] = el }}
            className={'relative z-10 rounded-full px-4 py-1.5 text-sm font-medium transition-colors ' + (t.key === active ? (pill ? 'text-white' : 'bg-twilight text-white') : 'text-ink-soft hover:text-ink')}
          >
            {t.label}
          </Link>
        ))}
      </nav>
    </div>
    </div>
  )
}
