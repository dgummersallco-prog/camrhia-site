'use client'

import { useCallback, useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'
import { supabase } from '@/lib/supabase'
import { DashboardHeader } from '@/app/components/DashboardHeader'

type Camp = { id: string; subject: string; status: string; scheduled_at: string | null; finished_at: string | null; created_at: string }

const card = 'rounded-2xl border border-line bg-card p-5'
const inputCls = 'w-full rounded-xl border border-line bg-paper px-4 py-2.5 text-sm text-ink placeholder:text-ink-soft/50 focus:border-twilight focus:outline-none focus:ring-2 focus:ring-twilight/25'
const labelCls = 'mb-1.5 block text-xs font-medium text-ink'
const primary = 'rounded-full bg-twilight px-6 py-3 text-sm font-medium text-white transition hover:opacity-90 disabled:opacity-50'
const ghost = 'rounded-full border border-line px-5 py-3 text-sm text-ink-soft transition hover:border-twilight hover:text-twilight disabled:opacity-50'

async function api(path: string, body: unknown) {
  const { data } = await supabase!.auth.getSession()
  const res = await fetch(path, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + (data.session?.access_token ?? '') },
    body: JSON.stringify(body),
  })
  const j: any = await res.json().catch(() => ({}))
  return { ok: res.ok, j }
}

export default function CampaignsPage() {
  const router = useRouter()
  const [ready, setReady] = useState(false)
  const [types, setTypes] = useState<string[]>([])
  const [selTypes, setSelTypes] = useState<string[]>([])
  const [years, setYears] = useState('')
  const [count, setCount] = useState<number | null>(null)
  const [subject, setSubject] = useState('')
  const [body, setBody] = useState('')
  const [btnLabel, setBtnLabel] = useState('')
  const [btnLink, setBtnLink] = useState('')
  const [when, setWhen] = useState<'now' | 'later'>('now')
  const [at, setAt] = useState('')
  const [confirming, setConfirming] = useState(false)
  const [busy, setBusy] = useState(false)
  const [note, setNote] = useState('')
  const [camps, setCamps] = useState<Camp[]>([])
  const [sentN, setSentN] = useState<Record<string, number>>({})

  const loadCamps = useCallback(async () => {
    const sb = supabase
    if (!sb) return
    const { data } = await sb.from('email_campaigns').select('id, subject, status, scheduled_at, finished_at, created_at').order('created_at', { ascending: false }).limit(20)
    const list = (data ?? []) as Camp[]
    setCamps(list)
    const entries = await Promise.all(
      list.map(async (c) => {
        const { count: n } = await sb.from('email_campaign_sends').select('id', { count: 'exact', head: true }).eq('campaign_id', c.id).not('sent_at', 'is', null)
        return [c.id, n ?? 0] as const
      }),
    )
    setSentN(Object.fromEntries(entries))
  }, [])

  useEffect(() => {
    async function load() {
      const sb = supabase
      if (!sb) return
      const { data: sess } = await sb.auth.getSession()
      if (!sess.session) { router.replace('/login?next=/campaigns'); return }
      const { data: w } = await sb.from('weddings').select('session_type').eq('owner_id', sess.session.user.id).not('client_email', 'is', null).limit(1000)
      const set = new Set<string>()
      ;((w ?? []) as { session_type: string | null }[]).forEach((r) => { if (r.session_type) set.add(r.session_type) })
      setTypes(Array.from(set).sort())
      await loadCamps()
      setReady(true)
    }
    load()
  }, [router, loadCamps])

  useEffect(() => {
    if (!ready) return
    let off = false
    const t = setTimeout(async () => {
      const { ok, j } = await api('/api/campaigns/audience', { audience: { types: selTypes, years: years ? Number(years) : null } })
      if (!off) setCount(ok ? j.count ?? 0 : null)
    }, 350)
    return () => { off = true; clearTimeout(t) }
  }, [ready, selTypes, years])

  const tidy = (s: string) => s.replace(/_/g, ' ')
  const toggleType = (t: string) => setSelTypes((s) => (s.includes(t) ? s.filter((x) => x !== t) : [...s, t]))
  const formOk = subject.trim() && body.trim() && (count ?? 0) > 0 && (when === 'now' || at)

  async function sendTest() {
    setNote('')
    setBusy(true)
    const { ok, j } = await api('/api/campaigns/test', { subject, body, buttonLabel: btnLabel, buttonLink: btnLink })
    setBusy(false)
    setNote(ok ? 'Test sent to your email.' : j.error || 'Could not send the test.')
  }

  async function doSend() {
    setNote('')
    setBusy(true)
    setConfirming(false)
    const { ok, j } = await api('/api/campaigns/send', {
      subject, body, buttonLabel: btnLabel, buttonLink: btnLink,
      audience: { types: selTypes, years: years ? Number(years) : null },
      scheduleAt: when === 'later' && at ? new Date(at).toISOString() : null,
    })
    if (!ok) { setNote(j.error || 'Could not send.'); setBusy(false); return }
    if (j.scheduled) {
      setNote('Scheduled.')
    } else {
      let rem: number = j.remaining ?? 0
      while (rem > 0) {
        setNote('Sending… ' + rem + ' left')
        const r = await api('/api/campaigns/process', { id: j.id })
        if (!r.ok || !r.j.handled) break
        rem = r.j.remaining ?? 0
      }
      setNote(rem > 0 ? 'Sending will finish in the next few minutes.' : 'Sent.')
    }
    setSubject(''); setBody(''); setBtnLabel(''); setBtnLink(''); setWhen('now'); setAt('')
    setBusy(false)
    await loadCamps()
  }

  const status = (c: Camp) =>
    c.status === 'scheduled' && c.scheduled_at ? 'Scheduled for ' + new Date(c.scheduled_at).toLocaleString('en-US', { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' })
      : c.status === 'sent' ? 'Sent' : 'Sending'

  return (
    <div className="min-h-screen bg-paper xl:pl-60">
      <DashboardHeader active="campaigns" />
      <main className="mx-auto max-w-3xl px-6 py-10">
        <h1 className="font-fraunces text-3xl font-semibold text-ink">Email campaigns</h1>
        <p className="mt-2 max-w-xl text-ink-soft">Send an email to your past clients. It uses your email design from Client emails, and everyone gets an unsubscribe link.</p>

        {!ready ? (
          <p className="mt-8 text-sm text-ink-soft">Loading…</p>
        ) : (
          <>
            <div className={card + ' mt-8'}>
              <h2 className="font-fraunces text-xl text-ink">Who gets it</h2>
              {types.length > 0 && (
                <div className="mt-3">
                  <p className={labelCls}>Session types (none picked means everyone)</p>
                  <div className="flex flex-wrap gap-2">
                    {types.map((t) => (
                      <button key={t} type="button" onClick={() => toggleType(t)} className={'rounded-full border px-3 py-1 text-xs capitalize ' + (selTypes.includes(t) ? 'border-twilight text-twilight' : 'border-line text-ink-soft')}>{tidy(t)}</button>
                    ))}
                  </div>
                </div>
              )}
              <div className="mt-4 max-w-xs">
                <label className={labelCls}>Booked within</label>
                <select className={inputCls} value={years} onChange={(e) => setYears(e.target.value)}>
                  <option value="">Any time</option>
                  <option value="1">The last year</option>
                  <option value="2">The last 2 years</option>
                  <option value="3">The last 3 years</option>
                </select>
              </div>
              <p className="mt-3 text-sm text-ink-soft">{count === null ? 'Counting…' : count + (count === 1 ? ' person' : ' people') + ' will get it'}</p>
            </div>

            <div className={card + ' mt-4'}>
              <h2 className="font-fraunces text-xl text-ink">Your email</h2>
              <div className="mt-3 space-y-4">
                <div>
                  <label className={labelCls}>Subject</label>
                  <input className={inputCls} value={subject} onChange={(e) => setSubject(e.target.value)} />
                </div>
                <div>
                  <label className={labelCls}>Message</label>
                  <textarea rows={7} className={inputCls} value={body} onChange={(e) => setBody(e.target.value)} />
                  <p className="mt-1.5 text-xs text-ink-soft">Fill-ins: {'{client_first_name}'} {'{studio_name}'} {'{photographer_name}'}</p>
                </div>
                <div className="grid gap-4 sm:grid-cols-2">
                  <div>
                    <label className={labelCls}>Button text (optional)</label>
                    <input className={inputCls} value={btnLabel} onChange={(e) => setBtnLabel(e.target.value)} placeholder="Book now" />
                  </div>
                  <div>
                    <label className={labelCls}>Button link (the button shows when this is filled in)</label>
                    <input className={inputCls} value={btnLink} onChange={(e) => setBtnLink(e.target.value)} placeholder="yourwebsite.com/book" />
                  </div>
                </div>
                <div className="flex flex-wrap items-center gap-3">
                  <div className="flex gap-1">
                    <button type="button" onClick={() => setWhen('now')} className={'rounded-full border px-3 py-1 text-xs ' + (when === 'now' ? 'border-twilight text-twilight' : 'border-line text-ink-soft')}>Send now</button>
                    <button type="button" onClick={() => setWhen('later')} className={'rounded-full border px-3 py-1 text-xs ' + (when === 'later' ? 'border-twilight text-twilight' : 'border-line text-ink-soft')}>Pick a time</button>
                  </div>
                  {when === 'later' && <input type="datetime-local" className={inputCls + ' max-w-xs'} value={at} onChange={(e) => setAt(e.target.value)} />}
                </div>
              </div>

              <div className="mt-6 flex flex-wrap items-center gap-3">
                {!confirming ? (
                  <>
                    <button type="button" disabled={busy || !subject.trim() || !body.trim()} onClick={sendTest} className={ghost}>Send me a test</button>
                    <button type="button" disabled={busy || !formOk} onClick={() => setConfirming(true)} className={primary}>{when === 'later' ? 'Schedule' : 'Send'}</button>
                  </>
                ) : (
                  <>
                    <span className="text-sm text-ink">Send to {count} {count === 1 ? 'person' : 'people'}{when === 'later' ? ' at the time you picked' : ' now'}?</span>
                    <button type="button" onClick={doSend} className={primary}>Yes, send</button>
                    <button type="button" onClick={() => setConfirming(false)} className={ghost}>Cancel</button>
                  </>
                )}
                {note && <span className="text-sm text-ink-soft">{note}</span>}
              </div>
            </div>

            {camps.length > 0 && (
              <div className="mt-8">
                <h2 className="font-fraunces text-xl text-ink">Your campaigns</h2>
                <div className="mt-3 space-y-2">
                  {camps.map((c) => (
                    <div key={c.id} className={card + ' flex items-center justify-between gap-4 !py-3'}>
                      <div className="min-w-0">
                        <p className="truncate text-sm font-medium text-ink">{c.subject}</p>
                        <p className="text-xs text-ink-soft">{status(c)}</p>
                      </div>
                      <p className="shrink-0 text-xs text-ink-soft">{sentN[c.id] ?? 0} sent</p>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </>
        )}
      </main>
    </div>
  )
}
