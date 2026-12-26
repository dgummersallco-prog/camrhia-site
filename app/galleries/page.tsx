'use client'

import { Select } from '@/app/components/Select'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useRouter } from 'next/navigation'
import Link from 'next/link'
import { supabase } from '@/lib/supabase'
import { sendGalleryToClient } from '@/lib/sendGallery'
import { fmtWholeDollars } from '@/lib/galleryStore'
import { DashboardHeader } from '@/app/components/DashboardHeader'
import { PageHeader } from '@/app/components/PageHeader'
import { GallerySectionTabs } from '@/app/components/GallerySectionTabs'

type GalleryCard = {
  id: string
  title: string
  token: string
  status: 'draft' | 'published'
  created_at: string
  expires_at: string | null
  has_pin: boolean
  cover_photo_id: string | null
  cover_path: string | null
  session_id: string | null
  collection: string | null
  sneak_peek_sent_at: string | null
  store_enabled: boolean
  photo_count: number
  favorites_count: number
  orders_count: number
  sales_cents: number
  thumbs: string[]
}

type Sess = {
  id: string
  names: string | null
  wedding_date: string | null
  gallery_url: string | null
  gallery_sent_at: string | null
  gallery_opened_at: string | null
  gallery_downloaded_all_at: string | null
  session_type: string | null
}

type FilterKey = 'all' | 'draft' | 'sent' | 'attention' | 'expired'
type SortKey = 'newest' | 'shoot' | 'name'

type StatusInfo = {
  key: 'draft' | 'published_unsent' | 'sent' | 'opened' | 'favorites' | 'expiring' | 'expired'
  label: string
  shortLabel: string
  urgent: boolean
  stage: number // 0 = draft, 1 = sent, 2 = opened, 3 = favorites
  daysLeft: number | null
  isSentForThisGallery: boolean
}

const COVER_BASE = `${process.env.NEXT_PUBLIC_SUPABASE_URL ?? ''}/storage/v1/object/public/gallery-covers/`
const COUPLE_TYPES = new Set(['wedding', 'engagement', 'proposal'])
const CARD_SHADOW = 'shadow-[0_14px_34px_-22px_rgba(90,50,60,0.42)]'
const BTN_PRIMARY = 'whitespace-nowrap rounded-full bg-twilight px-5 py-2.5 text-sm font-semibold text-white shadow-[0_10px_24px_-12px_rgba(90,50,60,0.5)] transition hover:opacity-90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-twilight disabled:opacity-50'
const BTN_GHOST = 'whitespace-nowrap rounded-full border border-line bg-white/80 px-4 py-2 text-sm font-medium text-ink transition hover:border-twilight focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-twilight disabled:opacity-50'
const FOCUS_RING = 'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-twilight'

function sessionWord(sessionType: string | null | undefined): 'couple' | 'client' {
  if (!sessionType) return 'client'
  return COUPLE_TYPES.has(sessionType.toLowerCase()) ? 'couple' : 'client'
}

function getGalleryStatus(g: GalleryCard, s: Sess | undefined): StatusInfo {
  const isSentForThisGallery = !!(
    s &&
    s.gallery_sent_at &&
    s.gallery_url &&
    s.gallery_url.includes(g.token)
  )
  const opened = !!(isSentForThisGallery && s?.gallery_opened_at)
  const hasFavorites = g.favorites_count > 0

  let stage = 0
  if (hasFavorites) stage = 3
  else if (opened) stage = 2
  else if (isSentForThisGallery) stage = 1
  else stage = 0

  if (g.expires_at) {
    const ms = Date.parse(g.expires_at) - Date.now()
    if (Number.isFinite(ms)) {
      const daysLeft = Math.ceil(ms / 86400000)
      if (daysLeft <= 0) {
        return {
          key: 'expired',
          label: 'Expired',
          shortLabel: 'Expired',
          urgent: true,
          stage,
          daysLeft: 0,
          isSentForThisGallery,
        }
      }
      if (daysLeft <= 14) {
        const lbl = daysLeft === 1 ? 'Expiring tomorrow' : `Expiring in ${daysLeft} days`
        return {
          key: 'expiring',
          label: lbl,
          shortLabel: lbl,
          urgent: true,
          stage,
          daysLeft,
          isSentForThisGallery,
        }
      }
    }
  }

  if (hasFavorites) {
    return {
      key: 'favorites',
      label: 'Favorites picked',
      shortLabel: 'Favorites picked',
      urgent: false,
      stage: 3,
      daysLeft: null,
      isSentForThisGallery,
    }
  }
  if (opened) {
    const who = sessionWord(s?.session_type) === 'couple' ? 'Couple opened' : 'Client opened'
    return {
      key: 'opened',
      label: who,
      shortLabel: who,
      urgent: false,
      stage: 2,
      daysLeft: null,
      isSentForThisGallery,
    }
  }
  if (isSentForThisGallery) {
    return {
      key: 'sent',
      label: 'Sent',
      shortLabel: 'Sent',
      urgent: false,
      stage: 1,
      daysLeft: null,
      isSentForThisGallery: true,
    }
  }
  if (g.status === 'published') {
    return {
      key: 'published_unsent',
      label: 'Published (not sent yet)',
      shortLabel: 'Ready to send',
      urgent: false,
      stage: 0,
      daysLeft: null,
      isSentForThisGallery: false,
    }
  }
  return {
    key: 'draft',
    label: 'Draft (not sent yet)',
    shortLabel: 'Draft',
    urgent: false,
    stage: 0,
    daysLeft: null,
    isSentForThisGallery: false,
  }
}

function needsAttention(g: GalleryCard, s: Sess | undefined, st: StatusInfo): boolean {
  if (st.key === 'expired') return false
  if (st.key === 'expiring') return true
  if (st.key === 'published_unsent') return true
  if (st.key === 'draft' && g.photo_count > 0) return true
  if (st.key === 'opened' && s?.gallery_opened_at && g.favorites_count === 0) {
    const ageDays = (Date.now() - Date.parse(s.gallery_opened_at)) / 86400000
    if (ageDays >= 3) return true
  }
  if (st.key === 'sent' && s?.gallery_sent_at && !s.gallery_opened_at) {
    const ageDays = (Date.now() - Date.parse(s.gallery_sent_at)) / 86400000
    if (ageDays >= 3) return true
  }
  return false
}

function formatShortDate(iso: string | null | undefined, dateOnly = false): string {
  if (!iso) return ''
  const d = dateOnly ? new Date(`${iso}T00:00:00`) : new Date(iso)
  if (!Number.isFinite(d.getTime())) return ''
  return d.toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' })
}

export default function GalleriesPage() {
  const router = useRouter()
  const [userId, setUserId] = useState<string | null>(null)
  const [rows, setRows] = useState<GalleryCard[] | null>(null)
  const [sessions, setSessions] = useState<Sess[]>([])
  const [typeLabels, setTypeLabels] = useState<Record<string, string>>({})
  const [title, setTitle] = useState('')
  const [showNew, setShowNew] = useState(false)
  const [creating, setCreating] = useState(false)
  const [importFrom, setImportFrom] = useState('')
  const [photoMode, setPhotoMode] = useState<'upload' | 'import'>('upload')
  const [importMsg, setImportMsg] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [toast, setToast] = useState<string | null>(null)
  const [copied, setCopied] = useState<string | null>(null)
  const [sessionPick, setSessionPick] = useState('')
  const [filter, setFilter] = useState<FilterKey>('all')
  const [sort, setSort] = useState<SortKey>('newest')
  const [q, setQ] = useState('')
  const [openMenuId, setOpenMenuId] = useState<string | null>(null)
  const [renameTarget, setRenameTarget] = useState<{ id: string; title: string } | null>(null)
  const [renameBusy, setRenameBusy] = useState(false)
  const [deleteTarget, setDeleteTarget] = useState<GalleryCard | null>(null)
  const [deleteBusy, setDeleteBusy] = useState(false)
  const [sendTarget, setSendTarget] = useState<{ gallery: GalleryCard; session: Sess; resend: boolean } | null>(null)
  const [sendBusy, setSendBusy] = useState(false)
  const [brokenCovers, setBrokenCovers] = useState<Set<string>>(new Set())

  const prefilled = useRef(false)
  const backfilled = useRef(false)

  const flash = useCallback((msg: string) => {
    setToast(msg)
    window.setTimeout(() => setToast((cur) => (cur === msg ? null : cur)), 2600)
  }, [])

  const load = useCallback(async () => {
    const sb = supabase
    if (!sb) return
    const { data: authData } = await sb.auth.getSession()
    const sess = authData.session
    if (!sess) {
      router.replace('/login?next=' + encodeURIComponent('/galleries' + window.location.search))
      return
    }
    setUserId(sess.user.id)
    setError(null)

    try {
      const res = await fetch('/api/gallery/overview', {
        headers: { Authorization: 'Bearer ' + sess.access_token },
        cache: 'no-store',
      })
      const json = await res.json().catch(() => ({}))
      if (!res.ok) {
        setError(json.error || 'Could not load galleries.')
        return
      }
      const list = (json.galleries ?? []) as GalleryCard[]
      setRows(list)
      setSessions((json.sessions ?? []) as Sess[])
      setTypeLabels((json.typeLabels ?? {}) as Record<string, string>)

      // Backfill public cover images once for published galleries that don't have one yet.
      const missing = list.filter((g) => g.status === 'published' && !g.cover_path && g.photo_count > 0)
      if (missing.length > 0 && !backfilled.current) {
        backfilled.current = true
        void (async () => {
          const uid = sess.user.id
          let n = 0
          for (const g of missing) {
            const qPh = sb.from('gallery_photos').select('web_path, thumb_path').eq('gallery_id', g.id)
            const { data: ph } = g.cover_photo_id
              ? await qPh.eq('id', g.cover_photo_id).limit(1)
              : await qPh.order('sort_order', { ascending: true }).limit(1)
            const src = ph?.[0]?.web_path ?? ph?.[0]?.thumb_path
            if (!src) continue
            const dl = await sb.storage.from('galleries').download(src)
            if (dl.error || !dl.data) continue
            const path = `${uid}/${g.id}-${Date.now()}.jpg`
            const up = await sb.storage.from('gallery-covers').upload(path, dl.data, { contentType: 'image/jpeg', upsert: true })
            if (up.error) continue
            const { error: ue } = await sb.from('galleries').update({ cover_path: path }).eq('id', g.id)
            if (!ue) n++
          }
          if (n > 0) void load()
        })()
      }
    } catch {
      setError('Could not load galleries. Please refresh the page.')
    }
  }, [router])

  useEffect(() => {
    void load()
  }, [load])

  // Close menus & modals on Escape / outside click.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setOpenMenuId(null)
        setRenameTarget(null)
        setDeleteTarget(null)
        setSendTarget(null)
      }
    }
    const onClick = () => setOpenMenuId(null)
    document.addEventListener('keydown', onKey)
    document.addEventListener('click', onClick)
    return () => {
      document.removeEventListener('keydown', onKey)
      document.removeEventListener('click', onClick)
    }
  }, [])

  // Opened from "Create gallery" on a session: prefill the new-gallery form.
  useEffect(() => {
    if (prefilled.current || sessions.length === 0) return
    prefilled.current = true
    const sid = new URLSearchParams(window.location.search).get('session')
    if (!sid) return
    const x = sessions.find((v) => v.id === sid)
    if (!x) return
    setShowNew(true)
    setSessionPick(sid)
    if (x.names) setTitle(x.names)
  }, [sessions])

  async function importFromShoot(sb: NonNullable<typeof supabase>, srcId: string, newId: string) {
    const uid = userId
    if (!uid) throw new Error('Not signed in.')
    const BUCKET = 'galleries'
    const all: Record<string, unknown>[] = []
    for (let from = 0; ; from += 1000) {
      const { data: ph, error: pe } = await sb.from('gallery_photos').select('*').eq('gallery_id', srcId).order('sort_order', { ascending: true }).range(from, from + 999)
      if (pe) throw pe
      all.push(...((ph ?? []) as Record<string, unknown>[]))
      if (!ph || ph.length < 1000) break
    }
    const keep = all.filter((p) => p.cull_label !== 'reject')
    if (keep.length === 0) throw new Error('That shoot has no photos to import.')
    const bucket = sb.storage.from(BUCKET)
    const idMap = new Map<string, string>()
    const out: Record<string, unknown>[] = []
    const queue = keep.map((p, i) => ({ p, i }))
    let done = 0
    async function worker() {
      for (;;) {
        const job = queue.shift()
        if (!job) return
        const { p, i } = job
        const nid = crypto.randomUUID()
        const dir = `${uid}/${newId}/${nid}`
        const cp = async (src: unknown, name: string): Promise<string | null> => {
          if (typeof src !== 'string' || !src) return null
          const dest = `${dir}/${name}`
          const { error: ce } = await bucket.copy(src, dest)
          if (ce) throw ce
          return dest
        }
        const ext = typeof p.orig_path === 'string' ? (p.orig_path.split('.').pop() ?? 'jpg') : 'jpg'
        const orig = await cp(p.orig_path, `orig.${ext}`)
        const web = await cp(p.web_path, 'web.jpg')
        const thumb = await cp(p.thumb_path, 'thumb.jpg')
        const full = await cp(p.full_path, 'full.jpg')
        out.push({
          id: nid, gallery_id: newId, owner_id: uid, filename: p.filename,
          orig_path: orig, web_path: web, thumb_path: thumb, full_path: full,
          width: p.width, height: p.height, size_bytes: p.size_bytes, extra_bytes: p.extra_bytes, sort_order: i,
          ...(p.taken_at ? { taken_at: p.taken_at } : {}),
          ...(p.enhanced != null ? { enhanced: p.enhanced } : {}),
        })
        idMap.set(String(p.id), nid)
        done++
        setImportMsg(`Importing photos… ${done} of ${keep.length}`)
      }
    }
    await Promise.all(Array.from({ length: 6 }, () => worker()))
    out.sort((x, y) => Number(x.sort_order) - Number(y.sort_order))
    for (let i = 0; i < out.length; i += 100) {
      const { error: ie } = await sb.from('gallery_photos').insert(out.slice(i, i + 100))
      if (ie) throw ie
    }
    const src = (rows ?? []).find((g) => g.id === srcId)
    const newCover = src?.cover_photo_id ? idMap.get(src.cover_photo_id) : undefined
    if (newCover) await sb.from('galleries').update({ cover_photo_id: newCover }).eq('id', newId)
    setImportMsg(null)
  }

  async function createGallery(e: React.FormEvent) {
    e.preventDefault()
    if (!supabase || !userId || !title.trim()) return
    const sb = supabase
    setCreating(true)
    setError(null)
    const { data, error: err } = await sb
      .from('galleries')
      .insert({ owner_id: userId, title: title.trim(), session_id: sessionPick || null })
      .select('id')
      .single()
    if (err || !data) {
      setCreating(false)
      setError(err?.message ?? 'Could not create the gallery.')
      return
    }
    if (sessionPick) {
      await sb.from('weddings').update({ shoot_completed_at: new Date().toISOString() }).eq('id', sessionPick).is('shoot_completed_at', null)
    }
    if (importFrom) {
      try {
        await importFromShoot(sb, importFrom, data.id)
      } catch (ex) {
        setCreating(false)
        setImportMsg(null)
        setError((ex as { message?: string })?.message ?? 'The import stopped part-way. Open the new gallery to see what came across.')
        return
      }
    }
    setCreating(false)
    router.push(`/galleries/${data.id}`)
  }

  function copyLink(g: GalleryCard) {
    navigator.clipboard?.writeText(`${window.location.origin}/g/${g.token}`)
    setCopied(g.id)
    flash('Gallery link copied.')
    window.setTimeout(() => setCopied((c) => (c === g.id ? null : c)), 1800)
  }

  async function confirmRename(e: React.FormEvent) {
    e.preventDefault()
    const sb = supabase
    if (!sb || !renameTarget) return
    const nextTitle = renameTarget.title.trim()
    if (!nextTitle) return
    setRenameBusy(true)
    const { error: e2 } = await sb.from('galleries').update({ title: nextTitle }).eq('id', renameTarget.id)
    setRenameBusy(false)
    if (e2) { setError(e2.message); return }
    setRows((prev) => prev ? prev.map((g) => g.id === renameTarget.id ? { ...g, title: nextTitle } : g) : prev)
    setRenameTarget(null)
    flash('Gallery renamed.')
  }

  async function confirmDelete() {
    const sb = supabase
    if (!sb || !deleteTarget) return
    setDeleteBusy(true)
    setError(null)
    try {
      const target = deleteTarget
      const paths: string[] = []
      for (let from = 0; ; from += 1000) {
        const { data: ph } = await sb
          .from('gallery_photos')
          .select('orig_path, web_path, thumb_path, full_path, pre_web_path, pre_thumb_path, pre_full_path')
          .eq('gallery_id', target.id)
          .range(from, from + 999)
        const batch = (ph ?? []) as Record<string, string | null>[]
        for (const p of batch) {
          for (const k of ['orig_path', 'web_path', 'thumb_path', 'full_path', 'pre_web_path', 'pre_thumb_path', 'pre_full_path']) {
            if (p[k]) paths.push(p[k] as string)
          }
        }
        if (batch.length < 1000) break
      }
      for (let i = 0; i < paths.length; i += 100) {
        await sb.storage.from('galleries').remove(paths.slice(i, i + 100))
      }
      if (target.cover_path) {
        await sb.storage.from('gallery-covers').remove([target.cover_path])
      }
      const { error: delErr } = await sb.from('galleries').delete().eq('id', target.id)
      if (delErr) { setError(delErr.message); return }
      setRows((prev) => (prev ? prev.filter((g) => g.id !== target.id) : prev))
      setDeleteTarget(null)
      flash('Gallery deleted.')
    } finally {
      setDeleteBusy(false)
    }
  }

  async function confirmSend() {
    const sb = supabase
    if (!sb || !sendTarget) return
    setSendBusy(true)
    setError(null)
    try {
      const { gallery: g, session: s, resend } = sendTarget
      const { data: wd } = await sb.from('weddings').select('couple_user_id').eq('id', s.id).maybeSingle()
      const err = await sendGalleryToClient(sb, {
        weddingId: s.id,
        coupleUserId: (wd as { couple_user_id?: string | null } | null)?.couple_user_id ?? null,
        token: g.token,
        expiresAt: g.expires_at,
        pin: '',
        alreadySent: resend,
      })
      if (err) { setError(err); return }
      setSendTarget(null)
      flash(resend ? 'Update sent to client.' : 'Gallery sent to client.')
      await load()
    } finally {
      setSendBusy(false)
    }
  }

  const sessById = useMemo(() => new Map(sessions.map((x) => [x.id, x])), [sessions])

  const computed = useMemo(() => {
    const list = rows ?? []
    return list.map((g) => {
      const s = g.session_id ? sessById.get(g.session_id) : undefined
      const st = getGalleryStatus(g, s)
      const attn = needsAttention(g, s, st)
      return { g, s, st, attn }
    })
  }, [rows, sessById])

  const counts = useMemo(() => {
    const c = { all: 0, draft: 0, sent: 0, attention: 0, expired: 0 }
    for (const item of computed) {
      c.all++
      if (item.g.status === 'draft') c.draft++
      if (item.st.isSentForThisGallery && item.st.key !== 'expired') c.sent++
      if (item.attn) c.attention++
      if (item.st.key === 'expired') c.expired++
    }
    return c
  }, [computed])

  const visible = useMemo(() => {
    const needle = q.trim().toLowerCase()
    return computed.filter(({ g, s, st, attn }) => {
      if (filter === 'draft' && g.status !== 'draft') return false
      if (filter === 'sent' && !(st.isSentForThisGallery && st.key !== 'expired')) return false
      if (filter === 'attention' && !attn) return false
      if (filter === 'expired' && st.key !== 'expired') return false
      if (needle) {
        const typeText = s?.session_type ? (typeLabels[s.session_type] ?? s.session_type) : ''
        const hay = `${g.title} ${s?.names ?? ''} ${typeText} ${g.collection ?? ''}`.toLowerCase()
        if (!hay.includes(needle)) return false
      }
      return true
    })
  }, [computed, filter, q, typeLabels])

  const sortedAndGrouped = useMemo(() => {
    const sortDate = (item: (typeof visible)[number]) => {
      if (sort === 'shoot' && item.s?.wedding_date) return new Date(`${item.s.wedding_date}T00:00:00`).getTime()
      return new Date(item.g.created_at).getTime()
    }
    const arr = [...visible]
    if (sort === 'name') {
      arr.sort((a, b) => a.g.title.localeCompare(b.g.title))
      return [{ label: null as string | null, items: arr }]
    }
    arr.sort((a, b) => sortDate(b) - sortDate(a))
    const groups: { label: string | null; items: typeof visible }[] = []
    for (const item of arr) {
      const d = new Date(sortDate(item))
      const label = d.toLocaleDateString(undefined, { month: 'long', year: 'numeric' })
      const last = groups[groups.length - 1]
      if (last && last.label === label) last.items.push(item)
      else groups.push({ label, items: [item] })
    }
    return groups
  }, [visible, sort])

  const filters: { key: FilterKey; label: string; count: number }[] = [
    { key: 'all', label: 'All', count: counts.all },
    { key: 'draft', label: 'Drafts', count: counts.draft },
    { key: 'sent', label: 'Sent', count: counts.sent },
    { key: 'attention', label: 'Needs attention', count: counts.attention },
    { key: 'expired', label: 'Expired', count: counts.expired },
  ]

  return (
    <div className="min-h-[100svh] bg-paper xl:pl-60">
      <DashboardHeader active="galleries" />

      <main className="mx-auto w-full max-w-6xl px-6 py-8">
        <GallerySectionTabs />

        <PageHeader
          eyebrow="Galleries"
          title="Client galleries"
          sub="Deliver photos, track opens and favorites, and keep every gallery moving forward."
        >
          {!showNew && (
            <button type="button" onClick={() => setShowNew(true)} className={BTN_PRIMARY}>
              + New gallery
            </button>
          )}
        </PageHeader>

        {showNew && (
          <form onSubmit={createGallery} className={`mb-8 rounded-3xl border border-white/80 bg-white/75 p-6 sm:p-8 backdrop-blur-xl ${CARD_SHADOW}`}>
            <div className="mb-5 flex items-center justify-between gap-3">
              <p className="font-fraunces text-2xl font-semibold text-ink">New gallery</p>
              <button
                type="button"
                onClick={() => { setShowNew(false); setTitle(''); setSessionPick(''); setImportFrom('') }}
                aria-label="Close new gallery form"
                className={`rounded-full p-2 text-ink-soft transition hover:bg-black/5 hover:text-ink ${FOCUS_RING}`}
              >
                <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" aria-hidden><path d="M18 6 6 18M6 6l12 12" /></svg>
              </button>
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label htmlFor="new-gal-title" className="mb-1.5 block text-sm font-medium text-ink">Gallery name</label>
                <input
                  id="new-gal-title"
                  autoFocus
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="e.g. The Cooks Wedding"
                  className={`w-full rounded-2xl border border-line bg-white px-4 py-3 text-sm text-ink placeholder:text-ink-soft/60 focus:border-twilight ${FOCUS_RING}`}
                />
              </div>
              <div>
                <label htmlFor="new-gal-session" className="mb-1.5 block text-sm font-medium text-ink">Session <span className="font-normal text-ink-soft">(optional)</span></label>
                <Select
                  id="new-gal-session"
                  value={sessionPick}
                  onChange={(e) => {
                    const v = e.target.value
                    setSessionPick(v)
                    const picked = sessions.find((x) => x.id === v)
                    if (picked?.names && !title.trim()) setTitle(picked.names)
                  }}
                  className={`w-full rounded-2xl border border-line bg-white px-4 py-3 text-sm text-ink focus:border-twilight ${FOCUS_RING}`}
                >
                  <option value="">No session yet</option>
                  {sessions.map((x) => (
                    <option key={x.id} value={x.id}>
                      {x.names || 'Untitled'}{x.wedding_date ? ` · ${formatShortDate(x.wedding_date, true)}` : ''}
                    </option>
                  ))}
                </Select>
                <p className="mt-1.5 text-xs text-ink-soft">Link this gallery to one of your sessions.</p>
              </div>
            </div>
            <div className="mt-5">
              <p className="mb-2 text-sm font-medium text-ink">Photos</p>
              <div className="grid gap-3 sm:grid-cols-2">
                <button
                  type="button"
                  onClick={() => { setPhotoMode('upload'); setImportFrom('') }}
                  className={`rounded-2xl border p-4 text-left transition ${FOCUS_RING} ${photoMode === 'upload' ? 'border-twilight bg-twilight/10 ring-2 ring-twilight/25' : 'border-line bg-white/70 hover:bg-white'}`}
                >
                  <p className="font-fraunces text-lg font-semibold text-ink">Upload from my computer</p>
                  <p className="mt-1 text-xs font-medium text-ink-soft">Pick your edited files on the next screen.</p>
                </button>
                <button
                  type="button"
                  onClick={() => setPhotoMode('import')}
                  className={`rounded-2xl border p-4 text-left transition ${FOCUS_RING} ${photoMode === 'import' ? 'border-twilight bg-twilight/10 ring-2 ring-twilight/25' : 'border-line bg-white/70 hover:bg-white'}`}
                >
                  <p className="font-fraunces text-lg font-semibold text-ink">Use edits from the Editing Room</p>
                  <p className="mt-1 text-xs font-medium text-ink-soft">Copies the photos you kept. The original stays intact.</p>
                </button>
              </div>
              {photoMode === 'import' && (
                <Select
                  value={importFrom}
                  onChange={(e) => setImportFrom(e.target.value)}
                  className={`mt-3 w-full rounded-2xl border border-line bg-white px-4 py-3 text-sm text-ink focus:border-twilight ${FOCUS_RING}`}
                >
                  <option value="">Choose a shoot…</option>
                  {(rows ?? [])
                    .filter((g) => g.photo_count > 0)
                    .map((g) => (
                      <option key={g.id} value={g.id}>
                        {g.title} ({g.photo_count} {g.photo_count === 1 ? 'photo' : 'photos'})
                      </option>
                    ))}
                </Select>
              )}
              {importMsg && <p className="mt-2 text-sm font-medium text-twilight">{importMsg}</p>}
            </div>
            <div className="mt-6 flex flex-wrap gap-3">
              <button
                type="submit"
                disabled={creating || !title.trim() || (photoMode === 'import' && !importFrom)}
                className={BTN_PRIMARY}
              >
                {creating ? 'Creating…' : 'Create gallery'}
              </button>
              <button type="button" onClick={() => { setShowNew(false); setTitle(''); setSessionPick(''); setImportFrom('') }} className={BTN_GHOST}>
                Cancel
              </button>
            </div>
          </form>
        )}

        {toast && (
          <div role="status" className="mb-5 inline-flex items-center gap-2 rounded-full border border-white/80 bg-white/85 px-4 py-2 text-sm font-medium text-ink shadow-[0_8px_20px_-12px_rgba(90,50,60,0.4)]">
            <svg viewBox="0 0 24 24" className="h-4 w-4 text-twilight" fill="none" stroke="currentColor" strokeWidth={2.2} strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d="m5 13 4 4L19 7" /></svg>
            {toast}
          </div>
        )}

        {error && (
          <div role="alert" className="mb-5 rounded-2xl border border-line bg-white/85 px-4 py-3 text-sm font-medium text-ink shadow-sm">
            {error}
          </div>
        )}

        {rows && rows.length > 0 && (
          <div className="mb-6 flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
            <div className="flex max-w-full flex-wrap items-center gap-2">
              {filters.map((f) => {
                const active = filter === f.key
                return (
                  <button
                    key={f.key}
                    type="button"
                    onClick={() => setFilter(f.key)}
                    aria-pressed={active}
                    className={
                      `inline-flex items-center gap-1.5 whitespace-nowrap rounded-full px-3.5 py-2 text-sm font-medium transition ${FOCUS_RING} ` +
                      (active
                        ? 'bg-twilight text-white shadow-[0_8px_20px_-12px_rgba(90,50,60,0.55)]'
                        : 'border border-white/80 bg-white/75 text-ink hover:border-twilight/60')
                    }
                  >
                    <span>{f.label}</span>
                    <span className={`rounded-full px-1.5 py-0.5 font-mono text-xs tabular-nums [font-variant-numeric:slashed-zero] ${active ? 'bg-white/20 text-white' : 'bg-paper-deep text-ink-soft'}`}>
                      {f.count}
                    </span>
                  </button>
                )
              })}
            </div>
            <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
              <div className="relative flex-1 sm:w-56">
                <svg viewBox="0 0 24 24" className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-soft" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" aria-hidden><circle cx="11" cy="11" r="7" /><path d="m20 20-3.5-3.5" /></svg>
                <input
                  value={q}
                  onChange={(e) => setQ(e.target.value)}
                  placeholder="Search galleries"
                  aria-label="Search galleries"
                  className={`w-full rounded-full border border-white/80 bg-white/75 py-2 pl-10 pr-4 text-sm text-ink placeholder:text-ink-soft/70 focus:border-twilight ${FOCUS_RING}`}
                />
              </div>
              <Select
                value={sort}
                onChange={(e) => setSort(e.target.value as SortKey)}
                aria-label="Sort galleries"
                className={`rounded-full border border-white/80 bg-white/75 py-2 pl-4 pr-9 text-sm font-medium text-ink focus:border-twilight ${FOCUS_RING}`}
              >
                <option value="newest">Sort: Newest</option>
                <option value="shoot">Sort: Shoot date</option>
                <option value="name">Sort: Name A–Z</option>
              </Select>
            </div>
          </div>
        )}

        {rows === null ? (
          <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {[0, 1, 2].map((i) => (
              <div key={i} className={`overflow-hidden rounded-2xl border border-white/80 bg-white/60 ${CARD_SHADOW}`}>
                <div className="aspect-[4/3] w-full animate-pulse bg-paper-deep/80" />
                <div className="grid grid-cols-3 gap-1 p-1">
                  <div className="h-12 animate-pulse rounded bg-paper-deep/60" />
                  <div className="h-12 animate-pulse rounded bg-paper-deep/60" />
                  <div className="h-12 animate-pulse rounded bg-paper-deep/60" />
                </div>
                <div className="space-y-2 p-4">
                  <div className="h-5 w-2/3 animate-pulse rounded bg-paper-deep/80" />
                  <div className="h-4 w-1/2 animate-pulse rounded bg-paper-deep/60" />
                </div>
              </div>
            ))}
          </div>
        ) : rows.length === 0 ? (
          <div className={`rounded-3xl border border-dashed border-twilight/40 bg-white/70 px-6 py-16 text-center backdrop-blur-xl ${CARD_SHADOW}`}>
            <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-paper-deep text-twilight">
              <svg viewBox="0 0 24 24" className="h-7 w-7" fill="none" stroke="currentColor" strokeWidth={1.7} strokeLinecap="round" strokeLinejoin="round" aria-hidden>
                <rect x="3" y="4" width="18" height="16" rx="3" />
                <circle cx="9" cy="10" r="1.5" />
                <path d="m21 15-4.5-4.5L7 20" />
              </svg>
            </div>
            <p className="font-fraunces text-2xl font-semibold text-ink">No client galleries yet</p>
            <p className="mx-auto mt-2 max-w-md text-sm text-ink-soft">Create your first gallery to upload edited photos, share a private link, and let clients pick their favorites.</p>
            <button type="button" onClick={() => setShowNew(true)} className={`mt-6 ${BTN_PRIMARY}`}>
              + Create your first gallery
            </button>
          </div>
        ) : visible.length === 0 ? (
          <div className={`rounded-2xl border border-white/80 bg-white/70 px-6 py-12 text-center ${CARD_SHADOW}`}>
            <p className="font-fraunces text-xl font-semibold text-ink">No galleries match</p>
            <p className="mt-1 text-sm text-ink-soft">Try another filter or clear your search.</p>
            <button
              type="button"
              onClick={() => { setFilter('all'); setQ('') }}
              className={`mt-4 ${BTN_GHOST}`}
            >
              Show all galleries
            </button>
          </div>
        ) : (
          <div className="space-y-10">
            {sortedAndGrouped.map((grp) => (
              <section key={grp.label ?? 'all'}>
                {grp.label && (
                  <h2 className="mb-4 font-fraunces text-xl font-semibold text-ink">{grp.label}</h2>
                )}
                <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
                  {grp.items.map(({ g, s, st }) => {
                    const usePublicCover = !!g.cover_path && !brokenCovers.has(g.id)
                    const mainCover = usePublicCover ? `${COVER_BASE}${g.cover_path}` : (g.thumbs[0] ?? null)
                    const stripSources = usePublicCover ? g.thumbs.slice(0, 3) : g.thumbs.slice(1, 4)
                    const typeLabel = s?.session_type ? (typeLabels[s.session_type] ?? s.session_type) : null
                    const clientDistinct = s?.names && s.names.trim().toLowerCase() !== g.title.trim().toLowerCase() ? s.names.trim() : null
                    const salesDollars = Math.round(g.sales_cents / 100)
                    const canSend = g.status === 'published' && !!s && st.key !== 'expired'
                    const menuOpen = openMenuId === g.id

                    return (
                      <article
                        key={g.id}
                        className={`group relative flex h-full flex-col rounded-2xl border border-white/85 bg-white/75 backdrop-blur-xl transition-transform duration-200 hover:-translate-y-0.5 ${CARD_SHADOW}`}
                      >
                        {/* Media top: cover + 3-thumbnail strip, or matching drop-zone empty state */}
                        <div className="relative overflow-hidden rounded-t-2xl bg-paper-deep/60">
                          <Link
                            href={`/galleries/${g.id}`}
                            className={`block ${FOCUS_RING}`}
                            aria-label={g.photo_count === 0 ? `Add photos to ${g.title}` : `Open ${g.title}`}
                          >
                            {mainCover ? (
                              <>
                                <div className="relative aspect-[4/3] w-full overflow-hidden bg-paper-deep">
                                  {/* eslint-disable-next-line @next/next/no-img-element */}
                                  <img
                                    src={mainCover}
                                    alt=""
                                    loading="lazy"
                                    onError={() => {
                                      if (usePublicCover) setBrokenCovers((prev) => new Set(prev).add(g.id))
                                    }}
                                    className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-[1.03]"
                                  />
                                  <div
                                    className="pointer-events-none absolute inset-x-0 bottom-0 h-20"
                                    style={{ background: 'linear-gradient(to top, rgba(42,31,36,0.48) 0%, rgba(42,31,36,0.16) 55%, transparent 100%)' }}
                                  />
                                </div>
                                <div className="grid grid-cols-3 gap-1 bg-white/85 p-1">
                                  {[0, 1, 2].map((idx) => {
                                    const src = stripSources[idx]
                                    return (
                                      <div key={idx} className="h-12 overflow-hidden rounded-lg bg-paper-deep/70">
                                        {src ? (
                                          // eslint-disable-next-line @next/next/no-img-element
                                          <img src={src} alt="" loading="lazy" className="h-full w-full object-cover" />
                                        ) : null}
                                      </div>
                                    )
                                  })}
                                </div>
                              </>
                            ) : (
                              <div className="flex flex-col">
                                <div className="flex aspect-[4/3] w-full flex-col items-center justify-center p-5 text-center">
                                  <div className="flex h-full w-full flex-col items-center justify-center rounded-xl border-2 border-dashed border-twilight/35 bg-white/55 px-4 transition group-hover:border-twilight/70 group-hover:bg-white/75">
                                    <div className="mb-2.5 flex h-11 w-11 items-center justify-center rounded-full bg-paper-deep text-twilight">
                                      <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" aria-hidden>
                                        <path d="M12 16V8m0 0-3 3m3-3 3 3" />
                                        <rect x="3" y="4" width="18" height="16" rx="3" />
                                      </svg>
                                    </div>
                                    <p className="font-fraunces text-base font-semibold text-ink">Add photos</p>
                                    <p className="mt-0.5 text-xs font-medium text-ink-soft">Open to upload or import edits</p>
                                  </div>
                                </div>
                                <div className="grid grid-cols-3 gap-1 bg-white/85 p-1">
                                  {[0, 1, 2].map((idx) => (
                                    <div key={idx} className="h-12 rounded-lg border border-dashed border-line bg-paper-deep/35" />
                                  ))}
                                </div>
                              </div>
                            )}
                          </Link>

                          {/* Status pill (words, never color-only) */}
                          <span
                            className={
                              'pointer-events-none absolute left-3 top-3 inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-semibold shadow-[0_6px_16px_-8px_rgba(42,31,36,0.45)] ' +
                              (st.key === 'expired'
                                ? 'bg-ink text-white'
                                : st.urgent
                                  ? 'bg-twilight text-white'
                                  : st.key === 'favorites' || st.key === 'opened' || st.key === 'sent'
                                    ? 'bg-twilight/95 text-white'
                                    : 'border border-white/80 bg-white/95 text-ink')
                            }
                          >
                            {st.urgent && (
                              <svg viewBox="0 0 24 24" className="h-3.5 w-3.5" fill="none" stroke="currentColor" strokeWidth={2.2} strokeLinecap="round" aria-hidden>
                                <circle cx="12" cy="12" r="9" />
                                <path d="M12 7v5l3 2" />
                              </svg>
                            )}
                            {st.shortLabel}
                          </span>

                          {g.sneak_peek_sent_at && !st.isSentForThisGallery && g.status !== 'published' && (
                            <span className="pointer-events-none absolute left-3 top-11 rounded-full border border-white/80 bg-white/95 px-2.5 py-0.5 text-xs font-medium text-ink shadow-sm">
                              Sneak peek sent
                            </span>
                          )}

                          {/* Quick actions on hover / keyboard focus (group fade) */}
                          <div className="pointer-events-none absolute inset-x-2 top-[calc(75%_-_2.25rem)] flex items-center justify-center gap-1.5 opacity-0 transition-opacity duration-200 group-hover:pointer-events-auto group-hover:opacity-100 group-focus-within:pointer-events-auto group-focus-within:opacity-100">
                            <Link
                              href={`/galleries/${g.id}`}
                              className={`whitespace-nowrap rounded-full bg-white/95 px-3 py-1.5 text-xs font-semibold text-ink shadow-[0_6px_16px_-6px_rgba(42,31,36,0.45)] transition hover:bg-white ${FOCUS_RING}`}
                            >
                              Open
                            </Link>
                            {g.status === 'published' && (
                              <>
                                <button
                                  type="button"
                                  onClick={() => copyLink(g)}
                                  className={`whitespace-nowrap rounded-full bg-white/95 px-3 py-1.5 text-xs font-semibold text-ink shadow-[0_6px_16px_-6px_rgba(42,31,36,0.45)] transition hover:bg-white ${FOCUS_RING}`}
                                >
                                  {copied === g.id ? 'Copied' : 'Copy link'}
                                </button>
                                <a
                                  href={`/g/${g.token}`}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className={`whitespace-nowrap rounded-full bg-white/95 px-3 py-1.5 text-xs font-semibold text-ink shadow-[0_6px_16px_-6px_rgba(42,31,36,0.45)] transition hover:bg-white ${FOCUS_RING}`}
                                  aria-label={`Preview ${g.title} as client`}
                                >
                                  Preview
                                </a>
                              </>
                            )}
                            {canSend && !st.isSentForThisGallery && s && (
                              <button
                                type="button"
                                onClick={() => setSendTarget({ gallery: g, session: s, resend: false })}
                                className={`whitespace-nowrap rounded-full bg-twilight px-3 py-1.5 text-xs font-semibold text-white shadow-[0_6px_16px_-6px_rgba(42,31,36,0.5)] transition hover:opacity-90 ${FOCUS_RING}`}
                              >
                                Send
                              </button>
                            )}
                          </div>

                          {/* Overflow menu trigger */}
                          <button
                            type="button"
                            aria-label={`More actions for ${g.title}`}
                            aria-expanded={menuOpen}
                            aria-haspopup="menu"
                            onClick={(e) => {
                              e.stopPropagation()
                              setOpenMenuId((cur) => (cur === g.id ? null : g.id))
                            }}
                            className={`absolute right-3 top-3 flex h-8 w-8 items-center justify-center rounded-full border border-white/80 bg-white/95 text-ink shadow-[0_6px_16px_-8px_rgba(42,31,36,0.45)] transition hover:bg-white ${FOCUS_RING}`}
                          >
                            <svg viewBox="0 0 24 24" className="h-4 w-4" fill="currentColor" aria-hidden>
                              <circle cx="5" cy="12" r="1.75" />
                              <circle cx="12" cy="12" r="1.75" />
                              <circle cx="19" cy="12" r="1.75" />
                            </svg>
                          </button>
                        </div>

                        {/* Dropdown menu rendered outside overflow-hidden */}
                        {menuOpen && (
                          <div
                            role="menu"
                            onClick={(e) => e.stopPropagation()}
                            className="absolute right-3 top-12 z-30 w-52 rounded-2xl border border-white/90 bg-[#FFFCF8] p-1.5 shadow-[0_18px_40px_-16px_rgba(90,50,60,0.5)]"
                          >
                            <Link
                              role="menuitem"
                              href={`/galleries/${g.id}`}
                              className={`flex w-full items-center gap-2 rounded-xl px-3 py-2 text-sm font-medium text-ink transition hover:bg-paper-deep ${FOCUS_RING}`}
                            >
                              Open gallery
                            </Link>
                            {g.status === 'published' && (
                              <>
                                <button
                                  type="button"
                                  role="menuitem"
                                  onClick={() => { setOpenMenuId(null); copyLink(g) }}
                                  className={`flex w-full items-center gap-2 rounded-xl px-3 py-2 text-left text-sm font-medium text-ink transition hover:bg-paper-deep ${FOCUS_RING}`}
                                >
                                  Copy link
                                </button>
                                <a
                                  role="menuitem"
                                  href={`/g/${g.token}`}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  onClick={() => setOpenMenuId(null)}
                                  className={`flex w-full items-center gap-2 rounded-xl px-3 py-2 text-sm font-medium text-ink transition hover:bg-paper-deep ${FOCUS_RING}`}
                                >
                                  Preview as client
                                </a>
                              </>
                            )}
                            {canSend && s && (
                              <button
                                type="button"
                                role="menuitem"
                                onClick={() => { setOpenMenuId(null); setSendTarget({ gallery: g, session: s, resend: st.isSentForThisGallery }) }}
                                className={`flex w-full items-center gap-2 rounded-xl px-3 py-2 text-left text-sm font-medium text-ink transition hover:bg-paper-deep ${FOCUS_RING}`}
                              >
                                {st.isSentForThisGallery ? 'Resend to client' : 'Send to client'}
                              </button>
                            )}
                            <button
                              type="button"
                              role="menuitem"
                              onClick={() => { setOpenMenuId(null); setRenameTarget({ id: g.id, title: g.title }) }}
                              className={`flex w-full items-center gap-2 rounded-xl px-3 py-2 text-left text-sm font-medium text-ink transition hover:bg-paper-deep ${FOCUS_RING}`}
                            >
                              Rename
                            </button>
                            <Link
                              role="menuitem"
                              href="/galleries/site"
                              className={`flex w-full items-center gap-2 rounded-xl px-3 py-2 text-sm font-medium text-ink transition hover:bg-paper-deep ${FOCUS_RING}`}
                            >
                              Add to website galleries
                            </Link>
                            <div className="my-1 border-t border-line" />
                            <button
                              type="button"
                              role="menuitem"
                              onClick={() => { setOpenMenuId(null); setDeleteTarget(g) }}
                              className={`flex w-full items-center gap-2 rounded-xl px-3 py-2 text-left text-sm font-semibold text-ink transition hover:bg-paper-deep ${FOCUS_RING}`}
                            >
                              Delete gallery
                            </button>
                          </div>
                        )}

                        {/* Card content */}
                        <div className="flex flex-1 flex-col p-4">
                          <div className="flex items-start justify-between gap-2">
                            <Link
                              href={`/galleries/${g.id}`}
                              className={`min-w-0 truncate font-fraunces text-lg font-semibold text-ink hover:underline ${FOCUS_RING}`}
                            >
                              {g.title}
                            </Link>
                            {typeLabel && (
                              <span className="shrink-0 whitespace-nowrap rounded-full bg-paper-deep px-2.5 py-0.5 text-xs font-semibold text-twilight">
                                {typeLabel}
                              </span>
                            )}
                          </div>

                          <p className="mt-1 truncate text-xs font-medium text-ink-soft">
                            {[
                              clientDistinct,
                              s?.wedding_date ? formatShortDate(s.wedding_date, true) : formatShortDate(g.created_at),
                              g.has_pin ? 'PIN protected' : null,
                            ].filter(Boolean).join(' · ')}
                          </p>

                          {/* Clear progress status in words + 4-step bar */}
                          <div className="mt-3">
                            <p className={`text-xs font-semibold ${st.urgent ? 'text-ink' : 'text-twilight'}`}>
                              {st.label}
                            </p>
                            <div className="mt-1.5 grid grid-cols-4 gap-1" aria-hidden>
                              {[0, 1, 2, 3].map((stepIdx) => (
                                <span
                                  key={stepIdx}
                                  className={`h-1.5 rounded-full ${stepIdx <= st.stage && st.key !== 'draft' && st.key !== 'published_unsent' ? 'bg-twilight' : stepIdx === 0 && st.key === 'published_unsent' ? 'bg-twilight/60' : 'bg-line'}`}
                                />
                              ))}
                            </div>
                          </div>

                          {/* Useful counts only */}
                          <div className="mt-auto flex flex-wrap items-center justify-between gap-x-3 gap-y-1 border-t border-line/70 pt-3 text-xs font-medium text-ink-soft">
                            <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                              <span className="tabular-nums">
                                {g.photo_count} {g.photo_count === 1 ? 'photo' : 'photos'}
                              </span>
                              {g.favorites_count > 0 && (
                                <span className="inline-flex items-center gap-1 tabular-nums text-ink">
                                  <svg viewBox="0 0 24 24" className="h-3.5 w-3.5 text-twilight" fill="currentColor" aria-hidden>
                                    <path d="M12 21s-7-4.5-9.2-9C1.1 8.5 3.1 5 6.8 5c2 0 3.6 1 5.2 2.8C13.6 6 15.2 5 17.2 5c3.7 0 5.7 3.5 4 7-2.2 4.5-9.2 9-9.2 9Z" />
                                  </svg>
                                  {g.favorites_count} {g.favorites_count === 1 ? 'favorite' : 'favorites'}
                                </span>
                              )}
                              {salesDollars > 0 && (
                                <span className="tabular-nums font-semibold text-twilight">
                                  {fmtWholeDollars(salesDollars)} sales
                                </span>
                              )}
                            </div>
                            {g.status === 'published' && (
                              <button
                                type="button"
                                onClick={() => copyLink(g)}
                                className={`whitespace-nowrap text-xs font-semibold text-twilight underline-offset-2 transition hover:underline ${FOCUS_RING}`}
                              >
                                {copied === g.id ? 'Copied' : 'Copy link'}
                              </button>
                            )}
                          </div>
                        </div>
                      </article>
                    )
                  })}
                </div>
              </section>
            ))}
          </div>
        )}
      </main>

      {/* Rename modal */}
      {renameTarget && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-ink/40 p-4 backdrop-blur-sm"
          onClick={() => setRenameTarget(null)}
        >
          <form
            onSubmit={confirmRename}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md rounded-3xl border border-white/85 bg-[#FFFCF8] p-6 shadow-[0_30px_70px_-30px_rgba(90,50,60,0.55)]"
          >
            <h2 className="font-fraunces text-xl font-semibold text-ink">Rename gallery</h2>
            <label htmlFor="rename-gallery-input" className="mt-4 block text-sm font-medium text-ink">Gallery name</label>
            <input
              id="rename-gallery-input"
              autoFocus
              value={renameTarget.title}
              onChange={(e) => setRenameTarget({ ...renameTarget, title: e.target.value })}
              className={`mt-1.5 w-full rounded-2xl border border-line bg-white px-4 py-3 text-sm text-ink focus:border-twilight ${FOCUS_RING}`}
            />
            <div className="mt-5 flex justify-end gap-2">
              <button type="button" onClick={() => setRenameTarget(null)} className={BTN_GHOST}>Cancel</button>
              <button type="submit" disabled={renameBusy || !renameTarget.title.trim()} className={BTN_PRIMARY}>
                {renameBusy ? 'Saving…' : 'Save name'}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Send / Resend confirm modal */}
      {sendTarget && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-ink/40 p-4 backdrop-blur-sm"
          onClick={() => setSendTarget(null)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md rounded-3xl border border-white/85 bg-[#FFFCF8] p-6 shadow-[0_30px_70px_-30px_rgba(90,50,60,0.55)]"
          >
            <h2 className="font-fraunces text-xl font-semibold text-ink">
              {sendTarget.resend ? 'Send gallery update?' : 'Send gallery to client?'}
            </h2>
            <p className="mt-2 text-sm text-ink-soft">
              {sendTarget.resend
                ? `This notifies ${sendTarget.session.names || 'your client'} that "${sendTarget.gallery.title}" was updated.`
                : `This links "${sendTarget.gallery.title}" to ${sendTarget.session.names || 'your client'}'s session, marks it delivered, and emails them if they have an email on file.`}
            </p>
            <div className="mt-5 flex justify-end gap-2">
              <button type="button" onClick={() => setSendTarget(null)} className={BTN_GHOST}>Cancel</button>
              <button type="button" disabled={sendBusy} onClick={confirmSend} className={BTN_PRIMARY}>
                {sendBusy ? 'Sending…' : sendTarget.resend ? 'Send update' : 'Send gallery'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Delete confirm modal */}
      {deleteTarget && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-ink/40 p-4 backdrop-blur-sm"
          onClick={() => setDeleteTarget(null)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md rounded-3xl border border-white/85 bg-[#FFFCF8] p-6 shadow-[0_30px_70px_-30px_rgba(90,50,60,0.55)]"
          >
            <h2 className="font-fraunces text-xl font-semibold text-ink">Delete gallery?</h2>
            <p className="mt-2 text-sm text-ink-soft">
              This permanently removes <strong className="font-semibold text-ink">{deleteTarget.title}</strong>
              {deleteTarget.photo_count > 0 ? ` and all ${deleteTarget.photo_count} ${deleteTarget.photo_count === 1 ? 'photo' : 'photos'}` : ''}. This cannot be undone.
            </p>
            <div className="mt-5 flex justify-end gap-2">
              <button type="button" onClick={() => setDeleteTarget(null)} className={BTN_GHOST}>Cancel</button>
              <button type="button" disabled={deleteBusy} onClick={confirmDelete} className="whitespace-nowrap rounded-full bg-ink px-5 py-2.5 text-sm font-semibold text-white transition hover:opacity-90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-twilight disabled:opacity-50">
                {deleteBusy ? 'Deleting…' : 'Delete gallery'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
