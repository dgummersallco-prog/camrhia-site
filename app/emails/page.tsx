'use client'

import { useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'
import { supabase } from '@/lib/supabase'
import { DashboardHeader } from '@/app/components/DashboardHeader'
import { DEFAULT_EMAIL_TEMPLATES, EMAIL_FIELDS, EMAIL_TITLES, type EmailTemplate } from '@/lib/emailDefaults'

export default function EmailsPage() {
  const router = useRouter()
  const [uid, setUid] = useState<string | null>(null)
  const [list, setList] = useState<EmailTemplate[] | null>(null)
  const [note, setNote] = useState<Record<string, string>>({})

  useEffect(() => {
    async function load() {
      const sb = supabase
      if (!sb) return
      const { data: sess } = await sb.auth.getSession()
      if (!sess.session) { router.replace('/login?next=/emails'); return }
      const id = sess.session.user.id
      setUid(id)
      const { data } = await sb.from('email_templates').select('key, trigger, days, subject, body, enabled').eq('owner_id', id)
      const rows = (data ?? []) as EmailTemplate[]
      setList(DEFAULT_EMAIL_TEMPLATES.map((d) => rows.find((r) => r.key === d.key) ?? d))
    }
    load()
  }, [router])

  const patch = (key: string, p: Partial<EmailTemplate>) =>
    setList((l) => (l ? l.map((t) => (t.key === key ? { ...t, ...p } : t)) : l))

  function say(key: string, msg: string) {
    setNote((n) => ({ ...n, [key]: msg }))
    setTimeout(() => setNote((n) => (n[key] === msg ? { ...n, [key]: '' } : n)), 2500)
  }

  async function save(t: EmailTemplate) {
    const sb = supabase
    if (!sb || !uid) return
    say(t.key, 'Saving…')
    const { error } = await sb.from('email_templates').upsert(
      { owner_id: uid, key: t.key, trigger: t.trigger, days: t.days, subject: t.subject, body: t.body, enabled: t.enabled, updated_at: new Date().toISOString() },
      { onConflict: 'owner_id,key' },
    )
    say(t.key, error ? 'Could not save. Try again.' : 'Saved')
  }

  function reset(key: string) {
    const d = DEFAULT_EMAIL_TEMPLATES.find((x) => x.key === key)
    if (d) patch(key, { subject: d.subject, body: d.body, days: d.days })
  }

  return (
    <div className="min-h-screen bg-paper xl:pl-60">
      <DashboardHeader active="emails" />
      <main className="mx-auto max-w-3xl px-6 py-10">
        <p className="mb-2 font-mono text-xs uppercase tracking-widest text-brass">Work</p>
        <h1 className="font-fraunces text-3xl font-semibold text-ink">Emails</h1>
        <p className="mt-2 text-sm text-ink-soft">
          These go to your clients automatically. Put them in your own voice. Each one includes a button where your client signs, answers your questionnaire and pays, with no account or app needed.
        </p>

        {list === null ? (
          <p className="mt-8 text-sm text-ink-soft">Loading…</p>
        ) : (
          <div className="mt-8 space-y-5">
            {list.map((t) => (
              <section key={t.key} className="rounded-2xl border border-line bg-card p-5">
                <div className="flex items-start justify-between gap-4">
                  <div>
                    <h2 className="font-fraunces text-lg font-semibold text-ink">{EMAIL_TITLES[t.key] ?? t.key}</h2>
                    <p className="mt-1 text-sm text-ink-soft">
                      {t.trigger === 'on_booking' ? (
                        'Sent right after someone books.'
                      ) : (
                        <>
                          Sent{' '}
                          <input
                            type="number"
                            min={1}
                            max={90}
                            value={t.days ?? 7}
                            onChange={(e) => patch(t.key, { days: Math.max(1, Math.min(90, Number(e.target.value) || 1)) })}
                            className="mx-1 w-16 rounded-lg border border-line bg-paper px-2 py-1 text-ink"
                          />{' '}
                          days before the session.
                        </>
                      )}
                    </p>
                  </div>
                  <label className="flex items-center gap-2 text-sm text-ink">
                    <input type="checkbox" checked={t.enabled} onChange={(e) => patch(t.key, { enabled: e.target.checked })} className="h-5 w-5" />
                    On
                  </label>
                </div>

                <label className="mt-4 block text-xs uppercase tracking-widest text-ink-soft">Subject</label>
                <input
                  value={t.subject}
                  onChange={(e) => patch(t.key, { subject: e.target.value })}
                  className="mt-1 w-full rounded-xl border border-line bg-paper px-4 py-2.5 text-ink focus:border-twilight focus:outline-none focus:ring-2 focus:ring-twilight/25"
                />
                <label className="mt-4 block text-xs uppercase tracking-widest text-ink-soft">Message</label>
                <textarea
                  rows={9}
                  value={t.body}
                  onChange={(e) => patch(t.key, { body: e.target.value })}
                  className="mt-1 w-full rounded-xl border border-line bg-paper px-4 py-2.5 text-sm text-ink focus:border-twilight focus:outline-none focus:ring-2 focus:ring-twilight/25"
                />
                <p className="mt-2 text-xs text-ink-soft">You can use: {EMAIL_FIELDS.join('  ')}</p>

                <div className="mt-4 flex items-center gap-3">
                  <button onClick={() => save(t)} className="rounded-full bg-twilight px-6 py-2.5 text-sm font-semibold text-white">Save</button>
                  <button onClick={() => reset(t.key)} className="text-sm text-ink-soft underline hover:text-ink">Reset to default</button>
                  <span className="text-sm text-ink-soft">{note[t.key] ?? ''}</span>
                </div>
              </section>
            ))}
          </div>
        )}
      </main>
    </div>
  )
}
