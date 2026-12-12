'use client'
import DesignGroup from '@/app/components/DesignGroup'

import { useCallback, useEffect, useMemo, useState } from 'react'
import { useRouter } from 'next/navigation'
import { supabase } from '@/lib/supabase'
import { DashboardHeader } from '@/app/components/DashboardHeader'
import ColorInput from '@/app/components/ColorInput'
import { renderEmail, esc, type EmailDesign } from '@/lib/emailRender'
import { fillEmail } from '@/lib/emailDefaults'
import { FONT_OPTIONS } from '@/lib/siteTheme'

type Camp = { id: string; subject: string; status: string; scheduled_at: string | null; finished_at: string | null; created_at: string }
type Person = { email: string; first: string; name: string; type: string }

const FONTS = FONT_OPTIONS as Record<string, { label: string }>
const card = 'rounded-2xl border border-line bg-card p-5'
const inputCls = 'w-full rounded-xl border border-line bg-paper px-4 py-2.5 text-sm text-ink placeholder:text-ink-soft/50 focus:border-twilight focus:outline-none focus:ring-2 focus:ring-twilight/25'
const labelCls = 'mb-1.5 block text-xs font-medium text-ink'
const primary = 'rounded-full bg-twilight px-6 py-3 text-sm font-medium text-white transition hover:opacity-90 disabled:opacity-50'
const ghost = 'rounded-full border border-line px-5 py-3 text-sm text-ink-soft transition hover:border-twilight hover:text-twilight disabled:opacity-50'

const PRESET_SUBJECT = 'Let us book your next session'
const PRESET_BODY = 'Hi {client_first_name},\n\nIt was such a joy working with you, and I would love to photograph you again. I have a few openings coming up and I would be happy to save a spot for you.\n\nTap the button below to see my availability and send me a request.\n\nTalk soon,\n{photographer_name}'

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
  const [studio, setStudio] = useState('Your studio')
  const [baseDesign, setBaseDesign] = useState<EmailDesign>({})
  const [ov, setOv] = useState<EmailDesign>({})
  const [people, setPeople] = useState<Person[]>([])
  const [excluded, setExcluded] = useState<string[]>([])
  const [q, setQ] = useState('')
  const [subject, setSubject] = useState(PRESET_SUBJECT)
  const [body, setBody] = useState(PRESET_BODY)
  const [btnLabel, setBtnLabel] = useState('Book again')
  const [btnLink, setBtnLink] = useState('')
  const [when, setWhen] = useState<'now' | 'later'>('now')
  const [at, setAt] = useState('')
  const [phone, setPhone] = useState(true)
  const [confirming, setConfirming] = useState(false)
  const [busy, setBusy] = useState(false)
  const [note, setNote] = useState('')
  const [extra, setExtra] = useState<string[]>([])
  const [addText, setAddText] = useState('')
  const [addMsg, setAddMsg] = useState('')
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
      const uid = sess.session.user.id
      const { data: p } = await sb.from('profiles').select('studio_name, display_name, email_design').eq('id', uid).maybeSingle()
      const pr = p as { studio_name?: string | null; display_name?: string | null; email_design?: EmailDesign | null } | null
      setStudio(pr?.studio_name || pr?.display_name || 'Your studio')
      setBaseDesign(pr?.email_design ?? {})
      const { data: t } = await sb.from('profiles').select('public_token').eq('id', uid).maybeSingle()
      const tok = (t as { public_token?: string | null } | null)?.public_token
      if (tok) setBtnLink('https://sites.camrhia.com/site/' + tok + '/availability')
      const a = await api('/api/campaigns/audience', {})
      if (a.ok) setPeople((a.j.people ?? []) as Person[])
      await loadCamps()
      setReady(true)
    }
    load()
  }, [router, loadCamps])

  const exl = useMemo(() => new Set(excluded), [excluded])
  const selected = people.filter((p) => !exl.has(p.email))
  const shownPeople = people.filter((p) => !q.trim() || (p.name + ' ' + p.email).toLowerCase().includes(q.trim().toLowerCase()))
  const toggle = (e: string) => setExcluded((x) => (x.includes(e) ? x.filter((y) => y !== e) : [...x, e]))
  const extraNew = extra.filter((e) => !people.some((p) => p.email === e))
  const total = selected.length + extraNew.length
  function addEmails() {
    const parts = addText.split(/[\s,;]+/).map((x) => x.trim().toLowerCase()).filter(Boolean)
    const ok = parts.filter((x) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(x))
    const bad = parts.length - ok.length
    setExtra((cur) => Array.from(new Set([...cur, ...ok])))
    setAddText('')
    setAddMsg(bad > 0 ? bad + ' did not look like an email and was skipped.' : '')
  }
  const design: EmailDesign = { ...baseDesign, ...ov }
  const setO = (k: keyof EmailDesign, v: string) =>
    setOv((o) => {
      const n: any = { ...o }
      if (v) n[k] = v
      else delete n[k]
      return n
    })

  const preview = useMemo(() => {
    const d: EmailDesign = { ...baseDesign, ...ov }
    const link = btnLink.trim() ? (/^https?:\/\//i.test(btnLink.trim()) ? btnLink.trim() : 'https://' + btnLink.trim()) : ''
    const r = renderEmail({
      studio,
      bodyText: fillEmail(body.trim() ? body : 'Your message shows here.', { client_first_name: 'Alex', studio_name: studio, photographer_name: studio }),
      buttonLabel: btnLabel || 'Learn more',
      link,
      design: d,
    })
    const foot = '<div style="text-align:center;padding:20px 16px;font-family:Arial,Helvetica,sans-serif;font-size:12px;line-height:1.6;color:#8a8a8a;">You are getting this because you have worked with ' + esc(studio) + '. <a href="#" style="color:#8a8a8a;">Unsubscribe</a></div>'
    return r.html.includes('</body>') ? r.html.replace('</body>', foot + '</body>') : r.html + foot
  }, [studio, body, btnLabel, btnLink, baseDesign, ov])

  const formOk = subject.trim() && body.trim() && total > 0 && (when === 'now' || at)

  async function sendTest() {
    setNote('')
    setBusy(true)
    const { ok, j } = await api('/api/campaigns/test', { subject, body, buttonLabel: btnLabel, buttonLink: btnLink, design: ov })
    setBusy(false)
    setNote(ok ? 'Test sent to your email.' : j.error || 'Could not send the test.')
  }

  async function doSend() {
    setNote('')
    setBusy(true)
    setConfirming(false)
    const { ok, j } = await api('/api/campaigns/send', {
      subject, body, buttonLabel: btnLabel, buttonLink: btnLink, design: ov,
      audience: { exclude: excluded, include: extra },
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
    setSubject(PRESET_SUBJECT); setBody(PRESET_BODY); setExtra([]); setWhen('now'); setAt('')
    setBusy(false)
    await loadCamps()
  }

  const status = (c: Camp) =>
    c.status === 'scheduled' && c.scheduled_at ? 'Scheduled for ' + new Date(c.scheduled_at).toLocaleString('en-US', { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' })
      : c.status === 'sent' ? 'Sent' : 'Sending'

  return (
    <div className="min-h-screen bg-paper xl:pl-60">
      <DashboardHeader active="campaigns" />
      <main className="mx-auto max-w-6xl px-6 py-10">
        <h1 className="font-fraunces text-3xl font-semibold text-ink">Email campaigns</h1>
        <p className="mt-2 max-w-xl text-ink-soft">Send an email to your clients. It starts from your Booking emails design, you can change anything for this campaign, and everyone gets an unsubscribe link.</p>

        {!ready ? (
          <p className="mt-8 text-sm text-ink-soft">Loading…</p>
        ) : (
          <div className="mt-8 grid gap-6 lg:grid-cols-[minmax(0,1fr)_380px]">
            <div className="space-y-4">
              <div className="rounded-2xl border border-line bg-card p-4">
                <div className="mb-2 flex items-center justify-between gap-3">
                  <h2 className="font-fraunces text-xl text-ink">Design your email</h2>
                  {Object.keys(ov).length > 0 && <button type="button" onClick={() => setOv({})} className="text-xs text-ink-soft underline hover:text-ink">Back to my Booking emails design</button>}
                </div>
                <div className="space-y-2">
                  <DesignGroup title="Banner" stay>
                    <div className="grid gap-3 sm:grid-cols-2">
                      <ColorInput float label="Banner color" value={design.banner_color || '#B59882'} onChange={(v) => setO('banner_color', v)} />
                      <div>
                        <label className={labelCls}>Banner font</label>
                        <select className={inputCls} value={design.banner_font || ''} onChange={(e) => setO('banner_font', e.target.value)}><option value="">Default (Georgia)</option>{Object.entries(FONTS).map(([k, f]) => <option key={k} value={k}>{f.label}</option>)}</select>
                      </div>
                    </div>
                  </DesignGroup>
                  <DesignGroup title="Body" stay>
                    <div className="grid gap-3 sm:grid-cols-2">
                      <ColorInput float label="Body color" value={design.body_color || '#FFFFFF'} onChange={(v) => setO('body_color', v)} />
                      <div>
                        <label className={labelCls}>Body font</label>
                        <select className={inputCls} value={design.body_font || ''} onChange={(e) => setO('body_font', e.target.value)}><option value="">Default (Georgia)</option>{Object.entries(FONTS).map(([k, f]) => <option key={k} value={k}>{f.label}</option>)}</select>
                      </div>
                    </div>
                  </DesignGroup>
                  <DesignGroup title="Button" stay>
                    <div className="px-4 pb-3 sm:max-w-[50%]">
                      <ColorInput float label="Button color" value={design.button_color || '#2A1F24'} onChange={(v) => setO('button_color', v)} />
                    </div>
                  </DesignGroup>
                </div>
              </div>

              <div className={card}>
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
                      <label className={labelCls}>Button text</label>
                      <input className={inputCls} value={btnLabel} onChange={(e) => setBtnLabel(e.target.value)} />
                    </div>
                    <div>
                      <label className={labelCls}>Button link (your booking page by default)</label>
                      <input className={inputCls} value={btnLink} onChange={(e) => setBtnLink(e.target.value)} />
                    </div>
                  </div>
                  <p className="text-xs text-ink-soft">Clients who tap the button book through your site, and the request shows up in Booking requests.</p>
                </div>
              </div>

              <div className={card}>
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <h2 className="font-fraunces text-xl text-ink">Who gets it</h2>
                  <p className="text-sm text-ink-soft">{selected.length} of {people.length} selected</p>
                </div>
                <p className="mt-1 text-xs text-ink-soft">Everyone with an email is included. Untick anyone you want to skip. People who unsubscribed are left out automatically.</p>
                <div className="mt-3 flex flex-wrap items-center gap-3">
                  <input className={inputCls + ' max-w-xs'} placeholder="Search" value={q} onChange={(e) => setQ(e.target.value)} />
                  <button type="button" onClick={() => setExcluded([])} className="text-xs text-ink-soft underline hover:text-ink">Select all</button>
                  <button type="button" onClick={() => setExcluded(people.map((p) => p.email))} className="text-xs text-ink-soft underline hover:text-ink">Select none</button>
                </div>
                <div className="mt-3 max-h-72 overflow-y-auto rounded-xl border border-line">
                  {shownPeople.length === 0 ? (
                    <p className="px-4 py-3 text-sm text-ink-soft">{people.length === 0 ? 'No clients with an email yet.' : 'No matches.'}</p>
                  ) : (
                    shownPeople.map((p) => (
                      <label key={p.email} className="flex cursor-pointer items-center gap-3 border-b border-line px-4 py-2.5 last:border-b-0">
                        <input type="checkbox" className="h-4 w-4 accent-twilight" checked={!exl.has(p.email)} onChange={() => toggle(p.email)} />
                        <span className="min-w-0 flex-1">
                          <span className="block truncate text-sm text-ink">{p.name || p.email}</span>
                          <span className="block truncate text-xs text-ink-soft">{p.email}{p.type ? ' · ' + p.type.replace(/_/g, ' ') : ''}</span>
                        </span>
                      </label>
                    ))
                  )}
                </div>
                <div className="mt-4 border-t border-line pt-4">
                  <label className={labelCls}>Add emails you already have</label>
                  <p className="mb-2 text-xs text-ink-soft">Paste or type email addresses, separated by commas, spaces or new lines.</p>
                  <textarea rows={2} className={inputCls} placeholder="name@example.com, another@example.com" value={addText} onChange={(e) => setAddText(e.target.value)} />
                  <div className="mt-2 flex items-center gap-3">
                    <button type="button" disabled={!addText.trim()} onClick={addEmails} className={ghost + ' !py-2'}>Add</button>
                    {addMsg && <span className="text-xs text-ink-soft">{addMsg}</span>}
                  </div>
                  {extraNew.length > 0 && (
                    <div className="mt-3 flex flex-wrap gap-2">
                      {extraNew.map((e) => (
                        <span key={e} className="flex items-center gap-2 rounded-full border border-line bg-paper px-3 py-1 text-xs text-ink">
                          {e}
                          <button type="button" aria-label="Remove" onClick={() => setExtra((c) => c.filter((x) => x !== e))} className="text-ink-soft hover:text-red-700">×</button>
                        </span>
                      ))}
                    </div>
                  )}
                </div>
              </div>

              <div className={card}>
                <h2 className="font-fraunces text-xl text-ink">When to send</h2>
                <div className="mt-3 grid gap-3 sm:grid-cols-2">
                  <button type="button" onClick={() => setWhen('now')} className={'rounded-2xl border p-4 text-left transition ' + (when === 'now' ? 'border-twilight bg-twilight/10' : 'border-line bg-paper hover:border-twilight/60')}>
                    <span className="block text-base font-medium text-ink">Send now</span>
                    <span className="mt-0.5 block text-xs text-ink-soft">Goes out right away</span>
                  </button>
                  <button type="button" onClick={() => setWhen('later')} className={'rounded-2xl border p-4 text-left transition ' + (when === 'later' ? 'border-twilight bg-twilight/10' : 'border-line bg-paper hover:border-twilight/60')}>
                    <span className="block text-base font-medium text-ink">Pick a time</span>
                    <span className="mt-0.5 block text-xs text-ink-soft">Choose a date and time</span>
                  </button>
                </div>
                {when === 'later' && <input type="datetime-local" className={inputCls + ' mt-3 max-w-xs'} value={at} onChange={(e) => setAt(e.target.value)} />}
                <div className="mt-5 flex flex-wrap items-center gap-3">
                  {!confirming ? (
                    <button type="button" disabled={busy || !formOk} onClick={() => setConfirming(true)} className={primary}>{when === 'later' ? 'Schedule' : 'Send'}</button>
                  ) : (
                    <>
                      <span className="text-sm text-ink">Send to {total} {total === 1 ? 'person' : 'people'}{when === 'later' ? ' at the time you picked' : ' now'}?</span>
                      <button type="button" onClick={doSend} className={primary}>Yes, send</button>
                      <button type="button" onClick={() => setConfirming(false)} className={ghost}>Cancel</button>
                    </>
                  )}
                  {note && <span className="text-sm text-ink-soft">{note}</span>}
                </div>
              </div>

              {camps.length > 0 && (
                <div className="pt-4">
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
            </div>

            <div className="lg:sticky lg:top-6 lg:self-start">
              <div className={card}>
                <div className="mb-3 flex items-center justify-between">
                  <span className="text-sm font-medium text-ink">Preview</span>
                  <div className="flex gap-1">
                    <button type="button" onClick={() => setPhone(true)} className={'rounded-full border px-3 py-1 text-xs ' + (phone ? 'border-twilight text-twilight' : 'border-line text-ink-soft')}>Phone</button>
                    <button type="button" onClick={() => setPhone(false)} className={'rounded-full border px-3 py-1 text-xs ' + (!phone ? 'border-twilight text-twilight' : 'border-line text-ink-soft')}>Computer</button>
                  </div>
                </div>
                <iframe title="Campaign preview" srcDoc={preview} className="mx-auto block rounded-lg border border-line bg-white" style={{ width: phone ? 320 : '100%', maxWidth: '100%', height: 640 }} />
              </div>
              <div className="mt-3 flex justify-center">
                <button type="button" disabled={busy || !subject.trim() || !body.trim()} onClick={sendTest} className={ghost}>Send me a test</button>
              </div>
            </div>
          </div>
        )}
      </main>
    </div>
  )
}
