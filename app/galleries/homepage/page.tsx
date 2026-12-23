'use client'

import { useCallback, useEffect, useRef, useState } from 'react'
import { useRouter } from 'next/navigation'
import { supabase } from '@/lib/supabase'
import { DashboardHeader } from '@/app/components/DashboardHeader'
import { GallerySectionTabs } from '@/app/components/GallerySectionTabs'

type Style = {
  bg?: string
  fg?: string
  font?: 'serif' | 'sans' | 'classic'
  cols?: 2 | 3 | 4
  sort?: 'new' | 'old' | 'name'
  logo?: string
  shape?: 'landscape' | 'square' | 'portrait'
  gap?: 'tight' | 'normal' | 'roomy'
  align?: 'center' | 'left'
}
type HP = {
  enabled: boolean
  slug: string | null
  password_hash: string | null
  title: string | null
  bio: string | null
  website: string | null
  email: string | null
  phone: string | null
  address: string | null
  instagram: string | null
  facebook: string | null
  tiktok: string | null
  show: Record<string, boolean>
  style: Style
}
type Design = Record<string, unknown> & { settings?: Record<string, unknown> }
type G = { id: string; title: string; status: string; design: Design | null; created_at: string }
type Tab = 'galleries' | 'design' | 'layout' | 'about' | 'settings'

const EMPTY: HP = {
  enabled: false, slug: null, password_hash: null, title: null, bio: null, website: null, email: null,
  phone: null, address: null, instagram: null, facebook: null, tiktok: null,
  show: { bio: true, social: true, website: true, email: true, phone: true, address: true },
  style: {},
}
const TABS: [Tab, string][] = [['galleries', 'Galleries'], ['design', 'Design'], ['layout', 'Layout'], ['about', 'About'], ['settings', 'Settings']]
const SHOW_KEYS: [string, string][] = [
  ['bio', 'Biography'], ['social', 'Social links'], ['website', 'Website'],
  ['email', 'Contact email'], ['phone', 'Phone number'], ['address', 'Business address'],
]
const THEMES: [string, string, string][] = [['Cream', '#FAF7F2', '#2A1F24'], ['White', '#FFFFFF', '#111111'], ['Blush', '#F3E6E2', '#2A1F24'], ['Sage', '#E8ECE4', '#2A2A2A'], ['Black', '#111111', '#F5F5F5']]
const card = 'rounded-2xl border border-black/10 bg-white/70 p-4'
const input = 'mt-1 w-full rounded-xl border border-black/10 bg-white px-3 py-2 text-sm text-ink outline-none'
const btn = 'rounded-xl border border-black/10 bg-white px-3 py-2 text-sm'

function Toggle({ on, onChange }: { on: boolean; onChange: (v: boolean) => void }) {
  return (
    <button type="button" onClick={() => onChange(!on)} className={`h-6 w-11 shrink-0 rounded-full transition ${on ? 'bg-ink' : 'bg-black/20'}`}>
      <span className={`block h-5 w-5 rounded-full bg-white transition ${on ? 'translate-x-5' : 'translate-x-0.5'}`} />
    </button>
  )
}

export default function ShowcasePage() {
  const router = useRouter()
  const [studio, setStudio] = useState('')
  const [hp, setHp] = useState<HP | null>(null)
  const [gals, setGals] = useState<G[]>([])
  const [pw, setPw] = useState('')
  const [msg, setMsg] = useState<string | null>(null)
  const [copied, setCopied] = useState(false)
  const [tab, setTab] = useState<Tab>('galleries')
  const [loaded, setLoaded] = useState(0)
  const [device, setDevice] = useState<'desktop' | 'phone'>('desktop')
  const hpRef = useRef<HP | null>(null)
  const uidRef = useRef('')
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null)
  const frame = useRef<HTMLIFrameElement | null>(null)

  const persist = useCallback(async () => {
    const sb = supabase
    const h = hpRef.current
    if (!sb || !h || !uidRef.current) return
    const row: Record<string, unknown> = { ...h, owner_id: uidRef.current }
    delete row.password_hash
    const { error } = await sb.from('gallery_homepages').upsert(row, { onConflict: 'owner_id' })
    setMsg(error ? 'Could not save. Try again.' : null)
  }, [])

  const load = useCallback(async () => {
    const sb = supabase
    if (!sb) return
    const { data: sess } = await sb.auth.getSession()
    if (!sess.session) { router.replace('/login?next=/galleries/homepage'); return }
    const id = sess.session.user.id
    uidRef.current = id
    const { data: prof } = await sb.from('profiles').select('studio_name, display_name').eq('id', id).maybeSingle()
    const name = (prof?.studio_name as string | null) || (prof?.display_name as string | null) || ''
    setStudio(name)
    const { data: row } = await sb.from('gallery_homepages').select('*').eq('owner_id', id).maybeSingle()
    let h: HP = row
      ? { ...EMPTY, ...(row as Partial<HP>), show: { ...EMPTY.show, ...((row as { show?: Record<string, boolean> }).show ?? {}) }, style: (row as { style?: Style }).style ?? {} }
      : EMPTY
    let created = false
    if (!h.slug) {
      const base = (name || 'studio').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 30) || 'studio'
      h = { ...h, slug: `${base}-${Math.random().toString(36).slice(2, 6)}` }
      created = true
    }
    hpRef.current = h
    setHp(h)
    if (created) await persist()
    const { data: gs } = await sb.from('galleries').select('id, title, status, design, created_at').eq('owner_id', id).order('created_at', { ascending: false })
    setGals((gs ?? []) as G[])
  }, [router, persist])

  useEffect(() => { load() }, [load])

  useEffect(() => {
    const h = (e: MessageEvent) => {
      if (e.origin !== window.location.origin) return
      if ((e.data as { type?: string } | null)?.type === 'showcase-ready') setLoaded((n) => n + 1)
    }
    window.addEventListener('message', h)
    return () => window.removeEventListener('message', h)
  }, [])

  useEffect(() => {
    if (!hp) return
    const sh = (k: string) => hp.show[k] !== false
    frame.current?.contentWindow?.postMessage({
      type: 'showcase-patch',
      patch: {
        title: hp.title || studio || 'Galleries',
        bio: sh('bio') ? hp.bio : null,
        website: sh('website') ? hp.website : null,
        email: sh('email') ? hp.email : null,
        phone: sh('phone') ? hp.phone : null,
        address: sh('address') ? hp.address : null,
        social: sh('social') ? { instagram: hp.instagram, facebook: hp.facebook, tiktok: hp.tiktok } : null,
        style: hp.style,
      },
    }, window.location.origin)
  }, [hp, studio, loaded])

  function edit(patch: Partial<HP>, mode: 'now' | 'later' | 'none' = 'now') {
    const next = { ...(hpRef.current as HP), ...patch }
    hpRef.current = next
    setHp(next)
    if (mode === 'now') persist()
    else if (mode === 'later') {
      if (timer.current) clearTimeout(timer.current)
      timer.current = setTimeout(persist, 600)
    }
  }
  const refreshPreview = () => frame.current?.contentWindow?.postMessage({ type: 'showcase-refresh' }, window.location.origin)
  function setStyle(p: Partial<Style>, mode: 'now' | 'later' = 'now') {
    edit({ style: { ...(hpRef.current?.style ?? {}), ...p } }, mode)
  }

  async function uploadLogo(f: File) {
    const sb = supabase
    if (!sb || !uidRef.current) return
    const ext = (f.name.split('.').pop() || 'png').toLowerCase().replace(/[^a-z0-9]/g, '') || 'png'
    const path = `${uidRef.current}/showcase_logo_${Date.now()}.${ext}`
    const { error } = await sb.storage.from('portfolio').upload(path, f, { contentType: f.type, upsert: true })
    if (error) { setMsg('Could not upload the logo.'); return }
    const { data } = sb.storage.from('portfolio').getPublicUrl(path)
    setStyle({ logo: data.publicUrl })
  }

  async function savePassword(remove?: boolean) {
    const sb = supabase
    if (!sb) return
    const { data: sess } = await sb.auth.getSession()
    const token = sess.session?.access_token
    if (!token) return
    const res = await fetch('/api/homepage/password', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      body: JSON.stringify({ password: remove ? '' : pw }),
    })
    if (!res.ok) { setMsg('Could not save the password.'); return }
    setMsg(null)
    const has = !remove && !!pw
    if (hpRef.current) hpRef.current = { ...hpRef.current, password_hash: has ? 'set' : null }
    setHp((h) => (h ? { ...h, password_hash: has ? 'set' : null } : h))
    setPw('')
    refreshPreview()
  }

  async function toggleGallery(g: G, v: boolean) {
    const sb = supabase
    if (!sb) return
    const design: Design = { ...(g.design ?? {}), settings: { ...(g.design?.settings ?? {}), showOnSite: v } }
    setGals((all) => all.map((x) => (x.id === g.id ? { ...x, design } : x)))
    const { error } = await sb.from('galleries').update({ design }).eq('id', g.id)
    if (error) { setMsg('Could not update that gallery.'); load() } else refreshPreview()
  }

  if (!hp) {
    return (
      <div className="min-h-screen bg-paper xl:pl-60">
        <DashboardHeader active="galleries" />
        <main className="mx-auto w-full max-w-6xl px-6 py-8">
        <GallerySectionTabs /><p className="text-sm text-ink-soft">Loading…</p></main>
      </div>
    )
  }

  const st = hp.style || {}
  const bg = st.bg || '#FAF7F2'
  const fg = st.fg || '#2A1F24'
  const on = (k: string) => hp.show[k] !== false
  const url = hp.slug ? `${typeof window !== 'undefined' ? window.location.origin : ''}/studio/${hp.slug}` : ''
  const field = (k: keyof HP, label: string, ph?: string) => (
    <label className="block text-xs font-medium text-ink-soft">
      {label}
      <input
        className={input}
        placeholder={ph}
        value={(hp[k] as string | null) ?? ''}
        onChange={(e) => edit({ [k]: e.target.value } as Partial<HP>, 'none')}
        onBlur={() => persist()}
      />
    </label>
  )
  const sel = (label: string, value: string, opts: [string, string][], change: (v: string) => void) => (
    <label className="block text-xs font-medium text-ink-soft">
      {label}
      <select className={input} value={value} onChange={(e) => change(e.target.value)}>
        {opts.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
      </select>
    </label>
  )

  return (
    <div className="min-h-screen bg-paper xl:pl-60">
      <DashboardHeader active="galleries" />
      <div className="mx-auto w-full max-w-6xl px-6 pt-8"><GallerySectionTabs /></div>
      <div className="lg:grid lg:grid-cols-[22rem_minmax(0,1fr)]">
        <aside className="border-b border-black/10 px-5 py-6 lg:sticky lg:top-0 lg:h-screen lg:overflow-y-auto lg:border-b-0 lg:border-r">
          <h1 className="font-fraunces text-2xl font-semibold text-ink">Showcase</h1>
          <p className="mt-1 text-xs text-ink-soft">A public page that shows off the galleries you choose.</p>
          <div className="mt-4 flex flex-wrap gap-1.5">
            {TABS.map(([k, l]) => (
              <button key={k} type="button" onClick={() => setTab(k)} className={`rounded-full px-2.5 py-1.5 text-[11px] font-medium ${tab === k ? 'bg-ink text-white' : 'border border-black/10 bg-white/70 text-ink'}`}>{l}</button>
            ))}
          </div>
          {msg && <p className="mt-3 text-xs text-red-600">{msg}</p>}

          <div className="mt-4 space-y-4">
            {tab === 'galleries' && (
              <div className={card}>
                <p className="text-xs text-ink-soft">Tick the galleries to show. Visitors open the whole gallery with no PIN, so only pick ones you are happy to make public. Only published galleries can be shown.</p>
                <div className="mt-2 divide-y divide-black/5">
                  {gals.length === 0 && <p className="py-3 text-sm text-ink-soft">No galleries yet.</p>}
                  {gals.map((g) => (
                    <label key={g.id} className={`flex items-center gap-3 py-2.5 text-sm ${g.status === 'published' ? 'text-ink' : 'text-ink-soft opacity-60'}`}>
                      <input type="checkbox" disabled={g.status !== 'published'} checked={g.design?.settings?.showOnSite === true} onChange={(e) => toggleGallery(g, e.target.checked)} />
                      <span className="min-w-0 flex-1 truncate">{g.title}</span>
                      <span className="text-xs">{g.status === 'published' ? 'Published' : 'Draft'}</span>
                    </label>
                  ))}
                </div>
              </div>
            )}

            {tab === 'design' && (
              <div className={`${card} space-y-4`}>
                <div>
                  <p className="text-xs font-medium text-ink-soft">Logo</p>
                  <div className="mt-1 flex items-center gap-3">
                    {st.logo && (
                      <>
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img src={st.logo} alt="" className="h-10 max-w-[8rem] rounded bg-black/5 object-contain p-1" />
                      </>
                    )}
                    <label className={`cursor-pointer ${btn}`}>
                      {st.logo ? 'Replace' : 'Upload logo'}
                      <input type="file" accept="image/*" className="hidden" onChange={(e) => { const f = e.target.files?.[0]; if (f) uploadLogo(f); e.target.value = '' }} />
                    </label>
                    {st.logo && <button type="button" className="text-xs text-ink-soft underline" onClick={() => setStyle({ logo: '' })}>Remove</button>}
                  </div>
                </div>
                <div>
                  <p className="text-xs font-medium text-ink-soft">Colors</p>
                  <div className="mt-1 flex flex-wrap items-center gap-2">
                    {THEMES.map(([n, b, f]) => (
                      <button key={n} type="button" title={n} onClick={() => setStyle({ bg: b, fg: f })} className={`h-8 w-8 rounded-full border ${bg === b ? 'border-ink ring-2 ring-ink/30' : 'border-black/15'}`} style={{ background: b }} />
                    ))}
                  </div>
                  <div className="mt-2 flex gap-4">
                    <label className="flex items-center gap-1 text-xs text-ink-soft">Background <input type="color" value={bg} onChange={(e) => setStyle({ bg: e.target.value }, 'later')} /></label>
                    <label className="flex items-center gap-1 text-xs text-ink-soft">Text <input type="color" value={fg} onChange={(e) => setStyle({ fg: e.target.value }, 'later')} /></label>
                  </div>
                </div>
                {sel('Font', st.font || 'serif', [['serif', 'Serif'], ['sans', 'Sans'], ['classic', 'Classic']], (v) => setStyle({ font: v as Style['font'] }))}
              </div>
            )}

            {tab === 'layout' && (
              <div className={`${card} space-y-3`}>
                {sel('Galleries across', String(st.cols || 3), [['2', '2'], ['3', '3'], ['4', '4']], (v) => setStyle({ cols: Number(v) as Style['cols'] }))}
                {sel('Cover shape', st.shape || 'landscape', [['landscape', 'Landscape'], ['square', 'Square'], ['portrait', 'Portrait']], (v) => setStyle({ shape: v as Style['shape'] }))}
                {sel('Spacing', st.gap || 'normal', [['tight', 'Tight'], ['normal', 'Normal'], ['roomy', 'Roomy']], (v) => setStyle({ gap: v as Style['gap'] }))}
                {sel('Header', st.align || 'center', [['center', 'Centered'], ['left', 'Left'] ], (v) => setStyle({ align: v as Style['align'] }))}
                {sel('Sort order', st.sort || 'new', [['new', 'Newest first'], ['old', 'Oldest first'], ['name', 'By name']], (v) => setStyle({ sort: v as Style['sort'] }))}
              </div>
            )}

            {tab === 'about' && (
              <div className={`${card} space-y-3`}>
                {field('title', 'Page title', studio || 'Your studio name')}
                <label className="block text-xs font-medium text-ink-soft">
                  Biography
                  <textarea
                    className={`${input} h-28 resize-none`}
                    maxLength={500}
                    value={hp.bio ?? ''}
                    onChange={(e) => edit({ bio: e.target.value }, 'none')}
                    onBlur={() => persist()}
                  />
                  <span className="text-[11px] font-normal">{(hp.bio ?? '').length} / 500</span>
                </label>
                {field('website', 'Website', 'https://')}
                {field('email', 'Contact email')}
                {field('phone', 'Phone number')}
                {field('address', 'Business address')}
                {field('instagram', 'Instagram link', 'https://instagram.com/')}
                {field('facebook', 'Facebook link', 'https://facebook.com/')}
                {field('tiktok', 'TikTok link', 'https://tiktok.com/@')}
                <div>
                  <p className="text-xs font-medium text-ink-soft">Show on the page</p>
                  <div className="mt-2 grid gap-2">
                    {SHOW_KEYS.map(([k, label]) => (
                      <label key={k} className="flex items-center gap-2 text-sm text-ink">
                        <input type="checkbox" checked={on(k)} onChange={(e) => edit({ show: { ...hp.show, [k]: e.target.checked } })} />
                        {label}
                      </label>
                    ))}
                  </div>
                  <p className="mt-2 text-xs text-ink-soft">Anything left blank will not appear.</p>
                </div>
              </div>
            )}

            {tab === 'settings' && (
              <>
                <div className={card}>
                  <div className="flex items-center justify-between gap-4">
                    <div>
                      <p className="text-sm font-semibold text-ink">Showcase status</p>
                      <p className="text-xs text-ink-soft">{hp.enabled ? 'On. Anyone with the link can see it.' : 'Off. Only you can see the preview.'}</p>
                    </div>
                    <Toggle on={hp.enabled} onChange={(v) => edit({ enabled: v })} />
                  </div>
                  {hp.slug && (
                    <div className="mt-3 flex gap-2">
                      <input readOnly value={url} className="min-w-0 flex-1 rounded-xl border border-black/10 bg-white px-3 py-2 text-xs" />
                      <button type="button" className={btn} onClick={() => { navigator.clipboard?.writeText(url); setCopied(true); setTimeout(() => setCopied(false), 1500) }}>{copied ? 'Copied' : 'Copy'}</button>
                    </div>
                  )}
                </div>
                <div className={card}>
                  <p className="text-sm font-semibold text-ink">Password</p>
                  <p className="text-xs text-ink-soft">Optional. Visitors enter it before they see the page. Galleries opened from a password page still ask for their own PIN.</p>
                  {hp.password_hash && <p className="mt-2 text-xs text-ink-soft">A password is set.</p>}
                  <div className="mt-3 flex gap-2">
                    <input value={pw} onChange={(e) => setPw(e.target.value)} placeholder={hp.password_hash ? 'New password' : 'Add a password'} className="min-w-0 flex-1 rounded-xl border border-black/10 bg-white px-3 py-2 text-sm" />
                    <button type="button" disabled={!pw} onClick={() => savePassword()} className={`${btn} disabled:opacity-40`}>Save</button>
                    {hp.password_hash && <button type="button" onClick={() => savePassword(true)} className={btn}>Remove</button>}
                  </div>
                </div>
              </>
            )}
          </div>
        </aside>

        <section className="p-5 lg:p-6">
          <div className="mb-3 flex items-center justify-between gap-3">
            <div className="flex gap-1.5">
              {(['desktop', 'phone'] as const).map((d) => (
                <button key={d} type="button" onClick={() => setDevice(d)} className={`rounded-full px-3 py-1.5 text-xs font-medium ${device === d ? 'bg-ink text-white' : 'border border-black/10 bg-white/70 text-ink'}`}>{d === 'desktop' ? 'Desktop' : 'Phone'}</button>
              ))}
            </div>
            <div className="flex items-center gap-3 text-xs text-ink-soft">
              {!hp.enabled && <span>Preview only. Turn it on in Settings to go live.</span>}
              {hp.enabled && hp.slug && <a href={url} target="_blank" rel="noreferrer" className="rounded-xl border border-black/10 bg-white px-3 py-1.5 text-ink">Open page</a>}
            </div>
          </div>
          <div className="mx-auto overflow-hidden rounded-xl border border-black/10 bg-white shadow-sm" style={{ width: device === 'phone' ? 390 : '100%', height: 'calc(100vh - 6.5rem)', minHeight: 480 }}>
            {hp.slug && <iframe ref={frame} src={`/studio/${hp.slug}?preview=1`} title="Showcase preview" className="h-full w-full" />}
          </div>
        </section>
      </div>
    </div>
  )
}
