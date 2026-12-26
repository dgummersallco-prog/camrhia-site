'use client'

import { useCallback, useEffect, useRef, useState } from 'react'
import { useParams } from 'next/navigation'
import { ContractText } from '@/app/components/ContractText'

type Q = { id: string; section: string | null; prompt: string; hint: string | null }
type Pay = { id: string; label: string; amount: number; status: string; due_date: string | null; sort_order: number }
type Inv = { id: string; number: number; title: string | null; total: number; status: string; due_date: string | null; token: string }
type Con = {
  status: string; body: string | null; sent_at: string | null; signed_at: string | null
  signer_name: string | null; signature_style: string | null
  photographer_signature_name: string | null; photographer_signed_at: string | null; photographer_signature_style: string | null
}
type SneakPeek = { title: string; galleryUrl: string | null; sentAt: string; photos: { id: string; url: string }[] }
type Data = {
  studio: string
  clientName: string
  sessionType: string
  date: string | null
  startTime?: string | null
  location?: string | null
  packageName: string | null
  prepGuide?: string | null
  sneakPeek?: SneakPeek | null
  contract: Con | null
  questions: Q[]
  answers: Record<string, string>
  payments: Pay[]
  invoices?: Inv[]
  canPay: boolean
  clientEmail?: string
  gallery?: { url: string; password: string | null; expiresAt?: string | null } | null
}

type PortalTab = 'overview' | 'contract' | 'invoices' | 'questions' | 'prep' | 'gallery'

const money = (n: number) => Number(n).toLocaleString('en-US', { style: 'currency', currency: 'USD' })
const fmt = (d: string | null) => (d ? new Date(d).toLocaleDateString(undefined, { month: 'long', day: 'numeric', year: 'numeric' }) : '')
const fmtDay = (d: string | null) => (d ? new Date(d + 'T00:00:00').toLocaleDateString(undefined, { month: 'long', day: 'numeric', year: 'numeric' }) : '')

function Card({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="mt-5 rounded-2xl border border-[#EADFD6] bg-[#FFFCF8] p-5 shadow-[0_8px_24px_-16px_rgba(42,31,36,0.18)]">
      <h2 className="font-fraunces text-xl font-semibold text-[#2A1F24]">{title}</h2>
      <div className="mt-4">{children}</div>
    </section>
  )
}

export default function ClientSessionPage() {
  const { token } = useParams<{ token: string }>()
  const [data, setData] = useState<Data | null>(null)
  const [missing, setMissing] = useState(false)
  const [answers, setAnswers] = useState<Record<string, string>>({})
  const [name, setName] = useState('')
  const [agree, setAgree] = useState(false)
  const [signing, setSigning] = useState(false)
  const [payBusy, setPayBusy] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [saveNote, setSaveNote] = useState<string | null>(null)
  const [justPaid, setJustPaid] = useState(false)
  const [tab, setTab] = useState<PortalTab>('overview')
  const [lightbox, setLightbox] = useState<string | null>(null)
  const tries = useRef(0)

  const load = useCallback(async () => {
    const r = await fetch('/api/client/' + token, { cache: 'no-store' })
    if (!r.ok) { setMissing(true); return }
    const j = (await r.json()) as Data
    setData(j)
    setAnswers((a) => ({ ...j.answers, ...a }))
  }, [token])

  useEffect(() => {
    load()
    try { setJustPaid(new URLSearchParams(window.location.search).get('paid') === '1') } catch {}
  }, [load])

  useEffect(() => {
    if (!justPaid || !data) return
    const unpaid = data.payments.some((p) => p.sort_order === 0 && p.status !== 'paid' && Number(p.amount) > 0)
    if (!unpaid || tries.current >= 10) return
    const id = setInterval(() => { tries.current += 1; load() }, 3000)
    return () => clearInterval(id)
  }, [justPaid, data, load])

  async function post(body: Record<string, unknown>) {
    const r = await fetch('/api/client/' + token, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) })
    const j = await r.json().catch(() => ({}))
    return { ok: r.ok, j }
  }

  async function saveAnswer(qid: string, value: string) {
    setSaveNote('Saving…')
    const { ok } = await post({ action: 'answer', questionId: qid, answer: value })
    setSaveNote(ok ? 'Saved' : 'Could not save. Try again.')
    if (ok) setTimeout(() => setSaveNote((s) => (s === 'Saved' ? null : s)), 1500)
  }

  if (missing) {
    return (
      <div className="flex min-h-[100svh] items-center justify-center bg-[#FBF6F0] px-6 text-center">
        <div>
          <h1 className="font-fraunces text-2xl font-semibold text-[#2A1F24]">This link isn&apos;t available.</h1>
          <p className="mt-2 text-sm text-[#6F5E64]">Check the email you were sent, or ask your photographer for a new link.</p>
        </div>
      </div>
    )
  }
  if (!data) {
    return <div className="flex min-h-[100svh] items-center justify-center bg-[#FBF6F0] text-sm text-[#6F5E64]">Loading your session portal…</div>
  }

  const con = data.contract
  const signed = con?.status === 'signed'
  const qs = data.questions ?? []
  const answered = qs.filter((q) => (answers[q.id] ?? '').trim()).length
  const unpaidLines = (data.payments ?? []).filter((p) => p.status !== 'paid' && Number(p.amount) > 0)
  const paidLines = (data.payments ?? []).filter((p) => p.status === 'paid')
  const invoices = data.invoices ?? []
  const hasGallery = !!data.gallery || !!data.sneakPeek
  const first = (data.clientName || '').split(' ')[0]
  const kind = (data.sessionType || 'session').replace(/_/g, ' ')

  const primary = 'mt-5 w-full whitespace-nowrap rounded-full bg-[#8C6B3F] px-6 py-3 text-sm font-semibold text-white transition hover:bg-[#7A5C34] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#8C6B3F] disabled:opacity-50'
  const linkBtn = 'whitespace-nowrap text-sm font-medium text-[#6F5E64] underline hover:text-[#2A1F24]'

  const sections: { name: string; items: Q[] }[] = []
  qs.forEach((q) => {
    const nm = q.section || 'Questions'
    const last = sections[sections.length - 1]
    if (last && last.name === nm) last.items.push(q)
    else sections.push({ name: nm, items: [q] })
  })

  const navItems: { key: PortalTab; label: string; badge?: string }[] = [
    { key: 'overview', label: 'Overview' },
    ...(con ? [{ key: 'contract' as PortalTab, label: 'Contract', badge: signed ? 'Signed' : 'Sign' }] : []),
    ...((data.payments.length > 0 || invoices.length > 0) ? [{ key: 'invoices' as PortalTab, label: 'Invoices', badge: unpaidLines.length ? 'Due' : 'Paid' }] : []),
    ...(qs.length > 0 ? [{ key: 'questions' as PortalTab, label: 'Questionnaire', badge: answered === qs.length ? 'Done' : `${answered}/${qs.length}` }] : []),
    ...(data.prepGuide ? [{ key: 'prep' as PortalTab, label: 'Prep guide' }] : []),
    ...(hasGallery ? [{ key: 'gallery' as PortalTab, label: 'Gallery', badge: data.gallery ? 'Ready' : 'Sneak peek' }] : []),
  ]

  const sign = async () => {
    if (!name.trim() || !agree || signing) return
    setSigning(true)
    setError(null)
    const { ok, j } = await post({ action: 'sign', name: name.trim(), agree: true })
    setSigning(false)
    if (!ok) { setError(j.error || 'Could not sign.'); return }
    await load()
  }

  const payLine = async (lineId?: string) => {
    if (payBusy) return
    setPayBusy(lineId || 'next')
    setError(null)
    const { ok, j } = await post({ action: 'pay', lineId })
    if (!ok || !j.url) { setPayBusy(null); setError(j.error || 'Could not start the payment.'); return }
    window.location.href = j.url
  }

  const finishQuestions = async () => {
    setError(null)
    setSaveNote('Saving…')
    const todo = qs.filter((q) => (answers[q.id] ?? '') !== (data.answers[q.id] ?? ''))
    const results = await Promise.all(todo.map((q) => post({ action: 'answer', questionId: q.id, answer: answers[q.id] ?? '' })))
    if (results.some((r) => !r.ok)) { setSaveNote(null); setError('Could not save your answers. Try again.'); return }
    await load()
    setSaveNote('All answers saved!')
  }

  return (
    <div className="min-h-[100svh] overflow-x-clip bg-[#FBF6F0] pb-20 text-[#2A1F24]">
      <header className="border-b border-[#EADFD6] bg-[#FFFCF8]">
        <div className="mx-auto w-full max-w-3xl px-5 py-6">
          <p className="font-mono text-xs font-medium uppercase tracking-[0.2em] text-[#8C6B3F]">{data.studio}</p>
          <h1 className="mt-1 font-fraunces text-3xl font-semibold text-[#2A1F24]">
            {first ? `Welcome, ${first}` : 'Your session portal'}
          </h1>
          <p className="mt-1 text-sm text-[#6F5E64] capitalize">
            {kind}
            {data.date ? ' · ' + fmtDay(data.date) : ''}
            {data.startTime ? ' · ' + data.startTime : ''}
            {data.location ? ' · ' + data.location : ''}
          </p>

          <div className="mt-5 max-w-full overflow-x-auto overscroll-x-contain [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
            <nav aria-label="Session portal" className="inline-flex min-w-max items-center gap-1 rounded-full border border-[#EADFD6] bg-[#FBF6F0] p-1">
              {navItems.map((it) => {
                const on = tab === it.key
                return (
                  <button
                    key={it.key}
                    type="button"
                    onClick={() => setTab(it.key)}
                    className={
                      'whitespace-nowrap rounded-full px-4 py-2 text-sm font-medium transition focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#8C6B3F] ' +
                      (on ? 'bg-[#8C6B3F] text-white' : 'text-[#6F5E64] hover:text-[#2A1F24]')
                    }
                  >
                    {it.label}
                    {it.badge && (
                      <span className={'ml-1.5 rounded-full px-2 py-0.5 text-xs ' + (on ? 'bg-white/25 text-white' : 'bg-[#EADFD6]/60 text-[#2A1F24]')}>
                        {it.badge}
                      </span>
                    )}
                  </button>
                )
              })}
            </nav>
          </div>
        </div>
      </header>

      <main className="mx-auto w-full max-w-3xl px-5 pt-2">
        {justPaid && (
          <div className="mt-5 rounded-2xl border border-[#8C6B3F]/40 bg-[#FFFCF8] p-4 text-sm text-[#2A1F24]">
            Thank you for your payment! It may take a few seconds to update below.
          </div>
        )}

        {tab === 'overview' && (
          <>
            <Card title="Session details">
              <dl className="grid grid-cols-1 gap-3 text-sm sm:grid-cols-2">
                <div className="rounded-xl bg-[#FBF6F0] p-3">
                  <dt className="text-xs font-medium uppercase tracking-wider text-[#6F5E64]">Date</dt>
                  <dd className="mt-1 font-medium text-[#2A1F24]">{data.date ? fmtDay(data.date) : 'Date to be confirmed'}</dd>
                </div>
                <div className="rounded-xl bg-[#FBF6F0] p-3">
                  <dt className="text-xs font-medium uppercase tracking-wider text-[#6F5E64]">Time</dt>
                  <dd className="mt-1 font-medium text-[#2A1F24]">{data.startTime || 'To be confirmed'}</dd>
                </div>
                <div className="rounded-xl bg-[#FBF6F0] p-3">
                  <dt className="text-xs font-medium uppercase tracking-wider text-[#6F5E64]">Location</dt>
                  <dd className="mt-1 font-medium text-[#2A1F24]">{data.location || 'To be confirmed'}</dd>
                </div>
                <div className="rounded-xl bg-[#FBF6F0] p-3">
                  <dt className="text-xs font-medium uppercase tracking-wider text-[#6F5E64]">Package</dt>
                  <dd className="mt-1 font-medium text-[#2A1F24]">{data.packageName || kind}</dd>
                </div>
              </dl>
            </Card>

            <Card title="Your checklist">
              <div className="space-y-2">
                {con && (
                  <button type="button" onClick={() => setTab('contract')} className="flex w-full items-center justify-between gap-3 rounded-xl border border-[#EADFD6] bg-[#FBF6F0] px-4 py-3 text-left text-sm transition hover:border-[#8C6B3F] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#8C6B3F]">
                    <span className="font-medium text-[#2A1F24]">Contract</span>
                    <span className="whitespace-nowrap rounded-full bg-[#EADFD6]/70 px-3 py-1 text-xs font-medium text-[#2A1F24]">{signed ? 'Signed' : 'Ready to sign'}</span>
                  </button>
                )}
                {(data.payments.length > 0 || invoices.length > 0) && (
                  <button type="button" onClick={() => setTab('invoices')} className="flex w-full items-center justify-between gap-3 rounded-xl border border-[#EADFD6] bg-[#FBF6F0] px-4 py-3 text-left text-sm transition hover:border-[#8C6B3F] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#8C6B3F]">
                    <span className="font-medium text-[#2A1F24]">Invoices &amp; payments</span>
                    <span className="whitespace-nowrap rounded-full bg-[#EADFD6]/70 px-3 py-1 text-xs font-medium text-[#2A1F24]">
                      {unpaidLines.length ? money(unpaidLines.reduce((s, p) => s + Number(p.amount), 0)) + ' due' : 'All paid'}
                    </span>
                  </button>
                )}
                {qs.length > 0 && (
                  <button type="button" onClick={() => setTab('questions')} className="flex w-full items-center justify-between gap-3 rounded-xl border border-[#EADFD6] bg-[#FBF6F0] px-4 py-3 text-left text-sm transition hover:border-[#8C6B3F] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#8C6B3F]">
                    <span className="font-medium text-[#2A1F24]">Questionnaire</span>
                    <span className="whitespace-nowrap rounded-full bg-[#EADFD6]/70 px-3 py-1 text-xs font-medium text-[#2A1F24]">
                      {answered === qs.length ? 'Completed' : `${answered} of ${qs.length} answered`}
                    </span>
                  </button>
                )}
                {data.prepGuide && (
                  <button type="button" onClick={() => setTab('prep')} className="flex w-full items-center justify-between gap-3 rounded-xl border border-[#EADFD6] bg-[#FBF6F0] px-4 py-3 text-left text-sm transition hover:border-[#8C6B3F] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#8C6B3F]">
                    <span className="font-medium text-[#2A1F24]">Prep guide</span>
                    <span className="whitespace-nowrap rounded-full bg-[#EADFD6]/70 px-3 py-1 text-xs font-medium text-[#2A1F24]">Read tips</span>
                  </button>
                )}
                {hasGallery && (
                  <button type="button" onClick={() => setTab('gallery')} className="flex w-full items-center justify-between gap-3 rounded-xl border border-[#8C6B3F]/40 bg-[#FFFCF8] px-4 py-3 text-left text-sm transition hover:border-[#8C6B3F] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#8C6B3F]">
                    <span className="font-medium text-[#2A1F24]">{data.gallery ? 'Your full gallery is ready' : 'Your sneak peek is ready'}</span>
                    <span className="whitespace-nowrap rounded-full bg-[#8C6B3F] px-3 py-1 text-xs font-semibold text-white">Open photos</span>
                  </button>
                )}
              </div>
            </Card>
          </>
        )}

        {tab === 'contract' && con && (
          <Card title="Contract">
            {con.body && (
              <div className="max-h-96 overflow-y-auto rounded-xl border border-[#EADFD6] bg-[#FBF6F0] p-4">
                <ContractText body={con.body} photographer={con.photographer_signed_at && con.photographer_signature_name ? { name: con.photographer_signature_name, style: con.photographer_signature_style, date: fmt(con.photographer_signed_at) } : null} client={con.signed_at && con.signer_name ? { name: con.signer_name, style: con.signature_style, date: fmt(con.signed_at) } : null} />
              </div>
            )}
            {signed ? (
              <div className="mt-4 rounded-xl bg-[#FBF6F0] p-4 text-sm text-[#2A1F24]">
                <p className="font-medium">Signed by {con.signer_name || 'Client'}{con.signed_at ? ' on ' + fmt(con.signed_at) : ''}.</p>
                {con.photographer_signed_at && (
                  <p className="mt-1 text-xs text-[#6F5E64]">Countersigned by {con.photographer_signature_name || data.studio} on {fmt(con.photographer_signed_at)}.</p>
                )}
              </div>
            ) : (
              <div className="mt-5 space-y-4">
                <div>
                  <label className="mb-1 block text-xs font-medium uppercase tracking-wider text-[#6F5E64]">Type your full name to sign</label>
                  <input
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="Your full name"
                    className="w-full rounded-xl border border-[#EADFD6] bg-[#FBF6F0] px-4 py-2.5 text-base text-[#2A1F24] focus:border-[#8C6B3F] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#8C6B3F]"
                  />
                </div>
                <label className="flex items-start gap-3 text-sm text-[#2A1F24]">
                  <input type="checkbox" checked={agree} onChange={(e) => setAgree(e.target.checked)} className="mt-1 h-4 w-4 accent-[#8C6B3F]" />
                  <span>I have read and agree to the terms of this contract.</span>
                </label>
                <button type="button" onClick={sign} disabled={!name.trim() || !agree || signing} className={primary}>
                  {signing ? 'Signing…' : 'Sign contract'}
                </button>
              </div>
            )}
          </Card>
        )}

        {tab === 'invoices' && (
          <Card title="Invoices &amp; payments">
            {unpaidLines.length > 0 && (
              <div className="space-y-3">
                {unpaidLines.map((p) => (
                  <div key={p.id} className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#EADFD6] bg-[#FBF6F0] p-4">
                    <div>
                      <p className="font-medium text-[#2A1F24]">{p.label}</p>
                      <p className="text-xs text-[#6F5E64]">{money(p.amount)}{p.due_date ? ' · Due ' + fmtDay(p.due_date) : ''}</p>
                    </div>
                    {data.canPay ? (
                      <button
                        type="button"
                        disabled={!!payBusy}
                        onClick={() => payLine(p.id)}
                        className="whitespace-nowrap rounded-full bg-[#8C6B3F] px-5 py-2 text-sm font-semibold text-white transition hover:bg-[#7A5C34] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#8C6B3F] disabled:opacity-50"
                      >
                        {payBusy === p.id ? 'Opening…' : 'Pay now'}
                      </button>
                    ) : (
                      <span className="text-xs text-[#6F5E64]">Contact {data.studio} to pay</span>
                    )}
                  </div>
                ))}
              </div>
            )}

            {invoices.length > 0 && (
              <div className="mt-5 border-t border-[#EADFD6] pt-4">
                <p className="mb-2 text-xs font-medium uppercase tracking-wider text-[#6F5E64]">Sent invoices</p>
                <div className="space-y-2">
                  {invoices.map((inv) => (
                    <a
                      key={inv.id}
                      href={'/invoice/' + inv.token}
                      className="flex items-center justify-between gap-3 rounded-xl border border-[#EADFD6] bg-[#FBF6F0] px-4 py-3 text-sm transition hover:border-[#8C6B3F]"
                    >
                      <span>
                        <span className="font-medium text-[#2A1F24]">Invoice #{inv.number}</span>
                        {inv.title ? ' · ' + inv.title : ''}
                      </span>
                      <span className="whitespace-nowrap font-medium text-[#2A1F24]">{money(inv.total)} · <span className="capitalize text-[#6F5E64]">{inv.status}</span></span>
                    </a>
                  ))}
                </div>
              </div>
            )}

            {paidLines.length > 0 && (
              <div className="mt-5 border-t border-[#EADFD6] pt-4">
                <p className="mb-2 text-xs font-medium uppercase tracking-wider text-[#6F5E64]">Paid</p>
                <ul className="space-y-2 text-sm text-[#6F5E64]">
                  {paidLines.map((p) => (
                    <li key={p.id} className="flex items-center justify-between rounded-xl bg-[#FBF6F0] px-4 py-2.5">
                      <span>{p.label}</span>
                      <span className="font-medium text-[#2A1F24]">{money(p.amount)} · Paid</span>
                    </li>
                  ))}
                </ul>
              </div>
            )}

            {unpaidLines.length === 0 && paidLines.length === 0 && invoices.length === 0 && (
              <p className="text-sm text-[#6F5E64]">No invoices posted yet.</p>
            )}
          </Card>
        )}

        {tab === 'questions' && qs.length > 0 && (
          <Card title="Questionnaire">
            <p className="text-sm text-[#6F5E64]">{saveNote ?? `${answered} of ${qs.length} answered. Changes save automatically.`}</p>
            {sections.map((sec) => (
              <div key={sec.name} className="mt-5">
                <h3 className="font-mono text-xs uppercase tracking-widest text-[#8C6B3F]">{sec.name}</h3>
                <div className="mt-3 space-y-4">
                  {sec.items.map((q) => (
                    <div key={q.id}>
                      <label className="block text-sm font-semibold text-[#2A1F24]">{q.prompt}</label>
                      {q.hint && <p className="mt-1 text-xs text-[#6F5E64]">{q.hint}</p>}
                      <textarea
                        rows={3}
                        value={answers[q.id] ?? ''}
                        onChange={(e) => setAnswers((x) => ({ ...x, [q.id]: e.target.value }))}
                        onBlur={(e) => saveAnswer(q.id, e.target.value)}
                        className="mt-2 w-full rounded-xl border border-[#EADFD6] bg-[#FBF6F0] px-4 py-2.5 text-base text-[#2A1F24] focus:border-[#8C6B3F] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#8C6B3F]"
                      />
                    </div>
                  ))}
                </div>
              </div>
            ))}
            <button type="button" onClick={finishQuestions} className={primary}>Save answers</button>
          </Card>
        )}

        {tab === 'prep' && data.prepGuide && (
          <Card title="Prep guide">
            <div className="space-y-4 text-sm leading-relaxed text-[#2A1F24]">
              {data.prepGuide.split(/\n\n+/).map((para, i) => (
                <p key={i} className="whitespace-pre-wrap">{para}</p>
              ))}
            </div>
          </Card>
        )}

        {tab === 'gallery' && (
          <>
            {data.gallery && (
              <Card title="Your full gallery is ready">
                <p className="text-sm text-[#6F5E64]">
                  {data.studio} has delivered your photos.{data.gallery.password ? ' Your PIN is ' + data.gallery.password + '.' : ''}
                </p>
                {data.gallery.expiresAt && (
                  <p className="mt-2 rounded-xl bg-[#FBF6F0] px-3 py-2 text-sm font-medium text-[#2A1F24]">
                    Gallery closes {fmtDay(data.gallery.expiresAt.slice(0, 10))}. Save your favorites before then.
                  </p>
                )}
                <a href={data.gallery.url} className="mt-4 block w-full whitespace-nowrap rounded-full bg-[#8C6B3F] px-6 py-3 text-center text-sm font-semibold text-white transition hover:bg-[#7A5C34]">
                  Open my gallery
                </a>
              </Card>
            )}
            {data.sneakPeek && (
              <Card title={data.gallery ? 'Your sneak peek' : 'Your sneak peek is ready'}>
                <p className="text-sm text-[#6F5E64]">
                  {data.sneakPeek.photos.length} favorite moments shared early while your full gallery is being finished.
                </p>
                <div className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-3">
                  {data.sneakPeek.photos.map((ph) => (
                    <button key={ph.id} type="button" onClick={() => setLightbox(ph.url)} className="overflow-hidden rounded-xl bg-[#FBF6F0] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#8C6B3F]">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img src={ph.url} alt="" className="aspect-square w-full object-cover" />
                    </button>
                  ))}
                </div>
              </Card>
            )}
          </>
        )}

        {error && <p className="mt-4 text-center text-sm font-medium text-[#2A1F24] underline">{error}</p>}
        <div className="mt-6 flex items-center justify-center gap-4">
          {tab !== 'overview' && <button type="button" onClick={() => setTab('overview')} className={linkBtn}>Back to overview</button>}
        </div>
        <RescheduleBox token={token} />
      </main>

      {lightbox && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/90 p-4" onClick={() => setLightbox(null)}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={lightbox} alt="" className="max-h-full max-w-full rounded-xl object-contain" />
        </div>
      )}
    </div>
  )
}

function RescheduleBox({ token }: { token: string }) {
  const [open, setOpen] = useState(false)
  const [date, setDate] = useState('')
  const [time, setTime] = useState('')
  const [note, setNote] = useState('')
  const [busy, setBusy] = useState(false)
  const [msg, setMsg] = useState('')
  async function send() {
    if (!date) { setMsg('Pick a day first.'); return }
    setBusy(true)
    setMsg('')
    try {
      const r = await fetch('/api/book/reschedule', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ token, date, time: time || null, note: note || null }) })
      if (r.ok) { setOpen(false); setMsg('Sent. Your photographer will get back to you.') } else setMsg('Could not send. Please try again.')
    } catch { setMsg('Could not send. Please try again.') }
    setBusy(false)
  }
  const field = 'w-full rounded-xl border border-[#EADFD6] bg-white px-3 py-2 text-base text-[#2A1F24] focus:border-[#8C6B3F] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#8C6B3F]'
  return (
    <div className="mt-8 text-center">
      {!open && <button type="button" onClick={() => { setOpen(true); setMsg('') }} className="text-sm text-[#6F5E64] underline">Need a different time?</button>}
      {open && (
        <div className="space-y-3 rounded-2xl border border-[#EADFD6] bg-[#FFFCF8] p-5 text-left">
          <p className="font-fraunces text-lg font-semibold text-[#2A1F24]">Ask for a different time</p>
          <input type="date" value={date} onChange={(e) => setDate(e.target.value)} className={field} />
          <input type="time" value={time} onChange={(e) => setTime(e.target.value)} className={field} />
          <textarea value={note} onChange={(e) => setNote(e.target.value)} maxLength={500} placeholder="Anything to add (optional)" className={field + ' min-h-[80px]'} />
          <button type="button" disabled={busy} onClick={send} className="w-full whitespace-nowrap rounded-full bg-[#8C6B3F] px-6 py-3 text-sm font-semibold text-white disabled:opacity-60">{busy ? 'Sending…' : 'Send request'}</button>
          <button type="button" onClick={() => setOpen(false)} className="block w-full text-center text-sm text-[#6F5E64]">Cancel</button>
        </div>
      )}
      {msg && <p className="mt-3 text-sm text-[#6F5E64]">{msg}</p>}
    </div>
  )
}
