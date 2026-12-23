'use client'

import { HowItWorks } from '@/app/components/HowItWorks'

import { useEffect, useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { supabase } from '@/lib/supabase'
import { DashboardHeader } from '@/app/components/DashboardHeader'
import { PageHeader } from '@/app/components/PageHeader'

type Req = { id: string; names: string | null; client_email: string | null; client_phone: string | null; wedding_date: string | null; session_type: string | null; package_name: string | null; city: string | null; session_start_time: string | null; created_at: string }
type LeadRow = { id: string; funnel_id: string; name: string; email: string; phone: string | null; note: string | null; created_at: string; handled_at: string | null }

const BTN = 'bg-[color-mix(in_srgb,rgb(var(--scene-a,201_133_136))_65%,#e6e6e6)]'
const PILL = 'rounded-full border border-white/80 bg-white/70 px-3 py-1 text-xs font-medium text-ink transition hover:border-ink'

function fmtDate(d: string | null) {
  if (!d) return 'Date not set'
  const x = new Date(d.length <= 10 ? d + 'T12:00:00' : d)
  return isNaN(x.getTime()) ? 'Date not set' : x.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })
}
function typeLabel(t: string | null) {
  if (!t) return 'Session'
  return t.charAt(0).toUpperCase() + t.slice(1).replace(/_/g, ' ')
}

function to12(v: string) {
  const m = /^(\d{1,2}):(\d{2})$/.exec(v)
  if (!m) return null
  const h = Number(m[1])
  return ((h % 12) || 12) + ':' + m[2] + ' ' + (h >= 12 ? 'PM' : 'AM')
}

export default function RequestsPage() {
  const router = useRouter()
  const [reqs, setReqs] = useState<Req[] | null>(null)
  const [leads, setLeads] = useState<LeadRow[]>([])
  const [specials, setSpecials] = useState<Record<string, string>>({})
  const [busy, setBusy] = useState<string | null>(null)
  const [confirmId, setConfirmId] = useState<string | null>(null)
  const [msg, setMsg] = useState<string | null>(null)
  const [err, setErr] = useState<string | null>(null)
  const [sugId, setSugId] = useState<string | null>(null)
  const [sugDate, setSugDate] = useState('')
  const [sugTime, setSugTime] = useState('')

  useEffect(() => {
    async function run() {
      const sb = supabase
      if (!sb) return
      const { data: sess } = await sb.auth.getSession()
      if (!sess.session) { router.replace('/login?next=/requests'); return }
      const uid = sess.session.user.id
      const { data } = await sb.from('weddings').select('id, names, client_email, client_phone, wedding_date, session_type, package_name, city, session_start_time, created_at').eq('owner_id', uid).eq('status', 'pending').not('client_email', 'is', null).is('booking_email_sent_at', null).is('canceled_at', null).order('created_at', { ascending: false })
      setReqs((data ?? []) as Req[])
      const { data: fp } = await sb.from('funnel_pages').select('id, name').eq('owner_id', uid)
      const pages = (fp ?? []) as { id: string; name: string }[]
      const nm: Record<string, string> = {}
      pages.forEach((x) => { nm[x.id] = x.name })
      setSpecials(nm)
      if (!pages.length) { setLeads([]); return }
      const { data: ls } = await sb.from('funnel_leads').select('id, funnel_id, name, email, phone, note, created_at, handled_at').in('funnel_id', pages.map((x) => x.id)).is('handled_at', null).order('created_at', { ascending: false })
      setLeads((ls ?? []) as LeadRow[])
    }
    run().catch(() => setReqs([]))
  }, [router])

  async function accept(r: Req) {
    const sb = supabase
    if (!sb) return
    setBusy(r.id); setErr(null); setMsg(null)
    try {
      const { data: sess } = await sb.auth.getSession()
      const token = sess.session?.access_token
      const res = await fetch('/api/book/approve', { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + token }, body: JSON.stringify({ weddingId: r.id }) })
      const j = await res.json().catch(() => ({}))
      if (!res.ok || !j.ok) { setErr(j.error ?? 'Could not send the booking email. Try again.'); setBusy(null); return }
      setReqs((rs) => (rs ?? []).filter((x) => x.id !== r.id))
      setMsg('Booking email sent to ' + (r.client_email ?? 'your client') + '. It is now in Sessions.')
      window.dispatchEvent(new Event('camrhia-requests'))
    } catch {
      setErr('Could not send the booking email. Try again.')
    }
    setBusy(null)
  }

  async function suggest(r: Req) {
    const sb = supabase
    if (!sb || !sugDate) return
    setBusy(r.id); setErr(null); setMsg(null)
    try {
      const { data: sess } = await sb.auth.getSession()
      const token = sess.session?.access_token
      const res = await fetch('/api/book/suggest', { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + token }, body: JSON.stringify({ weddingId: r.id, date: sugDate, time: sugTime || null }) })
      const j = await res.json().catch(() => ({}))
      if (!res.ok || !j.ok) { setErr(j.error ?? 'Could not send that suggestion. Try again.'); setBusy(null); return }
      setReqs((rs) => (rs ?? []).map((x) => (x.id === r.id ? { ...x, wedding_date: sugDate, session_start_time: sugTime ? to12(sugTime) : null } : x)))
      setSugId(null); setSugDate(''); setSugTime('')
      setMsg('Suggestion sent to ' + (r.client_email ?? 'your client') + '. When they reply, press Accept to send the booking email.')
    } catch {
      setErr('Could not send that suggestion. Try again.')
    }
    setBusy(null)
  }

  async function decline(r: Req, notify: boolean) {
    const sb = supabase
    if (!sb) return
    setBusy(r.id); setErr(null); setMsg(null)
    try {
      const { data: sess } = await sb.auth.getSession()
      const token = sess.session?.access_token
      const res = await fetch('/api/book/decline', { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + token }, body: JSON.stringify({ weddingId: r.id, notify }) })
      const j = await res.json().catch(() => ({}))
      if (!res.ok || !j.ok) { setErr(j.error ?? 'Could not decline that request. Try again.'); setBusy(null); return }
      setReqs((rs) => (rs ?? []).filter((x) => x.id !== r.id))
      setConfirmId(null)
      setMsg(notify ? (j.emailed ? 'Declined. A polite note went to ' + (r.client_email ?? 'your client') + '.' : 'Declined. The email could not be sent, so you may want to reply yourself.') : 'Declined.')
      window.dispatchEvent(new Event('camrhia-requests'))
    } catch {
      setErr('Could not decline that request. Try again.')
    }
    setBusy(null)
  }

  async function handled(l: LeadRow) {
    const sb = supabase
    if (!sb) return
    const { error } = await sb.from('funnel_leads').update({ handled_at: new Date().toISOString() }).eq('id', l.id)
    if (error) return
    setLeads((ls) => ls.filter((x) => x.id !== l.id))
    window.dispatchEvent(new Event('camrhia-leads'))
  }

  const total = (reqs?.length ?? 0) + leads.length

  return (
    <div className="min-h-screen bg-paper xl:pl-60">
      <DashboardHeader active="requests" />
      <main className="mx-auto max-w-6xl px-6 pb-12 pt-12">
        <PageHeader eyebrow="Clients" title="Booking requests" sub={reqs === null ? undefined : total + ' waiting on you'} help="requests" />

        {msg && <p className="mt-4 text-sm text-ink">{msg}</p>}
        {err && <p className="mt-4 text-sm text-red-700">{err}</p>}

        {reqs === null ? (
          <p className="text-sm text-ink-soft">Loading...</p>
        ) : total === 0 ? (
          <section className="rounded-2xl border border-line bg-card p-8 text-center">
            <p className="font-fraunces text-lg font-semibold text-ink">No requests right now</p>
            <p className="mt-2 text-sm text-ink-soft">When someone books from your website or signs up on a special, they show up here.</p>
          </section>
        ) : (
          <>
            {reqs.length > 0 && (
              <section className="mt-8">
                <h2 className="font-fraunces text-xl font-semibold text-ink">From your website</h2>
                <div className="mt-4 grid gap-4 sm:grid-cols-2">
                  {reqs.map((r) => (
                    <div key={r.id} className="flex flex-col rounded-2xl border border-white/70 bg-white/60 p-5 shadow-lg backdrop-blur-xl">
                      <div className="flex items-start justify-between gap-2">
                        <p className="min-w-0 break-words font-fraunces text-xl font-bold leading-tight text-ink">{r.names || 'New client'}</p>
                        <span className="shrink-0 rounded-full bg-line px-2.5 py-1 text-[11px] font-semibold text-ink-soft">{typeLabel(r.session_type)}</span>
                      </div>
                      <p className="mt-2 text-sm text-ink">{fmtDate(r.wedding_date)}{r.session_start_time ? ' · ' + r.session_start_time : ''}</p>
                      {r.city && <p className="mt-1 text-sm text-ink-soft">{r.city}</p>}
                      {r.package_name && <p className="mt-1 text-sm text-ink-soft">{r.package_name}</p>}
                      <p className="mt-1.5 text-xs text-ink-soft">Requested {fmtDate(r.created_at)}</p>
                      <div className="mt-3">
                        <p className="break-all text-sm font-semibold text-ink">{r.client_email}</p>
                        {r.client_phone && <p className="mt-1 break-all text-sm font-semibold text-ink">{r.client_phone}</p>}
                      </div>
                      <div className="mt-4 flex flex-wrap items-center gap-3">
                        <button type="button" disabled={busy === r.id} onClick={() => accept(r)} className={'rounded-2xl px-4 py-2 text-sm font-semibold text-white transition hover:opacity-90 disabled:opacity-60 ' + BTN}>{busy === r.id ? 'Sending...' : 'Accept and send booking email'}</button>
                        <Link href={'/proposals?session=' + r.id} className="whitespace-nowrap rounded-2xl border border-line bg-white px-4 py-2 text-sm font-semibold text-ink transition hover:border-twilight hover:text-twilight">Send proposal</Link>
                        <button type="button" onClick={() => { setSugId(sugId === r.id ? null : r.id); setSugDate(''); setSugTime('') }} className="text-xs font-medium text-ink-soft transition hover:text-ink">Suggest another time</button>
                        {confirmId === r.id ? (
                          <span className="flex items-center gap-3 text-xs">
                            <button type="button" disabled={busy === r.id} onClick={() => decline(r, true)} className="font-semibold text-red-700 transition hover:underline">Decline and email them</button>
                            <button type="button" disabled={busy === r.id} onClick={() => decline(r, false)} className="font-semibold text-red-700 transition hover:underline">Decline quietly</button>
                            <button type="button" onClick={() => setConfirmId(null)} className="text-ink-soft transition hover:text-ink">Cancel</button>
                          </span>
                        ) : (
                          <button type="button" onClick={() => setConfirmId(r.id)} className="text-xs font-medium text-ink-soft transition hover:text-red-700">Decline</button>
                        )}
                        {sugId === r.id && (
                          <div className="flex w-full flex-wrap items-center gap-2">
                            <input type="date" value={sugDate} onChange={(e) => setSugDate(e.target.value)} className="rounded-xl border border-line bg-paper px-3 py-2 text-sm text-ink" />
                            <input type="time" value={sugTime} onChange={(e) => setSugTime(e.target.value)} className="rounded-xl border border-line bg-paper px-3 py-2 text-sm text-ink" />
                            <button type="button" disabled={!sugDate || busy === r.id} onClick={() => suggest(r)} className={'rounded-2xl px-4 py-2 text-sm font-semibold text-white transition hover:opacity-90 disabled:opacity-60 ' + BTN}>{busy === r.id ? 'Sending...' : 'Send suggestion'}</button>
                          </div>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              </section>
            )}

            {leads.length > 0 && (
              <section className="mt-10">
                <h2 className="font-fraunces text-xl font-semibold text-ink">From your specials</h2>
                <div className="mt-4 grid gap-4 sm:grid-cols-2">
                  {leads.map((l) => (
                    <div key={l.id} className="flex flex-col rounded-2xl border border-white/70 bg-white/60 p-5 shadow-lg backdrop-blur-xl">
                      <p className="min-w-0 break-words font-fraunces text-xl font-bold leading-tight text-ink">{l.name}</p>
                      <p className="mt-1.5 text-xs text-ink-soft">{specials[l.funnel_id] ?? 'Special'} · {fmtDate(l.created_at)}</p>
                      {l.phone && (
                        <div className="mt-3">
                          <p className="break-all text-sm font-semibold text-ink">{l.phone}</p>
                          <div className="mt-1.5 flex gap-1.5">
                            <a href={'tel:' + l.phone} className={PILL}>Call</a>
                            <a href={'sms:' + l.phone} className={PILL}>Text</a>
                          </div>
                        </div>
                      )}
                      <div className="mt-3">
                        <p className="break-all text-sm font-semibold text-ink">{l.email}</p>
                        <div className="mt-1.5 flex gap-1.5"><a href={'mailto:' + l.email} className={PILL}>Email</a></div>
                      </div>
                      {l.note && <p className="mt-3 break-words text-xs text-ink">{l.note}</p>}
                      <div className="mt-4 flex flex-wrap items-center gap-3">
                        <Link href={'/sessions/new?lead=' + l.id + '&name=' + encodeURIComponent(l.name) + '&phone=' + encodeURIComponent(l.phone ?? '') + '&email=' + encodeURIComponent(l.email)} className={'rounded-2xl px-4 py-2 text-sm font-semibold text-white transition hover:opacity-90 ' + BTN}>Start a session</Link>
                        <button type="button" onClick={() => handled(l)} className="text-xs font-medium text-ink-soft transition hover:text-ink">Mark as handled</button>
                      </div>
                    </div>
                  ))}
                </div>
              </section>
            )}
          </>
        )}
      </main>
    </div>
  )
}
