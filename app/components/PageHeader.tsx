import type { ReactNode } from 'react'
import { HowItWorks } from '@/app/components/HowItWorks'

// One header for every dashboard page: label, title, small line, then
// page buttons and "How this works" in the top-right corner.
export function PageHeader({ eyebrow, title, sub, help, children }: {
  eyebrow: string
  title: string
  sub?: ReactNode
  help?: Parameters<typeof HowItWorks>[0]['page']
  children?: ReactNode
}) {
  return (
    <div className="mb-8 flex flex-wrap items-start justify-between gap-4">
      <div className="min-w-0">
        <p className="mb-2 font-mono text-xs uppercase tracking-widest text-brass">{eyebrow}</p>
        <h1 className="font-fraunces text-3xl font-semibold text-ink md:text-4xl">{title}</h1>
        {sub && <p className="mt-1 text-sm text-ink-soft">{sub}</p>}
      </div>
      <div className="flex shrink-0 items-center gap-3">
        {children}
        {help && <HowItWorks page={help} />}
      </div>
    </div>
  )
}
