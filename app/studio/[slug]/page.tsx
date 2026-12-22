'use client'

import { useCallback, useEffect, useState } from 'react'
import { useParams } from 'next/navigation'
import Link from 'next/link'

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
    const res = await fetch('/api/homepage', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ slug: String(slug), password: use || undefined }),
    }).catch(() => null)
    if (!res) { setState('missing'); return }
    const j = await res.json().catch(() => ({}))
    if (res.ok) {
      try { if (use) sessionStorage.setItem(`hp_${slug}`, use) } catch {}
      setData(j as Data)
      setState('ready')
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

  const links = data.social ? ([['Instagram', data.social.instagram], ['Facebook', data.social.facebook], ['TikTok', data.social.tiktok]] as [string, string | null][]).filter(([, u]) => !!u) : []
  const site = data.website ? (/^https?:\/\//i.test(data.website) ? data.website : `https://${data.website}`) : null

  return (
    <div className="min-h-screen bg-[#FAF7F2] text-[#2A1F24]">
      <main className="mx-auto max-w-6xl px-6 py-16">
        <header className="text-center">
          <h1 className="font-fraunces text-4xl font-semibold">{data.title}</h1>
          {data.bio && <p className="mx-auto mt-5 max-w-xl whitespace-pre-line text-sm leading-relaxed text-neutral-700">{data.bio}</p>}
          <div className="mt-5 flex flex-wrap justify-center gap-x-5 gap-y-1 text-xs text-neutral-600">
            {site && <a href={site} target="_blank" rel="noreferrer" className="underline-offset-2 hover:underline">{data.website}</a>}
            {data.email && <a href={`mailto:${data.email}`} className="underline-offset-2 hover:underline">{data.email}</a>}
            {data.phone && <a href={`tel:${data.phone}`} className="underline-offset-2 hover:underline">{data.phone}</a>}
            {data.address && <span>{data.address}</span>}
          </div>
          {links.length > 0 && (
            <div className="mt-3 flex justify-center gap-4 text-xs">
              {links.map(([label, u]) => (
                <a key={label} href={u as string} target="_blank" rel="noreferrer" className="font-medium underline-offset-2 hover:underline">{label}</a>
              ))}
            </div>
          )}
        </header>

        {data.galleries.length === 0 ? (
          <p className="mt-16 text-center text-sm text-neutral-500">No galleries yet.</p>
        ) : (
          <div className="mt-14 grid grid-cols-2 gap-x-6 gap-y-12 sm:grid-cols-3 lg:grid-cols-4">
            {data.galleries.map((g) => (
              <Link key={g.token} href={`/g/${g.token}?c=${encodeURIComponent(String(slug))}`} className="group block text-center">
                <div className="aspect-[4/3] overflow-hidden bg-[#EDE6DC]">
                  {g.cover && (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={g.cover} alt="" loading="lazy" className="h-full w-full object-cover transition duration-500 group-hover:scale-[1.03]" />
                  )}
                </div>
                <p className="mt-4 text-xs font-semibold uppercase tracking-[0.18em]">{g.title}</p>
                <p className="mt-1 text-[10px] uppercase tracking-[0.18em] text-neutral-500">{new Date(g.date).toLocaleDateString(undefined, { month: 'long', day: 'numeric', year: 'numeric' })}</p>
              </Link>
            ))}
          </div>
        )}
      </main>
      <footer className="pb-10 text-center text-xs text-neutral-500">Delivered with Camrhia</footer>
    </div>
  )
}
