import Link from 'next/link'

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

export function SubTabs({ group, active, floating }: { group: 'money' | 'packages' | 'account' | 'contracts' | 'website'; active: string; floating?: boolean }) {
  return (
    <div className={floating ? 'md:relative md:h-0' : ''}>
    <div className={'flex justify-center px-6 pt-8' + (floating ? ' md:pointer-events-none md:absolute md:inset-x-0 md:top-0 md:z-10 md:pt-12' : '')}>
      <nav className={'inline-flex rounded-full border border-line bg-white p-1' + (floating ? ' md:pointer-events-auto' : '')}>
        {GROUPS[group].map((t) => (
          <Link
            key={t.key}
            href={t.href}
            className={'rounded-full px-4 py-1.5 text-sm font-medium transition ' + (t.key === active ? 'bg-twilight text-white' : 'text-ink-soft hover:text-ink')}
          >
            {t.label}
          </Link>
        ))}
      </nav>
    </div>
    </div>
  )
}
