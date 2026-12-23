'use client'

import { useEffect, useState } from 'react'
import { useParams } from 'next/navigation'
import Link from 'next/link'

type Pkg = { name: string; price: number; covers?: string | null; detail?: string | null }
type Data = {
  proposal: {
    number: number
    title: string | null
    note: string | null
    packages: Pkg[]
    selected_package: Pkg | null
    contract_body: string | null
    plan: { type: string; pct?: number; n?: number }
    due_date: string | null
    expires_at: string | null
    status: string
    accepted_at: string | null
    signer_name: string | null
  }
  client: string
  sessionDate: string | null
  studio: string
  invoiceToken: string | null
  invoiceStatus: string | null
}

const money = (n: number) => Number(n || 0).toLocaleString('en-US', { style: 'currency', currency: 'USD' })
const day = (d: string) => new Date((d.length > 10 ? d.slice(0, 10) : d) + 'T00:00:00').toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' })

export default function ProposalPublicPage() {
  const params = useParams<{ token: string }>()
  const token = params?.token
  const [d, setD] = useState<Data | null>(null)
  const [missing, setMissing] = useState(false)
  const [selected, setSelected] = useState(0)
  const [signer, setSigner] = useState('')
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState<string | null>(null)

  useEffect(() => {
    if (!token) return
    fetch('/api/proposal/public', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ token }),
    })
      .then(async (r) => {
        if (!r.ok) { setMissing(true); return }
        setD(await r.json())
      })
      .catch(() => setMissing(true))
  }, [token])

  async function accept() {
    if (!token || !d) return
    setBusy(true); setErr(null)
    try {
      const r = await fetch('/api/proposal/accept', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ token, packageIndex: selected, signerName: signer }),
      })
      const j = await r.json().catch(() => ({}))
      if (!r.ok) { setErr(j.error || 'Could not accept proposal.'); setBusy(false); return }
      if (j.invoiceToken) {
        window.location.href = '/invoice/' + j.invoiceToken
        return
      }
      window.location.reload()
    } catch {
      setErr('Could not accept proposal.')
      setBusy(false)
    }
  }

  if (missing) return <div className="flex min-h-[100svh] items-center justify-center bg-[#FAF7F2] px-6 text-center text-[#2A1F24]"><p>This proposal link is not valid.</p></div>
  if (!d) return <div className="flex min-h-[100svh] items-center justify-center bg-[#FAF7F2] text-sm text-[#2A1F24]/60">Loading...</div>

  const pr = d.proposal
  const chosen = pr.packages[selected]
  const closed = pr.status === 'accepted' || pr.status === 'expired' || pr.status === 'void'

  return (
    <div className="min-h-[100svh] bg-[#FAF7F2] px-4 py-10 text-[#2A1F24]">
      <div className="mx-auto max-w-2xl rounded-3xl bg-white p-8 shadow-sm md:p-12">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <p className="font-fraunces text-3xl font-semibold">{d.studio}</p>
            <p className="mt-1 text-sm text-[#2A1F24]/60">Proposal #{pr.number}{pr.title ? ' — ' + pr.title : ''}</p>
          </div>
          {closed && (
            <span className={'rounded-full border px-4 py-1 text-xs font-semibold uppercase tracking-widest ' + (pr.status === 'accepted' ? 'border-emerald-600 text-emerald-700' : 'border-[#2A1F24]/40 text-[#2A1F24]/60')}>
              {pr.status}
            </span>
          )}
        </div>

        <div className="mt-8 grid gap-6 text-sm sm:grid-cols-3">
          <div><p className="text-xs uppercase tracking-widest text-[#2A1F24]/50">Prepared for</p><p className="mt-1 font-medium">{d.client}</p></div>
          {d.sessionDate && <div><p className="text-xs uppercase tracking-widest text-[#2A1F24]/50">Session date</p><p className="mt-1">{day(d.sessionDate)}</p></div>}
          {pr.expires_at && <div><p className="text-xs uppercase tracking-widest text-[#2A1F24]/50">Open through</p><p className="mt-1">{day(pr.expires_at)}</p></div>}
        </div>

        {pr.note && <p className="mt-8 whitespace-pre-line rounded-2xl bg-[#FAF7F2] p-4 text-sm">{pr.note}</p>}

        {pr.status === 'accepted' ? (
          <div className="mt-8 rounded-2xl border border-emerald-200 bg-emerald-50/70 p-6">
            <p className="font-fraunces text-xl font-semibold text-emerald-900">Proposal accepted</p>
            {pr.selected_package?.name && (
              <p className="mt-1 text-sm text-emerald-900/80">
                Selected: <strong>{pr.selected_package.name}</strong> ({money(pr.selected_package.price)})
              </p>
            )}
            {pr.signer_name && <p className="mt-1 text-xs text-emerald-900/70">Signed by {pr.signer_name}{pr.accepted_at ? ' on ' + day(pr.accepted_at) : ''}</p>}
            {d.invoiceToken && (
              <Link href={'/invoice/' + d.invoiceToken} className="mt-4 inline-block rounded-full bg-[#2A1F24] px-5 py-2.5 text-sm font-medium text-white transition hover:opacity-90">
                {d.invoiceStatus === 'paid' ? 'View receipt' : 'View invoice & pay'}
              </Link>
            )}
          </div>
        ) : pr.status === 'expired' || pr.status === 'void' ? (
          <p className="mt-8 rounded-2xl bg-[#FAF7F2] p-5 text-sm text-[#2A1F24]/70">
            This proposal is {pr.status}. Reach out to {d.studio} for an updated link.
          </p>
        ) : (
          <>
            <div className="mt-10">
              <p className="font-fraunces text-xl font-semibold">1. Choose your package</p>
              <div className="mt-3 space-y-3">
                {pr.packages.map((pk, idx) => {
                  const on = selected === idx
                  return (
                    <button
                      key={idx}
                      type="button"
                      onClick={() => setSelected(idx)}
                      className={'w-full rounded-2xl border p-5 text-left transition whitespace-normal ' + (on ? 'border-[#2A1F24] bg-[#FAF7F2] ring-1 ring-[#2A1F24]' : 'border-[#2A1F24]/15 hover:border-[#2A1F24]/40')}
                    >
                      <div className="flex items-baseline justify-between gap-4">
                        <p className="font-fraunces text-lg font-semibold">{pk.name}</p>
                        <p className="font-fraunces text-lg font-semibold">{money(pk.price)}</p>
                      </div>
                      {pk.covers && <p className="mt-1 text-sm text-[#2A1F24]/70">{pk.covers}</p>}
                      {pk.detail && <p className="mt-2 whitespace-pre-line text-xs text-[#2A1F24]/60">{pk.detail}</p>}
                    </button>
                  )
                })}
              </div>
            </div>

            {pr.contract_body && (
              <div className="mt-10">
                <p className="font-fraunces text-xl font-semibold">2. Review & sign contract</p>
                <div className="mt-3 max-h-64 overflow-y-auto whitespace-pre-line rounded-2xl border border-[#2A1F24]/15 bg-[#FAF7F2] p-4 text-xs leading-relaxed text-[#2A1F24]/80">
                  {pr.contract_body}
                </div>
                <label className="mt-4 block text-xs font-medium text-[#2A1F24]/70">Type your full legal name to sign</label>
                <input
                  value={signer}
                  onChange={(e) => setSigner(e.target.value)}
                  placeholder="Full legal name"
                  className="mt-1 w-full rounded-xl border border-[#2A1F24]/20 bg-white px-4 py-2.5 text-sm outline-none focus:border-[#2A1F24]"
                />
              </div>
            )}

            <div className="mt-10 rounded-2xl bg-[#FAF7F2] p-5">
              <div className="flex flex-wrap items-center justify-between gap-4">
                <div>
                  <p className="text-xs uppercase tracking-widest text-[#2A1F24]/50">Selected total</p>
                  <p className="font-fraunces text-2xl font-semibold">{chosen ? money(chosen.price) : '$0.00'}</p>
                  <p className="mt-0.5 text-xs text-[#2A1F24]/60">
                    {pr.plan?.type === 'deposit'
                      ? (pr.plan.pct || 30) + '% deposit due today, balance later'
                      : pr.plan?.type === 'split'
                        ? (pr.plan.n || 3) + ' equal monthly payments'
                        : 'Paid in full'}
                  </p>
                </div>
                <button
                  type="button"
                  disabled={busy}
                  onClick={accept}
                  className="rounded-full bg-[#2A1F24] px-6 py-3 text-sm font-medium text-white transition hover:opacity-90 disabled:opacity-50"
                >
                  {busy ? 'Saving...' : 'Accept & continue to payment'}
                </button>
              </div>
              {err && <p className="mt-3 text-sm text-red-700">{err}</p>}
            </div>
          </>
        )}

        <div className="mt-10 flex items-center justify-between border-t border-[#2A1F24]/10 pt-4 text-xs text-[#2A1F24]/50">
          <span>Delivered with Camrhia</span>
        </div>
      </div>
    </div>
  )
}
