'use client'

import { useCallback, useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'
import { supabase } from '@/lib/supabase'
import { DashboardHeader } from '@/app/components/DashboardHeader'
import { PageHeader } from '@/app/components/PageHeader'
import { WORKFLOW_FIELDS, clientWord } from '@/lib/workflowDefaults'

type Step = {
  step_key: string
  label: string
  description: string
  trigger: string
  offsetLabel: string
  enabled: boolean
  offset_days: number
  subject: string
  body: string
  isCustom: boolean
}
type SType = { key: string; label: string }

const btnPrimary = 'whitespace-nowrap rounded-full bg-[#8C6B3F] px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-[#7A5C34] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#8C6B3F] disabled:opacity-50'
const inputCls = 'w-full rounded-xl border border-[#EADFD6] bg-[#FBF6F0] px-4 py-2.5 text-sm text-[#2A1F24] focus:border-[#8C6B3F] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#8C6B3F]'

export default function WorkflowsPage() {
  const router = useRouter()
  const [sessionType, setSessionType] = useState('family')
  const [sessionTypes, setSessionTypes] = useState<SType[]>([])
  const [steps, setSteps] = useState<Step[]>([])
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [needsMigration, setNeedsMigration] = useState(false)
  const [msg, setMsg] = useState<string | null>(null)
  const [err, setErr] = useState<string | null>(null)

  const load = useCallback(async (type: string) => {
    const sb = supabase
    if (!sb) return
    setLoading(true)
    setErr(null)
    const { data: sess } = await sb.auth.getSession()
    if (!sess.session) { router.replace('/login?next=/workflows'); return }
    const res = await fetch('/api/workflows?sessionType=' + encodeURIComponent(type), {
      headers: { Authorization: 'Bearer ' + sess.session.access_token },
      cache: 'no-store',
    })
    const j = await res.json().catch(() => ({}))
    if (!res.ok) { setErr(j.error || 'Could not load workflows.'); setLoading(false); return }
    setNeedsMigration(!!j.needsMigration)
    setSessionTypes(j.sessionTypes ?? [])
    setSteps(j.steps ?? [])
    setLoading(false)
  }, [router])

  useEffect(() => { load(sessionType) }, [load, sessionType])

  function updateStep(key: string, patch: Partial<Step>) {
    setSteps((prev) => prev.map((s) => (s.step_key === key ? { ...s, ...patch } : s)))
  }

  async function save() {
    const sb = supabase
    if (!sb) return
    setSaving(true)
    setMsg(null)
    setErr(null)
    const { data: sess } = await sb.auth.getSession()
    if (!sess.session) return
    const res = await fetch('/api/workflows', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + sess.session.access_token },
      body: JSON.stringify({ action: 'save_template', sessionType, steps }),
    })
    const j = await res.json().catch(() => ({}))
    setSaving(false)
    if (!res.ok) { setErr(j.error || 'Could not save workflow.'); return }
    setMsg('Saved workflow for ' + (sessionTypes.find((t) => t.key === sessionType)?.label || sessionType) + ' sessions.')
  }

  const word = clientWord(sessionType)

  return (
    <div className="min-h-[100svh] overflow-x-clip bg-[#FBF6F0]">
      <DashboardHeader active="workflows" />
      <main className="mx-auto w-full max-w-6xl px-6 py-8">
        <PageHeader eyebrow="Templates" title="Automated workflows" sub="Set up once per session type. Every booked session sends the right follow-up automatically without you chasing a thing."><button type="button" onClick={save} disabled={saving || loading} className={btnPrimary}>{saving ? 'Saving…' : 'Save workflow'}</button></PageHeader>

        {needsMigration && (
          <div className="mb-6 rounded-2xl border border-[#8C6B3F]/40 bg-[#FFFCF8] p-4 text-sm text-[#2A1F24]">
            Previewing default workflows. Run <code className="rounded bg-[#FBF6F0] px-1.5 py-0.5 font-mono text-xs [font-variant-numeric:slashed-zero]">phase-workflows.sql</code> in the Supabase SQL Editor to save custom steps and turn on automatic sending.
          </div>
        )}

        <div className="mb-6 max-w-full overflow-x-auto overscroll-x-contain [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
          <nav aria-label="Session types" className="inline-flex min-w-max items-center gap-1 rounded-full border border-[#EADFD6] bg-white/80 p-1 shadow-sm backdrop-blur">
            {sessionTypes.map((t) => {
              const on = t.key === sessionType
              return (
                <button
                  key={t.key}
                  type="button"
                  onClick={() => { setMsg(null); setSessionType(t.key) }}
                  className={
                    'whitespace-nowrap rounded-full px-4 py-2 text-sm font-medium transition focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#8C6B3F] ' +
                    (on ? 'bg-twilight text-white shadow-sm' : 'text-[#6F5E64] hover:bg-black/5 hover:text-[#2A1F24]')
                  }
                >
                  {t.label}
                </button>
              )
            })}
          </nav>
        </div>

        <p className="mb-4 text-sm text-[#6F5E64]">
          Uses plain, warm wording for your <strong className="font-semibold text-[#2A1F24]">{word}</strong>. Available fields:{' '}
          <span className="font-mono text-xs text-[#2A1F24] [font-variant-numeric:slashed-zero]">{WORKFLOW_FIELDS.join('  ')}</span>
        </p>

        {err && <div className="mb-4 rounded-xl border border-[#8C6B3F]/40 bg-[#FFFCF8] px-4 py-3 text-sm text-[#2A1F24]">{err}</div>}
        {msg && <div className="mb-4 rounded-xl border border-[#5E7F5A]/40 bg-[#FFFCF8] px-4 py-3 text-sm text-[#2A1F24]">{msg}</div>}

        {loading ? (
          <div className="rounded-2xl border border-[#EADFD6] bg-[#FFFCF8] p-8 text-center text-sm text-[#6F5E64]">Loading workflow steps…</div>
        ) : (
          <div className="space-y-4">
            {steps.map((s, idx) => (
              <section key={s.step_key} className="rounded-2xl border border-[#EADFD6] bg-[#FFFCF8] p-5 shadow-[0_8px_24px_-18px_rgba(42,31,36,0.18)]">
                <div className="flex flex-wrap items-start justify-between gap-4">
                  <div className="min-w-0">
                    <div className="flex items-center gap-2.5">
                      <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[#8C6B3F]/15 text-xs font-semibold text-[#8C6B3F]">{idx + 1}</span>
                      <h2 className="font-fraunces text-xl font-semibold text-[#2A1F24]">{s.label}</h2>
                    </div>
                    <p className="mt-1 text-sm text-[#6F5E64]">{s.description}</p>
                  </div>
                  <div className="flex flex-wrap items-center gap-3">
                    {s.trigger !== 'on_delivery' && (
                      <label className="flex items-center gap-2 text-sm text-[#2A1F24]">
                        <input
                          type="number"
                          min={0}
                          max={180}
                          value={s.offset_days}
                          onChange={(e) => updateStep(s.step_key, { offset_days: Math.max(0, Number(e.target.value) || 0) })}
                          className="w-20 rounded-xl border border-[#EADFD6] bg-[#FBF6F0] px-3 py-1.5 text-center text-sm text-[#2A1F24] focus:border-[#8C6B3F] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#8C6B3F]"
                        />
                        <span className="text-xs text-[#6F5E64]">{s.offsetLabel}</span>
                      </label>
                    )}
                    <button
                      type="button"
                      role="switch"
                      aria-checked={s.enabled}
                      onClick={() => updateStep(s.step_key, { enabled: !s.enabled })}
                      className={
                        'whitespace-nowrap rounded-full px-4 py-1.5 text-xs font-semibold transition focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#8C6B3F] ' +
                        (s.enabled ? 'bg-[#8C6B3F] text-white' : 'border border-[#EADFD6] bg-[#FBF6F0] text-[#6F5E64]')
                      }
                    >
                      {s.enabled ? 'On' : 'Off'}
                    </button>
                  </div>
                </div>

                {s.enabled && (
                  <div className="mt-4 grid grid-cols-1 gap-3 border-t border-[#EADFD6] pt-4">
                    <div>
                      <label className="mb-1 block text-xs font-medium uppercase tracking-wider text-[#6F5E64]">Email subject</label>
                      <input
                        value={s.subject}
                        onChange={(e) => updateStep(s.step_key, { subject: e.target.value })}
                        className={inputCls}
                      />
                    </div>
                    <div>
                      <label className="mb-1 block text-xs font-medium uppercase tracking-wider text-[#6F5E64]">Message</label>
                      <textarea
                        rows={4}
                        value={s.body}
                        onChange={(e) => updateStep(s.step_key, { body: e.target.value })}
                        className={inputCls}
                      />
                    </div>
                  </div>
                )}
              </section>
            ))}

            <div className="flex justify-end pt-2">
              <button type="button" onClick={save} disabled={saving} className={btnPrimary}>{saving ? 'Saving…' : 'Save workflow'}</button>
            </div>
          </div>
        )}
      </main>
    </div>
  )
}
