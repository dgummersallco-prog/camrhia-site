'use client'

import { useEffect, useMemo, useRef, useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { supabase } from '@/lib/supabase'
import { DashboardHeader } from '@/app/components/DashboardHeader'

type Pkg = { id: string; name: string; price: string | null; session_type: string | null; is_mini: boolean | null }
type Wed = { id: string; names: string | null; wedding_date: string | null; session_type: string | null; status: string | null }
type Blk = { block_date: string; type: string }
type Pay = { wedding_id: string; amount: number | null; status: string | null }
type St = 'booked' | 'hold' | 'off' | 'edit' | 'plan'
type Det = { edit?: number; len?: number; where?: string; venue?: number; theme?: string; type: string; mini: boolean; clients: number; mins: number; start: string; price: number }
type Cell = { st?: St; label?: string; mini?: boolean; v?: number }

// sessions clients book on their own timeline, so a photographer cannot promote them into an open day
const LIFE_EVENT = /wedding|elopement|engagement|proposal|full day|half day|event/i
const pad = (n: number) => String(n).padStart(2, '0')
const fmtT = (t: number) => { const h = Math.floor(t / 60) % 24, mm = t % 60; return `${((h + 11) % 12) + 1}:${pad(mm)} ${h < 12 ? 'AM' : 'PM'}` }
const fmt24 = (t: number) => `${pad(Math.floor(t / 60) % 24)}:${pad(t % 60)}`
const keyOf = (y: number, m: number, d: number) => `${y}-${pad(m + 1)}-${pad(d)}`
const money = (n: number) => '$' + Math.round(n).toLocaleString()
const priceOf = (s: string | null) => {
  const m = (s ?? '').replace(/,/g, '').match(/\d+(\.\d+)?/)
  return m ? parseFloat(m[0]) : 0
}
const weekKey = (y: number, m: number, d: number) => {
  const dt = new Date(y, m, d)
  dt.setDate(dt.getDate() - dt.getDay())
  return keyOf(dt.getFullYear(), dt.getMonth(), dt.getDate())
}

const COLORS: Record<St, { bg: string; fg: string; border: string }> = {
  booked: { bg: '#B59882', fg: '#fff', border: '#B59882' },
  hold: { bg: '#F1E4C8', fg: '#2A1F24', border: '#E3D2A9' },
  off: { bg: '#F3EBE1', fg: '#A8979D', border: '#EADFD6' },
  edit: { bg: '#EEF5FB', fg: '#2A1F24', border: '#9CC4E4' },
  plan: { bg: '#9CC4E4', fg: '#2A1F24', border: '#9CC4E4' },
}

export default function GoalSetterPage() {
  const router = useRouter()
  const now = new Date()
  const [uid, setUid] = useState<string | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const nextM = new Date(now.getFullYear(), now.getMonth() + 1, 1)
  const [y, setY] = useState(nextM.getFullYear())
  const [m, setM] = useState(nextM.getMonth())
  const [pkgs, setPkgs] = useState<Pkg[]>([])
  const [weds, setWeds] = useState<Wed[]>([])
  const [pays, setPays] = useState<Pay[]>([])
  const [blocks, setBlocks] = useState<Blk[]>([])
  const [recurring, setRecurring] = useState<number[]>([])
  const [target, setTarget] = useState('')
  const [editDays, setEditDays] = useState(1)
  const [maxWeek, setMaxWeek] = useState(3)
  const [saved, setSaved] = useState('')
  const [miniPrice, setMiniPrice] = useState('')
  const [miniMins, setMiniMins] = useState('20')
  const [miniStart, setMiniStart] = useState('17:00')
  const [miniEnd, setMiniEnd] = useState('20:00')
  const [miniDays, setMiniDays] = useState<string[]>([])
  const [building, setBuilding] = useState('')
  const [miniMsg, setMiniMsg] = useState('')
  const [picks, setPicks] = useState<Record<string, string>>({})
  const [how, setHow] = useState<Record<string, string>>({})
  const [cpb, setCpb] = useState('30')
  const [afterAds, setAfterAds] = useState(true)
  const [det, setDet] = useState<Record<string, Det>>({})
  const [dlg, setDlg] = useState<string | null>(null)
  const [dType, setDType] = useState('')
  const [dTheme, setDTheme] = useState('')
  const [step, setStep] = useState(0)
  const [dLenH, setDLenH] = useState(3)
  const [dWhere, setDWhere] = useState('')
  const [dVenue, setDVenue] = useState('')
  const [dEdit, setDEdit] = useState<number | null>(null)
  const [dClients, setDClients] = useState('1')
  const [dMins, setDMins] = useState('60')
  const [dStart, setDStart] = useState('10:00')
  const [dPrice, setDPrice] = useState('')
  const [dHow, setDHow] = useState('organic')
  const [marks, setMarks] = useState<string[]>([])
  const ready = useRef(false)
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null)

  const ym = `${y}-${pad(m + 1)}`

  useEffect(() => {
    async function load() {
      const sb = supabase
      if (!sb) { router.replace('/login'); return }
      const { data: sess } = await sb.auth.getSession()
      if (!sess.session) { router.replace('/login?next=/goals'); return }
      const me = sess.session.user.id
      setUid(me)
      const [pk, wd, bl, pr] = await Promise.all([
        sb.from('packages').select('id, name, price, session_type, is_mini').eq('owner_id', me),
        sb.from('weddings').select('id, names, wedding_date, session_type, status').not('wedding_date', 'is', null),
        sb.from('availability_blocks').select('block_date, type').eq('owner_id', me),
        sb.from('profiles').select('recurring_blocked_days').eq('id', me).maybeSingle(),
      ])
      if (pk.error) { setError(pk.error.message); setLoading(false); return }
      setPkgs((pk.data ?? []) as Pkg[])
      const rows = (wd.data ?? []) as Wed[]
      setWeds(rows)
      setBlocks((bl.data ?? []) as Blk[])
      setRecurring(((pr.data as { recurring_blocked_days: number[] | null } | null)?.recurring_blocked_days) ?? [])
      const ids = rows.map((r) => r.id)
      const all: Pay[] = []
      for (let i = 0; i < ids.length; i += 100) {
        const { data: p } = await sb.from('payment_schedule').select('wedding_id, amount, status').in('wedding_id', ids.slice(i, i + 100))
        all.push(...((p ?? []) as Pay[]))
      }
      setPays(all)
      const since = new Date(); since.setDate(since.getDate() - 62)
      const { data: ms } = await sb.from('mini_slots').select('starts_at').eq('owner_id', me).gte('starts_at', since.toISOString()).limit(3000)
      const days = new Set<string>()
      for (const r of (ms ?? []) as { starts_at: string }[]) { const d = new Date(r.starts_at); days.add(keyOf(d.getFullYear(), d.getMonth(), d.getDate())) }
      setMiniDays(Array.from(days))
      setLoading(false)
    }
    load()
  }, [router])

  useEffect(() => {
    if (!uid || !supabase) return
    ready.current = false
    const sb = supabase
    sb.from('goal_plans').select('target, edit_days, max_per_week, mini_price, mini_minutes, mini_start, mini_end, plan').eq('owner_id', uid).eq('month', ym).maybeSingle().then(({ data, error: e }) => {
      if (e) { setError('Goal Setter needs one quick database update before it can save goals.'); ready.current = true; return }
      const g = data as { target: number | null; edit_days: number | null; max_per_week: number | null; mini_price: number | null; mini_minutes: number | null; mini_start: string | null; mini_end: string | null; plan: { picks?: Record<string, string>; marks?: string[]; how?: Record<string, string>; cpb?: string; after?: boolean; det?: Record<string, Det> } | null } | null
      setTarget(g && g.target ? String(Math.round(Number(g.target))) : '')
      setEditDays(g?.edit_days ?? 1)
      setMaxWeek(g?.max_per_week ?? 3)
      setMiniPrice(g?.mini_price ? String(Math.round(Number(g.mini_price))) : '')
      setMiniMins(String(g?.mini_minutes ?? 20))
      setMiniStart((g?.mini_start ?? '17:00').slice(0, 5))
      setMiniEnd((g?.mini_end ?? '20:00').slice(0, 5))
      setPicks(g?.plan?.picks ?? {})
      setHow(g?.plan?.how ?? {})
      setCpb(g?.plan?.cpb ?? '30')
      setDet(g?.plan?.det ?? {})
      setAfterAds(g?.plan?.after ?? true)
      setMarks(g?.plan?.marks ?? [])
      ready.current = true
    })
  }, [uid, ym])

  const cur = useRef({ target: '', edit_days: 1, max_per_week: 3, mini_price: '', mini_minutes: '20', mini_start: '17:00', mini_end: '20:00' })
  cur.current = { target, edit_days: editDays, max_per_week: maxWeek, mini_price: miniPrice, mini_minutes: miniMins, mini_start: miniStart, mini_end: miniEnd }
  function persist(patch: Partial<typeof cur.current>) {
    if (!uid || !supabase || !ready.current) return
    const v = { ...cur.current, ...patch }
    if (timer.current) clearTimeout(timer.current)
    const sb = supabase
    timer.current = setTimeout(async () => {
      const { error: e } = await sb.from('goal_plans').upsert({ owner_id: uid, month: ym, target: Number(v.target.replace(/[^0-9.]/g, '')) || 0, edit_days: v.edit_days, max_per_week: v.max_per_week, mini_price: Number(v.mini_price.replace(/[^0-9.]/g, '')) || null, mini_minutes: parseInt(v.mini_minutes, 10) || 20, mini_start: v.mini_start, mini_end: v.mini_end, updated_at: new Date().toISOString() }, { onConflict: 'owner_id,month' })
      setSaved(e ? '' : 'Saved')
      if (!e) setTimeout(() => setSaved(''), 1500)
    }, 600)
  }

  const planTimer = useRef<ReturnType<typeof setTimeout> | null>(null)
  function savePlan(nextPicks: Record<string, string>, nextMarks: string[], extra?: { how?: Record<string, string>; cpb?: string; after?: boolean; det?: Record<string, Det> }) {
    const dd = extra?.det ?? det
    if (extra?.det) setDet(dd)
    const h = extra?.how ?? how
    const c = extra?.cpb ?? cpb
    const af = extra?.after ?? afterAds
    setPicks(nextPicks); setMarks(nextMarks)
    if (extra?.how) setHow(h)
    if (extra?.cpb !== undefined) setCpb(c)
    if (extra?.after !== undefined) setAfterAds(af)
    if (!uid || !supabase || !ready.current) return
    const sb = supabase
    if (planTimer.current) clearTimeout(planTimer.current)
    planTimer.current = setTimeout(async () => {
      const { error: e } = await sb.from('goal_plans').upsert({ owner_id: uid, month: ym, plan: { picks: nextPicks, marks: nextMarks, how: h, cpb: c, after: af, det: dd }, updated_at: new Date().toISOString() }, { onConflict: 'owner_id,month' })
      setSaved(e ? '' : 'Saved')
      if (!e) setTimeout(() => setSaved(''), 1500)
    }, 500)
  }
  function toggleDay(k: string) {
    savePlan(picks, marks.includes(k) ? marks.filter((x) => x !== k) : [...marks, k])
  }
  function pickFor(k: string, name: string) {
    savePlan({ ...picks, [k]: name }, marks)
  }
  function autoFill() {
    const opts = plan.options
    if (!opts.length) return
    let need = Math.max(0, plan.remaining - plan.picked)
    const next = { ...picks }
    const asc = [...opts].sort((x, y2) => x.v - y2.v)
    let daysLeft = plan.unassigned.length
    for (const k of plan.unassigned) {
      const per = need / Math.max(1, daysLeft)
      const choice = asc.find((o) => o.v >= per) ?? asc[asc.length - 1]
      next[k] = choice.name
      need = Math.max(0, need - choice.v)
      daysLeft--
    }
    savePlan(next, marks)
  }

  const plan = useMemo(() => {
    const goal = Number(target.replace(/[^0-9.]/g, '')) || 0
    const dim = new Date(y, m + 1, 0).getDate()
    const today = new Date()
    const todayKey = keyOf(today.getFullYear(), today.getMonth(), today.getDate())
    const cells: Cell[] = Array.from({ length: dim }, () => ({}))
    const minsN = parseInt(miniMins, 10) || 0
    const miniDefault = Math.min(...pkgs.filter((p) => p.is_mini).map((p) => priceOf(p.price)).filter((v) => v > 0), Infinity)
    const miniPriceN = Number(miniPrice.replace(/[^0-9.]/g, '')) || (Number.isFinite(miniDefault) ? miniDefault : 0)
    const miniWin = (() => {
      const a = miniStart.split(':').map(Number), b = miniEnd.split(':').map(Number)
      return (b[0] * 60 + b[1]) - (a[0] * 60 + a[1])
    })()
    const miniSlotsN = minsN >= 5 && miniWin > 0 ? Math.min(40, Math.floor(miniWin / minsN)) : 0
    const miniFull = miniSlotsN * miniPriceN
    const miniExpected = Math.round(miniFull * 0.75)
    const dayKey = (d: number) => keyOf(y, m, d)

    for (let d = 1; d <= dim; d++) {
      if (recurring.includes(new Date(y, m, d).getDay())) cells[d - 1].st = 'off'
    }
    for (const b of blocks) {
      if (!b.block_date.startsWith(ym)) continue
      const d = parseInt(b.block_date.slice(8, 10), 10)
      if (b.type === 'blocked') cells[d - 1].st = 'off'
      else if (b.type === 'hold') { if (cells[d - 1].st !== 'booked') cells[d - 1].st = 'hold' }
    }
    for (let d = 1; d <= dim; d++) {
      if (miniDays.includes(dayKey(d)) && cells[d - 1].st !== 'off') { cells[d - 1].st = 'booked'; cells[d - 1].label = 'Mini day' }
    }
    const bookedWeds = weds.filter((w) => w.wedding_date && w.wedding_date.startsWith(ym) && !/cancel/i.test(w.status ?? ''))
    const valueByWed: Record<string, number> = {}
    for (const p of pays) if (!/cancel|void|refund/i.test(p.status ?? '')) valueByWed[p.wedding_id] = (valueByWed[p.wedding_id] ?? 0) + Number(p.amount || 0)
    let bookedValue = 0
    const editFor: Record<number, number> = {}
    const bookedList: { name: string; day: string; value: number; edit: number }[] = []
    for (const w of bookedWeds) {
      const d = parseInt((w.wedding_date as string).slice(8, 10), 10)
      cells[d - 1].st = 'booked'
      cells[d - 1].label = (w.names ?? '').trim() || 'Booked'
      bookedValue += valueByWed[w.id] ?? 0
      const big = /wedding|elopement/i.test(w.session_type ?? '')
      editFor[d] = big ? Math.max(5, editDays) : editDays
      bookedList.push({ name: (w.names ?? '').trim() || 'Booked session', day: new Date(y, m, d).toLocaleDateString(undefined, { month: 'short', day: 'numeric' }), value: valueByWed[w.id] ?? 0, edit: editFor[d] })
    }
    const bookedCount = bookedWeds.length

    const markEdit = (arr: Cell[], from: number, days: number = editDays) => {
      let left = days
      for (let j = from + 1; j < dim && left > 0; j++) {
        if (!arr[j].st) { arr[j].st = 'edit'; left-- }
      }
    }
    for (let d = 1; d <= dim; d++) if (cells[d - 1].st === 'booked') markEdit(cells, d - 1, editFor[d] ?? editDays)

    const weekCount: Record<string, number> = {}
    for (let d = 1; d <= dim; d++) if (cells[d - 1].st === 'booked') { const k = weekKey(y, m, d); weekCount[k] = (weekCount[k] ?? 0) + 1 }

    const options: { name: string; v: number; mini?: boolean }[] = pkgs.filter((p) => !p.is_mini && !LIFE_EVENT.test(p.name + ' ' + (p.session_type ?? ''))).map((p) => ({ name: p.name, v: priceOf(p.price) })).filter((p) => p.v >= 50)
    if (miniSlotsN > 0 && miniExpected > 0) options.push({ name: `Mini day (${miniSlotsN} sessions)`, v: miniExpected, mini: true })
    options.sort((a, b) => b.v - a.v)
    const valOf = (name: string | undefined) => options.find((o) => o.name === name)?.v ?? 0
    const out = cells.map((c) => ({ ...c }))
    const shootDays: string[] = []
    for (const k of marks.filter((k) => k.startsWith(ym)).sort()) {
      const d = parseInt(k.slice(8, 10), 10)
      if (out[d - 1].st) continue
      out[d - 1] = { st: 'plan', label: det[k] ? (det[k].theme || det[k].type) + (det[k].clients > 1 ? ' ×' + det[k].clients : '') : picks[k] || 'Shoot day' }
      shootDays.push(k)
    }
    for (const k of shootDays) markEdit(out, parseInt(k.slice(8, 10), 10) - 1, det[k]?.edit ?? editDays)
    const dayVal: Record<string, number> = {}
    for (const k of shootDays) { const d = det[k]; dayVal[k] = d ? (d.mini ? Math.round(0.75 * d.clients * d.price) : d.clients * d.price) : valOf(picks[k]) }
    const picked = shootDays.reduce((sum, k) => sum + dayVal[k], 0)
    const unassigned = shootDays.filter((k) => !dayVal[k])
    const cpbN = Math.max(0, Number(cpb.replace(/[^0-9.]/g, '')) || 0)
    const adDays: { k: string; bookings: number; cost: number }[] = []
    for (const k of shootDays) {
      if (how[k] !== 'ads') continue
      const dt0 = det[k]
      const isM = dt0 ? dt0.mini : !!options.find((o) => o.name === picks[k])?.mini
      const bookings = dt0 ? (dt0.mini ? Math.max(1, Math.round(dt0.clients * 0.75)) : dt0.clients) : (isM ? Math.max(1, Math.round(miniSlotsN * 0.75)) : 1)
      adDays.push({ k, bookings, cost: Math.round(bookings * cpbN) })
    }
    const adSpend = adDays.reduce((sum, d) => sum + d.cost, 0)
    const venueTotal = shootDays.reduce((sum, k) => sum + (det[k]?.venue ?? 0), 0)
    const remaining = Math.max(0, goal + (afterAds ? adSpend + venueTotal : 0) - bookedValue)
    const themeMap: Record<string, { key: string; label: string; pkgs: { name: string; v: number; mini: boolean }[] }> = {}
    for (const p of pkgs) {
      if (!p.is_mini && LIFE_EVENT.test(p.name + ' ' + (p.session_type ?? ''))) continue
      const v = priceOf(p.price)
      if (v < 50) continue
      const key = (p.session_type || 'other').toLowerCase()
      const lab = key.charAt(0).toUpperCase() + key.slice(1).replace(/[_-]/g, ' ')
      ;(themeMap[key] ??= { key, label: lab, pkgs: [] }).pkgs.push({ name: p.name, v, mini: !!p.is_mini })
    }
    const themes = Object.values(themeMap).map((t) => ({ ...t, pkgs: t.pkgs.sort((a, b) => b.v - a.v) })).sort((a, b) => a.label.localeCompare(b.label))
    const wk2: Record<string, number> = { ...weekCount }
    for (const k of shootDays) { const wkk = weekKey(y, m, parseInt(k.slice(8, 10), 10)); wk2[wkk] = (wk2[wkk] ?? 0) + 1 }
    const crowded = Object.values(wk2).some((n) => n > maxWeek)
    return { goal, dim, out, bookedValue, bookedCount, bookedList, remaining, adSpend, venueTotal, adDays, dayVal, themes, options, picked, unassigned, shootDays, crowded, pricedCount: options.length, miniSlotsN, miniPriceN, miniFull, miniExpected, todayKey }
  }, [target, editDays, maxWeek, pkgs, weds, pays, blocks, recurring, y, m, ym, miniPrice, miniMins, miniStart, miniEnd, miniDays, picks, marks, how, cpb, afterAds, det])

  async function buildMini(dateKey: string, o?: { mins: number; start: string; count: number; price: number }) {
    const sb = supabase
    if (!sb || !uid) return
    setMiniMsg('')
    const mins = o?.mins ?? parseInt(miniMins, 10)
    const price = o?.price ?? plan.miniPriceN
    if (!(price >= 0.5)) { setMiniMsg('Enter a price of at least $0.50 for your minis.'); return }
    const t0 = new Date(`${dateKey}T${o?.start ?? miniStart}`).getTime()
    const t1 = o ? t0 + o.count * o.mins * 60000 : new Date(`${dateKey}T${miniEnd}`).getTime()
    const times: Date[] = []
    for (let t = t0; t + mins * 60000 <= t1 && times.length < 40; t += mins * 60000) times.push(new Date(t))
    if (times.length === 0) { setMiniMsg('Make the end time later than the start time.'); return }
    setBuilding(dateKey)
    try {
      const tz = Intl.DateTimeFormat().resolvedOptions().timeZone || 'America/Denver'
      const { data: mini, error: me } = await sb.from('mini_sessions').insert({ owner_id: uid, title: 'Mini session', location: null, price, duration_min: mins, tz, photos_included: null }).select('id').single()
      if (me || !mini) throw new Error(me?.message || 'Could not save.')
      const { error: se } = await sb.from('mini_slots').insert(times.map((d) => ({ mini_id: mini.id, owner_id: uid, starts_at: d.toISOString() })))
      if (se) { await sb.from('mini_sessions').delete().eq('id', mini.id); throw new Error(se.message) }
      setMiniDays((prev) => [...prev, dateKey])
      setMiniMsg('Time slots built. Make a booking page for them in Specials.')
    } catch (e) {
      setMiniMsg(e instanceof Error ? e.message : 'Could not build the time slots.')
    } finally {
      setBuilding('')
    }
  }

  const dThemeObj = plan.themes.find((t) => t.key === dTheme)
  const dPkg = dThemeObj?.pkgs.find((x) => x.name === dType)
  const dIsMini = dType === '__mini' || !!dPkg?.mini
  const dThemeLabel = dTheme === '__mini' ? 'Mini day' : dThemeObj?.label ?? ''
  const dN = Math.max(1, Math.min(40, parseInt(dClients, 10) || 1))
  const dMinsN = Math.max(5, parseInt(dMins, 10) || 20)
  const dPriceN = Number(dPrice.replace(/[^0-9.]/g, '')) || 0
  const dFull = dN * dPriceN
  const dExpected = dIsMini ? Math.round(dFull * 0.75) : dFull
  const dBookings = dIsMini ? Math.max(1, Math.round(dN * 0.75)) : dN
  const dAdCost = Math.round(dBookings * (Number(cpb) || 0))
  const dStartMin = (() => { const [h0, m0] = dStart.split(':').map(Number); return (h0 || 0) * 60 + (m0 || 0) })()
  const dSlots = Array.from({ length: dN }, (_, i) => fmtT(dStartMin + i * dMinsN))
  const dEndMin = dStartMin + dLenH * 60
  const dEditAutoN = Math.max(editDays, Math.ceil(dN / (dIsMini ? 3 : 2)))
  const dEditN = Math.max(0, Math.min(10, dEdit ?? dEditAutoN))
  const dMax = Math.max(1, Math.floor((dLenH * 60) / dMinsN))
  const dVenueN = Number(dVenue.replace(/[^0-9.]/g, '')) || 0
  const dayLabel = dlg ? new Date(dlg + 'T12:00:00').toLocaleDateString(undefined, { weekday: 'long', month: 'short', day: 'numeric' }) : ''
  const tile = (on: boolean) => 'w-full rounded-2xl border px-4 py-4 text-left transition ' + (on ? 'border-twilight bg-blush-wash' : 'border-line bg-white hover:border-twilight')
  const dDaysAway = dlg ? Math.round((new Date(dlg + 'T12:00:00').getTime() - new Date(new Date().toDateString() + ' 12:00:00').getTime()) / 86400000) : 0
  const dLaunch = dlg ? (() => { const d0 = new Date(dlg + 'T12:00:00'); d0.setDate(d0.getDate() - 7); return d0.toLocaleDateString(undefined, { weekday: 'long', month: 'short', day: 'numeric' }) })() : ''
  const dLaunchText = dDaysAway >= 7 ? `on ${dLaunch}, a week before` : 'today, since it is under a week away'
  function pickType(t: string) {
    setDType(t)
    setDEdit(null)
    const pk = plan.themes.find((x) => x.key === dTheme)?.pkgs.find((x) => x.name === t)
    const isM = t === '__mini' || !!pk?.mini
    const mins = isM ? miniMins : '60'
    setDPrice(String(Math.round(t === '__mini' ? plan.miniPriceN || 0 : pk?.v ?? 0)))
    setDMins(mins)
    setDClients(String(Math.max(1, Math.floor((dLenH * 60) / (parseInt(mins, 10) || 20)))))
  }
  function openDay(k: string) {
    const d = det[k]
    if (d) {
      setDTheme(d.theme ? (plan.themes.find((x) => x.label === d.theme)?.key ?? (d.theme === 'Mini day' ? '__mini' : '')) : '')
      setDType(d.type === 'Mini day' ? '__mini' : d.type)
      setDClients(String(d.clients)); setDMins(String(d.mins)); setDStart(d.start); setDPrice(String(d.price)); setDHow(how[k] ?? 'organic')
      setDLenH(d.len ?? Math.max(1, Math.round((d.clients * d.mins) / 60))); setDWhere(d.where ?? 'outside'); setDVenue(String(d.venue ?? 0)); setDEdit(d.edit ?? null); setStep(5)
    } else {
      setDTheme(''); setDType(''); setDClients('1'); setDMins('60'); setDStart('10:00'); setDPrice(''); setDHow('organic'); setDLenH(3); setDWhere(''); setDVenue(''); setDEdit(null); setStep(0)
    }
    setDlg(k)
  }
  function saveDay() {
    if (!dlg || !dTheme || !dType) return
    const type = dIsMini ? 'Mini day' : dType
    savePlan({ ...picks, [dlg]: type }, marks.includes(dlg) ? marks : [...marks, dlg], { how: { ...how, [dlg]: dHow }, det: { ...det, [dlg]: { edit: dEditN, len: dLenH, where: dWhere, venue: dVenueN, theme: dThemeLabel, type, mini: dIsMini, clients: dN, mins: dMinsN, start: dStart, price: dPriceN } } })
  }

  const monthLabel = new Date(y, m, 1).toLocaleDateString(undefined, { month: 'long', year: 'numeric' })
  const lead = new Date(y, m, 1).getDay()
  const pct = plan.goal > 0 ? Math.min(100, Math.round((plan.bookedValue / plan.goal) * 100)) : 0
  const input = 'w-full rounded-xl border border-line bg-white px-4 py-2.5 text-sm text-ink outline-none focus:border-twilight'
  const label = 'text-[11px] uppercase tracking-[0.12em] text-ink-soft'
  function shift(dir: number) {
    const d = new Date(y, m + dir, 1)
    setY(d.getFullYear()); setM(d.getMonth())
  }

  return (
    <div className="min-h-screen bg-paper xl:pl-60">
      <DashboardHeader active="goals" />
      <main className="mx-auto max-w-4xl px-6 py-10">
        <h1 className="font-fraunces text-3xl font-semibold text-ink">Goal Setter</h1>
        <p className="mt-1 text-sm text-ink-soft">Pick what you want to make this month. We map out the sessions and editing days it would take.</p>

        {error && <p className="mt-6 rounded-xl bg-red-50 px-4 py-3 text-sm text-red-700">{error}</p>}
        {loading ? (
          <p className="mt-8 text-sm text-ink-soft">Loading…</p>
        ) : (
          <>
            <div className="mt-6 flex items-center justify-between">
              <button type="button" onClick={() => shift(-1)} className="rounded-full border border-line bg-white px-4 py-1.5 text-sm text-ink-soft hover:text-ink">‹ Prev</button>
              <p className="font-fraunces text-xl font-semibold text-ink">{monthLabel}</p>
              <button type="button" onClick={() => shift(1)} className="rounded-full border border-line bg-white px-4 py-1.5 text-sm text-ink-soft hover:text-ink">Next ›</button>
            </div>

            <section className="mt-4 rounded-2xl border border-line bg-card p-6">
              <div className="grid gap-4 md:grid-cols-3">
                <div>
                  <p className={label}>I want to make</p>
                  <div className="mt-2 flex items-center gap-2">
                    <span className="text-ink-soft">$</span>
                    <input className={input} inputMode="numeric" value={target} placeholder="5000" onChange={(e) => { const v = e.target.value.replace(/[^0-9]/g, ''); setTarget(v); persist({ target: v }) }} />
                  </div>
                </div>
                <div>
                  <p className={label}>Editing days after each shoot</p>
                  <select className={input + ' mt-2'} value={editDays} onChange={(e) => { const v = Number(e.target.value); setEditDays(v); persist({ edit_days: v }) }}>
                    {[0, 1, 2, 3, 4, 5].map((n) => <option key={n} value={n}>{n === 0 ? 'None' : n + (n === 1 ? ' day' : ' days')}</option>)}
                  </select>
                </div>
                <div>
                  <p className={label}>Most sessions in a week</p>
                  <select className={input + ' mt-2'} value={maxWeek} onChange={(e) => { const v = Number(e.target.value); setMaxWeek(v); persist({ max_per_week: v }) }}>
                    {[1, 2, 3, 4, 5, 6].map((n) => <option key={n} value={n}>{n}</option>)}
                  </select>
                </div>
              </div>
              <p className="mt-3 h-4 text-xs text-ink-soft">{saved}</p>
              {plan.pricedCount > 0 && plan.goal > 0 && (
                <div className="mt-5 border-t border-line pt-4">
                  <div className="flex items-end justify-between gap-3">
                    <div>
                      <p className={label}>Booked for {monthLabel}</p>
                      <p className="mt-1 font-fraunces text-2xl font-semibold text-ink">{money(plan.bookedValue)} <span className="text-base font-normal text-ink-soft">of {money(plan.goal)}</span></p>
                    </div>
                    <p className="text-sm text-ink-soft">{plan.bookedCount} {plan.bookedCount === 1 ? 'session' : 'sessions'} on the calendar</p>
                  </div>
                  <div className="mt-3 h-2 rounded-full bg-blush-wash"><div className="h-2 rounded-full bg-twilight" style={{ width: pct + '%' }} /></div>
                  {plan.bookedList.length > 0 && (
                    <div className="mt-4 space-y-1.5 border-t border-line pt-3">
                      {plan.bookedList.map((b, i) => (
                        <div key={i} className="flex items-center justify-between gap-3 text-sm">
                          <span className="text-ink">{b.name} <span className="text-ink-soft">· {b.day} · {b.edit} editing {b.edit === 1 ? 'day' : 'days'} saved</span></span>
                          <span className="text-ink-soft">{money(b.value)}</span>
                        </div>
                      ))}
                    </div>
                  )}
                                </div>
              )}
            </section>

            {plan.pricedCount === 0 ? (
              <section className="mt-6 rounded-2xl border border-line bg-card p-8 text-center">
                <p className="font-fraunces text-lg font-semibold text-ink">Add your package prices first</p>
                <p className="mt-2 text-sm text-ink-soft">The plan is built from your own packages, so it needs at least one with a price.</p>
                <Link href="/portfolio/packages" className="mt-4 inline-block rounded-full bg-twilight px-5 py-2 text-sm font-medium text-white">Go to Packages</Link>
              </section>
            ) : plan.goal === 0 ? (
              <section className="mt-6 rounded-2xl border border-line bg-card p-8 text-center">
                <p className="font-fraunces text-lg font-semibold text-ink">Enter a goal to see your plan</p>
              </section>
            ) : (
              <>
                <section className="mt-6 rounded-2xl border border-line bg-card p-6">
                  <h2 className="font-fraunces text-lg font-semibold text-ink">Choose your shoot days</h2>
                  <p className="mt-1 text-sm text-ink-soft">Tap the open days you want to schedule shoots or minis. We keep editing days after each one.</p>
                  <div className="mt-3 flex flex-wrap gap-3 text-xs text-ink-soft">
                    {([['booked', 'Booked'], ['plan', 'Your shoot day'], ['edit', 'Editing day'], ['hold', 'On hold'], ['off', 'Off']] as [St, string][]).map(([k, t]) => (
                      <span key={k} className="inline-flex items-center gap-1.5"><span className="inline-block h-3 w-3 rounded" style={{ background: COLORS[k].bg, border: '1px solid ' + COLORS[k].border }} />{t}</span>
                    ))}
                  </div>
                  <div className="mt-4 grid grid-cols-7 gap-1.5 text-center">
                    {['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map((w) => <span key={w} className="pb-1 text-[11px] uppercase tracking-[0.1em] text-ink-soft">{w}</span>)}
                    {Array.from({ length: lead }).map((_, i) => <span key={'l' + i} />)}
                    {plan.out.map((c, i) => {
                      const col = c.st ? COLORS[c.st] : null
                      const dk = keyOf(y, m, i + 1)
                      const tappable = (!c.st && dk >= plan.todayKey) || c.st === 'plan'
                      return (
                        <div key={i} onClick={tappable ? () => openDay(dk) : undefined} className={'min-h-[56px] rounded-lg p-1.5 text-left' + (tappable ? ' cursor-pointer hover:opacity-80' : '')} style={{ background: col ? col.bg : '#fff', color: col ? col.fg : '#2A1F24', border: '1px solid ' + (col ? col.border : '#EADFD6'), borderStyle: c.st === 'edit' ? 'dashed' : 'solid' }}>
                          <p className="text-[11px] font-medium">{i + 1}</p>
                          {c.label && <p className="mt-0.5 truncate text-[10px] leading-tight">{c.label}</p>}
                          {c.st === 'edit' && <p className="mt-0.5 text-[10px] leading-tight text-ink-soft">Edit</p>}
                        </div>
                      )
                    })}
                  </div>
                  <p className="mt-3 text-xs text-ink-soft">Tap an open day to build out that shoot.</p>
                  <p className="mt-2 text-xs text-ink-soft">This is a plan, not a promise. It shows what it would take to reach your number. It cannot guarantee what will book.</p>
                </section>
                <section className="mt-6 rounded-2xl border border-line bg-card p-6">
                  {plan.remaining === 0 ? (
                    <p className="font-fraunces text-lg font-semibold text-ink">You are already at your goal for this month.</p>
                  ) : (
                    <>
                      <p className={label}>Fill the gaps</p>
                      <h2 className="mt-1 font-fraunces text-lg font-semibold text-ink">To reach {money(plan.goal)}, you need {money(plan.remaining)} more</h2>
                      {plan.adSpend + plan.venueTotal > 0 && afterAds && <p className="mt-1 text-sm text-ink-soft">That includes about {money(plan.adSpend + plan.venueTotal)} for ads and studio costs.</p>}
                      <p className="mt-1 text-sm text-ink-soft">Each day you build out shows up here.</p>
                      {plan.shootDays.length > 0 && (
                        <div className="mt-4 space-y-2">
                          {plan.shootDays.map((k) => {
                            const d = det[k]
                            const ad = plan.adDays.find((x) => x.k === k)
                            return (
                              <div key={k} className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-line bg-white px-4 py-3 text-sm">
                                <span className="text-ink">{new Date(k + 'T12:00:00').toLocaleDateString(undefined, { weekday: 'long', month: 'short', day: 'numeric' })} <span className="text-ink-soft">· {d ? `${d.theme ? d.theme + ' · ' : ''}${d.type} · ${d.clients} × ${money(d.price)}` : picks[k] || 'Not set up yet'}{ad ? ` · ads about ${money(ad.cost)}` : ''}</span></span>
                                <span className="flex items-center gap-3">
                                  <span className="text-ink">{money(plan.dayVal[k] ?? 0)}</span>
                                  <button type="button" onClick={() => openDay(k)} className="text-xs underline">Edit</button>
                                  <button type="button" onClick={() => toggleDay(k)} className="text-xs text-ink-soft underline">Remove</button>
                                </span>
                              </div>
                            )
                          })}
                        </div>
                      )}
                      {plan.shootDays.length > 0 && (
                        <div className="mt-4 rounded-xl border border-line bg-white px-4 py-3 text-sm">
                          <p className="text-ink">Ad spend: about {money(plan.adSpend)}{plan.adDays.length > 0 ? ` for ${plan.adDays.length} ${plan.adDays.length === 1 ? 'day' : 'days'}` : ''}</p>
                          <div className="mt-2 flex items-center gap-2">
                            <span className="text-ink-soft">Cost to land one booking $</span>
                            <input className="w-20 rounded-lg border border-line bg-white px-2 py-1 text-sm text-ink" inputMode="numeric" value={cpb} onChange={(e) => savePlan(picks, marks, { cpb: e.target.value.replace(/[^0-9]/g, '') })} />
                          </div>
                          <p className="mt-1 text-xs text-ink-soft">A starting guess. Your first campaign will show your real number.</p>
                          <label className="mt-2 flex items-center gap-2 text-ink"><input type="checkbox" checked={afterAds} onChange={(e) => savePlan(picks, marks, { after: e.target.checked })} />My goal is take-home after ads and studio costs</label>
                        </div>
                      )}
                      <p className="mt-4 text-sm text-ink">
                        {plan.shootDays.length === 0 ? 'No days picked yet.' : `Your days add up to ${money(plan.picked)}.`}{' '}
                        {plan.picked >= plan.remaining && plan.shootDays.length > 0 ? 'That covers your goal.' : `You still need ${money(Math.max(0, plan.remaining - plan.picked))}.`}
                      </p>
                      {plan.unassigned.length > 0 && plan.picked < plan.remaining && (
                        <button type="button" onClick={autoFill} className="mt-3 rounded-full border border-twilight px-4 py-1.5 text-sm text-ink hover:bg-blush-wash">Help me fill these days</button>
                      )}
                      {plan.unassigned.length === 0 && plan.shootDays.length > 0 && plan.picked < plan.remaining && (
                        <p className="mt-2 text-sm text-ink-soft">Pick more open days on the calendar to cover the rest.</p>
                      )}
                      {plan.crowded && <p className="mt-3 rounded-xl bg-[#FBF3E0] px-4 py-3 text-sm text-ink">One of your weeks has more shoots than the {maxWeek} you said you want at most.</p>}
                    </>
                  )}
                  {plan.remaining > 0 && (
                    <div className="mt-5 border-t border-line pt-4">
                      <p className="text-xs uppercase tracking-[0.12em] text-ink-soft">Ways to close the gap</p>
                      <div className="mt-2 space-y-2 text-sm">
                        <div className="flex items-center justify-between gap-3"><span className="text-ink">Run a mini day <span className="text-ink-soft">· several bookings in one day</span></span><Link href="/specials" className="underline">Make a Special</Link></div>
                        <div className="flex items-center justify-between gap-3"><span className="text-ink">Message past clients <span className="text-ink-soft">· the easiest bookings</span></span><Link href="/clients" className="underline">Open Clients</Link></div>
                        <div className="flex items-center justify-between gap-3"><span className="text-ink">Open more days <span className="text-ink-soft">· free up blocked days</span></span><Link href="/calendar" className="underline">Open Calendar</Link></div>
                      </div>
                    </div>
                  )}
                  {miniMsg && <p className="mt-3 text-sm text-ink-soft">{miniMsg}{miniMsg.includes('Specials') && <> <Link href="/specials" className="underline">Open Specials</Link></>}</p>}
                </section>

              </>
            )}

            <section className="mt-6 rounded-2xl border border-line bg-card p-6">
              <h2 className="font-fraunces text-lg font-semibold text-ink">Mini sessions</h2>
              <p className="mt-1 text-sm text-ink-soft">A mini day is one shoot day with many short sessions back to back. Set yours up and the plan counts it.</p>
              <div className="mt-4 grid gap-4 md:grid-cols-4">
                <div>
                  <p className={label}>Price per mini</p>
                  <div className="mt-2 flex items-center gap-2">
                    <span className="text-ink-soft">$</span>
                    <input className={input} inputMode="numeric" value={miniPrice} placeholder={plan.miniPriceN ? String(Math.round(plan.miniPriceN)) : '150'} onChange={(e) => { const v = e.target.value.replace(/[^0-9]/g, ''); setMiniPrice(v); persist({ mini_price: v }) }} />
                  </div>
                </div>
                <div>
                  <p className={label}>Minutes each</p>
                  <select className={input + ' mt-2'} value={miniMins} onChange={(e) => { setMiniMins(e.target.value); persist({ mini_minutes: e.target.value }) }}>
                    {['10', '15', '20', '30', '45', '60'].map((n) => <option key={n} value={n}>{n} min</option>)}
                  </select>
                </div>
                <div>
                  <p className={label}>Starts</p>
                  <input type="time" className={input + ' mt-2'} value={miniStart} onChange={(e) => { setMiniStart(e.target.value); persist({ mini_start: e.target.value }) }} />
                </div>
                <div>
                  <p className={label}>Ends</p>
                  <input type="time" className={input + ' mt-2'} value={miniEnd} onChange={(e) => { setMiniEnd(e.target.value); persist({ mini_end: e.target.value }) }} />
                </div>
              </div>
              <p className="mt-3 text-sm text-ink-soft">
                {plan.miniSlotsN > 0 && plan.miniPriceN > 0
                  ? `That is ${plan.miniSlotsN} sessions in one day, up to ${money(plan.miniFull)} if every spot books. The plan counts about ${money(plan.miniExpected)} per mini day, since most do not fill completely.`
                  : 'Add a price and a time window to see what a mini day could earn.'}
              </p>
            </section>

          </>
        )}
      </main>
      {dlg && (
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/40 p-0 sm:items-center sm:p-4" onClick={() => setDlg(null)}>
          <div className="max-h-[92vh] w-full max-w-md overflow-y-auto rounded-t-3xl bg-card p-6 sm:rounded-3xl" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center justify-between">
              <button type="button" onClick={() => (step > 0 ? setStep(step - 1) : setDlg(null))} className="text-sm text-ink-soft">{step > 0 ? '‹ Back' : 'Close'}</button>
              <div className="flex gap-1.5">{[0, 1, 2, 3, 4, 5].map((i) => <span key={i} className={'h-1.5 w-6 rounded-full ' + (i <= step ? 'bg-twilight' : 'bg-line')} />)}</div>
              <button type="button" onClick={() => setDlg(null)} className="text-sm text-ink-soft">✕</button>
            </div>
            <p className="mt-5 text-sm text-ink-soft">{dayLabel}{dThemeLabel && step > 0 ? ' · ' + dThemeLabel : ''}</p>

            {step === 0 && (
              <>
                <h3 className="mt-1 font-fraunces text-2xl font-semibold text-ink">What's the idea for {new Date(dlg + 'T12:00:00').toLocaleDateString(undefined, { weekday: 'long' })}?</h3>
                <p className="mt-1 text-sm text-ink-soft">Pick one.</p>
                <div className="mt-4 grid grid-cols-2 gap-3">
                  {plan.miniSlotsN > 0 && (
                    <button type="button" className={tile(dTheme === '__mini')} onClick={() => { setDTheme('__mini'); setDType(''); setStep(1) }}>
                      <span className="block text-base font-medium text-ink">Mini day</span>
                      <span className="block text-xs text-ink-soft">Short sessions back to back</span>
                    </button>
                  )}
                  {plan.themes.map((t) => (
                    <button key={t.key} type="button" className={tile(dTheme === t.key)} onClick={() => { setDTheme(t.key); setDType(''); setStep(1) }}>
                      <span className="block text-base font-medium text-ink">{t.label}</span>
                    </button>
                  ))}
                </div>
              </>
            )}

            {step === 1 && (
              <>
                <h3 className="mt-1 font-fraunces text-2xl font-semibold text-ink">What time?</h3>
                <p className="mt-3 font-fraunces text-3xl font-semibold text-ink">{fmtT(dStartMin)} to {fmtT(dEndMin)}</p>
                <p className="mt-4 text-xs uppercase tracking-[0.12em] text-ink-soft">Start</p>
                <div className="mt-2 flex flex-wrap gap-2">
                  {([['08:00', '8 AM'], ['09:00', '9 AM'], ['10:00', '10 AM'], ['12:00', '12 PM'], ['14:00', '2 PM'], ['16:00', '4 PM'], ['17:00', '5 PM'], ['18:00', '6 PM']] as [string, string][]).map(([v, l]) => (
                    <button key={v} type="button" onClick={() => setDStart(v)} className={'rounded-full border px-4 py-2 text-sm ' + (dStart === v ? 'border-twilight bg-blush-wash text-ink' : 'border-line bg-white text-ink')}>{l}</button>
                  ))}
                </div>
                <p className="mt-4 text-xs uppercase tracking-[0.12em] text-ink-soft">How long</p>
                <div className="mt-2 flex flex-wrap gap-2">
                  {[2, 3, 4, 6, 8].map((h) => (
                    <button key={h} type="button" onClick={() => setDLenH(h)} className={'rounded-full border px-4 py-2 text-sm ' + (dLenH === h ? 'border-twilight bg-blush-wash text-ink' : 'border-line bg-white text-ink')}>{h} hrs</button>
                  ))}
                </div>
                <button type="button" onClick={() => setStep(2)} className="mt-6 w-full rounded-full bg-twilight px-5 py-3 text-sm font-medium text-white">Next</button>
              </>
            )}

            {step === 2 && (
              <>
                <h3 className="mt-1 font-fraunces text-2xl font-semibold text-ink">Where are we shooting?</h3>
                <div className="mt-4 space-y-3">
                  <button type="button" className={tile(dWhere === 'outside')} onClick={() => { setDWhere('outside'); setDVenue('0'); setStep(3) }}>
                    <span className="block text-base font-medium text-ink">Outside</span><span className="block text-xs text-ink-soft">Free</span>
                  </button>
                  <button type="button" className={tile(dWhere === 'studio')} onClick={() => { setDWhere('studio'); setDVenue('0'); setStep(3) }}>
                    <span className="block text-base font-medium text-ink">My own space</span><span className="block text-xs text-ink-soft">Free</span>
                  </button>
                  <button type="button" className={tile(dWhere === 'rented')} onClick={() => setDWhere('rented')}>
                    <span className="block text-base font-medium text-ink">Rented studio</span><span className="block text-xs text-ink-soft">It costs money</span>
                  </button>
                </div>
                {dWhere === 'rented' && (
                  <>
                    <p className="mt-4 text-xs uppercase tracking-[0.12em] text-ink-soft">What does it cost?</p>
                    <div className="mt-2 flex items-center gap-2"><span className="text-ink-soft">$</span><input className={input} inputMode="numeric" value={dVenue} onChange={(e) => setDVenue(e.target.value.replace(/[^0-9]/g, ''))} /></div>
                    <button type="button" onClick={() => setStep(3)} className="mt-5 w-full rounded-full bg-twilight px-5 py-3 text-sm font-medium text-white">Next</button>
                  </>
                )}
              </>
            )}

            {step === 3 && (
              <>
                <h3 className="mt-1 font-fraunces text-2xl font-semibold text-ink">What are we charging?</h3>
                <p className="mt-1 text-sm text-ink-soft">Minis fill fast. Full sessions earn more each.</p>
                <div className="mt-4 space-y-3">
                  {dTheme === '__mini' ? (
                    <button type="button" className={tile(dType === '__mini')} onClick={() => { pickType('__mini'); setStep(4) }}>
                      <span className="block text-base font-medium text-ink">Mini sessions</span>
                      <span className="block text-xs text-ink-soft">{plan.miniPriceN > 0 ? money(plan.miniPriceN) + ' each' : 'Set your price next'}</span>
                    </button>
                  ) : (
                    (dThemeObj?.pkgs ?? []).map((x) => (
                      <button key={x.name} type="button" className={tile(dType === x.name)} onClick={() => { pickType(x.name); setStep(4) }}>
                        <span className="flex items-center justify-between gap-3">
                          <span className="text-base font-medium text-ink">{x.name}</span>
                          <span className="text-base text-ink">{money(x.v)}</span>
                        </span>
                        <span className="block text-xs text-ink-soft">{x.mini ? 'Mini' : 'Full session'}</span>
                      </button>
                    ))
                  )}
                </div>
              </>
            )}

            {step === 4 && (
              <>
                <h3 className="mt-1 font-fraunces text-2xl font-semibold text-ink">How many sessions?</h3>
                <div className="mt-4 flex items-center justify-center gap-6">
                  <button type="button" disabled={dN <= 1} onClick={() => setDClients(String(dN - 1))} className="h-12 w-12 rounded-full border border-line bg-white text-2xl text-ink disabled:opacity-30">−</button>
                  <span className="w-16 text-center font-fraunces text-5xl font-semibold text-ink">{dN}</span>
                  <button type="button" disabled={dN >= dMax} onClick={() => setDClients(String(dN + 1))} className="h-12 w-12 rounded-full border border-line bg-white text-2xl text-ink disabled:opacity-30">+</button>
                </div>
                <p className="mt-2 text-center text-xs text-ink-soft">{dMax} fit in your time</p>
                <p className="mt-4 text-xs uppercase tracking-[0.12em] text-ink-soft">Editing days after</p>
                <div className="mt-2 flex items-center justify-center gap-5">
                  <button type="button" disabled={dEditN <= 0} onClick={() => setDEdit(dEditN - 1)} className="h-10 w-10 rounded-full border border-line bg-white text-xl text-ink disabled:opacity-30">−</button>
                  <span className="w-10 text-center font-fraunces text-3xl font-semibold text-ink">{dEditN}</span>
                  <button type="button" disabled={dEditN >= 10} onClick={() => setDEdit(dEditN + 1)} className="h-10 w-10 rounded-full border border-line bg-white text-xl text-ink disabled:opacity-30">+</button>
                </div>
                <p className="mt-1 text-center text-xs text-ink-soft">We suggest this from how many sessions you book</p>
                <p className="mt-4 text-xs uppercase tracking-[0.12em] text-ink-soft">Minutes each</p>
                <div className="mt-2 flex flex-wrap gap-2">
                  {['15', '20', '30', '45', '60', '90', '120'].map((m) => (
                    <button key={m} type="button" onClick={() => { setDMins(m); setDClients(String(Math.max(1, Math.floor((dLenH * 60) / Number(m))))) }} className={'rounded-full border px-3 py-1.5 text-sm ' + (dMins === m ? 'border-twilight bg-blush-wash text-ink' : 'border-line bg-white text-ink')}>{m}</button>
                  ))}
                </div>
                <p className="mt-4 text-xs uppercase tracking-[0.12em] text-ink-soft">Price each</p>
                <div className="mt-2 flex items-center gap-2"><span className="text-ink-soft">$</span><input className={input} inputMode="numeric" value={dPrice} onChange={(e) => setDPrice(e.target.value.replace(/[^0-9]/g, ''))} /></div>
                <div className="mt-5 rounded-2xl bg-blush-wash px-4 py-4 text-center">
                  <p className="font-fraunces text-4xl font-semibold text-ink">{money(dExpected)}</p>
                  <p className="text-xs text-ink-soft">{dIsMini ? 'We plan on 3 in 4 spots booking' : dN + ' × ' + money(dPriceN)}</p>
                </div>
                <button type="button" onClick={() => setStep(5)} className="mt-5 w-full rounded-full bg-twilight px-5 py-3 text-sm font-medium text-white">Next</button>
              </>
            )}

            {step === 5 && (
              <>
                <h3 className="mt-1 font-fraunces text-2xl font-semibold text-ink">How do we fill it?</h3>
                <div className="mt-4 space-y-3">
                  <button type="button" className={tile(dHow === 'organic')} onClick={() => setDHow('organic')}>
                    <span className="block text-base font-medium text-ink">Post to my followers</span><span className="block text-xs text-ink-soft">Free</span>
                  </button>
                  <button type="button" className={tile(dHow === 'ads')} onClick={() => setDHow('ads')}>
                    <span className="block text-base font-medium text-ink">Run ads</span><span className="block text-xs text-ink-soft">About {money(dAdCost)}</span>
                  </button>
                </div>
                <p className="mt-4 text-sm text-ink">{dHow === 'ads' ? 'Start the ads' : 'Post it'} {dDaysAway >= 7 ? 'on ' + dLaunch : 'today'}.</p>
                <div className="mt-4 rounded-2xl bg-blush-wash px-4 py-4 text-center">
                  <p className="font-fraunces text-4xl font-semibold text-ink">{money(dExpected - dVenueN - (dHow === 'ads' ? dAdCost : 0))}</p>
                  <p className="text-xs text-ink-soft">{dVenueN > 0 || dHow === 'ads' ? 'after ' + money(dVenueN + (dHow === 'ads' ? dAdCost : 0)) + ' in costs' : 'for this day'}</p>
                </div>
                <button type="button" onClick={() => { saveDay(); setDlg(null) }} className="mt-5 w-full rounded-full bg-twilight px-5 py-3 text-sm font-medium text-white">{marks.includes(dlg) ? 'Update my plan' : 'Add to my plan'}</button>
                <div className="mt-3 flex flex-wrap items-center justify-center gap-4">
                  <Link href={`/specials?date=${dlg}&price=${dPriceN}&mins=${dMinsN}&start=${fmt24(dStartMin)}&end=${fmt24(dEndMin)}`} onClick={() => saveDay()} className="text-sm underline">Build the special page</Link>
                  {dIsMini && <button type="button" disabled={building === dlg} onClick={() => { saveDay(); buildMini(dlg, { mins: dMinsN, start: dStart, count: dN, price: dPriceN }); setDlg(null) }} className="text-sm underline disabled:opacity-50">{building === dlg ? 'Building…' : 'Set up time slots'}</button>}
                  {marks.includes(dlg) && <button type="button" onClick={() => { toggleDay(dlg); setDlg(null) }} className="text-sm text-ink-soft underline">Remove</button>}
                </div>
              </>
            )}
          </div>
        </div>
      )}
    </div>
  )
}
