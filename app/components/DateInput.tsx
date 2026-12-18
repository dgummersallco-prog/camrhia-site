'use client'

import { useEffect, useRef, useState } from 'react'
import type { CSSProperties } from 'react'

type Props = {
  value?: string
  onChange?: (e: { target: { value: string }; currentTarget: { value: string } }) => void
  onBlur?: () => void
  className?: string
  style?: CSSProperties
  min?: string
  max?: string
  disabledDates?: string[]
  disabled?: boolean
  id?: string
  title?: string
  'aria-label'?: string
}

const WRAP = /^([a-z0-9]+:)*(w-|min-w-|max-w-|flex-|grow|shrink|self-|col-span|basis-)/
const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December']
const DOW = ['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa']

function pad(n: number) { return String(n).padStart(2, '0') }
function iso(y: number, m: number, d: number) { return `${y}-${pad(m + 1)}-${pad(d)}` }
function parse(v?: string): { y: number; m: number; d: number } | null {
  const mm = /^(\d{4})-(\d{2})-(\d{2})/.exec(v ?? '')
  return mm ? { y: +mm[1], m: +mm[2] - 1, d: +mm[3] } : null
}

export function DateInput({ value = '', onChange, onBlur, className = '', style, min, max, disabledDates, disabled, id, title, ...rest }: Props) {
  const cur = parse(value)
  const now = new Date()
  const todayIso = iso(now.getFullYear(), now.getMonth(), now.getDate())
  const [open, setOpen] = useState(false)
  const [up, setUp] = useState(false)
  const [right, setRight] = useState(false)
  const [view, setView] = useState({ y: cur?.y ?? now.getFullYear(), m: cur?.m ?? now.getMonth() })
  const root = useRef<HTMLDivElement>(null)
  const blurRef = useRef(onBlur)
  blurRef.current = onBlur
  const was = useRef(false)

  const tokens = className.split(/\s+/).filter(Boolean)
  const wrapCls = tokens.filter((t) => WRAP.test(t)).join(' ')
  let btnCls = tokens.filter((t) => !WRAP.test(t)).join(' ')
  if (!/(^|\s)border(\s|$)/.test(btnCls)) btnCls += ' rounded-xl border border-line bg-card px-3 py-2 text-sm text-ink'

  useEffect(() => {
    if (was.current && !open) blurRef.current?.()
    was.current = open
  }, [open])

  useEffect(() => {
    if (!open) return
    const onDown = (e: MouseEvent) => { if (root.current && !root.current.contains(e.target as Node)) setOpen(false) }
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') setOpen(false) }
    document.addEventListener('mousedown', onDown)
    document.addEventListener('keydown', onKey)
    return () => { document.removeEventListener('mousedown', onDown); document.removeEventListener('keydown', onKey) }
  }, [open])

  function toggle() {
    if (disabled) return
    if (!open && root.current) {
      const r = root.current.getBoundingClientRect()
      setUp(window.innerHeight - r.bottom < 360 && r.top > 360)
      setRight(r.left + 300 > window.innerWidth)
      const c = parse(value)
      setView({ y: c?.y ?? now.getFullYear(), m: c?.m ?? now.getMonth() })
    }
    setOpen((o) => !o)
  }

  function pick(v: string) {
    onChange?.({ target: { value: v }, currentTarget: { value: v } })
    setOpen(false)
  }

  function shift(dir: number) {
    setView((v) => {
      const t = v.m + dir
      return { y: v.y + Math.floor(t / 12), m: ((t % 12) + 12) % 12 }
    })
  }

  const first = new Date(view.y, view.m, 1).getDay()
  const days = new Date(view.y, view.m + 1, 0).getDate()
  const cells: (number | null)[] = [...Array(first).fill(null), ...Array.from({ length: days }, (_, i) => i + 1)]
  const label = cur ? new Date(cur.y, cur.m, cur.d).toLocaleDateString(undefined, { weekday: 'short', month: 'short', day: 'numeric', year: 'numeric' }) : ''

  return (
    <div ref={root} className={`relative ${wrapCls || 'w-full'}`}>
      <button
        type="button"
        id={id}
        title={title}
        aria-label={rest['aria-label']}
        disabled={disabled}
        aria-haspopup="dialog"
        aria-expanded={open}
        onClick={toggle}
        style={style}
        className={`${btnCls} w-full pr-10 text-left focus:border-twilight focus:outline-none focus:ring-2 focus:ring-twilight/25 ${disabled ? 'opacity-60' : ''}`}
      >
        <span className={`block truncate ${label ? '' : 'opacity-50'}`}>{label || 'Pick a date'}</span>
      </button>
      <svg viewBox="0 0 24 24" className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-soft" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
        <rect x="3.5" y="5" width="17" height="15.5" rx="3" /><path d="M8 3v4M16 3v4M3.5 10h17" />
      </svg>
      {open && (
        <div role="dialog" className={`absolute z-50 w-[19rem] max-w-[92vw] rounded-2xl border border-line bg-card p-4 shadow-xl ${right ? 'right-0' : 'left-0'} ${up ? 'bottom-full mb-2' : 'top-full mt-2'}`}>
          <div className="mb-3 flex items-center justify-between">
            <button type="button" onClick={() => shift(-1)} aria-label="Previous month" className="flex h-8 w-8 items-center justify-center rounded-full text-ink-soft transition hover:bg-blush-wash hover:text-ink">
              <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth={2.2} strokeLinecap="round" strokeLinejoin="round"><path d="M15 6l-6 6 6 6" /></svg>
            </button>
            <p className="font-fraunces text-lg font-semibold text-ink">{MONTHS[view.m]} {view.y}</p>
            <button type="button" onClick={() => shift(1)} aria-label="Next month" className="flex h-8 w-8 items-center justify-center rounded-full text-ink-soft transition hover:bg-blush-wash hover:text-ink">
              <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth={2.2} strokeLinecap="round" strokeLinejoin="round"><path d="M9 6l6 6-6 6" /></svg>
            </button>
          </div>
          <div className="grid grid-cols-7 gap-y-1 text-center">
            {DOW.map((d) => <span key={d} className="pb-1 font-mono text-[10px] uppercase tracking-widest text-ink-soft/60">{d}</span>)}
            {cells.map((d, i) => {
              if (d === null) return <span key={i} />
              const v = iso(view.y, view.m, d)
              const off = (!!min && v < min) || (!!max && v > max) || !!disabledDates?.includes(v)
              const sel = v === value
              return (
                <button
                  key={i}
                  type="button"
                  disabled={off}
                  onClick={() => pick(v)}
                  className={`mx-auto flex h-9 w-9 items-center justify-center rounded-full text-sm transition ${sel ? 'bg-twilight font-medium text-white' : off ? 'cursor-not-allowed text-ink-soft/30' : v === todayIso ? 'text-twilight ring-1 ring-twilight hover:bg-blush-wash' : 'text-ink hover:bg-blush-wash'}`}
                >
                  {d}
                </button>
              )
            })}
          </div>
          <div className="mt-3 flex items-center justify-between border-t border-line pt-3 text-sm">
            <button type="button" onClick={() => pick('')} className="text-ink-soft transition hover:text-ink">Clear</button>
            <button type="button" disabled={(!!min && todayIso < min) || (!!max && todayIso > max)} onClick={() => pick(todayIso)} className="font-medium text-twilight transition hover:opacity-80 disabled:opacity-30">Today</button>
          </div>
        </div>
      )}
    </div>
  )
}

export default DateInput
