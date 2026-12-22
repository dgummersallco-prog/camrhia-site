'use client'

import { useEffect, useState } from 'react'
import { useParams } from 'next/navigation'
import Link from 'next/link'

type Item = { title: string; token: string; cover: string | null; date: string }

export default function CollectionPage() {
  const { slug } = useParams<{ slug: string }>()
  const [data, setData] = useState<{ name: string; galleries: Item[] } | 'missing' | null>(null)

  useEffect(() => {
    fetch(`/api/collection?slug=${encodeURIComponent(String(slug))}`)
      .then(async (r) => { if (!r.ok) { setData('missing'); return } setData(await r.json()) })
      .catch(() => setData('missing'))
  }, [slug])

  if (data === null) return <div className="min-h-screen bg-[#FAF7F2]" />
  if (data === 'missing') {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#FAF7F2] px-6 text-center">
        <p className="text-sm text-neutral-600">This page isn&apos;t available.</p>
      </div>
    )
  }
  return (
    <div className="min-h-screen bg-[#FAF7F2] text-[#2A1F24]">
      <main className="mx-auto max-w-6xl px-6 py-16">
        <h1 className="text-center font-fraunces text-4xl font-semibold">{data.name}</h1>
        {data.galleries.length === 0 ? (
          <p className="mt-12 text-center text-sm text-neutral-500">No galleries yet.</p>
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
