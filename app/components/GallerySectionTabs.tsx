'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'

const TABS: { href: string; label: string }[] = [
  { href: '/galleries', label: 'Client galleries' },
  { href: '/galleries/orders', label: 'Orders' },
  { href: '/galleries/homepage', label: 'Showcase' },
  { href: '/galleries/site', label: 'Website galleries' },
  { href: '/galleries/photos', label: 'Website photos' },
  { href: '/galleries/reviews', label: 'Reviews' },
  { href: '/storage', label: 'Storage' },
]

// Section tabs that used to live in the galleries sidebar, so every gallery page keeps the same top nav.
export function GallerySectionTabs() {
  const path = usePathname() ?? ''
  return (
    <div className="mb-6 w-full min-w-0">
      <div className="relative max-w-full overflow-x-auto overscroll-x-contain [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
        <nav aria-label="Galleries" className="inline-flex min-w-max items-center gap-1 rounded-full border border-line bg-white/80 p-1 shadow-sm backdrop-blur">
          {TABS.map((t) => {
            const on = t.href === '/galleries' ? path === '/galleries' : path === t.href || path.startsWith(t.href + '/')
            return (
              <Link
                key={t.href}
                href={t.href}
                aria-current={on ? 'page' : undefined}
                className={
                  'whitespace-nowrap rounded-full px-4 py-2 text-sm font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#8C6B3F] ' +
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

export default GallerySectionTabs
