'use client'

import { useEffect, useMemo, useRef, useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { supabase } from '@/lib/supabase'
import { DashboardHeader } from '@/app/components/DashboardHeader'
import { MoneyTabs } from '@/app/components/MoneyTabs'
import { PageHeader } from '@/app/components/PageHeader'

type Pkg = { id: string; name: string; price: string | null; session_type: string | null; is_mini: boolean | null }
type Wed = { id: string; names: string | null; wedding_date: string | null; session_type: string | null; status: string | null; total_price?: number | null; package_name?: string | null }
type Blk = { block_date: string; type: string }
type Pay = { wedding_id: string; amount: number | null; status: string | null }
type St = 'booked' | 'hold' | 'off' | 'edit' | 'plan'
type Det = { edit?: number; len?: number; where?: string; venue?: number; theme?: string; type: string; mini: boolean; clients: number; mins: number; start: string; price: number; ad?: number; kind?: string }
type Cell = { st?: St; label?: string; mini?: boolean; v?: number }

// sessions clients book on their own timeline, so a photographer cannot promote them into an open day
const LIFE_EVENT = /wedding|elopement|engagement|proposal|full day|half day|event/i
const pad = (n: number) => String(n).padStart(2, '0')
const fmtT = (t: number) => { const h = Math.floor(t / 60) % 24, mm = t % 60; return `${((h + 11) % 12) + 1}:${pad(mm)} ${h < 12 ? 'AM' : 'PM'}` }
const fmt24 = (t: number) => `${pad(Math.floor(t / 60) % 24)}:${pad(t % 60)}`
const keyOf = (y: number, m: number, d: number) => `${y}-${pad(m + 1)}-${pad(d)}`
const MINI_KINDS: [string, string][] = [['Holiday', 'Holiday'], ['Valentine', 'Valentine'], ['Spring', 'Spring blossom'], ['Summer', 'Summer beach'], ['Fall', 'Fall family'], ['Pumpkin patch', 'Pumpkin patch'], ['Back to school', 'Back to school'], ['Branding', 'Branding']]
const money = (n: number) => (n < 0 ? '-$' : '$') + Math.abs(Math.round(n)).toLocaleString()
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
  const [dAd, setDAd] = useState('')
  const [dKind, setDKind] = useState('')
  const [marks, setMarks] = useState<string[]>([])
  const [noEdit, setNoEdit] = useState<string[]>([])
  const [openOff, setOpenOff] = useState<string[]>([])
  const [offDlg, setOffDlg] = useState<{ k: string; why: string } | null>(null)
  const [editAdd, setEditAdd] = useState<string[]>([])
  const [edDlg, setEdDlg] = useState<{ k: string; has: boolean } | null>(null)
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
        sb.from('weddings').select('id, names, wedding_date, session_type, status, total_price, package_name').not('wedding_date', 'is', null),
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
      const g = data as { target: number | null; edit_days: number | null; max_per_week: number | null; mini_price: number | null; mini_minutes: number | null; mini_start: string | null; mini_end: string | null; plan: { picks?: Record<string, string>; marks?: string[]; how?: Record<string, string>; cpb?: string; after?: boolean; det?: Record<string, Det>; noEdit?: string[]; editAdd?: string[]; openOff?: string[] } | null } | null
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
      setNoEdit(g?.plan?.noEdit ?? [])
      setOpenOff(g?.plan?.openOff ?? [])
      setEditAdd(g?.plan?.editAdd ?? [])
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
  function savePlan(nextPicks: Record<string, string>, nextMarks: string[], extra?: { how?: Record<string, string>; cpb?: string; after?: boolean; det?: Record<string, Det>; noEdit?: string[]; editAdd?: string[]; openOff?: string[] }) {
    const dd = extra?.det ?? det
    if (extra?.det) setDet(dd)
    const h = extra?.how ?? how
    const c = extra?.cpb ?? cpb
    const af = extra?.after ?? afterAds
    const ne = extra?.noEdit ?? noEdit
    if (extra?.noEdit) setNoEdit(ne)
    const oo = extra?.openOff ?? openOff
    if (extra?.openOff) setOpenOff(oo)
    const ea = extra?.editAdd ?? editAdd
    if (extra?.editAdd) setEditAdd(ea)
    setPicks(nextPicks); setMarks(nextMarks)
    if (extra?.how) setHow(h)
    if (extra?.cpb !== undefined) setCpb(c)
    if (extra?.after !== undefined) setAfterAds(af)
    if (!uid || !supabase || !ready.current) return
    const sb = supabase
    if (planTimer.current) clearTimeout(planTimer.current)
    planTimer.current = setTimeout(async () => {
      const { error: e } = await sb.from('goal_plans').upsert({ owner_id: uid, month: ym, plan: { picks: nextPicks, marks: nextMarks, how: h, cpb: c, after: af, det: dd, noEdit: ne, editAdd: ea, openOff: oo }, updated_at: new Date().toISOString() }, { onConflict: 'owner_id,month' })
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

  const dowName = (k: string) => new Date(k + 'T12:00:00').toLocaleDateString(undefined, { weekday: 'long' })
  const offWhy = (k: string) => recurring.includes(new Date(k + 'T12:00:00').getDay()) ? 'Every ' + dowName(k) + ' is blocked in your availability settings.' : blocks.some((b) => b.type === 'blocked' && b.block_date === k) ? 'You blocked this date on your calendar.' : ''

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
    const miniExpected = miniFull
    const dayKey = (d: number) => keyOf(y, m, d)

    for (let d = 1; d <= dim; d++) {
      if (recurring.includes(new Date(y, m, d).getDay()) && !openOff.includes(dayKey(d))) cells[d - 1].st = 'off'
    }
    for (const b of blocks) {
      if (!b.block_date.startsWith(ym)) continue
      const d = parseInt(b.block_date.slice(8, 10), 10)
      if (b.type === 'blocked' && !openOff.includes(b.block_date)) cells[d - 1].st = 'off'
      else if (b.type === 'hold') { if (cells[d - 1].st !== 'booked') cells[d - 1].st = 'hold' }
    }
    for (let d = 1; d <= dim; d++) {
      if (miniDays.includes(dayKey(d)) && !marks.includes(dayKey(d)) && cells[d - 1].st !== 'off') { cells[d - 1].st = 'booked'; cells[d - 1].label = 'Mini day' }
    }
    const bookedWeds = weds.filter((w) => w.wedding_date && w.wedding_date.startsWith(ym) && !/cancel/i.test(w.status ?? ''))
    const valueByWed: Record<string, number> = {}
    const worth = (w: { id: string; total_price?: number | null }) => Math.max(valueByWed[w.id] ?? 0, Number(w.total_price) || 0)
    for (const p of pays) if (!/cancel|void|refund/i.test(p.status ?? '')) valueByWed[p.wedding_id] = (valueByWed[p.wedding_id] ?? 0) + Number(p.amount || 0)
    let bookedValue = 0
    const editFor: Record<number, number> = {}
    const bookedList: { name: string; day: string; value: number; edit: number; d: number; type: string; pkg: string }[] = []
    for (const w of bookedWeds) {
      const d = parseInt((w.wedding_date as string).slice(8, 10), 10)
      cells[d - 1].st = 'booked'
      cells[d - 1].label = (w.names ?? '').trim() || 'Booked'
      bookedValue += worth(w)
      const big = /wedding|elopement/i.test(w.session_type ?? '')
      editFor[d] = big ? Math.max(5, editDays) : editDays
      bookedList.push({ name: (w.names ?? '').trim() || 'Booked session', day: new Date(y, m, d).toLocaleDateString(undefined, { month: 'short', day: 'numeric' }), value: worth(w), edit: editFor[d], d, type: (w.session_type ?? '').replace(/_/g, ' ').replace(/^./, (ch) => ch.toUpperCase()), pkg: (w.package_name ?? '').trim() })
    }
    const bookedCount = bookedWeds.length

    const markEdit = (arr: Cell[], from: number, days: number = editDays) => {
      let left = days
      const got: number[] = []
      for (let j = from + 1; j < dim && left > 0; j++) {
        if (!arr[j].st) { arr[j].st = 'edit'; left--; got.push(j) }
      }
      return got
    }
    const gotBy: Record<number, number[]> = {}
    for (let d = 1; d <= dim; d++) if (cells[d - 1].st === 'booked') gotBy[d] = markEdit(cells, d - 1, editFor[d] ?? editDays)
    for (const b of bookedList) b.edit = (gotBy[b.d] ?? []).filter((j) => !noEdit.includes(keyOf(y, m, j + 1))).length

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
      out[d - 1] = { st: 'plan', label: det[k] ? (det[k].kind ? det[k].kind + ' mini' : det[k].theme || det[k].type) + (det[k].clients > 1 ? ' ×' + det[k].clients : '') : picks[k] || 'Shoot day' }
      shootDays.push(k)
    }
    for (const k of shootDays) markEdit(out, parseInt(k.slice(8, 10), 10) - 1, det[k]?.edit ?? editDays)
    for (const k of editAdd) { const dn = parseInt(k.slice(8, 10), 10); if (k.startsWith(ym) && out[dn - 1] && !out[dn - 1].st) out[dn - 1] = { st: 'edit' } }
    for (const k of noEdit) { const dn = parseInt(k.slice(8, 10), 10); if (k.startsWith(ym) && out[dn - 1]?.st === 'edit') out[dn - 1] = {} }
    const dayVal: Record<string, number> = {}
    for (const k of shootDays) { const d = det[k]; dayVal[k] = d ? d.clients * d.price : valOf(picks[k]) }
    const picked = shootDays.reduce((sum, k) => sum + dayVal[k], 0)
    const unassigned = shootDays.filter((k) => !dayVal[k])
    const adDays: { k: string; cost: number }[] = []
    for (const k of shootDays) {
      if (how[k] !== 'ads') continue
      adDays.push({ k, cost: det[k]?.ad ?? 0 })
    }
    const adSpend = adDays.reduce((sum, d) => sum + d.cost, 0)
    const venueTotal = shootDays.reduce((sum, k) => sum + (det[k]?.venue ?? 0), 0)
    const remaining = Math.max(0, goal + (afterAds ? adSpend + venueTotal : 0) - bookedValue)
    const plannedNet = Math.max(0, picked - (afterAds ? adSpend + venueTotal : 0))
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
    return { goal, dim, out, bookedValue, bookedCount, bookedList, remaining, adSpend, venueTotal, adDays, dayVal, themes, options, picked, unassigned, shootDays, crowded, pricedCount: options.length, miniSlotsN, miniPriceN, miniFull, miniExpected, todayKey, plannedNet }
  }, [target, editDays, maxWeek, pkgs, weds, pays, blocks, recurring, y, m, ym, miniPrice, miniMins, miniStart, miniEnd, miniDays, picks, marks, how, cpb, afterAds, det, noEdit, editAdd, openOff])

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
  const dSkip3 = dTheme === '__mini' || (dThemeObj?.pkgs.length ?? 0) === 1
  const dThemeLabel = dTheme === '__mini' ? 'Mini day' : dThemeObj?.label ?? ''
  const dN = Math.max(1, Math.min(40, parseInt(dClients, 10) || 1))
  const dMinsN = Math.max(5, parseInt(dMins, 10) || 20)
  const dPriceN = Number(dPrice.replace(/[^0-9.]/g, '')) || 0
  const dFull = dN * dPriceN
  const dExpected = dFull
  const dAdN = Number(dAd.replace(/[^0-9.]/g, '')) || 0
  const dStartMin = (() => { const [h0, m0] = dStart.split(':').map(Number); return (h0 || 0) * 60 + (m0 || 0) })()
  const dSlots = Array.from({ length: dN }, (_, i) => fmtT(dStartMin + i * dMinsN))
  const dEndMin = dStartMin + dN * dMinsN
  const dEditAutoN = Math.max(editDays, Math.ceil(dN / (dIsMini ? 3 : 2)))
  const dEditN = Math.max(0, Math.min(10, dEdit ?? dEditAutoN))
  const dVenueN = Number(dVenue.replace(/[^0-9.]/g, '')) || 0
  const dayLabel = dlg ? new Date(dlg + 'T12:00:00').toLocaleDateString(undefined, { weekday: 'long', month: 'short', day: 'numeric' }) : ''
  const rowTile = (on: boolean) => 'flex min-h-[52px] w-full items-center justify-between rounded-2xl border px-4 py-2 text-left transition ' + (on ? 'border-twilight bg-blush-wash' : 'border-line bg-white hover:border-twilight')
  const chipCls = (on: boolean) => 'rounded-full border px-4 py-2 text-sm ' + (on ? 'border-twilight bg-blush-wash text-ink' : 'border-line bg-white text-ink')
  const tile = (on: boolean) => 'flex min-h-[76px] w-full flex-col justify-center rounded-2xl border px-4 py-3 text-left transition ' + (on ? 'border-twilight bg-blush-wash' : 'border-line bg-white hover:border-twilight')
  const dDaysAway = dlg ? Math.round((new Date(dlg + 'T12:00:00').getTime() - new Date(new Date().toDateString() + ' 12:00:00').getTime()) / 86400000) : 0
  const dLaunch = dlg ? (() => { const d0 = new Date(dlg + 'T12:00:00'); d0.setDate(d0.getDate() - 7); return d0.toLocaleDateString(undefined, { weekday: 'long', month: 'short', day: 'numeric' }) })() : ''
  const dLaunchText = dDaysAway >= 7 ? `on ${dLaunch}, a week before` : 'today, since it is under a week away'
  function pickType(t: string) {
    setDType(t)
    setDEdit(null)
    const pk = plan.themes.find((x) => x.key === dTheme)?.pkgs.find((x) => x.name === t)
    const isM = t === '__mini' || !!pk?.mini
    const mins = isM ? miniMins : '60'
    const pv = Math.round(t === '__mini' ? plan.miniPriceN || 0 : pk?.v ?? 0)
    setDPrice(pv > 0 ? String(pv) : '')
    setDMins(mins)
    setDClients(String(Math.max(1, Math.floor((dLenH * 60) / (parseInt(mins, 10) || 20)))))
  }
  function goCharge() {
    if (dTheme === '__mini') { pickType('__mini'); setStep(3) }
    else if ((dThemeObj?.pkgs.length ?? 0) === 1) { pickType(dThemeObj!.pkgs[0].name); setStep(3) }
    else setStep(2)
  }
  function openDay(k: string) {
    const d = det[k]
    if (d) {
      setDTheme(d.theme ? (plan.themes.find((x) => x.label === d.theme)?.key ?? (d.theme === 'Mini day' ? '__mini' : '')) : '')
      setDType(d.type === 'Mini day' ? '__mini' : d.type)
      setDClients(String(d.clients)); setDMins(String(d.mins)); setDStart(d.start); setDPrice(String(d.price)); setDHow(how[k] ?? 'organic'); setDAd(String(d.ad ?? ''))
      setDLenH(d.len ?? Math.max(1, Math.round((d.clients * d.mins) / 60))); setDWhere(d.where ?? 'outside'); setDVenue(String(d.venue ?? 0)); setDEdit(d.edit ?? null); setDKind(d.kind ?? ''); setStep(4)
    } else {
      setDTheme(''); setDType(''); setDClients('1'); setDMins('60'); setDStart('10:00'); setDPrice(''); setDHow('organic'); setDAd(''); setDLenH(3); setDWhere('outside'); setDVenue('0'); setDEdit(null); setDKind(''); setStep(0)
    }
    setDlg(k)
  }
  function saveDay() {
    if (!dlg || !dTheme || !dType) return
    const type = dIsMini ? 'Mini day' : dType
    savePlan({ ...picks, [dlg]: type }, marks.includes(dlg) ? marks : [...marks, dlg], { how: { ...how, [dlg]: dHow }, det: { ...det, [dlg]: { edit: dEditN, len: Math.max(1, Math.round((dN * dMinsN) / 60)), where: dWhere, venue: dVenueN, theme: dThemeLabel, type, mini: dIsMini, clients: dN, mins: dMinsN, start: dStart, price: dPriceN, ad: dHow === 'ads' ? dAdN : 0, kind: dTheme === '__mini' ? dKind : undefined } } })
  }

  const monthLabel = new Date(y, m, 1).toLocaleDateString(undefined, { month: 'long', year: 'numeric' })
  const lead = new Date(y, m, 1).getDay()
  const pct = plan.goal > 0 ? Math.min(100, Math.round((plan.bookedValue / plan.goal) * 100)) : 0
  const pctPlan = plan.goal > 0 ? Math.max(0, Math.min(100 - pct, Math.round((plan.plannedNet / plan.goal) * 100))) : 0
  const input = 'w-full rounded-xl border border-line bg-white px-4 py-2.5 text-sm text-ink outline-none focus:border-twilight'
  const label = 'text-[11px] uppercase tracking-[0.12em] text-ink-soft'
  function shift(dir: number) {
    const d = new Date(y, m + dir, 1)
    setY(d.getFullYear()); setM(d.getMonth())
  }

  return (
    <div className="min-h-screen bg-paper xl:pl-60">
      <DashboardHeader active="goals" />
      <main className="mx-auto w-full max-w-6xl px-6 py-8">
        <div className="mb-6 min-w-0"><MoneyTabs active="goals" /></div>
        <PageHeader eyebrow="Studio" title="Goal Setter" sub="Pick what you want to make this month. The plan maps out the sessions and editing days it would take." help="goals" />
        <div className="mx-auto max-w-4xl">

        {error && <p className="mt-6 rounded-xl bg-red-50 px-4 py-3 text-sm text-red-700">{error}</p>}
        {loading ? (
          <p className="mt-8 text-sm text-ink-soft">Loading…</p>
        ) : (
          <>
            <div className="mt-6 flex items-center justify-between">
              <button type="button" aria-label="Previous month" onClick={() => shift(-1)} className="flex h-10 w-10 items-center justify-center rounded-full border border-line bg-white/70 text-xl text-ink-soft transition hover:text-ink">‹</button>
              <p className="font-fraunces text-3xl font-semibold text-ink">{monthLabel}</p>
              <button type="button" aria-label="Next month" onClick={() => shift(1)} className="flex h-10 w-10 items-center justify-center rounded-full border border-line bg-white/70 text-xl text-ink-soft transition hover:text-ink">›</button>
            </div>

            <section className="relative mt-6 rounded-3xl border border-line bg-card p-8">
              <p className="absolute right-6 top-3 text-xs text-ink-soft">{saved}</p>
              <div className="grid gap-4 md:grid-cols-2">
                <div className="flex flex-col">
                  <p className="mb-2 font-fraunces text-2xl font-semibold text-ink">I want to make</p>
                  <div className="flex h-11 items-center gap-2">
                    <span className="text-ink-soft">$</span>
                    <input className={input.replace("bg-white", "bg-card") + " h-11"} inputMode="numeric" value={target} placeholder="5000" onChange={(e) => { const v = e.target.value.replace(/[^0-9]/g, ''); setTarget(v); persist({ target: v }) }} />
                  </div>
                </div>
                <div className="flex flex-col">
                  <p className="mb-2 font-fraunces text-2xl font-semibold text-ink">Editing days after each shoot</p>
                  <div className="flex h-11 items-center">
                  <select className={input.replace("bg-white", "bg-card") + " h-11"} value={editDays} onChange={(e) => { const v = Number(e.target.value); setEditDays(v); persist({ edit_days: v }) }}>
                    {[0, 1, 2, 3, 4, 5].map((n) => <option key={n} value={n}>{n === 0 ? 'None' : n + (n === 1 ? ' day' : ' days')}</option>)}
                  </select>
                  </div>
                </div>
              </div>
              {plan.pricedCount > 0 && plan.goal > 0 && (
                <div className="mt-5 border-t border-line pt-4">
                  <div className="flex items-end justify-between gap-3">
                    <div>
                      <p className={label}>Your goal for {monthLabel}</p>
                      <p className="mt-1 font-fraunces text-5xl font-semibold text-ink">{plan.bookedValue >= plan.goal ? 'Goal reached' : money(plan.goal - plan.bookedValue)}{plan.bookedValue < plan.goal && <span className="ml-3 text-4xl font-normal text-ink-soft">left to book</span>}</p>
                      <p className="mt-2 text-sm text-ink-soft">{money(plan.bookedValue)} booked{plan.plannedNet > 0 && <> + <span style={{ color: '#5B8DB8' }}>{money(plan.plannedNet)}</span> planned</>} of {money(plan.goal)}</p>
                    </div>
                    <p className="text-sm text-ink-soft">{plan.bookedCount} {plan.bookedCount === 1 ? 'session' : 'sessions'} on the calendar</p>
                  </div>
                  <div className="mt-4 flex h-1.5 overflow-hidden rounded-full bg-blush-wash"><div className="h-1.5 bg-twilight" style={{ width: pct + '%' }} /><div className="h-1.5" style={{ width: pctPlan + '%', background: '#9CC4E4' }} /></div>
                  {plan.plannedNet > 0 && <p className="mt-2 flex items-center gap-2 text-xs text-ink-soft"><span className="h-2 w-2 rounded-full" style={{ background: '#9CC4E4' }} />{money(plan.plannedNet)} planned, not booked yet. {plan.bookedValue + plan.plannedNet >= plan.goal ? 'That covers your goal.' : money(plan.goal - plan.bookedValue - plan.plannedNet) + ' left to plan.'}</p>}
                  {plan.bookedList.length > 0 && (
                    <div className="mt-4 space-y-1.5 border-t border-line pt-3">
                      {plan.bookedList.map((b, i) => (
                        <div key={i} className="flex items-center justify-between gap-3 text-sm">
                          <span className="text-ink">{b.name} <span className="text-ink-soft">· {b.day} · {b.edit} editing {b.edit === 1 ? 'day' : 'days'} saved</span></span>
                          <span className="text-right text-ink-soft">{[b.type, b.pkg].filter(Boolean).join(' · ')}<span className="ml-3 text-ink">{money(b.value)}</span></span>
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
                <section className="mt-8 rounded-3xl border border-line bg-card p-8">
                  <h2 className="font-fraunces text-2xl font-semibold text-ink">Design the month you want</h2>
                  <p className="mt-1 text-sm text-ink-soft">Tap the open days you want to schedule shoots or minis. Editing days are kept after each one.</p>
                  <div className="mt-4 flex flex-wrap gap-x-5 gap-y-2 text-xs text-ink-soft">
                    {([['booked', 'Booked'], ['plan', 'Your shoot day'], ['edit', 'Editing day'], ['hold', 'On hold'], ['off', 'Off']] as [St, string][]).map(([k, t]) => (
                      <span key={k} className="inline-flex items-center gap-1.5"><span className="inline-block h-2.5 w-2.5 rounded-full" style={{ background: COLORS[k].bg, border: '1px solid ' + COLORS[k].border }} />{t}</span>
                    ))}
                  </div>
                  <div className="mt-6 grid grid-cols-7 gap-2 text-center">
                    {['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map((w) => <span key={w} className="pb-2 text-[10px] uppercase tracking-[0.18em] text-ink-soft/70">{w}</span>)}
                    {Array.from({ length: lead }).map((_, i) => <span key={'l' + i} />)}
                    {plan.out.map((c, i) => {
                      const col = c.st ? COLORS[c.st] : null
                      const dk = keyOf(y, m, i + 1)
                      const tappable = (!c.st && dk >= plan.todayKey) || c.st === 'plan' || c.st === 'edit' || c.st === 'off'
                      return (
                        <div key={i} onClick={tappable ? () => (c.st === 'plan' ? openDay(dk) : c.st === 'off' ? setOffDlg({ k: dk, why: offWhy(dk) }) : setEdDlg({ k: dk, has: c.st === 'edit' })) : undefined} className={'relative min-h-[64px] rounded-xl p-2 text-left transition' + (tappable ? ' cursor-pointer hover:opacity-80' : '')} style={{ background: c.st === 'edit' ? 'repeating-linear-gradient(135deg, #F4F9FD 0 7px, #E8F1F9 7px 14px)' : col ? col.bg : '#FFFDFA', color: col ? col.fg : '#2A1F24', border: '1px solid ' + (c.st === 'edit' ? '#D3E4F2' : col ? col.border : '#F0E8DF') }}>
                          <p className="text-xs font-medium">{i + 1}</p>
                          {dk === plan.todayKey && <span className="absolute right-2 top-2 h-1.5 w-1.5 rounded-full bg-twilight" />}
                          {c.label && <p className="mt-0.5 truncate text-[10px] leading-tight">{c.label}</p>}
                          {c.st === 'edit' && <p className="mt-0.5 text-[10px] leading-tight text-ink-soft">Editing</p>}
                        </div>
                      )
                    })}
                  </div>
                  <p className="mt-3 text-xs text-ink-soft">Tap an open day to plan a shoot or add an editing day.</p>
                  {noEdit.some((k) => k.startsWith(ym)) ? (
                    <button type="button" onClick={() => savePlan(picks, marks, { noEdit: noEdit.filter((k) => !k.startsWith(ym)) })} className="mt-2 text-xs text-ink-soft underline">Put editing days back</button>
                  ) : plan.out.some((c) => c.st === 'edit') ? (
                    <button type="button" onClick={() => savePlan(picks, marks, { noEdit: plan.out.flatMap((c, i) => (c.st === 'edit' ? [keyOf(y, m, i + 1)] : [])), editAdd: [] })} className="mt-2 text-xs text-ink-soft underline">Clear all editing days</button>
                  ) : null}
                  <p className="mt-6 text-center text-[11px] text-ink-soft/70">This is a plan, not a promise. It shows what it would take to reach your number. It cannot guarantee what will book.</p>
                  {miniMsg && <p className="mt-3 text-sm text-ink-soft">{miniMsg}{miniMsg.includes('Specials') && <> <Link href="/specials" className="underline">Open Specials</Link></>}</p>}
                </section>
              </>
            )}


          </>
        )}
      </div>
      </main>
      {offDlg && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4" onClick={() => setOffDlg(null)}>
          <div className="w-full max-w-sm rounded-3xl bg-card p-6" onClick={(e) => e.stopPropagation()}>
            <p className="text-sm text-ink-soft">{new Date(offDlg.k + 'T12:00:00').toLocaleDateString(undefined, { weekday: 'long', month: 'long', day: 'numeric' })}</p>
            <h3 className="mt-1 font-fraunces text-2xl font-semibold text-ink">This day is blocked</h3>
            {offDlg.why && <p className="mt-2 text-sm text-ink-soft">{offDlg.why}</p>}
            <div className="mt-4 space-y-2">
              <button type="button" onClick={() => { savePlan(picks, marks, { openOff: [...openOff, offDlg.k] }); setOffDlg(null) }} className="block w-full rounded-2xl px-4 py-3 text-center text-base font-medium text-white transition hover:opacity-90" style={{ background: '#2A1F24' }}>Unblock this day</button>
              <p className="px-1 text-xs text-ink-soft">This only changes your Goal Setter. Your real calendar stays as it is.</p>
              <button type="button" onClick={() => setOffDlg(null)} className="block w-full pt-2 text-center text-sm text-ink-soft">Keep it blocked</button>
            </div>
          </div>
        </div>
      )}
      {edDlg && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4" onClick={() => setEdDlg(null)}>
          <div className="w-full max-w-sm rounded-3xl bg-card p-6" onClick={(e) => e.stopPropagation()}>
            <p className="text-sm text-ink-soft">{new Date(edDlg.k + 'T12:00:00').toLocaleDateString(undefined, { weekday: 'long', month: 'long', day: 'numeric' })}</p>
            <h3 className="mt-1 font-fraunces text-2xl font-semibold text-ink">{edDlg.has ? 'Editing day' : 'What is this day for?'}</h3>
            <div className="mt-4 space-y-2">
              {edDlg.has ? (
                <button type="button" onClick={() => { savePlan(picks, marks, { noEdit: [...noEdit, edDlg.k], editAdd: editAdd.filter((x) => x !== edDlg.k) }); setEdDlg(null) }} className="block w-full rounded-2xl border border-line bg-white px-4 py-3 text-left text-base font-medium text-ink hover:bg-blush-wash">Remove this editing day</button>
              ) : (
                <>
                  {offWhy(edDlg.k) && openOff.includes(edDlg.k) && <button type="button" onClick={() => { savePlan(picks, marks, { openOff: openOff.filter((x) => x !== edDlg.k) }); setEdDlg(null) }} className="block w-full rounded-2xl border border-line bg-white px-4 py-3 text-left text-base font-medium text-ink hover:bg-blush-wash">Block this day again</button>}
                  <button type="button" onClick={() => { const k = edDlg.k; setEdDlg(null); openDay(k) }} className="block w-full rounded-2xl border border-line bg-white px-4 py-3 text-left text-base font-medium text-ink hover:bg-blush-wash">Plan a shoot</button>
                  <button type="button" onClick={() => { savePlan(picks, marks, { noEdit: noEdit.filter((x) => x !== edDlg.k), editAdd: [...editAdd, edDlg.k] }); setEdDlg(null) }} className="block w-full rounded-2xl border border-line bg-white px-4 py-3 text-left text-base font-medium text-ink hover:bg-blush-wash">Editing day</button>
                </>
              )}
              <button type="button" onClick={() => setEdDlg(null)} className="block w-full pt-2 text-center text-sm text-ink-soft">Cancel</button>
            </div>
          </div>
        </div>
      )}
      {dlg && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4" onClick={() => setDlg(null)}>
          <div className="flex h-[700px] max-h-[calc(100vh-2rem)] w-full max-w-md flex-col rounded-3xl bg-card p-6" onClick={(e) => e.stopPropagation()}>
            <div className="flex shrink-0 items-center justify-between">
              <button type="button" onClick={() => (step > 0 ? setStep(step === 3 && dSkip3 ? 1 : step - 1) : dTheme === '__mini' && !dKind ? setDTheme('') : setDlg(null))} className="text-sm text-ink-soft">{step > 0 || (dTheme === '__mini' && !dKind) ? '‹ Back' : 'Close'}</button>
              <div className="flex gap-1.5">{[0, 1, 2, 3, 4].map((i) => <span key={i} className={'h-1.5 w-6 rounded-full ' + (i <= step ? 'bg-twilight' : 'bg-line')} />)}</div>
              <button type="button" onClick={() => setDlg(null)} className="text-sm text-ink-soft">✕</button>
            </div>
            <p className="mt-5 shrink-0 text-sm text-ink-soft">{dayLabel}{dThemeLabel && step > 0 ? ' · ' + (dKind && dTheme === '__mini' ? dKind + ' mini' : dThemeLabel) : ''}</p>

            <div className="mt-1 min-h-0 flex-1 overflow-y-auto">
            {step === 0 && (dTheme === '__mini' && !dKind ? (
              <>
                <h3 className="font-fraunces text-2xl font-semibold text-ink">What kind of mini?</h3>
                <div className="mt-4 grid grid-cols-2 gap-3">
                  {MINI_KINDS.map(([l]) => (
                    <button key={l} type="button" className={tile(false)} onClick={() => { setDKind(l); setStep(1) }}>
                      <span className="block text-base font-medium text-ink">{l}</span>
                    </button>
                  ))}
                </div>
              </>
            ) : (
              <>
                <h3 className="font-fraunces text-2xl font-semibold text-ink">What's the idea for {new Date(dlg + 'T12:00:00').toLocaleDateString(undefined, { weekday: 'long' })}?</h3>
                <p className="mt-1 text-sm text-ink-soft">Pick one.</p>
                <div className="mt-4 grid grid-cols-2 gap-3">
                  <button type="button" className={tile(dTheme === '__mini')} onClick={() => { setDTheme('__mini'); setDType(''); setDKind('') }}>
                    <span className="block text-base font-medium text-ink">Mini day</span>
                  </button>
                  {plan.themes.map((t) => (
                    <button key={t.key} type="button" className={tile(dTheme === t.key)} onClick={() => { setDTheme(t.key); setDType(''); setStep(1) }}>
                      <span className="block text-base font-medium text-ink">{t.label}</span>
                    </button>
                  ))}
                </div>
              </>
            ))}

            {step === 1 && (
              <>
                <h3 className="font-fraunces text-2xl font-semibold text-ink">When?</h3>
                <div className="mt-3 flex flex-wrap gap-2">
                  {([['08:00', '8 AM'], ['09:00', '9 AM'], ['10:00', '10 AM'], ['12:00', '12 PM'], ['14:00', '2 PM'], ['16:00', '4 PM'], ['17:00', '5 PM'], ['18:00', '6 PM']] as [string, string][]).map(([v, l]) => (
                    <button key={v} type="button" onClick={() => setDStart(v)} className={chipCls(dStart === v)}>{l}</button>
                  ))}
                </div>
                <div className="mt-2 flex flex-wrap gap-2">
                  {[2, 3, 4, 6, 8].map((h) => (
                    <button key={h} type="button" onClick={() => setDLenH(h)} className={chipCls(dLenH === h)}>{h} hrs</button>
                  ))}
                </div>
                <h3 className="mt-6 font-fraunces text-2xl font-semibold text-ink">Where?</h3>
                <div className="mt-3 space-y-2">
                  {([['outside', 'Outside', 'Free'], ['studio', 'My own space', 'Free'], ['rented', 'Rented studio', 'Costs money']] as [string, string, string][]).map(([v, l, sub]) => (
                    <button key={v} type="button" className={rowTile(dWhere === v)} onClick={() => { setDWhere(v); if (v !== 'rented') setDVenue('0') }}>
                      <span className="text-base font-medium text-ink">{l}</span><span className="text-xs text-ink-soft">{sub}</span>
                    </button>
                  ))}
                </div>
                {dWhere === 'rented' && (
                  <div className="mt-3 flex items-center gap-2"><span className="text-ink-soft">$</span><input className={input} inputMode="numeric" placeholder="What does it cost?" value={dVenue === '0' ? '' : dVenue} onChange={(e) => setDVenue(e.target.value.replace(/[^0-9]/g, ''))} /></div>
                )}
              </>
            )}

            {step === 2 && (
              <>
                <h3 className="font-fraunces text-2xl font-semibold text-ink">Which package?</h3>
                <div className="mt-4 space-y-3">
                  {(dThemeObj?.pkgs ?? []).map((x) => (
                    <button key={x.name} type="button" className={tile(dType === x.name)} onClick={() => { pickType(x.name); setStep(3) }}>
                      <span className="flex items-center justify-between gap-3">
                        <span className="text-base font-medium text-ink">{x.name}</span>
                        <span className="text-base text-ink">{money(x.v)}</span>
                      </span>
                      <span className="block text-xs text-ink-soft">{x.mini ? 'Mini' : 'Full session'}</span>
                    </button>
                  ))}
                </div>
              </>
            )}

            {step === 3 && (
              <>
                <h3 className="font-fraunces text-2xl font-semibold text-ink">How many sessions?</h3>
                <div className="mt-4 flex items-center justify-center gap-6">
                  <button type="button" disabled={dN <= 1} onClick={() => setDClients(String(dN - 1))} className="h-12 w-12 rounded-full border border-line bg-white text-2xl text-ink disabled:opacity-30">−</button>
                  <span className="w-16 text-center text-5xl font-semibold text-ink">{dN}</span>
                  <button type="button" disabled={dN >= 40} onClick={() => setDClients(String(dN + 1))} className="h-12 w-12 rounded-full border border-line bg-white text-2xl text-ink disabled:opacity-30">+</button>
                </div>
                <p className="mt-2 text-center text-sm text-ink-soft">{fmtT(dStartMin)} to {fmtT(dEndMin)}</p>
                <p className="mt-4 text-xs uppercase tracking-[0.12em] text-ink-soft">Minutes each</p>
                <div className="mt-2 flex flex-wrap gap-2">
                  {(dIsMini ? ['15', '20', '30', '45', '60'] : ['60', '90', '120']).map((m) => (
                    <button key={m} type="button" onClick={() => setDMins(m)} className={chipCls(dMins === m)}>{m}</button>
                  ))}
                </div>
                <p className="mt-4 text-xs uppercase tracking-[0.12em] text-ink-soft">Price each</p>
                <div className="mt-2 flex items-center gap-2"><span className="text-ink-soft">$</span><input className={input} inputMode="numeric" placeholder="0" value={dPrice} onChange={(e) => setDPrice(e.target.value.replace(/[^0-9]/g, ''))} /></div>
                <div className="mt-4 flex items-center justify-between">
                  <p className="text-xs uppercase tracking-[0.12em] text-ink-soft">Editing days after</p>
                  <div className="flex items-center gap-3">
                    <button type="button" disabled={dEditN <= 0} onClick={() => setDEdit(dEditN - 1)} className="h-9 w-9 rounded-full border border-line bg-white text-lg text-ink disabled:opacity-30">−</button>
                    <span className="w-6 text-center text-2xl font-semibold text-ink">{dEditN}</span>
                    <button type="button" disabled={dEditN >= 10} onClick={() => setDEdit(dEditN + 1)} className="h-9 w-9 rounded-full border border-line bg-white text-lg text-ink disabled:opacity-30">+</button>
                  </div>
                </div>
                <div className="mt-4 rounded-2xl bg-blush-wash px-4 py-4 text-center">
                  <p className="text-4xl font-semibold text-ink">{money(dExpected)}</p>
                  <p className="text-xs text-ink-soft">{dN} × {money(dPriceN)}</p>
                </div>
              </>
            )}

            {step === 4 && (
              <>
                <h3 className="font-fraunces text-2xl font-semibold text-ink">How will you fill it?</h3>
                <div className="mt-4 grid grid-cols-2 gap-3">
                  <button type="button" className={tile(dHow === 'organic')} onClick={() => setDHow('organic')}>
                    <span className="block text-base font-medium text-ink">Post to my followers</span><span className="block text-xs text-ink-soft">Free</span>
                  </button>
                  <button type="button" className={tile(dHow === 'ads')} onClick={() => setDHow('ads')}>
                    <span className="block text-base font-medium text-ink">Run ads</span><span className="block text-xs text-ink-soft">You set the budget</span>
                  </button>
                </div>
                {dHow === 'ads' && (
                  <>
                    <p className="mt-4 text-xs uppercase tracking-[0.12em] text-ink-soft">Your ad budget</p>
                    <div className="mt-2 flex flex-wrap gap-2">
                      {['50', '100', '150', '250'].map((v) => (
                        <button key={v} type="button" onClick={() => setDAd(v)} className={chipCls(dAd === v)}>${v}</button>
                      ))}
                    </div>
                    <div className="mt-2 flex items-center gap-2"><span className="text-ink-soft">$</span><input className={input} inputMode="numeric" placeholder="Or type your own" value={dAd} onChange={(e) => setDAd(e.target.value.replace(/[^0-9]/g, ''))} /></div>
                  </>
                )}
                <p className="mt-3 text-sm text-ink">{dHow === 'ads' ? 'Start the ads' : 'Post it'} {dDaysAway >= 7 ? 'on ' + dLaunch : 'today'}.</p>
                <div className="mt-3 rounded-2xl bg-blush-wash px-4 py-3 text-center">
                  <p className="text-3xl font-semibold text-ink">{money(dExpected - dVenueN - (dHow === 'ads' ? dAdN : 0))}</p>
                  <p className="text-xs text-ink-soft">{dVenueN > 0 || (dHow === 'ads' && dAdN > 0) ? 'after ' + money(dVenueN + (dHow === 'ads' ? dAdN : 0)) + ' in costs' : 'for this day'}</p>
                </div>
              </>
            )}
            </div>

            {(step === 1 || step === 3) && (
              <div className="shrink-0 pt-4">
                <button type="button" onClick={() => (step === 1 ? goCharge() : setStep(4))} className="w-full rounded-full bg-twilight px-5 py-3 text-sm font-medium text-white">Next</button>
              </div>
            )}
            {step === 4 && (
              <div className="shrink-0 pt-4">
                <button type="button" onClick={() => { saveDay(); setDlg(null) }} className="w-full rounded-full bg-twilight px-5 py-3 text-sm font-medium text-white">{marks.includes(dlg) ? 'Update my plan' : 'Add to my plan'}</button>
                <Link href={`/specials?date=${dlg}&price=${dPriceN}&mins=${dMinsN}&start=${fmt24(dStartMin)}&end=${fmt24(dEndMin)}&auto=1&theme=${encodeURIComponent(dTheme === '__mini' && dKind ? dKind : dThemeLabel)}&tpl=${encodeURIComponent(MINI_KINDS.find(([l]) => l === dKind)?.[1] ?? '')}&n=${dN}&mini=${dIsMini ? 1 : 0}`} onClick={() => saveDay()} className="mt-3 block w-full rounded-full border border-twilight px-5 py-3 text-center text-sm font-medium text-ink hover:bg-blush-wash">Create my special</Link>
                {marks.includes(dlg) && <div className="mt-3 text-center"><button type="button" onClick={() => { toggleDay(dlg); setDlg(null) }} className="text-sm text-ink-soft underline">Remove</button></div>}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  )
}
