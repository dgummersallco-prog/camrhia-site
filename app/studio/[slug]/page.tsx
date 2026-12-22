'use client'

import { useCallback, useEffect, useState } from 'react'
import { useParams } from 'next/navigation'
import Link from 'next/link'
import { supabase } from '@/lib/supabase'

type Item = { title: string; token: string; cover: string | null; date: string }
type Data = {
  title: string
  bio: string | null
  website: string | null
  email: string | null
  phone: string | null
  address: string | null
  social: { instagram: string | null; facebook: string | null; tiktok: string | null } | null
  galleries: Item[]
  style?: { bg?: string; fg?: string; font?: string; cols?: number; sort?: string; logo?: string; shape?: string; gap?: string; align?: string }
}

export default function StudioPage() {
  const { slug } = useParams<{ slug: string }>()
  const [data, setData] = useState<Data | null>(null)
  const [state, setState] = useState<'loading' | 'ready' | 'missing' | 'password'>('loading')
  const [title, setTitle] = useState('')
  const [pw, setPw] = useState('')
  const [err, setErr] = useState('')

  const load = useCallback(async (password?: string) => {
    let stored = ''
    try { stored = sessionStorage.getItem(`hp_${slug}`) ?? '' } catch {}
    const use = password ?? stored
    let bearer = ''
    if (new URLSearchParams(window.location.search).get('preview') === '1') {
      try { const { data: ss } = (await supabase?.auth.getSession()) ?? { data: null }; bearer = ss?.session?.access_token ?? '' } catch {}
    }
    const res = await fetch('/api/homepage', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', ...(bearer ? { Authorization: `Bearer ${bearer}` } : {}) },
      body: JSON.stringify({ slug: String(slug), password: use || undefined, preview: bearer ? true : undefined }),
    }).catch(() => null)
    if (!res) { setState('missing'); return }
    const j = await res.json().catch(() => ({}))
    if (res.ok) {
      try { if (use) sessionStorage.setItem(`hp_${slug}`, use) } catch {}
      setData(j as Data)
      setState('ready')
      if (bearer && window.parent !== window) window.parent.postMessage({ type: 'showcase-ready' }, window.location.origin)
      return
    }
    if (res.status === 401 && j.needsPassword) {
      setTitle(j.title || '')
      setErr(password ? j.error || 'Wrong password' : '')
      setState('password')
      return
    }
    setState('missing')
  }, [slug])

  useEffect(() => { load() }, [load])

  useEffect(() => {
    if (new URLSearchParams(window.location.search).get('preview') !== '1') return
    const h = (e: MessageEvent) => {
      if (e.origin !== window.location.origin) return
      const m = e.data as { type?: string; patch?: Partial<Data> } | null
      if (m?.type === 'showcase-patch' && m.patch) setData((d) => (d ? { ...d, ...m.patch } : d))
      else if (m?.type === 'showcase-refresh') load()
    }
    window.addEventListener('message', h)
    return () => window.removeEventListener('message', h)
  }, [load])

  if (state === 'loading') return <div className="min-h-screen bg-[#FAF7F2]" />
  if (state === 'missing') {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#FAF7F2] px-6 text-center">
        <p className="text-sm text-neutral-600">This page isn&apos;t available.</p>
      </div>
    )
  }
  if (state === 'password' || !data) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#FAF7F2] px-6 text-[#2A1F24]">
        <form onSubmit={(e) => { e.preventDefault(); load(pw) }} className="w-full max-w-xs text-center">
          <h1 className="font-fraunces text-2xl font-semibold">{title}</h1>
          <p className="mt-2 text-sm text-neutral-600">Enter the password to view this page.</p>
          <input type="password" value={pw} onChange={(e) => setPw(e.target.value)} className="mt-5 w-full rounded-lg border border-black/15 bg-white px-3 py-2 text-sm outline-none" />
          {err && <p className="mt-2 text-xs text-red-600">{err}</p>}
          <button type="submit" className="mt-4 w-full rounded-lg bg-[#2A1F24] px-3 py-2 text-sm font-medium text-white">View</button>
        </form>
      </div>
    )
  }

  const stl = data.style ?? {}
  const bg = stl.bg || '#FAF7F2'
  const fg = stl.fg || '#2A1F24'
  const left = stl.align === 'left'
  const fontCls = stl.font === 'sans' ? 'font-sans' : stl.font === 'classic' ? '' : 'font-fraunces'
  const fontStyle = stl.font === 'classic' ? { fontFamily: 'Georgia, serif' } : undefined
  const colCls = stl.cols === 2 ? 'grid-cols-1 sm:grid-cols-2' : stl.cols === 4 ? 'grid-cols-2 sm:grid-cols-3 lg:grid-cols-4' : 'grid-cols-2 sm:grid-cols-3'
  const gapCls = stl.gap === 'tight' ? 'gap-x-3 gap-y-6' : stl.gap === 'roomy' ? 'gap-x-10 gap-y-16' : 'gap-x-6 gap-y-12'
  const shapeCls = stl.shape === 'square' ? 'aspect-square' : stl.shape === 'portrait' ? 'aspect-[3/4]' : 'aspect-[4/3]'
  const links = data.social ? ([['Instagram', data.social.instagram], ['Facebook', data.social.facebook], ['TikTok', data.social.tiktok]] as [string, string | null][]).filter(([, u]) => !!u) : []
  const site = data.website ? (/^https?:\/\//i.test(data.website) ? data.website : `https://${data.website}`) : null
  const just = left ? 'justify-start' : 'justify-center'
  const sorted = [...data.galleries].sort((a, b) => (stl.sort === 'name' ? a.title.localeCompare(b.title) : stl.sort === 'old' ? +new Date(a.date) - +new Date(b.date) : +new Date(b.date) - +new Date(a.date)))

  return (
    <div className="min-h-screen" style={{ background: bg, color: fg }}>
      <main className="mx-auto max-w-6xl px-6 py-16">
        <header className={left ? 'text-left' : 'text-center'}>
          {stl.logo ? (
            <>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={stl.logo} alt={data.title} className={`${left ? '' : 'mx-auto '}max-h-20 object-contain`} />
            </>
          ) : (
            <h1 className={`${fontCls} text-4xl font-semibold`} style={fontStyle}>{data.title}</h1>
          )}
          {data.bio && <p className={`${left ? '' : 'mx-auto '}mt-5 max-w-xl whitespace-pre-line text-sm leading-relaxed opacity-80`}>{data.bio}</p>}
          <div className={`mt-5 flex flex-wrap ${just} gap-x-5 gap-y-1 text-xs opacity-70`}>
            {site && <a href={site} target="_blank" rel="noreferrer" className="underline-offset-2 hover:underline">{data.website}</a>}
            {data.email && <a href={`mailto:${data.email}`} className="underline-offset-2 hover:underline">{data.email}</a>}
            {data.phone && <a href={`tel:${data.phone}`} className="underline-offset-2 hover:underline">{data.phone}</a>}
            {data.address && <span>{data.address}</span>}
          </div>
          {links.length > 0 && (
            <div className={`mt-3 flex ${just} gap-4 text-xs`}>
              {links.map(([label, u]) => (
                <a key={label} href={u as string} target="_blank" rel="noreferrer" className="font-medium underline-offset-2 hover:underline">{label}</a>
              ))}
            </div>
          )}
        </header>

        {data.galleries.length === 0 ? (
          <p className="mt-16 text-center text-sm opacity-60">No galleries yet.</p>
        ) : (
          <div className={`mt-14 grid ${gapCls} ${colCls}`}>
            {sorted.map((g) => (
              <Link key={g.token} href={`/g/${g.token}?c=${encodeURIComponent(String(slug))}`} className="group block text-center">
                <div className={`${shapeCls} overflow-hidden`} style={{ background: 'rgba(128,128,128,0.15)' }}>
                  {g.cover && (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={g.cover} alt="" loading="lazy" className="h-full w-full object-cover transition duration-500 group-hover:scale-[1.03]" />
                  )}
                </div>
                <p className="mt-4 text-xs font-semibold uppercase tracking-[0.18em]">{g.title}</p>
                <p className="mt-1 text-[10px] uppercase tracking-[0.18em] opacity-60">{new Date(g.date).toLocaleDateString(undefined, { month: 'long', day: 'numeric', year: 'numeric' })}</p>
              </Link>
            ))}
          </div>
        )}
      </main>
      <footer className="pb-10 text-center text-xs opacity-60">Delivered with Camrhia</footer>
    </div>
  )
}
