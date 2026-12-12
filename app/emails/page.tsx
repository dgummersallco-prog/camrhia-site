'use client'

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

function FontPicker({ label, value, onChange }: { label: string; value: string; onChange: (k: string) => void }) {
  const [open, setOpen] = useState(false)
  const [cat, setCat] = useState('all')
  const box = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (!open) return
    const h = (e: MouseEvent) => { if (box.current && !box.current.contains(e.target as Node)) setOpen(false) }
    document.addEventListener('mousedown', h)
    return () => document.removeEventListener('mousedown', h)
  }, [open])
  const cats = Array.from(new Set(Object.values(FONTS).map((f) => f.cat)))
  const list = Object.entries(FONTS).filter(([, f]) => cat === 'all' || f.cat === cat)
  const cur = FONTS[value]
  return (
    <div ref={box}>
      <Label>{label}</Label>
      <button type="button" onClick={() => setOpen(!open)} className="mt-1 block w-full rounded-xl border border-line bg-card px-3 py-2 text-left text-lg text-ink" style={{ fontFamily: cur?.family }}>
        {cur?.label ?? 'Default (Georgia)'}
      </button>
      {open && (
        <div className="mt-2 rounded-xl border border-line bg-card p-3">
          <div className="mb-2 flex flex-wrap items-center gap-2">
            {['all', ...cats].map((c) => (
              <button key={c} type="button" onClick={() => setCat(c)} className={`rounded-full border px-3 py-1 text-xs capitalize ${cat === c ? 'border-twilight bg-twilight/10 text-twilight' : 'border-line text-ink-soft'}`}>{c}</button>
            ))}
            <button type="button" onClick={() => setOpen(false)} className="ml-auto rounded-full bg-twilight px-4 py-1 text-xs font-medium text-white">Done</button>
          </div>
          <div className="max-h-64 overflow-y-auto">
            {list.map(([k, f]) => (
              <button key={k} type="button" onClick={() => onChange(k)} className={`block w-full rounded-lg px-3 py-2 text-left text-xl hover:bg-paper ${k === value ? 'bg-paper' : ''}`} style={{ fontFamily: f.family }}>{f.label}</button>
            ))}
          </div>
        </div>
      )}
    </div>
  )
}

function Section({ title, children, open }: { title: string; children: React.ReactNode; open?: boolean }) {
  return (
    <details open={open} className="rounded-xl border border-line bg-paper">
      <summary className="cursor-pointer select-none px-4 py-3 text-sm font-medium text-ink">{title}</summary>
      <div className="space-y-4 px-4 pb-4">{children}</div>
    </details>
  )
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
      const { data: p } = await supabase!.from('profiles').select('studio_name, display_name, email_design, auto_send_booking_email').eq('id', user.id).maybeSingle()
      if (p?.studio_name) setStudio(p.studio_name)
      if (p?.display_name) setPerson(p.display_name)
      if (p?.email_design) setDesign(p.email_design as EmailDesign)
      setAutoSend((p as any)?.auto_send_booking_email === true)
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
        buttonLabel: design.button_labels?.[cur.key] || (cur.key === 'booking' ? 'Sign, answer & pay' : 'Open my session'),
        link: 'https://camrhia.com/c/preview',
        design,
      })
    : null

  return (
    <div className="min-h-screen bg-paper xl:pl-60">
      <link rel="stylesheet" href={FONT_HREF} />
      <DashboardHeader active="emails" />
      <main className="mx-auto max-w-6xl px-4 py-8">
        <h1 className="font-fraunces text-3xl text-ink">Booking emails</h1>
        <p className="mt-1 text-sm text-ink-soft">What your clients get, from your studio name. They never need an account or the app.</p>

        <div className="mt-6 grid gap-6 lg:grid-cols-[minmax(0,1fr)_380px]">
          <div className="space-y-6">
            <div className="rounded-2xl border border-line bg-card p-5">
              <h2 className="font-fraunces text-xl text-ink">When someone books</h2>
              <div className="mt-3 grid gap-3 sm:grid-cols-2">
                {([[false, 'Let me review first', 'The request lands in Booking requests, and the booking email goes out when you press Accept.'], [true, 'Send the booking email right away', 'Best for mini sessions and quick bookings.']] as [boolean, string, string][]).map(([v, title, text]) => (
                  <button key={title} type="button" onClick={() => chooseAutoSend(v)} className={'rounded-xl border p-4 text-left transition ' + (autoSend === v ? 'border-twilight bg-twilight/10' : 'border-line bg-card hover:border-twilight/60')}>
                    <span className="flex items-center gap-2 text-sm font-semibold text-ink">
                      <span className={'flex h-4 w-4 shrink-0 items-center justify-center rounded-full border ' + (autoSend === v ? 'border-twilight bg-twilight' : 'border-line')}>{autoSend === v && <span className="h-1.5 w-1.5 rounded-full bg-white" />}</span>
                      {title}
                    </span>
                    <span className="mt-1 block text-xs text-ink-soft">{text}</span>
                  </button>
                ))}
              </div>
            </div>
            <div className="rounded-2xl border border-line bg-card p-5">
              <h2 className="font-fraunces text-xl text-ink">1 Design your email</h2>
              <div className="mt-4 space-y-3">
                <Section title="Banner">
                  <ColorRow label="Banner color" value={design.banner_color || '#B59882'} onChange={(v) => setD({ banner_color: v })} />
                  <label className="mt-3 block"><Label>Banner title</Label><input className={inputCls} placeholder="Your studio name" value={design.banner_title ?? ''} onChange={(e) => setD({ banner_title: e.target.value })} /></label>
                  <FontPicker label="Title font" value={design.banner_font || ''} onChange={(k) => setD({ banner_font: k })} />
                  <ColorRow label="Title color" value={design.banner_text_color || '#FFFFFF'} onChange={(v) => setD({ banner_text_color: v })} />
                  <div className="mt-3">
                    <Label>Title size</Label>
                    <div className="flex items-center gap-2">
                      <input type="number" min={14} max={48} className={inputCls + ' !w-20 text-center'} value={design.banner_size || 26} onChange={(e) => setD({ banner_size: Math.min(48, Math.max(14, Number(e.target.value) || 26)) })} />
                      <button type="button" onClick={() => setD({ banner_size: Math.max(14, (design.banner_size || 26) - 1) })} className="h-10 w-10 rounded-full border border-line text-ink-soft transition hover:border-ink">-</button>
                      <button type="button" onClick={() => setD({ banner_size: Math.min(48, (design.banner_size || 26) + 1) })} className="h-10 w-10 rounded-full border border-line text-ink-soft transition hover:border-ink">+</button>
                      <span className="text-sm text-ink-soft">px</span>
                    </div>
                  </div>
                  <div className="mt-3">
                    <p className="text-sm font-medium text-ink">Logo</p>
                    <p className="mt-1 text-xs text-ink-soft">Shows at the top of your emails. A PNG with a clear background looks best.</p>
                    <div className="mt-2 flex flex-wrap items-center gap-3">
                      {design.logo_url && <img src={design.logo_url} alt="" className="h-12 max-w-[160px] rounded-lg object-contain" style={{ background: design.banner_color || '#B59882' }} />}
                      <button type="button" disabled={logoBusy} onClick={() => logoInput.current?.click()} className="rounded-xl border border-white/70 bg-white/60 px-4 py-2 text-sm font-medium text-ink transition hover:border-ink disabled:opacity-60">{logoBusy ? 'Uploading...' : design.logo_url ? 'Change logo' : 'Upload logo'}</button>
                      {design.logo_url && <button type="button" onClick={() => setD({ logo_url: '' })} className="text-xs font-medium text-ink-soft transition hover:text-red-700">Remove</button>}
                    </div>
                    {design.logo_url && (
                      <div className="mt-3 space-y-3">
                        <label className="block"><span className="text-sm font-medium text-ink">Logo size</span><input type="range" min={60} max={320} step={10} value={design.logo_size || 200} onChange={(e) => setD({ logo_size: Number(e.target.value) })} className="mt-1 w-full accent-twilight" /></label>
                        <label className="flex items-center gap-2 text-sm text-ink"><input type="checkbox" className="accent-twilight" checked={!!design.show_name} onChange={(e) => setD({ show_name: e.target.checked })} />Show my studio name under the logo</label>
                      </div>
                    )}
                    <input ref={logoInput} type="file" accept="image/png,image/jpeg,image/webp" className="hidden" onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ''; if (f) uploadLogo(f) }} />
                  </div>
                </Section>
                <Section title="Body">
                  <ColorRow label="Body color" value={design.body_color || '#FFFFFF'} onChange={(v) => setD({ body_color: v })} />
                  <FontPicker label="Body font" value={design.body_font || ''} onChange={(k) => setD({ body_font: k })} />
                </Section>
                <Section title="Button">
                  <ColorRow label="Button color" value={design.button_color || '#2A1F24'} onChange={(v) => setD({ button_color: v })} />
                  {defs.map((t) => (
                    <label key={t.key} className="block"><Label>Button wording: {(EMAIL_TITLES as any)[t.key] ?? t.key}</Label><input className={inputCls} value={design.button_labels?.[t.key] ?? (t.key === 'booking' ? 'Sign, answer & pay' : 'Open my session')} onChange={(e) => setD({ button_labels: { ...(design.button_labels || {}), [t.key]: e.target.value } })} /></label>
                  ))}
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
              <h2 className="font-fraunces text-xl text-ink">2 Write your emails</h2>
              <div className="mt-4 space-y-4">
                {(list || []).map((t) => (
                  <div key={t.key} className={`cursor-pointer rounded-xl border p-4 ${previewKey === t.key ? 'border-twilight' : 'border-line'}`} onClick={() => setPreviewKey(t.key)}>
                    <div className="flex items-center justify-between gap-3">
                      <div className="flex items-center gap-2 text-base font-medium text-ink">
                        <svg viewBox="0 0 24 24" className={'h-4 w-4 shrink-0 text-ink-soft transition ' + (previewKey === t.key ? 'rotate-90' : '')} fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round"><path d="m9 6 6 6-6 6" /></svg>
                        {(EMAIL_TITLES as any)[t.key] ?? t.key}
                      </div>
                      <label className="flex items-center gap-2 text-sm text-ink-soft">
                        <input type="checkbox" className="accent-twilight" checked={!!t.enabled} onChange={(e) => patch(t.key, { enabled: e.target.checked })} /> On
                      </label>
                    </div>
                    {t.trigger === 'before_session' && (
                      <label className="mt-3 flex items-center gap-2 text-sm text-ink">
                        Send
                        <input type="number" min={1} max={60} value={t.days ?? 7} onChange={(e) => patch(t.key, { days: Number(e.target.value) })} className="w-20 rounded-xl border border-line bg-paper px-3 py-1.5 text-sm" />
                        days before the session
                      </label>
                    )}
                    <label className={'mt-3 ' + (previewKey === t.key ? 'block' : 'hidden')}><Label>Subject</Label><input className={inputCls} value={t.subject} onChange={(e) => patch(t.key, { subject: e.target.value })} /></label>
                    <label className={'mt-3 ' + (previewKey === t.key ? 'block' : 'hidden')}><Label>Message</Label><textarea rows={8} className={inputCls} value={t.body} onChange={(e) => patch(t.key, { body: e.target.value })} /></label>
                    <p className={'mt-2 text-xs text-ink-soft ' + (previewKey === t.key ? '' : 'hidden')}>Fill-ins: {String(EMAIL_FIELDS)}</p>
                    <div className={'mt-3 items-center gap-3 ' + (previewKey === t.key ? 'flex' : 'hidden')}>
                      <button type="button" onClick={() => saveTemplate(t)} className="rounded-full bg-twilight px-5 py-2 text-sm font-medium text-white">Save</button>
                      <button type="button" onClick={() => resetTemplate(t)} className="text-sm text-ink-soft underline">Reset to default</button>
                      {note[t.key] && <span className="text-sm text-ink-soft">{note[t.key]}</span>}
                    </div>
                  </div>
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
                <button type="button" disabled={testBusy} onClick={sendTest} className="rounded-full border border-line px-3 py-1 text-xs text-ink-soft transition hover:border-twilight hover:text-twilight disabled:opacity-60">{testBusy ? 'Sending...' : 'Send me a test'}</button>
                {testNote && <span className="text-xs text-ink-soft">{testNote}</span>}
              </div>
            )}
          </div>
        </div>
      </main>
    </div>
  )
}
