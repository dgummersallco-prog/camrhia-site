'use client'

import { useCallback, useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'
import { supabase } from '@/lib/supabase'
import { DashboardHeader } from '@/app/components/DashboardHeader'
import { PageHeader } from '@/app/components/PageHeader'
import { DEFAULT_REBOOKING_SETTINGS, type RebookingSettings } from '@/lib/rebookingDefaults'

type PastClient = { weddingId: string; name: string; email: string; sessionType: string; weddingDate: string | null; delivered: boolean }
type LogRow = { id: string; client_email: string; kind: string; ref_key: string; sent_at: string }

const btnPrimary = 'whitespace-nowrap rounded-full bg-[#8C6B3F] px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-[#7A5C34] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#8C6B3F] disabled:opacity-50'
const inputCls = 'w-full rounded-xl border border-[#EADFD6] bg-[#FBF6F0] px-4 py-2.5 text-sm text-[#2A1F24] focus:border-[#8C6B3F] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#8C6B3F]'

export default function RebookingPage() {
  const router = useRouter()
  const [settings, setSettings] = useState<RebookingSettings>(DEFAULT_REBOOKING_SETTINGS)
  const [clients, setClients] = useState<PastClient[]>([])
  const [logs, setLogs] = useState<LogRow[]>([])
  const [selected, setSelected] = useState<string[]>([])
  const [inviteKind, setInviteKind] = useState<'mini_invite' | 'holiday_invite'>('mini_invite')
  const [bookingLink, setBookingLink] = useState('')
  const [needsMigration, setNeedsMigration] = useState(false)
  const [loading, setLoading] = useState(true)
  const [busy, setBusy] = useState<string | null>(null)
  const [msg, setMsg] = useState<string | null>(null)
  const [err, setErr] = useState<string | null>(null)

  const load = useCallback(async () => {
    const sb = supabase
    if (!sb) return
    const { data: sess } = await sb.auth.getSession()
    if (!sess.session) { router.replace('/login?next=/rebooking'); return }
    const res = await fetch('/api/rebooking', {
      headers: { Authorization: 'Bearer ' + sess.session.access_token },
      cache: 'no-store',
    })
    const j = await res.json().catch(() => ({}))
    if (!res.ok) { setErr(j.error || 'Could not load rebooking.'); setLoading(false); return }
    setNeedsMigration(!!j.needsMigration)
    if (j.settings) setSettings({ ...DEFAULT_REBOOKING_SETTINGS, ...j.settings })
    const list: PastClient[] = j.clients ?? []
    setClients(list)
    setSelected(list.map((c) => c.weddingId))
    setLogs(j.logs ?? [])
    setLoading(false)
  }, [router])

  useEffect(() => { load() }, [load])

  async function save() {
    setBusy('save'); setErr(null); setMsg(null)
    const { data: sess } = await supabase!.auth.getSession()
    const res = await fetch('/api/rebooking', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + (sess.session?.access_token ?? '') },
      body: JSON.stringify({ action: 'save_settings', settings }),
    })
    const j = await res.json().catch(() => ({}))
    setBusy(null)
    if (!res.ok) { setErr(j.error || 'Could not save settings.'); return }
    setMsg('Rebooking settings saved.')
  }

  async function sendInvites() {
    if (!selected.length) { setErr('Pick at least one past client.'); return }
    setBusy('send'); setErr(null); setMsg(null)
    const { data: sess } = await supabase!.auth.getSession()
    const res = await fetch('/api/rebooking', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + (sess.session?.access_token ?? '') },
      body: JSON.stringify({
        action: 'send_invites',
        kind: inviteKind,
        weddingIds: selected,
        bookingLink: bookingLink.trim() || undefined,
      }),
    })
    const j = await res.json().catch(() => ({}))
    setBusy(null)
    if (!res.ok) { setErr(j.error || 'Could not send invites.'); return }
    setMsg(`Sent ${j.sent} invite${j.sent === 1 ? '' : 's'}${j.skipped ? ` (${j.skipped} skipped)` : ''}.`)
    load()
  }

  function toggleClient(id: string) {
    setSelected((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]))
  }

  return (
    <div className="min-h-[100svh] overflow-x-clip bg-[#FBF6F0]">
      <DashboardHeader active="rebooking" />
      <main className="mx-auto w-full max-w-6xl px-6 py-8">
        <PageHeader eyebrow="Website & Marketing" title="Rebooking &amp; referrals" sub="Turn one session into repeat bookings and warm referrals — automatically after delivery, every year, and for mini or holiday dates."><button type="button" onClick={save} disabled={busy === 'save'} className={btnPrimary}>{busy === 'save' ? 'Saving…' : 'Save settings'}</button></PageHeader>

        {needsMigration && (
          <div className="mb-6 rounded-2xl border border-[#8C6B3F]/40 bg-[#FFFCF8] p-4 text-sm text-[#2A1F24]">
            Run <code className="rounded bg-[#FBF6F0] px-1.5 py-0.5 font-mono text-xs [font-variant-numeric:slashed-zero]">phase-workflows.sql</code> in the Supabase SQL Editor to enable automatic rebooking emails and history tracking.
          </div>
        )}

        {err && <div className="mb-4 rounded-xl border border-[#8C6B3F]/40 bg-[#FFFCF8] px-4 py-3 text-sm text-[#2A1F24]">{err}</div>}
        {msg && <div className="mb-4 rounded-xl border border-[#5E7F5A]/40 bg-[#FFFCF8] px-4 py-3 text-sm text-[#2A1F24]">{msg}</div>}

        {loading ? (
          <div className="rounded-2xl border border-[#EADFD6] bg-[#FFFCF8] p-8 text-center text-sm text-[#6F5E64]">Loading rebooking…</div>
        ) : (
          <div className="space-y-6">
            {/* 1. Review & Referral */}
            <section className="rounded-2xl border border-[#EADFD6] bg-[#FFFCF8] p-5">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 className="font-fraunces text-xl font-semibold text-[#2A1F24]">Review &amp; referral request</h2>
                  <p className="text-sm text-[#6F5E64]">Automatically asks happy clients for a review and referral after delivery.</p>
                </div>
                <button
                  type="button"
                  role="switch"
                  aria-checked={settings.review_referral_enabled}
                  onClick={() => setSettings((s) => ({ ...s, review_referral_enabled: !s.review_referral_enabled }))}
                  className={'whitespace-nowrap rounded-full px-4 py-1.5 text-xs font-semibold ' + (settings.review_referral_enabled ? 'bg-[#8C6B3F] text-white' : 'border border-[#EADFD6] bg-[#FBF6F0] text-[#6F5E64]')}
                >
                  {settings.review_referral_enabled ? 'On' : 'Off'}
                </button>
              </div>
              {settings.review_referral_enabled && (
                <div className="mt-4 space-y-3 border-t border-[#EADFD6] pt-4">
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                    <div>
                      <label className="mb-1 block text-xs font-medium uppercase tracking-wider text-[#6F5E64]">Days after delivery</label>
                      <input type="number" min={1} max={30} value={settings.review_referral_days} onChange={(e) => setSettings((s) => ({ ...s, review_referral_days: Math.max(1, Number(e.target.value) || 3) }))} className={inputCls} />
                    </div>
                    <div className="sm:col-span-2">
                      <label className="mb-1 block text-xs font-medium uppercase tracking-wider text-[#6F5E64]">Subject</label>
                      <input value={settings.review_referral_subject} onChange={(e) => setSettings((s) => ({ ...s, review_referral_subject: e.target.value }))} className={inputCls} />
                    </div>
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-medium uppercase tracking-wider text-[#6F5E64]">Message</label>
                    <textarea rows={4} value={settings.review_referral_body} onChange={(e) => setSettings((s) => ({ ...s, review_referral_body: e.target.value }))} className={inputCls} />
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-medium uppercase tracking-wider text-[#6F5E64]">Optional referral thank-you note</label>
                    <input value={settings.referral_reward_text} onChange={(e) => setSettings((s) => ({ ...s, referral_reward_text: e.target.value }))} placeholder="Example: Send a friend and you both get $50 off your next session." className={inputCls} />
                  </div>
                </div>
              )}
            </section>

            {/* 2. Annual session invite */}
            <section className="rounded-2xl border border-[#EADFD6] bg-[#FFFCF8] p-5">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 className="font-fraunces text-xl font-semibold text-[#2A1F24]">Annual session anniversary invite</h2>
                  <p className="text-sm text-[#6F5E64]">Invites past clients back around the same time next year.</p>
                </div>
                <button
                  type="button"
                  role="switch"
                  aria-checked={settings.anniversary_enabled}
                  onClick={() => setSettings((s) => ({ ...s, anniversary_enabled: !s.anniversary_enabled }))}
                  className={'whitespace-nowrap rounded-full px-4 py-1.5 text-xs font-semibold ' + (settings.anniversary_enabled ? 'bg-[#8C6B3F] text-white' : 'border border-[#EADFD6] bg-[#FBF6F0] text-[#6F5E64]')}
                >
                  {settings.anniversary_enabled ? 'On' : 'Off'}
                </button>
              </div>
              {settings.anniversary_enabled && (
                <div className="mt-4 space-y-3 border-t border-[#EADFD6] pt-4">
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                    <div>
                      <label className="mb-1 block text-xs font-medium uppercase tracking-wider text-[#6F5E64]">Days before anniversary</label>
                      <input type="number" min={0} max={90} value={settings.anniversary_days_before} onChange={(e) => setSettings((s) => ({ ...s, anniversary_days_before: Math.max(0, Number(e.target.value) || 0) }))} className={inputCls} />
                    </div>
                    <div className="sm:col-span-2">
                      <label className="mb-1 block text-xs font-medium uppercase tracking-wider text-[#6F5E64]">Subject</label>
                      <input value={settings.anniversary_subject} onChange={(e) => setSettings((s) => ({ ...s, anniversary_subject: e.target.value }))} className={inputCls} />
                    </div>
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-medium uppercase tracking-wider text-[#6F5E64]">Message</label>
                    <textarea rows={4} value={settings.anniversary_body} onChange={(e) => setSettings((s) => ({ ...s, anniversary_body: e.target.value }))} className={inputCls} />
                  </div>
                </div>
              )}
            </section>

            {/* 3. Mini & Holiday session invites */}
            <section className="rounded-2xl border border-[#EADFD6] bg-[#FFFCF8] p-5">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 className="font-fraunces text-xl font-semibold text-[#2A1F24]">Invite past clients to mini or holiday sessions</h2>
                  <p className="text-sm text-[#6F5E64]">Give returning clients first pick before you open dates publicly.</p>
                </div>
                <div className="inline-flex items-center gap-1 rounded-full border border-[#EADFD6] bg-[#FBF6F0] p-1">
                  {([['mini_invite', 'Mini-sessions'], ['holiday_invite', 'Holiday sessions']] as const).map(([k, lbl]) => (
                    <button
                      key={k}
                      type="button"
                      onClick={() => setInviteKind(k)}
                      className={'whitespace-nowrap rounded-full px-3 py-1.5 text-xs font-semibold transition ' + (inviteKind === k ? 'bg-[#8C6B3F] text-white' : 'text-[#6F5E64]')}
                    >
                      {lbl}
                    </button>
                  ))}
                </div>
              </div>

              <div className="mt-4 space-y-3 border-t border-[#EADFD6] pt-4">
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div>
                    <label className="mb-1 block text-xs font-medium uppercase tracking-wider text-[#6F5E64]">Subject</label>
                    <input
                      value={inviteKind === 'holiday_invite' ? settings.holiday_invite_subject : settings.mini_invite_subject}
                      onChange={(e) => setSettings((s) => ({ ...s, ...(inviteKind === 'holiday_invite' ? { holiday_invite_subject: e.target.value } : { mini_invite_subject: e.target.value }) }))}
                      className={inputCls}
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-medium uppercase tracking-wider text-[#6F5E64]">Booking link (optional)</label>
                    <input value={bookingLink} onChange={(e) => setBookingLink(e.target.value)} placeholder="Defaults to your Camrhia site" className={inputCls} />
                  </div>
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium uppercase tracking-wider text-[#6F5E64]">Message</label>
                  <textarea
                    rows={4}
                    value={inviteKind === 'holiday_invite' ? settings.holiday_invite_body : settings.mini_invite_body}
                    onChange={(e) => setSettings((s) => ({ ...s, ...(inviteKind === 'holiday_invite' ? { holiday_invite_body: e.target.value } : { mini_invite_body: e.target.value }) }))}
                    className={inputCls}
                  />
                </div>

                <div>
                  <div className="mb-2 flex items-center justify-between">
                    <p className="text-xs font-medium uppercase tracking-wider text-[#6F5E64]">Past clients ({selected.length} of {clients.length} selected)</p>
                    <button
                      type="button"
                      onClick={() => setSelected(selected.length === clients.length ? [] : clients.map((c) => c.weddingId))}
                      className="text-xs font-medium text-[#8C6B3F] underline"
                    >
                      {selected.length === clients.length ? 'Clear all' : 'Select all'}
                    </button>
                  </div>
                  {clients.length === 0 ? (
                    <p className="rounded-xl border border-dashed border-[#EADFD6] py-5 text-center text-sm text-[#6F5E64]">No past clients with emails yet.</p>
                  ) : (
                    <div className="grid max-h-60 grid-cols-1 gap-2 overflow-y-auto sm:grid-cols-2 lg:grid-cols-3">
                      {clients.map((c) => (
                        <label key={c.weddingId} className="flex cursor-pointer items-center gap-2.5 rounded-xl border border-[#EADFD6] bg-[#FBF6F0] px-3 py-2 text-sm">
                          <input type="checkbox" checked={selected.includes(c.weddingId)} onChange={() => toggleClient(c.weddingId)} className="h-4 w-4 accent-[#8C6B3F]" />
                          <span className="min-w-0 truncate text-[#2A1F24]">{c.name}</span>
                        </label>
                      ))}
                    </div>
                  )}
                </div>

                <div className="flex justify-end pt-2">
                  <button type="button" onClick={sendInvites} disabled={busy === 'send' || !selected.length} className={btnPrimary}>
                    {busy === 'send' ? 'Sending…' : `Send to ${selected.length} client${selected.length === 1 ? '' : 's'}`}
                  </button>
                </div>
              </div>
            </section>

            {/* Recent history */}
            {logs.length > 0 && (
              <section className="rounded-2xl border border-[#EADFD6] bg-[#FFFCF8] p-5">
                <h2 className="font-fraunces text-lg font-semibold text-[#2A1F24]">Recent invites sent</h2>
                <ul className="mt-3 divide-y divide-[#EADFD6] text-sm">
                  {logs.slice(0, 15).map((l) => (
                    <li key={l.id} className="flex flex-wrap items-center justify-between gap-2 py-2">
                      <span className="text-[#2A1F24]">{l.client_email}</span>
                      <span className="text-xs text-[#6F5E64]">{l.kind.replace(/_/g, ' ')} · {new Date(l.sent_at).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })}</span>
                    </li>
                  ))}
                </ul>
              </section>
            )}
          </div>
        )}
      </main>
    </div>
  )
}
