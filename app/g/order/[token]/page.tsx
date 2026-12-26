'use client'

import { useEffect, useState } from 'react'
import { useParams } from 'next/navigation'

type FileItem = {
  id: string
  name: string
  size: number | null
  thumbUrl: string
  downloadUrl: string
  zipUrl: string
}

type OrderDownloadData = {
  galleryTitle: string
  studio: string
  buyerName: string
  isFullGallery: boolean
  expiresAt: string | null
  purchasedItems: { name: string; qty: number }[]
  files: FileItem[]
}

export default function OrderDownloadPage() {
  const params = useParams<{ token: string }>()
  const token = String(params?.token || '')
  const [data, setData] = useState<OrderDownloadData | null>(null)
  const [err, setErr] = useState<string | null>(null)
  const [loading, setLoading] = useState(true)
  const [zip, setZip] = useState<{ busy: boolean; done: number; total: number; error: string | null }>({
    busy: false,
    done: 0,
    total: 0,
    error: null,
  })

  useEffect(() => {
    if (!token) return
    let active = true
    fetch('/api/gallery/order-download/' + encodeURIComponent(token), { cache: 'no-store' })
      .then(async (res) => {
        const j = await res.json().catch(() => ({}))
        if (!active) return
        if (!res.ok) {
          setErr(j.error || 'Could not load your downloads.')
          setLoading(false)
          return
        }
        setData(j as OrderDownloadData)
        setLoading(false)
      })
      .catch(() => {
        if (!active) return
        setErr('Could not load your downloads. Please try again.')
        setLoading(false)
      })
    return () => { active = false }
  }, [token])

  async function downloadAll() {
    if (!data || data.files.length === 0 || zip.busy) return
    setZip({ busy: true, done: 0, total: data.files.length, error: null })
    try {
      const { downloadZip } = await import('client-zip')
      const safe = (data.galleryTitle || 'Photos').replace(/[\\/:*?"<>|]+/g, '').trim() || 'Photos'
      const parts: FileItem[][] = []
      let cur: FileItem[] = []
      let size = 0
      for (const f of data.files) {
        const sz = f.size ?? 10_000_000
        if (cur.length && size + sz > 500_000_000) {
          parts.push(cur)
          cur = []
          size = 0
        }
        cur.push(f)
        size += sz
      }
      if (cur.length) parts.push(cur)

      let done = 0
      async function* stream(list: FileItem[]) {
        for (const f of list) {
          const res = await fetch(f.zipUrl)
          if (!res.ok) throw new Error('One of your photos could not be downloaded. Please try again.')
          yield { name: f.name, input: res }
          done++
          setZip((z) => ({ ...z, done }))
        }
      }

      for (let i = 0; i < parts.length; i++) {
        const blob = await downloadZip(stream(parts[i])).blob()
        const href = URL.createObjectURL(blob)
        const a = document.createElement('a')
        a.href = href
        a.download = parts.length > 1 ? `${safe} (part ${i + 1} of ${parts.length}).zip` : `${safe}.zip`
        document.body.appendChild(a)
        a.click()
        a.remove()
        setTimeout(() => URL.revokeObjectURL(href), 60000)
        if (i < parts.length - 1) await new Promise((r) => setTimeout(r, 800))
      }
      setZip({ busy: false, done: data.files.length, total: data.files.length, error: null })
    } catch (e) {
      setZip((z) => ({
        ...z,
        busy: false,
        error: e instanceof Error ? e.message : 'Could not prepare your download.',
      }))
    }
  }

  return (
    <div className="min-h-[100svh] overflow-x-clip bg-[#FBF6F0] text-[#2A1F24]">
      <main className="mx-auto w-full max-w-5xl px-6 py-10">
        {loading ? (
          <div className="rounded-2xl border border-[#EADFD6] bg-[#FFFCF8] p-8 text-center text-sm text-[#6F5E64]">
            Preparing your downloads…
          </div>
        ) : err ? (
          <div className="mx-auto max-w-lg rounded-2xl border border-[#8C6B3F]/40 bg-[#FFFCF8] p-8 text-center">
            <h1 className="font-fraunces text-2xl font-semibold text-[#2A1F24]">Download link unavailable</h1>
            <p className="mt-2 text-sm text-[#6F5E64]">{err}</p>
          </div>
        ) : data ? (
          <>
            <header className="mb-8 rounded-2xl border border-[#EADFD6] bg-[#FFFCF8] p-6">
              <p className="text-xs font-semibold uppercase tracking-[0.14em] text-[#8C6B3F]">{data.studio}</p>
              <h1 className="mt-1 font-fraunces text-3xl font-semibold text-[#2A1F24]">{data.galleryTitle}</h1>
              <p className="mt-2 text-sm text-[#6F5E64]">
                Thank you for your order, {data.buyerName}. Your full-resolution digital downloads are ready below.
              </p>
              <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-[#EADFD6] pt-4">
                <div className="space-y-0.5 text-xs text-[#6F5E64]">
                  <p>
                    {data.files.length} photo{data.files.length === 1 ? '' : 's'} ready to download
                  </p>
                  {data.expiresAt && (
                    <p>
                      Link available through{' '}
                      {new Date(data.expiresAt).toLocaleDateString('en-US', {
                        month: 'long',
                        day: 'numeric',
                        year: 'numeric',
                      })}
                    </p>
                  )}
                </div>
                {data.files.length > 1 && (
                  <button
                    type="button"
                    disabled={zip.busy}
                    onClick={downloadAll}
                    className="whitespace-nowrap rounded-full bg-[#8C6B3F] px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-[#7A5C34] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#8C6B3F] disabled:opacity-50"
                  >
                    {zip.busy ? `Preparing ZIP (${zip.done}/${zip.total})…` : 'Download all as ZIP'}
                  </button>
                )}
              </div>
              {zip.error && (
                <p className="mt-3 text-sm font-medium text-[#2A1F24] underline">{zip.error}</p>
              )}
            </header>

            {data.files.length === 0 ? (
              <div className="rounded-2xl border border-[#EADFD6] bg-[#FFFCF8] p-8 text-center text-sm text-[#6F5E64]">
                No photos were found for this order. Please contact {data.studio}.
              </div>
            ) : (
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 md:grid-cols-3">
                {data.files.map((f) => (
                  <article key={f.id} className="overflow-hidden rounded-2xl border border-[#EADFD6] bg-[#FFFCF8]">
                    <div className="aspect-[4/3] w-full overflow-hidden bg-[#EADFD6]/40">
                      <img src={f.thumbUrl} alt={f.name} className="h-full w-full object-cover" loading="lazy" />
                    </div>
                    <div className="flex items-center justify-between gap-2 p-3">
                      <p className="min-w-0 truncate text-xs text-[#6F5E64]">{f.name}</p>
                      <a
                        href={f.downloadUrl}
                        className="whitespace-nowrap rounded-full bg-[#8C6B3F] px-3.5 py-1.5 text-xs font-semibold text-white transition hover:bg-[#7A5C34] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#8C6B3F]"
                      >
                        Download
                      </a>
                    </div>
                  </article>
                ))}
              </div>
            )}
          </>
        ) : null}
      </main>
    </div>
  )
}
