'use client'

import { useEffect, useState } from 'react'
import { PAGE_HELP } from '@/lib/pageHelp'

export function HowItWorks({ page }: { page: string }) {
  const h = PAGE_HELP[page]
  const key = 'camrhia-help-' + page
  const [open, setOpen] = useState(false)
  const [seen, setSeen] = useState(true)
  useEffect(() => {
    try { if (!localStorage.getItem(key)) setSeen(false) } catch {}
  }, [key])
  if (!h) return null
  const toggle = () => {
    setOpen((o) => !o)
    try { localStorage.setItem(key, '1') } catch {}
    setSeen(true)
  }
  return (
    <div className="relative shrink-0">
      <button type="button" onClick={toggle} aria-expanded={open} className="relative inline-flex items-center gap-2 rounded-full border border-line bg-white px-4 py-2 text-sm font-medium text-ink shadow-sm transition hover:border-twilight">
        <svg viewBox="0 0 24 24" className="h-4 w-4 text-twilight" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round"><path d="M12 3l1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8z" /></svg>
        How this works
        {!seen && <span className="absolute -right-1 -top-1 h-3 w-3 animate-pulse rounded-full bg-twilight ring-2 ring-white" />}
      </button>
      {open && (
        <div className="absolute right-0 z-40 mt-2 w-[22rem] max-w-[88vw] rounded-2xl border border-line bg-card p-5 shadow-xl">
          <p className="font-fraunces text-lg font-semibold text-ink">{h.title}</p>
          <ol className="mt-3 space-y-3">
            {h.steps.map((s, i) => (
              <li key={i} className="flex gap-3 text-sm leading-snug text-ink">
                <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-twilight/10 text-xs font-semibold text-twilight">{i + 1}</span>
                <span>{s}</span>
              </li>
            ))}
          </ol>
          <button type="button" onClick={() => setOpen(false)} className="mt-4 w-full rounded-full bg-twilight px-4 py-2 text-sm font-semibold text-white">Got it</button>
        </div>
      )}
    </div>
  )
}
