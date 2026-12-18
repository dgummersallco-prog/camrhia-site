'use client'

import { useCallback, useEffect, useRef, useState } from 'react'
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
  contract: Con | null; questions: Q[]; answers: Record<string, string>; payments: Pay[]; canPay: boolean; clientEmail?: string; gallery?: { url: string; password: string | null } | null
}

const APP_STORE_URL = process.env.NEXT_PUBLIC_APP_STORE_URL || 'https://apps.apple.com/app/id6800011162'
const LABEL: Record<string, string> = { sign: 'Contract', pay: 'Deposit', questions: 'Questions' }
const OPEN_LABEL: Record<string, string> = { sign: 'Sign your contract', pay: 'Pay your deposit', questions: 'Finish the questionnaire' }

const money = (n: number) => Number(n).toLocaleString('en-US', { style: 'currency', currency: 'USD' })
const fmt = (d: string | null) => (d ? new Date(d).toLocaleDateString(undefined, { month: 'long', day: 'numeric', year: 'numeric' }) : '')
const fmtDay = (d: string | null) => (d ? new Date(d + 'T00:00:00').toLocaleDateString(undefined, { month: 'long', day: 'numeric', year: 'numeric' }) : '')

function analyze(d: Data, answers: Record<string, string>) {
  const con = d.contract
  const signed = con?.status === 'signed'
  const dep = d.payments.find((p) => p.sort_order === 0 && Number(p.amount) > 0) ?? null
  const bal = d.payments.find((p) => p.sort_order === 1 && Number(p.amount) > 0) ?? null
  const depPaid = dep?.status === 'paid'
  const qs = d.questions
  const answered = qs.filter((q) => (answers[q.id] ?? '').trim()).length
  const order: string[] = []
  const done: Record<string, boolean> = {}
  if (con) { order.push('sign'); done.sign = signed }
  if (dep) { order.push('pay'); done.pay = depPaid }
  if (qs.length > 0) { order.push('questions'); done.questions = answered === qs.length }
  return { con, signed, dep, bal, depPaid, qs, answered, order, done, allDone: order.every((k) => done[k]) }
}

function Card({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="mt-5 rounded-2xl border border-line bg-card p-5">
      <h2 className="font-fraunces text-xl font-semibold text-ink">{title}</h2>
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
  const [cur, setCur] = useState<string | null>(null)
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

  // Start on the first step that still needs doing.
  useEffect(() => {
    if (!data || cur !== null) return
    const a = analyze(data, answers)
    setCur(a.order.find((k) => !a.done[k]) ?? 'done')
  }, [data, cur, answers])

  // After paying, check a few times for the payment to show up.
  useEffect(() => {
    if (!justPaid || !data) return
    const a = analyze(data, {})
    if (!a.dep || a.depPaid) return
    if (tries.current >= 10) return
    const id = setInterval(() => { tries.current += 1; load() }, 3000)
    return () => clearInterval(id)
  }, [justPaid, data, load])

  // Once the payment shows up, move on.
  useEffect(() => {
    if (!data || cur !== 'pay' || !justPaid) return
    const a = analyze(data, {})
    if (a.depPaid) setCur(a.order[a.order.indexOf('pay') + 1] ?? 'done')
  }, [data, cur, justPaid])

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
      <div className="flex min-h-screen items-center justify-center bg-paper px-6 text-center">
        <div>
          <h1 className="font-fraunces text-2xl font-semibold text-ink">This link isn&apos;t available.</h1>
          <p className="mt-2 text-sm text-ink-soft">Check the email you were sent, or ask your photographer for a new link.</p>
        </div>
      </div>
    )
  }
  if (!data || cur === null) return <div className="flex min-h-screen items-center justify-center bg-paper text-sm text-ink-soft">Loading…</div>

  const a = analyze(data, answers)
  const { con, signed, dep, bal, depPaid, qs, answered, order } = a
  const idx = order.indexOf(cur)
  const nextKey = idx >= 0 ? order[idx + 1] ?? 'done' : 'done'
  const prevKey = idx > 0 ? order[idx - 1] : null
  const doneCount = order.filter((k) => a.done[k]).length
  const pct = order.length ? Math.round((doneCount / order.length) * 100) : 100
  const first = (data.clientName || '').split(' ')[0]
  const kind = (data.sessionType || 'session').replace(/_/g, ' ')
  const sections: { name: string; items: Q[] }[] = []
  qs.forEach((q) => {
    const nm = q.section || 'Questions'
    const last = sections[sections.length - 1]
    if (last && last.name === nm) last.items.push(q)
    else sections.push({ name: nm, items: [q] })
  })

  const sign = async () => {
    if (!name.trim() || !agree || signing) return
    setSigning(true)
    setError(null)
    const { ok, j } = await post({ action: 'sign', name: name.trim(), agree: true })
    setSigning(false)
    if (!ok) { setError(j.error || 'Could not sign.'); return }
    await load()
    setCur(nextKey)
  }

  const pay = async () => {
    if (payBusy) return
    setPayBusy(true)
    setError(null)
    const { ok, j } = await post({ action: 'pay' })
    if (!ok || !j.url) { setPayBusy(false); setError(j.error || 'Could not start the payment.'); return }
    window.location.href = j.url
  }

  const payBalance = async (lineId: string) => {
    if (payBusy) return
    setPayBusy(true)
    setError(null)
    const { ok, j } = await post({ action: 'pay', lineId })
    if (!ok || !j.url) { setPayBusy(false); setError(j.error || 'Could not start the payment.'); return }
    window.location.href = j.url
  }

  const finishQuestions = async () => {
    setError(null)
    setSaveNote('Saving…')
    const todo = qs.filter((q) => (answers[q.id] ?? '') !== (data.answers[q.id] ?? ''))
    const results = await Promise.all(todo.map((q) => post({ action: 'answer', questionId: q.id, answer: answers[q.id] ?? '' })))
    if (results.some((r) => !r.ok)) { setSaveNote(null); setError('Could not save your answers. Please try again.'); return }
    await load()
    setSaveNote(null)
    setCur('done')
  }

  const primary = 'mt-4 w-full rounded-full bg-twilight px-6 py-3 text-sm font-semibold text-white disabled:opacity-40'
  const linkBtn = 'text-sm text-ink-soft underline'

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
          {order.length > 0 && (
            <div className="mt-5">
              <div className="flex flex-wrap items-center gap-2">
                {order.map((k, i) => (
                  <button
                    key={k}
                    type="button"
                    onClick={() => setCur(k)}
                    className={'flex items-center gap-2 rounded-full border px-3 py-1.5 text-xs font-medium transition ' + (cur === k ? 'border-twilight bg-twilight/10 text-twilight' : 'border-line text-ink-soft')}
                  >
                    <span className={'flex h-5 w-5 items-center justify-center rounded-full text-[11px] ' + (a.done[k] ? 'bg-twilight text-white' : 'border border-line')}>{a.done[k] ? '✓' : i + 1}</span>
                    {LABEL[k]}
                  </button>
                ))}
              </div>
              <div className="mt-3 h-1.5 w-full rounded-full bg-line">
                <div className="h-1.5 rounded-full bg-twilight transition-all" style={{ width: pct + '%' }} />
              </div>
              <p className="mt-2 text-xs text-ink-soft">{cur === 'done' ? doneCount + ' of ' + order.length + ' steps done' : 'Step ' + (idx + 1) + ' of ' + order.length}</p>
            </div>
          )}
        </div>
      </header>

      <main className="mx-auto max-w-2xl px-5 pb-16 pt-1">
        {cur === 'sign' && con && (
          <Card title="Sign your contract">
            <article className="max-h-[50vh] overflow-y-auto overflow-x-hidden whitespace-pre-wrap [overflow-wrap:anywhere] rounded-xl border border-line bg-paper p-4 text-sm leading-relaxed text-ink">
              <ContractText
                body={con.body ?? ''}
                photographer={con.photographer_signature_name ? { name: con.photographer_signature_name, style: con.photographer_signature_style, date: fmt(con.photographer_signed_at ?? con.sent_at) } : null}
                client={signed ? { name: con.signer_name ?? '', style: con.signature_style, date: fmt(con.signed_at) } : name.trim() ? { name: name.trim(), style: 'DancingScript', date: fmt(new Date().toISOString()) } : null}
              />
            </article>
            {signed ? (
              <>
                <p className="mt-3 text-sm text-ink-soft">Signed by {con.signer_name} on {fmt(con.signed_at)}.</p>
                <button onClick={() => setCur(nextKey)} className={primary}>Continue</button>
              </>
            ) : (
              <>
                <label className="mt-4 block text-sm text-ink-soft">Type your full name</label>
                <input value={name} onChange={(e) => setName(e.target.value)} className="mt-1 w-full rounded-xl border border-line bg-paper px-4 py-2.5 text-ink focus:border-twilight focus:outline-none focus:ring-2 focus:ring-twilight/25" />
                <div className="mt-3 rounded-xl border border-line px-4 py-3 text-3xl text-ink" style={{ fontFamily: "'Dancing Script', cursive" }}>{name.trim() || 'Your name'}</div>
                <label className="mt-4 flex items-start gap-3 text-sm text-ink">
                  <input type="checkbox" checked={agree} onChange={(e) => setAgree(e.target.checked)} className="mt-0.5 h-5 w-5" />
                  I have read this contract and agree to its terms.
                </label>
                <button onClick={sign} disabled={!name.trim() || !agree || signing} className={primary}>
                  {signing ? 'Signing…' : 'Sign contract'}
                </button>
              </>
            )}
          </Card>
        )}

        {cur === 'pay' && dep && (
          <Card title="Pay your deposit">
            {depPaid ? (
              <>
                <p className="text-sm text-ink-soft">Your {money(dep.amount)} deposit is paid. Thank you!</p>
                <button onClick={() => setCur(nextKey)} className={primary}>Continue</button>
              </>
            ) : data.canPay ? (
              <>
                <p className="text-sm text-ink-soft">Your {money(dep.amount)} deposit holds your date.{bal ? ' The remaining ' + money(bal.amount) + (bal.due_date ? ' is due ' + fmtDay(bal.due_date) : ' is due later') + '.' : ''}</p>
                {justPaid && <p className="mt-2 text-sm text-ink-soft">Thanks! Your payment can take a moment to show up here.</p>}
                <button onClick={pay} disabled={payBusy} className={primary}>
                  {payBusy ? 'Opening secure checkout…' : 'Pay ' + money(dep.amount) + ' deposit'}
                </button>
              </>
            ) : (
              <>
                <p className="text-sm text-ink-soft">{data.studio} will send you payment details for your {money(dep.amount)} deposit.</p>
                <button onClick={() => setCur(nextKey)} className={primary}>Continue</button>
              </>
            )}
          </Card>
        )}

        {cur === 'questions' && qs.length > 0 && (
          <Card title="Tell us about your session">
            <p className="text-sm text-ink-soft">{saveNote ?? answered + ' of ' + qs.length + ' answered. Everything saves as you go, and you can come back anytime from your email.'}</p>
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
                        onChange={(e) => setAnswers((x) => ({ ...x, [q.id]: e.target.value }))}
                        onBlur={(e) => saveAnswer(q.id, e.target.value)}
                        className="mt-2 w-full rounded-xl border border-line bg-paper px-4 py-2.5 text-base text-ink focus:border-twilight focus:outline-none focus:ring-2 focus:ring-twilight/25"
                      />
                    </div>
                  ))}
                </div>
              </div>
            ))}
            <button onClick={finishQuestions} className={primary}>Save and finish</button>
          </Card>
        )}

        {data.gallery && (
          <Card title="Your gallery is ready">
            <p className="text-sm text-ink-soft">{data.studio} has delivered your photos.{data.gallery.password ? ' Your PIN is ' + data.gallery.password + '.' : ''}</p>
            <a href={data.gallery.url} className="mt-4 block w-full rounded-full bg-twilight px-6 py-3 text-center text-sm font-semibold text-white">View my gallery</a>
          </Card>
        )}
        {cur === 'done' && (
          <>
            <Card title={a.allDone ? "You're all set." : 'Almost there.'}>
              <p className="text-sm text-ink-soft">
                {a.allDone ? data.studio + ' has everything they need for your session.' : 'A few things are still open. You can finish them anytime from the link in your email.'}
              </p>
              {!a.allDone && (
                <div className="mt-4 space-y-2">
                  {order.filter((k) => !a.done[k]).map((k) => (
                    <button key={k} onClick={() => setCur(k)} className="block w-full rounded-full border border-line px-5 py-3 text-left text-sm font-medium text-ink">{OPEN_LABEL[k]}</button>
                  ))}
                </div>
              )}
            </Card>
            {a.depPaid && bal && bal.status !== 'paid' && (
              <Card title="Your remaining balance">
                <p className="text-sm text-ink-soft">{money(bal.amount)} is due {bal.due_date ? fmtDay(bal.due_date) : 'before your session'}. You can pay it now or any time from the link in your email.</p>
                <button onClick={() => payBalance(bal.id)} disabled={payBusy} className={primary}>{payBusy ? 'Opening secure checkout…' : 'Pay ' + money(bal.amount)}</button>
              </Card>
            )}
            <Card title="Create your Camrhia account">
              <p className="text-sm text-ink-soft">This is where your gallery will be delivered, and where you can communicate with your photographer.</p>
              <a href={'/signup?email=' + encodeURIComponent(data.clientEmail || '')} className="mt-4 block w-full rounded-full bg-twilight px-6 py-3 text-center text-sm font-semibold text-white">Create account</a>
            </Card>
          </>
        )}

        {error && <p className="mt-4 text-center text-sm text-red-600">{error}</p>}

        {cur !== 'done' && (
          <div className="mt-4 flex items-center justify-between">
            {prevKey ? <button onClick={() => setCur(prevKey)} className={linkBtn}>← Back</button> : <span />}
            {!a.done[cur] && <button onClick={() => setCur(nextKey)} className={linkBtn}>Skip for now</button>}
          </div>
        )}
        <RescheduleBox token={token} />
      </main>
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
  const field = 'w-full rounded-xl border border-line bg-white px-3 py-2 text-base text-ink'
  return (
    <div className="mt-8 text-center">
      {!open && <button type="button" onClick={() => { setOpen(true); setMsg('') }} className="text-sm text-ink-soft underline">Need a different time?</button>}
      {open && (
        <div className="space-y-3 rounded-2xl border border-line bg-card p-5 text-left">
          <p className="font-fraunces text-lg font-semibold text-ink">Ask for a different time</p>
          <input type="date" value={date} onChange={(e) => setDate(e.target.value)} className={field} />
          <input type="time" value={time} onChange={(e) => setTime(e.target.value)} className={field} />
          <textarea value={note} onChange={(e) => setNote(e.target.value)} maxLength={500} placeholder="Anything to add (optional)" className={field + ' min-h-[80px]'} />
          <button type="button" disabled={busy} onClick={send} className="w-full rounded-full bg-twilight px-6 py-3 text-sm font-semibold text-white disabled:opacity-60">{busy ? 'Sending…' : 'Send request'}</button>
          <button type="button" onClick={() => setOpen(false)} className="block w-full text-center text-sm text-ink-soft">Cancel</button>
        </div>
      )}
      {msg && <p className="mt-3 text-sm text-ink-soft">{msg}</p>}
    </div>
  )
}
