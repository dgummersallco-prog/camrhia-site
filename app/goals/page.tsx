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
type Cell = { st?: St; label?: string; mini?: boolean; v?: number }

const pad = (n: number) => String(n).padStart(2, '0')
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
      const g = data as { target: number | null; edit_days: number | null; max_per_week: number | null; mini_price: number | null; mini_minutes: number | null; mini_start: string | null; mini_end: string | null; plan: { picks?: Record<string, string>; marks?: string[]; how?: Record<string, string>; cpb?: string; after?: boolean } | null } | null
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
  function savePlan(nextPicks: Record<string, string>, nextMarks: string[], extra?: { how?: Record<string, string>; cpb?: string; after?: boolean }) {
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
      const { error: e } = await sb.from('goal_plans').upsert({ owner_id: uid, month: ym, plan: { picks: nextPicks, marks: nextMarks, how: h, cpb: c, after: af }, updated_at: new Date().toISOString() }, { onConflict: 'owner_id,month' })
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

    const options: { name: string; v: number; mini?: boolean }[] = pkgs.filter((p) => !p.is_mini).map((p) => ({ name: p.name, v: priceOf(p.price) })).filter((p) => p.v >= 50)
    if (miniSlotsN > 0 && miniExpected > 0) options.push({ name: `Mini day (${miniSlotsN} sessions)`, v: miniExpected, mini: true })
    options.sort((a, b) => b.v - a.v)
    const valOf = (name: string | undefined) => options.find((o) => o.name === name)?.v ?? 0
    const out = cells.map((c) => ({ ...c }))
    const shootDays: string[] = []
    for (const k of marks.filter((k) => k.startsWith(ym)).sort()) {
      const d = parseInt(k.slice(8, 10), 10)
      if (out[d - 1].st) continue
      out[d - 1] = { st: 'plan', label: picks[k] || 'Shoot day' }
      shootDays.push(k)
    }
    for (const k of shootDays) markEdit(out, parseInt(k.slice(8, 10), 10) - 1)
    const picked = shootDays.reduce((sum, k) => sum + valOf(picks[k]), 0)
    const unassigned = shootDays.filter((k) => !valOf(picks[k]))
    const cpbN = Math.max(0, Number(cpb.replace(/[^0-9.]/g, '')) || 0)
    const adDays: { k: string; bookings: number; cost: number }[] = []
    for (const k of shootDays) {
      if (how[k] !== 'ads') continue
      const isM = !!options.find((o) => o.name === picks[k])?.mini
      const bookings = isM ? Math.max(1, Math.round(miniSlotsN * 0.75)) : 1
      adDays.push({ k, bookings, cost: Math.round(bookings * cpbN) })
    }
    const adSpend = adDays.reduce((sum, d) => sum + d.cost, 0)
    const remaining = Math.max(0, goal + (afterAds ? adSpend : 0) - bookedValue)
    const wk2: Record<string, number> = { ...weekCount }
    for (const k of shootDays) { const wkk = weekKey(y, m, parseInt(k.slice(8, 10), 10)); wk2[wkk] = (wk2[wkk] ?? 0) + 1 }
    const crowded = Object.values(wk2).some((n) => n > maxWeek)
    return { goal, dim, out, bookedValue, bookedCount, bookedList, remaining, adSpend, adDays, options, picked, unassigned, shootDays, crowded, pricedCount: options.length, miniSlotsN, miniPriceN, miniFull, miniExpected, todayKey }
  }, [target, editDays, maxWeek, pkgs, weds, pays, blocks, recurring, y, m, ym, miniPrice, miniMins, miniStart, miniEnd, miniDays, picks, marks, how, cpb, afterAds])

  async function buildMini(dateKey: string) {
    const sb = supabase
    if (!sb || !uid) return
    setMiniMsg('')
    const mins = parseInt(miniMins, 10)
    if (!(plan.miniPriceN >= 0.5)) { setMiniMsg('Enter a price of at least $0.50 for your minis.'); return }
    const t0 = new Date(`${dateKey}T${miniStart}`).getTime()
    const t1 = new Date(`${dateKey}T${miniEnd}`).getTime()
    const times: Date[] = []
    for (let t = t0; t + mins * 60000 <= t1 && times.length < 40; t += mins * 60000) times.push(new Date(t))
    if (times.length === 0) { setMiniMsg('Make the end time later than the start time.'); return }
    setBuilding(dateKey)
    try {
      const tz = Intl.DateTimeFormat().resolvedOptions().timeZone || 'America/Denver'
      const { data: mini, error: me } = await sb.from('mini_sessions').insert({ owner_id: uid, title: 'Mini session', location: null, price: plan.miniPriceN, duration_min: mins, tz, photos_included: null }).select('id').single()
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
                        <div key={i} onClick={tappable ? () => toggleDay(dk) : undefined} className={'min-h-[56px] rounded-lg p-1.5 text-left' + (tappable ? ' cursor-pointer hover:opacity-80' : '')} style={{ background: col ? col.bg : '#fff', color: col ? col.fg : '#2A1F24', border: '1px solid ' + (col ? col.border : '#EADFD6'), borderStyle: c.st === 'edit' ? 'dashed' : 'solid' }}>
                          <p className="text-[11px] font-medium">{i + 1}</p>
                          {c.label && <p className="mt-0.5 truncate text-[10px] leading-tight">{c.label}</p>}
                          {c.st === 'edit' && <p className="mt-0.5 text-[10px] leading-tight text-ink-soft">Edit</p>}
                        </div>
                      )
                    })}
                  </div>
                  <p className="mt-3 text-xs text-ink-soft">Tap an open day to mark a shoot day. Tap it again to remove it.</p>
                  <p className="mt-2 text-xs text-ink-soft">This is a plan, not a promise. It shows what it would take to reach your number. It cannot guarantee what will book.</p>
                </section>
                <section className="mt-6 rounded-2xl border border-line bg-card p-6">
                  {plan.remaining === 0 ? (
                    <p className="font-fraunces text-lg font-semibold text-ink">You are already at your goal for this month.</p>
                  ) : (
                    <>
                      <p className={label}>Fill the gaps</p>
                      <h2 className="mt-1 font-fraunces text-lg font-semibold text-ink">To reach {money(plan.goal)}, you need {money(plan.remaining)} more</h2>
                      {plan.adSpend > 0 && afterAds && <p className="mt-1 text-sm text-ink-soft">That includes about {money(plan.adSpend)} for ads.</p>}
                      <p className="mt-1 text-sm text-ink-soft">Pick what goes on each day you chose above. Not sure? Tap Help me fill these days.</p>
                      {plan.shootDays.length > 0 && (
                        <div className="mt-4 space-y-2">
                          {plan.shootDays.map((k) => {
                            const isMini = !!plan.options.find((o) => o.name === picks[k])?.mini
                            return (
                              <div key={k} className="rounded-xl border border-line bg-white px-4 py-3 text-sm">
                                <div className="flex flex-wrap items-center justify-between gap-2">
                                  <span className="text-ink">{new Date(k + 'T12:00:00').toLocaleDateString(undefined, { weekday: 'long', month: 'short', day: 'numeric' })}</span>
                                  <select className="rounded-lg border border-line bg-white px-3 py-1.5 text-sm text-ink" value={picks[k] ?? ''} onChange={(e) => pickFor(k, e.target.value)}>
                                    <option value="">Choose a session…</option>
                                    {plan.options.map((o) => <option key={o.name} value={o.name}>{o.name} · {money(o.v)}</option>)}
                                  </select>
                                </div>
                                <div className="mt-2 flex flex-wrap items-center gap-3">
                                  <select className="rounded-lg border border-line bg-white px-3 py-1.5 text-xs text-ink" value={how[k] ?? 'organic'} onChange={(e) => savePlan(picks, marks, { how: { ...how, [k]: e.target.value } })}>
                                    <option value="organic">Followers only ($0)</option>
                                    <option value="ads">Run ads</option>
                                  </select>
                                  {(() => {
                                    const ad = plan.adDays.find((d) => d.k === k)
                                    const opt = plan.options.find((o) => o.name === picks[k])
                                    if (!ad) return null
                                    return <span className="text-xs text-ink-soft">Ads about {money(ad.cost)}{opt && ad.cost > 0.3 * opt.v ? '. That is a big share of this day.' : ''}</span>
                                  })()}
                                  <Link href={`/specials?date=${k}&price=${Math.round(plan.miniPriceN)}&mins=${miniMins}&start=${miniStart}&end=${miniEnd}`} className="rounded-full bg-twilight px-4 py-1.5 text-xs font-medium text-white">Build a special</Link>
                                  {isMini && <button type="button" disabled={building === k} onClick={() => buildMini(k)} className="text-xs underline disabled:opacity-50">{building === k ? 'Building…' : 'Set up mini time slots'}</button>}
                                  <button type="button" onClick={() => toggleDay(k)} className="text-xs text-ink-soft underline">Remove</button>
                                </div>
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
                          <label className="mt-2 flex items-center gap-2 text-ink"><input type="checkbox" checked={afterAds} onChange={(e) => savePlan(picks, marks, { after: e.target.checked })} />My goal is take-home after ad spend</label>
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
    </div>
  )
}
