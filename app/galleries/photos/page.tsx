'use client'

import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { supabase } from '@/lib/supabase'
import { makeVersions } from '@/lib/galleryImages'
import { DashboardHeader } from '@/app/components/DashboardHeader'
import { PageHeader } from '@/app/components/PageHeader'
import { GallerySectionTabs } from '@/app/components/GallerySectionTabs'

type Ph = { id: string; storage_path: string; section: string }
type TagKey = 'hero' | 'about' | 'testimonials' | 'other'

const BASE = `${process.env.NEXT_PUBLIC_SUPABASE_URL ?? ''}/storage/v1/object/public/portfolio/`
const CARD_SHADOW = 'shadow-[0_14px_34px_-22px_rgba(90,50,60,0.42)]'
const FOCUS_RING = 'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-twilight'
const BTN_PRIMARY = `whitespace-nowrap rounded-full bg-twilight px-5 py-2.5 text-sm font-semibold text-white shadow-[0_10px_24px_-12px_rgba(90,50,60,0.5)] transition hover:opacity-90 disabled:opacity-50 ${FOCUS_RING}`
const BTN_GHOST = `whitespace-nowrap rounded-full border border-line bg-white/80 px-3.5 py-2 text-xs font-medium text-ink transition hover:border-twilight disabled:opacity-40 ${FOCUS_RING}`

const TAGS: { key: Exclude<TagKey, 'other'>; label: string }[] = [
  { key: 'hero', label: 'Hero' },
  { key: 'about', label: 'About' },
  { key: 'testimonials', label: 'Testimonials' },
]

function tagLabel(key: string): string {
  if (key === 'hero') return 'Hero'
  if (key === 'about') return 'About'
  if (key === 'testimonials') return 'Testimonials'
  return 'Other'
}

export default function WebsitePhotos() {
  const router = useRouter()
  const [uid, setUid] = useState<string | null>(null)
  const [photos, setPhotos] = useState<Ph[] | null>(null)
  const [filter, setFilter] = useState<'all' | TagKey>('all')
  const [uploadTag, setUploadTag] = useState<Exclude<TagKey, 'other'>>('hero')
  const [dragging, setDragging] = useState(false)
  const [progress, setProgress] = useState<{ done: number; total: number } | null>(null)
  const [msg, setMsg] = useState<string | null>(null)
  const [err, setErr] = useState<string | null>(null)
  const [selected, setSelected] = useState<Set<string>>(new Set())
  const [deleteIds, setDeleteIds] = useState<string[] | null>(null)
  const [busy, setBusy] = useState(false)
  const fileRef = useRef<HTMLInputElement>(null)

  const flash = useCallback((t: string) => {
    setMsg(t)
    setErr(null)
    window.setTimeout(() => setMsg((m) => (m === t ? null : m)), 2600)
  }, [])

  const load = useCallback(async () => {
    const sb = supabase
    if (!sb) return
    const { data: s } = await sb.auth.getSession()
    if (!s.session) { router.replace('/login?next=/galleries/photos'); return }
    setUid(s.session.user.id)
    const { data, error } = await sb
      .from('website_library')
      .select('id, storage_path, section')
      .eq('photographer_id', s.session.user.id)
      .order('created_at', { ascending: false })
    if (error) { setErr(error.message); setPhotos([]); return }
    setPhotos((data ?? []) as Ph[])
  }, [router])

  useEffect(() => { void load() }, [load])

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (deleteIds) setDeleteIds(null)
        else if (selected.size > 0) setSelected(new Set())
      }
    }
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [deleteIds, selected.size])

  async function upload(files: FileList | File[] | null) {
    const sb = supabase
    if (!sb || !uid || !files || files.length === 0) return
    const list = Array.from(files).filter((f) => f.type.startsWith('image/') || /\.(heic|heif)$/i.test(f.name))
    if (list.length === 0) { setErr('Please choose image files.'); return }
    setErr(null)
    let done = 0
    let failed = 0
    const queue = list.map((file, i) => ({ file, i }))
    setProgress({ done: 0, total: list.length })
    const worker = async () => {
      for (let item = queue.shift(); item; item = queue.shift()) {
        try {
          const v = await makeVersions(item.file)
          const path = `${uid}/lib_${Date.now()}_${item.i}.jpg`
          const up = await sb.storage.from('portfolio').upload(path, v.web.blob, { contentType: 'image/jpeg', upsert: true })
          if (up.error) throw up.error
          const { error } = await sb.from('website_library').insert({ photographer_id: uid, storage_path: path, section: uploadTag })
          if (error) { await sb.storage.from('portfolio').remove([path]); throw error }
        } catch {
          failed++
        }
        done++
        setProgress({ done, total: list.length })
      }
    }
    await Promise.all([worker(), worker(), worker()])
    setProgress(null)
    if (fileRef.current) fileRef.current.value = ''
    if (failed) setErr(`${failed} photo${failed === 1 ? '' : 's'} could not be uploaded.`)
    else flash(`${list.length} ${list.length === 1 ? 'photo' : 'photos'} added to ${tagLabel(uploadTag)}.`)
    await load()
  }

  function toggleSelect(id: string) {
    setSelected((prev) => {
      const next = new Set(prev)
      if (next.has(id)) next.delete(id)
      else next.add(id)
      return next
    })
  }

  async function moveSelectedTo(section: Exclude<TagKey, 'other'>) {
    const sb = supabase
    if (!sb || selected.size === 0) return
    setBusy(true)
    const ids = Array.from(selected)
    const { error } = await sb.from('website_library').update({ section }).in('id', ids)
    setBusy(false)
    if (error) { setErr(error.message); return }
    setSelected(new Set())
    flash(`Moved ${ids.length} ${ids.length === 1 ? 'photo' : 'photos'} to ${tagLabel(section)}.`)
    await load()
  }

  async function confirmDelete() {
    const sb = supabase
    if (!sb || !deleteIds || deleteIds.length === 0 || !photos) return
    setBusy(true)
    const targets = photos.filter((p) => deleteIds.includes(p.id))
    const { error } = await sb.from('website_library').delete().in('id', deleteIds)
    if (error) { setBusy(false); setErr(error.message); return }
    const paths = targets.map((p) => p.storage_path).filter(Boolean)
    for (let i = 0; i < paths.length; i += 100) {
      await sb.storage.from('portfolio').remove(paths.slice(i, i + 100))
    }
    setBusy(false)
    setDeleteIds(null)
    setSelected(new Set())
    flash(`Deleted ${targets.length} ${targets.length === 1 ? 'photo' : 'photos'}.`)
    await load()
  }

  const counts = useMemo(() => {
    const list = photos ?? []
    const c = { all: list.length, hero: 0, about: 0, testimonials: 0, other: 0 }
    for (const p of list) {
      if (p.section === 'hero') c.hero++
      else if (p.section === 'about') c.about++
      else if (p.section === 'testimonials') c.testimonials++
      else c.other++
    }
    return c
  }, [photos])

  const visible = useMemo(() => {
    const list = photos ?? []
    if (filter === 'all') return list
    if (filter === 'other') return list.filter((p) => p.section !== 'hero' && p.section !== 'about' && p.section !== 'testimonials')
    return list.filter((p) => p.section === filter)
  }, [photos, filter])

  const allVisibleSelected = visible.length > 0 && visible.every((p) => selected.has(p.id))
  const filterPills: { key: 'all' | TagKey; label: string; count: number }[] = [
    { key: 'all', label: 'All', count: counts.all },
    { key: 'hero', label: 'Hero', count: counts.hero },
    { key: 'about', label: 'About', count: counts.about },
    { key: 'testimonials', label: 'Testimonials', count: counts.testimonials },
    ...(counts.other > 0 ? [{ key: 'other' as const, label: 'Other', count: counts.other }] : []),
  ]

  return (
    <div className="min-h-[100svh] bg-paper xl:pl-60">
      <DashboardHeader active="galleries" />
      <main className="mx-auto w-full max-w-6xl px-6 py-8">
        <GallerySectionTabs />

        <PageHeader
          eyebrow="Website"
          title="Website photos"
          sub="These show up as photo choices when you design your website."
        >
          <div className="flex flex-wrap items-center gap-2">
            <Link href="/website/design" className={BTN_GHOST}>
              Open website designer
            </Link>
            <button type="button" className={BTN_PRIMARY} disabled={!!progress} onClick={() => fileRef.current?.click()}>
              + Upload photos
            </button>
          </div>
        </PageHeader>

        <input
          ref={fileRef}
          type="file"
          multiple
          accept="image/*,.heic,.heif"
          className="hidden"
          onChange={(e) => void upload(e.target.files)}
        />

        {/* Drag-and-drop upload zone */}
        <div
          onDragOver={(e) => { e.preventDefault(); setDragging(true) }}
          onDragLeave={() => setDragging(false)}
          onDrop={(e) => {
            e.preventDefault()
            setDragging(false)
            void upload(e.dataTransfer.files)
          }}
          className={`mb-6 rounded-3xl border-2 border-dashed p-5 sm:p-6 transition ${CARD_SHADOW} ${dragging ? 'border-twilight bg-twilight/10' : 'border-twilight/35 bg-white/70 backdrop-blur-xl'}`}
        >
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-start gap-3.5">
              <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-paper-deep text-twilight">
                <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" aria-hidden>
                  <path d="M12 16V4m0 0-4 4m4-4 4 4" />
                  <path d="M4 16v2a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-2" />
                </svg>
              </div>
              <div>
                <p className="font-fraunces text-lg font-semibold text-ink">
                  {dragging ? 'Drop your photos to upload' : 'Drop photos here to add to your library'}
                </p>
                <p className="mt-0.5 text-xs font-medium text-ink-soft">
                  Pick a tag below so they are easy to find in the website designer.
                </p>
                <div className="mt-3 flex flex-wrap items-center gap-1.5">
                  <span className="mr-1 text-xs font-semibold text-ink-soft">Tag as:</span>
                  {TAGS.map((t) => (
                    <button
                      key={t.key}
                      type="button"
                      onClick={() => setUploadTag(t.key)}
                      aria-pressed={uploadTag === t.key}
                      className={`whitespace-nowrap rounded-full px-3 py-1 text-xs font-semibold transition ${FOCUS_RING} ${uploadTag === t.key ? 'bg-twilight text-white' : 'border border-line bg-white text-ink-soft hover:border-twilight hover:text-ink'}`}
                    >
                      {t.label}
                    </button>
                  ))}
                </div>
              </div>
            </div>
            <button
              type="button"
              onClick={() => fileRef.current?.click()}
              disabled={!!progress}
              className={`self-start sm:self-center ${BTN_GHOST}`}
            >
              Choose files
            </button>
          </div>

          {progress && (
            <div className="mt-4">
              <div className="mb-1.5 flex items-center justify-between text-xs font-medium text-ink">
                <span>Uploading photos…</span>
                <span className="tabular-nums">{progress.done} of {progress.total}</span>
              </div>
              <div className="h-2 w-full overflow-hidden rounded-full bg-paper-deep">
                <div
                  className="h-full rounded-full bg-twilight transition-[width] duration-200"
                  style={{ width: `${Math.round((progress.done / Math.max(1, progress.total)) * 100)}%` }}
                />
              </div>
            </div>
          )}
        </div>

        {msg && (
          <div role="status" className="mb-5 inline-flex items-center gap-2 rounded-full border border-white/80 bg-white/85 px-4 py-2 text-sm font-medium text-ink shadow-[0_8px_20px_-12px_rgba(90,50,60,0.4)]">
            <svg viewBox="0 0 24 24" className="h-4 w-4 text-twilight" fill="none" stroke="currentColor" strokeWidth={2.2} strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d="m5 13 4 4L19 7" /></svg>
            {msg}
          </div>
        )}

        {err && (
          <div role="alert" className="mb-5 rounded-2xl border border-line bg-white/85 px-4 py-3 text-sm font-medium text-ink shadow-sm">
            {err}
          </div>
        )}

        {/* Filter pills & bulk actions */}
        {photos && photos.length > 0 && (
          <div className="mb-5 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex flex-wrap items-center gap-2">
              {filterPills.map((f) => {
                const active = filter === f.key
                return (
                  <button
                    key={f.key}
                    type="button"
                    aria-pressed={active}
                    onClick={() => {
                      setFilter(f.key)
                      if (f.key === 'hero' || f.key === 'about' || f.key === 'testimonials') setUploadTag(f.key)
                    }}
                    className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-full px-3.5 py-2 text-sm font-medium transition ${FOCUS_RING} ${active ? 'bg-twilight text-white shadow-[0_8px_20px_-12px_rgba(90,50,60,0.55)]' : 'border border-white/80 bg-white/75 text-ink hover:border-twilight/60'}`}
                  >
                    <span>{f.label}</span>
                    <span className={`rounded-full px-1.5 py-0.5 font-mono text-xs tabular-nums [font-variant-numeric:slashed-zero] ${active ? 'bg-white/20 text-white' : 'bg-paper-deep text-ink-soft'}`}>
                      {f.count}
                    </span>
                  </button>
                )
              })}
            </div>
            <div className="flex items-center gap-2">
              {visible.length > 0 && (
                <button
                  type="button"
                  onClick={() => {
                    if (allVisibleSelected) setSelected(new Set())
                    else setSelected(new Set(visible.map((p) => p.id)))
                  }}
                  className={BTN_GHOST}
                >
                  {allVisibleSelected ? 'Clear selection' : 'Select all'}
                </button>
              )}
            </div>
          </div>
        )}

        {/* Multi-select action bar */}
        {selected.size > 0 && (
          <div className={`mb-5 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-twilight/30 bg-white/90 px-4 py-3 backdrop-blur-xl ${CARD_SHADOW}`}>
            <span className="text-sm font-semibold text-ink tabular-nums">
              {selected.size} selected
            </span>
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-xs font-medium text-ink-soft">Move to:</span>
              {TAGS.map((t) => (
                <button key={t.key} type="button" disabled={busy} onClick={() => moveSelectedTo(t.key)} className={BTN_GHOST}>
                  {t.label}
                </button>
              ))}
              <button
                type="button"
                disabled={busy}
                onClick={() => setDeleteIds(Array.from(selected))}
                className={`whitespace-nowrap rounded-full bg-ink px-4 py-2 text-xs font-semibold text-white transition hover:opacity-90 disabled:opacity-50 ${FOCUS_RING}`}
              >
                Delete selected
              </button>
            </div>
          </div>
        )}

        {/* Grid / Empty / Loading */}
        {photos === null ? (
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5">
            {[0, 1, 2, 3, 4].map((i) => (
              <div key={i} className="aspect-[4/5] animate-pulse rounded-2xl bg-paper-deep/80" />
            ))}
          </div>
        ) : photos.length === 0 ? (
          <div className={`rounded-3xl border border-dashed border-twilight/40 bg-white/70 px-6 py-16 text-center backdrop-blur-xl ${CARD_SHADOW}`}>
            <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-paper-deep text-twilight">
              <svg viewBox="0 0 24 24" className="h-7 w-7" fill="none" stroke="currentColor" strokeWidth={1.7} strokeLinecap="round" strokeLinejoin="round" aria-hidden>
                <rect x="3" y="4" width="18" height="16" rx="3" />
                <circle cx="9" cy="10" r="1.5" />
                <path d="m21 15-4.5-4.5L7 20" />
              </svg>
            </div>
            <p className="font-fraunces text-2xl font-semibold text-ink">No website photos yet</p>
            <p className="mx-auto mt-2 max-w-md text-sm text-ink-soft">
              Upload your favorite hero shots, portraits of yourself for your About page, and client photos for Testimonials. They will be ready to pick whenever you design your site.
            </p>
            <button type="button" onClick={() => fileRef.current?.click()} className={`mt-6 ${BTN_PRIMARY}`}>
              Upload photos
            </button>
          </div>
        ) : visible.length === 0 ? (
          <div className={`rounded-2xl border border-white/80 bg-white/70 px-6 py-12 text-center ${CARD_SHADOW}`}>
            <p className="font-fraunces text-xl font-semibold text-ink">No {tagLabel(filter).toLowerCase()} photos yet</p>
            <p className="mt-1 text-sm text-ink-soft">Upload photos tagged as {tagLabel(filter)} using the drop zone above.</p>
            <button type="button" onClick={() => { setUploadTag((filter === 'other' ? 'hero' : filter) as Exclude<TagKey, 'other'>); fileRef.current?.click() }} className={`mt-4 ${BTN_GHOST}`}>
              Add {tagLabel(filter).toLowerCase()} photos
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-2 gap-3.5 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5">
            {visible.map((p) => {
              const isSel = selected.has(p.id)
              return (
                <div
                  key={p.id}
                  className={`group relative overflow-hidden rounded-2xl border bg-white/80 transition ${CARD_SHADOW} ${isSel ? 'border-twilight ring-2 ring-twilight/40' : 'border-white/85'}`}
                >
                  <button
                    type="button"
                    onClick={() => toggleSelect(p.id)}
                    aria-pressed={isSel}
                    aria-label={`${isSel ? 'Deselect' : 'Select'} ${tagLabel(p.section)} photo`}
                    className={`block w-full text-left ${FOCUS_RING}`}
                  >
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={BASE + p.storage_path} alt="" loading="lazy" className="aspect-[4/5] w-full object-cover" />
                  </button>

                  {/* Select checkbox */}
                  <button
                    type="button"
                    onClick={() => toggleSelect(p.id)}
                    aria-label={`${isSel ? 'Deselect' : 'Select'} photo`}
                    className={`absolute left-2.5 top-2.5 flex h-7 w-7 items-center justify-center rounded-full border text-xs font-semibold shadow-sm transition ${FOCUS_RING} ${isSel ? 'border-twilight bg-twilight text-white' : 'border-white/90 bg-white/85 text-transparent opacity-100 sm:opacity-0 sm:group-hover:opacity-100 sm:group-focus-within:opacity-100'}`}
                  >
                    ✓
                  </button>

                  {/* Delete single */}
                  <button
                    type="button"
                    onClick={() => setDeleteIds([p.id])}
                    aria-label="Delete photo"
                    title="Delete photo"
                    className={`absolute right-2.5 top-2.5 flex h-7 w-7 items-center justify-center rounded-full border border-white/90 bg-white/90 text-ink shadow-sm opacity-100 transition hover:bg-white sm:opacity-0 sm:group-hover:opacity-100 sm:group-focus-within:opacity-100 ${FOCUS_RING}`}
                  >
                    <svg viewBox="0 0 24 24" className="h-3.5 w-3.5" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" aria-hidden>
                      <path d="M18 6 6 18M6 6l12 12" />
                    </svg>
                  </button>

                  {/* Tag pill */}
                  <div className="pointer-events-none absolute bottom-2.5 left-2.5">
                    <span className="rounded-full border border-white/80 bg-white/90 px-2.5 py-0.5 text-xs font-semibold text-ink shadow-sm">
                      {tagLabel(p.section)}
                    </span>
                  </div>
                </div>
              )
            })}
          </div>
        )}
      </main>

      {/* Delete Confirm Modal */}
      {deleteIds && deleteIds.length > 0 && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-ink/45 p-4 backdrop-blur-sm" onClick={() => setDeleteIds(null)}>
          <div onClick={(e) => e.stopPropagation()} className="w-full max-w-md rounded-3xl border border-white/85 bg-[#FFFCF8] p-6 shadow-[0_30px_70px_-30px_rgba(90,50,60,0.55)]">
            <h2 className="font-fraunces text-xl font-semibold text-ink">
              Delete {deleteIds.length === 1 ? 'photo' : `${deleteIds.length} photos`}?
            </h2>
            <p className="mt-2 text-sm text-ink-soft">
              {deleteIds.length === 1
                ? 'This removes the photo from your website photo library.'
                : `This removes ${deleteIds.length} photos from your website photo library.`}
            </p>
            <div className="mt-5 flex justify-end gap-2">
              <button type="button" onClick={() => setDeleteIds(null)} className={BTN_GHOST}>Cancel</button>
              <button type="button" disabled={busy} onClick={confirmDelete} className={`whitespace-nowrap rounded-full bg-ink px-5 py-2.5 text-sm font-semibold text-white transition hover:opacity-90 disabled:opacity-50 ${FOCUS_RING}`}>
                {busy ? 'Deleting…' : 'Delete'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
