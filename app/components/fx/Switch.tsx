'use client'

import { useRef, useState } from 'react'

export function Switch({ checked, onChange, label, disabled }: { checked: boolean; onChange: (v: boolean) => void; label?: string; disabled?: boolean }) {
  const [moving, setMoving] = useState(false)
  const t = useRef<ReturnType<typeof setTimeout> | null>(null)
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      disabled={disabled}
      onClick={() => {
        setMoving(true)
        if (t.current) clearTimeout(t.current)
        t.current = setTimeout(() => setMoving(false), 260)
        onChange(!checked)
      }}
      className={'fx-switch' + (moving ? ' fx-moving' : '')}
    >
      <span className="fx-knob" />
    </button>
  )
}
