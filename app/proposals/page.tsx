'use client'

import { useCallback, useEffect, useRef, useState } from 'react'
import Link from 'next/link'
import { supabase } from '@/lib/supabase'
import { DashboardHeader } from '@/app/components/DashboardHeader'
import { MoneyTabs } from '@/app/components/MoneyTabs'
import { HoldButton } from '@/app/components/fx/HoldButton'
import { FxButton } from '@/app/components/fx/FxButton'

type Sess = { id: string; names: string; client_email: string | null; wedding_date: string | null; session_type: string | null }
type SavedPkg = { id: string; name: string; price: string | number | null; covers: string | null; detail: string | null; session_type: string | null }
type PropPkg = { name: string; price: string; covers: string; detail: string }
type PropRow = {
  id: string
  wedding_id: string
  number: number
  title: string | null
  status: string
  token: string
  expires_at: string | null
  accepted_at: string | null
  selected_package: { name?: string; price?: number } | null
}

const parsePrice = (v: string | number | null | undefined): number => {
  if (typeof v === 'number') return Number.isFinite(v) ? v : 0
  const m = String(v ?? '').replace(/,/g, '').match(/\d+(\.\d+)?/)
  return m ? parseFloat(m[0]) : 0
}
const money = (n: number) => '$' + Number(n || 0).toLocaleString(undefined, { minimumFractionDigits: 0, maximumFractionDigits: 2 })
const card = 'rounded-2xl border border-line bg-card p-6'
const field = 'w-full rounded-xl border border-line bg-white px-3.5 py-2.5 text-sm text-ink outline-none focus:border-twilight'
const label = 'mb-1.5 block text-xs font-medium text-ink-soft'
const btn = 'whitespace-nowrap rounded-full border border-line bg-white px-3.5 py-1.5 text-xs font-medium text-ink transition hover:bg-black/5'
const BADGE: Record<string, string> = {
  draft: 'bg-black/5 text-ink-soft',
  sent: 'bg-brass/20 text-ink',
  viewed: 'bg-[#8C6B3F]/20 text-ink',
  accepted: 'bg-emerald-100 text-emerald-800',
  expired: 'bg-red-100 text-red-700',
  void: 'bg-black/5 text-ink-soft line-through',
}

export default function ProposalsPage() {
  const [sessions, setSessions] = useState<Sess[]>([])
  const [savedPkgs, setSavedPkgs] = useState<SavedPkg[]>([])
  const [defaultContract, setDefaultContract] = useState('')
  const [proposals, setProposals] = useState<PropRow[]>([])
  const [ready, setReady] = useState(false)
  const [show, setShow] = useState(false)
  const [busy, setBusy] = useState(false)
  const [msg, setMsg] = useState<string | null>(null)

  const [weddingId, setWeddingId] = useState('')
  const [title, setTitle] = useState('')
  const [pkgs, setPkgs] = useState<PropPkg[]>([])
  const [includeContract, setIncludeContract] = useState(true)
  const [editContract, setEditContract] = useState(false)
  const [contractBody, setContractBody] = useState('')
  const [plan, setPlan] = useState<'full' | 'deposit' | 'split'>('deposit')
  const [pct, setPct] = useState('30')
  const [parts, setParts] = useState('3')
  const [due, setDue] = useState('')
  const [expires, setExpires] = useState('')
  const [note, setNote] = useState('')

  const load = useCallback(async () => {
    const sb = supabase
    if (!sb) return
    const { data: s } = await sb.auth.getSession()
    const uid = s.session?.user.id
    if (!uid) return
    const [wR, pkR, prR, profR, tplR] = await Promise.all([
      sb.from('weddings').select('id, names, client_email, wedding_date, session_type').eq('owner_id', uid).is('canceled_at', null).order('wedding_date', { ascending: false }),
      sb.from('packages').select('id, name, price, covers, detail, session_type').eq('owner_id', uid).order('sort_order', { ascending: true }),
      sb.from('proposals').select('id, wedding_id, number, title, status, token, expires_at, accepted_at, selected_package').eq('owner_id', uid).order('number', { ascending: false }),
      sb.from('profiles').select('contract_template').eq('id', uid).maybeSingle(),
      sb.from('contract_templates').select('template').eq('owner_id', uid).limit(1),
    ])
    setSessions((wR.data ?? []) as Sess[])
    setSavedPkgs((pkR.data ?? []) as SavedPkg[])
    setProposals((prR.data ?? []) as PropRow[])
    const tpl = (tplR.data as any)?.[0]?.template || (profR.data as any)?.contract_template || ''
    setDefaultContract(tpl)
    setContractBody((prev) => prev || tpl)
    setReady(true)
  }, [])

  useEffect(() => { load().catch(() => setReady(true)) }, [load])

  // One-click "Send proposal" from a session or booking request: /proposals?session=<id>
  const prefilled = useRef(false)
  useEffect(() => {
    if (!ready || prefilled.current) return
    const id = new URLSearchParams(window.location.search).get('session')
    if (!id) { prefilled.current = true; return }
    const match = sessions.find((x) => x.id === id)
    if (!match) return
    prefilled.current = true
    setShow(true)
    setWeddingId(match.id)
    setTitle((prev) => (prev.trim() ? prev : (match.names || 'Client') + ' Proposal'))
  }, [ready, sessions])

  const sessName = (id: string) => sessions.find((s) => s.id === id)?.names || 'Client'
  const activeSess = sessions.find((s) => s.id === weddingId) || null

  const sortedSavedPkgs = [...savedPkgs].sort((a, b) => {
    if (!activeSess?.session_type) return 0
    const am = a.session_type === activeSess.session_type ? 0 : 1
    const bm = b.session_type === activeSess.session_type ? 0 : 1
    return am - bm
  })

  function onSelectSession(id: string) {
    setWeddingId(id)
    const s = sessions.find((x) => x.id === id)
    if (s && !title.trim()) {
      setTitle(s.names + ' Proposal')
    }
  }

  function addSavedPackageById(id: string) {
    if (!id) return
    const p = savedPkgs.find((x) => x.id === id)
    if (!p) return
    const parsed = parsePrice(p.price)
    const next: PropPkg = {
      name: p.name || '',
      price: parsed > 0 ? String(parsed) : '',
      covers: p.covers || '',
      detail: p.detail || '',
    }
    setPkgs((prev) => [...prev, next])
  }

  async function sendProposal(id: string) {
    const sb = supabase
    if (!sb) return
    const { data: s } = await sb.auth.getSession()
    const tok = s.session?.access_token
    if (!tok) return
    const r = await fetch('/api/proposal/send', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + tok },
      body: JSON.stringify({ proposalId: id }),
    })
    const j = await r.json().catch(() => ({}))
    if (!r.ok) { setMsg(j.error || 'Could not send proposal.'); return }
    setMsg(j.emailed ? 'Proposal sent to client.' : 'Proposal marked sent (no client email on file—copy the link below).')
    await load()
  }

  async function create(andSend: boolean) {
    const sb = supabase
    if (!sb) return
    if (!weddingId) { setMsg('Pick a session first.'); return }
    const cleanPkgs = pkgs
      .filter((x) => x.name.trim())
      .map((x) => ({
        name: x.name.trim(),
        price: Math.round(parsePrice(x.price) * 100) / 100,
        covers: x.covers.trim() || null,
        detail: x.detail.trim() || null,
      }))
    if (!cleanPkgs.length) { setMsg('Add at least one package option.'); return }

    setBusy(true); setMsg(null)
    const { data: s } = await sb.auth.getSession()
    const uid = s.session?.user.id
    if (!uid) { setBusy(false); return }

    const { data: last } = await sb.from('proposals').select('number').eq('owner_id', uid).order('number', { ascending: false }).limit(1)
    const nextNum = ((last as any)?.[0]?.number ?? 0) + 1
    const planObj =
      plan === 'deposit'
        ? { type: 'deposit', pct: Math.min(99, Math.max(1, Math.round(parsePrice(pct) || 30))) }
        : plan === 'split'
          ? { type: 'split', n: Math.min(12, Math.max(2, Math.round(parsePrice(parts) || 3))) }
          : { type: 'full' }

    const { data: ins, error } = await sb
      .from('proposals')
      .insert({
        owner_id: uid,
        wedding_id: weddingId,
        number: nextNum,
        title: title.trim() || null,
        note: note.trim() || null,
        packages: cleanPkgs,
        contract_body: includeContract && contractBody.trim() ? contractBody.trim() : null,
        plan: planObj,
        due_date: due || null,
        expires_at: expires || null,
        status: 'draft',
      })
      .select('id')
      .single()

    if (error || !ins) {
      setMsg(error?.message || 'Could not save proposal.')
      setBusy(false)
      return
    }
    if (andSend) await sendProposal((ins as any).id)
    else setMsg('Proposal saved as draft.')

    setShow(false)
    setWeddingId('')
    setTitle('')
    setNote('')
    setPkgs([])
    setContractBody(defaultContract)
    setEditContract(false)
    setBusy(false)
    await load()
  }

  async function voidProposal(id: string) {
    if (!supabase) return
    await supabase.from('proposals').update({ status: 'void' }).eq('id', id)
    await load()
  }

  async function removeProposal(id: string) {
    if (!supabase) return
    await supabase.from('proposals').delete().eq('id', id)
    await load()
  }

  return (
    <div className="min-h-screen bg-paper text-ink">
      <DashboardHeader active="payments" />
      <main className="mx-auto w-full max-w-6xl px-6 py-8">
        <div className="mb-6 min-w-0"><MoneyTabs active="proposals" /></div>
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="font-fraunces text-3xl font-semibold">Proposals</h1>
            <p className="mt-1 text-sm text-ink-soft">Client picks a package, signs your contract, and pays—all from one link.</p>
          </div>
          <button
            type="button"
            onClick={() => { setShow((x) => !x); setMsg(null) }}
            className="whitespace-nowrap rounded-full bg-twilight px-5 py-2.5 text-sm font-medium text-white transition hover:opacity-90"
          >
            {show ? 'Close' : 'New proposal'}
          </button>
        </div>

        {msg && <p className="mt-4 rounded-xl border border-line bg-card px-4 py-2.5 text-sm text-ink">{msg}</p>}

        {show && (
          <section className={card + ' mt-6 space-y-6'}>
            {/* Step 1: Who */}
            <div className="space-y-3">
              <p className="text-xs font-semibold uppercase tracking-[0.16em] text-ink-soft">1. Who is this for?</p>
              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label className={label}>Session / client</label>
                  <select className={field} value={weddingId} onChange={(e) => onSelectSession(e.target.value)}>
                    <option value="">Pick a session...</option>
                    {sessions.map((s) => (
                      <option key={s.id} value={s.id}>{s.names}{s.wedding_date ? ' — ' + s.wedding_date : ''}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className={label}>Proposal title</label>
                  <input className={field} placeholder="Wedding photography proposal" value={title} onChange={(e) => setTitle(e.target.value)} />
                </div>
              </div>
            </div>

            {/* Step 2: Packages */}
            <div className="space-y-3 border-t border-line pt-5">
              <p className="text-xs font-semibold uppercase tracking-[0.16em] text-ink-soft">2. What are you offering?</p>
              <div className="flex flex-wrap items-center gap-3">
                {sortedSavedPkgs.length > 0 && (
                  <select
                    className={field + ' flex-1 min-w-[220px]'}
                    value=""
                    onChange={(e) => { addSavedPackageById(e.target.value); e.target.value = '' }}
                  >
                    <option value="">Add one of your saved packages...</option>
                    {sortedSavedPkgs.map((sp) => {
                      const pr = parsePrice(sp.price)
                      return (
                        <option key={sp.id} value={sp.id}>
                          {sp.name}{pr > 0 ? ' — ' + money(pr) : ''}
                        </option>
                      )
                    })}
                  </select>
                )}
                <button
                  type="button"
                  onClick={() => setPkgs((p) => [...p, { name: '', price: '', covers: '', detail: '' }])}
                  className={btn + ' py-2.5'}
                >
                  + Custom option
                </button>
              </div>

              {pkgs.length === 0 ? (
                <p className="rounded-xl border border-dashed border-line bg-white/60 px-4 py-4 text-center text-sm text-ink-soft">
                  Pick 1–3 packages above so your client can choose the one that fits best.
                </p>
              ) : (
                <div className="space-y-3">
                  {pkgs.map((pk, idx) => (
                    <div key={idx} className="space-y-2.5 rounded-xl border border-line bg-white/80 p-4">
                      <div className="grid gap-2.5 sm:grid-cols-12">
                        <input
                          className={field + ' sm:col-span-5'}
                          placeholder="Package name"
                          value={pk.name}
                          onChange={(e) => setPkgs((p) => p.map((x, k) => k === idx ? { ...x, name: e.target.value } : x))}
                        />
                        <input
                          className={field + ' sm:col-span-3'}
                          placeholder="Price ($)"
                          inputMode="decimal"
                          value={pk.price}
                          onChange={(e) => setPkgs((p) => p.map((x, k) => k === idx ? { ...x, price: e.target.value } : x))}
                        />
                        <input
                          className={field + ' sm:col-span-4'}
                          placeholder="Includes (e.g. 8 hrs)"
                          value={pk.covers}
                          onChange={(e) => setPkgs((p) => p.map((x, k) => k === idx ? { ...x, covers: e.target.value } : x))}
                        />
                      </div>
                      <div className="flex items-center justify-between gap-3">
                        <input
                          className={field + ' text-xs'}
                          placeholder="Extra details (optional)"
                          value={pk.detail}
                          onChange={(e) => setPkgs((p) => p.map((x, k) => k === idx ? { ...x, detail: e.target.value } : x))}
                        />
                        <button
                          type="button"
                          onClick={() => setPkgs((p) => p.filter((_, k) => k !== idx))}
                          className="whitespace-nowrap text-xs text-ink-soft hover:text-red-700"
                        >
                          Remove
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Step 3: Payment & Contract */}
            <div className="space-y-4 border-t border-line pt-5">
              <p className="text-xs font-semibold uppercase tracking-[0.16em] text-ink-soft">3. Payment & contract</p>

              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label className={label}>Payment plan</label>
                  <select className={field} value={plan} onChange={(e) => setPlan(e.target.value as any)}>
                    <option value="deposit">Deposit now, balance later</option>
                    <option value="full">Pay in full</option>
                    <option value="split">Equal monthly payments</option>
                  </select>
                </div>
                {plan === 'deposit' && (
                  <div>
                    <label className={label}>Deposit (%)</label>
                    <input className={field} inputMode="numeric" value={pct} onChange={(e) => setPct(e.target.value)} />
                  </div>
                )}
                {plan === 'split' && (
                  <div>
                    <label className={label}>Number of payments</label>
                    <input className={field} inputMode="numeric" value={parts} onChange={(e) => setParts(e.target.value)} />
                  </div>
                )}
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label className={label}>Balance due date (optional)</label>
                  <input type="date" className={field} value={due} onChange={(e) => setDue(e.target.value)} />
                </div>
                <div>
                  <label className={label}>Proposal expires (optional)</label>
                  <input type="date" className={field} value={expires} onChange={(e) => setExpires(e.target.value)} />
                </div>
              </div>

              <div className="rounded-xl border border-line bg-white/70 p-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <label className="flex cursor-pointer items-center gap-2.5 text-sm font-medium text-ink">
                    <input
                      type="checkbox"
                      checked={includeContract}
                      onChange={(e) => setIncludeContract(e.target.checked)}
                      className="h-4 w-4 rounded accent-twilight"
                    />
                    Include contract for e-signature
                  </label>
                  {includeContract && (
                    <button type="button" onClick={() => setEditContract((x) => !x)} className="text-xs font-medium text-ink-soft underline hover:text-ink">
                      {editContract ? 'Hide contract' : contractBody ? 'Preview / edit contract' : 'Add contract text'}
                    </button>
                  )}
                </div>
                {includeContract && !editContract && (
                  <p className="mt-1.5 text-xs text-ink-soft">
                    {contractBody ? 'Auto-loaded from your saved contract template.' : 'No saved contract template found—click "Add contract text" to paste one.'}
                  </p>
                )}
                {includeContract && editContract && (
                  <textarea
                    className={field + ' mt-3 text-xs'}
                    rows={5}
                    placeholder="Paste your contract terms here..."
                    value={contractBody}
                    onChange={(e) => setContractBody(e.target.value)}
                  />
                )}
              </div>

              <div>
                <label className={label}>Personal note (optional)</label>
                <textarea className={field} rows={2} placeholder="So excited to capture your day!" value={note} onChange={(e) => setNote(e.target.value)} />
              </div>
            </div>

            <div className="flex flex-wrap justify-end gap-3 border-t border-line pt-4">
              <button type="button" disabled={busy} onClick={() => create(false)} className={btn + ' py-2.5 text-sm'}>Save draft</button>
              <FxButton type="button" busy={busy} onClick={() => create(true)} className="whitespace-nowrap rounded-full bg-twilight px-6 py-2.5 text-sm font-medium text-white">
                Send proposal
              </FxButton>
            </div>
          </section>
        )}

        <section className="mt-8 space-y-3">
          {!ready && <p className="text-sm text-ink-soft">Loading proposals...</p>}
          {ready && proposals.length === 0 && (
            <div className={card + ' text-center text-sm text-ink-soft'}>No proposals yet. Click New proposal to send your first one.</div>
          )}
          {proposals.map((p) => (
            <div key={p.id} className={card + ' flex flex-wrap items-center justify-between gap-4'}>
              <div>
                <div className="flex items-center gap-2.5">
                  <p className="font-fraunces text-lg font-semibold">Proposal #{p.number}{p.title ? ' — ' + p.title : ''}</p>
                  <span className={'rounded-full px-2.5 py-0.5 text-xs font-medium capitalize ' + (BADGE[p.status] || BADGE.draft)}>{p.status}</span>
                </div>
                <p className="mt-0.5 text-sm text-ink-soft">
                  {sessName(p.wedding_id)}
                  {p.selected_package?.name ? ' · Chose ' + p.selected_package.name + (p.selected_package.price != null ? ' (' + money(p.selected_package.price) + ')' : '') : ''}
                  {p.expires_at && p.status === 'sent' ? ' · Expires ' + p.expires_at : ''}
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                {p.status !== 'draft' && (
                  <Link href={'/proposal/' + p.token} target="_blank" className={btn}>Open link</Link>
                )}
                {p.status !== 'draft' && (
                  <button
                    type="button"
                    onClick={() => { navigator.clipboard?.writeText('https://camrhia.com/proposal/' + p.token); setMsg('Proposal link copied.') }}
                    className={btn}
                  >
                    Copy link
                  </button>
                )}
                {(p.status === 'draft' || p.status === 'sent' || p.status === 'viewed') && (
                  <button type="button" onClick={() => sendProposal(p.id)} className={btn}>{p.status === 'draft' ? 'Send' : 'Resend'}</button>
                )}
                {(p.status === 'sent' || p.status === 'viewed') && (
                  <button type="button" onClick={() => voidProposal(p.id)} className={btn}>Void</button>
                )}
                {(p.status === 'draft' || p.status === 'void') && (
                  <HoldButton onConfirm={() => removeProposal(p.id)} className={btn + ' text-red-700'}>Hold to delete</HoldButton>
                )}
              </div>
            </div>
          ))}
        </section>
      </main>
    </div>
  )
}
