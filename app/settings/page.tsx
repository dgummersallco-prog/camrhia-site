'use client'

import { APP_STORE_URL } from '@/lib/appStore'
import { useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'
import { supabase } from '@/lib/supabase'
import { DashboardHeader } from '@/app/components/DashboardHeader'
import { SubTabs } from '@/app/components/SubTabs'

type St = { connected: boolean; ready: boolean; enabled?: boolean; payoutsEnabled?: boolean; dashboardUrl?: string | null; bank?: { name: string | null; last4: string | null } | null }

function Card({ title, hint, badge, children }: { title: string; hint?: string; badge?: string; children: React.ReactNode }) {
  return (
    <section className="rounded-2xl border border-line bg-card p-6">
      <div className="flex items-start justify-between gap-3">
        <div>
          <h2 className="font-fraunces text-lg font-semibold text-ink">{title}</h2>
          {hint && <p className="mt-1 text-sm text-ink-soft">{hint}</p>}
        </div>
        {badge && <span className="shrink-0 rounded-full bg-blush-wash px-3 py-1 text-[11px] font-semibold uppercase tracking-[0.14em] text-twilight">{badge}</span>}
      </div>
      <div className="mt-5 space-y-4">{children}</div>
    </section>
  )
}

export default function SettingsPage() {
  const router = useRouter()
  const [ready, setReady] = useState(false)
  const [email, setEmail] = useState('')
  const [st, setSt] = useState<St | null>(null)
  const [stErr, setStErr] = useState<string | null>(null)
  const [pw1, setPw1] = useState('')
  const [pw2, setPw2] = useState('')
  const [pwMsg, setPwMsg] = useState<{ ok: boolean; text: string } | null>(null)
  const [pwBusy, setPwBusy] = useState(false)
  const [uid, setUid] = useState('')
  const [pf, setPf] = useState({ first: '', last: '', phone: '', studio: '', display: '' })
  const [pfMsg, setPfMsg] = useState<{ ok: boolean; text: string } | null>(null)
  const [pfBusy, setPfBusy] = useState(false)
  const [isAff, setIsAff] = useState(false)
  useEffect(() => {
    if (!supabase || !uid) return
    supabase.from('affiliates').select('id').eq('id', uid).maybeSingle().then(({ data }) => setIsAff(!!data))
  }, [uid])
  const [reviewUrl, setReviewUrl] = useState('')
  const [autoPay, setAutoPay] = useState(true)
  const [autoReview, setAutoReview] = useState(true)
  const [autoMsg, setAutoMsg] = useState<{ ok: boolean; text: string } | null>(null)
  const [autoBusy, setAutoBusy] = useState(false)
  const [billBusy, setBillBusy] = useState(false)
  const [billMsg, setBillMsg] = useState('')
  async function openBilling() {
    if (!supabase) return
    setBillBusy(true)
    setBillMsg('')
    try {
      const { data } = await supabase.auth.getSession()
      const res = await fetch('/api/billing/portal', { method: 'POST', headers: { Authorization: 'Bearer ' + (data.session?.access_token ?? '') } })
      const j = await res.json().catch(() => ({}))
      if (j.url) { window.location.href = j.url; return }
      setBillMsg(j.error === 'none' ? 'No website plan found on this account. If you subscribed in the iPhone app, cancel in iPhone Settings, tap your name, then Subscriptions.' : (j.error || 'Could not open billing. Please try again.'))
    } catch { setBillMsg('Could not open billing. Please try again.') }
    setBillBusy(false)
  }

  useEffect(() => {
    async function load() {
      if (!supabase) { router.push('/login'); return }
      const { data } = await supabase.auth.getSession()
      if (!data.session) { router.push('/login'); return }
      setEmail(data.session.user.email ?? '')
      setUid(data.session.user.id)
      const { data: prof } = await supabase.from('profiles').select('google_review_url, automation_settings, auto_payment_reminders, first_name, last_name, phone, studio_name, display_name').eq('id', data.session.user.id).maybeSingle()
      if (prof) {
        setReviewUrl(prof.google_review_url ?? '')
        const pr = prof as any
        setPf({ first: pr.first_name ?? '', last: pr.last_name ?? '', phone: pr.phone ?? '', studio: pr.studio_name ?? '', display: pr.display_name ?? '' })
        const a = (prof.automation_settings ?? {}) as Record<string, boolean>
        setAutoPay((prof as any).auto_payment_reminders === true)
        setAutoReview(a.review_request !== false)
      }
      setReady(true)
      try {
        const res = await fetch('/api/connect/status', { method: 'POST', headers: { Authorization: 'Bearer ' + data.session.access_token } })
        const j = await res.json().catch(() => ({}))
        if (!res.ok) setStErr(j.error || 'Could not check your payout setup.')
        else setSt(j as St)
      } catch {
        setStErr('Could not check your payout setup.')
      }
    }
    load()
  }, [router])

  async function changePassword(e: React.FormEvent) {
    e.preventDefault()
    setPwMsg(null)
    if (pw1.length < 8) { setPwMsg({ ok: false, text: 'Use at least 8 characters.' }); return }
    if (pw1 !== pw2) { setPwMsg({ ok: false, text: 'The two passwords do not match.' }); return }
    if (!supabase) return
    setPwBusy(true)
    const { error } = await supabase.auth.updateUser({ password: pw1 })
    setPwBusy(false)
    if (error) { setPwMsg({ ok: false, text: error.message }); return }
    setPw1(''); setPw2('')
    setPwMsg({ ok: true, text: 'Password updated.' })
  }

  async function saveProfile(e: React.FormEvent) {
    e.preventDefault()
    setPfMsg(null)
    if (!supabase || !uid) return
    setPfBusy(true)
    const { error } = await supabase.from('profiles').update({
      first_name: pf.first.trim() || null,
      last_name: pf.last.trim() || null,
      phone: pf.phone.trim() || null,
      studio_name: pf.studio.trim() || null,
      display_name: pf.display.trim() || null,
    }).eq('id', uid)
    setPfBusy(false)
    setPfMsg(error ? { ok: false, text: 'Could not save. Please try again.' } : { ok: true, text: 'Saved.' })
  }

  async function saveAutomation(e: React.FormEvent) {
    e.preventDefault()
    setAutoMsg(null)
    const url = reviewUrl.trim()
    if (url && !/^https?:\/\//i.test(url)) { setAutoMsg({ ok: false, text: 'The review link should start with https://' }); return }
    if (!supabase || !uid) return
    setAutoBusy(true)
    const { error } = await supabase.from('profiles').update({ google_review_url: url || null, auto_payment_reminders: autoPay, automation_settings: { review_request: autoReview } }).eq('id', uid)
    setAutoBusy(false)
    setAutoMsg(error ? { ok: false, text: 'Could not save. Please try again.' } : { ok: true, text: 'Saved.' })
  }

  const input = 'w-full rounded-xl border border-line bg-white px-4 py-3 text-sm text-ink outline-none focus:border-twilight'
  const btn = 'rounded-xl bg-twilight px-5 py-2.5 text-sm font-medium text-white transition hover:opacity-90 disabled:opacity-50'
  const btnGhost = 'inline-block rounded-xl border border-line bg-white px-5 py-2.5 text-sm font-medium text-ink transition hover:border-ink'

  return (
    <div className="min-h-screen bg-paper xl:pl-60">
      <DashboardHeader active="settings" />
      <SubTabs group="account" active="settings" />
      <main className="mx-auto w-full max-w-6xl px-6 py-8">
        <h1 className="font-fraunces text-3xl font-semibold text-ink">Settings</h1>
        {!ready ? (
          <p className="mt-8 text-sm text-ink-soft">Loading…</p>
        ) : (
          <div className="mt-8 space-y-6">
            <Card title="Profile" hint="Your details, and how you appear to clients and in your emails.">
              <form onSubmit={saveProfile} className="space-y-4">
                <div className="grid gap-4 sm:grid-cols-2">
                  <div>
                    <label className="mb-1.5 block text-xs font-medium text-ink">First name</label>
                    <input className={input} autoComplete="given-name" value={pf.first} onChange={(e) => setPf((p) => ({ ...p, first: e.target.value }))} />
                  </div>
                  <div>
                    <label className="mb-1.5 block text-xs font-medium text-ink">Last name</label>
                    <input className={input} autoComplete="family-name" value={pf.last} onChange={(e) => setPf((p) => ({ ...p, last: e.target.value }))} />
                  </div>
                </div>
                <div>
                  <label className="mb-1.5 block text-xs font-medium text-ink">Phone</label>
                  <input className={input} type="tel" autoComplete="tel" value={pf.phone} onChange={(e) => setPf((p) => ({ ...p, phone: e.target.value }))} />
                </div>
                <div>
                  <label className="mb-1.5 block text-xs font-medium text-ink">Studio name</label>
                  <input className={input} value={pf.studio} onChange={(e) => setPf((p) => ({ ...p, studio: e.target.value }))} />
                </div>
                <div>
                  <label className="mb-1.5 block text-xs font-medium text-ink">Your name as clients see it</label>
                  <input className={input} value={pf.display} onChange={(e) => setPf((p) => ({ ...p, display: e.target.value }))} />
                </div>
                {pfMsg && <p className={'text-sm ' + (pfMsg.ok ? 'text-emerald-700' : 'text-red-700')}>{pfMsg.text}</p>}
                <button type="submit" className={btn} disabled={pfBusy}>{pfBusy ? 'Saving…' : 'Save profile'}</button>
              </form>
            </Card>

            <Card title="How booking works" hint="From request to delivery, step by step.">
              <ol className="space-y-3">
                {[
                  'Your client finds your website or ad special.',
                  'They pick a session, a day, a time and a place, then send a request.',
                  'You get a notification. The request waits in Booking requests.',
                  'You choose: Accept, Suggest another time, or Decline.',
                  'If you accept, your client gets an email with one button. They do not need an app or an account.',
                  'They sign the contract, answer a few questions and pay the deposit.',
                  'You get a notification for each one. Once the deposit is paid, the session is booked.',
                  'Your client gets friendly reminders before the shoot, including one about the balance.',
                  'You do the shoot. When you mark it done, they get a thank-you email.',
                  'You edit and add the gallery. They get an email with a link and a PIN.',
                  'They can make a free account to keep everything in one place.',
                ].map((t, i) => (
                  <li key={i} className="flex items-start gap-3 text-sm text-ink">
                    <span className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-line text-xs font-semibold text-ink-soft">{i + 1}</span>
                    <span>{t}</span>
                  </li>
                ))}
              </ol>
            </Card>

            <Card title="Get the app" hint="Run your sessions from anywhere.">
              <a href={APP_STORE_URL} target="_blank" rel="noopener noreferrer" className="flex items-center justify-between rounded-xl border border-line px-4 py-3 text-sm text-ink transition hover:border-twilight">Camrhia on your iPhone<span className="text-ink-soft">›</span></a>
            </Card>

            <Card title="Help and extras" hint="Get answers, or earn by sharing Camrhia.">
              <div className="space-y-2">
                <a href="/help" className="flex items-center justify-between rounded-xl border border-line px-4 py-3 text-sm text-ink transition hover:border-twilight">Help<span className="text-ink-soft">›</span></a>
                <a href={isAff ? '/affiliate/dashboard' : '/affiliate/signup'} className="flex items-center justify-between rounded-xl border border-line px-4 py-3 text-sm text-ink transition hover:border-twilight">{isAff ? 'Affiliate dashboard' : 'Earn with Camrhia'}<span className="text-ink-soft">›</span></a>
              </div>
            </Card>

            <Card title="Account" hint="The email you sign in with.">
              <div>
                <label className="mb-1.5 block text-xs font-medium text-ink">Email</label>
                <input className={input + ' bg-blush-wash/40'} value={email} readOnly />
              </div>
            </Card>

            <Card title="Plan and billing" hint="Change your card, see invoices, or cancel anytime.">
              <button type="button" onClick={openBilling} disabled={billBusy} className={btnGhost}>{billBusy ? 'Opening…' : 'Manage or cancel my plan'}</button>
              {billMsg && <p className="mt-3 text-sm text-ink-soft">{billMsg}</p>}
              <p className="mt-3 text-xs text-ink-soft">Plans bought in the iPhone app are cancelled in iPhone Settings, under your name, then Subscriptions.</p>
            </Card>

            <Card title="Password">
              <form onSubmit={changePassword} className="space-y-4">
                <div>
                  <label className="mb-1.5 block text-xs font-medium text-ink">New password</label>
                  <input className={input} type="password" autoComplete="new-password" value={pw1} onChange={(e) => setPw1(e.target.value)} />
                </div>
                <div>
                  <label className="mb-1.5 block text-xs font-medium text-ink">Confirm new password</label>
                  <input className={input} type="password" autoComplete="new-password" value={pw2} onChange={(e) => setPw2(e.target.value)} />
                </div>
                {pwMsg && <p className={'text-sm ' + (pwMsg.ok ? 'text-emerald-700' : 'text-red-700')}>{pwMsg.text}</p>}
                <button type="submit" className={btn} disabled={pwBusy || !pw1}>{pwBusy ? 'Saving…' : 'Update password'}</button>
              </form>
            </Card>
          </div>
        )}
      </main>
    </div>
  )
}
