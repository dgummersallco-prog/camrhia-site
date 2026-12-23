'use client'

import { useCallback, useEffect, useState } from 'react'
import Link from 'next/link'
import { supabase } from '@/lib/supabase'
import { DashboardHeader } from '@/app/components/DashboardHeader'
import { HoldButton } from '@/app/components/fx/HoldButton'
import { FxButton } from '@/app/components/fx/FxButton'

type Sess = { id: string; names: string; client_email: string | null; wedding_date: string | null }
type SavedPkg = { id: string; name: string; price: number | null; covers: string | null; detail: string | null }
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

const money = (n: number) => '$' + Number(n || 0).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })
const num = (s: string) => { const n = parseFloat(String(s).replace(/[^0-9.]/g, '')); return Number.isFinite(n) ? n : 0 }
const card = 'rounded-2xl border border-line bg-card p-5'
const field = 'w-full rounded-xl border border-line bg-white px-3 py-2 text-sm text-ink outline-none focus:border-twilight'
const label = 'mb-1 block text-xs font-medium text-ink-soft'
const btn = 'rounded-full border border-line bg-white px-3.5 py-1.5 text-xs font-medium text-ink transition hover:bg-black/5'
const BADGE: Record<string, string> = {
  draft: 'bg-black/5 text-ink-soft',
  sent: 'bg-brass/20 text-ink',
  accepted: 'bg-emerald-100 text-emerald-800',
  expired: 'bg-red-100 text-red-700',
  void: 'bg-black/5 text-ink-soft line-through',
}

export default function ProposalsPage() {
  const [sessions, setSessions] = useState<Sess[]>([])
  const [savedPkgs, setSavedPkgs] = useState<SavedPkg[]>([])
  const [proposals, setProposals] = useState<PropRow[]>([])
  const [ready, setReady] = useState(false)
  const [show, setShow] = useState(false)
  const [busy, setBusy] = useState(false)
  const [msg, setMsg] = useState<string | null>(null)

  const [weddingId, setWeddingId] = useState('')
  const [title, setTitle] = useState('')
  const [pkgs, setPkgs] = useState<PropPkg[]>([{ name: '', price: '', covers: '', detail: '' }])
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
    const [wR, pkR, prR] = await Promise.all([
      sb.from('weddings').select('id, names, client_email, wedding_date').eq('owner_id', uid).is('canceled_at', null).order('wedding_date', { ascending: false }),
      sb.from('packages').select('id, name, price, covers, detail').eq('owner_id', uid).order('sort_order', { ascending: true }),
      sb.from('proposals').select('id, wedding_id, number, title, status, token, expires_at, accepted_at, selected_package').eq('owner_id', uid).order('number', { ascending: false }),
    ])
    setSessions((wR.data ?? []) as Sess[])
    setSavedPkgs((pkR.data ?? []) as SavedPkg[])
    setProposals((prR.data ?? []) as PropRow[])
    setReady(true)
  }, [])

  useEffect(() => { load().catch(() => setReady(true)) }, [load])

  const sessName = (id: string) => sessions.find((s) => s.id === id)?.names || 'Client'

  function addSavedPackage(p: SavedPkg) {
    const next: PropPkg = {
      name: p.name || '',
      price: p.price != null ? String(p.price) : '',
      covers: p.covers || '',
      detail: p.detail || '',
    }
    setPkgs((prev) => (prev.length === 1 && !prev[0].name && !prev[0].price ? [next] : [...prev, next]))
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
        price: Math.round(num(x.price) * 100) / 100,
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
        ? { type: 'deposit', pct: Math.min(99, Math.max(1, Math.round(num(pct) || 30))) }
        : plan === 'split'
          ? { type: 'split', n: Math.min(12, Math.max(2, Math.round(num(parts) || 3))) }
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
        contract_body: contractBody.trim() || null,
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
    setTitle('')
    setNote('')
    setContractBody('')
    setPkgs([{ name: '', price: '', covers: '', detail: '' }])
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
    <div className="min-h-[100svh] bg-paper text-ink">
      <DashboardHeader active="payments" />
      <main className="mx-auto max-w-4xl px-5 py-8">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="font-fraunces text-3xl font-semibold">Proposals</h1>
            <p className="mt-1 text-sm text-ink-soft">Send package options, contract signing, and invoice payment in one link.</p>
          </div>
          <button
            type="button"
            onClick={() => { setShow((x) => !x); setMsg(null) }}
            className="rounded-full bg-twilight px-5 py-2.5 text-sm font-medium text-white transition hover:opacity-90"
          >
            {show ? 'Close' : 'New proposal'}
          </button>
        </div>

        {msg && <p className="mt-4 rounded-xl border border-line bg-card px-4 py-2.5 text-sm text-ink">{msg}</p>}

        {show && (
          <section className={card + ' mt-6 space-y-5'}>
            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label className={label}>Session / client</label>
                <select className={field} value={weddingId} onChange={(e) => setWeddingId(e.target.value)}>
                  <option value="">Pick a session...</option>
                  {sessions.map((s) => (
                    <option key={s.id} value={s.id}>{s.names}{s.wedding_date ? ' — ' + s.wedding_date : ''}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className={label}>Proposal title (optional)</label>
                <input className={field} placeholder="Wedding photography proposal" value={title} onChange={(e) => setTitle(e.target.value)} />
              </div>
            </div>

            <div>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <label className={label}>Package options</label>
                {savedPkgs.length > 0 && (
                  <div className="flex flex-wrap gap-1.5">
                    {savedPkgs.map((sp) => (
                      <button key={sp.id} type="button" onClick={() => addSavedPackage(sp)} className={btn}>
                        + {sp.name}{sp.price != null ? ' (' + money(sp.price) + ')' : ''}
                      </button>
                    ))}
                  </div>
                )}
              </div>
              <div className="mt-2 space-y-3">
                {pkgs.map((pk, idx) => (
                  <div key={idx} className="grid gap-2 rounded-xl border border-line bg-white/70 p-3 sm:grid-cols-12">
                    <input className={field + ' sm:col-span-4'} placeholder="Package name" value={pk.name} onChange={(e) => setPkgs((p) => p.map((x, k) => k === idx ? { ...x, name: e.target.value } : x))} />
                    <input className={field + ' sm:col-span-2'} placeholder="Price" inputMode="decimal" value={pk.price} onChange={(e) => setPkgs((p) => p.map((x, k) => k === idx ? { ...x, price: e.target.value } : x))} />
                    <input className={field + ' sm:col-span-5'} placeholder="What it covers (e.g. 8 hours, 2nd shooter)" value={pk.covers} onChange={(e) => setPkgs((p) => p.map((x, k) => k === idx ? { ...x, covers: e.target.value } : x))} />
                    <button type="button" onClick={() => setPkgs((p) => p.length > 1 ? p.filter((_, k) => k !== idx) : p)} className="text-xs text-ink-soft hover:text-red-700 sm:col-span-1">Remove</button>
                    <textarea className={field + ' sm:col-span-12'} rows={2} placeholder="Extra details (optional)" value={pk.detail} onChange={(e) => setPkgs((p) => p.map((x, k) => k === idx ? { ...x, detail: e.target.value } : x))} />
                  </div>
                ))}
                <button type="button" onClick={() => setPkgs((p) => [...p, { name: '', price: '', covers: '', detail: '' }])} className={btn}>
                  + Add package option
                </button>
              </div>
            </div>

            <div>
              <label className={label}>Contract terms (optional — client e-signs before paying)</label>
              <textarea className={field} rows={4} placeholder="Paste your contract terms here so the client signs right inside the proposal..." value={contractBody} onChange={(e) => setContractBody(e.target.value)} />
            </div>

            <div className="grid gap-4 sm:grid-cols-4">
              <div>
                <label className={label}>Payment plan</label>
                <select className={field} value={plan} onChange={(e) => setPlan(e.target.value as any)}>
                  <option value="full">Pay in full</option>
                  <option value="deposit">Deposit, then balance</option>
                  <option value="split">Equal payments</option>
                </select>
              </div>
              {plan === 'deposit' && <div><label className={label}>Deposit (%)</label><input className={field} inputMode="numeric" value={pct} onChange={(e) => setPct(e.target.value)} /></div>}
              {plan === 'split' && <div><label className={label}>Payments</label><input className={field} inputMode="numeric" value={parts} onChange={(e) => setParts(e.target.value)} /></div>}
              <div>
                <label className={label}>Balance due date</label>
                <input type="date" className={field} value={due} onChange={(e) => setDue(e.target.value)} />
              </div>
              <div>
                <label className={label}>Proposal expires</label>
                <input type="date" className={field} value={expires} onChange={(e) => setExpires(e.target.value)} />
              </div>
            </div>

            <div>
              <label className={label}>Personal note (optional)</label>
              <textarea className={field} rows={2} value={note} onChange={(e) => setNote(e.target.value)} />
            </div>

            <div className="flex justify-end gap-3 border-t border-line pt-4">
              <button type="button" disabled={busy} onClick={() => create(false)} className={btn + ' py-2 text-sm'}>Save draft</button>
              <FxButton type="button" busy={busy} onClick={() => create(true)} className="rounded-full bg-twilight px-5 py-2 text-sm font-medium text-white">Create and send</FxButton>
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
                {(p.status === 'draft' || p.status === 'sent') && (
                  <button type="button" onClick={() => sendProposal(p.id)} className={btn}>{p.status === 'draft' ? 'Send' : 'Resend'}</button>
                )}
                {p.status === 'sent' && (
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
