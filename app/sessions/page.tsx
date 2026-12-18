'use client'

import { Select } from '@/app/components/Select'
import { useEffect, useMemo, useState } from 'react'
import { useRouter } from 'next/navigation'
import Link from 'next/link'
import { supabase } from '@/lib/supabase'
import { DashboardHeader } from '@/app/components/DashboardHeader'
import { DateInput } from '@/app/components/DateInput'

type Session = {
  delivered?: boolean | null
  shoot_completed_at?: string | null
  couple_user_id?: string | null
  timeline_approved?: boolean | null
  timeline_shared_at?: string | null
  payments_seeded?: boolean | null
  client_invited_at?: string | null
  parent_session_id?: string | null
  id: string
  names: string | null
  wedding_date: string | null
  session_type: string | null
  status: string | null
  city: string | null
  state: string | null
  venue: string | null
  package_name: string | null
  gallery_url: string | null
  paid_in_full: boolean | null
}

type MiniRow = { id: string; title: string; price: number; duration_min: number | null; location: string | null; tz: string; active: boolean }
type MiniSlotRow = { id: string; mini_id: string; starts_at: string; status: 'open' | 'held' | 'booked'; hold_expires_at: string | null; client_name: string | null; client_email: string | null; client_phone: string | null }
type Item = { kind: 'session'; s: Session } | { kind: 'mini'; date: string; m: MiniRow; slots: MiniSlotRow[] }

function todayStr(): string {
  const d = new Date()
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}

function toDate(d: string): Date {
  const [y, m, day] = d.split('-').map(Number)
  return new Date(y, m - 1, day)
}

function daysFrom(d: string, today: string): number {
  return Math.round((toDate(d).getTime() - toDate(today).getTime()) / 86400000)
}

function countdown(n: number): string {
  if (n === 0) return 'Today'
  if (n === 1) return 'Tomorrow'
  if (n === -1) return 'Yesterday'
  if (n > 1) return `In ${n} days`
  return `${-n} days ago`
}

function monthLabel(d: string | null): string {
  if (!d) return 'No date yet'
  return toDate(d).toLocaleDateString(undefined, { month: 'long', year: 'numeric' })
}

export function fmtDate(d: string | null): string {
  if (!d) return 'No date yet'
  return toDate(d).toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' })
}

export function prettyType(t: string | null): string {
  if (!t) return 'Session'
  return t.replace(/_/g, ' ').replace(/^\w/, (c) => c.toUpperCase())
}

function isPastDue(r: Session, today: string): boolean {
  return !r.delivered && !r.shoot_completed_at && r.status !== 'not_booked' && !!r.wedding_date && r.wedding_date < today
}

export default function SessionsPage() {
  const router = useRouter()
  const [rows, setRows] = useState<Session[] | null>(null)
  const [contracts, setContracts] = useState<Record<string, string>>({})
  const [qTotals, setQTotals] = useState<Record<string, number>>({})
  const [qAnswered, setQAnswered] = useState<Record<string, number>>({})
  const [typeCfg, setTypeCfg] = useState<Record<string, { c: boolean; t: boolean; q: boolean }>>({})
  const [filter, setFilter] = useState<'upcoming' | 'update' | 'editing' | 'delivered' | 'all'>('upcoming')
  const [typeFilter, setTypeFilter] = useState('')
  const [q, setQ] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [snoozed, setSnoozed] = useState<string[]>([])
  const [promptMode, setPromptMode] = useState<'ask' | 'reschedule' | 'cancel'>('ask')
  const [newDate, setNewDate] = useState('')
  const [promptBusy, setPromptBusy] = useState(false)
  const [minis, setMinis] = useState<MiniRow[]>([])
  const [miniSlots, setMiniSlots] = useState<MiniSlotRow[]>([])

  useEffect(() => {
    async function load() {
      const sb = supabase
      if (!sb) return
      const { data: sess } = await sb.auth.getSession()
      if (!sess.session) { router.replace('/login?next=/sessions'); return }
      const uid = sess.session.user.id
      const { data, error: e } = await sb
        .from('weddings')
        .select('id, names, wedding_date, session_type, status, city, state, venue, package_name, gallery_url, paid_in_full, delivered, shoot_completed_at, couple_user_id, parent_session_id, timeline_approved, timeline_shared_at, payments_seeded, client_invited_at')
        .is('canceled_at', null)
        .or('client_email.is.null,booking_email_sent_at.not.is.null,status.neq.pending')
        .order('wedding_date', { ascending: false, nullsFirst: false })
      if (e) { setError(e.message); return }
      setRows((data ?? []) as Session[])
      const { data: cs } = await sb.from('contracts').select('wedding_id, status').eq('owner_id', uid)
      const map: Record<string, string> = {}
      for (const c of (cs ?? []) as { wedding_id: string; status: string | null }[]) {
        const prev = map[c.wedding_id]
        const st = c.status === 'signed' ? 'signed' : c.status === 'sent' ? 'sent' : 'draft'
        if (!prev || st === 'signed' || (st === 'sent' && prev === 'draft')) map[c.wedding_id] = st
      }
      setContracts(map)
      const { data: qs } = await sb.from('questionnaire_questions').select('session_type').eq('owner_id', uid)
      const qt: Record<string, number> = {}
      for (const q of (qs ?? []) as { session_type: string | null }[]) {
        const k = q.session_type ?? 'wedding'
        qt[k] = (qt[k] ?? 0) + 1
      }
      setQTotals(qt)
      const ids = ((data ?? []) as Session[]).map((r) => r.id)
      const qa: Record<string, number> = {}
      if (ids.length && Object.keys(qt).length) {
        const { data: ans } = await sb.from('questionnaire_answers').select('wedding_id').in('wedding_id', ids)
        for (const a of (ans ?? []) as { wedding_id: string }[]) qa[a.wedding_id] = (qa[a.wedding_id] ?? 0) + 1
      }
      setQAnswered(qa)
      const { data: st } = await sb.from('session_types').select('key, has_contract, has_timeline, has_questionnaire')
      const cfg: Record<string, { c: boolean; t: boolean; q: boolean }> = {}
      for (const t of (st ?? []) as { key: string; has_contract: boolean; has_timeline: boolean; has_questionnaire: boolean }[]) {
        cfg[t.key] = { c: t.has_contract, t: t.has_timeline, q: t.has_questionnaire }
      }
      setTypeCfg(cfg)
    }
    load()
    const refresh = () => { if (document.visibilityState === 'visible') void load() }
    window.addEventListener('focus', refresh)
    document.addEventListener('visibilitychange', refresh)
    const t = setInterval(refresh, 60000)
    return () => {
      window.removeEventListener('focus', refresh)
      document.removeEventListener('visibilitychange', refresh)
      clearInterval(t)
    }
  }, [router])

  async function setShootComplete(id: string, done: boolean) {
    const sb = supabase
    if (!sb) return
    const at = done ? new Date().toISOString() : null
    const { error: e } = await sb.from('weddings').update({ shoot_completed_at: at }).eq('id', id)
    if (e) { setError(e.message); return }
    setRows((prev) => (prev ?? []).map((r) => (r.id === id ? { ...r, shoot_completed_at: at } : r)))
  }

  const today = todayStr()

  function fmtPromptDate(iso: string): string {
    const d = new Date(`${iso}T00:00:00`)
    return isNaN(d.getTime()) ? iso : d.toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' })
  }

  const promptCutoff = (() => {
    const d = new Date()
    d.setDate(d.getDate() - 30)
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
  })()
  const promptRow = (rows ?? []).find((r) =>
    !r.parent_session_id && r.status === 'booked' && !r.delivered && !r.shoot_completed_at &&
    !!r.wedding_date && r.wedding_date < today && r.wedding_date >= promptCutoff && !snoozed.includes(r.id),
  ) ?? null

  async function promptComplete(row: Session) {
    setPromptBusy(true)
    await setShootComplete(row.id, true)
    setPromptBusy(false)
    setPromptMode('ask')
  }

  async function promptReschedule(row: Session) {
    const sb = supabase
    if (!sb || !newDate) return
    if (newDate < today) { setError('Choose a date that has not passed yet.'); return }
    const clash = (rows ?? []).some((r) => r.id !== row.id && r.status === 'booked' && r.wedding_date === newDate)
    if (clash && !window.confirm('You already have a session that day. Book it anyway?')) return
    setPromptBusy(true)
    const { error: e } = await sb.from('weddings').update({ wedding_date: newDate, booked_start: newDate, booked_end: newDate }).eq('id', row.id)
    if (e) { setPromptBusy(false); setError(e.message); return }
    if (row.wedding_date) await sb.from('events').update({ event_date: newDate }).eq('wedding_id', row.id).eq('event_date', row.wedding_date)
    if (row.couple_user_id) {
      await sb.from('notifications').insert({
        user_id: row.couple_user_id, wedding_id: row.id, type: 'session_update',
        title: 'Session rescheduled', body: `Your session moved to ${fmtPromptDate(newDate)}.`,
      })
    }
    setRows((prev) => (prev ?? []).map((r) => (r.id === row.id ? { ...r, wedding_date: newDate } : r)))
    setPromptBusy(false)
    setPromptMode('ask')
    setNewDate('')
  }

  async function promptCancel(row: Session) {
    const sb = supabase
    if (!sb) return
    setPromptBusy(true)
    const { error: e } = await sb.from('weddings').update({ canceled_at: new Date().toISOString() }).eq('id', row.id)
    setPromptBusy(false)
    if (e) { setError(e.message); return }
    setRows((prev) => (prev ?? []).filter((r) => r.id !== row.id))
    setPromptMode('ask')
  }

  const needsAttention = (s: Session) => {
    const past = !!s.wedding_date && s.wedding_date < today
    return contracts[s.id] === 'sent' || (past && (!s.gallery_url || !s.paid_in_full))
  }

  const stats = useMemo(() => {
    if (!rows) return { next30: 0, thisMonth: 0, attention: 0 }
    const month = today.slice(0, 7)
    let next30 = 0, thisMonth = 0, attention = 0
    for (const s of rows) {
      if (s.wedding_date) {
        const n = daysFrom(s.wedding_date, today)
        if (n >= 0 && n <= 30) next30++
        if (s.wedding_date.slice(0, 7) === month) thisMonth++
      }
      const past = !!s.wedding_date && s.wedding_date < today
      if (contracts[s.id] === 'sent' || (past && (!s.gallery_url || !s.paid_in_full))) attention++
    }
    return { next30, thisMonth, attention }
  }, [rows, contracts, today])

  const types = useMemo(() => {
    const set = new Set<string>()
    for (const r of rows ?? []) if (r.session_type) set.add(r.session_type)
    return Array.from(set).sort()
  }, [rows])

  useEffect(() => {
    const sb = supabase
    if (!sb) return
    let cancelled = false
    ;(async () => {
      const { data: sess } = await sb.auth.getSession()
      if (!sess.session) return
      const { data: m } = await sb.from('mini_sessions').select('id, title, price, duration_min, location, tz, active').eq('owner_id', sess.session.user.id).order('created_at', { ascending: false })
      const list = (m ?? []) as MiniRow[]
      if (cancelled) return
      setMinis(list)
      if (list.length) {
        const { data: sl } = await sb.from('mini_slots').select('id, mini_id, starts_at, status, hold_expires_at, client_name, client_email, client_phone').in('mini_id', list.map((x) => x.id)).order('starts_at')
        if (!cancelled) setMiniSlots((sl ?? []) as MiniSlotRow[])
      }
    })()
    return () => { cancelled = true }
  }, [])

  const shown = useMemo(() => {
    if (!rows) return []
    const needle = q.trim().toLowerCase()
    let list = rows.filter((r) => {
      if (filter === 'upcoming' && (r.delivered || r.shoot_completed_at || isPastDue(r, today))) return false
      if (filter === 'update' && !isPastDue(r, today)) return false
      if (filter === 'editing' && (r.delivered || !r.shoot_completed_at)) return false
      if (filter === 'delivered' && !r.delivered) return false
      if (typeFilter && r.session_type !== typeFilter) return false
      if (needle) {
        const hay = `${r.names ?? ''} ${r.venue ?? ''} ${r.city ?? ''} ${r.session_type ?? ''}`.toLowerCase()
        if (!hay.includes(needle)) return false
      }
      return true
    })
    if (filter === 'upcoming') list = [...list].sort((a, b) => (a.wedding_date ?? '').localeCompare(b.wedding_date ?? ''))
    return list
  }, [rows, filter, typeFilter, q, today])

  async function deleteMini(id: string) {
    const sb = supabase
    if (!sb) return
    if (!window.confirm('Delete this mini session and its time slots?')) return
    await sb.from('mini_slots').delete().eq('mini_id', id)
    const { error } = await sb.from('mini_sessions').delete().eq('id', id)
    if (error) { window.alert(error.message); return }
    setMiniSlots((prev) => prev.filter((x) => x.mini_id !== id))
    setMinis((prev) => prev.filter((x) => x.id !== id))
  }

  const items: Item[] = useMemo(() => {
    const base: Item[] = shown.map((s) => ({ kind: 'session' as const, s }))
    if (filter !== 'upcoming' || typeFilter) return base
    const needle = q.trim().toLowerCase()
    const now = Date.now()
    const minisIn: Item[] = minis.flatMap((m) => {
      const mine = miniSlots.filter((x) => x.mini_id === m.id)
      if (mine.length === 0) return []
      if (!mine.some((x) => new Date(x.starts_at).getTime() > now)) return []
      if (needle && !`${m.title} ${m.location ?? ''}`.toLowerCase().includes(needle)) return []
      const date = new Intl.DateTimeFormat('en-CA', { timeZone: m.tz }).format(new Date(mine[0].starts_at))
      return [{ kind: 'mini' as const, date, m, slots: mine }]
    })
    const key = (it: Item) => (it.kind === 'mini' ? it.date : it.s.wedding_date ?? '')
    return [...base, ...minisIn].sort((a, b) => key(a).localeCompare(key(b)))
  }, [shown, minis, miniSlots, filter, typeFilter, q])

  const pastCount = (rows ?? []).filter((r) => isPastDue(r, today)).length
  const upCount = (rows ?? []).filter((r) => !(r.delivered || r.shoot_completed_at || isPastDue(r, today))).length
  const editCount = (rows ?? []).filter((r) => !r.delivered && !!r.shoot_completed_at).length
  const doneCount = (rows ?? []).filter((r) => !!r.delivered).length
  const tab = (key: typeof filter, label: string) => (
    <button
      onClick={() => setFilter(key)}
      className={`rounded-xl px-4 py-2.5 text-sm ${filter === key ? 'bg-twilight text-white' : 'border border-line text-ink'}`}
    >
      {label}
    </button>
  )

  const stat = (label: string, value: number, warn?: boolean, info?: string) => (
    <div className="rounded-2xl border border-line bg-card px-5 py-4">
      <p className="flex items-center gap-1.5 text-xs uppercase tracking-wider text-ink-soft">
        {label}
        {info && (
          <span tabIndex={0} className="group relative inline-flex h-4 w-4 cursor-help items-center justify-center rounded-full border border-line text-[10px] font-semibold normal-case text-ink-soft outline-none">
            i
            <span className="pointer-events-none absolute left-1/2 top-6 z-10 hidden w-64 -translate-x-1/2 rounded-xl border border-line bg-card p-3 text-left text-xs font-normal normal-case leading-relaxed tracking-normal text-ink shadow-lg group-hover:block group-focus:block">{info}</span>
          </span>
        )}
      </p>
      <p className={`mt-1 font-fraunces text-2xl font-semibold ${warn && value > 0 ? 'text-amber-700' : 'text-ink'}`}>{value}</p>
    </div>
  )

  const chip = (text: string, cls: string) => <span className={`rounded-full px-3 py-1 ${cls}`}>{text}</span>

  return (
    <div className="min-h-screen bg-paper xl:pl-60">
      <DashboardHeader active="sessions" />
      <main className="mx-auto max-w-5xl px-6 py-10">
        <p className="mb-2 font-mono text-xs uppercase tracking-widest text-brass">Studio</p>
        <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
          <h1 className="font-fraunces text-3xl font-semibold text-ink">Sessions</h1>
          <Link href="/sessions/new" className="rounded-xl bg-twilight px-4 py-2.5 text-sm font-medium text-white transition hover:opacity-90">+ New session</Link>
        </div>

        {rows && (
          <div className="mb-6 grid grid-cols-1 gap-3 sm:grid-cols-3">
            {stat('Next 30 days', stats.next30)}
            {stat('Shoots this month', stats.thisMonth)}
            {stat('Needs attention', stats.attention, true, 'Sessions with a loose end: a contract you sent that is still waiting for a signature, or a past session that has no gallery delivered yet or an open balance.')}
          </div>
        )}

        <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
          <div className="flex gap-2">
            {tab('upcoming', upCount > 0 ? `Upcoming (${upCount})` : 'Upcoming')}
            {tab('update', pastCount > 0 ? `Needs update (${pastCount})` : 'Needs update')}
            {tab('editing', editCount > 0 ? `Editing (${editCount})` : 'Editing')}
            {tab('delivered', doneCount > 0 ? `Delivered (${doneCount})` : 'Delivered')}
            {tab('all', 'All')}
          </div>
          <div className="flex w-full flex-wrap gap-2 sm:w-auto">
            {types.length > 1 && (
              <Select
                value={typeFilter}
                onChange={(e) => setTypeFilter(e.target.value)}
                className="rounded-xl border border-line bg-card px-3 py-2.5 text-sm text-ink focus:border-twilight focus:outline-none"
              >
                <option value="">All types</option>
                {types.map((t) => <option key={t} value={t}>{prettyType(t)}</option>)}
              </Select>
            )}
            <input
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder="Search by name, venue or city"
              className="min-w-0 flex-1 rounded-xl border border-line bg-card px-4 py-2.5 text-sm text-ink placeholder:text-ink-soft/50 focus:border-twilight focus:outline-none focus:ring-2 focus:ring-twilight/25 sm:w-72 sm:flex-none"
            />
          </div>
        </div>

        {error && <p className="mb-4 text-sm text-red-600">{error}</p>}

        {rows === null ? (
          <p className="text-sm text-ink-soft">Loading…</p>
        ) : items.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-line bg-card px-6 py-16 text-center">
            <p className="font-fraunces text-xl text-ink">
              {filter === 'upcoming' ? 'No upcoming sessions' : filter === 'update' ? 'Nothing needs an update' : filter === 'editing' ? 'Nothing in editing' : filter === 'delivered' ? 'No delivered sessions' : 'No sessions here'}
            </p>
            <p className="mt-1 text-sm text-ink-soft">New sessions you add in the Camrhia app show up here.</p>
          </div>
        ) : (
          <div>
            {items.map((it, i) => {
              const prev = i > 0 ? items[i - 1] : null
              const itDate = it.kind === 'mini' ? it.date : it.s.wedding_date
              const prevDate = prev ? (prev.kind === 'mini' ? prev.date : prev.s.wedding_date) : null
              const heading = monthLabel(itDate)
              const showHeading = !prev || monthLabel(prevDate) !== heading
              if (it.kind === 'mini') {
                const m = it.m
                const mine = it.slots
                const nowMs = Date.now()
                const booked = mine.filter((x) => x.status === 'booked')
                const pending = mine.filter((x) => x.status === 'held' && !!x.hold_expires_at && new Date(x.hold_expires_at).getTime() > nowMs)
                const openCount = mine.length - booked.length - pending.length
                const mdt = toDate(it.date)
                const mn = daysFrom(it.date, today)
                const clock = (iso: string) => new Intl.DateTimeFormat('en-US', { hour: 'numeric', minute: '2-digit', timeZone: m.tz }).format(new Date(iso))
                const people = [...booked.map((x) => ({ x, paid: true })), ...pending.map((x) => ({ x, paid: false }))].sort((a, b) => Date.parse(a.x.starts_at) - Date.parse(b.x.starts_at))
                const collected = '$' + (booked.length * Number(m.price)).toLocaleString(undefined, { maximumFractionDigits: 2 })
                return (
                  <div key={'mini-' + m.id}>
                    {showHeading && (
                      <p className={`mb-3 font-mono text-xs uppercase tracking-widest text-ink-soft ${i > 0 ? 'mt-8' : ''}`}>{heading}</p>
                    )}
                    <div className="mb-3 rounded-2xl border border-line bg-card px-5 py-4">
                      <Link href="/minis" className="flex flex-wrap items-center gap-4">
                        <div className="flex h-16 w-16 shrink-0 flex-col items-center justify-center rounded-2xl bg-[color-mix(in_srgb,rgb(var(--scene-a,165_100_106))_65%,#e6e6e6)] shadow-md [&_span]:text-white!">
                          <span className="text-[10px] font-medium uppercase tracking-wider text-brass">{mdt.toLocaleDateString(undefined, { month: 'short' })}</span>
                          <span className="font-fraunces text-2xl font-semibold leading-none text-ink">{mdt.getDate()}</span>
                        </div>
                        <div className="min-w-0 flex-1">
                          <p className="truncate font-fraunces text-lg font-semibold text-ink">{m.title}</p>
                          <p className="mt-0.5 text-sm text-ink-soft">
                            {countdown(mn)}
                            {m.location && ` · ${m.location}`}
                            {m.duration_min ? ` · ${m.duration_min} min each` : ''}
                          </p>
                        </div>
                        <div className="flex flex-wrap items-center gap-2 text-xs">
                          {chip('Mini session', 'bg-twilight/10 text-twilight')}
                          {!m.active && chip('Paused', 'bg-line text-ink-soft')}
                        </div>
                      </Link>
                      <p className="mt-3 border-t border-line/70 pt-3 text-xs text-ink-soft">
                        {mine.length} times · {booked.length} booked · {collected} collected{openCount > 0 ? ` · ${openCount} still open` : ''}
                      </p>
                      {people.length === 0 ? (
                        <div className="mt-2 flex items-center justify-between gap-3">
                          <p className="text-sm text-ink-soft">No bookings yet. Share your special&apos;s link.</p>
                          <button type="button" onClick={() => deleteMini(m.id)} className="text-xs text-ink-soft underline">Delete</button>
                        </div>
                      ) : (
                        <div className="mt-2 divide-y divide-line/70">
                          {people.map(({ x, paid }) => (
                            <div key={x.id} className="flex flex-wrap items-center justify-between gap-2 py-2">
                              <div className="min-w-0">
                                <p className="text-sm text-ink"><span className="font-medium">{clock(x.starts_at)}</span> · {x.client_name || 'Client'}</p>
                                {(x.client_phone || x.client_email) && <p className="truncate text-xs text-ink-soft">{[x.client_phone, x.client_email].filter(Boolean).join(' · ')}</p>}
                              </div>
                              {chip(paid ? 'Paid' : 'Payment pending', paid ? 'bg-emerald-100 text-emerald-700' : 'bg-amber-100 text-amber-700')}
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  </div>
                )
              }
              const s = it.s
              const dt = s.wedding_date ? toDate(s.wedding_date) : null
              const n = s.wedding_date ? daysFrom(s.wedding_date, today) : null
              const where = [s.venue, [s.city, s.state].filter(Boolean).join(', ')].filter(Boolean).join(', ')
              const c = contracts[s.id]
              const OK = 'bg-emerald-100 text-emerald-700'
              const WAIT = 'bg-amber-100 text-amber-700'
              const tcfg = typeCfg[s.session_type ?? 'wedding']
              const qTotal = qTotals[s.session_type ?? 'wedding'] ?? 0
              const qDone = qAnswered[s.id] ?? 0
              const steps: { text: string; cls: string }[] = []
              steps.push(s.couple_user_id ? { text: 'Client connected', cls: OK } : s.client_invited_at ? { text: 'Invited to session', cls: WAIT } : { text: 'Invite client', cls: WAIT })
              if ((tcfg?.t ?? true) && (!s.session_type || s.session_type === 'wedding')) {
                steps.push(s.timeline_approved ? { text: 'Timeline approved', cls: OK } : s.timeline_shared_at ? { text: 'Timeline awaiting approval', cls: WAIT } : { text: 'Timeline not approved yet', cls: WAIT })
              }
              if ((tcfg?.q ?? true) && qTotal > 0) {
                steps.push(qDone >= qTotal ? { text: 'Questionnaire complete', cls: OK } : qDone > 0 ? { text: 'Questionnaire in progress', cls: WAIT } : { text: 'Questionnaire not started', cls: WAIT })
              }
              if (tcfg?.c ?? true) {
                steps.push(c === 'signed' ? { text: 'Contract signed', cls: OK } : c === 'sent' ? { text: 'Contract unsigned', cls: WAIT } : { text: 'Contract unsent', cls: WAIT })
              }
              steps.push(s.paid_in_full ? { text: 'Paid in full', cls: OK } : !s.payments_seeded ? { text: 'Payments not set up', cls: WAIT } : { text: 'Balance open', cls: WAIT })
              return (
                <div key={s.id}>
                  {showHeading && (
                    <p className={`mb-3 font-mono text-xs uppercase tracking-widest text-ink-soft ${i > 0 ? 'mt-8' : ''}`}>{heading}</p>
                  )}
                  <Link
                    href={`/sessions/${s.id}`}
                    className="mb-3 block rounded-2xl border border-line bg-card px-5 py-4 transition hover:-translate-y-0.5 hover:border-twilight hover:shadow-md"
                  >
                    <div className="flex flex-wrap items-center gap-4">
                    <div className="flex h-16 w-16 shrink-0 flex-col items-center justify-center rounded-2xl bg-[color-mix(in_srgb,rgb(var(--scene-a,165_100_106))_65%,#e6e6e6)] shadow-md [&_span]:text-white!">
                      {dt ? (
                        <>
                          <span className="text-[10px] font-medium uppercase tracking-wider text-brass">{dt.toLocaleDateString(undefined, { month: 'short' })}</span>
                          <span className="font-fraunces text-2xl font-semibold leading-none text-ink">{dt.getDate()}</span>
                        </>
                      ) : (
                        <span className="text-xs text-ink-soft">TBD</span>
                      )}
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="truncate font-fraunces text-lg font-semibold text-ink">{s.names || 'Untitled session'}</p>
                      <p className="mt-0.5 text-sm text-ink-soft">
                        {n !== null ? countdown(n) : 'No date yet'}
                        {where && ` · ${where}`}
                      </p>
                    </div>
                    <div className="flex flex-wrap items-center gap-2 text-xs">
                      {chip(prettyType(s.session_type), 'bg-line text-ink-soft')}
                      {isPastDue(s, today) && chip('Date passed', 'bg-amber-100 text-amber-700')}
                      {(s.delivered || s.shoot_completed_at) && (
                        <>
                          {s.paid_in_full ? chip('Paid in full', OK) : chip('Balance open', WAIT)}
                          {s.gallery_url ? chip('Gallery delivered', 'bg-brass/15 text-brass') : chip('No gallery yet', 'bg-line text-ink-soft')}
                        </>
                      )}
                      {!s.delivered && !s.shoot_completed_at && s.status !== 'not_booked' && !!s.wedding_date && s.wedding_date < today && (
                        <button
                          type="button"
                          onClick={(e) => { e.preventDefault(); e.stopPropagation(); setShootComplete(s.id, true) }}
                          className="rounded-full border border-brass px-3 py-1 text-xs font-medium text-brass transition hover:bg-brass/10"
                        >
                          Shoot complete
                        </button>
                      )}
                      {filter === 'editing' && !s.delivered && (
                        <button
                          type="button"
                          onClick={(e) => { e.preventDefault(); e.stopPropagation(); setShootComplete(s.id, false) }}
                          className="rounded-full border border-line px-3 py-1 text-xs text-ink-soft transition hover:border-twilight"
                        >
                          Not done yet
                        </button>
                      )}
                    </div>
                    </div>
                    {!(s.delivered || s.shoot_completed_at) && (
                      <div className="mt-3 flex flex-wrap gap-x-5 gap-y-1.5 border-t border-line/70 pt-3 text-xs">
                        {steps.map((st, i) => {
                          const done = st.cls === OK
                          const next = !done && steps.findIndex((x) => x.cls !== OK) === i
                          return (
                            <span key={i} className="inline-flex items-center gap-1.5">
                              <span className={`flex h-4 w-4 items-center justify-center rounded-full text-[10px] font-medium ${done ? 'bg-twilight text-white' : next ? 'border border-twilight bg-twilight/10 text-twilight' : 'border border-line text-ink-soft'}`}>{done ? '✓' : i + 1}</span>
                              <span className={done ? 'text-ink-soft' : next ? 'font-medium text-ink' : 'text-ink-soft/70'}>{st.text}</span>
                            </span>
                          )
                        })}
                      </div>
                    )}
                  </Link>
                </div>
              )
            })}
          </div>
        )}
      </main>

      {promptRow && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-6">
          <div className="w-full max-w-md rounded-2xl border border-line bg-card p-6 shadow-xl">
            <h2 className="font-fraunces text-2xl font-semibold text-ink">
              {promptMode === 'ask' ? 'How did this shoot go?' : promptMode === 'reschedule' ? 'Pick the new date' : 'Cancel this session?'}
            </h2>
            <p className="mb-4 mt-1 text-sm text-ink-soft">{promptRow.names} · {fmtPromptDate(promptRow.wedding_date ?? '')}</p>

            {promptMode === 'ask' && (
              <div className="space-y-2">
                <button disabled={promptBusy} onClick={() => promptComplete(promptRow)} className="w-full rounded-xl bg-twilight px-4 py-3 text-sm font-medium text-white transition hover:opacity-90 disabled:opacity-50">Shoot complete</button>
                <button disabled={promptBusy} onClick={() => { setNewDate(''); setPromptMode('reschedule') }} className="w-full rounded-xl border border-line px-4 py-3 text-sm text-ink transition hover:border-twilight">Rescheduled</button>
                <button disabled={promptBusy} onClick={() => setPromptMode('cancel')} className="w-full rounded-xl border border-line px-4 py-3 text-sm text-ink transition hover:border-twilight">Canceled</button>
                <button onClick={() => setSnoozed((prev) => [...prev, promptRow.id])} className="w-full pt-2 text-sm text-ink-soft hover:text-ink">Ask me later</button>
              </div>
            )}

            {promptMode === 'reschedule' && (
              <div className="space-y-2">
                <DateInput
                 
                  min={today}
                  value={newDate}
                  onChange={(e) => setNewDate(e.target.value)}
                  className="w-full rounded-xl border border-line bg-paper px-4 py-2.5 text-sm text-ink focus:border-twilight focus:outline-none focus:ring-2 focus:ring-twilight/25"
                />
                <button disabled={promptBusy || !newDate} onClick={() => promptReschedule(promptRow)} className="w-full rounded-xl bg-twilight px-4 py-3 text-sm font-medium text-white transition hover:opacity-90 disabled:opacity-40">{promptBusy ? 'Saving…' : 'Save new date'}</button>
                <button onClick={() => setPromptMode('ask')} className="w-full pt-2 text-sm text-ink-soft hover:text-ink">Back</button>
              </div>
            )}

            {promptMode === 'cancel' && (
              <div className="space-y-2">
                <p className="text-sm text-ink-soft">It will be hidden from your lists and calendar. The contract and payment records are kept.</p>
                <button disabled={promptBusy} onClick={() => promptCancel(promptRow)} className="w-full rounded-xl border border-red-300 px-4 py-3 text-sm text-red-600 transition hover:bg-red-50 disabled:opacity-50">{promptBusy ? 'Canceling…' : 'Cancel session'}</button>
                <button onClick={() => setPromptMode('ask')} className="w-full pt-2 text-sm text-ink-soft hover:text-ink">Back</button>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  )
}
