'use client'

import { useEffect, useMemo, useState } from 'react'
import type { ReactNode } from 'react'
import Link from 'next/link'
import { supabase } from '@/lib/supabase'

type Prof = {
  studio_name: string | null
  service_city: string | null
  service_state: string | null
  slug: string | null
  public_token: string | null
  site_headline: string | null
  custom_domain: string | null
  custom_domain_status: string | null
}
type Visit = { path: string; source: string; device: string; visitor: string | null; created_at: string }

const SEARCH_SOURCES = ['google', 'bing', 'duckduckgo', 'yahoo', 'ecosia', 'brave']
const card = 'rounded-3xl border border-black/10 bg-gradient-to-b from-white/90 to-white/50 p-6 shadow-[0_10px_40px_-18px_rgba(42,31,36,0.25)]'
const label = 'font-mono text-xs uppercase tracking-widest text-ink-soft/60'

function tally<T>(items: T[], key: (x: T) => string): [string, number][] {
  const m = new Map<string, number>()
  for (const it of items) { const k = key(it); m.set(k, (m.get(k) ?? 0) + 1) }
  return Array.from(m.entries()).sort((a, b) => b[1] - a[1])
}

function Bars({ rows, empty }: { rows: [string, number][]; empty: string }) {
  if (rows.length === 0) return <p className="mt-3 text-sm text-ink-soft">{empty}</p>
  const top = rows[0][1]
  return (
    <ul className="mt-3 space-y-2">
      {rows.map(([name, n]) => (
        <li key={name} className="text-sm">
          <div className="flex items-center justify-between gap-3">
            <span className="min-w-0 truncate text-ink">{name}</span>
            <span className="shrink-0 text-ink-soft">{n}</span>
          </div>
          <div className="mt-1 h-1.5 rounded-full bg-black/5"><div className="h-1.5 rounded-full bg-twilight" style={{ width: Math.max(4, Math.round((n / top) * 100)) + '%' }} /></div>
        </li>
      ))}
    </ul>
  )
}

export default function SearchPanel() {
  const [prof, setProf] = useState<Prof | null>(null)
  const [bio, setBio] = useState<string | null>(null)
  const [galleries, setGalleries] = useState<{ n: number; photos: number } | null>(null)
  const [visits, setVisits] = useState<Visit[] | null>(null)
  const [days, setDays] = useState<7 | 30>(30)
  const [msg, setMsg] = useState<string | null>('Loading…')

  useEffect(() => {
    let off = false
    ;(async () => {
      const sb = supabase
      if (!sb) { setMsg('Not available right now.'); return }
      const { data: u } = await sb.auth.getUser()
      if (!u.user) { setMsg(null); return }
      const { data: p } = await sb.from('profiles').select('studio_name, service_city, service_state, slug, public_token, site_headline, custom_domain, custom_domain_status').eq('id', u.user.id).single()
      if (off) return
      if (!p) { setMsg('We could not load your profile.'); return }
      setProf(p as Prof)
      setMsg(null)
      const b = await sb.from('profiles').select('bio').eq('id', u.user.id).single()
      if (!off && !b.error) setBio((((b.data as any)?.bio as string | null) ?? '') as string)
      const token = (p as Prof).public_token
      if (token) {
        const { data: pub } = await sb.rpc('get_public_profile', { p_token: token })
        const gs = ((((pub as any)?.site_galleries) ?? []) as any[])
        if (!off) setGalleries({ n: gs.length, photos: gs.reduce((a: number, g: any) => a + (Array.isArray(g?.photos) ? g.photos.length : 0), 0) })
      }
      const since = new Date(Date.now() - 30 * 86400000).toISOString()
      const { data: v } = await sb.from('site_visits').select('path, source, device, visitor, created_at').gte('created_at', since).order('created_at', { ascending: false }).limit(5000)
      if (!off) setVisits((v ?? []) as Visit[])
    })()
    return () => { off = true }
  }, [])

  const shown = useMemo(() => {
    const cut = Date.now() - days * 86400000
    return (visits ?? []).filter((v) => new Date(v.created_at).getTime() >= cut)
  }, [visits, days])
  const visitors = useMemo(() => new Set(shown.map((v) => v.visitor).filter(Boolean)).size, [shown])
  const fromSearch = useMemo(() => shown.filter((v) => SEARCH_SOURCES.some((s) => v.source.includes(s))).length, [shown])
  const sources = useMemo(() => tally(shown, (v) => v.source || 'direct').slice(0, 8), [shown])
  const pages = useMemo(() => tally(shown, (v) => (v.path === '/' || !v.path ? 'Home' : v.path)).slice(0, 8), [shown])
  const devices = useMemo(() => tally(shown, (v) => v.device || 'desktop'), [shown])
  const byDay = useMemo(() => {
    const out: { label: string; n: number }[] = []
    for (let i = days - 1; i >= 0; i--) {
      const d = new Date(); d.setHours(0, 0, 0, 0); d.setDate(d.getDate() - i)
      const next = new Date(d); next.setDate(next.getDate() + 1)
      const n = shown.filter((v) => { const t = new Date(v.created_at).getTime(); return t >= d.getTime() && t < next.getTime() }).length
      out.push({ label: d.toLocaleDateString(undefined, { month: 'short', day: 'numeric' }), n })
    }
    return out
  }, [shown, days])
  const maxDay = Math.max(1, ...byDay.map((d) => d.n))

  type Item = { key: string; title: string; note: ReactNode; done: boolean; href: string; action: string }
  let items: Item[] = []
  if (prof) {
    const words = bio ? bio.trim().split(/\s+/).filter(Boolean).length : 0
    const domain = prof.custom_domain
    const st = prof.custom_domain_status
    items.push({ key: 'city', title: 'Your city', done: !!prof.service_city, note: prof.service_city ? [prof.service_city, prof.service_state].filter(Boolean).join(', ') : 'Google shows your site to people searching near you.', href: '/portfolio', action: 'Add city' })
    if (bio !== null) items.push({ key: 'about', title: 'About text', done: words > 0, note: words > 0 ? words + ' words' : 'A few sentences about you gives Google something to read.', href: '/portfolio', action: 'Write it' })
    if (galleries) items.push({ key: 'photos', title: 'Photos', done: galleries.photos > 0, note: galleries.photos > 0 ? galleries.photos + ' photos, each described for you' : 'Photos help Google understand your work. We describe each one.', href: '/website/galleries', action: 'Add photos' })
    items.push({ key: 'domain', title: 'Your own domain', done: domain != null && st === 'active', note: domain ? (st === 'active' ? domain : 'Connecting. Finish the last steps to go live.') : 'Your own address builds search strength that belongs to you.', href: '/website/domain', action: domain ? 'Finish setup' : 'Connect a domain' })
  }
  const doneCount = items.filter((i) => i.done).length

  if (!prof) return msg ? <p className="text-sm text-ink-soft">{msg}</p> : null

  const handled: [string, string][] = [
    ['Page titles', 'Every page gets a title and description built from your studio name and city.'],
    ['Photo descriptions', 'Every gallery photo gets a description that Google can read.'],
    ['Local details', 'Your business name, city and area, so Google knows where you work.'],
    ['Sitemap', 'A map of your pages for Google, once your own domain is connected.'],
  ]

  return (
    <div className="space-y-16">
      <section>
        <span className="mb-4 block h-px w-10 bg-twilight" />
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <h2 className="font-fraunces text-3xl text-ink">Your visitors</h2>
            <p className="mt-1 text-sm text-ink-soft">Counted from the day this was turned on. Your own visits to your live site count too. The designer preview does not.</p>
          </div>
          <div className="inline-flex rounded-full border border-black/10 bg-white/70 p-1">
            {[7, 30].map((n) => (
              <button key={n} type="button" onClick={() => setDays(n as 7 | 30)} className={'rounded-full px-4 py-1.5 text-xs transition ' + (days === n ? 'bg-twilight text-white' : 'text-ink-soft hover:text-ink')}>{n} days</button>
            ))}
          </div>
        </div>
        <div className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-3">
          {([['Page views', shown.length], ['Visitors', visitors], ['From search engines', fromSearch]] as [string, number][]).map(([t, n]) => (
            <div key={t} className={card + ' py-8 text-center'}>
              <p className="font-fraunces text-6xl text-ink">{n}</p>
              <p className="mt-3 text-sm text-ink-soft">{t}</p>
            </div>
          ))}
        </div>
        {visits === null ? (
          <p className="mt-4 text-sm text-ink-soft">Loading…</p>
        ) : shown.length === 0 ? (
          <div className="mt-4 rounded-3xl border border-dashed border-black/15 bg-white/40 p-10 text-center">
            <p className="font-fraunces text-2xl text-ink">Waiting for your first visitor</p>
            <p className="mx-auto mt-2 max-w-xl text-sm text-ink-soft">Share your site link and the numbers fill in here: where people came from, which pages they viewed, and what device they used.</p>
          </div>
        ) : (
          <>
            <div className={card + ' mt-4'}>
              <p className={label}>Views per day</p>
              <div className="mt-4 flex h-24 items-end gap-[2px]">
                {byDay.map((d, i) => (
                  <div key={i} title={d.label + ': ' + d.n} className="flex-1 rounded-t bg-twilight/70" style={{ height: Math.max(2, Math.round((d.n / maxDay) * 100)) + '%' }} />
                ))}
              </div>
            </div>
            <div className="mt-4 grid gap-4 md:grid-cols-3">
              <div className={card}><p className={label}>Where they came from</p><Bars rows={sources} empty="Nothing yet." /></div>
              <div className={card}><p className={label}>Most viewed pages</p><Bars rows={pages} empty="Nothing yet." /></div>
              <div className={card}><p className={label}>Devices</p><Bars rows={devices} empty="Nothing yet." /></div>
            </div>
          </>
        )}
      </section>

      <section>
        <span className="mb-4 block h-px w-10 bg-twilight" />
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <h2 className="font-fraunces text-3xl text-ink">Show up on Google</h2>
            <p className="mt-1 text-sm text-ink-soft">A few things that help people find you. Each one takes a minute or two.</p>
          </div>
          <p className="text-sm text-twilight">{doneCount} of {items.length} done</p>
        </div>
        <div className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {items.map((it, i) => (
            <div key={it.key} className={card + ' flex flex-col items-center py-8 text-center' + (it.done ? ' !border-twilight/40' : '')}>
              <span className={'flex h-14 w-14 items-center justify-center rounded-full text-xl font-semibold ring-8 ' + (it.done ? 'bg-twilight text-white ring-twilight/15' : 'border-2 border-twilight text-twilight ring-twilight/5')}>{it.done ? '✓' : i + 1}</span>
              <p className="mt-5 font-fraunces text-2xl text-ink">{it.title}</p>
              <p className="mt-2 flex-1 text-sm text-ink-soft">{it.note}</p>
              {it.done ? (
                <p className="mt-5 text-sm text-twilight">Done</p>
              ) : (
                <Link href={it.href} className="mt-5 rounded-full bg-twilight px-6 py-2.5 text-sm font-medium text-white shadow-[0_10px_24px_-10px_rgba(42,31,36,0.5)] transition hover:opacity-90">{it.action}</Link>
              )}
            </div>
          ))}
        </div>
      </section>

      <section>
        <span className="mb-4 block h-px w-10 bg-twilight" />
        <p className={label}>We handle these for you</p>
        <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {handled.map(([t, d]) => (
            <div key={t} className={card}>
              <span className="flex h-9 w-9 items-center justify-center rounded-full bg-twilight/15 text-sm text-twilight">✓</span>
              <p className="mt-4 font-fraunces text-xl text-ink">{t}</p>
              <p className="mt-2 text-sm text-ink-soft">{d}</p>
            </div>
          ))}
        </div>
        <div className={card + ' mt-4 flex flex-wrap items-center justify-between gap-4'}>
          <div>
            <p className="font-fraunces text-xl text-ink">Google Business Profile</p>
            <p className="mt-1 text-sm text-ink-soft">Free, and it puts you on Google Maps. Takes about ten minutes.</p>
          </div>
          <a href="https://business.google.com" target="_blank" rel="noopener noreferrer" className="shrink-0 rounded-full border border-black/15 bg-white px-6 py-2.5 text-sm text-ink transition hover:bg-black/5">Open Google Business Profile</a>
        </div>
      </section>
    </div>
  )
}
