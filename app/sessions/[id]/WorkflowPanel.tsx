'use client'

import { useCallback, useEffect, useState } from 'react'
import Link from 'next/link'
import { supabase } from '@/lib/supabase'

type Run = {
  id: string
  step_key: string
  trigger_event: string
  status: 'scheduled' | 'processing' | 'sent' | 'skipped' | 'failed'
  scheduled_for: string
  sent_at: string | null
  subject: string
  error: string | null
}
type StepMeta = { key: string; label: string; trigger: string }

const btnPrimary = 'whitespace-nowrap rounded-full bg-[#8C6B3F] px-4 py-2 text-xs font-semibold text-white transition hover:bg-[#7A5C34] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#8C6B3F] disabled:opacity-50'
const btnGhost = 'whitespace-nowrap rounded-full border border-[#EADFD6] bg-white px-3 py-1.5 text-xs font-medium text-[#2A1F24] transition hover:border-[#8C6B3F] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#8C6B3F] disabled:opacity-50'

const fmtWhen = (iso: string | null) =>
  iso ? new Date(iso).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' }) : ''

export function WorkflowPanel({ weddingId }: { weddingId: string }) {
  const [runs, setRuns] = useState<Run[]>([])
  const [steps, setSteps] = useState<StepMeta[]>([])
  const [prepGuide, setPrepGuide] = useState('')
  const [prepOpen, setPrepOpen] = useState(false)
  const [needsMigration, setNeedsMigration] = useState(false)
  const [busy, setBusy] = useState<string | null>(null)
  const [msg, setMsg] = useState<string | null>(null)
  const [err, setErr] = useState<string | null>(null)

  const load = useCallback(async () => {
    const sb = supabase
    if (!sb) return
    const { data: sess } = await sb.auth.getSession()
    if (!sess.session) return
    const res = await fetch('/api/workflows?weddingId=' + encodeURIComponent(weddingId), {
      headers: { Authorization: 'Bearer ' + sess.session.access_token },
      cache: 'no-store',
    })
    const j = await res.json().catch(() => ({}))
    if (!res.ok) return
    setNeedsMigration(!!j.needsMigration)
    setRuns(j.runs ?? [])
    setSteps(j.steps ?? [])
    setPrepGuide(j.prepGuide ?? '')
  }, [weddingId])

  useEffect(() => { load() }, [load])

  async function post(body: Record<string, unknown>, key: string) {
    setBusy(key); setMsg(null); setErr(null)
    const { data: sess } = await supabase!.auth.getSession()
    const res = await fetch('/api/workflows', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + (sess.session?.access_token ?? '') },
      body: JSON.stringify(body),
    })
    const j = await res.json().catch(() => ({}))
    setBusy(null)
    if (!res.ok) { setErr(j.error || 'Could not update workflow.'); return false }
    await load()
    return true
  }

  const labelFor = (key: string) => steps.find((s) => s.key === key)?.label || key.replace(/_/g, ' ')

  return (
    <section className="rounded-2xl border border-line bg-card p-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="font-fraunces text-xl font-semibold text-ink">Automated workflow</h2>
          <p className="mt-0.5 text-sm text-ink-soft">Upcoming and sent client emails for this session.</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button type="button" onClick={() => setPrepOpen((v) => !v)} className={btnGhost}>
            {prepOpen ? 'Hide prep guide' : 'Edit prep guide'}
          </button>
          <button
            type="button"
            disabled={busy === 'schedule'}
            onClick={async () => {
              const ok = await post({ action: 'schedule', weddingId }, 'schedule')
              if (ok) setMsg('Workflow steps scheduled.')
            }}
            className={btnPrimary}
          >
            {busy === 'schedule' ? 'Scheduling…' : runs.length ? 'Refresh schedule' : 'Schedule workflow'}
          </button>
        </div>
      </div>

      {needsMigration && (
        <p className="mt-3 rounded-xl bg-paper px-3 py-2 text-xs text-ink-soft">
          Run <code className="font-mono [font-variant-numeric:slashed-zero]">phase-workflows.sql</code> in the Supabase SQL Editor to activate automatic workflow sending.
        </p>
      )}
      {err && <p className="mt-3 text-sm text-[#2A1F24] underline">{err}</p>}
      {msg && <p className="mt-3 text-sm text-sage">{msg}</p>}

      {prepOpen && (
        <div className="mt-4 rounded-xl border border-line bg-paper p-4">
          <label className="mb-1 block text-xs font-medium uppercase tracking-wider text-ink-soft">Session prep guide (shown in client portal)</label>
          <textarea
            rows={5}
            value={prepGuide}
            onChange={(e) => setPrepGuide(e.target.value)}
            className="w-full rounded-xl border border-line bg-white px-3 py-2 text-sm text-ink focus:border-[#8C6B3F] focus-visible:outline-2 focus-visible:outline-[#8C6B3F]"
          />
          <div className="mt-2 flex justify-end">
            <button
              type="button"
              disabled={busy === 'prep'}
              onClick={async () => {
                const ok = await post({ action: 'save_prep_guide', weddingId, prepGuide }, 'prep')
                if (ok) setMsg('Prep guide saved for this session.')
              }}
              className={btnPrimary}
            >
              {busy === 'prep' ? 'Saving…' : 'Save prep guide'}
            </button>
          </div>
        </div>
      )}

      {runs.length === 0 ? (
        <p className="mt-4 rounded-xl border border-dashed border-line px-4 py-5 text-center text-sm text-ink-soft">
          No steps scheduled yet. Click <strong>Schedule workflow</strong> or edit defaults in{' '}
          <Link href="/workflows" className="underline hover:text-ink">Workflows</Link>.
        </p>
      ) : (
        <ul className="mt-4 divide-y divide-line">
          {runs.map((r) => (
            <li key={r.id} className="flex flex-wrap items-center justify-between gap-3 py-3 text-sm">
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-medium text-ink">{labelFor(r.step_key)}</span>
                  <span className={
                    'rounded-full px-2.5 py-0.5 text-xs font-medium capitalize ' +
                    (r.status === 'sent'
                      ? 'bg-[#5E7F5A]/15 text-[#2A1F24]'
                      : r.status === 'scheduled'
                        ? 'bg-[#8C6B3F]/15 text-[#2A1F24]'
                        : 'bg-black/5 text-ink-soft')
                  }>
                    {r.status}
                  </span>
                </div>
                <p className="mt-0.5 text-xs text-ink-soft">
                  {r.status === 'sent' ? 'Sent ' + fmtWhen(r.sent_at) : 'Scheduled for ' + fmtWhen(r.scheduled_for)}
                  {r.error ? ' · ' + r.error : ''}
                </p>
              </div>
              {r.status !== 'sent' && (
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    disabled={busy === r.id}
                    onClick={async () => {
                      const ok = await post({ action: 'send_now', runId: r.id }, r.id)
                      if (ok) setMsg('Sent ' + labelFor(r.step_key) + '.')
                    }}
                    className={btnGhost}
                  >
                    Send now
                  </button>
                  <button
                    type="button"
                    disabled={busy === r.id + '-s'}
                    onClick={() => void post({ action: 'toggle_run', runId: r.id, skip: r.status !== 'skipped' }, r.id + '-s')}
                    className="whitespace-nowrap text-xs text-ink-soft underline hover:text-ink"
                  >
                    {r.status === 'skipped' ? 'Turn back on' : 'Skip'}
                  </button>
                </div>
              )}
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}
