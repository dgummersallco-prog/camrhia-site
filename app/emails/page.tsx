'use client'

import { HowItWorks } from '@/app/components/HowItWorks'
import { FontPicker, BannerFields, BodyFields } from '@/app/components/EmailDesignFields'
import DesignGroup from '@/app/components/DesignGroup'

const EMAIL_WHEN: Record<string, string> = {
  booking: 'Sent when you accept a booking request',
  declined: 'Sent when you decline a request. If this is off, the client gets nothing.',
  suggest_time: 'Sent when you suggest another time',
  nudge: 'Reminds a client who has not finished their booking',
  balance: 'Reminds a client their balance is coming due',
  shoot_done: 'Sent after the session',
  gallery: 'Sent when your gallery is ready',
  contract: 'Sent when you send a contract to sign',
  contract_reminder: 'Sent when you press Send reminder on a contract',
}
const FILL_BASE = ['client_first_name', 'studio_name', 'photographer_name', 'session_type', 'session_date']
const FILL_EXTRA: Record<string, string[]> = { suggest_time: ['suggested_time'], balance: ['balance_amount', 'balance_due'] }

import { useEffect, useRef, useState } from 'react'
import { useRouter } from 'next/navigation'
import { supabase } from '@/lib/supabase'
import { FONT_OPTIONS } from '@/lib/siteTheme'
import ColorInput from '@/app/components/ColorInput'

const EMAIL_SWATCHES = ['#FFFFFF', '#F4F0EC', '#FAF7F2', '#B59882', '#2A1F24', '#111111', '#9CC4E4', '#A9545F', '#1F3A2E', '#2F6DB5']
import { DashboardHeader } from '@/app/components/DashboardHeader'
import { DEFAULT_EMAIL_TEMPLATES, EMAIL_FIELDS, EMAIL_TITLES, fillEmail, type EmailTemplate } from '@/lib/emailDefaults'
import { renderEmail, type EmailDesign } from '@/lib/emailRender'

const inputCls = 'mt-1 w-full rounded-xl border border-line bg-paper px-4 py-2.5 text-sm text-ink focus:border-twilight focus:outline-none focus:ring-2 focus:ring-twilight/25'
const FONTS = FONT_OPTIONS as Record<string, { label: string; family: string; cat: string; gf: string }>

function Label({ children }: { children: React.ReactNode }) {
  return <span className="text-sm font-medium text-ink">{children}</span>
}

function ColorRow({ label, value, onChange }: { label: string; value: string; onChange: (v: string) => void }) {
  return <ColorInput label={label} value={value} onChange={onChange} swatches={EMAIL_SWATCHES} />
}


function Section({ title, children }: { title: string; children: React.ReactNode; open?: boolean }) {
  return <DesignGroup title={title} stay>{children}</DesignGroup>
}

const SOCIALS = [['instagram', 'Instagram'], ['facebook', 'Facebook'], ['tiktok', 'TikTok'], ['youtube', 'YouTube'], ['pinterest', 'Pinterest']] as const

const FONT_HREF = 'https://fonts.googleapis.com/css2?' + Object.values(FONTS).map((f) => 'family=' + String(f.gf).split(':')[0]).join('&') + '&display=swap'

export default function EmailsPage() {
  const router = useRouter()
  const [uid, setUid] = useState<string | null>(null)
  const [list, setList] = useState<EmailTemplate[] | null>(null)
  const [note, setNote] = useState<Record<string, string>>({})
  const [design, setDesign] = useState<EmailDesign>({})
  const [designNote, setDesignNote] = useState('')
  const [autoSend, setAutoSend] = useState(false)
  const [inc, setInc] = useState({ questions: true, contract: true, payment: true })
  const [studio, setStudio] = useState('Your Studio')
  const [person, setPerson] = useState('Your Name')
  const [previewKey, setPreviewKey] = useState('booking')
  const [phone, setPhone] = useState(false)
  const logoInput = useRef<HTMLInputElement>(null)
  const [logoBusy, setLogoBusy] = useState(false)
  const [testBusy, setTestBusy] = useState(false)
  const [testNote, setTestNote] = useState('')

  const defs: EmailTemplate[] = Object.entries(DEFAULT_EMAIL_TEMPLATES as any).map(([k, v]: [string, any]) => ({ ...v, key: v.key ?? k }))

  useEffect(() => {
    (async () => {
      const { data: { user } } = await supabase!.auth.getUser()
      if (!user) { router.push('/login'); return }
      setUid(user.id)
      const { data: p } = await supabase!.from('profiles').select('studio_name, display_name, email_design, auto_send_booking_email, book_include_questions, book_include_contract, book_include_payment').eq('id', user.id).maybeSingle()
      if (p?.studio_name) setStudio(p.studio_name)
      if (p?.display_name) setPerson(p.display_name)
      if (p?.email_design) setDesign(p.email_design as EmailDesign)
      setAutoSend((p as any)?.auto_send_booking_email === true)
      setInc({ questions: (p as any)?.book_include_questions !== false, contract: (p as any)?.book_include_contract !== false, payment: (p as any)?.book_include_payment !== false })
      const { data: rows } = await supabase!.from('email_templates').select('*').eq('owner_id', user.id)
      const merged = defs.map((d) => {
        const r: any = (rows || []).find((x: any) => x.key === d.key)
        return r ? { ...d, subject: r.subject, body: r.body, days: r.days, enabled: r.enabled } : d
      })
      setList(merged)
    })()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  function patch(key: string, change: Partial<EmailTemplate>) {
    setList((cur) => (cur || []).map((t) => (t.key === key ? { ...t, ...change } : t)))
  }

  async function saveTemplate(t: EmailTemplate) {
    if (!uid) return
    const { error } = await supabase!.from('email_templates').upsert({
      owner_id: uid, key: t.key, trigger: t.trigger, days: t.days ?? null, subject: t.subject, body: t.body, enabled: t.enabled, updated_at: new Date().toISOString(),
    }, { onConflict: 'owner_id,key' })
    setNote((n) => ({ ...n, [t.key]: error ? 'Could not save' : 'Saved' }))
  }

  function resetTemplate(t: EmailTemplate) {
    const d = defs.find((x) => x.key === t.key)
    if (d) patch(t.key, { subject: d.subject, body: d.body, days: d.days })
  }

  async function saveDesign() {
    if (!uid) return
    const { error } = await supabase!.from('profiles').update({ email_design: design }).eq('id', uid)
    setDesignNote(error ? 'Could not save' : 'Saved')
  }

  async function chooseAutoSend(v: boolean) {
    setAutoSend(v)
    if (!uid) return
    await supabase!.from('profiles').update({ auto_send_booking_email: v }).eq('id', uid)
  }

  async function chooseInclude(k: 'questions' | 'contract' | 'payment', v: boolean) {
    setInc((x) => ({ ...x, [k]: v }))
    if (!uid) return
    await supabase!.from('profiles').update({ ['book_include_' + k]: v }).eq('id', uid)
  }

  const setD = (c: Partial<EmailDesign>) => { setDesign((d) => ({ ...d, ...c })); setDesignNote('') }
  async function uploadLogo(file: File) {
    const sb = supabase
    if (!sb || !uid) return
    setLogoBusy(true)
    try {
      const bmp = await createImageBitmap(file)
      const scale = Math.min(1, 640 / bmp.width, 240 / bmp.height)
      const w = Math.max(1, Math.round(bmp.width * scale))
      const h = Math.max(1, Math.round(bmp.height * scale))
      const cv = document.createElement('canvas')
      cv.width = w
      cv.height = h
      const ctx = cv.getContext('2d')
      if (!ctx) throw new Error('Could not read that image.')
      ctx.drawImage(bmp, 0, 0, w, h)
      const blob: Blob | null = await new Promise((res) => cv.toBlob(res, 'image/png'))
      if (!blob) throw new Error('Could not read that image.')
      const path = uid + '/email_logo_' + Date.now() + '.png'
      const up = await sb.storage.from('portfolio').upload(path, blob, { contentType: 'image/png', upsert: true })
      if (up.error) throw up.error
      setD({ logo_url: (process.env.NEXT_PUBLIC_SUPABASE_URL ?? '') + '/storage/v1/object/public/portfolio/' + path })
    } catch (e) {
      setDesignNote(e instanceof Error ? e.message : 'Could not upload that logo.')
    }
    setLogoBusy(false)
  }

  const cur = (list || []).find((t) => t.key === previewKey) || (list || [])[0]
  async function sendTest() {
    const sb = supabase
    if (!sb || !cur) return
    setTestBusy(true)
    setTestNote('')
    try {
      const { data: sess } = await sb.auth.getSession()
      const token = sess.session?.access_token
      const res = await fetch('/api/emails/test', { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + token }, body: JSON.stringify({ key: cur.key, subject: cur.subject, body: cur.body, design }) })
      const j = await res.json().catch(() => ({}))
      setTestNote(res.ok && j.ok ? 'Sent to ' + (j.to ?? 'your email') + '.' : (j.error ?? 'Could not send the test.'))
    } catch {
      setTestNote('Could not send the test.')
    }
    setTestBusy(false)
  }
  const vars: Record<string, string> = {
    client_first_name: 'Sam', studio_name: studio, photographer_name: person, session_type: 'family', session_date: 'June 14, 2027',
  }
  const preview = cur
    ? renderEmail({
        studio,
        bodyText: fillEmail(cur.body, vars),
        buttonLabel: design.button_labels?.[cur.key] || (cur.key === 'booking' ? 'Sign, answer & pay' : cur.key.startsWith('contract') ? 'Sign my contract' : 'Open my session'),
        link: 'https://camrhia.com/c/preview',
        design,
      })
    : null

  return (
    <div className="min-h-screen bg-paper xl:pl-60">
      <link rel="stylesheet" href={FONT_HREF} />
      <DashboardHeader active="emails" />
      <main className="mx-auto max-w-6xl px-4 py-8">
        <div className="flex items-start justify-between gap-4">
          <div>
            <h1 className="font-fraunces text-3xl text-ink">Booking emails</h1>
            <p className="mt-1 text-sm text-ink-soft">What your clients get, from your studio name. They never need an account or the app.</p>
          </div>
          <HowItWorks page="emails" />
        </div>

        <div className="mt-6 grid gap-6 lg:grid-cols-[minmax(0,1fr)_380px]">
          <div className="space-y-6">
            <div className="rounded-2xl border border-line bg-card p-5">
              <h2 className="font-fraunces text-xl text-ink">What your client does after you accept</h2>
              <p className="mt-1 text-sm text-ink-soft">Uncheck anything you would rather handle yourself, like taking payment through Venmo. The email only asks for what is checked, and you can send an unchecked step later from the session.</p>
              <div className="mt-3 grid gap-3 sm:grid-cols-3">
                {([['questions', 'Questionnaire'], ['contract', 'Contract'], ['payment', 'Payment']] as ['questions' | 'contract' | 'payment', string][]).map(([k, label]) => (
                  <button key={k} type="button" onClick={() => chooseInclude(k, !inc[k])} className={'rounded-xl border p-4 text-left text-sm font-semibold text-ink transition ' + (inc[k] ? 'border-twilight bg-twilight/10' : 'border-line bg-card hover:border-twilight/60')}>
                    <span className="flex items-center gap-2">
                      <span className={'flex h-4 w-4 shrink-0 items-center justify-center rounded border text-[10px] text-white ' + (inc[k] ? 'border-twilight bg-twilight' : 'border-line')}>{inc[k] ? '✓' : ''}</span>
                      {label}
                    </span>
                  </button>
                ))}
              </div>
            </div>
            <div className="rounded-2xl border border-line bg-card p-5">
              <h2 className="font-fraunces text-xl text-ink">Design your email</h2>
              <div className="mt-4 space-y-3">
                <Section title="Banner">
                  <BannerFields design={design} setD={setD} swatches={EMAIL_SWATCHES} logoBusy={logoBusy} onLogoFile={uploadLogo} />
                </Section>
                <Section title="Body">
                  <BodyFields design={design} setD={setD} swatches={EMAIL_SWATCHES} />
                  
                </Section>
                <Section title="Button">
                  <ColorRow label="Button color" value={design.button_color || '#2A1F24'} onChange={(v) => setD({ button_color: v })} />
                </Section>
                <Section title="Footer">
                  <ColorRow label="Footer color" value={design.footer_color || '#F4F0EC'} onChange={(v) => setD({ footer_color: v })} />
                  <label className="block"><Label>Website</Label><input className={inputCls} value={design.website || ''} onChange={(e) => setD({ website: e.target.value })} placeholder="yourstudio.com" /></label>
                  {SOCIALS.map(([k, name]) => (
                    <label key={k} className="block"><Label>{name}</Label><input className={inputCls} value={design[k] || ''} onChange={(e) => setD({ [k]: e.target.value } as Partial<EmailDesign>)} placeholder="handle or link" /></label>
                  ))}
                  <label className="block"><Label>Footer line</Label><input className={inputCls} value={design.footer_line || ''} onChange={(e) => setD({ footer_line: e.target.value })} placeholder="Serving Idaho and beyond" /></label>
                </Section>
              </div>
              <div className="mt-4 flex items-center gap-3">
                <button type="button" onClick={saveDesign} className="rounded-full bg-twilight px-5 py-2 text-sm font-medium text-white">Save design</button>
                {designNote && <span className="text-sm text-ink-soft">{designNote}</span>}
              </div>
            </div>

            <div className="rounded-2xl border border-line bg-card p-5">
              <h2 className="font-fraunces text-xl text-ink">Write your emails</h2>
              <div className="mt-4 space-y-4">
                {(list || []).map((t) => (
                  <DesignGroup
                    key={t.key}
                    title={(EMAIL_TITLES as any)[t.key] ?? t.key}
                    hint={t.key === 'reminder' ? `Sent ${t.days ?? 7} days before the session` : EMAIL_WHEN[t.key]}
                    dim={!t.enabled}
                    right={
                      <button
                        type="button"
                        role="switch"
                        aria-checked={!!t.enabled}
                        aria-label="Send this email"
                        onClick={() => { const next = !t.enabled; patch(t.key, { enabled: next }); saveTemplate({ ...t, enabled: next }) }}
                        className={`relative h-6 w-11 shrink-0 rounded-full transition-colors ${t.enabled ? 'bg-twilight' : 'bg-line'}`}
                      >
                        <span className={`absolute top-0.5 h-5 w-5 rounded-full bg-white shadow transition-all ${t.enabled ? 'left-[22px]' : 'left-0.5'}`} />
                      </button>
                    }
                    stay
                    onOpen={() => setPreviewKey(t.key)}
                  >
                    {t.trigger === 'before_session' && (
                      <div className="flex items-center gap-3 text-sm text-ink">
                        <span>Send</span>
                        <span className="inline-flex items-center rounded-full border border-line bg-paper">
                          <button type="button" aria-label="One day earlier" onClick={() => patch(t.key, { days: Math.max(1, (t.days ?? 7) - 1) })} className="px-3 py-1.5 text-lg leading-none text-ink-soft">−</button>
                          <span className="w-8 text-center font-medium">{t.days ?? 7}</span>
                          <button type="button" aria-label="One day later" onClick={() => patch(t.key, { days: Math.min(60, (t.days ?? 7) + 1) })} className="px-3 py-1.5 text-lg leading-none text-ink-soft">+</button>
                        </span>
                        <span>days before the session</span>
                      </div>
                    )}
                    <label className="block"><Label>Subject</Label><input className={inputCls} value={t.subject} onChange={(e) => patch(t.key, { subject: e.target.value })} /></label>
                    <label className="block"><Label>Message</Label><textarea rows={8} className={inputCls} value={t.body} onChange={(e) => patch(t.key, { body: e.target.value })} /></label>
                    <label className="block"><Label>Button</Label><input className={inputCls} value={design.button_labels?.[t.key] ?? (t.key === 'booking' ? 'Sign, answer & pay' : t.key.startsWith('contract') ? 'Sign my contract' : 'Open my session')} onChange={(e) => setD({ button_labels: { ...(design.button_labels || {}), [t.key]: e.target.value } })} /></label>
                    <div>
                      <p className="text-xs text-ink-soft">Filled in automatically when the email sends. Type them in curly braces.</p>
                      <div className="mt-2 flex flex-wrap gap-1.5">
                        {[...FILL_BASE, ...(FILL_EXTRA[t.key] || [])].map((f) => (
                          <span key={f} className="rounded-full bg-paper px-2.5 py-1 text-xs text-ink-soft">{'{' + f + '}'}</span>
                        ))}
                      </div>
                    </div>
                    <div className="flex items-center gap-3">
                      <button type="button" onClick={() => { saveTemplate(t); saveDesign() }} className="rounded-full bg-twilight px-5 py-2 text-sm font-medium text-white">Save</button>
                      <button type="button" onClick={() => resetTemplate(t)} className="text-sm text-ink-soft underline">Reset to default</button>
                      {note[t.key] && <span className="text-sm text-ink-soft">{note[t.key]}</span>}
                    </div>
                  </DesignGroup>
                ))}
              </div>
            </div>
          </div>

          <div className="lg:sticky lg:top-6 lg:self-start">
            <div className="rounded-2xl border border-line bg-card p-4">
              <div className="mb-3 flex items-center justify-between">
                <span className="text-sm font-medium text-ink">Preview</span>
                <div className="flex gap-1">
                  <button type="button" onClick={() => setPhone(true)} className={`rounded-full border px-3 py-1 text-xs ${phone ? 'border-twilight text-twilight' : 'border-line text-ink-soft'}`}>Phone</button>
                  <button type="button" onClick={() => setPhone(false)} className={`rounded-full border px-3 py-1 text-xs ${!phone ? 'border-twilight text-twilight' : 'border-line text-ink-soft'}`}>Computer</button>
                </div>
              </div>
              {preview && (
                <>
                <iframe title="Email preview" srcDoc={preview.html} className="mx-auto block rounded-lg border border-line bg-white" style={{ width: phone ? 320 : '100%', maxWidth: '100%', height: 640 }} />
                </>
              )}
            </div>
            {preview && (
              <div className="mt-3 flex items-center justify-center gap-3">
                <button type="button" disabled={testBusy} onClick={sendTest} className="rounded-full bg-twilight px-8 py-3 text-base font-medium text-white transition hover:opacity-90 disabled:opacity-60">{testBusy ? 'Sending...' : 'Send me a test'}</button>
                {testNote && <span className="text-xs text-ink-soft">{testNote}</span>}
              </div>
            )}
          </div>
        </div>
      </main>
    </div>
  )
}
