'use client'

import { useCallback, useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'
import { supabase } from '@/lib/supabase'
import { GallerySidebar } from '@/app/components/GallerySidebar'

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
}
type Design = Record<string, unknown> & { settings?: Record<string, unknown> }
type G = { id: string; title: string; status: string; design: Design | null; created_at: string }

const EMPTY: HP = {
  enabled: false, slug: null, password_hash: null, title: null, bio: null, website: null, email: null,
  phone: null, address: null, instagram: null, facebook: null, tiktok: null,
  show: { bio: true, social: true, website: true, email: true, phone: true, address: true },
}
const SHOW_KEYS: [string, string][] = [
  ['bio', 'Biography'], ['social', 'Social links'], ['website', 'Website'],
  ['email', 'Contact email'], ['phone', 'Phone number'], ['address', 'Business address'],
]
const card = 'rounded-2xl border border-black/10 bg-white/70 p-5'
const input = 'mt-1 w-full rounded-xl border border-black/10 bg-white px-3 py-2 text-sm text-ink outline-none'

function Toggle({ on, onChange }: { on: boolean; onChange: (v: boolean) => void }) {
  return (
    <button type="button" onClick={() => onChange(!on)} className={`h-6 w-11 shrink-0 rounded-full transition ${on ? 'bg-ink' : 'bg-black/20'}`}>
      <span className={`block h-5 w-5 rounded-full bg-white transition ${on ? 'translate-x-5' : 'translate-x-0.5'}`} />
    </button>
  )
}

export default function HomepagePage() {
  const router = useRouter()
  const [uid, setUid] = useState('')
  const [studio, setStudio] = useState('')
  const [hp, setHp] = useState<HP | null>(null)
  const [gals, setGals] = useState<G[]>([])
  const [pw, setPw] = useState('')
  const [msg, setMsg] = useState<string | null>(null)
  const [copied, setCopied] = useState(false)

  const load = useCallback(async () => {
    const sb = supabase
    if (!sb) return
    const { data: sess } = await sb.auth.getSession()
    if (!sess.session) { router.replace('/login?next=/galleries/homepage'); return }
    const id = sess.session.user.id
    setUid(id)
    const { data: prof } = await sb.from('profiles').select('studio_name, display_name').eq('id', id).maybeSingle()
    setStudio((prof?.studio_name as string | null) || (prof?.display_name as string | null) || '')
    const { data: row } = await sb.from('gallery_homepages').select('*').eq('owner_id', id).maybeSingle()
    setHp(row ? ({ ...EMPTY, ...(row as Partial<HP>), show: { ...EMPTY.show, ...((row as { show?: Record<string, boolean> }).show ?? {}) } }) : EMPTY)
    const { data: gs } = await sb.from('galleries').select('id, title, status, design, created_at').eq('owner_id', id).order('created_at', { ascending: false })
    setGals((gs ?? []) as G[])
  }, [router])

  useEffect(() => { load() }, [load])

  async function save(patch: Partial<HP>) {
    const sb = supabase
    if (!sb || !hp || !uid) return
    const next = { ...hp, ...patch }
    setHp(next)
    const row: Record<string, unknown> = { ...next, owner_id: uid }
    delete row.password_hash
    const { error } = await sb.from('gallery_homepages').upsert(row, { onConflict: 'owner_id' })
    setMsg(error ? 'Could not save. Try again.' : null)
  }

  function slugify() {
    const base = (studio || 'studio').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 30) || 'studio'
    return `${base}-${Math.random().toString(36).slice(2, 6)}`
  }

  async function setEnabled(v: boolean) {
    if (!hp) return
    await save({ enabled: v, slug: hp.slug || (v ? slugify() : null) })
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
    setHp((h) => (h ? { ...h, password_hash: remove || !pw ? null : 'set' } : h))
    setPw('')
  }

  async function toggleGallery(g: G, v: boolean) {
    const sb = supabase
    if (!sb) return
    const design: Design = { ...(g.design ?? {}), settings: { ...(g.design?.settings ?? {}), showOnSite: v } }
    setGals((all) => all.map((x) => (x.id === g.id ? { ...x, design } : x)))
    const { error } = await sb.from('galleries').update({ design }).eq('id', g.id)
    if (error) { setMsg('Could not update that gallery.'); load() }
  }

  if (!hp) {
    return (
      <div className="min-h-screen bg-paper xl:pl-60">
        <GallerySidebar active="homepage" />
        <main className="mx-auto max-w-5xl px-6 py-8"><p className="text-sm text-ink-soft">Loading…</p></main>
      </div>
    )
  }

  const url = hp.slug ? `${typeof window !== 'undefined' ? window.location.origin : ''}/studio/${hp.slug}` : ''
  const shown = gals.filter((g) => g.design?.settings?.showOnSite === true && g.status === 'published')
  const on = (k: string) => hp.show[k] !== false
  const field = (k: keyof HP, label: string, ph?: string) => (
    <label className="block text-xs font-medium text-ink-soft">
      {label}
      <input
        className={input}
        placeholder={ph}
        value={(hp[k] as string | null) ?? ''}
        onChange={(e) => setHp((h) => (h ? { ...h, [k]: e.target.value } : h))}
        onBlur={() => save({})}
      />
    </label>
  )

  return (
    <div className="min-h-screen bg-paper xl:pl-60">
      <GallerySidebar active="homepage" />
      <main className="mx-auto max-w-6xl px-6 py-8">
        <h1 className="font-fraunces text-3xl font-semibold text-ink">Homepage</h1>
        <p className="mt-1 max-w-xl text-sm text-ink-soft">A public page that shows off the galleries you choose, with your bio and contact info.</p>
        {msg && <p className="mt-4 text-sm text-red-600">{msg}</p>}

        <div className="mt-6 grid gap-6 lg:grid-cols-[minmax(0,1fr)_22rem]">
          <div className="space-y-5">
            <div className={card}>
              <div className="flex items-center justify-between gap-4">
                <div>
                  <p className="text-sm font-semibold text-ink">Homepage status</p>
                  <p className="text-xs text-ink-soft">{hp.enabled ? 'On. Anyone with the link can see it.' : 'Off. Nobody can see it.'}</p>
                </div>
                <Toggle on={hp.enabled} onChange={setEnabled} />
              </div>
              {hp.slug && (
                <div className="mt-4 flex gap-2">
                  <input readOnly value={url} className="min-w-0 flex-1 rounded-xl border border-black/10 bg-white px-3 py-2 text-sm" />
                  <button type="button" className="rounded-xl border border-black/10 bg-white px-3 text-sm" onClick={() => { navigator.clipboard?.writeText(url); setCopied(true); setTimeout(() => setCopied(false), 1500) }}>{copied ? 'Copied' : 'Copy'}</button>
                  <a href={url} target="_blank" rel="noreferrer" className="flex items-center rounded-xl border border-black/10 bg-white px-3 text-sm">View</a>
                </div>
              )}
            </div>

            <div className={card}>
              <p className="text-sm font-semibold text-ink">Password</p>
              <p className="text-xs text-ink-soft">Optional. Visitors enter it before they see the page. Galleries opened from a password page still ask for their own PIN.</p>
              {hp.password_hash && <p className="mt-2 text-xs text-ink-soft">A password is set.</p>}
              <div className="mt-3 flex gap-2">
                <input value={pw} onChange={(e) => setPw(e.target.value)} placeholder={hp.password_hash ? 'New password' : 'Add a password'} className="min-w-0 flex-1 rounded-xl border border-black/10 bg-white px-3 py-2 text-sm" />
                <button type="button" disabled={!pw} onClick={() => savePassword()} className="rounded-xl border border-black/10 bg-white px-3 text-sm disabled:opacity-40">Save</button>
                {hp.password_hash && <button type="button" onClick={() => savePassword(true)} className="rounded-xl border border-black/10 bg-white px-3 text-sm">Remove</button>}
              </div>
            </div>

            <div className={card}>
              <p className="text-sm font-semibold text-ink">About you</p>
              <div className="mt-3 space-y-3">
                {field('title', 'Page title', studio || 'Your studio name')}
                <label className="block text-xs font-medium text-ink-soft">
                  Biography
                  <textarea
                    className={`${input} h-28 resize-none`}
                    maxLength={500}
                    value={hp.bio ?? ''}
                    onChange={(e) => setHp((h) => (h ? { ...h, bio: e.target.value } : h))}
                    onBlur={() => save({})}
                  />
                  <span className="text-[11px] font-normal">{(hp.bio ?? '').length} / 500</span>
                </label>
                <div className="grid gap-3 sm:grid-cols-2">
                  {field('website', 'Website', 'https://')}
                  {field('email', 'Contact email')}
                  {field('phone', 'Phone number')}
                  {field('address', 'Business address')}
                  {field('instagram', 'Instagram link', 'https://instagram.com/')}
                  {field('facebook', 'Facebook link', 'https://facebook.com/')}
                  {field('tiktok', 'TikTok link', 'https://tiktok.com/@')}
                </div>
              </div>
              <p className="mt-4 text-xs font-medium text-ink-soft">Show on the page</p>
              <div className="mt-2 grid gap-2 sm:grid-cols-2">
                {SHOW_KEYS.map(([k, label]) => (
                  <label key={k} className="flex items-center gap-2 text-sm text-ink">
                    <input type="checkbox" checked={on(k)} onChange={(e) => save({ show: { ...hp.show, [k]: e.target.checked } })} />
                    {label}
                  </label>
                ))}
              </div>
              <p className="mt-2 text-xs text-ink-soft">Anything left blank will not appear.</p>
            </div>

            <div className={card}>
              <p className="text-sm font-semibold text-ink">Galleries on your homepage</p>
              <p className="text-xs text-ink-soft">Tick the galleries to show. Visitors open the whole gallery with no PIN, so only pick ones you are happy to make public. Only published galleries can be shown.</p>
              <div className="mt-3 divide-y divide-black/5">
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
          </div>

          <div className="lg:sticky lg:top-6 lg:self-start">
            <div className="rounded-2xl bg-black/5 p-4">
              <div className="rounded-lg bg-white p-5 text-center shadow-sm">
                <p className="text-sm font-semibold uppercase tracking-[0.12em] text-ink">{hp.title || studio || 'Your studio'}</p>
                <div className="mt-3 space-y-1 text-[11px] text-ink-soft">
                  {on('website') && hp.website && <p>{hp.website}</p>}
                  {on('email') && hp.email && <p>{hp.email}</p>}
                  {on('phone') && hp.phone && <p>{hp.phone}</p>}
                  {on('address') && hp.address && <p>{hp.address}</p>}
                  {on('bio') && hp.bio && <p className="pt-1">{hp.bio.slice(0, 120)}{hp.bio.length > 120 ? '…' : ''}</p>}
                </div>
                <div className="mt-4 grid grid-cols-3 gap-2">
                  {(shown.length ? shown.slice(0, 6).map((g) => g.title) : ['', '', '', '', '', '']).map((t, i) => (
                    <div key={i}>
                      <div className="aspect-[4/3] bg-black/10" />
                      <p className="mt-1 truncate text-[8px] uppercase tracking-wide text-ink-soft">{t}</p>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </div>
      </main>
    </div>
  )
}
