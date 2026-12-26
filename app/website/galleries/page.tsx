'use client'

import { Select } from '@/app/components/Select'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import Link from 'next/link'
import { useRouter, usePathname } from 'next/navigation'
import { supabase } from '@/lib/supabase'
import { makeVersions } from '@/lib/galleryImages'
import { phCountFor } from '@/lib/phGalleryNames'
import {
  WEBSITE_GALLERY_CATEGORIES,
  getGalleryCategories,
  getHiddenGalleryIds,
  saveWebsiteGalleryMeta,
} from '@/lib/siteGallerySettings'
import { DashboardHeader } from '@/app/components/DashboardHeader'
import { PageHeader } from '@/app/components/PageHeader'

type Gal = { id: string; title: string; cover_photo_id: string | null; sort_order: number; source_gallery_id: string | null }
type Client = { id: string; title: string; count: number; cover_path: string | null; cover_photo_id: string | null }
type Sec = { id: string; gallery_id: string; title: string; sort_order: number }
type Ph = { id: string; gallery_id: string; section_id: string | null; storage_path: string; sort_order: number }

const BASE = `${process.env.NEXT_PUBLIC_SUPABASE_URL ?? ''}/storage/v1/object/public/portfolio/`
const COVER_BASE = `${process.env.NEXT_PUBLIC_SUPABASE_URL ?? ''}/storage/v1/object/public/gallery-covers/`
const MAX_PER_GALLERY = 50
const CARD_SHADOW = 'shadow-[0_14px_34px_-22px_rgba(90,50,60,0.42)]'
const FOCUS_RING = 'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-twilight'
const BTN_PRIMARY = `whitespace-nowrap rounded-full bg-twilight px-5 py-2.5 text-sm font-semibold text-white shadow-[0_10px_24px_-12px_rgba(90,50,60,0.5)] transition hover:opacity-90 disabled:opacity-50 ${FOCUS_RING}`
const BTN_GHOST = `whitespace-nowrap rounded-full border border-line bg-white/80 px-3.5 py-2 text-xs font-medium text-ink transition hover:border-twilight disabled:opacity-40 ${FOCUS_RING}`
const INPUT = `w-full rounded-2xl border border-line bg-white px-4 py-2.5 text-sm text-ink placeholder:text-ink-soft/60 focus:border-twilight ${FOCUS_RING}`

export default function WebsiteGalleries() {
  const [backHref, setBackHref] = useState('/website')
  useEffect(() => {
    try {
      const b = new URLSearchParams(window.location.search).get('back') || ''
      if (b.startsWith('/website')) setBackHref(b)
    } catch { /* ignore */ }
  }, [])
  const router = useRouter()
  const embedded = (usePathname() ?? '').startsWith('/galleries')

  const [uid, setUid] = useState<string | null>(null)
  const [loading, setLoading] = useState(true)
  const [gals, setGals] = useState<Gal[]>([])
  const [secs, setSecs] = useState<Sec[]>([])
  const [photos, setPhotos] = useState<Ph[]>([])
  const [clients, setClients] = useState<Client[]>([])
  const [clientThumbs, setClientThumbs] = useState<Record<string, string>>({})
  const [hiddenIds, setHiddenIds] = useState<Set<string>>(new Set())
  const [categories, setCategories] = useState<Record<string, string>>({})
  const [pageCount, setPageCount] = useState(12)

  // Create form state
  const [showNew, setShowNew] = useState(false)
  const [newTitle, setNewTitle] = useState('')
  const [newCategory, setNewCategory] = useState('')
  const [newSourceId, setNewSourceId] = useState('')
  const [creating, setCreating] = useState(false)

  // Active editor modal/panel
  const [activeGalId, setActiveGalId] = useState<string | null>(null)
  const [newSec, setNewSec] = useState('')
  const [editTitle, setEditTitle] = useState('')
  const [editCat, setEditCat] = useState('')

  // Drag state
  const [dragGalId, setDragGalId] = useState<string | null>(null)
  const [dragOverGalId, setDragOverGalId] = useState<string | null>(null)
  const [dragPhotoId, setDragPhotoId] = useState<string | null>(null)

  // Confirm delete modal
  const [deleteTarget, setDeleteTarget] = useState<Gal | null>(null)
  const [deleteBusy, setDeleteBusy] = useState(false)
  const [deleteSecTarget, setDeleteSecTarget] = useState<Sec | null>(null)

  // Client photo picker modal
  const [picker, setPicker] = useState<{ g: Gal; cid: string | null; items: { id: string; web_path: string | null; url: string }[]; sel: string[]; busy: boolean } | null>(null)

  const [progress, setProgress] = useState<string | null>(null)
  const [msg, setMsg] = useState<string | null>(null)
  const [err, setErr] = useState<string | null>(null)
  const [busyToggle, setBusyToggle] = useState<string | null>(null)
  const fileDropRef = useRef<HTMLInputElement>(null)

  const flash = useCallback((t: string) => {
    setMsg(t)
    setErr(null)
    window.setTimeout(() => setMsg((m) => (m === t ? null : m)), 2400)
  }, [])

  const load = useCallback(async () => {
    const sb = supabase
    if (!sb) return
    const { data: sess } = await sb.auth.getSession()
    if (!sess.session) {
      router.replace('/login?next=' + encodeURIComponent(embedded ? '/galleries/site' : '/website/galleries'))
      return
    }
    const id = sess.session.user.id
    setUid(id)

    const [pfRes, gRes, sRes, pRes, cgRes] = await Promise.all([
      sb.from('profiles').select('site_settings').eq('id', id).single(),
      sb.from('website_galleries').select('id, title, cover_photo_id, sort_order, source_gallery_id').eq('photographer_id', id).order('sort_order', { ascending: true }),
      sb.from('website_sections').select('id, gallery_id, title, sort_order').eq('photographer_id', id).order('sort_order', { ascending: true }),
      sb.from('website_photos').select('id, gallery_id, section_id, storage_path, sort_order').eq('photographer_id', id).order('sort_order', { ascending: true }),
      sb.from('galleries').select('id, title, cover_path, cover_photo_id, gallery_photos(count)').eq('owner_id', id).order('created_at', { ascending: false }),
    ])

    const ss = (pfRes.data?.site_settings ?? {}) as Record<string, any>
    setPageCount(phCountFor(String(ss?.galindex?.layout ?? '')))
    setHiddenIds(getHiddenGalleryIds(ss))
    setCategories(getGalleryCategories(ss))

    const galList = (gRes.data ?? []) as Gal[]
    setGals(galList)
    setSecs((sRes.data ?? []) as Sec[])
    setPhotos((pRes.data ?? []) as Ph[])

    const clientList: Client[] = ((cgRes.data ?? []) as any[]).map((c) => ({
      id: String(c.id),
      title: String(c.title ?? 'Untitled'),
      count: c.gallery_photos?.[0]?.count ?? 0,
      cover_path: (c.cover_path ?? null) as string | null,
      cover_photo_id: (c.cover_photo_id ?? null) as string | null,
    }))
    setClients(clientList)

    // Batch-fetch first thumbnails for linked client galleries that don't have a public cover_path.
    const linkedIds = Array.from(new Set(
      galList
        .map((g) => g.source_gallery_id)
        .filter((x): x is string => !!x)
        .filter((cid) => !clientList.find((c) => c.id === cid)?.cover_path),
    ))
    if (linkedIds.length > 0) {
      const { data: gpRows } = await sb
        .from('galleries')
        .select('id, gallery_photos(id, thumb_path, sort_order)')
        .in('id', linkedIds)
        .order('sort_order', { referencedTable: 'gallery_photos', ascending: true })
        .limit(1, { referencedTable: 'gallery_photos' })
      const pathByCid: Record<string, string> = {}
      for (const r of (gpRows ?? []) as { id: string; gallery_photos?: { thumb_path: string | null }[] }[]) {
        const tp = r.gallery_photos?.[0]?.thumb_path
        if (tp) pathByCid[String(r.id)] = tp
      }
      const paths = Object.values(pathByCid)
      if (paths.length > 0) {
        const { data: signed } = await sb.storage.from('galleries').createSignedUrls(paths, 3600)
        const urlOf = new Map((signed ?? []).map((x) => [x.path ?? '', x.signedUrl] as const))
        const out: Record<string, string> = {}
        for (const [cid, pth] of Object.entries(pathByCid)) {
          const u = urlOf.get(pth)
          if (u) out[cid] = u
        }
        setClientThumbs(out)
      }
    }

    setLoading(false)
  }, [router, embedded])

  useEffect(() => { void load() }, [load])

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (picker) setPicker(null)
        else if (deleteTarget) setDeleteTarget(null)
        else if (deleteSecTarget) setDeleteSecTarget(null)
        else if (activeGalId) setActiveGalId(null)
      }
    }
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [picker, deleteTarget, deleteSecTarget, activeGalId])

  const activeGal = useMemo(() => gals.find((g) => g.id === activeGalId) ?? null, [gals, activeGalId])

  useEffect(() => {
    if (!activeGal) return
    setEditTitle(activeGal.title)
    setEditCat(categories[activeGal.id] ?? '')
    setNewSec('')
  }, [activeGal, categories])

  async function createGallery(e: React.FormEvent) {
    e.preventDefault()
    const sb = supabase
    if (!sb || !uid || !newTitle.trim()) return
    setCreating(true)
    setErr(null)
    const { data, error } = await sb
      .from('website_galleries')
      .insert({
        photographer_id: uid,
        title: newTitle.trim(),
        sort_order: gals.length,
        ...(newSourceId ? { source_gallery_id: newSourceId } : {}),
      })
      .select('id')
      .single()
    if (error || !data) {
      setCreating(false)
      setErr(error?.message ?? 'Could not create gallery.')
      return
    }
    if (newCategory.trim()) {
      const nextCats = { ...categories, [data.id]: newCategory.trim() }
      const res = await saveWebsiteGalleryMeta(sb, uid, { galCategories: nextCats })
      if (!res.error) setCategories(nextCats)
    }
    setNewTitle('')
    setNewCategory('')
    setNewSourceId('')
    setShowNew(false)
    setCreating(false)
    flash('Website gallery created.')
    await load()
    if (!newSourceId) setActiveGalId(data.id)
  }

  async function saveActiveDetails() {
    const sb = supabase
    if (!sb || !uid || !activeGal) return
    const t = editTitle.trim()
    if (t && t !== activeGal.title) {
      const { error } = await sb.from('website_galleries').update({ title: t }).eq('id', activeGal.id)
      if (error) { setErr(error.message); return }
    }
    const nextCats = { ...categories }
    if (editCat.trim()) nextCats[activeGal.id] = editCat.trim()
    else delete nextCats[activeGal.id]
    const meta = await saveWebsiteGalleryMeta(sb, uid, { galCategories: nextCats })
    if (meta.error) { setErr(meta.error); return }
    setCategories(nextCats)
    flash('Saved.')
    await load()
  }

  async function toggleVisible(g: Gal) {
    const sb = supabase
    if (!sb || !uid) return
    setBusyToggle(g.id)
    setErr(null)
    const next = new Set(hiddenIds)
    const nowHidden = !next.has(g.id)
    if (nowHidden) next.add(g.id)
    else next.delete(g.id)
    setHiddenIds(next)
    const res = await saveWebsiteGalleryMeta(sb, uid, { hiddenGalleries: Array.from(next) })
    setBusyToggle(null)
    if (res.error) {
      setErr(res.error)
      setHiddenIds(hiddenIds)
      return
    }
    flash(nowHidden ? 'Hidden from your website.' : 'Now showing on your website.')
  }

  async function confirmRemoveGallery() {
    const sb = supabase
    if (!sb || !uid || !deleteTarget) return
    setDeleteBusy(true)
    const g = deleteTarget
    const mine = photos.filter((p) => p.gallery_id === g.id)
    const { error } = await sb.from('website_galleries').delete().eq('id', g.id)
    setDeleteBusy(false)
    if (error) { setErr(error.message); return }
    if (mine.length) await sb.storage.from('portfolio').remove(mine.map((p) => p.storage_path))
    // Clean up metadata for deleted gallery.
    const nextHidden = new Set(hiddenIds)
    nextHidden.delete(g.id)
    const nextCats = { ...categories }
    delete nextCats[g.id]
    await saveWebsiteGalleryMeta(sb, uid, { hiddenGalleries: Array.from(nextHidden), galCategories: nextCats })
    setHiddenIds(nextHidden)
    setCategories(nextCats)
    if (activeGalId === g.id) setActiveGalId(null)
    setDeleteTarget(null)
    flash('Website gallery deleted.')
    await load()
  }

  async function persistGalleryOrder(arr: Gal[]) {
    const sb = supabase
    if (!sb) return
    setGals(arr.map((x, idx) => ({ ...x, sort_order: idx })))
    await Promise.all(arr.map((x, idx) => sb.from('website_galleries').update({ sort_order: idx }).eq('id', x.id)))
    flash('Order saved.')
  }

  async function moveGallery(g: Gal, dir: -1 | 1) {
    const arr = [...gals]
    const i = arr.findIndex((x) => x.id === g.id)
    const j = i + dir
    if (j < 0 || j >= arr.length) return
    const tmp = arr[i]; arr[i] = arr[j]; arr[j] = tmp
    await persistGalleryOrder(arr)
  }

  async function dropGallery(fromId: string, toId: string) {
    if (!fromId || fromId === toId) return
    const arr = [...gals]
    const i = arr.findIndex((x) => x.id === fromId)
    const j = arr.findIndex((x) => x.id === toId)
    if (i < 0 || j < 0) return
    const [m] = arr.splice(i, 1)
    arr.splice(j, 0, m)
    await persistGalleryOrder(arr)
  }

  async function addSection(g: Gal) {
    const sb = supabase
    const t = newSec.trim()
    if (!sb || !uid || !t) return
    const count = secs.filter((s) => s.gallery_id === g.id).length
    const { error } = await sb.from('website_sections').insert({ gallery_id: g.id, photographer_id: uid, title: t, sort_order: count })
    if (error) { setErr(error.message); return }
    setNewSec('')
    await load()
  }

  async function renameSection(s: Sec, value: string) {
    const sb = supabase
    const t = value.trim()
    if (!sb || !t || t === s.title) return
    const { error } = await sb.from('website_sections').update({ title: t }).eq('id', s.id)
    if (error) setErr(error.message)
    else { flash('Section saved.'); await load() }
  }

  async function confirmRemoveSection() {
    const sb = supabase
    if (!sb || !deleteSecTarget) return
    const s = deleteSecTarget
    const mine = photos.filter((p) => p.section_id === s.id)
    const { error } = await sb.from('website_sections').delete().eq('id', s.id)
    if (error) { setErr(error.message); return }
    if (mine.length) await sb.storage.from('portfolio').remove(mine.map((p) => p.storage_path))
    setDeleteSecTarget(null)
    await load()
  }

  async function moveSection(s: Sec, dir: -1 | 1) {
    const sb = supabase
    if (!sb) return
    const arr = secs.filter((x) => x.gallery_id === s.gallery_id).sort((a, b) => a.sort_order - b.sort_order)
    const i = arr.findIndex((x) => x.id === s.id)
    const j = i + dir
    if (j < 0 || j >= arr.length) return
    const tmp = arr[i]; arr[i] = arr[j]; arr[j] = tmp
    await Promise.all(arr.map((x, idx) => sb.from('website_sections').update({ sort_order: idx }).eq('id', x.id)))
    await load()
  }

  async function upload(g: Gal, sectionId: string | null, files: FileList | File[] | null) {
    const sb = supabase
    if (!sb || !uid || !files || files.length === 0) return
    const existing = photos.filter((p) => p.gallery_id === g.id && (p.section_id ?? null) === sectionId).length
    const room = MAX_PER_GALLERY - photos.filter((p) => p.gallery_id === g.id).length
    if (room <= 0) { setErr(`This gallery is full (${MAX_PER_GALLERY} photos). Remove one to add another.`); return }
    const picked = Array.from(files).filter((f) => f.type.startsWith('image/') || /\.(heic|heif)$/i.test(f.name))
    if (picked.length === 0) { setErr('Please choose image files.'); return }
    const list = picked.slice(0, room)
    if (picked.length > room) setErr(`Only ${room} more fit in this gallery (limit ${MAX_PER_GALLERY}). Adding the first ${room}.`)
    try {
      let done = 0
      const failed: string[] = []
      let lastErr = ''
      const queue = list.map((file, i) => ({ file, i }))
      setProgress(`Uploading 0 of ${list.length}…`)
      const worker = async () => {
        for (let item = queue.shift(); item; item = queue.shift()) {
          let ok = false
          for (let attempt = 0; attempt < 3 && !ok; attempt++) {
            try {
              const v = await makeVersions(item.file)
              const path = `${uid}/web_${g.id}_${Date.now()}_${item.i}.jpg`
              const up = await sb.storage.from('portfolio').upload(path, v.web.blob, { contentType: 'image/jpeg', upsert: true })
              if (up.error) throw up.error
              const { error } = await sb.from('website_photos').insert({ gallery_id: g.id, photographer_id: uid, section_id: sectionId, storage_path: path, sort_order: existing + item.i })
              if (error) { await sb.storage.from('portfolio').remove([path]); throw error }
              ok = true
            } catch (e) {
              lastErr = (e as { message?: string })?.message ?? 'Upload failed.'
              await new Promise((r) => setTimeout(r, 800 * (attempt + 1)))
            }
          }
          if (ok) done++
          else failed.push(item.file.name)
          setProgress(`Uploading ${done} of ${list.length}…`)
        }
      }
      await Promise.all([worker(), worker(), worker()])
      if (failed.length) setErr(`${failed.length} of ${list.length} did not upload: ${lastErr}`)
      else flash('Photos added.')
    } finally {
      setProgress(null)
      await load()
    }
  }

  async function connect(g: Gal, sourceId: string | null) {
    const sb = supabase
    if (!sb) return
    const { error } = await sb.from('website_galleries').update({ source_gallery_id: sourceId }).eq('id', g.id)
    if (error) setErr(error.message)
    else { flash(sourceId ? 'Connected to client gallery.' : 'Disconnected client gallery.'); await load() }
  }

  async function setCover(g: Gal, p: Ph) {
    const sb = supabase
    if (!sb) return
    const { error } = await sb.from('website_galleries').update({ cover_photo_id: p.id }).eq('id', g.id)
    if (error) setErr(error.message)
    else { flash('Cover updated.'); await load() }
  }

  async function removePhoto(g: Gal, p: Ph) {
    const sb = supabase
    if (!sb) return
    const { error } = await sb.from('website_photos').delete().eq('id', p.id)
    if (error) { setErr(error.message); return }
    await sb.storage.from('portfolio').remove([p.storage_path])
    if (g.cover_photo_id === p.id) await sb.from('website_galleries').update({ cover_photo_id: null }).eq('id', g.id)
    await load()
  }

  async function movePhoto(g: Gal, p: Ph, dir: -1 | 1) {
    const sb = supabase
    if (!sb) return
    const arr = photos.filter((x) => x.gallery_id === g.id && (x.section_id ?? null) === (p.section_id ?? null)).sort((a, b) => a.sort_order - b.sort_order)
    const i = arr.findIndex((x) => x.id === p.id)
    const j = i + dir
    if (j < 0 || j >= arr.length) return
    const tmp = arr[i]; arr[i] = arr[j]; arr[j] = tmp
    await Promise.all(arr.map((x, idx) => sb.from('website_photos').update({ sort_order: idx }).eq('id', x.id)))
    await load()
  }

  async function dropPhoto(g: Gal, fromId: string, to: Ph) {
    const sb = supabase
    if (!sb || !fromId || fromId === to.id) return
    const arr = photos.filter((x) => x.gallery_id === g.id && (x.section_id ?? null) === (to.section_id ?? null)).sort((a, b) => a.sort_order - b.sort_order)
    const i = arr.findIndex((x) => x.id === fromId)
    const j = arr.findIndex((x) => x.id === to.id)
    if (i < 0 || j < 0) return
    const [m] = arr.splice(i, 1)
    arr.splice(j, 0, m)
    await Promise.all(arr.map((x, idx) => sb.from('website_photos').update({ sort_order: idx }).eq('id', x.id)))
    await load()
  }

  function openPicker(g: Gal) {
    const room = MAX_PER_GALLERY - photos.filter((p) => p.gallery_id === g.id).length
    if (room <= 0) { setErr(`This gallery is full (${MAX_PER_GALLERY} photos). Remove one to add another.`); return }
    setPicker({ g, cid: null, items: [], sel: [], busy: false })
  }

  async function pickClient(cid: string) {
    const sb = supabase
    if (!sb || !picker) return
    setPicker({ ...picker, cid, items: [], sel: [], busy: true })
    const { data } = await sb.from('gallery_photos').select('id, web_path, thumb_path, sort_order').eq('gallery_id', cid).order('sort_order', { ascending: true })
    const rows = (data ?? []) as { id: string; web_path: string | null; thumb_path: string | null }[]
    const paths = rows.map((r) => r.thumb_path ?? r.web_path).filter((x): x is string => !!x)
    const res = paths.length ? await sb.storage.from('galleries').createSignedUrls(paths, 3600) : null
    const urlOf = new Map((res?.data ?? []).map((x) => [x.path ?? '', x.signedUrl] as const))
    const items = rows
      .map((r) => ({ id: r.id, web_path: r.web_path, url: urlOf.get(r.thumb_path ?? r.web_path ?? '') ?? '' }))
      .filter((x) => x.url && x.web_path)
    setPicker((p) => (p ? { ...p, cid, items, sel: [], busy: false } : p))
  }

  async function addPicked() {
    const sb = supabase
    if (!sb || !uid || !picker) return
    const g = picker.g
    const chosen = picker.items.filter((x) => picker.sel.includes(x.id))
    if (chosen.length === 0) return
    const base = photos.filter((p) => p.gallery_id === g.id).length
    setPicker(null)
    let done = 0
    let failed = 0
    const queue = chosen.map((c, i) => ({ c, i }))
    setProgress(`Adding 0 of ${chosen.length}…`)
    const worker = async () => {
      for (let it = queue.shift(); it; it = queue.shift()) {
        try {
          const dl = await sb.storage.from('galleries').download(it.c.web_path as string)
          if (dl.error || !dl.data) throw dl.error
          const path = `${uid}/web_${g.id}_${Date.now()}_${it.i}.jpg`
          const up = await sb.storage.from('portfolio').upload(path, dl.data, { contentType: 'image/jpeg', upsert: true })
          if (up.error) throw up.error
          const { error } = await sb.from('website_photos').insert({ gallery_id: g.id, photographer_id: uid, section_id: null, storage_path: path, sort_order: base + it.i })
          if (error) { await sb.storage.from('portfolio').remove([path]); throw error }
        } catch {
          failed++
        }
        done++
        setProgress(`Adding ${done} of ${chosen.length}…`)
      }
    }
    await Promise.all([worker(), worker(), worker()])
    setProgress(null)
    if (failed) setErr(`${failed} photo${failed === 1 ? '' : 's'} could not be added.`)
    else flash('Photos added.')
    await load()
  }

  const pickerRoom = picker ? MAX_PER_GALLERY - photos.filter((p) => p.gallery_id === picker.g.id).length : 0

  function coverUrlOf(g: Gal): string | null {
    if (g.source_gallery_id) {
      const c = clients.find((x) => x.id === g.source_gallery_id)
      if (c?.cover_path) return COVER_BASE + c.cover_path
      if (clientThumbs[g.source_gallery_id]) return clientThumbs[g.source_gallery_id]
      return null
    }
    const mine = photos.filter((p) => p.gallery_id === g.id).sort((a, b) => a.sort_order - b.sort_order)
    const cov = mine.find((p) => p.id === g.cover_photo_id) ?? mine[0]
    return cov ? BASE + cov.storage_path : null
  }

  const renderPhotoGrid = (g: Gal, sec: Sec | null, coverId: string | null) => {
    const list = photos
      .filter((p) => p.gallery_id === g.id && (p.section_id ?? null) === (sec?.id ?? null))
      .sort((a, b) => a.sort_order - b.sort_order)
    return (
      <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4 md:grid-cols-5">
        {list.map((p, pi) => (
          <div
            key={p.id}
            draggable
            onDragStart={(e) => {
              e.dataTransfer.effectAllowed = 'move'
              e.dataTransfer.setData('text/plain', 'ph:' + p.id)
              setDragPhotoId(p.id)
            }}
            onDragOver={(e) => e.preventDefault()}
            onDrop={(e) => {
              if (dragPhotoId) {
                e.preventDefault()
                e.stopPropagation()
                void dropPhoto(g, dragPhotoId, p)
                setDragPhotoId(null)
              }
            }}
            className={`group relative aspect-square cursor-grab overflow-hidden rounded-xl bg-paper-deep ${coverId === p.id ? 'ring-2 ring-twilight ring-offset-2' : ''}`}
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={BASE + p.storage_path} alt="" draggable={false} className="h-full w-full object-cover" loading="lazy" />
            {coverId === p.id && (
              <span className="absolute left-1.5 top-1.5 rounded-full bg-twilight px-2 py-0.5 text-xs font-semibold text-white shadow-sm">
                Cover
              </span>
            )}
            <div className="absolute inset-x-0 bottom-0 flex items-center justify-between bg-ink/70 px-1.5 py-1.5 text-xs text-white opacity-100 transition-opacity duration-150 sm:opacity-0 sm:group-hover:opacity-100 sm:group-focus-within:opacity-100">
              <button type="button" disabled={pi === 0} onClick={() => movePhoto(g, p, -1)} className={`rounded px-1.5 py-0.5 hover:bg-white/15 disabled:opacity-30 ${FOCUS_RING}`} aria-label="Move photo left">←</button>
              <button type="button" onClick={() => setCover(g, p)} className={`rounded px-1.5 py-0.5 hover:bg-white/15 ${FOCUS_RING}`} aria-label="Set as cover" title="Set as cover">★</button>
              <button type="button" onClick={() => removePhoto(g, p)} className={`rounded px-1.5 py-0.5 hover:bg-white/15 ${FOCUS_RING}`} aria-label="Remove photo" title="Remove">✕</button>
              <button type="button" disabled={pi === list.length - 1} onClick={() => movePhoto(g, p, 1)} className={`rounded px-1.5 py-0.5 hover:bg-white/15 disabled:opacity-30 ${FOCUS_RING}`} aria-label="Move photo right">→</button>
            </div>
          </div>
        ))}
        <label
          className={`flex aspect-square cursor-pointer flex-col items-center justify-center rounded-xl border-2 border-dashed border-twilight/35 bg-white/60 p-3 text-center text-xs font-medium text-ink-soft transition hover:border-twilight hover:bg-white ${FOCUS_RING}`}
          onDragOver={(e) => e.preventDefault()}
          onDrop={(e) => { e.preventDefault(); void upload(g, sec?.id ?? null, e.dataTransfer.files) }}
        >
          <svg viewBox="0 0 24 24" className="mb-1.5 h-5 w-5 text-twilight" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" aria-hidden>
            <path d="M12 5v14M5 12h14" />
          </svg>
          <span>Add photos</span>
          <span className="mt-0.5 text-ink-soft/75">or drop here</span>
          <input
            type="file"
            accept="image/*,.heic,.heif"
            multiple
            className="hidden"
            onChange={(e) => { void upload(g, sec?.id ?? null, e.target.files); e.target.value = '' }}
          />
        </label>
      </div>
    )
  }

  const content = (
    <>
      {!embedded && (
        <div className="mb-4">
          <Link href={backHref} className={`text-sm font-medium text-ink-soft transition hover:text-ink ${FOCUS_RING}`}>
            ← Your website
          </Link>
        </div>
      )}

      <PageHeader
        eyebrow="Website"
        title="Website galleries"
        sub="These show on your website's Galleries page."
      >
        <div className="flex flex-wrap items-center gap-2">
          <Link href="/website/design" className={BTN_GHOST}>
            Preview site
          </Link>
          {!showNew && (
            <button type="button" onClick={() => setShowNew(true)} className={BTN_PRIMARY}>
              + New website gallery
            </button>
          )}
        </div>
      </PageHeader>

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

      {progress && (
        <div role="status" className="mb-5 rounded-2xl border border-white/80 bg-white/85 px-4 py-3 text-sm font-medium text-ink shadow-sm">
          {progress}
        </div>
      )}

      {showNew && (
        <form onSubmit={createGallery} className={`mb-8 rounded-3xl border border-white/85 bg-white/75 p-6 sm:p-7 backdrop-blur-xl ${CARD_SHADOW}`}>
          <div className="mb-5 flex items-center justify-between gap-3">
            <h2 className="font-fraunces text-2xl font-semibold text-ink">New website gallery</h2>
            <button
              type="button"
              onClick={() => { setShowNew(false); setNewTitle(''); setNewCategory(''); setNewSourceId('') }}
              aria-label="Close"
              className={`rounded-full p-2 text-ink-soft transition hover:bg-black/5 hover:text-ink ${FOCUS_RING}`}
            >
              <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" aria-hidden><path d="M18 6 6 18M6 6l12 12" /></svg>
            </button>
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="new-webgal-title" className="mb-1.5 block text-sm font-medium text-ink">Gallery title</label>
              <input
                id="new-webgal-title"
                autoFocus
                className={INPUT}
                value={newTitle}
                onChange={(e) => setNewTitle(e.target.value)}
                placeholder="e.g. Weddings"
              />
            </div>
            <div>
              <label htmlFor="new-webgal-cat" className="mb-1.5 block text-sm font-medium text-ink">Category <span className="font-normal text-ink-soft">(optional)</span></label>
              <input
                id="new-webgal-cat"
                className={INPUT}
                value={newCategory}
                onChange={(e) => setNewCategory(e.target.value)}
                placeholder="e.g. Weddings, Families, Seniors"
              />
            </div>
          </div>
          <div className="mt-3 flex flex-wrap gap-1.5">
            {WEBSITE_GALLERY_CATEGORIES.map((s) => (
              <button
                key={s}
                type="button"
                onClick={() => {
                  if (!newTitle.trim()) setNewTitle(s)
                  setNewCategory(s)
                }}
                className={`whitespace-nowrap rounded-full border px-3 py-1 text-xs font-medium transition ${FOCUS_RING} ${newCategory === s ? 'border-twilight bg-twilight text-white' : 'border-line bg-white/80 text-ink-soft hover:border-twilight hover:text-ink'}`}
              >
                {s}
              </button>
            ))}
          </div>
          {clients.length > 0 && (
            <div className="mt-4">
              <label htmlFor="new-webgal-source" className="mb-1.5 block text-sm font-medium text-ink">
                Start from an existing client gallery <span className="font-normal text-ink-soft">(optional)</span>
              </label>
              <Select
                id="new-webgal-source"
                value={newSourceId}
                onChange={(e) => {
                  const v = e.target.value
                  setNewSourceId(v)
                  const c = clients.find((x) => x.id === v)
                  if (c && !newTitle.trim()) setNewTitle(c.title)
                }}
                className={`w-full rounded-2xl border border-line bg-white px-4 py-2.5 text-sm text-ink sm:max-w-md focus:border-twilight ${FOCUS_RING}`}
              >
                <option value="">Start empty and add photos myself</option>
                {clients.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.title} ({c.count} {c.count === 1 ? 'photo' : 'photos'})
                  </option>
                ))}
              </Select>
              <p className="mt-1 text-xs text-ink-soft">Linking a client gallery shows its photos automatically without uploading duplicates.</p>
            </div>
          )}
          <div className="mt-6 flex flex-wrap gap-3">
            <button type="submit" className={BTN_PRIMARY} disabled={creating || !newTitle.trim()}>
              {creating ? 'Creating…' : 'Create website gallery'}
            </button>
            <button type="button" onClick={() => { setShowNew(false); setNewTitle(''); setNewCategory(''); setNewSourceId('') }} className={BTN_GHOST}>
              Cancel
            </button>
          </div>
        </form>
      )}

      {loading ? (
        <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {[0, 1, 2].map((i) => (
            <div key={i} className={`overflow-hidden rounded-2xl border border-white/80 bg-white/60 ${CARD_SHADOW}`}>
              <div className="aspect-[4/3] w-full animate-pulse bg-paper-deep/80" />
              <div className="space-y-2 p-4">
                <div className="h-5 w-2/3 animate-pulse rounded bg-paper-deep/80" />
                <div className="h-4 w-1/2 animate-pulse rounded bg-paper-deep/60" />
              </div>
            </div>
          ))}
        </div>
      ) : gals.length === 0 ? (
        <div className={`rounded-3xl border border-dashed border-twilight/40 bg-white/70 px-6 py-16 text-center backdrop-blur-xl ${CARD_SHADOW}`}>
          <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-paper-deep text-twilight">
            <svg viewBox="0 0 24 24" className="h-7 w-7" fill="none" stroke="currentColor" strokeWidth={1.7} strokeLinecap="round" strokeLinejoin="round" aria-hidden>
              <rect x="3" y="3" width="8" height="8" rx="2" />
              <rect x="13" y="3" width="8" height="8" rx="2" />
              <rect x="3" y="13" width="8" height="8" rx="2" />
              <rect x="13" y="13" width="8" height="8" rx="2" />
            </svg>
          </div>
          <p className="font-fraunces text-2xl font-semibold text-ink">No website galleries yet</p>
          <p className="mx-auto mt-2 max-w-md text-sm text-ink-soft">
            Create portfolio galleries for your best sessions—like Weddings, Families, or Seniors. Everything marked On website loads directly on your Galleries page.
          </p>
          <button type="button" onClick={() => setShowNew(true)} className={`mt-6 ${BTN_PRIMARY}`}>
            + New website gallery
          </button>
        </div>
      ) : (
        <>
          <div className="mb-4 flex flex-wrap items-center justify-between gap-2 text-xs font-medium text-ink-soft">
            <span>
              Drag cards or use the arrows to reorder. Galleries marked <strong className="font-semibold text-ink">On website</strong> appear on your Galleries page.
            </span>
            <span className="tabular-nums">
              {gals.filter((g) => !hiddenIds.has(g.id)).length} of {gals.length} on website
            </span>
          </div>

          <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {gals.map((g, gi) => {
              const hidden = hiddenIds.has(g.id)
              const cat = categories[g.id] ?? null
              const cover = coverUrlOf(g)
              const linkedClient = g.source_gallery_id ? clients.find((c) => c.id === g.source_gallery_id) : undefined
              const count = g.source_gallery_id ? (linkedClient?.count ?? 0) : photos.filter((p) => p.gallery_id === g.id).length
              const isOver = dragOverGalId === g.id && dragGalId !== g.id

              return (
                <article
                  key={g.id}
                  draggable
                  onDragStart={(e) => {
                    e.dataTransfer.effectAllowed = 'move'
                    e.dataTransfer.setData('text/plain', 'gal:' + g.id)
                    setDragGalId(g.id)
                  }}
                  onDragOver={(e) => {
                    if (!dragGalId) return
                    e.preventDefault()
                    setDragOverGalId(g.id)
                  }}
                  onDragLeave={() => setDragOverGalId((cur) => (cur === g.id ? null : cur))}
                  onDrop={(e) => {
                    if (!dragGalId) return
                    e.preventDefault()
                    setDragOverGalId(null)
                    void dropGallery(dragGalId, g.id)
                    setDragGalId(null)
                  }}
                  onDragEnd={() => { setDragGalId(null); setDragOverGalId(null) }}
                  className={`group flex h-full cursor-grab flex-col overflow-hidden rounded-2xl border bg-white/75 backdrop-blur-xl transition-transform duration-200 hover:-translate-y-0.5 ${CARD_SHADOW} ${isOver ? 'border-twilight ring-2 ring-twilight/30' : 'border-white/85'} ${hidden ? 'opacity-80' : ''}`}
                >
                  <button
                    type="button"
                    onClick={() => setActiveGalId(g.id)}
                    className={`relative block aspect-[4/3] w-full overflow-hidden bg-paper-deep text-left ${FOCUS_RING}`}
                    aria-label={`Manage photos in ${g.title}`}
                  >
                    {cover ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img src={cover} alt="" loading="lazy" className={`h-full w-full object-cover transition-transform duration-500 group-hover:scale-[1.03] ${hidden ? 'grayscale-[35%]' : ''}`} />
                    ) : (
                      <div className="flex h-full w-full flex-col items-center justify-center p-5 text-center">
                        <div className="flex h-full w-full flex-col items-center justify-center rounded-xl border-2 border-dashed border-twilight/35 bg-white/55 px-4 transition group-hover:border-twilight/70">
                          <svg viewBox="0 0 24 24" className="mb-2 h-6 w-6 text-twilight" fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" aria-hidden>
                            <path d="M12 16V8m0 0-3 3m3-3 3 3" />
                            <rect x="3" y="4" width="18" height="16" rx="3" />
                          </svg>
                          <p className="font-fraunces text-base font-semibold text-ink">Add photos</p>
                          <p className="mt-0.5 text-xs font-medium text-ink-soft">Upload or pick from a client gallery</p>
                        </div>
                      </div>
                    )}

                    {/* Top badges */}
                    <span className={`absolute left-3 top-3 rounded-full px-3 py-1 text-xs font-semibold shadow-sm ${hidden ? 'border border-white/80 bg-white/95 text-ink' : 'bg-twilight text-white'}`}>
                      {hidden ? 'Hidden' : 'On website'}
                    </span>

                    {gi < pageCount && !hidden && (
                      <span className="absolute right-3 top-3 rounded-full border border-white/80 bg-white/90 px-2.5 py-0.5 font-mono text-xs font-medium text-ink shadow-sm tabular-nums">
                        #{gi + 1}
                      </span>
                    )}
                  </button>

                  <div className="flex flex-1 flex-col p-4">
                    <div className="flex items-start justify-between gap-2">
                      <button
                        type="button"
                        onClick={() => setActiveGalId(g.id)}
                        className={`min-w-0 truncate text-left font-fraunces text-lg font-semibold text-ink hover:underline ${FOCUS_RING}`}
                      >
                        {g.title}
                      </button>
                      {cat && (
                        <span className="shrink-0 whitespace-nowrap rounded-full bg-paper-deep px-2.5 py-0.5 text-xs font-semibold text-twilight">
                          {cat}
                        </span>
                      )}
                    </div>

                    <p className="mt-1 text-xs font-medium text-ink-soft tabular-nums">
                      {g.source_gallery_id
                        ? `Linked · ${count} ${count === 1 ? 'photo' : 'photos'}`
                        : `${count} ${count === 1 ? 'photo' : 'photos'}`}
                      {linkedClient ? ` · from ${linkedClient.title}` : ''}
                    </p>

                    <div className="mt-auto flex flex-wrap items-center justify-between gap-2 border-t border-line/70 pt-3">
                      <button
                        type="button"
                        role="switch"
                        aria-checked={!hidden}
                        disabled={busyToggle === g.id}
                        onClick={() => toggleVisible(g)}
                        className={`inline-flex items-center gap-2 whitespace-nowrap rounded-full border px-3 py-1.5 text-xs font-semibold transition ${FOCUS_RING} ${hidden ? 'border-line bg-white text-ink-soft hover:border-twilight' : 'border-twilight/40 bg-twilight/10 text-twilight hover:bg-twilight/15'}`}
                      >
                        <span className={`inline-block h-2 w-2 rounded-full ${hidden ? 'bg-ink-soft/50' : 'bg-twilight'}`} aria-hidden />
                        {hidden ? 'Show on site' : 'On site'}
                      </button>

                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          disabled={gi === 0}
                          onClick={() => moveGallery(g, -1)}
                          aria-label={`Move ${g.title} earlier`}
                          title="Move earlier"
                          className={`inline-flex h-8 w-8 items-center justify-center rounded-full border border-line bg-white/80 text-xs font-semibold text-ink transition hover:border-twilight disabled:opacity-35 ${FOCUS_RING}`}
                        >
                          ↑
                        </button>
                        <button
                          type="button"
                          disabled={gi === gals.length - 1}
                          onClick={() => moveGallery(g, 1)}
                          aria-label={`Move ${g.title} later`}
                          title="Move later"
                          className={`inline-flex h-8 w-8 items-center justify-center rounded-full border border-line bg-white/80 text-xs font-semibold text-ink transition hover:border-twilight disabled:opacity-35 ${FOCUS_RING}`}
                        >
                          ↓
                        </button>
                        <button
                          type="button"
                          onClick={() => setActiveGalId(g.id)}
                          className={`whitespace-nowrap rounded-full bg-paper-deep px-3 py-1.5 text-xs font-semibold text-ink transition hover:bg-twilight hover:text-white ${FOCUS_RING}`}
                        >
                          Manage
                        </button>
                      </div>
                    </div>
                  </div>
                </article>
              )
            })}
          </div>
        </>
      )}

      {/* Active Gallery Manager Modal */}
      {activeGal && (() => {
        const g = activeGal
        const all = photos.filter((p) => p.gallery_id === g.id).sort((a, b) => a.sort_order - b.sort_order)
        const mySecs = secs.filter((s) => s.gallery_id === g.id).sort((a, b) => a.sort_order - b.sort_order)
        const coverId = g.cover_photo_id ?? all[0]?.id ?? null
        const hidden = hiddenIds.has(g.id)

        return (
          <div
            className="fixed inset-0 z-50 flex items-center justify-center bg-ink/45 p-3 sm:p-6 backdrop-blur-sm"
            onClick={() => setActiveGalId(null)}
          >
            <div
              onClick={(e) => e.stopPropagation()}
              className="flex max-h-[92svh] w-full max-w-4xl flex-col overflow-hidden rounded-3xl border border-white/85 bg-[#FFFCF8] shadow-[0_32px_72px_-28px_rgba(90,50,60,0.6)]"
            >
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line px-5 py-4 sm:px-6">
                <div className="min-w-0">
                  <p className="font-mono text-xs uppercase tracking-widest text-brass">Manage gallery</p>
                  <h2 className="truncate font-fraunces text-2xl font-semibold text-ink">{g.title}</h2>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    role="switch"
                    aria-checked={!hidden}
                    onClick={() => toggleVisible(g)}
                    className={`whitespace-nowrap rounded-full border px-3.5 py-1.5 text-xs font-semibold transition ${FOCUS_RING} ${hidden ? 'border-line bg-white text-ink-soft hover:border-twilight' : 'border-twilight bg-twilight text-white'}`}
                  >
                    {hidden ? 'Hidden from site' : 'On website'}
                  </button>
                  <button
                    type="button"
                    onClick={() => setActiveGalId(null)}
                    aria-label="Close"
                    className={`flex h-9 w-9 items-center justify-center rounded-full border border-line bg-white text-ink transition hover:border-twilight ${FOCUS_RING}`}
                  >
                    <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" aria-hidden><path d="M18 6 6 18M6 6l12 12" /></svg>
                  </button>
                </div>
              </div>

              <div className="flex-1 overflow-y-auto px-5 py-5 sm:px-6">
                {/* Details row */}
                <div className="mb-6 grid gap-3 rounded-2xl border border-line bg-white/75 p-4 sm:grid-cols-[1fr_1fr_auto] sm:items-end">
                  <div>
                    <label htmlFor="edit-webgal-title" className="mb-1 block text-xs font-semibold text-ink-soft">Gallery name</label>
                    <input
                      id="edit-webgal-title"
                      className={INPUT}
                      value={editTitle}
                      onChange={(e) => setEditTitle(e.target.value)}
                    />
                  </div>
                  <div>
                    <label htmlFor="edit-webgal-cat" className="mb-1 block text-xs font-semibold text-ink-soft">Category</label>
                    <input
                      id="edit-webgal-cat"
                      className={INPUT}
                      value={editCat}
                      onChange={(e) => setEditCat(e.target.value)}
                      placeholder="e.g. Weddings"
                    />
                  </div>
                  <button type="button" onClick={saveActiveDetails} className={BTN_PRIMARY}>
                    Save details
                  </button>
                </div>

                {/* Source / Upload controls */}
                <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
                  {g.source_gallery_id ? (
                    <div className="flex flex-wrap items-center gap-3 rounded-2xl border border-line bg-paper-deep/60 px-4 py-3 text-sm text-ink">
                      <span>
                        Showing client gallery <strong className="font-semibold">{clients.find((c) => c.id === g.source_gallery_id)?.title ?? ''}</strong>. Changes there update your site automatically.
                      </span>
                      <button type="button" className={BTN_GHOST} onClick={() => connect(g, null)}>
                        Disconnect
                      </button>
                    </div>
                  ) : (
                    <>
                      <div className="flex flex-wrap items-center gap-2">
                        <input
                          ref={fileDropRef}
                          type="file"
                          accept="image/*,.heic,.heif"
                          multiple
                          className="hidden"
                          onChange={(e) => { void upload(g, null, e.target.files); e.target.value = '' }}
                        />
                        <button type="button" className={BTN_PRIMARY} onClick={() => fileDropRef.current?.click()}>
                          + Upload photos
                        </button>
                        <button type="button" className={BTN_GHOST} onClick={() => openPicker(g)}>
                          Add from a client gallery
                        </button>
                      </div>
                      <span className="text-xs font-medium text-ink-soft tabular-nums">
                        {all.length} of {MAX_PER_GALLERY} photos
                      </span>
                    </>
                  )}
                </div>

                {!g.source_gallery_id && (
                  <>
                    <div className="mb-6">
                      {mySecs.length > 0 && <p className="mb-2 text-xs font-semibold uppercase tracking-widest text-ink-soft">Main photos</p>}
                      {renderPhotoGrid(g, null, coverId)}
                    </div>

                    {mySecs.map((s, si) => (
                      <div key={s.id} className="mb-5 rounded-2xl border border-line bg-paper/70 p-4">
                        <div className="mb-3 flex flex-wrap items-center gap-2">
                          <input
                            key={s.id + s.title}
                            className={`max-w-xs ${INPUT}`}
                            defaultValue={s.title}
                            aria-label="Section title"
                            onBlur={(e) => renameSection(s, e.target.value)}
                          />
                          <div className="ml-auto flex items-center gap-1.5">
                            <button type="button" className={BTN_GHOST} disabled={si === 0} onClick={() => moveSection(s, -1)} aria-label="Move section up">↑</button>
                            <button type="button" className={BTN_GHOST} disabled={si === mySecs.length - 1} onClick={() => moveSection(s, 1)} aria-label="Move section down">↓</button>
                            <button type="button" className={BTN_GHOST} onClick={() => setDeleteSecTarget(s)}>Delete</button>
                          </div>
                        </div>
                        {renderPhotoGrid(g, s, coverId)}
                      </div>
                    ))}

                    <div className="mt-4 flex flex-wrap items-center gap-2 rounded-2xl border border-dashed border-line bg-white/60 p-3">
                      <input
                        className={`max-w-xs ${INPUT}`}
                        value={newSec}
                        placeholder="Add a section, e.g. Sarah & Tom"
                        onChange={(e) => setNewSec(e.target.value)}
                        onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); void addSection(g) } }}
                      />
                      <button type="button" className={BTN_GHOST} onClick={() => addSection(g)} disabled={!newSec.trim()}>
                        Add section
                      </button>
                      <span className="text-xs text-ink-soft">Optional: group multiple shoots inside this gallery.</span>
                    </div>
                  </>
                )}
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3 border-t border-line bg-white/60 px-5 py-3.5 sm:px-6">
                <button
                  type="button"
                  onClick={() => setDeleteTarget(g)}
                  className={`whitespace-nowrap rounded-full px-3 py-1.5 text-xs font-semibold text-ink transition hover:bg-paper-deep ${FOCUS_RING}`}
                >
                  Delete gallery
                </button>
                <button type="button" onClick={() => setActiveGalId(null)} className={BTN_PRIMARY}>
                  Done
                </button>
              </div>
            </div>
          </div>
        )
      })()}

      {/* Client Gallery Photo Picker */}
      {picker && (
        <div className="fixed inset-0 z-[60] flex items-center justify-center bg-ink/50 p-4 backdrop-blur-sm" onClick={() => setPicker(null)}>
          <div className="flex max-h-[88svh] w-full max-w-3xl flex-col rounded-3xl border border-white/85 bg-[#FFFCF8] p-5 shadow-[0_32px_72px_-28px_rgba(90,50,60,0.6)]" onClick={(e) => e.stopPropagation()}>
            <div className="mb-3 flex items-center justify-between">
              <p className="font-fraunces text-xl font-semibold text-ink">
                {picker.cid ? clients.find((c) => c.id === picker.cid)?.title : 'Add from a client gallery'}
              </p>
              <button className={`flex h-8 w-8 items-center justify-center rounded-full text-xl leading-none text-ink-soft hover:bg-paper-deep hover:text-ink ${FOCUS_RING}`} onClick={() => setPicker(null)} aria-label="Close">×</button>
            </div>
            {!picker.cid ? (
              <div className="space-y-2 overflow-y-auto pr-1">
                {clients.length === 0 && <p className="text-sm text-ink-soft">No client galleries yet.</p>}
                {clients.map((c) => (
                  <button
                    key={c.id}
                    type="button"
                    onClick={() => pickClient(c.id)}
                    className={`flex w-full items-center justify-between rounded-2xl border border-line bg-white px-4 py-3 text-left text-sm font-medium text-ink transition hover:border-twilight ${FOCUS_RING}`}
                  >
                    <span>{c.title}</span>
                    <span className="text-xs text-ink-soft tabular-nums">{c.count} {c.count === 1 ? 'photo' : 'photos'}</span>
                  </button>
                ))}
              </div>
            ) : (
              <>
                <div className="mb-3 flex items-center justify-between gap-3">
                  <p className="text-xs font-medium text-ink-soft">
                    Tap the photos you want on your website. {picker.sel.length} of {pickerRoom} selected.
                  </p>
                  {!picker.busy && picker.items.length > 0 && (
                    <button
                      type="button"
                      className={BTN_GHOST}
                      onClick={() => setPicker((p) => {
                        if (!p) return p
                        const cap = Math.min(p.items.length, pickerRoom)
                        return { ...p, sel: p.sel.length >= cap ? [] : p.items.slice(0, pickerRoom).map((x) => x.id) }
                      })}
                    >
                      {picker.sel.length >= Math.min(picker.items.length, pickerRoom) ? 'Clear selection' : 'Select all'}
                    </button>
                  )}
                </div>
                {picker.busy ? (
                  <p className="py-10 text-center text-sm text-ink-soft">Loading photos…</p>
                ) : (
                  <div className="grid grid-cols-3 gap-2 overflow-y-auto pr-1 sm:grid-cols-5">
                    {picker.items.map((it) => {
                      const on = picker.sel.includes(it.id)
                      return (
                        <button
                          key={it.id}
                          type="button"
                          onClick={() => setPicker((p) => {
                            if (!p) return p
                            const has = p.sel.includes(it.id)
                            if (!has && p.sel.length >= pickerRoom) return p
                            return { ...p, sel: has ? p.sel.filter((x) => x !== it.id) : [...p.sel, it.id] }
                          })}
                          className={`relative aspect-square overflow-hidden rounded-xl ${FOCUS_RING} ${on ? 'ring-2 ring-twilight ring-offset-1' : ''}`}
                        >
                          {/* eslint-disable-next-line @next/next/no-img-element */}
                          <img src={it.url} alt="" className="h-full w-full object-cover" loading="lazy" />
                          {on && <span className="absolute right-1.5 top-1.5 flex h-5 w-5 items-center justify-center rounded-full bg-twilight text-xs font-semibold text-white">✓</span>}
                        </button>
                      )
                    })}
                  </div>
                )}
                <div className="mt-4 flex justify-between gap-2">
                  <button type="button" className={BTN_GHOST} onClick={() => setPicker((p) => (p ? { ...p, cid: null, items: [], sel: [] } : p))}>Back</button>
                  <button type="button" className={BTN_PRIMARY} disabled={picker.sel.length === 0} onClick={addPicked}>
                    Add {picker.sel.length} {picker.sel.length === 1 ? 'photo' : 'photos'}
                  </button>
                </div>
              </>
            )}
          </div>
        </div>
      )}

      {/* Delete Gallery Confirm Modal */}
      {deleteTarget && (
        <div className="fixed inset-0 z-[70] flex items-center justify-center bg-ink/45 p-4 backdrop-blur-sm" onClick={() => setDeleteTarget(null)}>
          <div onClick={(e) => e.stopPropagation()} className="w-full max-w-md rounded-3xl border border-white/85 bg-[#FFFCF8] p-6 shadow-[0_30px_70px_-30px_rgba(90,50,60,0.55)]">
            <h2 className="font-fraunces text-xl font-semibold text-ink">Delete website gallery?</h2>
            <p className="mt-2 text-sm text-ink-soft">
              This removes <strong className="font-semibold text-ink">{deleteTarget.title}</strong> and its website photos from your Galleries page. Your original client galleries are untouched.
            </p>
            <div className="mt-5 flex justify-end gap-2">
              <button type="button" onClick={() => setDeleteTarget(null)} className={BTN_GHOST}>Cancel</button>
              <button type="button" disabled={deleteBusy} onClick={confirmRemoveGallery} className={`whitespace-nowrap rounded-full bg-ink px-5 py-2.5 text-sm font-semibold text-white transition hover:opacity-90 disabled:opacity-50 ${FOCUS_RING}`}>
                {deleteBusy ? 'Deleting…' : 'Delete gallery'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Delete Section Confirm Modal */}
      {deleteSecTarget && (
        <div className="fixed inset-0 z-[70] flex items-center justify-center bg-ink/45 p-4 backdrop-blur-sm" onClick={() => setDeleteSecTarget(null)}>
          <div onClick={(e) => e.stopPropagation()} className="w-full max-w-md rounded-3xl border border-white/85 bg-[#FFFCF8] p-6 shadow-[0_30px_70px_-30px_rgba(90,50,60,0.55)]">
            <h2 className="font-fraunces text-xl font-semibold text-ink">Delete section?</h2>
            <p className="mt-2 text-sm text-ink-soft">
              This removes <strong className="font-semibold text-ink">{deleteSecTarget.title}</strong> and all photos inside it.
            </p>
            <div className="mt-5 flex justify-end gap-2">
              <button type="button" onClick={() => setDeleteSecTarget(null)} className={BTN_GHOST}>Cancel</button>
              <button type="button" onClick={confirmRemoveSection} className={`whitespace-nowrap rounded-full bg-ink px-5 py-2.5 text-sm font-semibold text-white transition hover:opacity-90 ${FOCUS_RING}`}>
                Delete section
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  )

  if (embedded) return content

  return (
    <div className="min-h-[100svh] bg-paper xl:pl-60">
      <DashboardHeader active="website" />
      <main className="mx-auto w-full max-w-6xl px-6 py-8">
        {content}
      </main>
    </div>
  )
}
