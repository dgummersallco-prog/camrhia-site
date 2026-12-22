'use client'

import { useCallback, useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'
import { supabase } from '@/lib/supabase'
import { GallerySidebar } from '@/app/components/GallerySidebar'

type Row = { id: string; title: string; status: string; collection: string | null; created_at: string; gallery_photos: { count: number }[] | null }

export default function CollectionsPage() {
  const router = useRouter()
  const [rows, setRows] = useState<Row[] | null>(null)
  const [extra, setExtra] = useState<string[]>([])
  const [active, setActive] = useState('')
  const [name, setName] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [cols, setCols] = useState<{ name: string; slug: string; is_public: boolean }[]>([])

  const load = useCallback(async () => {
    const sb = supabase
    if (!sb) return
    const { data: sess } = await sb.auth.getSession()
    if (!sess.session) { router.replace('/login?next=/galleries/collections'); return }
    const { data, error: e } = await sb
      .from('galleries')
      .select('id, title, status, collection, created_at, gallery_photos(count)')
      .order('created_at', { ascending: false })
    if (e) { setError(e.message); return }
    setRows((data ?? []) as unknown as Row[])
    const { data: cs } = await sb.from('gallery_collections').select('name, slug, is_public')
    setCols((cs ?? []) as { name: string; slug: string; is_public: boolean }[])
  }, [router])
  useEffect(() => { load() }, [load])

  const names = Array.from(new Set([...(rows ?? []).map((g) => g.collection).filter((x): x is string => !!x), ...extra])).sort()
  const countOf = (c: string) => (rows ?? []).filter((g) => g.collection === c).length

  function addCollection(e: React.FormEvent) {
    e.preventDefault()
    const n = name.trim()
    if (!n) return
    if (!names.includes(n)) setExtra((x) => [...x, n])
    setActive(n)
    setName('')
  }

  async function toggle(g: Row) {
    const sb = supabase
    if (!sb || !active) return
    const next = g.collection === active ? null : active
    setRows((list) => (list ?? []).map((x) => (x.id === g.id ? { ...x, collection: next } : x)))
    const { error: e } = await sb.from('galleries').update({ collection: next }).eq('id', g.id)
    if (e) { setError(e.message); load() }
  }

  const curCol = cols.find((c) => c.name === active)
  async function setPublic(on: boolean) {
    const sb = supabase
    if (!sb || !active) return
    const { data: u } = await sb.auth.getUser()
    const uid = u.user?.id
    if (!uid) return
    const cur = cols.find((c) => c.name === active)
    const r = cur
      ? await sb.from('gallery_collections').update({ is_public: on }).eq('owner_id', uid).eq('name', active)
      : await sb.from('gallery_collections').insert({
          owner_id: uid,
          name: active,
          slug: (active.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 40) || 'collection') + '-' + Math.random().toString(36).slice(2, 6),
          is_public: on,
        })
    if (r.error) { setError(r.error.message); return }
    await load()
  }

  return (
    <div className="min-h-screen bg-paper xl:pl-60">
      <GallerySidebar active="collections" />
      <main className="mx-auto max-w-5xl px-6 py-8">
        <h1 className="font-fraunces text-3xl font-semibold text-ink">Collections</h1>
        <p className="mt-1 max-w-xl text-sm text-ink-soft">Group galleries together, like Fall 2026 Seniors or Weddings. A gallery can be in one collection.</p>
        {error && <p className="mt-4 text-sm text-red-600">{error}</p>}

        {rows === null ? (
          <p className="mt-8 text-sm text-ink-soft">Loading…</p>
        ) : (
          <div className="mt-6 grid gap-6 md:grid-cols-[16rem_minmax(0,1fr)]">
            <div>
              <form onSubmit={addCollection} className="flex gap-2">
                <input
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="New collection"
                  className="min-w-0 flex-1 rounded-xl border border-line bg-white/60 px-3 py-2 text-sm text-ink placeholder:text-ink-soft/50 focus:border-twilight focus:outline-none"
                />
                <button type="submit" disabled={!name.trim()} className="rounded-xl bg-twilight px-3 py-2 text-sm font-medium text-white disabled:opacity-50">Add</button>
              </form>
              <div className="mt-4 space-y-2">
                {names.length === 0 && <p className="text-sm text-ink-soft">No collections yet. Make one above.</p>}
                {names.map((c) => (
                  <button
                    key={c}
                    onClick={() => setActive(c)}
                    className={`flex w-full items-center justify-between rounded-xl border px-4 py-2.5 text-left text-sm transition ${active === c ? 'border-twilight bg-white text-ink' : 'border-line bg-white/60 text-ink hover:bg-white'}`}
                  >
                    <span className="truncate">{c}</span>
                    <span className="ml-2 text-xs text-ink-soft">{countOf(c)}</span>
                  </button>
                ))}
              </div>
            </div>

            <div>
              {!active ? (
                <p className="rounded-2xl border border-dashed border-line bg-white/60 px-6 py-12 text-center text-sm text-ink-soft">Pick or make a collection, then tick the galleries that belong in it.</p>
              ) : (
                <>
                  <p className="mb-3 font-fraunces text-xl text-ink">{active}</p>
                  <div className="mb-5 rounded-2xl border border-line bg-white/70 p-4">
                    <div className="flex items-start justify-between gap-4">
                      <div className="min-w-0">
                        <p className="text-sm font-medium text-ink">Public page</p>
                        <p className="mt-0.5 text-xs text-ink-soft">A live page that lists this collection&apos;s published galleries. Each gallery keeps its own PIN.</p>
                      </div>
                      <button type="button" role="switch" aria-checked={!!curCol?.is_public} onClick={() => void setPublic(!curCol?.is_public)} className={`relative h-6 w-11 shrink-0 rounded-full transition ${curCol?.is_public ? 'bg-twilight' : 'bg-line'}`}>
                        <span className={`absolute top-0.5 h-5 w-5 rounded-full bg-white shadow transition-all ${curCol?.is_public ? 'left-[22px]' : 'left-0.5'}`} />
                      </button>
                    </div>
                    {curCol?.is_public && (
                      <div className="mt-3 flex items-center gap-2">
                        <input readOnly value={`${typeof window !== 'undefined' ? window.location.origin : ''}/collection/${curCol.slug}`} onFocus={(e) => e.currentTarget.select()} className="min-w-0 flex-1 rounded-xl border border-line bg-paper px-3 py-2 text-xs text-ink" />
                        <button type="button" className="rounded-xl border border-line bg-white px-3 py-2 text-xs text-ink hover:border-twilight" onClick={() => navigator.clipboard?.writeText(`${window.location.origin}/collection/${curCol.slug}`)}>Copy</button>
                        <a href={`/collection/${curCol.slug}`} target="_blank" rel="noreferrer" className="rounded-xl border border-line bg-white px-3 py-2 text-xs text-ink hover:border-twilight">View</a>
                      </div>
                    )}
                  </div>
                  <div className="space-y-2">
                    {rows.map((g) => {
                      const inIt = g.collection === active
                      const n = g.gallery_photos?.[0]?.count ?? 0
                      return (
                        <button
                          key={g.id}
                          onClick={() => void toggle(g)}
                          className={`flex w-full items-center gap-3 rounded-xl border px-4 py-3 text-left text-sm transition ${inIt ? 'border-twilight bg-white' : 'border-line bg-white/60 hover:bg-white'}`}
                        >
                          <span className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-md border text-xs ${inIt ? 'border-twilight bg-twilight text-white' : 'border-line text-transparent'}`}>✓</span>
                          <span className="min-w-0 flex-1 truncate text-ink">{g.title}</span>
                          <span className="text-xs text-ink-soft">{g.status === 'published' ? 'Published' : 'Draft'} · {n} {n === 1 ? 'photo' : 'photos'}</span>
                          {g.collection && !inIt && <span className="text-xs text-ink-soft">In {g.collection}</span>}
                        </button>
                      )
                    })}
                  </div>
                </>
              )}
            </div>
          </div>
        )}
      </main>
    </div>
  )
}
