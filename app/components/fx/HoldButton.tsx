'use client'

import { useRef, useState, type ReactNode } from 'react'

export function HoldButton({ onConfirm, children, ms = 900, className = '' }: { onConfirm: () => void; children: ReactNode; ms?: number; className?: string }) {
  const [holding, setHolding] = useState(false)
  const t = useRef<ReturnType<typeof setTimeout> | null>(null)
  const start = () => {
    if (t.current) return
    setHolding(true)
    t.current = setTimeout(() => { t.current = null; setHolding(false); onConfirm() }, ms)
  }
  const stop = () => {
    if (t.current) { clearTimeout(t.current); t.current = null }
    setHolding(false)
  }
  return (
    <button
      type="button"
      title="Press and hold to confirm"
      onPointerDown={start}
      onPointerUp={stop}
      onPointerLeave={stop}
      onPointerCancel={stop}
      onBlur={stop}
      onKeyDown={(e) => { if ((e.key === ' ' || e.key === 'Enter') && !e.repeat) { e.preventDefault(); start() } }}
      onKeyUp={(e) => { if (e.key === ' ' || e.key === 'Enter') stop() }}
      className={'fx-hold relative overflow-hidden ' + className}
    >
      <span className="fx-hold-fill" style={{ width: holding ? '100%' : '0%', transitionDuration: holding ? ms + 'ms' : '260ms', transitionTimingFunction: holding ? 'linear' : 'ease-out' }} />
      <span className="relative">{children}</span>
    </button>
  )
}
