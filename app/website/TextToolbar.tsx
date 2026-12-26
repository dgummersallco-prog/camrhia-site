'use client'
import { useEffect, useRef, useState } from 'react'
import { EyeDropperButton } from '@/app/components/ColorInput'

export type TextPropPatch = {
  font?: string
  color?: string
  size?: number
  op?: number
  shb?: number
  shc?: string
  bold?: boolean
  italic?: boolean
  underline?: boolean
  align?: 'left' | 'center' | 'right'
}

export default function TextToolbar({
  containerWidth,
  containerHeight,
  rect,
  label,
  fontValue,
  fontOptions,
  colorValue,
  sizeValue,
  opValue,
  shbValue,
  shcValue,
  boldValue,
  italicValue,
  underlineValue,
  alignValue,
  swatches,
  linkUrl,
  onLinkChange,
  onLive,
  onCommit,
  onReset,
  onClose,
}: {
  containerWidth: number
  containerHeight: number
  rect: { x: number; y: number; w: number; h: number }
  label: string
  fontValue: string
  fontOptions: { id: string; label: string; family: string }[]
  colorValue: string
  sizeValue: number
  opValue: number
  shbValue: number
  shcValue: string
  boldValue: boolean
  italicValue: boolean
  underlineValue: boolean
  alignValue: string
  swatches: string[]
  linkUrl?: string | null
  onLinkChange?: (url: string) => void
  onLive: (patch: TextPropPatch) => void
  onCommit: (patch: TextPropPatch) => void
  onReset: () => void
  onClose: () => void
}) {
  const [pop, setPop] = useState<'none' | 'color' | 'more' | 'link'>('none')
  const [hex, setHex] = useState('')
  const [linkIn, setLinkIn] = useState(linkUrl ?? '')
  const barRef = useRef<HTMLDivElement>(null)

  useEffect(() => { setLinkIn(linkUrl ?? '') }, [linkUrl])
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (pop !== 'none') setPop('none')
        else onClose()
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [pop, onClose])

  const barW = Math.min(540, Math.max(300, containerWidth - 20))
  const left = Math.max(10, Math.min(containerWidth - barW - 10, rect.x + rect.w / 2 - barW / 2))
  const preferTop = rect.y - 54
  const flipBelow = preferTop < 10
  const top = flipBelow
    ? Math.min(containerHeight - 60, Math.max(10, rect.y + rect.h + 10))
    : Math.max(10, preferTop)

  const iconBtn = (active: boolean) =>
    'inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-xs font-semibold transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D9B36A] ' +
    (active ? 'bg-twilight text-white' : 'text-[#FFFCF8]/90 hover:bg-white/15 hover:text-white')

  return (
    <div
      ref={barRef}
      role="toolbar"
      aria-label={label + ' formatting'}
      onClick={(e) => e.stopPropagation()}
      style={{ left, top, maxWidth: containerWidth - 20 }}
      className="absolute z-30 flex flex-col gap-1.5 transition-[left,top] duration-150 ease-out"
    >
      <div className="flex flex-wrap items-center gap-1 rounded-xl border border-[#FFFCF8]/15 bg-[#2A1F24]/95 px-2 py-1.5 text-[#FFFCF8] shadow-[0_14px_34px_-10px_rgba(42,31,36,0.5)] backdrop-blur-md">
        {/* Font dropdown */}
        <select
          aria-label="Font"
          value={fontValue}
          onChange={(e) => onCommit({ font: e.target.value })}
          style={{ maxWidth: 128 }}
          className="h-8 rounded-lg border border-white/15 bg-white/10 px-2 text-xs font-medium text-[#FFFCF8] outline-none transition hover:bg-white/15 focus-visible:ring-2 focus-visible:ring-[#D9B36A]"
        >
          {fontOptions.map((f) => (
            <option key={f.id} value={f.id} style={{ color: '#2A1F24', background: '#FFFCF8' }}>
              {f.label}
            </option>
          ))}
        </select>

        <span className="mx-0.5 h-5 w-px bg-white/15" aria-hidden="true" />

        {/* Size stepper */}
        <div className="flex items-center gap-0.5 rounded-lg bg-white/10 px-0.5">
          <button
            type="button"
            aria-label="Decrease font size"
            onClick={() => onCommit({ size: Math.max(8, Math.round(sizeValue) - 2) })}
            className="flex h-7 w-6 items-center justify-center rounded-md text-xs hover:bg-white/15 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D9B36A]"
          >
            −
          </button>
          <span className="min-w-[34px] text-center text-xs font-medium tabular-nums">
            {Math.round(sizeValue)}px
          </span>
          <button
            type="button"
            aria-label="Increase font size"
            onClick={() => onCommit({ size: Math.min(800, Math.round(sizeValue) + 2) })}
            className="flex h-7 w-6 items-center justify-center rounded-md text-xs hover:bg-white/15 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D9B36A]"
          >
            +
          </button>
        </div>

        <span className="mx-0.5 h-5 w-px bg-white/15" aria-hidden="true" />

        {/* Color swatch trigger */}
        <button
          type="button"
          title="Text color"
          aria-label="Text color"
          onClick={() => setPop(pop === 'color' ? 'none' : 'color')}
          className={iconBtn(pop === 'color')}
        >
          <span className="h-4 w-4 rounded-full border border-white/50 shadow-sm" style={{ background: colorValue || '#2A1F24' }} />
        </button>

        {/* Bold / Italic / Underline */}
        <button type="button" title="Bold" aria-label="Bold" aria-pressed={boldValue} onClick={() => onCommit({ bold: !boldValue })} className={iconBtn(boldValue)}>
          <span className="font-bold">B</span>
        </button>
        <button type="button" title="Italic" aria-label="Italic" aria-pressed={italicValue} onClick={() => onCommit({ italic: !italicValue })} className={iconBtn(italicValue)}>
          <span className="italic">I</span>
        </button>
        <button type="button" title="Underline" aria-label="Underline" aria-pressed={underlineValue} onClick={() => onCommit({ underline: !underlineValue })} className={iconBtn(underlineValue)}>
          <span className="underline">U</span>
        </button>

        <span className="mx-0.5 h-5 w-px bg-white/15" aria-hidden="true" />

        {/* Align L/C/R */}
        {(['left', 'center', 'right'] as const).map((al) => (
          <button
            key={al}
            type="button"
            title={'Align ' + al}
            aria-label={'Align ' + al}
            aria-pressed={alignValue === al}
            onClick={() => onCommit({ align: al })}
            className={iconBtn(alignValue === al)}
          >
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
              {al === 'left' && <><path d="M3 6h18" /><path d="M3 12h12" /><path d="M3 18h16" /></>}
              {al === 'center' && <><path d="M3 6h18" /><path d="M6 12h12" /><path d="M4 18h16" /></>}
              {al === 'right' && <><path d="M3 6h18" /><path d="M9 12h12" /><path d="M5 18h16" /></>}
            </svg>
          </button>
        ))}

        {/* Optional link button */}
        {onLinkChange && (
          <button type="button" title="Edit link" aria-label="Edit link" onClick={() => setPop(pop === 'link' ? 'none' : 'link')} className={iconBtn(pop === 'link')}>
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71" />
              <path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71" />
            </svg>
          </button>
        )}

        {/* More popover (opacity & shadow) */}
        <button type="button" title="Opacity and shadow" aria-label="Opacity and shadow" onClick={() => setPop(pop === 'more' ? 'none' : 'more')} className={iconBtn(pop === 'more')}>
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" aria-hidden="true">
            <circle cx="5" cy="12" r="1" /><circle cx="12" cy="12" r="1" /><circle cx="19" cy="12" r="1" />
          </svg>
        </button>

        <span className="mx-0.5 h-5 w-px bg-white/15" aria-hidden="true" />

        <button
          type="button"
          title="Reset text style"
          aria-label="Reset text style"
          onClick={onReset}
          className="whitespace-nowrap rounded-lg px-2 py-1.5 text-xs font-medium text-[#FFFCF8]/80 transition hover:bg-white/15 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D9B36A]"
        >
          Reset
        </button>
        <button
          type="button"
          aria-label="Done editing text"
          onClick={onClose}
          className="inline-flex h-8 w-8 items-center justify-center rounded-lg bg-white/15 text-[#FFFCF8] transition hover:bg-white/25 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D9B36A]"
        >
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d="M20 6 9 17l-5-5" />
          </svg>
        </button>
      </div>

      {/* Color popover */}
      {pop === 'color' && (
        <div className="w-72 rounded-xl border border-[#EADFD6] bg-[#FFFCF8] p-3 text-ink shadow-[0_14px_34px_-10px_rgba(42,31,36,0.3)]">
          <div className="flex flex-wrap gap-1.5">
            {swatches.map((c, i) => (
              <button
                key={c + i}
                type="button"
                aria-label={c}
                onClick={() => onCommit({ color: c })}
                className={
                  'h-6 w-6 rounded-full border border-black/15 transition hover:scale-110 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-twilight ' +
                  (colorValue.toLowerCase() === c.toLowerCase() ? 'ring-2 ring-twilight ring-offset-1' : '')
                }
                style={{ background: c }}
              />
            ))}
          </div>
          <div className="mt-2.5 flex items-center gap-2">
            <input
              value={hex}
              onChange={(e) => {
                const v = e.target.value.trim()
                setHex(v)
                if (/^#[0-9a-fA-F]{6}$/.test(v)) onCommit({ color: v })
              }}
              placeholder={colorValue || '#2A1F24'}
              maxLength={7}
              className="min-w-0 flex-1 rounded-lg border border-[#EADFD6] bg-white px-2.5 py-1.5 font-mono text-xs text-ink outline-none focus:border-twilight [font-variant-numeric:slashed-zero]"
            />
            <EyeDropperButton onPick={(c) => { setHex(c); onCommit({ color: c }) }} />
          </div>
        </div>
      )}

      {/* Link popover */}
      {pop === 'link' && onLinkChange && (
        <div className="w-72 rounded-xl border border-[#EADFD6] bg-[#FFFCF8] p-3 text-ink shadow-[0_14px_34px_-10px_rgba(42,31,36,0.3)]">
          <p className="text-xs font-semibold text-ink">Link URL</p>
          <div className="mt-1.5 flex gap-1.5">
            <input
              value={linkIn}
              onChange={(e) => setLinkIn(e.target.value)}
              placeholder="https://"
              className="min-w-0 flex-1 rounded-lg border border-[#EADFD6] bg-white px-2.5 py-1.5 text-xs text-ink outline-none focus:border-twilight"
            />
            <button
              type="button"
              onClick={() => { onLinkChange(linkIn.trim()); setPop('none') }}
              className="whitespace-nowrap rounded-lg bg-twilight px-3 py-1.5 text-xs font-medium text-white hover:opacity-90"
            >
              Save
            </button>
          </div>
        </div>
      )}

      {/* More popover (opacity & shadow) */}
      {pop === 'more' && (
        <div className="w-64 space-y-3 rounded-xl border border-[#EADFD6] bg-[#FFFCF8] p-3 text-ink shadow-[0_14px_34px_-10px_rgba(42,31,36,0.3)]">
          <label className="block">
            <span className="flex justify-between text-xs font-medium text-ink-soft">
              <span>Opacity</span>
              <span className="tabular-nums text-ink">{Math.round(opValue * 100)}%</span>
            </span>
            <input
              type="range"
              min={10}
              max={100}
              step={1}
              value={Math.round(opValue * 100)}
              onChange={(e) => onLive({ op: Number(e.target.value) / 100 })}
              onMouseUp={(e) => onCommit({ op: Number((e.target as HTMLInputElement).value) / 100 })}
              onTouchEnd={(e) => onCommit({ op: Number((e.target as HTMLInputElement).value) / 100 })}
              className="mt-1 w-full accent-twilight"
            />
          </label>
          <label className="block">
            <span className="flex justify-between text-xs font-medium text-ink-soft">
              <span>Shadow</span>
              <span className="tabular-nums text-ink">{Math.round(shbValue)}px</span>
            </span>
            <input
              type="range"
              min={0}
              max={40}
              step={1}
              value={Math.round(shbValue)}
              onChange={(e) => onLive({ shb: Number(e.target.value) })}
              onMouseUp={(e) => onCommit({ shb: Number((e.target as HTMLInputElement).value) })}
              onTouchEnd={(e) => onCommit({ shb: Number((e.target as HTMLInputElement).value) })}
              className="mt-1 w-full accent-twilight"
            />
          </label>
          {shbValue > 0 && (
            <div className="flex flex-wrap gap-1.5 pt-1">
              {['#000000', '#2A1F24', '#6F5E64', '#FFFFFF'].map((c) => (
                <button
                  key={c}
                  type="button"
                  aria-label={'Shadow color ' + c}
                  onClick={() => onCommit({ shc: c })}
                  className={
                    'h-5 w-5 rounded-full border border-black/20 ' +
                    (shcValue.toLowerCase() === c.toLowerCase() ? 'ring-2 ring-twilight ring-offset-1' : '')
                  }
                  style={{ background: c }}
                />
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  )
}
