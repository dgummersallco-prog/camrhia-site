'use client'

import { useCallback, useEffect, useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { supabase } from '@/lib/supabase'
import { DashboardHeader } from '@/app/components/DashboardHeader'
import { PageHeader } from '@/app/components/PageHeader'
import { PIPELINE_STAGES, DEFAULT_PIPELINE_SETTINGS, type PipelineSettings, type PipelineStage } from '@/lib/pipelineDefaults'

type Item = {
  id: string
  name: string
  email: string | null
  sessionType: string
  weddingDate: string | null
  packageName: string | null
  value: number
  createdAt: string
  stage: PipelineStage
  responseTime: string | null
  proposal: {
    id: string
    number: number
    title: string | null
    token: string
    status: string
    sentAt: string | null
    viewedAt: string | null
    viewCount: number
    followupSentAt: string | null
    followupStatus: 'none' | 'sent' | 'skipped' | 'scheduled' | 'off'
    followupDueAt: string | null
  } | null
}

const btnPrimary = 'whitespace-nowrap rounded-full bg-[#8C6B3F] px-4 py-2 text-sm font-semibold text-white transition hover:bg-[#7A5C34] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#8C6B3F] disabled:opacity-50'
const btnGhost = 'whitespace-nowrap rounded-full border border-[#EADFD6] bg-[#FFFCF8] px-4 py-2 text-sm font-medium text-[#2A1F24] transition hover:border-[#8C6B3F] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#8C6B3F] disabled:opacity-50'
const inputCls = 'w-full rounded-xl border border-[#EADFD6] bg-[#FBF6F0] px-4 py-2.5 text-sm text-[#2A1F24] focus:border-[#8C6B3F] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#8C6B3F]'

const fmtShort = (iso: string | null) =>
  iso ? new Date(iso).toLocaleDateString('en-US', { month: 'short', day: 'numeric' }) : ''

export default function PipelinePage() {
  const router = useRouter()
  const [view, setView] = useState<'board' | 'list'>('board')
  const [items, setItems] = useState<Item[]>([])
  const [stats, setStats] = useState({ total: 0, avgResponseHrs: null as number | null, booked: 0, awaitingFollowup: 0 })
  const [settings, setSettings] = useState<PipelineSettings>(DEFAULT_PIPELINE_SETTINGS)
  const [settingsOpen, setSettingsOpen] = useState(false)
  const [needsMigration, setNeedsMigration] = useState(false)
  const [loading, setLoading] = useState(true)
  const [busy, setBusy] = useState<string | null>(null)
  const [msg, setMsg] = useState<string | null>(null)
  const [err, setErr] = useState<string | null>(null)

  const load = useCallback(async () => {
    const sb = supabase
    if (!sb) return
    const { data: sess } = await sb.auth.getSession()
    if (!sess.session) { router.replace('/login?next=/pipeline'); return }
    const res = await fetch('/api/pipeline', {
      headers: { Authorization: 'Bearer ' + sess.session.access_token },
      cache: 'no-store',
    })
    const j = await res.json().catch(() => ({}))
    if (!res.ok) { setErr(j.error || 'Could not load pipeline.'); setLoading(false); return }
    setNeedsMigration(!!j.needsMigration)
    setItems(j.items ?? [])
    setStats(j.stats ?? { total: 0, avgResponseHrs: null, booked: 0, awaitingFollowup: 0 })
    if (j.settings) setSettings(j.settings)
    setLoading(false)
  }, [router])

  useEffect(() => { load() }, [load])

  async function api(body: unknown) {
    const { data: sess } = await supabase!.auth.getSession()
    const res = await fetch('/api/pipeline', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + (sess.session?.access_token ?? '') },
      body: JSON.stringify(body),
    })
    const j = await res.json().catch(() => ({}))
    return { ok: res.ok, j }
  }

  async function moveStage(weddingId: string, stage: PipelineStage) {
    setBusy(weddingId); setErr(null); setMsg(null)
    const { ok, j } = await api({ action: 'move_stage', weddingId, stage })
    setBusy(null)
    if (!ok) { setErr(j.error || 'Could not move stage.'); return }
    setItems((prev) => prev.map((it) => (it.id === weddingId ? { ...it, stage } : it)))
  }

  async function sendFollowup(proposalId: string) {
    setBusy(proposalId); setErr(null); setMsg(null)
    const { ok, j } = await api({ action: 'send_followup', proposalId })
    setBusy(null)
    if (!ok) { setErr(j.error || 'Could not send follow-up.'); return }
    setMsg('Follow-up sent to client.')
    load()
  }

  async function saveSettings() {
    setBusy('settings'); setErr(null); setMsg(null)
    const { ok, j } = await api({ action: 'save_settings', ...settings })
    setBusy(null)
    if (!ok) { setErr(j.error || 'Could not save settings.'); return }
    setMsg('Automatic follow-up settings saved.')
    setSettingsOpen(false)
  }

  function followupLabel(it: Item): string | null {
    const f = it.proposal?.followupStatus
    if (!f || f === 'none') return null
    if (f === 'sent') return 'Follow-up sent ' + fmtShort(it.proposal?.followupSentAt ?? null)
    if (f === 'scheduled') return 'Auto follow-up queued ' + fmtShort(it.proposal?.followupDueAt ?? null)
    if (f === 'off') return 'Auto follow-up paused'
    return 'Follow-up skipped'
  }

  return (
    <div className="min-h-[100svh] overflow-x-clip bg-[#FBF6F0]">
      <DashboardHeader active="pipeline" />
      <main className="mx-auto w-full max-w-6xl px-6 py-8">
        <PageHeader eyebrow="Clients & Bookings" title="Lead pipeline" sub="Track every inquiry from first message to booked session, with automatic gentle follow-ups when a proposal goes quiet.">
            <div className="flex flex-wrap items-center gap-2">
              <button type="button" onClick={() => setSettingsOpen((v) => !v)} className={btnGhost}>
                {settings.auto_followup_enabled ? `Auto follow-up: ${settings.followup_days}d` : 'Auto follow-up: Off'}
              </button>
              <Link href="/proposals" className={btnPrimary}>New proposal</Link>
            </div>
          </PageHeader>

        {needsMigration && (
          <div className="mb-6 rounded-2xl border border-[#8C6B3F]/40 bg-[#FFFCF8] p-4 text-sm text-[#2A1F24]">
            Showing your live inquiries and proposals. Run <code className="rounded bg-[#FBF6F0] px-1.5 py-0.5 font-mono text-xs [font-variant-numeric:slashed-zero]">phase-workflows.sql</code> in the Supabase SQL Editor to enable view tracking, manual stage moves, and automatic follow-ups.
          </div>
        )}

        <div className="mb-6 grid grid-cols-2 gap-3 sm:grid-cols-4">
          <div className="rounded-2xl border border-[#EADFD6] bg-[#FFFCF8] p-4">
            <p className="text-xs font-medium uppercase tracking-wider text-[#6F5E64]">Total leads</p>
            <p className="mt-1 font-fraunces text-2xl font-semibold text-[#2A1F24]">{stats.total}</p>
          </div>
          <div className="rounded-2xl border border-[#EADFD6] bg-[#FFFCF8] p-4">
            <p className="text-xs font-medium uppercase tracking-wider text-[#6F5E64]">Booked</p>
            <p className="mt-1 font-fraunces text-2xl font-semibold text-[#2A1F24]">{stats.booked}</p>
          </div>
          <div className="rounded-2xl border border-[#EADFD6] bg-[#FFFCF8] p-4">
            <p className="text-xs font-medium uppercase tracking-wider text-[#6F5E64]">Avg response</p>
            <p className="mt-1 font-fraunces text-2xl font-semibold text-[#2A1F24]">
              {stats.avgResponseHrs === null ? '—' : stats.avgResponseHrs < 1 ? '< 1 hr' : stats.avgResponseHrs + ' hrs'}
            </p>
          </div>
          <div className="rounded-2xl border border-[#EADFD6] bg-[#FFFCF8] p-4">
            <p className="text-xs font-medium uppercase tracking-wider text-[#6F5E64]">Queued follow-ups</p>
            <p className="mt-1 font-fraunces text-2xl font-semibold text-[#2A1F24]">{stats.awaitingFollowup}</p>
          </div>
        </div>

        {settingsOpen && (
          <section className="mb-6 rounded-2xl border border-[#EADFD6] bg-[#FFFCF8] p-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="font-fraunces text-xl font-semibold text-[#2A1F24]">Automatic proposal follow-up</h2>
                <p className="text-sm text-[#6F5E64]">Sends one gentle nudge if a proposal goes unopened or unsigned.</p>
              </div>
              <button
                type="button"
                role="switch"
                aria-checked={settings.auto_followup_enabled}
                onClick={() => setSettings((s) => ({ ...s, auto_followup_enabled: !s.auto_followup_enabled }))}
                className={'whitespace-nowrap rounded-full px-4 py-1.5 text-xs font-semibold ' + (settings.auto_followup_enabled ? 'bg-[#8C6B3F] text-white' : 'border border-[#EADFD6] bg-[#FBF6F0] text-[#6F5E64]')}
              >
                {settings.auto_followup_enabled ? 'On' : 'Off'}
              </button>
            </div>
            <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-xs font-medium uppercase tracking-wider text-[#6F5E64]">Wait days before follow-up</label>
                <input
                  type="number"
                  min={1}
                  max={30}
                  value={settings.followup_days}
                  onChange={(e) => setSettings((s) => ({ ...s, followup_days: Math.max(1, Number(e.target.value) || 2) }))}
                  className={inputCls}
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium uppercase tracking-wider text-[#6F5E64]">Subject</label>
                <input value={settings.followup_subject} onChange={(e) => setSettings((s) => ({ ...s, followup_subject: e.target.value }))} className={inputCls} />
              </div>
            </div>
            <div className="mt-3">
              <label className="mb-1 block text-xs font-medium uppercase tracking-wider text-[#6F5E64]">Message</label>
              <textarea rows={4} value={settings.followup_body} onChange={(e) => setSettings((s) => ({ ...s, followup_body: e.target.value }))} className={inputCls} />
            </div>
            <div className="mt-4 flex justify-end gap-2">
              <button type="button" onClick={() => setSettingsOpen(false)} className={btnGhost}>Cancel</button>
              <button type="button" onClick={saveSettings} disabled={busy === 'settings'} className={btnPrimary}>
                {busy === 'settings' ? 'Saving…' : 'Save follow-up settings'}
              </button>
            </div>
          </section>
        )}

        <div className="mb-5 flex items-center justify-between gap-3">
          <div className="inline-flex items-center gap-1 rounded-full border border-[#EADFD6] bg-white/80 p-1">
            {(['board', 'list'] as const).map((v) => (
              <button
                key={v}
                type="button"
                onClick={() => setView(v)}
                className={'whitespace-nowrap rounded-full px-4 py-1.5 text-sm font-medium capitalize transition focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#8C6B3F] ' + (view === v ? 'bg-twilight text-white' : 'text-[#6F5E64] hover:text-[#2A1F24]')}
              >
                {v}
              </button>
            ))}
          </div>
          <Link href="/requests" className="whitespace-nowrap text-sm font-medium text-[#6F5E64] underline hover:text-[#2A1F24]">Open booking requests</Link>
        </div>

        {err && <div className="mb-4 rounded-xl border border-[#8C6B3F]/40 bg-[#FFFCF8] px-4 py-3 text-sm text-[#2A1F24]">{err}</div>}
        {msg && <div className="mb-4 rounded-xl border border-[#5E7F5A]/40 bg-[#FFFCF8] px-4 py-3 text-sm text-[#2A1F24]">{msg}</div>}

        {loading ? (
          <div className="rounded-2xl border border-[#EADFD6] bg-[#FFFCF8] p-8 text-center text-sm text-[#6F5E64]">Loading pipeline…</div>
        ) : view === 'board' ? (
          <div className="overflow-x-auto pb-2 [scrollbar-width:thin]">
            <div className="grid min-w-[960px] grid-cols-5 gap-3">
              {PIPELINE_STAGES.map((st) => {
                const col = items.filter((i) => i.stage === st.key)
                return (
                  <div key={st.key} className="flex min-w-0 flex-col rounded-2xl border border-[#EADFD6] bg-white/60 p-3">
                    <div className="mb-3 flex items-center justify-between px-1">
                      <h2 className="font-fraunces text-base font-semibold text-[#2A1F24]">{st.label}</h2>
                      <span className="rounded-full bg-[#EADFD6]/70 px-2 py-0.5 text-xs font-medium text-[#2A1F24]">{col.length}</span>
                    </div>
                    <div className="space-y-2.5">
                      {col.length === 0 ? (
                        <p className="rounded-xl border border-dashed border-[#EADFD6] px-3 py-4 text-center text-xs text-[#6F5E64]">{st.hint}</p>
                      ) : (
                        col.map((it) => {
                          const fl = followupLabel(it)
                          return (
                            <article key={it.id} className="rounded-xl border border-[#EADFD6] bg-[#FFFCF8] p-3 shadow-xs">
                              <Link href={'/sessions/' + it.id} className="block font-medium text-[#2A1F24] hover:underline">{it.name}</Link>
                              <p className="mt-0.5 text-xs capitalize text-[#6F5E64]">
                                {it.sessionType.replace(/_/g, ' ')}{it.weddingDate ? ' · ' + it.weddingDate : ''}
                              </p>
                              {it.responseTime && (
                                <p className="mt-1.5 text-xs text-[#6F5E64]">Response: <span className="font-medium text-[#2A1F24]">{it.responseTime}</span></p>
                              )}
                              {it.proposal && (
                                <p className="mt-1 text-xs text-[#6F5E64]">
                                  Proposal #{it.proposal.number}
                                  {it.proposal.viewedAt ? ` · Viewed (${it.proposal.viewCount}×)` : it.proposal.sentAt ? ' · Sent' : ''}
                                </p>
                              )}
                              {fl && <p className="mt-1 text-xs font-medium text-[#8C6B3F]">{fl}</p>}
                              <div className="mt-2.5 flex flex-col gap-1.5">
                                <select
                                  aria-label={'Move ' + it.name + ' stage'}
                                  value={it.stage}
                                  disabled={busy === it.id}
                                  onChange={(e) => moveStage(it.id, e.target.value as PipelineStage)}
                                  className="w-full rounded-lg border border-[#EADFD6] bg-[#FBF6F0] px-2 py-1 text-xs text-[#2A1F24] focus:border-[#8C6B3F] focus-visible:outline-2 focus-visible:outline-[#8C6B3F]"
                                >
                                  {PIPELINE_STAGES.map((o) => <option key={o.key} value={o.key}>{o.label}</option>)}
                                </select>
                                {it.proposal && (it.stage === 'proposal_sent' || it.stage === 'viewed') && (
                                  <button
                                    type="button"
                                    disabled={busy === it.proposal.id}
                                    onClick={() => sendFollowup(it.proposal!.id)}
                                    className="w-full whitespace-nowrap rounded-lg border border-[#EADFD6] px-2 py-1 text-xs font-medium text-[#2A1F24] transition hover:border-[#8C6B3F]"
                                  >
                                    {busy === it.proposal.id ? 'Sending…' : 'Send follow-up'}
                                  </button>
                                )}
                              </div>
                            </article>
                          )
                        })
                      )}
                    </div>
                  </div>
                )
              })}
            </div>
          </div>
        ) : (
          <div className="overflow-x-auto rounded-2xl border border-[#EADFD6] bg-[#FFFCF8]">
            <table className="w-full min-w-[700px] text-left text-sm">
              <thead className="border-b border-[#EADFD6] bg-[#FBF6F0] text-xs font-medium uppercase tracking-wider text-[#6F5E64]">
                <tr>
                  <th className="px-4 py-3">Client</th>
                  <th className="px-4 py-3">Stage</th>
                  <th className="px-4 py-3">Response time</th>
                  <th className="px-4 py-3">Proposal</th>
                  <th className="px-4 py-3">Follow-up</th>
                  <th className="px-4 py-3 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EADFD6]">
                {items.map((it) => (
                  <tr key={it.id}>
                    <td className="px-4 py-3">
                      <Link href={'/sessions/' + it.id} className="font-medium text-[#2A1F24] hover:underline">{it.name}</Link>
                      <div className="text-xs capitalize text-[#6F5E64]">{it.sessionType.replace(/_/g, ' ')}{it.weddingDate ? ' · ' + it.weddingDate : ''}</div>
                    </td>
                    <td className="px-4 py-3">
                      <select
                        value={it.stage}
                        onChange={(e) => moveStage(it.id, e.target.value as PipelineStage)}
                        className="rounded-lg border border-[#EADFD6] bg-[#FBF6F0] px-2.5 py-1 text-xs text-[#2A1F24] focus:border-[#8C6B3F] focus-visible:outline-2 focus-visible:outline-[#8C6B3F]"
                      >
                        {PIPELINE_STAGES.map((o) => <option key={o.key} value={o.key}>{o.label}</option>)}
                      </select>
                    </td>
                    <td className="px-4 py-3 text-xs text-[#6F5E64]">{it.responseTime || 'Pending'}</td>
                    <td className="px-4 py-3 text-xs text-[#6F5E64]">
                      {it.proposal ? `#${it.proposal.number} · ${it.proposal.viewedAt ? 'Viewed (' + it.proposal.viewCount + '×)' : it.proposal.status}` : '—'}
                    </td>
                    <td className="px-4 py-3 text-xs text-[#8C6B3F]">{followupLabel(it) || '—'}</td>
                    <td className="px-4 py-3 text-right">
                      {it.proposal && (it.stage === 'proposal_sent' || it.stage === 'viewed') ? (
                        <button type="button" onClick={() => sendFollowup(it.proposal!.id)} disabled={busy === it.proposal.id} className={btnGhost}>
                          Send follow-up
                        </button>
                      ) : (
                        <Link href={'/proposals?session=' + it.id} className="whitespace-nowrap text-xs font-medium text-[#8C6B3F] underline">Open</Link>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </main>
    </div>
  )
}
