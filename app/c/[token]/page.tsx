'use client'

import { useCallback, useEffect, useState } from 'react'
import { useParams } from 'next/navigation'
import { ContractText } from '@/app/components/ContractText'

type Q = { id: string; section: string | null; prompt: string; hint: string | null }
type Pay = { id: string; label: string; amount: number; status: string; due_date: string | null; sort_order: number }
type Con = {
  status: string; body: string | null; sent_at: string | null; signed_at: string | null
  signer_name: string | null; signature_style: string | null
  photographer_signature_name: string | null; photographer_signed_at: string | null; photographer_signature_style: string | null
}
type Data = {
  studio: string; clientName: string; sessionType: string; date: string | null; packageName: string | null
  contract: Con | null; questions: Q[]; answers: Record<string, string>; payments: Pay[]; canPay: boolean
}

const money = (n: number) => Number(n).toLocaleString('en-US', { style: 'currency', currency: 'USD' })
const fmt = (d: string | null) => (d ? new Date(d).toLocaleDateString(undefined, { month: 'long', day: 'numeric', year: 'numeric' }) : '')
const fmtDay = (d: string | null) => (d ? new Date(d + 'T00:00:00').toLocaleDateString(undefined, { month: 'long', day: 'numeric', year: 'numeric' }) : '')

function Step({ n, title, done, children }: { n: number; title: string; done: boolean; children: React.ReactNode }) {
  return (
    <section className="mt-5 rounded-2xl border border-line bg-card p-5">
      <div className="flex items-center gap-3">
        <span className={'flex h-7 w-7 items-center justify-center rounded-full text-sm font-semibold ' + (done ? 'bg-twilight text-white' : 'border border-line text-ink-soft')}>{done ? '✓' : n}</span>
        <h2 className="font-fraunces text-lg font-semibold text-ink">{title}</h2>
      </div>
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
  const [payBusy, setPayBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [saveNote, setSaveNote] = useState<string | null>(null)
  const [justPaid, setJustPaid] = useState(false)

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

  async function sign() {
    if (!name.trim() || !agree || signing) return
    setSigning(true)
    setError(null)
    const { ok, j } = await post({ action: 'sign', name: name.trim(), agree: true })
    setSigning(false)
    if (!ok) { setError(j.error || 'Could not sign.'); return }
    await load()
  }

  async function pay() {
    if (payBusy) return
    setPayBusy(true)
    setError(null)
    const { ok, j } = await post({ action: 'pay' })
    if (!ok || !j.url) { setPayBusy(false); setError(j.error || 'Could not start the payment.'); return }
    window.location.href = j.url
  }

  if (missing) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-paper px-6 text-center">
        <div>
          <h1 className="font-fraunces text-2xl font-semibold text-ink">This link isn&apos;t available.</h1>
          <p className="mt-2 text-sm text-ink-soft">Check the email you were sent, or ask your photographer for a new link.</p>
        </div>
      </div>
    )
  }
  if (!data) return <div className="flex min-h-screen items-center justify-center bg-paper text-sm text-ink-soft">Loading…</div>

  const con = data.contract
  const signed = con?.status === 'signed'
  const qs = data.questions
  const answered = qs.filter((q) => (answers[q.id] ?? '').trim()).length
  const dep = data.payments.find((p) => p.sort_order === 0 && Number(p.amount) > 0) ?? null
  const bal = data.payments.find((p) => p.sort_order === 1 && Number(p.amount) > 0) ?? null
  const depPaid = dep?.status === 'paid'
  const contractDone = !con || signed
  const qDone = qs.length === 0 || answered === qs.length
  const payDone = !dep || depPaid
  const allDone = contractDone && qDone && payDone
  const first = (data.clientName || '').split(' ')[0]
  const kind = (data.sessionType || 'session').replace(/_/g, ' ')
  const sections: { name: string; items: Q[] }[] = []
  qs.forEach((q) => {
    const nm = q.section || 'Questions'
    const last = sections[sections.length - 1]
    if (last && last.name === nm) last.items.push(q)
    else sections.push({ name: nm, items: [q] })
  })
  let n = 0

  return (
    <div className="min-h-screen bg-paper">
      <link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Alex+Brush&family=Dancing+Script&family=Great+Vibes&family=Sacramento&display=swap" />
      <header className="border-b border-line bg-card">
        <div className="mx-auto max-w-2xl px-5 py-5">
          <p className="text-[11px] uppercase tracking-[0.2em] text-ink-soft">{data.studio}</p>
          <h1 className="mt-1 font-fraunces text-2xl font-semibold text-ink">{first ? 'Hi ' + first + '!' : 'Welcome!'}</h1>
          <p className="mt-1 text-sm text-ink-soft">
            A few quick steps to lock in your {kind} session{data.date ? ' on ' + fmtDay(data.date) : ''}.
            {data.packageName ? ' (' + data.packageName + ')' : ''}
          </p>
        </div>
      </header>

      <main className="mx-auto max-w-2xl px-5 pb-16 pt-1">
        {allDone && (
          <div className="mt-5 rounded-2xl border border-line bg-card p-5 text-center">
            <p className="font-fraunces text-lg font-semibold text-ink">You&apos;re all set.</p>
            <p className="mt-1 text-sm text-ink-soft">{data.studio} has everything they need. You&apos;ll get a reminder before your session.</p>
          </div>
        )}

        {con && (
          <Step n={++n} title="Sign your contract" done={signed}>
            <article className="max-h-[50vh] overflow-y-auto whitespace-pre-wrap rounded-xl border border-line bg-paper p-4 text-sm leading-relaxed text-ink">
              <ContractText
                body={con.body ?? ''}
                photographer={con.photographer_signature_name ? { name: con.photographer_signature_name, style: con.photographer_signature_style, date: fmt(con.photographer_signed_at ?? con.sent_at) } : null}
                client={signed ? { name: con.signer_name ?? '', style: con.signature_style, date: fmt(con.signed_at) } : name.trim() ? { name: name.trim(), style: 'DancingScript', date: fmt(new Date().toISOString()) } : null}
              />
            </article>
            {signed ? (
              <p className="mt-3 text-sm text-ink-soft">Signed by {con.signer_name} on {fmt(con.signed_at)}.</p>
            ) : (
              <>
                <label className="mt-4 block text-sm text-ink-soft">Type your full name</label>
                <input value={name} onChange={(e) => setName(e.target.value)} className="mt-1 w-full rounded-xl border border-line bg-paper px-4 py-2.5 text-ink focus:border-twilight focus:outline-none focus:ring-2 focus:ring-twilight/25" />
                <div className="mt-3 rounded-xl border border-line px-4 py-3 text-3xl text-ink" style={{ fontFamily: "'Dancing Script', cursive" }}>{name.trim() || 'Your name'}</div>
                <label className="mt-4 flex items-start gap-3 text-sm text-ink">
                  <input type="checkbox" checked={agree} onChange={(e) => setAgree(e.target.checked)} className="mt-0.5 h-5 w-5" />
                  I have read this contract and agree to its terms.
                </label>
                <button onClick={sign} disabled={!name.trim() || !agree || signing} className="mt-4 w-full rounded-full bg-twilight px-6 py-3 text-sm font-semibold text-white disabled:opacity-40">
                  {signing ? 'Signing…' : 'Sign contract'}
                </button>
              </>
            )}
          </Step>
        )}

        {qs.length > 0 && (
          <Step n={++n} title="Tell us about your session" done={qDone}>
            <p className="text-sm text-ink-soft">{saveNote ?? answered + ' of ' + qs.length + ' answered. Everything saves as you go.'}</p>
            {sections.map((sec) => (
              <div key={sec.name} className="mt-5">
                <h3 className="font-mono text-xs uppercase tracking-widest text-brass">{sec.name}</h3>
                <div className="mt-3 space-y-4">
                  {sec.items.map((q) => (
                    <div key={q.id}>
                      <label className="block text-sm font-semibold text-ink">{q.prompt}</label>
                      {q.hint && <p className="mt-1 text-xs text-ink-soft">{q.hint}</p>}
                      <textarea
                        rows={3}
                        value={answers[q.id] ?? ''}
                        onChange={(e) => setAnswers((a) => ({ ...a, [q.id]: e.target.value }))}
                        onBlur={(e) => saveAnswer(q.id, e.target.value)}
                        className="mt-2 w-full rounded-xl border border-line bg-paper px-4 py-2.5 text-sm text-ink focus:border-twilight focus:outline-none focus:ring-2 focus:ring-twilight/25"
                      />
                    </div>
                  ))}
                </div>
              </div>
            ))}
          </Step>
        )}

        {dep && (
          <Step n={++n} title="Pay your deposit" done={payDone}>
            {depPaid ? (
              <p className="text-sm text-ink-soft">Your {money(dep.amount)} deposit is paid. Thank you!</p>
            ) : data.canPay ? (
              <>
                <p className="text-sm text-ink-soft">Your {money(dep.amount)} deposit holds your date.{bal ? ' The remaining ' + money(bal.amount) + (bal.due_date ? ' is due ' + fmtDay(bal.due_date) : ' is due later') + '.' : ''}</p>
                {justPaid && <p className="mt-2 text-sm text-ink-soft">Thanks! Your payment can take a moment to show up here.</p>}
                <button onClick={pay} disabled={payBusy} className="mt-4 w-full rounded-full bg-twilight px-6 py-3 text-sm font-semibold text-white disabled:opacity-40">
                  {payBusy ? 'Opening secure checkout…' : 'Pay ' + money(dep.amount) + ' deposit'}
                </button>
              </>
            ) : (
              <p className="text-sm text-ink-soft">{data.studio} will send you payment details for your {money(dep.amount)} deposit.</p>
            )}
          </Step>
        )}

        {error && <p className="mt-4 text-center text-sm text-red-600">{error}</p>}
      </main>
    </div>
  )
}
