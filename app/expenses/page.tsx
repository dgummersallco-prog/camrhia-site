'use client'

import { useCallback, useEffect, useState } from 'react'
import { supabase } from '@/lib/supabase'
import { DashboardHeader } from '@/app/components/DashboardHeader'
import { MoneyTabs } from '@/app/components/MoneyTabs'
import { HoldButton } from '@/app/components/fx/HoldButton'
import { FxButton } from '@/app/components/fx/FxButton'
import { Switch } from '@/app/components/fx/Switch'

type Sess = { id: string; names: string; wedding_date: string | null }
type ExpRow = {
  id: string
  wedding_id: string | null
  expense_date: string
  category: string
  description: string
  vendor: string | null
  amount: number
  tax_deductible: boolean
  note: string | null
}
type MileRow = {
  id: string
  wedding_id: string | null
  trip_date: string
  purpose: string
  origin: string | null
  destination: string | null
  miles: number
  round_trip: boolean
  rate_per_mile: number
  deduction: number
  note: string | null
}

const CATEGORIES = [
  'Gear & lenses',
  'Software & subscriptions',
  'Travel & lodging',
  'Props & wardrobe',
  'Marketing & ads',
  'Education',
  'Insurance',
  'Studio & office',
  'Second shooter / contractor',
  'Other',
]
const IRS_RATE = '0.70'

const money = (n: number) => '$' + Number(n || 0).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })
const milesFmt = (n: number) => Number(n || 0).toLocaleString(undefined, { maximumFractionDigits: 2 })
const num = (s: string) => { const n = parseFloat(String(s).replace(/[^0-9.]/g, '')); return Number.isFinite(n) ? n : 0 }
const r2 = (n: number) => Math.round(n * 100) / 100
const localToday = () => { const d = new Date(); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0') }
const fmtDate = (d: string) => { const [y, m, day] = d.split('-').map(Number); return new Date(y, (m || 1) - 1, day || 1).toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' }) }
const csvCell = (v: string | number | null | undefined) => { const s = v == null ? '' : String(v); return /[",\n\r]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s }

const card = 'rounded-2xl border border-line bg-card p-5'
const field = 'w-full rounded-xl border border-line bg-white px-3 py-2 text-sm text-ink outline-none focus:border-twilight'
const label = 'mb-1 block text-xs font-medium text-ink-soft'
const btn = 'rounded-full border border-line bg-white px-3.5 py-1.5 text-xs font-medium text-ink transition hover:bg-black/5'

export default function ExpensesPage() {
  const thisYear = new Date().getFullYear()
  const [sessions, setSessions] = useState<Sess[]>([])
  const [expenses, setExpenses] = useState<ExpRow[]>([])
  const [trips, setTrips] = useState<MileRow[]>([])
  const [ready, setReady] = useState(false)
  const [loadError, setLoadError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const [msg, setMsg] = useState<string | null>(null)

  const [year, setYear] = useState<string>(String(thisYear))
  const [tab, setTab] = useState<'expenses' | 'mileage'>('expenses')
  const [catFilter, setCatFilter] = useState('')

  // Expense form
  const [eDate, setEDate] = useState(localToday())
  const [eCat, setECat] = useState(CATEGORIES[0])
  const [eDesc, setEDesc] = useState('')
  const [eVendor, setEVendor] = useState('')
  const [eAmount, setEAmount] = useState('')
  const [eSess, setESess] = useState('')
  const [eDeduct, setEDeduct] = useState(true)
  const [eNote, setENote] = useState('')

  // Mileage form
  const [mDate, setMDate] = useState(localToday())
  const [mPurpose, setMPurpose] = useState('')
  const [mFrom, setMFrom] = useState('')
  const [mTo, setMTo] = useState('')
  const [mMiles, setMMiles] = useState('')
  const [mRound, setMRound] = useState(false)
  const [mRate, setMRate] = useState(IRS_RATE)
  const [mSess, setMSess] = useState('')

  const load = useCallback(async () => {
    const sb = supabase
    if (!sb) return
    const { data: s } = await sb.auth.getSession()
    const uid = s.session?.user.id
    if (!uid) { setReady(true); return }
    const [wR, eR, mR] = await Promise.all([
      sb.from('weddings').select('id, names, wedding_date').eq('owner_id', uid).is('canceled_at', null).order('wedding_date', { ascending: false }),
      sb.from('expenses').select('id, wedding_id, expense_date, category, description, vendor, amount, tax_deductible, note').eq('owner_id', uid).order('expense_date', { ascending: false }),
      sb.from('mileage_logs').select('id, wedding_id, trip_date, purpose, origin, destination, miles, round_trip, rate_per_mile, deduction, note').eq('owner_id', uid).order('trip_date', { ascending: false }),
    ])
    setSessions((wR.data ?? []) as Sess[])
    setExpenses((eR.data ?? []) as ExpRow[])
    setTrips((mR.data ?? []) as MileRow[])
    setLoadError(eR.error || mR.error ? (eR.error?.message || mR.error?.message || 'Could not load expenses.') : null)
    setReady(true)
  }, [])

  useEffect(() => { load().catch(() => setReady(true)) }, [load])

  const sessName = (id: string | null) => (id ? sessions.find((s) => s.id === id)?.names || '' : '')
  // Stored miles are the miles driven: a round trip is saved already doubled.
  const tripDeduction = (t: MileRow) => Number(t.deduction || 0)

  const years = Array.from(new Set([
    String(thisYear),
    String(thisYear - 1),
    ...expenses.map((e) => e.expense_date.slice(0, 4)),
    ...trips.map((t) => t.trip_date.slice(0, 4)),
  ])).sort((a, b) => Number(b) - Number(a))

  const inYear = (d: string) => year === 'all' || d.slice(0, 4) === year
  const yearExpenses = expenses.filter((e) => inYear(e.expense_date))
  const yearTrips = trips.filter((t) => inYear(t.trip_date))
  const shownExpenses = yearExpenses.filter((e) => !catFilter || e.category === catFilter)

  const totalExpenses = r2(yearExpenses.reduce((s, e) => s + Number(e.amount || 0), 0))
  const deductibleExpenses = r2(yearExpenses.filter((e) => e.tax_deductible).reduce((s, e) => s + Number(e.amount || 0), 0))
  const totalMiles = r2(yearTrips.reduce((s, t) => s + Number(t.miles || 0), 0))
  const mileageDeduction = r2(yearTrips.reduce((s, t) => s + tripDeduction(t), 0))
  const combinedDeductible = r2(deductibleExpenses + mileageDeduction)

  const previewMiles = r2(num(mMiles) * (mRound ? 2 : 1))
  const previewDeduction = r2(previewMiles * num(mRate))

  async function addExpense() {
    const sb = supabase
    if (!sb) return
    if (!eDate) { setMsg('Pick a date.'); return }
    if (!eDesc.trim()) { setMsg('Add a description.'); return }
    const amt = r2(num(eAmount))
    if (amt <= 0) { setMsg('Enter an amount.'); return }
    setBusy(true); setMsg(null)
    const { data: s } = await sb.auth.getSession()
    const uid = s.session?.user.id
    if (!uid) { setBusy(false); setMsg('Sign in to save expenses.'); return }
    const { error } = await sb.from('expenses').insert({
      owner_id: uid,
      wedding_id: eSess || null,
      expense_date: eDate,
      category: eCat,
      description: eDesc.trim(),
      vendor: eVendor.trim() || null,
      amount: amt,
      tax_deductible: eDeduct,
      note: eNote.trim() || null,
    })
    setBusy(false)
    if (error) { setMsg(error.message); return }
    setEDesc(''); setEVendor(''); setEAmount(''); setENote('')
    setMsg('Expense saved.')
    await load()
  }

  async function removeExpense(id: string) {
    if (!supabase) return
    const { error } = await supabase.from('expenses').delete().eq('id', id)
    if (error) setMsg(error.message)
    await load()
  }

  async function addTrip() {
    const sb = supabase
    if (!sb) return
    if (!mDate) { setMsg('Pick a date.'); return }
    if (!mPurpose.trim()) { setMsg('Add a purpose for the trip.'); return }
    const driven = previewMiles
    if (driven <= 0) { setMsg('Enter the miles.'); return }
    const rate = Math.round(num(mRate) * 1000) / 1000
    if (rate <= 0) { setMsg('Enter a rate per mile.'); return }
    setBusy(true); setMsg(null)
    const { data: s } = await sb.auth.getSession()
    const uid = s.session?.user.id
    if (!uid) { setBusy(false); setMsg('Sign in to save mileage.'); return }
    const { error } = await sb.from('mileage_logs').insert({
      owner_id: uid,
      wedding_id: mSess || null,
      trip_date: mDate,
      purpose: mPurpose.trim(),
      origin: mFrom.trim() || null,
      destination: mTo.trim() || null,
      miles: driven,
      round_trip: mRound,
      rate_per_mile: rate,
      deduction: r2(driven * rate),
    })
    setBusy(false)
    if (error) { setMsg(error.message); return }
    setMPurpose(''); setMFrom(''); setMTo(''); setMMiles(''); setMRound(false)
    setMsg('Trip saved.')
    await load()
  }

  async function removeTrip(id: string) {
    if (!supabase) return
    const { error } = await supabase.from('mileage_logs').delete().eq('id', id)
    if (error) setMsg(error.message)
    await load()
  }

  function exportCsv() {
    const rows: (string | number | null)[][] = []
    const label_ = year === 'all' ? 'All years' : year
    rows.push(['Camrhia expenses & mileage', label_])
    rows.push([])
    rows.push(['Summary'])
    rows.push(['Total expenses', totalExpenses.toFixed(2)])
    rows.push(['Tax-deductible expenses', deductibleExpenses.toFixed(2)])
    rows.push(['Total miles', totalMiles.toFixed(2)])
    rows.push(['Mileage deduction', mileageDeduction.toFixed(2)])
    rows.push(['Combined tax-deductible total', combinedDeductible.toFixed(2)])
    rows.push([])
    rows.push(['Expenses'])
    rows.push(['Date', 'Category', 'Description', 'Vendor', 'Amount', 'Tax deductible', 'Linked session', 'Note'])
    for (const e of yearExpenses) {
      rows.push([e.expense_date, e.category, e.description, e.vendor, Number(e.amount || 0).toFixed(2), e.tax_deductible ? 'Yes' : 'No', sessName(e.wedding_id), e.note])
    }
    rows.push([])
    rows.push(['Mileage'])
    rows.push(['Date', 'Purpose', 'From', 'To', 'Miles driven', 'Round trip', 'Rate per mile', 'Deduction', 'Linked session', 'Note'])
    for (const t of yearTrips) {
      rows.push([t.trip_date, t.purpose, t.origin, t.destination, Number(t.miles || 0).toFixed(2), t.round_trip ? 'Yes' : 'No', Number(t.rate_per_mile || 0).toFixed(3), tripDeduction(t).toFixed(2), sessName(t.wedding_id), t.note])
    }
    const csv = '\uFEFF' + rows.map((r) => r.map(csvCell).join(',')).join('\r\n')
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = 'camrhia-expenses-mileage-' + (year === 'all' ? 'all-years' : year) + '.csv'
    document.body.appendChild(a)
    a.click()
    a.remove()
    setTimeout(() => URL.revokeObjectURL(url), 1000)
  }

  const yearLabel = year === 'all' ? 'all years' : year

  return (
    <div className="min-h-screen bg-paper text-ink">
      <DashboardHeader active="payments" />
      <main className="mx-auto w-full max-w-6xl px-6 py-8">
        <div className="mb-6 min-w-0"><MoneyTabs active="expenses" /></div>
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="font-fraunces text-3xl font-semibold">Expenses &amp; mileage</h1>
            <p className="mt-1 text-sm text-ink-soft">Track what you spend and the miles you drive, then export it all for taxes.</p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <label htmlFor="exp-year" className="text-sm font-medium text-ink-soft">Year</label>
            <select id="exp-year" className={field + ' w-auto'} value={year} onChange={(e) => setYear(e.target.value)}>
              {years.map((y) => <option key={y} value={y}>{y}</option>)}
              <option value="all">All</option>
            </select>
            <button type="button" onClick={exportCsv} disabled={!ready} className={btn + ' py-2 text-sm'}>Export CSV for taxes</button>
          </div>
        </div>

        {msg && <p role="status" className="mt-4 rounded-xl border border-line bg-card px-4 py-2.5 text-sm text-ink">{msg}</p>}
        {loadError && <p className="mt-4 rounded-xl border border-red-200 bg-red-50 px-4 py-2.5 text-sm text-red-700">{loadError}</p>}

        <section aria-label={'Summary for ' + yearLabel} className="mt-6 grid gap-3 sm:grid-cols-3">
          <div className={card}>
            <p className="text-xs font-medium text-ink-soft">Total expenses</p>
            <p className="mt-1 font-fraunces text-2xl font-semibold tabular-nums">{money(totalExpenses)}</p>
          </div>
          <div className={card}>
            <p className="text-xs font-medium text-ink-soft">Mileage</p>
            <p className="mt-1 font-fraunces text-2xl font-semibold tabular-nums">{milesFmt(totalMiles)} mi</p>
            <p className="text-sm text-ink-soft">{money(mileageDeduction)} deduction</p>
          </div>
          <div className={card}>
            <p className="text-xs font-medium text-ink-soft">Combined tax-deductible total</p>
            <p className="mt-1 font-fraunces text-2xl font-semibold tabular-nums">{money(combinedDeductible)}</p>
          </div>
        </section>

        <div role="tablist" aria-label="Expenses or mileage" className="mt-8 inline-flex rounded-full border border-line bg-card p-1">
          {(['expenses', 'mileage'] as const).map((t) => (
            <button
              key={t}
              type="button"
              role="tab"
              aria-selected={tab === t}
              onClick={() => { setTab(t); setMsg(null) }}
              className={'rounded-full px-5 py-1.5 text-sm font-medium transition ' + (tab === t ? 'bg-twilight text-white' : 'text-ink-soft hover:bg-black/5 hover:text-ink')}
            >
              {t === 'expenses' ? 'Expenses' : 'Mileage'}
            </button>
          ))}
        </div>

        {tab === 'expenses' && (
          <>
            <section className={card + ' mt-4 space-y-4'}>
              <h2 className="font-fraunces text-lg font-semibold">Add expense</h2>
              <div className="grid gap-4 sm:grid-cols-3">
                <div>
                  <label htmlFor="e-date" className={label}>Date</label>
                  <input id="e-date" type="date" className={field} value={eDate} onChange={(e) => setEDate(e.target.value)} />
                </div>
                <div>
                  <label htmlFor="e-cat" className={label}>Category</label>
                  <select id="e-cat" className={field} value={eCat} onChange={(e) => setECat(e.target.value)}>
                    {CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}
                  </select>
                </div>
                <div>
                  <label htmlFor="e-amount" className={label}>Amount</label>
                  <input id="e-amount" className={field} inputMode="decimal" placeholder="0.00" value={eAmount} onChange={(e) => setEAmount(e.target.value)} />
                </div>
              </div>
              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label htmlFor="e-desc" className={label}>Description</label>
                  <input id="e-desc" className={field} placeholder="e.g. 85mm lens" value={eDesc} onChange={(e) => setEDesc(e.target.value)} />
                </div>
                <div>
                  <label htmlFor="e-vendor" className={label}>Vendor (optional)</label>
                  <input id="e-vendor" className={field} placeholder="e.g. B&H" value={eVendor} onChange={(e) => setEVendor(e.target.value)} />
                </div>
              </div>
              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label htmlFor="e-sess" className={label}>Linked session (optional)</label>
                  <select id="e-sess" className={field} value={eSess} onChange={(e) => setESess(e.target.value)}>
                    <option value="">None</option>
                    {sessions.map((s) => <option key={s.id} value={s.id}>{s.names}{s.wedding_date ? ' — ' + s.wedding_date : ''}</option>)}
                  </select>
                </div>
                <div>
                  <label htmlFor="e-note" className={label}>Note (optional)</label>
                  <input id="e-note" className={field} value={eNote} onChange={(e) => setENote(e.target.value)} />
                </div>
              </div>
              <div className="flex flex-wrap items-center justify-between gap-3 border-t border-line pt-4">
                <div className="flex items-center gap-3">
                  <Switch checked={eDeduct} onChange={setEDeduct} label="Tax deductible" />
                  <span className="text-sm font-medium text-ink">Tax deductible</span>
                </div>
                <FxButton type="button" busy={busy} onClick={addExpense} className="rounded-full bg-twilight px-5 py-2 text-sm font-medium text-white">Add expense</FxButton>
              </div>
            </section>

            <section className="mt-8">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <h2 className="font-fraunces text-lg font-semibold">Expenses{year !== 'all' ? ' in ' + year : ''}</h2>
                <div className="flex items-center gap-2">
                  <label htmlFor="e-filter" className="text-sm font-medium text-ink-soft">Category</label>
                  <select id="e-filter" className={field + ' w-auto'} value={catFilter} onChange={(e) => setCatFilter(e.target.value)}>
                    <option value="">All categories</option>
                    {CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}
                  </select>
                </div>
              </div>
              <div className="mt-3 space-y-3">
                {!ready && <p className="text-sm text-ink-soft">Loading...</p>}
                {ready && shownExpenses.length === 0 && (
                  <div className={card + ' text-center text-sm text-ink-soft'}>{catFilter ? 'No ' + catFilter.toLowerCase() + ' expenses for ' + yearLabel + '.' : 'No expenses for ' + yearLabel + ' yet. Add your first one above.'}</div>
                )}
                {shownExpenses.map((e) => (
                  <div key={e.id} className={card + ' flex flex-wrap items-center justify-between gap-4'}>
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2.5">
                        <p className="font-fraunces text-lg font-semibold">{e.description}</p>
                        <span className="rounded-full bg-black/5 px-2.5 py-0.5 text-xs font-medium text-ink-soft">{e.category}</span>
                        {!e.tax_deductible && <span className="rounded-full bg-brass/20 px-2.5 py-0.5 text-xs font-medium text-ink">Not deductible</span>}
                      </div>
                      <p className="mt-0.5 text-sm text-ink-soft">
                        {fmtDate(e.expense_date)}
                        {e.vendor ? ' · ' + e.vendor : ''}
                        {e.wedding_id && sessName(e.wedding_id) ? ' · ' + sessName(e.wedding_id) : ''}
                        {e.note ? ' · ' + e.note : ''}
                      </p>
                    </div>
                    <div className="flex flex-wrap items-center gap-3">
                      <p className="font-fraunces text-lg font-semibold tabular-nums">{money(e.amount)}</p>
                      <HoldButton onConfirm={() => removeExpense(e.id)} className={btn + ' text-red-700'}>Hold to delete</HoldButton>
                    </div>
                  </div>
                ))}
              </div>
            </section>
          </>
        )}

        {tab === 'mileage' && (
          <>
            <section className={card + ' mt-4 space-y-4'}>
              <h2 className="font-fraunces text-lg font-semibold">Add trip</h2>
              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label htmlFor="m-date" className={label}>Date</label>
                  <input id="m-date" type="date" className={field} value={mDate} onChange={(e) => setMDate(e.target.value)} />
                </div>
                <div>
                  <label htmlFor="m-purpose" className={label}>Purpose</label>
                  <input id="m-purpose" className={field} placeholder="e.g. Engagement shoot at the park" value={mPurpose} onChange={(e) => setMPurpose(e.target.value)} />
                </div>
              </div>
              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label htmlFor="m-from" className={label}>From (optional)</label>
                  <input id="m-from" className={field} placeholder="Studio" value={mFrom} onChange={(e) => setMFrom(e.target.value)} />
                </div>
                <div>
                  <label htmlFor="m-to" className={label}>To (optional)</label>
                  <input id="m-to" className={field} placeholder="Venue" value={mTo} onChange={(e) => setMTo(e.target.value)} />
                </div>
              </div>
              <div className="grid gap-4 sm:grid-cols-3">
                <div>
                  <label htmlFor="m-miles" className={label}>{mRound ? 'Miles (one way)' : 'Miles'}</label>
                  <input id="m-miles" className={field} inputMode="decimal" placeholder="0" value={mMiles} onChange={(e) => setMMiles(e.target.value)} />
                </div>
                <div>
                  <label htmlFor="m-rate" className={label}>Rate per mile ($)</label>
                  <input id="m-rate" className={field} inputMode="decimal" value={mRate} onChange={(e) => setMRate(e.target.value)} />
                </div>
                <div>
                  <label htmlFor="m-sess" className={label}>Linked session (optional)</label>
                  <select id="m-sess" className={field} value={mSess} onChange={(e) => setMSess(e.target.value)}>
                    <option value="">None</option>
                    {sessions.map((s) => <option key={s.id} value={s.id}>{s.names}{s.wedding_date ? ' — ' + s.wedding_date : ''}</option>)}
                  </select>
                </div>
              </div>
              <div className="flex flex-wrap items-center justify-between gap-3 border-t border-line pt-4">
                <div className="flex flex-wrap items-center gap-3">
                  <Switch checked={mRound} onChange={setMRound} label="Round trip" />
                  <span className="text-sm font-medium text-ink">Round trip</span>
                  <span className="text-sm text-ink-soft">
                    {previewMiles > 0 ? milesFmt(previewMiles) + ' mi × $' + num(mRate).toFixed(2) + ' = ' : 'Deduction: '}
                    <span className="font-semibold text-ink">{money(previewDeduction)}</span>
                  </span>
                </div>
                <FxButton type="button" busy={busy} onClick={addTrip} className="rounded-full bg-twilight px-5 py-2 text-sm font-medium text-white">Add trip</FxButton>
              </div>
            </section>

            <section className="mt-8">
              <h2 className="font-fraunces text-lg font-semibold">Mileage{year !== 'all' ? ' in ' + year : ''}</h2>
              <div className="mt-3 space-y-3">
                {!ready && <p className="text-sm text-ink-soft">Loading...</p>}
                {ready && yearTrips.length === 0 && (
                  <div className={card + ' text-center text-sm text-ink-soft'}>No trips for {yearLabel} yet. Add your first one above.</div>
                )}
                {yearTrips.map((t) => (
                  <div key={t.id} className={card + ' flex flex-wrap items-center justify-between gap-4'}>
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2.5">
                        <p className="font-fraunces text-lg font-semibold">{t.purpose}</p>
                        {t.round_trip && <span className="rounded-full bg-black/5 px-2.5 py-0.5 text-xs font-medium text-ink-soft">Round trip</span>}
                      </div>
                      <p className="mt-0.5 text-sm text-ink-soft">
                        {fmtDate(t.trip_date)}
                        {t.origin || t.destination ? ' · ' + (t.origin || '?') + ' → ' + (t.destination || '?') : ''}
                        {' · ' + milesFmt(t.miles) + ' mi @ $' + Number(t.rate_per_mile || 0).toFixed(2)}
                        {t.wedding_id && sessName(t.wedding_id) ? ' · ' + sessName(t.wedding_id) : ''}
                        {t.note ? ' · ' + t.note : ''}
                      </p>
                    </div>
                    <div className="flex flex-wrap items-center gap-3">
                      <p className="font-fraunces text-lg font-semibold tabular-nums">{money(tripDeduction(t))}</p>
                      <HoldButton onConfirm={() => removeTrip(t.id)} className={btn + ' text-red-700'}>Hold to delete</HoldButton>
                    </div>
                  </div>
                ))}
              </div>
            </section>
          </>
        )}
      </main>
    </div>
  )
}
