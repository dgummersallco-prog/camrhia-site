'use client'
import { useEffect, useRef, useState } from 'react'
import ColorInput from '@/app/components/ColorInput'
import { FONT_OPTIONS } from '@/lib/siteTheme'
import { textOn } from '@/lib/emailRender'

const FONTS = FONT_OPTIONS as Record<string, { label: string; family: string; cat: string; gf: string }>
export const FONT_HREF = 'https://fonts.googleapis.com/css2?' + Object.values(FONTS).map((f) => 'family=' + String(f.gf).split(':')[0]).join('&') + '&display=swap'
const inputCls = 'mt-1 w-full rounded-xl border border-line bg-paper px-4 py-2.5 text-sm text-ink focus:border-twilight focus:outline-none focus:ring-2 focus:ring-twilight/25'

export function Label({ children }: { children: React.ReactNode }) {
  return <span className="text-sm font-medium text-ink">{children}</span>
}

export function FontPicker({ label, value, onChange }: { label: string; value: string; onChange: (k: string) => void }) {
  const [open, setOpen] = useState(false)
  const [cat, setCat] = useState('all')
  const box = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (!open) return
    const h = (e: MouseEvent) => { if (box.current && !box.current.contains(e.target as Node)) setOpen(false) }
    document.addEventListener('mousedown', h)
    return () => document.removeEventListener('mousedown', h)
  }, [open])
  const cats = Array.from(new Set(Object.values(FONTS).map((f) => f.cat)))
  const list = Object.entries(FONTS).filter(([, f]) => cat === 'all' || f.cat === cat)
  const cur = FONTS[value]
  return (
    <div ref={box}>
      <Label>{label}</Label>
      <button type="button" onClick={() => setOpen(!open)} className="mt-1 block w-full rounded-xl border border-line bg-card px-3 py-2 text-left text-lg text-ink" style={{ fontFamily: cur?.family }}>
        {cur?.label ?? 'Default (Georgia)'}
      </button>
      {open && (
        <div className="mt-2 rounded-xl border border-line bg-card p-3">
          <div className="mb-2 flex flex-wrap items-center gap-2">
            {['all', ...cats].map((c) => (
              <button key={c} type="button" onClick={() => setCat(c)} className={`rounded-full border px-3 py-1 text-xs capitalize ${cat === c ? 'border-twilight bg-twilight/10 text-twilight' : 'border-line text-ink-soft'}`}>{c}</button>
            ))}
            <button type="button" onClick={() => setOpen(false)} className="ml-auto rounded-full bg-twilight px-4 py-1 text-xs font-medium text-white">Done</button>
          </div>
          <div className="max-h-64 overflow-y-auto">
            {list.map(([k, f]) => (
              <button key={k} type="button" onClick={() => onChange(k)} className={`block w-full rounded-lg px-3 py-2 text-left text-xl hover:bg-paper ${k === value ? 'bg-paper' : ''}`} style={{ fontFamily: f.family }}>{f.label}</button>
            ))}
          </div>
        </div>
      )}
    </div>
  )
}


export function SizeBox({ value, min, max, step = 1, onChange }: { value: number; min: number; max: number; step?: number; onChange: (n: number) => void }) {
  const [txt, setTxt] = useState(String(value))
  useEffect(() => { setTxt(String(value)) }, [value])
  const cls = 'flex h-10 w-10 items-center justify-center rounded-full border border-line bg-card text-lg leading-none text-twilight transition hover:border-twilight disabled:opacity-30'
  return (
    <div className="mt-1 flex items-center gap-2">
      <input
        type="number" min={min} max={max} value={txt}
        onChange={(e) => { setTxt(e.target.value); const n = Number(e.target.value); if (Number.isFinite(n) && n >= min && n <= max) onChange(Math.round(n)) }}
        onBlur={() => { const n = Math.min(max, Math.max(min, Math.round(Number(txt) || min))); setTxt(String(n)); onChange(n) }}
        className="h-11 w-20 rounded-xl border border-line bg-card text-center text-base text-ink focus:border-twilight focus:outline-none [appearance:textfield] [&::-webkit-inner-spin-button]:appearance-none [&::-webkit-outer-spin-button]:appearance-none"
      />
      <button type="button" aria-label="Smaller" disabled={value <= min} onClick={() => onChange(Math.max(min, value - step))} className={cls}>-</button>
      <button type="button" aria-label="Bigger" disabled={value >= max} onClick={() => onChange(Math.min(max, value + step))} className={cls}>+</button>
      <span className="text-sm text-ink-soft">px</span>
    </div>
  )
}

export async function uploadEmailLogo(sb: any, uid: string, file: File): Promise<string> {
  const bmp = await createImageBitmap(file)
  const scale = Math.min(1, 640 / bmp.width, 240 / bmp.height)
  const w = Math.max(1, Math.round(bmp.width * scale))
  const h = Math.max(1, Math.round(bmp.height * scale))
  const cv = document.createElement('canvas')
  cv.width = w
  cv.height = h
  const ctx = cv.getContext('2d')
  if (!ctx) throw new Error('Could not read that image.')
  ctx.drawImage(bmp, 0, 0, w, h)
  const blob: Blob | null = await new Promise((res) => cv.toBlob(res, 'image/png'))
  if (!blob) throw new Error('Could not read that image.')
  const path = uid + '/email_logo_' + Date.now() + '.png'
  const up = await sb.storage.from('portfolio').upload(path, blob, { contentType: 'image/png', upsert: true })
  if (up.error) throw up.error
  return (process.env.NEXT_PUBLIC_SUPABASE_URL ?? '') + '/storage/v1/object/public/portfolio/' + path
}

type FieldProps = { design: any; setD: (p: any) => void; swatches?: string[] }

export function BannerFields({ design, setD, swatches, logoBusy, onLogoFile }: FieldProps & { logoBusy?: boolean; onLogoFile: (f: File) => void }) {
  const fileRef = useRef<HTMLInputElement>(null)
  const bg = design.banner_color || '#B59882'
  return (
    <div className="space-y-4">
      <ColorInput label="Banner color" value={bg} onChange={(v) => setD({ banner_color: v })} swatches={swatches} />
      <label className="block">
        <Label>Words</Label>
        <input placeholder="Your studio name" value={design.banner_title ?? ''} onChange={(e) => setD({ banner_title: e.target.value })} className={inputCls} />
      </label>
      <FontPicker label="Font" value={design.banner_font || ''} onChange={(k) => setD({ banner_font: k })} />
      <div className="flex items-end gap-4">
        <div className="min-w-0 max-w-xs flex-1">
          <ColorInput label="Color" value={design.banner_text_color || textOn(bg)} onChange={(v) => setD({ banner_text_color: v })} swatches={swatches} />
        </div>
        <div>
          <Label>Size</Label>
          <SizeBox value={design.banner_size || 26} min={14} max={48} onChange={(n) => setD({ banner_size: n })} />
        </div>
      </div>
      <div>
        <Label>Logo</Label>
        <p className="mt-1 text-xs text-ink-soft">Shows at the top of your emails. A PNG with a clear background looks best.</p>
        <div className="mt-2 flex flex-wrap items-center gap-3">
          {design.logo_url && <img src={design.logo_url} alt="" className="h-12 max-w-[160px] rounded-lg object-contain" style={{ background: bg }} />}
          <button type="button" disabled={logoBusy} onClick={() => fileRef.current?.click()} className="rounded-xl border border-white/70 bg-white/60 px-4 py-2 text-sm font-medium text-ink transition hover:border-ink disabled:opacity-60">{logoBusy ? 'Uploading...' : design.logo_url ? 'Change logo' : 'Upload logo'}</button>
          {design.logo_url && <button type="button" onClick={() => setD({ logo_url: '' })} className="text-xs font-medium text-ink-soft transition hover:text-red-700">Remove</button>}
        </div>
        <input ref={fileRef} type="file" accept="image/png,image/jpeg,image/webp" className="hidden" onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ''; if (f) onLogoFile(f) }} />
        {design.logo_url && (
          <div className="mt-4 space-y-3">
            <div>
              <Label>Logo size</Label>
              <SizeBox value={design.logo_size || 200} min={60} max={320} step={10} onChange={(n) => setD({ logo_size: n })} />
            </div>
            <label className="flex items-center gap-2 text-sm text-ink"><input type="checkbox" className="accent-twilight" checked={!!design.show_name} onChange={(e) => setD({ show_name: e.target.checked })} />Show the words under the logo</label>
          </div>
        )}
      </div>
    </div>
  )
}

export function BodyFields({ design, setD, swatches }: FieldProps) {
  return (
    <div className="space-y-4">
      <ColorInput label="Body color" value={design.body_color || '#FFFFFF'} onChange={(v) => setD({ body_color: v })} swatches={swatches} />
      <FontPicker label="Font" value={design.body_font || ''} onChange={(k) => setD({ body_font: k })} />
    </div>
  )
}
