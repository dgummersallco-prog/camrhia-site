'use client'

import { useEffect, useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { supabase } from '@/lib/supabase'
import { DashboardHeader } from '@/app/components/DashboardHeader'

type Kind = { key: string; label: string; when: string; body: string }

const KINDS: Kind[] = [
  { key: 'pre_session', label: 'Before the session', when: 'Up to 3 days before the session', body: 'Your session with {studio} is on {date}. Tap for your timeline.' },
  { key: 'gallery_expiring', label: 'Gallery closing soon', when: '7 days before the gallery expires', body: 'Your gallery closes on {date}. Download your favorites before then.' },
  { key: 'gallery_unopened', label: 'Gallery not opened', when: '5 days after you send it, if it has not been opened', body: 'Your photos from {studio} are ready whenever you are. Tap to view your gallery.' },
  { key: 'review_request', label: 'Review request', when: '5 days after delivery, once they have opened the gallery', body: 'Loved your photos? Leave {studio} a quick review.' },
  { key: 'rebook_annual', label: 'Yearly photos', when: '11 months after family, headshot and branding sessions', body: "It's almost time for this year's photos with {studio}. Tap to get on the calendar." },
  { key: 'holiday', label: 'Holiday photos', when: 'Early September, to clients from the last 2 years', body: 'Holiday photos are booking up. Reserve your spot with {studio}.' },
  { key: 'anniversary', label: 'Wedding anniversary', when: '2 weeks before their anniversary', body: "Your anniversary is coming up. Celebrate with a couple's session with {studio}?" },
  { key: 'newborn_milestone', label: 'Newborn milestones', when: 'At 3, 6 and 12 months after a newborn session', body: 'Baby is 3 months old! Time for new photos with {studio}?' },
  { key: 'maternity_to_newborn', label: 'Maternity to newborn', when: '6 months after a maternity session', body: 'Congratulations! Ready to book newborn photos with {studio}?' },
]

type Setting = { enabled: boolean; custom: string }

const card = 'rounded-2xl border border-line bg-card p-5'

export default function RemindersPage() {
  const router = useRouter()
  const [uid, setUid] = useState<string | null>(null)
  const [studio, setStudio] = useState('Your Studio')
  const [settings, setSettings] = useState<Record<string, Setting>>({})
  const [drafts, setDrafts] = useState<Record<string, string>>({})
  const [sent, setSent] = useState<Record<string, number>>({})
  const [ready, setReady] = useState(false)
  const [message, setMessage] = useState<string | null>(null)
  const [openKey, setOpenKey] = useState<string | null>(null)

  useEffect(() => {
    async function load() {
      const sb = supabase
      if (!sb) return
      const { data: sess } = await sb.auth.getSession()
      if (!sess.session) { router.replace('/login?next=/reminders'); return }
      const id = sess.session.user.id
      setUid(id)
      const since = new Date(Date.now() - 90 * 86400000).toISOString()
      const [prof, rs, log] = await Promise.all([
        sb.from('profiles').select('studio_name, display_name').eq('id', id).single(),
        sb.from('reminder_settings').select('kind, enabled, custom_body').eq('owner_id', id),
        sb.from('reminder_log').select('kind').eq('owner_id', id).gte('created_at', since).limit(5000),
      ])
      if (prof.data) setStudio((prof.data.studio_name as string) || (prof.data.display_name as string) || 'Your Studio')
      const map: Record<string, Setting> = {}
      const dr: Record<string, string> = {}
      ;((rs.data ?? []) as { kind: string; enabled: boolean; custom_body: string | null }[]).forEach((r) => {
        map[r.kind] = { enabled: r.enabled, custom: r.custom_body ?? '' }
        dr[r.kind] = r.custom_body ?? ''
      })
      setSettings(map)
      setDrafts(dr)
      const counts: Record<string, number> = {}
      ;((log.data ?? []) as { kind: string }[]).forEach((r) => { counts[r.kind] = (counts[r.kind] ?? 0) + 1 })
      setSent(counts)
      setReady(true)
    }
    load()
  }, [router])

  function flash(t: string) {
    setMessage(t)
    setTimeout(() => setMessage((m) => (m === t ? null : m)), 2000)
  }

  async function persist(key: string, patch: Partial<Setting>) {
    const sb = supabase
    if (!sb || !uid) return
    const cur = settings[key] ?? { enabled: true, custom: '' }
    const next = { ...cur, ...patch }
    setSettings((s) => ({ ...s, [key]: next }))
    const { error } = await sb.from('reminder_settings').upsert(
      {
        owner_id: uid,
        kind: key,
        enabled: next.enabled,
        custom_body: next.custom.trim() ? next.custom.trim() : null,
        updated_at: new Date().toISOString(),
      },
      { onConflict: 'owner_id,kind' },
    )
    if (error) setMessage(error.message)
    else flash('Saved')
  }

  const fill = (text: string) => text.replace(/\{studio\}/g, studio).replace(/\{date\}/g, 'June 14')

  return (
    <div className="min-h-screen bg-paper xl:pl-60">
      <DashboardHeader active="reminders" />
      <main className="mx-auto w-full max-w-6xl px-6 py-8">
        <h1 className="font-fraunces text-3xl font-semibold text-ink">App notifications</h1>
        <p className="mt-2 max-w-xl text-ink-soft">
          Notifications your clients get on their phone from the Camrhia app. Turn each one on or off and make the wording yours.
          Use <code className="rounded bg-line px-1">{'{studio}'}</code> for your studio name and <code className="rounded bg-line px-1">{'{date}'}</code> for the date.
        </p>
        <p className="mt-3 rounded-xl bg-brass/10 px-4 py-3 text-sm text-ink">
          These go to clients who have joined their session in the Camrhia app. Emails are set up on the <Link href="/emails" className="underline hover:text-twilight">Emails page</Link>.
        </p>
        {message && <p className="mt-4 text-sm text-twilight">{message}</p>}

        {!ready ? (
          <p className="mt-8 text-sm text-ink-soft">Loading…</p>
        ) : (
          <div className="mt-8 space-y-3">
            {KINDS.map((k) => {
              const st = settings[k.key] ?? { enabled: true, custom: '' }
              const draft = drafts[k.key] ?? ''
              const shown = st.custom.trim() ? st.custom : k.body
              const isOpen = openKey === k.key
              return (
                <section key={k.key} className={`${card} ${st.enabled ? '' : 'opacity-70'}`}>
                  <div className="flex items-start justify-between gap-4">
                    <button type="button" onClick={() => setOpenKey((o) => (o === k.key ? null : k.key))} className="flex min-w-0 flex-1 items-start gap-3 text-left">
                      <svg viewBox="0 0 24 24" className={'mt-1.5 h-3.5 w-3.5 shrink-0 text-ink-soft transition ' + (isOpen ? 'rotate-90' : '')} fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round"><path d="m9 6 6 6-6 6" /></svg>
                      <span className="min-w-0">
                        <span className="block font-fraunces text-lg font-semibold text-ink">{k.label}</span>
                        <span className="block text-xs text-ink-soft">{k.when}</span>
                      </span>
                    </button>
                    <label className="flex shrink-0 items-center gap-2 text-sm text-ink">
                      <input
                        type="checkbox"
                        checked={st.enabled}
                        onChange={(e) => persist(k.key, { enabled: e.target.checked })}
                        className="h-5 w-5 accent-twilight"
                      />
                      {st.enabled ? 'On' : 'Off'}
                    </label>
                  </div>

                  {!isOpen && <p className="mt-2 truncate pl-6 text-sm text-ink-soft">{fill(shown)}</p>}

                  {isOpen && (
                    <div className="pl-6">
                      <p className="mb-2 mt-4 text-[11px] uppercase tracking-wider text-ink-soft">How it looks on your client's phone</p>
                      <div className="max-w-sm rounded-2xl bg-white p-3 shadow-sm ring-1 ring-line">
                        <div className="mb-1 flex items-center justify-between text-[11px] text-ink-soft">
                          <span className="font-medium uppercase tracking-wider">Camrhia</span>
                          <span>now</span>
                        </div>
                        <p className="text-sm text-ink">{fill(shown)}</p>
                      </div>

                      <textarea
                        rows={2}
                        value={draft}
                        onChange={(e) => setDrafts((d) => ({ ...d, [k.key]: e.target.value }))}
                        onBlur={() => { if (draft !== st.custom) persist(k.key, { custom: draft }) }}
                        maxLength={160}
                        placeholder="Write your own wording (optional)"
                        className="mt-3 w-full rounded-xl border border-line bg-paper px-4 py-2.5 text-sm text-ink placeholder:text-ink-soft/50 focus:border-twilight focus:outline-none focus:ring-2 focus:ring-twilight/25"
                      />
                      <div className="mt-2 flex items-center justify-between text-xs text-ink-soft">
                        <span>Sent {sent[k.key] ?? 0} time{(sent[k.key] ?? 0) === 1 ? '' : 's'} in the last 90 days{draft ? ` · ${draft.length}/160` : ''}</span>
                        {st.custom.trim() && (
                          <button
                            onClick={() => { setDrafts((d) => ({ ...d, [k.key]: '' })); persist(k.key, { custom: '' }) }}
                            className="underline hover:text-ink"
                          >
                            Reset to default
                          </button>
                        )}
                      </div>
                    </div>
                  )}
                </section>
              )
            })}
          </div>
        )}
      </main>
    </div>
  )
}
