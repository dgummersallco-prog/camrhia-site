'use client'

import { useEffect, useState } from 'react'
import { supabaseAdmin as supabase } from '@/lib/supabaseAdmin'

type SM = {
  visitors: number; views: number; cta_clicks: number; cta_visitors: number
  pages: { path: string; views: number; visitors: number }[]
  sources: { source: string; visitors: number }[]
  devices: { device: string; visitors: number }[]
  daily: { day: string; visitors: number }[]
}

function Card({ label, value, sub }: { label: string; value: string; sub?: string }) {
  return (
    <div className="rounded-2xl border border-line bg-card p-6">
      <p className="mb-3 font-mono text-xs uppercase tracking-widest text-ink-soft/60">{label}</p>
      <p className="mb-1.5 font-fraunces text-3xl font-semibold leading-none text-ink">{value}</p>
      {sub && <p className="text-xs text-ink-soft">{sub}</p>}
    </div>
  )
}

function Heading({ children }: { children: React.ReactNode }) {
  return <h2 className="mb-4 mt-10 font-mono text-xs uppercase tracking-widest text-ink-soft/50">{children}</h2>
}

function List({ rows }: { rows: { name: string; n: number; sub?: string }[] }) {
  const max = Math.max(1, ...rows.map((r) => r.n))
  if (rows.length === 0) return <p className="rounded-2xl border border-line bg-card p-6 text-sm text-ink-soft">Nothing yet.</p>
  return (
    <div className="space-y-2 rounded-2xl border border-line bg-card p-6">
      {rows.map((r) => (
        <div key={r.name}>
          <div className="flex justify-between gap-3 text-sm text-ink"><span className="truncate">{r.name}</span><span className="shrink-0 text-ink-soft">{r.n}{r.sub ? ` · ${r.sub}` : ''}</span></div>
          <div className="mt-1 h-1.5 rounded-full bg-black/5"><div className="h-1.5 rounded-full bg-twilight" style={{ width: Math.max(3, (r.n / max) * 100) + '%' }} /></div>
        </div>
      ))}
    </div>
  )
}

export default function SiteMetrics() {
  const [days, setDays] = useState(30)
  const [m, setM] = useState<SM | null>(null)
  const [err, setErr] = useState<string | null>(null)

  useEffect(() => {
    let live = true
    async function load() {
      if (!supabase) return
      setErr(null)
      const { data, error } = await supabase.rpc('site_metrics', { p_days: days })
      if (!live) return
      if (error) { setErr(error.message); return }
      setM(data as SM)
    }
    load()
    return () => { live = false }
  }, [days])

  const rate = m && m.visitors > 0 ? ((m.cta_visitors / m.visitors) * 100).toFixed(1) + '%' : '—'
  const dmax = m ? Math.max(1, ...m.daily.map((d) => d.visitors)) : 1

  return (
    <div>
      <div className="mb-2 flex gap-2">
        {[7, 30, 90].map((d) => (
          <button key={d} type="button" onClick={() => setDays(d)} className={'rounded-full border px-4 py-1.5 text-sm transition ' + (days === d ? 'border-twilight bg-twilight text-white' : 'border-line bg-white/60 text-ink hover:border-twilight')}>Last {d} days</button>
        ))}
      </div>
      {err && <p className="mt-4 text-sm text-red-600">{err}</p>}
      {!m && !err && <p className="mt-6 text-sm text-ink-soft">Loading…</p>}
      {m && (
        <>
          <Heading>Traffic</Heading>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 md:grid-cols-4">
            <Card label="Visitors" value={m.visitors.toLocaleString()} sub="different people" />
            <Card label="Page views" value={m.views.toLocaleString()} sub="pages opened" />
            <Card label="Clicked Try free" value={m.cta_visitors.toLocaleString()} sub="visitors who tapped it" />
            <Card label="Visit to trial click" value={rate} sub="of all visitors" />
          </div>
          <Heading>Visitors per day</Heading>
          <div className="flex h-32 items-end gap-1 rounded-2xl border border-line bg-card p-4">
            {m.daily.length === 0 ? <p className="text-sm text-ink-soft">Nothing yet.</p> : m.daily.map((d) => (
              <div key={d.day} title={`${d.day}: ${d.visitors}`} className="flex-1 rounded-t bg-twilight/70" style={{ height: Math.max(4, (d.visitors / dmax) * 100) + '%' }} />
            ))}
          </div>
          <Heading>Top pages</Heading>
          <List rows={m.pages.map((p) => ({ name: p.path, n: p.views, sub: p.visitors + ' people' }))} />
          <Heading>Where visitors come from</Heading>
          <List rows={m.sources.map((s) => ({ name: s.source, n: s.visitors }))} />
          <Heading>Devices</Heading>
          <List rows={m.devices.map((d) => ({ name: d.device, n: d.visitors }))} />
        </>
      )}
    </div>
  )
}
