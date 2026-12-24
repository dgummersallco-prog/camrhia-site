'use client'

// Quick setup: three short steps (look, photos, name and headline) with the real live preview beside them.
// The older step-by-step walkthrough (CamriSetup) is kept in the code and every section design stays
// swappable in the editor afterwards.

import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import Link from 'next/link'
import { supabase } from '@/lib/supabase'
import { makeVersions } from '@/lib/galleryImages'

export type QuickStyle = { key: string; name: string; blurb: string; bg: string; text: string }
export type QuickPatch = {
  heroPhotos?: string[]
  brand?: string
  headline?: string
  subhead?: string
}

const BASE = (process.env.NEXT_PUBLIC_SUPABASE_URL ?? '') + '/storage/v1/object/public/portfolio/'
const STEP_KEY = 'camriQuickStep'
const LOOK_KEY = 'camriQuickLook'

const btnPrimary = 'inline-flex items-center justify-center whitespace-nowrap rounded-full bg-[#8C6B3F] px-6 py-2.5 text-sm font-semibold text-white transition hover:bg-[#7A5C34] disabled:opacity-50'
const btnGhost = 'inline-flex items-center justify-center whitespace-nowrap rounded-full border border-[#EADFD6] bg-[#FFFCF8] px-5 py-2.5 text-sm font-semibold text-[#2A1F24] transition hover:border-[#8C6B3F] disabled:opacity-50'
const input = 'w-full rounded-xl border border-[#EADFD6] bg-[#FFFCF8] px-4 py-2.5 text-base text-[#2A1F24] placeholder:text-[#2A1F24]/50 focus:border-[#8C6B3F]'

export default function QuickSetup({ styles, uid, token, previewBase, initialLook, initialPhotos, initialBrand, initialHeadline, initialSubhead, onLook, onPatch, onFinish, onOpenWalkthrough }: {
  styles: QuickStyle[]
  uid: string
  token: string | null
  previewBase: string
  initialLook: string | null
  initialPhotos: string[]
  initialBrand: string
  initialHeadline: string
  initialSubhead: string
  onLook: (key: string) => Promise<void>
  onPatch: (p: QuickPatch) => Promise<void>
  onFinish: () => void
  onOpenWalkthrough: () => void
}) {
  const [step, setStep] = useState<0 | 1 | 2 | 3>(() => {
    try { const v = Number(window.localStorage.getItem(STEP_KEY)); if (v >= 1 && v <= 3) return v as 1 | 2 | 3 } catch {}
    return 0
  })
  const [look, setLook] = useState<string | null>(() => {
    try { return window.localStorage.getItem(LOOK_KEY) || initialLook } catch { return initialLook }
  })
  const [photos, setPhotos] = useState<string[]>(initialPhotos)
  const [brand, setBrand] = useState(initialBrand)
  const [headline, setHeadline] = useState(initialHeadline)
  const [subhead, setSubhead] = useState(initialSubhead)
  const [lib, setLib] = useState<string[]>([])
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState<string | null>(null)
  const [device, setDevice] = useState<'desktop' | 'phone'>('desktop')
  const [frameBusy, setFrameBusy] = useState(true)
  const [showPreviewMobile, setShowPreviewMobile] = useState(false)
  const frameRef = useRef<HTMLIFrameElement>(null)
  const stageRef = useRef<HTMLDivElement>(null)
  const [stageW, setStageW] = useState(0)
  const patchRef = useRef<Record<string, unknown>>({})

  // Keep the dashboard nav bar visible on every setup step.
  useLayoutEffect(() => {
    ;(window as any).__camriStep = 0
    window.dispatchEvent(new CustomEvent('camri-step', { detail: 0 }))
    return () => { (window as any).__camriStep = -1; window.dispatchEvent(new CustomEvent('camri-step', { detail: -1 })) }
  }, [])
  useEffect(() => { try { window.localStorage.setItem(STEP_KEY, String(step)) } catch {} ; window.scrollTo({ top: 0 }) }, [step])

  useEffect(() => {
    const sb = supabase
    if (!sb) return
    ;(async () => {
      const a = await sb.from('website_library').select('storage_path').eq('photographer_id', uid).order('created_at', { ascending: false }).limit(60)
      const b = await sb.from('website_photos').select('storage_path').eq('photographer_id', uid).order('sort_order', { ascending: true }).limit(80)
      const all = [...((a.data ?? []) as { storage_path: string }[]), ...((b.data ?? []) as { storage_path: string }[])].map((x) => x.storage_path).filter(Boolean)
      setLib(Array.from(new Set(all)))
    })()
  }, [uid])

  useEffect(() => {
    const el = stageRef.current
    if (!el) return
    const ro = new ResizeObserver(() => setStageW(el.clientWidth))
    ro.observe(el)
    setStageW(el.clientWidth)
    return () => ro.disconnect()
  }, [step, showPreviewMobile])

  function sendPreview() {
    try {
      frameRef.current?.contentWindow?.postMessage({ type: 'camrhia-preview', patch: patchRef.current }, '*')
    } catch {}
  }
  useEffect(() => {
    const h = (e: MessageEvent) => { if (e.data && e.data.type === 'camrhia-preview-ready' && e.source === frameRef.current?.contentWindow) sendPreview() }
    window.addEventListener('message', h)
    return () => window.removeEventListener('message', h)
  }, [])
  async function refreshPatch() {
    const sb = supabase
    if (!sb) return
    const { data } = await sb.from('profiles').select('site_draft, site_template, site_accent, site_font_pair, site_headline, site_subhead, site_settings').eq('id', uid).single()
    if (!data) return
    const d: any = data
    const dr = (d.site_draft ?? {}) as Record<string, any>
    patchRef.current = {
      site_template: dr.site_template ?? d.site_template,
      site_accent: dr.site_accent ?? d.site_accent,
      site_font_pair: dr.site_font_pair ?? d.site_font_pair,
      site_headline: dr.site_headline ?? d.site_headline,
      site_subhead: dr.site_subhead ?? d.site_subhead,
      site_settings: dr.site_settings ?? d.site_settings,
    }
    sendPreview()
  }
  useEffect(() => { void refreshPatch() }, [])

  async function pickLook(key: string) {
    setLook(key)
    try { window.localStorage.setItem(LOOK_KEY, key) } catch {}
    setErr(null)
    try { await onLook(key); await refreshPatch() } catch (e) { setErr((e as Error)?.message ?? 'Could not apply that look. Try again.') }
  }

  async function setHero(next: string[]) {
    setPhotos(next)
    try { await onPatch({ heroPhotos: next }); await refreshPatch() } catch (e) { setErr((e as Error)?.message ?? 'Could not save that photo. Try again.') }
  }
  function togglePhoto(p: string) {
    if (photos.includes(p)) void setHero(photos.filter((x) => x !== p))
    else if (photos.length < 6) void setHero([...photos, p])
  }
  async function upload(files: FileList | null) {
    const sb = supabase
    if (!files || !files.length || !sb) return
    setBusy(true)
    setErr(null)
    const added: string[] = []
    try {
      let i = 0
      for (const f of Array.from(files)) {
        const v = await makeVersions(f)
        const path = uid + '/lib_' + Date.now() + '_' + i++ + '.jpg'
        const up = await sb.storage.from('portfolio').upload(path, v.web.blob, { contentType: 'image/jpeg', upsert: true })
        if (up.error) throw up.error
        const ins = await sb.from('website_library').insert({ photographer_id: uid, storage_path: path, section: 'hero' })
        if (ins.error) throw ins.error
        added.push(path)
      }
      setLib((l) => [...added, ...l])
      const next = [...photos, ...added].slice(0, 6)
      await setHero(next)
    } catch (e) {
      setErr((e as { message?: string })?.message ?? 'That upload did not work. Try a smaller photo.')
    } finally {
      setBusy(false)
    }
  }

  async function saveText() {
    try {
      await onPatch({ brand: brand.trim(), headline: headline.trim(), subhead: subhead.trim() })
      await refreshPatch()
    } catch (e) { setErr((e as Error)?.message ?? 'Could not save. Try again.') }
  }

  async function next() {
    if (step === 1 && !look) return
    if (step === 3) { await saveText(); try { window.localStorage.removeItem(STEP_KEY) } catch {} ; onFinish(); return }
    setStep((s) => (s + 1) as 1 | 2 | 3)
  }

  const steps = [['1', 'Your look'], ['2', 'Your photos'], ['3', 'Your name']] as const
  const deskW = 1280
  const scale = device === 'phone' ? 1 : Math.min(1, (stageW || deskW) / deskW)
  const previewSrc = token ? previewBase + '/site/' + token + '?preview=1' : null

  const preview = (
    <div className="flex h-full min-h-0 flex-col">
      <div className="mb-3 flex items-center justify-between gap-2">
        <p className="text-sm font-semibold text-[#2A1F24]">Live preview</p>
        <div className="flex rounded-full border border-[#EADFD6] bg-[#FFFCF8] p-0.5 text-sm">
          {(['desktop', 'phone'] as const).map((d) => (
            <button key={d} type="button" onClick={() => setDevice(d)} aria-pressed={device === d} className={'whitespace-nowrap rounded-full px-4 py-1.5 font-semibold transition ' + (device === d ? 'bg-[#8C6B3F] text-white' : 'text-[#2A1F24]/70 hover:text-[#2A1F24]')}>{d === 'desktop' ? 'Desktop' : 'Phone'}</button>
          ))}
        </div>
      </div>
      <div ref={stageRef} className="relative min-h-0 flex-1 overflow-hidden rounded-2xl border border-[#EADFD6] bg-[#F3EBE3]">
        {previewSrc ? (
          <div className="flex h-full justify-center">
            <iframe
              ref={frameRef}
              src={previewSrc}
              title="Live preview of your website"
              onLoad={() => { setFrameBusy(false); setTimeout(sendPreview, 200) }}
              style={device === 'phone'
                ? { width: 390, maxWidth: '100%', height: '100%', border: 0, background: '#fff' }
                : { width: deskW, height: (100 / scale) + '%', border: 0, background: '#fff', transform: 'scale(' + scale + ')', transformOrigin: 'top center', flex: 'none' }}
            />
          </div>
        ) : (
          <p className="p-8 text-center text-sm text-[#2A1F24]/70">Your website link is being set up. The preview will appear once it is ready.</p>
        )}
        {previewSrc && frameBusy && <div className="pointer-events-none absolute inset-0 flex items-center justify-center"><span className="rounded-full bg-white/90 px-4 py-2 text-sm font-semibold text-[#2A1F24]/70 shadow-sm">Loading your preview…</span></div>}
      </div>
    </div>
  )

  return (
    <div className="fixed inset-x-0 bottom-0 z-[100] overflow-y-auto overflow-x-hidden bg-[#FBF6F0] lg:overflow-hidden" style={{ top: 'var(--dash-header-h, 0px)' }}>
      <div className="mx-auto flex min-h-full w-full max-w-[1500px] flex-col px-4 py-5 md:px-8 lg:h-full">
        <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
          <ol className="flex flex-wrap items-center gap-2" aria-label="Setup steps">
            {steps.map(([n, label], i) => {
              const k = (i + 1) as 1 | 2 | 3
              const cur = step === k
              const done = step > k
              return (
                <li key={n}>
                  <button type="button" onClick={() => { if (k === 1 || look) setStep(k) }} aria-current={cur ? 'step' : undefined} className={'inline-flex items-center gap-2 whitespace-nowrap rounded-full border px-3.5 py-1.5 text-sm font-semibold transition ' + (cur ? 'border-[#8C6B3F] bg-[#FFFCF8] text-[#2A1F24]' : done ? 'border-transparent bg-[#8C6B3F]/10 text-[#2A1F24]' : 'border-[#EADFD6] bg-[#FFFCF8]/60 text-[#2A1F24]/70')}>
                    <span className={'flex h-5 w-5 items-center justify-center rounded-full text-xs font-semibold ' + (cur || done ? 'bg-[#8C6B3F] text-white' : 'bg-[#EADFD6] text-[#2A1F24]')}>{done ? '✓' : n}</span>
                    {label}
                  </button>
                </li>
              )
            })}
          </ol>
          <div className="flex items-center gap-2">
            <button type="button" onClick={() => setShowPreviewMobile((v) => !v)} className={btnGhost + ' lg:hidden'}>{showPreviewMobile ? 'Back to steps' : 'See preview'}</button>
            <Link href="/dashboard" className={btnGhost}>Save & exit</Link>
          </div>
        </div>

        {err && <p role="alert" className="mb-4 rounded-xl border border-[#8C6B3F]/40 bg-[#FFFCF8] px-4 py-3 text-sm font-semibold text-[#2A1F24]">{err}</p>}

        <div className="grid min-h-0 flex-1 gap-6 lg:grid-cols-[minmax(0,440px)_minmax(0,1fr)]">
          <div className={'min-h-0 lg:overflow-y-auto lg:pr-2 ' + (showPreviewMobile ? 'hidden lg:block' : '')}>
            {step === 0 && (
              <div className="pt-4">
                <p className="mb-2 text-sm font-semibold uppercase tracking-widest text-[#8C6B3F]">Your website</p>
                <h1 className="font-fraunces text-4xl font-semibold text-[#2A1F24]">Let&apos;s build your website</h1>
                <p className="mt-3 text-base text-[#2A1F24]/75">Three short steps: choose a look, add your photos, then add your name. Your site is built for you as you go, and you can change anything later.</p>
                <div className="mt-6 flex flex-wrap gap-3">
                  <button type="button" onClick={() => setStep(1)} className={btnPrimary}>Let&apos;s start</button>
                </div>
                <button type="button" onClick={onOpenWalkthrough} className="mt-6 text-sm font-semibold text-[#2A1F24]/70 underline underline-offset-4 hover:text-[#2A1F24]">Prefer to choose every section yourself? Open the full walkthrough</button>
              </div>
            )}

            {step === 1 && (
              <div>
                <h2 className="font-fraunces text-3xl font-semibold text-[#2A1F24]">Choose your look</h2>
                <p className="mt-2 text-sm text-[#2A1F24]/75">Pick the one that feels like you. Every section is matched to it, and you can swap any section later.</p>
                <div className="mt-5 grid grid-cols-2 gap-4">
                  {styles.map((s) => {
                    const on = look === s.key
                    return (
                      <button key={s.key} type="button" onClick={() => { void pickLook(s.key) }} aria-pressed={on} className="text-left">
                        <div className={'relative overflow-hidden rounded-xl border-2 bg-[#FFFCF8] ' + (on ? 'border-[#8C6B3F] ring-2 ring-[#8C6B3F]/30' : 'border-[#EADFD6] hover:border-[#8C6B3F]/60')}>
                          {/* eslint-disable-next-line @next/next/no-img-element */}
                          <img src={'/layouts/' + s.key + '.png'} alt="" className="aspect-[4/3] w-full object-cover object-top" onError={(e) => { e.currentTarget.style.visibility = 'hidden' }} />
                          {on && <span className="absolute right-2 top-2 rounded-full bg-[#8C6B3F] px-2.5 py-1 text-xs font-semibold text-white">Selected</span>}
                        </div>
                        <p className="mt-2 text-sm font-semibold text-[#2A1F24]">{s.name}</p>
                        <p className="text-sm text-[#2A1F24]/70">{s.blurb}</p>
                      </button>
                    )
                  })}
                </div>
              </div>
            )}

            {step === 2 && (
              <div>
                <h2 className="font-fraunces text-3xl font-semibold text-[#2A1F24]">Add your photos</h2>
                <p className="mt-2 text-sm text-[#2A1F24]/75">Choose up to 6 photos for the top of your home page. Your first pick is the main one. You can skip this and add photos later.</p>
                <label className={btnPrimary + ' mt-5 cursor-pointer'}>
                  <input type="file" accept="image/*" multiple className="sr-only" onChange={(e) => { void upload(e.target.files); e.target.value = '' }} />
                  {busy ? 'Uploading…' : 'Upload photos'}
                </label>
                {photos.length > 0 && <p className="mt-4 text-sm font-semibold text-[#2A1F24]">{photos.length} chosen for your home page</p>}
                {lib.length === 0 && !busy ? (
                  <p className="mt-5 rounded-xl border border-dashed border-[#EADFD6] bg-[#FFFCF8] p-6 text-center text-sm text-[#2A1F24]/70">No photos yet. Upload a few of your favorites to see them on your site.</p>
                ) : (
                  <div className="mt-5 grid grid-cols-3 gap-2">
                    {lib.map((p) => {
                      const i = photos.indexOf(p)
                      return (
                        <button key={p} type="button" onClick={() => togglePhoto(p)} aria-pressed={i >= 0} aria-label={i >= 0 ? 'Remove photo from home page' : 'Use photo on home page'} className={'relative aspect-square overflow-hidden rounded-lg border-2 ' + (i >= 0 ? 'border-[#8C6B3F]' : 'border-transparent')}>
                          {/* eslint-disable-next-line @next/next/no-img-element */}
                          <img src={BASE + p} alt="" className="h-full w-full object-cover" />
                          {i >= 0 && <span className="absolute left-1.5 top-1.5 flex h-6 w-6 items-center justify-center rounded-full bg-[#8C6B3F] text-xs font-semibold text-white">{i + 1}</span>}
                        </button>
                      )
                    })}
                  </div>
                )}
              </div>
            )}

            {step === 3 && (
              <div>
                <h2 className="font-fraunces text-3xl font-semibold text-[#2A1F24]">Add your name and headline</h2>
                <p className="mt-2 text-sm text-[#2A1F24]/75">This is what visitors read first, and what shows in your menu.</p>
                <div className="mt-5 space-y-4">
                  <label className="block">
                    <span className="mb-1.5 block text-sm font-semibold text-[#2A1F24]">Business name</span>
                    <input value={brand} onChange={(e) => setBrand(e.target.value)} onBlur={() => { void saveText() }} placeholder="Your studio name" className={input} />
                  </label>
                  <label className="block">
                    <span className="mb-1.5 block text-sm font-semibold text-[#2A1F24]">Headline</span>
                    <input value={headline} onChange={(e) => setHeadline(e.target.value)} onBlur={() => { void saveText() }} placeholder="Wedding photography in your city" className={input} />
                  </label>
                  <label className="block">
                    <span className="mb-1.5 block text-sm font-semibold text-[#2A1F24]">Short line under the headline <span className="font-medium text-[#2A1F24]/60">(optional)</span></span>
                    <input value={subhead} onChange={(e) => setSubhead(e.target.value)} onBlur={() => { void saveText() }} placeholder="Now booking 2027 weddings" className={input} />
                  </label>
                </div>
              </div>
            )}

            {step > 0 && (
              <div className="mt-8 flex flex-wrap items-center gap-3 border-t border-[#EADFD6] pt-5">
                <button type="button" onClick={() => setStep((s) => (s - 1) as 0 | 1 | 2)} className={btnGhost}>Back</button>
                <button type="button" onClick={() => { void next() }} disabled={(step === 1 && !look) || busy} className={btnPrimary}>{step === 3 ? 'Open my website editor' : 'Continue'}</button>
                {step === 1 && !look && <p className="text-sm text-[#2A1F24]/70">Choose a look to continue.</p>}
              </div>
            )}
          </div>

          <div className={'min-h-[70svh] lg:min-h-0 ' + (showPreviewMobile ? '' : 'hidden lg:block')}>
            {preview}
          </div>
        </div>
      </div>
    </div>
  )
}

