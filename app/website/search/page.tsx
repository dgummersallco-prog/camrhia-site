'use client'

import { useEffect, useMemo, useState } from 'react'
import type { ReactNode } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { supabase } from '@/lib/supabase'
import { DashboardHeader } from '@/app/components/DashboardHeader'
import { PageHeader } from '@/app/components/PageHeader'
import { SubTabs } from '@/app/components/SubTabs'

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
const card = 'rounded-2xl border border-line bg-card p-6'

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
      {rows.map(([label, n]) => (
        <li key={label} className="text-sm">
          <div className="flex items-center justify-between gap-3">
            <span className="min-w-0 truncate text-ink">{label}</span>
            <span className="shrink-0 text-ink-soft">{n}</span>
          </div>
          <div className="mt-1 h-1.5 rounded-full bg-black/5"><div className="h-1.5 rounded-full bg-twilight" style={{ width: Math.max(4, Math.round((n / top) * 100)) + '%' }} /></div>
        </li>
      ))}
    </ul>
  )
}

export default function WebsiteSearchPage() {
  const router = useRouter()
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
      if (!u.user) { router.replace('/login'); return }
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
  }, [router])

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
    if (galleries) items.push({ key: 'photos', title: 'Photos on your site', done: galleries.photos > 0, note: galleries.photos > 0 ? galleries.photos + ' photos, each with a description added for you' : 'Photos help Google understand your work, and we describe each one for you.', href: '/website/galleries', action: 'Add photos' })
    items.push({ key: 'domain', title: 'Your own domain', done: domain != null && st === 'active', note: domain ? (st === 'active' ? domain : 'Connecting. Finish the last steps to go live.') : 'Your own address builds search strength that belongs to you.', href: '/website/domain', action: domain ? 'Finish setup' : 'Connect a domain' })
  }
  const doneCount = items.filter((i) => i.done).length

  return (
    <div className="min-h-screen bg-paper xl:pl-60">
      <DashboardHeader active="website" />
      <SubTabs group="website" active="search" floating />
      <main className="mx-auto max-w-6xl px-6 pb-12 pt-12">
        <PageHeader eyebrow="Marketing" title="Search" sub="What Google can see on your site, and who is visiting." help="search" />
        {!prof ? (
          <p className="text-sm text-ink-soft">{msg ?? 'Loading…'}</p>
        ) : (
          <div className="space-y-6">
            <section className={card}>
              <div className="flex flex-wrap items-end justify-between gap-3">
                <div>
                  <h2 className="font-fraunces text-2xl text-ink">Help Google find you</h2>
                  <p className="mt-1 text-sm text-ink-soft">A few quick things that make a difference. Each one takes a minute or two.</p>
                </div>
                <p className="text-sm text-twilight">{doneCount} of {items.length} done</p>
              </div>
              <div className="mt-3 h-1.5 rounded-full bg-black/5"><div className="h-1.5 rounded-full bg-twilight transition-all" style={{ width: Math.round((doneCount / Math.max(items.length, 1)) * 100) + '%' }} /></div>
              <ul className="mt-4 divide-y divide-line">
                {items.map((it) => (
                  <li key={it.key} className="flex items-center gap-4 py-4">
                    <span className={'flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-sm ' + (it.done ? 'bg-twilight text-white' : 'border border-line text-transparent')}>✓</span>
                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-medium text-ink">{it.title}</p>
                      <p className="mt-0.5 text-sm text-ink-soft">{it.note}</p>
                    </div>
                    {!it.done && <Link href={it.href} className="shrink-0 rounded-full bg-twilight px-4 py-2 text-sm font-medium text-white transition hover:opacity-90">{it.action}</Link>}
                  </li>
                ))}
              </ul>
              <div className="mt-4 rounded-xl bg-black/[0.03] p-4 text-sm text-ink-soft">
                <p className="font-medium text-ink">Camrhia already does these for you</p>
                <p className="mt-1">Page titles and descriptions, a description on every photo, local business details once your city is added, and a sitemap once your own domain is connected.</p>
                <p className="mt-3">One more you can do yourself: a free Google Business Profile helps you show up on maps. Set it up at business.google.com.</p>
              </div>
            </section>

            <section className={card}>
              <div className="flex flex-wrap items-center justify-between gap-3">
                <h2 className="font-fraunces text-2xl text-ink">Visitors</h2>
                <div className="flex gap-1">
                  {[7, 30].map((n) => (
                    <button key={n} type="button" onClick={() => setDays(n as 7 | 30)} className={'rounded-full border px-3 py-1 text-xs ' + (days === n ? 'border-twilight text-twilight' : 'border-line text-ink-soft')}>{n} days</button>
                  ))}
                </div>
              </div>
              {visits === null ? (
                <p className="mt-4 text-sm text-ink-soft">Loading…</p>
              ) : shown.length === 0 ? (
                <p className="mt-4 text-sm text-ink-soft">No visits yet. Visits show up here as people open your site, counting from the day this was turned on.</p>
              ) : (
                <>
                  <div className="mt-5 grid gap-4 sm:grid-cols-3">
                    <div className="rounded-xl border border-line p-4"><p className="text-xs uppercase tracking-wider text-ink-soft">Page views</p><p className="mt-1 font-fraunces text-3xl text-ink">{shown.length}</p></div>
                    <div className="rounded-xl border border-line p-4"><p className="text-xs uppercase tracking-wider text-ink-soft">Visitors</p><p className="mt-1 font-fraunces text-3xl text-ink">{visitors}</p></div>
                    <div className="rounded-xl border border-line p-4"><p className="text-xs uppercase tracking-wider text-ink-soft">From search engines</p><p className="mt-1 font-fraunces text-3xl text-ink">{fromSearch}</p></div>
                  </div>
                  <div className="mt-6 flex h-24 items-end gap-[2px]">
                    {byDay.map((d, i) => (
                      <div key={i} title={d.label + ': ' + d.n} className="flex-1 rounded-t bg-twilight/70" style={{ height: Math.max(2, Math.round((d.n / maxDay) * 100)) + '%' }} />
                    ))}
                  </div>
                  <div className="mt-6 grid gap-8 md:grid-cols-3">
                    <div><p className="font-mono text-xs uppercase tracking-widest text-ink-soft/60">Where they came from</p><Bars rows={sources} empty="Nothing yet." /></div>
                    <div><p className="font-mono text-xs uppercase tracking-widest text-ink-soft/60">Most viewed pages</p><Bars rows={pages} empty="Nothing yet." /></div>
                    <div><p className="font-mono text-xs uppercase tracking-widest text-ink-soft/60">Devices</p><Bars rows={devices} empty="Nothing yet." /></div>
                  </div>
                </>
              )}
              <p className="mt-5 text-xs text-ink-soft">Your own visits to your live site are counted too. The preview inside the designer is not.</p>
            </section>
          </div>
        )}
      </main>
    </div>
  )
}
