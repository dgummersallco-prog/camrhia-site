'use client'

import { useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'
import { supabase } from '@/lib/supabase'
import { DashboardHeader } from '@/app/components/DashboardHeader'
import { DEFAULT_EMAIL_TEMPLATES, EMAIL_FIELDS, EMAIL_TITLES, fillEmail, type EmailTemplate } from '@/lib/emailDefaults'
import { EMAIL_LOOKS, renderEmail, type EmailDesign, type EmailLook } from '@/lib/emailRender'

const inputCls = 'mt-1 w-full rounded-xl border border-line bg-paper px-4 py-2.5 text-sm text-ink focus:border-twilight focus:outline-none focus:ring-2 focus:ring-twilight/25'

export default function EmailsPage() {
  const router = useRouter()
  const [uid, setUid] = useState<string | null>(null)
  const [list, setList] = useState<EmailTemplate[] | null>(null)
  const [note, setNote] = useState<Record<string, string>>({})
  const [design, setDesign] = useState<EmailDesign>({})
  const [designNote, setDesignNote] = useState('')
  const [studio, setStudio] = useState('Your Studio')
  const [person, setPerson] = useState('Your Name')
  const [previewKey, setPreviewKey] = useState('booking')
  const [phone, setPhone] = useState(false)

  useEffect(() => {
    async function load() {
      const sb = supabase
      if (!sb) return
      const { data: sess } = await sb.auth.getSession()
      if (!sess.session) { router.replace('/login?next=/emails'); return }
      const id = sess.session.user.id
      setUid(id)
      const [t, pr] = await Promise.all([
        sb.from('email_templates').select('key, trigger, days, subject, body, enabled').eq('owner_id', id),
        sb.from('profiles').select('studio_name, display_name, email_design').eq('id', id).maybeSingle(),
      ])
      const rows = (t.data ?? []) as EmailTemplate[]
      setList(DEFAULT_EMAIL_TEMPLATES.map((d) => rows.find((r) => r.key === d.key) ?? d))
      const p = pr.data as { studio_name?: string | null; display_name?: string | null; email_design?: EmailDesign | null } | null
      setStudio(p?.studio_name || p?.display_name || 'Your Studio')
      setPerson(p?.display_name || p?.studio_name || 'Your Name')
      setDesign(p?.email_design ?? {})
    }
    load()
  }, [router])

  const patch = (key: string, p: Partial<EmailTemplate>) =>
    setList((l) => (l ? l.map((t) => (t.key === key ? { ...t, ...p } : t)) : l))
  const patchDesign = (p: Partial<EmailDesign>) => setDesign((d) => ({ ...d, ...p }))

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

  async function saveDesign() {
    const sb = supabase
    if (!sb || !uid) return
    setDesignNote('Saving…')
    const { error } = await sb.from('profiles').update({ email_design: design }).eq('id', uid)
    setDesignNote(error ? 'Could not save. Try again.' : 'Saved')
    setTimeout(() => setDesignNote(''), 2500)
  }

  function reset(key: string) {
    const d = DEFAULT_EMAIL_TEMPLATES.find((x) => x.key === key)
    if (d) patch(key, { subject: d.subject, body: d.body, days: d.days })
  }

  const looks = Object.keys(EMAIL_LOOKS) as EmailLook[]
  const look: EmailLook = design.look && EMAIL_LOOKS[design.look] ? design.look : 'soft'
  const cur = list?.find((t) => t.key === previewKey) ?? list?.[0]
  const sample: Record<string, string> = {
    client_first_name: 'Sam', studio_name: studio, photographer_name: person, session_type: 'family', session_date: 'June 14, 2027',
  }
  const preview = cur
    ? renderEmail({
        studio,
        bodyText: fillEmail(cur.body, sample),
        buttonLabel: cur.key === 'booking' ? 'Sign, answer & pay' : 'Open my session',
        link: 'https://camrhia.com/c/preview',
        design,
      }).html
    : ''
  const previewSubject = cur ? fillEmail(cur.subject, sample) : ''

  return (
    <div className="min-h-screen bg-paper xl:pl-60">
      <DashboardHeader active="emails" />
      <main className="mx-auto max-w-6xl px-6 py-10">
        <p className="mb-2 font-mono text-xs uppercase tracking-widest text-brass">Work</p>
        <h1 className="font-fraunces text-3xl font-semibold text-ink">Emails</h1>
        <p className="mt-2 max-w-2xl text-sm text-ink-soft">
          These go to your clients automatically. Put them in your own voice. Each one includes a button where your client signs, answers your questionnaire and pays, with no account or app needed.
        </p>

        {list === null ? (
          <p className="mt-8 text-sm text-ink-soft">Loading…</p>
        ) : (
          <div className="mt-8 grid gap-8 lg:grid-cols-[minmax(0,1fr)_400px]">
            <div className="space-y-5">
              <section className="rounded-2xl border border-line bg-card p-5">
                <h2 className="font-fraunces text-lg font-semibold text-ink">Your email look</h2>
                <p className="mt-1 text-sm text-ink-soft">Applies to all your emails.</p>
                <div className="mt-4 grid grid-cols-3 gap-2">
                  {looks.map((k) => (
                    <button
                      key={k}
                      onClick={() => patchDesign({ look: k })}
                      className={'rounded-xl border px-3 py-3 text-sm font-semibold ' + (look === k ? 'border-twilight bg-paper text-ink' : 'border-line text-ink-soft')}
                    >
                      {EMAIL_LOOKS[k].label}
                    </button>
                  ))}
                </div>

                <div className="mt-5 grid gap-4 sm:grid-cols-2">
                  <div>
                    <label className="block text-xs uppercase tracking-widest text-ink-soft">Button color</label>
                    <div className="mt-1 flex items-center gap-3">
                      <input type="color" value={design.button_color || EMAIL_LOOKS[look].accent} onChange={(e) => patchDesign({ button_color: e.target.value })} className="h-10 w-14 rounded-lg border border-line bg-paper" />
                      <button onClick={() => patchDesign({ button_color: undefined })} className="text-sm text-ink-soft underline hover:text-ink">Use the look&apos;s color</button>
                    </div>
                  </div>
                  <div>
                    <label className="block text-xs uppercase tracking-widest text-ink-soft">Button wording</label>
                    <input value={design.button_text ?? ''} onChange={(e) => patchDesign({ button_text: e.target.value })} placeholder="Sign, answer & pay" className={inputCls} />
                  </div>
                  <div>
                    <label className="block text-xs uppercase tracking-widest text-ink-soft">Website</label>
                    <input value={design.website ?? ''} onChange={(e) => patchDesign({ website: e.target.value })} placeholder="yourstudio.com" className={inputCls} />
                  </div>
                  <div>
                    <label className="block text-xs uppercase tracking-widest text-ink-soft">Instagram</label>
                    <input value={design.instagram ?? ''} onChange={(e) => patchDesign({ instagram: e.target.value })} placeholder="@yourstudio" className={inputCls} />
                  </div>
                </div>
                <label className="mt-4 block text-xs uppercase tracking-widest text-ink-soft">Footer line</label>
                <input value={design.footer_line ?? ''} onChange={(e) => patchDesign({ footer_line: e.target.value })} placeholder="Based in Boise, serving the Treasure Valley" className={inputCls} />

                <div className="mt-4 flex items-center gap-3">
                  <button onClick={saveDesign} className="rounded-full bg-twilight px-6 py-2.5 text-sm font-semibold text-white">Save look</button>
                  <span className="text-sm text-ink-soft">{designNote}</span>
                </div>
              </section>

              {list.map((t) => (
                <section key={t.key} onFocusCapture={() => setPreviewKey(t.key)} className="rounded-2xl border border-line bg-card p-5">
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
                  <input value={t.subject} onChange={(e) => patch(t.key, { subject: e.target.value })} className={inputCls} />
                  <label className="mt-4 block text-xs uppercase tracking-widest text-ink-soft">Message</label>
                  <textarea rows={9} value={t.body} onChange={(e) => patch(t.key, { body: e.target.value })} className={inputCls} />
                  <p className="mt-2 text-xs text-ink-soft">You can use: {EMAIL_FIELDS.join('  ')}</p>

                  <div className="mt-4 flex items-center gap-3">
                    <button onClick={() => save(t)} className="rounded-full bg-twilight px-6 py-2.5 text-sm font-semibold text-white">Save</button>
                    <button onClick={() => reset(t.key)} className="text-sm text-ink-soft underline hover:text-ink">Reset to default</button>
                    <span className="text-sm text-ink-soft">{note[t.key] ?? ''}</span>
                  </div>
                </section>
              ))}
            </div>

            <aside className="lg:sticky lg:top-6 lg:self-start">
              <div className="rounded-2xl border border-line bg-card p-4">
                <div className="flex items-center justify-between gap-3">
                  <p className="font-mono text-xs uppercase tracking-widest text-brass">Preview</p>
                  <div className="flex gap-1 text-xs">
                    <button onClick={() => setPhone(true)} className={'rounded-full px-3 py-1 ' + (phone ? 'bg-twilight text-white' : 'text-ink-soft')}>Phone</button>
                    <button onClick={() => setPhone(false)} className={'rounded-full px-3 py-1 ' + (!phone ? 'bg-twilight text-white' : 'text-ink-soft')}>Computer</button>
                  </div>
                </div>
                <p className="mt-2 truncate text-sm font-semibold text-ink">{previewSubject}</p>
                <div className="mt-3 overflow-hidden rounded-xl border border-line bg-white">
                  <iframe title="Email preview" srcDoc={preview} className="mx-auto block h-[640px] bg-white" style={{ width: phone ? 375 : '100%', maxWidth: '100%', border: 0 }} />
                </div>
              </div>
            </aside>
          </div>
        )}
      </main>
    </div>
  )
}
