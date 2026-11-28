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
type Cell = { st?: St; label?: string }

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
  const [y, setY] = useState(now.getFullYear())
  const [m, setM] = useState(now.getMonth())
  const [pkgs, setPkgs] = useState<Pkg[]>([])
  const [weds, setWeds] = useState<Wed[]>([])
  const [pays, setPays] = useState<Pay[]>([])
  const [blocks, setBlocks] = useState<Blk[]>([])
  const [recurring, setRecurring] = useState<number[]>([])
  const [target, setTarget] = useState('')
  const [editDays, setEditDays] = useState(1)
  const [maxWeek, setMaxWeek] = useState(3)
  const [saved, setSaved] = useState('')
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
      setLoading(false)
    }
    load()
  }, [router])

  useEffect(() => {
    if (!uid || !supabase) return
    ready.current = false
    const sb = supabase
    sb.from('goal_plans').select('target, edit_days, max_per_week').eq('owner_id', uid).eq('month', ym).maybeSingle().then(({ data, error: e }) => {
      if (e) { setError('Goal Setter needs one quick database update before it can save goals.'); ready.current = true; return }
      const g = data as { target: number | null; edit_days: number | null; max_per_week: number | null } | null
      setTarget(g && g.target ? String(Math.round(Number(g.target))) : '')
      setEditDays(g?.edit_days ?? 1)
      setMaxWeek(g?.max_per_week ?? 3)
      ready.current = true
    })
  }, [uid, ym])

  function persist(t: string, ed: number, mw: number) {
    if (!uid || !supabase || !ready.current) return
    if (timer.current) clearTimeout(timer.current)
    const sb = supabase
    timer.current = setTimeout(async () => {
      const { error: e } = await sb.from('goal_plans').upsert({ owner_id: uid, month: ym, target: Number(t.replace(/[^0-9.]/g, '')) || 0, edit_days: ed, max_per_week: mw, updated_at: new Date().toISOString() }, { onConflict: 'owner_id,month' })
      setSaved(e ? '' : 'Saved')
      if (!e) setTimeout(() => setSaved(''), 1500)
    }, 600)
  }

  const plan = useMemo(() => {
    const goal = Number(target.replace(/[^0-9.]/g, '')) || 0
    const dim = new Date(y, m + 1, 0).getDate()
    const today = new Date()
    const todayKey = keyOf(today.getFullYear(), today.getMonth(), today.getDate())
    const cells: Cell[] = Array.from({ length: dim }, () => ({}))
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
    const bookedWeds = weds.filter((w) => w.wedding_date && w.wedding_date.startsWith(ym) && !/cancel/i.test(w.status ?? ''))
    const valueByWed: Record<string, number> = {}
    for (const p of pays) if (!/cancel|void|refund/i.test(p.status ?? '')) valueByWed[p.wedding_id] = (valueByWed[p.wedding_id] ?? 0) + Number(p.amount || 0)
    let bookedValue = 0
    for (const w of bookedWeds) {
      const d = parseInt((w.wedding_date as string).slice(8, 10), 10)
      cells[d - 1].st = 'booked'
      cells[d - 1].label = (w.names ?? '').trim() || 'Booked'
      bookedValue += valueByWed[w.id] ?? 0
    }
    const bookedCount = bookedWeds.length

    const markEdit = (arr: Cell[], from: number) => {
      let left = editDays
      for (let j = from + 1; j < dim && left > 0; j++) {
        if (!arr[j].st) { arr[j].st = 'edit'; left-- }
      }
    }
    for (let d = 1; d <= dim; d++) if (cells[d - 1].st === 'booked') markEdit(cells, d - 1)

    const weekCount: Record<string, number> = {}
    for (let d = 1; d <= dim; d++) if (cells[d - 1].st === 'booked') { const k = weekKey(y, m, d); weekCount[k] = (weekCount[k] ?? 0) + 1 }

    // dense simulation: where could shoots go if every open day were used
    const sim = cells.map((c) => ({ ...c }))
    const wc = { ...weekCount }
    const slots: number[] = []
    for (let d = 1; d <= dim; d++) {
      if (dayKey(d) < todayKey) continue
      if (sim[d - 1].st) continue
      const k = weekKey(y, m, d)
      if ((wc[k] ?? 0) >= maxWeek) continue
      slots.push(d)
      wc[k] = (wc[k] ?? 0) + 1
      sim[d - 1].st = 'plan'
      markEdit(sim, d - 1)
    }
    const capacity = slots.length

    const remaining = Math.max(0, goal - bookedValue)
    const priced = pkgs.map((p) => ({ ...p, v: priceOf(p.price) })).filter((p) => p.v > 0).sort((a, b) => b.v - a.v)
    const mix: { name: string; v: number; n: number }[] = []
    let rem = remaining
    let left = capacity
    if (rem > 0 && priced.length) {
      for (const p of priced) {
        const k = Math.min(Math.floor(rem / p.v), left)
        if (k > 0) { mix.push({ name: p.name, v: p.v, n: k }); rem -= k * p.v; left -= k }
      }
      if (rem > 0 && left > 0) {
        const asc = [...priced].reverse()
        const pick = asc.find((p) => p.v >= rem) ?? asc[asc.length - 1]
        const hit = mix.find((x) => x.name === pick.name)
        if (hit) hit.n += 1
        else mix.push({ name: pick.name, v: pick.v, n: 1 })
        rem -= pick.v
        left -= 1
      }
    }
    const shortfall = Math.max(0, rem)
    const sessions: string[] = []
    for (const x of mix) for (let i = 0; i < x.n; i++) sessions.push(x.name)
    const n = Math.min(sessions.length, capacity)
    const out = cells.map((c) => ({ ...c }))
    for (let i = 0; i < n; i++) {
      const slot = slots[Math.min(capacity - 1, Math.floor(((i + 0.5) * capacity) / n))]
      out[slot - 1] = { st: 'plan', label: sessions[i] }
    }
    for (let i = 0; i < n; i++) {
      const slot = slots[Math.min(capacity - 1, Math.floor(((i + 0.5) * capacity) / n))]
      markEdit(out, slot - 1)
    }
    const singles = priced.map((p) => ({ name: p.name, v: p.v, n: Math.ceil(remaining / p.v), fits: Math.ceil(remaining / p.v) <= capacity }))
    return { goal, dim, out, bookedValue, bookedCount, remaining, mix, shortfall, capacity, singles, pricedCount: priced.length }
  }, [target, editDays, maxWeek, pkgs, weds, pays, blocks, recurring, y, m, ym])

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
                    <input className={input} inputMode="numeric" value={target} placeholder="5000" onChange={(e) => { const v = e.target.value.replace(/[^0-9]/g, ''); setTarget(v); persist(v, editDays, maxWeek) }} />
                  </div>
                </div>
                <div>
                  <p className={label}>Editing days after each shoot</p>
                  <select className={input + ' mt-2'} value={editDays} onChange={(e) => { const v = Number(e.target.value); setEditDays(v); persist(target, v, maxWeek) }}>
                    {[0, 1, 2, 3, 4, 5].map((n) => <option key={n} value={n}>{n === 0 ? 'None' : n + (n === 1 ? ' day' : ' days')}</option>)}
                  </select>
                </div>
                <div>
                  <p className={label}>Most sessions in a week</p>
                  <select className={input + ' mt-2'} value={maxWeek} onChange={(e) => { const v = Number(e.target.value); setMaxWeek(v); persist(target, editDays, v) }}>
                    {[1, 2, 3, 4, 5, 6].map((n) => <option key={n} value={n}>{n}</option>)}
                  </select>
                </div>
              </div>
              <p className="mt-3 h-4 text-xs text-ink-soft">{saved}</p>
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
                  <div className="flex items-end justify-between gap-3">
                    <div>
                      <p className={label}>Booked for {monthLabel}</p>
                      <p className="mt-1 font-fraunces text-2xl font-semibold text-ink">{money(plan.bookedValue)} <span className="text-base font-normal text-ink-soft">of {money(plan.goal)}</span></p>
                    </div>
                    <p className="text-sm text-ink-soft">{plan.bookedCount} {plan.bookedCount === 1 ? 'session' : 'sessions'} on the calendar</p>
                  </div>
                  <div className="mt-3 h-2 rounded-full bg-blush-wash"><div className="h-2 rounded-full bg-twilight" style={{ width: pct + '%' }} /></div>
                </section>

                <section className="mt-6 rounded-2xl border border-line bg-card p-6">
                  {plan.remaining === 0 ? (
                    <p className="font-fraunces text-lg font-semibold text-ink">You are already at your goal for this month.</p>
                  ) : (
                    <>
                      <h2 className="font-fraunces text-lg font-semibold text-ink">To reach {money(plan.goal)}, you need {money(plan.remaining)} more</h2>
                      <p className="mt-1 text-sm text-ink-soft">One way to get there with your own packages:</p>
                      <div className="mt-3 space-y-2">
                        {plan.mix.map((x) => (
                          <div key={x.name} className="flex items-center justify-between gap-3 rounded-xl border border-line bg-white px-4 py-2.5 text-sm">
                            <span className="text-ink">{x.n} × {x.name}</span>
                            <span className="text-ink-soft">{money(x.n * x.v)}</span>
                          </div>
                        ))}
                      </div>
                      {plan.shortfall > 0 && (
                        <p className="mt-4 rounded-xl bg-[#FBF3E0] px-4 py-3 text-sm text-ink">
                          Your open days only fit about {plan.capacity} more {plan.capacity === 1 ? 'session' : 'sessions'} this month, which leaves you about {money(plan.shortfall)} short. To close the gap, your sessions would need to average about {money(plan.remaining / Math.max(1, plan.capacity))} each, or you could open up more days.
                        </p>
                      )}
                      <p className="mt-5 text-xs uppercase tracking-[0.12em] text-ink-soft">Or with one package</p>
                      <div className="mt-2 space-y-2">
                        {plan.singles.map((s) => (
                          <div key={s.name} className="flex items-center justify-between gap-3 text-sm">
                            <span className="text-ink">{s.n} × {s.name} <span className="text-ink-soft">({money(s.v)} each)</span></span>
                            <span className={s.fits ? 'text-ink-soft' : 'text-[#B0746B]'}>{s.fits ? 'Fits your open days' : 'More than your open days'}</span>
                          </div>
                        ))}
                      </div>
                    </>
                  )}
                </section>

                <section className="mt-6 rounded-2xl border border-line bg-card p-6">
                  <h2 className="font-fraunces text-lg font-semibold text-ink">Your month</h2>
                  <div className="mt-3 flex flex-wrap gap-3 text-xs text-ink-soft">
                    {([['booked', 'Booked'], ['plan', 'Plan a shoot'], ['edit', 'Editing day'], ['hold', 'On hold'], ['off', 'Off']] as [St, string][]).map(([k, t]) => (
                      <span key={k} className="inline-flex items-center gap-1.5"><span className="inline-block h-3 w-3 rounded" style={{ background: COLORS[k].bg, border: '1px solid ' + COLORS[k].border }} />{t}</span>
                    ))}
                  </div>
                  <div className="mt-4 grid grid-cols-7 gap-1.5 text-center">
                    {['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map((w) => <span key={w} className="pb-1 text-[11px] uppercase tracking-[0.1em] text-ink-soft">{w}</span>)}
                    {Array.from({ length: lead }).map((_, i) => <span key={'l' + i} />)}
                    {plan.out.map((c, i) => {
                      const col = c.st ? COLORS[c.st] : null
                      return (
                        <div key={i} className="min-h-[56px] rounded-lg p-1.5 text-left" style={{ background: col ? col.bg : '#fff', color: col ? col.fg : '#2A1F24', border: '1px solid ' + (col ? col.border : '#EADFD6'), borderStyle: c.st === 'edit' ? 'dashed' : 'solid' }}>
                          <p className="text-[11px] font-medium">{i + 1}</p>
                          {c.label && <p className="mt-0.5 truncate text-[10px] leading-tight">{c.label}</p>}
                          {c.st === 'edit' && <p className="mt-0.5 text-[10px] leading-tight text-ink-soft">Edit</p>}
                        </div>
                      )
                    })}
                  </div>
                  <p className="mt-4 text-xs text-ink-soft">This is a plan, not a promise. It shows what it would take to reach your number. It cannot guarantee what will book.</p>
                </section>
              </>
            )}
          </>
        )}
      </main>
    </div>
  )
}
