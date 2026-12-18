'use client'

import { Addons } from '../Addons'
import { Select } from '@/app/components/Select'
import { useSiteBase } from '@/app/site/useSiteBase'
import { installPreviewGlow } from '@/lib/previewGlow'
import { installPreviewPick } from '@/lib/previewPick'
import { installPreviewSections } from '@/lib/previewSections'
import { applyPhotoFx, applyBtnFx, applyBoxFx, applySecAccent } from '@/lib/photoFx'
import React, { useEffect, useState } from 'react'
import { supabase } from '@/lib/supabase'
import { DateCheckWidget } from '../../../p/[token]/DateCheckWidget'
import { FaqAccordion } from '../../../p/[token]/FaqAccordion'
import { resolveTheme, NAV_DEFAULTS, FONT_OPTIONS } from '@/lib/siteTheme'
import { sitePackagesOf } from '@/lib/sitePackages'
import { SiteNav } from '../SiteNav'
import { BookingDesign, BOOK_ALL, BOOK_NOCAL } from './BookingDesigns'
import CustomJs from '@/app/site/CustomJs'
import { blogPosts } from '@/lib/blog'
import { sanitizeCss } from '@/lib/safeCss'
import { DateInput } from '@/app/components/DateInput'

const SESSION_TYPES = [
  'Wedding', 'Engagement', 'Proposal', 'Family', 'Maternity', 'Newborn', 'Senior',
  'Headshots', 'Branding', 'Graduation', 'Sports / Team', 'Boudoir', 'Other',
]
const APP_STORE_URL = 'https://apps.apple.com/app/id6800011162'
const STORAGE_BASE = process.env.NEXT_PUBLIC_SUPABASE_URL
  ? `${process.env.NEXT_PUBLIC_SUPABASE_URL}/storage/v1/object/public/portfolio/`
  : ''

export function AvailabilityView({ initial, token }: { initial: Record<string, any>; token: string }) {
  const [r, setR] = useState<Record<string, any>>(initial)
  const [isPreview, setIsPreview] = useState(false)
  const [sending, setSending] = useState(false)
  const [sent, setSent] = useState(false)
  const [instant, setInstant] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [phone, setPhone] = useState('')
  const [sessionType, setSessionType] = useState('')
  const [packageId, setPackageId] = useState('')
  const [date, setDate] = useState('')
  const [time, setTime] = useState('')
  const [city, setCity] = useState('')
  const [message, setMessage] = useState('')
  const [website, setWebsite] = useState('')
  const [msgOpen, setMsgOpen] = useState(false)
  const [msgBusy, setMsgBusy] = useState(false)
  const [msgSent, setMsgSent] = useState(false)
  const [msgErr, setMsgErr] = useState<string | null>(null)
  const [mName, setMName] = useState('')
  const [mEmail, setMEmail] = useState('')
  const [mText, setMText] = useState('')
  const [isClient, setIsClient] = useState(false)
  const [inquiryId, setInquiryId] = useState<string | null>(null)
  const [count, setCount] = useState(5)
  const [blocked, setBlocked] = useState<string[]>([])
  const [rules, setRules] = useState<{ start?: string; end?: string; notice?: number }>({})
  useEffect(() => {
    const pid = initial?.photographer_id
    if (!pid) return
    fetch('/api/book/blocked?pid=' + encodeURIComponent(pid)).then((x) => x.json()).then((j) => { setBlocked(j.dates ?? []); setRules({ start: j.hours?.start, end: j.hours?.end, notice: j.notice ?? undefined }) }).catch(() => {})
  }, [initial?.photographer_id])

  useEffect(() => {
    if (new URLSearchParams(window.location.search).get('preview') !== '1') return
    setIsPreview(true)
    if (new URLSearchParams(window.location.search).get('sent') === '1') { setSent(true); setName('Alex'); setEmail('alex@example.com') }
    function onMsg(e: MessageEvent) {
      const d = e.data as { type?: string; patch?: Record<string, any> } | null
      if (d && d.type === 'camrhia-preview' && d.patch) setR((prev) => ({ ...prev, ...d.patch }))
    }
    window.addEventListener('message', onMsg)
    window.parent?.postMessage({ type: 'camrhia-preview-ready', ...(() => { const seg = window.location.pathname.split('/').filter(Boolean); const base = seg[0] === 'site' ? 2 : 0; const rest = seg[base]; const page = rest === 'about' ? 'about' : rest === 'galleries' ? 'galleries' : rest === 'g' ? 'gallery' : rest === 'availability' ? 'availability' : !rest ? 'home' : null; return { page, gid: rest === 'g' ? seg[base + 1] ?? null : null } })() }, '*')
    return () => window.removeEventListener('message', onMsg)
  }, [])

  useEffect(() => {
    async function prefill() {
      const sb = supabase
      if (!sb) return
      const { data: sess } = await sb.auth.getSession()
      const u = sess.session?.user
      if (!u) return
      const { data: p } = await sb.from('profiles').select('account_type, couple_names, first_name, last_name, display_name').eq('id', u.id).maybeSingle()
      const pr = p as { account_type?: string; couple_names?: string; first_name?: string; last_name?: string; display_name?: string } | null
      if (pr?.account_type !== 'couple') return
      setIsClient(true)
      setEmail(u.email ?? '')
      setName(pr.couple_names || [pr.first_name, pr.last_name].filter(Boolean).join(' ') || pr.display_name || '')
    }
    prefill()
  }, [])

  const t = resolveTheme(r)
  const siteFaq = (r as any).site_settings?.faq
  const bookFaq = (Array.isArray(siteFaq) ? siteFaq : (r.faq ?? [])) as any[]
  const { accent, ink, soft, line, bg } = t
  const studio: string = r.studio_name ?? r.display_name ?? 'Studio'
  const qs = isPreview ? '?preview=1' : ''
  const base = useSiteBase(token)
  const homeHref = base || '/'
  const logo: string | null = null
  const photoPath: string | null = t.hero.photos[0] ?? ((Array.isArray(r.cover_paths) && r.cover_paths[0]) || r.cover_path || null)
  const photo = photoPath ? STORAGE_BASE + photoPath : null
  const L = t.availability.layout
  const bookDesign = String((r as any).site_settings?.bookDesign ?? '')
  const designed = BOOK_ALL.includes(bookDesign)
  const calOn = t.calendar.show && !BOOK_NOCAL.includes(bookDesign)
  const pics = ((t.hero.photos?.length ? t.hero.photos : Array.isArray(r.cover_paths) ? r.cover_paths : []) as string[]).filter(Boolean).slice(0, 4).map((p) => STORAGE_BASE + p)
  const navOv: string | undefined = designed ? ({ louise: pics.length ? '#ffffff' : ink, placid: ink, lucerne: '#f3ead8' } as Record<string, string>)[bookDesign] : undefined

  useEffect(() => installPreviewGlow(), [])
  useEffect(() => installPreviewPick(), [])
  useEffect(() => installPreviewSections(), [])
  useEffect(() => {
    const ss = (r as any).site_settings
    applyPhotoFx(ss?.photoFx, ss?.slotPics, (pp: string) => (pp ? (/^https?:/.test(pp) ? pp : STORAGE_BASE + pp) : null))
    applyBtnFx(ss?.btnFx)
    applyBoxFx(ss?.boxFx)
    document.body.dataset.camGroups = JSON.stringify(ss?.boxGroups ?? [])
    applySecAccent(ss?.secStyle, accent)
  }, [r, accent, sent, isPreview])
  const bkSt = ((r as any).site_settings?.secStyle?.booking ?? {}) as { bg?: string; text?: string; pic?: string; amt?: number; form?: string }
  const okHex = (v?: string) => (v && /^#[0-9a-fA-F]{3,8}$/.test(v) ? v : null)
  const pageBg = okHex(bkSt.bg) ?? bg
  const bkf = ((r as any).site_settings?.secStyle?.bookform ?? {}) as { bg?: string; text?: string; pt?: number; pb?: number }
  const labEl = ((r as any).site_settings?.el?.book_lab ?? {}) as { color?: string }
  const fcol = okHex(labEl.color) ?? okHex(bkf.text) ?? okHex(bkSt.form)
  const fbg = okHex(bkf.bg)
  const bookCss = (okHex(bkSt.bg) ? `#booking{background:${okHex(bkSt.bg)} !important}` : '') + (okHex(bkSt.text) ? `#booking{color:${okHex(bkSt.text)} !important}` : '') + (fcol ? `#book-form,#book-form label,#book-form input:not([aria-hidden]),#book-form textarea,#book-form button[aria-haspopup]{color:${fcol} !important}` : '')

  useEffect(() => {
    if (!isPreview) return
    const card = document.getElementById('bookform')?.parentElement
    if (!card) return
    card.setAttribute('data-sec', 'bookform')
    card.setAttribute('data-name', 'Booking form')
    return () => { card.removeAttribute('data-sec'); card.removeAttribute('data-name') }
  }, [isPreview, sent])

  useEffect(() => {
    if (true as boolean) return
    if (count <= 0) { window.location.href = APP_STORE_URL; return }
    const id = setTimeout(() => setCount((c) => c - 1), 1000)
    return () => clearTimeout(id)
  }, [sent, isClient, isPreview, count, t.availability.redirect])
  const head: React.CSSProperties = { fontFamily: t.head, fontWeight: 500, letterSpacing: '0.01em' }
  const input: React.CSSProperties = {
    width: '100%', boxSizing: 'border-box', padding: '12px 14px', fontSize: 16, border: `1px solid ${line}`,
    borderRadius: 10, background: '#fff', color: '#2A1F24', fontFamily: t.body,
  }
  const label: React.CSSProperties = {
    fontSize: 10.5, opacity: 0.62, letterSpacing: '0.18em', textTransform: 'uppercase', color: soft, marginBottom: 6, display: 'block', fontFamily: t.body,
  }
  const stepLabel: React.CSSProperties = { fontSize: 11, letterSpacing: '0.25em', textTransform: 'uppercase', color: accent, marginBottom: 14, fontFamily: t.body }
  const primary: React.CSSProperties = { background: accent, color: t.btnText, border: 'none', borderRadius: t.radius, padding: '15px 28px', fontSize: 12, letterSpacing: '0.22em', textTransform: 'uppercase', cursor: 'pointer', fontFamily: t.body }

  async function submit(e: React.FormEvent) {
    e.preventDefault()
    if (!supabase) { setError('Something went wrong. Please try again.'); return }
    setSending(true)
    setError(null)
    if (isClient) {
      const key = sessionType.toLowerCase().startsWith('sports') ? 'sports' : sessionType.toLowerCase()
      const { data: iid, error: ce } = await supabase.rpc('client_start_inquiry', {
        p_photographer_id: r.photographer_id,
        p_names: name,
        p_phone: phone || null,
        p_session_type: key || null,
        p_date: date || null,
        p_city: city || null,
        p_state: null,
        p_note: message || null,
        p_package_id: packageId || null,
      })
      setSending(false)
      if (ce) { setError(ce.message); return }
      setInquiryId(iid as string)
      setSent(true)
      return
    }
    let bk: { ok: boolean; j: any } = { ok: false, j: {} }
    try {
      const res = await fetch('/api/book', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          photographerId: r.photographer_id, name, email, phone: phone || null,
          sessionType: sessionType || null, date: date || null, time: time || null, packageId: packageId || null,
          city: city || null, message: message || null, website: website || null,
        }),
      })
      bk = { ok: res.ok, j: await res.json().catch(() => ({})) }
    } catch {}
    setSending(false)
    if (!bk.ok) { setError(bk.j.error || 'Something went wrong. Please try again.'); return }
    setInstant(bk.j.instant === true)
    setSent(true)
  }

  async function sendMsg(e: React.FormEvent) {
    e.preventDefault()
    setMsgBusy(true)
    setMsgErr(null)
    let ok = false
    let err = ''
    try {
      const res = await fetch('/api/book/message', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ photographerId: r.photographer_id, name: mName, email: mEmail, message: mText, website: website || null }),
      })
      ok = res.ok
      if (!ok) { const j = await res.json().catch(() => ({})); err = j.error || '' }
    } catch {}
    setMsgBusy(false)
    if (!ok) { setMsgErr(err || 'Something went wrong. Please try again.'); return }
    setMsgSent(true)
  }

  const cal = t.calendar.sync
    ? {
        dayColor: (r as any).site_settings?.calendar?.day ?? r.openings_cal_day_color, selectedColor: (r as any).site_settings?.calendar?.selected ?? r.openings_cal_selected_color, monthColor: (r as any).site_settings?.calendar?.month ?? r.openings_cal_month_color,
        availableColor: (r as any).site_settings?.calendar?.available ?? r.openings_cal_available_color, unavailableColor: (r as any).site_settings?.calendar?.unavailable ?? r.openings_cal_unavailable_color,
        resultTextColor: (r as any).site_settings?.calendar?.resultText ?? r.openings_cal_result_text_color, bgColor: (r as any).site_settings?.calendar?.bg ?? r.openings_cal_bg_color ?? '#FFFFFF',
      }
    : {
        dayColor: t.calendar.day, selectedColor: t.calendar.selected, monthColor: t.calendar.month,
        availableColor: t.calendar.available, unavailableColor: t.calendar.unavailable,
        resultTextColor: soft, bgColor: t.calendar.bg,
      }

  const showPhoto = false && !!photo
  const stacked = L === 'centered'
  const between = L === 'between' && t.calendar.show && !designed
  const photoPos: string = (r as any).site_settings?.availability?.photoPos ?? 'side'
  const photoSide = showPhoto && photoPos === 'side'
  const photoBack = showPhoto && photoPos === 'background'
  const photoAbove = showPhoto && photoPos === 'above'

  const headerBlock = (
    <div id="book-head">
      <h1 className="el-book_title text-center" style={{ ...head, fontFamily: t.availability.family, fontSize: 'var(--book-h)', lineHeight: 1.1 }}>{t.availability.title}</h1>
      <p className="el-book_intro mx-auto mt-4 max-w-md whitespace-pre-line text-center text-[15px] leading-relaxed" style={{ color: soft }}>{t.availability.intro}</p>
    </div>
  )

  const sentBlock = (
    <div id="book-sent" className="rounded-2xl p-6" style={{ background: '#fff', border: `1px solid ${line}`, lineHeight: 1.6 }}>
      <h2 style={{ ...head, fontSize: 28 }}>Thank you{name ? `, ${name.split(' ')[0]}` : ''}.</h2>
      <p className="mt-3 whitespace-pre-line text-[15px]" style={{ color: soft }}>
        {!isClient
          ? (instant
            ? `We just emailed ${email} with a link to sign your agreement, answer a few questions and pay your deposit. Check your inbox, and your spam folder if you do not see it.`
            : `${studio} has your request and will email you at ${email} soon to confirm your date and send the next steps.`)
          : (t.availability.success ?? `${studio} has your request and will reach out soon.`)}
      </p>
      {false && (
        <p className="mt-5 text-[13px]" style={{ color: soft }}>Taking you to the app in {count}…</p>
      )}
      {inquiryId && (
        <a href={`/my/inquiry/${inquiryId}?s=${encodeURIComponent(studio)}`} className="mt-6 block text-center" style={primary}>Open your conversation</a>
      )}
      {isClient && <a href={APP_STORE_URL} className="mt-4 block text-center" style={primary}>Get the Camrhia app</a>}
    </div>
  )

  const calBlock = t.calendar.show ? (
    <section id="book-cal" style={{ zoom: 'var(--cal, 100%)' }}>
      <p className="el-book_step" style={stepLabel}>{between ? 2 : 1} · Pick a date</p>
      <DateCheckWidget photographerId={r.photographer_id} accent={accent} fontFamily={t.head} {...cal} onPick={(d) => setDate(d)} />
    </section>
  ) : null

  const sendBtn = (
    <button id="book-btn" form="book-form" type="submit" disabled={sending} className="cr-btn bk-btn" style={{ ...primary, opacity: sending ? 0.6 : 1 }}>{sending ? 'Sending…' : t.availability.button}</button>
  )

  const bf = ((r as any).site_settings?.bookForm ?? {}) as { hide?: Record<string, boolean>; tFont?: string; tColor?: string; eFont?: string; eColor?: string; eSize?: number; eOp?: number; eShadow?: number }
  const hid = bf.hide ?? {}
  const nrm = (v?: string | null) => String(v ?? '').toLowerCase().replace(/[^a-z0-9]/g, '')
  const pkgAll = (() => {
    const own = sitePackagesOf(r as any)
    const base0 = own.length > 0 ? own : (((r as any).site_packages ?? []) as { id: string; title: string; price: string | null }[]).map((p) => ({ ...p, description: null as string | null, session_type: null as string | null }))
    const ov = ((r as any).site_settings?.pkgOver ?? {}) as Record<string, any>
    return base0.map((pk) => ({ ...pk, ...(ov[pk.id]?.title !== undefined ? { title: ov[pk.id].title as string } : {}), ...(ov[pk.id]?.price !== undefined ? { price: ov[pk.id].price as string | null } : {}) }))
  })()
  const sn = nrm(sessionType)
  const pkgList = pkgAll.filter((pk) => !sn || !pk.session_type || nrm(pk.session_type).includes(sn) || sn.includes(nrm(pk.session_type)))
  const hideRow = (k: string): React.CSSProperties | undefined => (hid[k] ? { display: 'none' } : undefined)

  const formBlock = (
    <div id="bookform">
    <form id="book-form" onSubmit={submit} className="grid gap-4">
      <p className="el-book_step" style={stepLabel}>{calOn && !between ? 2 : 1} · Tell me about your day</p>
      <div><label className="el-book_lab" style={label}>Your name *</label>
        <input style={input} value={name} onChange={(e) => setName(e.target.value)} required maxLength={100} autoComplete="name" /></div>
      <div><label className="el-book_lab" style={label}>Email *</label>
        <input style={input} type="email" value={email} onChange={(e) => setEmail(e.target.value)} required maxLength={200} autoComplete="email" /></div>
      <div style={hideRow('phone')}><label className="el-book_lab" style={label}>Phone (optional)</label>
        <input style={input} type="tel" value={phone} onChange={(e) => setPhone(e.target.value)} maxLength={40} autoComplete="tel" /></div>
      <div style={hideRow('type')}><label className="el-book_lab" style={label}>What are you looking for?</label>
        <Select style={{ width: '100%' }} value={sessionType} onChange={(e) => { setSessionType(e.target.value); setPackageId('') }}>
          <option value="">Choose a session type</option>
          {SESSION_TYPES.map((s) => <option key={s} value={s}>{s}</option>)}
        </Select></div>
      {pkgList.length > 0 && !hid.package && (
        <div><label className="el-book_lab" style={label}>Package (optional)</label>
          <Select style={{ width: '100%' }} value={packageId} onChange={(e) => setPackageId(e.target.value)}>
            <option value="">Not sure yet</option>
            {pkgList.map((pk) => <option key={pk.id} value={pk.id}>{pk.title}{pk.price ? ' · ' + pk.price : ''}</option>)}
          </Select></div>
      )}
      <div style={hideRow('date')}><label className="el-book_lab" style={label}>Date</label>
        <DateInput style={input} value={date} disabledDates={blocked} min={rules.notice ? (() => { const d = new Date(); d.setDate(d.getDate() + (rules.notice as number)); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0') })() : undefined} onChange={(e) => setDate(e.target.value)} /></div>
      <div><label className="el-book_lab" style={label}>Preferred time (optional)</label>
        <input style={input} type="time" value={time} min={rules.start} max={rules.end} onChange={(e) => { let v = e.target.value; if (v && rules.start && v < rules.start) v = rules.start; if (v && rules.end && v > rules.end) v = rules.end; setTime(v) }} /></div>
      <div style={hideRow('city')}><label className="el-book_lab" style={label}>Location (city)</label>
        <input style={input} value={city} onChange={(e) => setCity(e.target.value)} maxLength={100} placeholder="Where would the session be?" /></div>
      <div className="bk-wide" style={hideRow('message')}><label className="el-book_lab" style={label}>Message</label>
        <textarea style={{ ...input, minHeight: 100, resize: 'vertical' }} value={message} onChange={(e) => setMessage(e.target.value)} maxLength={2000} placeholder="Tell me a little about what you have in mind" /></div>
      <input tabIndex={-1} autoComplete="off" aria-hidden="true" value={website} onChange={(e) => setWebsite(e.target.value)}
        style={{ position: 'absolute', left: '-9999px', width: 1, height: 1, opacity: 0 }} />
      {error && <p style={{ margin: 0, color: '#B83232', fontSize: 14 }}>{error}</p>}
      {!between && sendBtn}
    </form>
    {!isClient && (
      <div id="book-msg" style={{ marginTop: 28, textAlign: 'center', fontFamily: t.body }}>
        {msgSent ? (
          <p style={{ margin: 0, fontSize: 14, color: soft, lineHeight: 1.6 }}>Thank you. Your message is on its way to {studio}, and they will reply to {mEmail}.</p>
        ) : !msgOpen ? (
          <button type="button" onClick={() => { setMName(name); setMEmail(email); setMsgOpen(true) }} style={{ background: 'none', border: 0, cursor: 'pointer', color: soft, textDecoration: 'underline', fontSize: 14, fontFamily: t.body }}>Not ready to book? Send a message</button>
        ) : (
          <form onSubmit={sendMsg} className="grid gap-3" style={{ textAlign: 'left' }}>
            <div><label className="el-book_lab" style={label}>Your name *</label>
              <input style={input} value={mName} onChange={(e) => setMName(e.target.value)} required maxLength={100} autoComplete="name" /></div>
            <div><label className="el-book_lab" style={label}>Email *</label>
              <input style={input} type="email" value={mEmail} onChange={(e) => setMEmail(e.target.value)} required maxLength={200} autoComplete="email" /></div>
            <div><label className="el-book_lab" style={label}>Message *</label>
              <textarea style={{ ...input, minHeight: 100, resize: 'vertical' }} value={mText} onChange={(e) => setMText(e.target.value)} required maxLength={2000} placeholder="What would you like to ask?" /></div>
            {msgErr && <p style={{ margin: 0, color: '#B83232', fontSize: 14 }}>{msgErr}</p>}
            <button type="submit" disabled={msgBusy} className="cr-btn" style={{ ...primary, opacity: msgBusy ? 0.6 : 1 }}>{msgBusy ? 'Sending…' : 'Send message'}</button>
          </form>
        )}
      </div>
    )}
    </div>
  )

  return (
    <>
      <link rel="stylesheet" href={t.fontsHref} />
      {[bf.tFont, bf.eFont].map((k) => (k && (FONT_OPTIONS as any)[k]?.gf ? <link key={k} rel="stylesheet" href={'https://fonts.googleapis.com/css2?family=' + (FONT_OPTIONS as any)[k].gf + '&display=swap'} /> : null))}
      <style>{`${t.cssVars}html{font-size:var(--text)}html,body{background:${pageBg}}${bookCss}
#book-form{gap:1.9rem 2.25rem !important}
${fbg ? `*:has(> #bookform){background:${fbg} !important}#bookform{background:${fbg}}` : ''}
${typeof bkf.pt === 'number' || typeof bkf.pb === 'number' ? `#bookform{padding:${Number(bkf.pt) || 0}px 0 ${Number(bkf.pb) || 0}px}` : ''}

${okHex(bf.eColor) ? `#book-form ::placeholder{color:${okHex(bf.eColor)} !important;opacity:1 !important}#book-form button[aria-haspopup]{color:${okHex(bf.eColor)} !important}` : ''}${bf.eFont && FONT_OPTIONS[bf.eFont] ? `#book-form ::placeholder,#book-form button[aria-haspopup]{font-family:${FONT_OPTIONS[bf.eFont].family} !important}` : ''}
${bf.eSize ? `#book-form ::placeholder,#book-form button[aria-haspopup]{font-size:${bf.eSize}px !important}` : ''}${typeof bf.eOp === 'number' ? `#book-form ::placeholder{opacity:${bf.eOp} !important}#book-form button[aria-haspopup] span{opacity:${bf.eOp} !important}` : ''}${bf.eShadow ? `#book-form ::placeholder,#book-form button[aria-haspopup] span{text-shadow:0 1px ${bf.eShadow}px rgba(0,0,0,.45)}` : ''}
#book-form label{display:block !important;letter-spacing:.2em !important;text-transform:uppercase !important;margin:0 0 2px !important;font-weight:500 !important}
#book-form input:not([aria-hidden]),#book-form select,#book-form textarea{background:transparent !important;border:0 !important;border-bottom:1px solid ${line} !important;border-radius:0 !important;box-shadow:none !important;padding:11px 2px !important;font-size:16px !important;width:100% !important;outline:none !important;transition:border-color .2s}
#book-form textarea{min-height:84px !important;line-height:1.55}
#book-form button[aria-haspopup]{background:transparent !important;border:0 !important;border-bottom:1px solid ${line} !important;border-radius:0 !important;box-shadow:none !important;padding:11px 26px 11px 2px !important;font-size:16px !important;color:inherit;font-family:inherit}
#book-form button[aria-haspopup]+svg{right:2px !important;color:inherit !important;opacity:.7}
#book-form button[aria-haspopup] span{opacity:1 !important}
#book-form input:not([aria-hidden]):focus,#book-form select:focus,#book-form textarea:focus{border-bottom-color:currentColor !important}
#book-form ::placeholder{opacity:.4}
#book-form .bk-btn,#book-btn{width:100% !important;border-radius:0 !important;padding:18px 28px !important;font-size:12px !important;letter-spacing:.24em !important;text-transform:uppercase !important;margin-top:.5rem}
`}</style>
      <div id={photoBack ? 'book-photo' : undefined} style={{ background: photoBack ? `linear-gradient(color-mix(in srgb, ${bg} 82%, transparent), color-mix(in srgb, ${bg} 82%, transparent)), url("${photo}") center / cover fixed` : pageBg, color: ink, fontFamily: t.body, minHeight: '100vh', ...(navOv ? { position: 'relative' as const } : {}) }}>
        <CustomJs code={String((r as any).site_settings?.custom_js ?? '')} />
        {(() => { const cc = sanitizeCss((r as any).site_settings?.custom_css); return cc ? <style dangerouslySetInnerHTML={{ __html: cc }} /> : null })()}
        <Addons list={(r as any).site_settings?.addons} accent={t.accent} pics={(r as any).site_settings?.slotPics} />
        <SiteNav overlay={navOv} t={t} logo={logo} name={studio} homeHref={`${homeHref}${qs}`} headStyle={head} items={([['home', `${homeHref}${qs}`], ['galleries', `${base}/galleries${qs}`], ['about', `${base}/about${qs}`], ['book', `${base}/availability${qs}`], ...((blogPosts((r as any).site_settings).length || ((r as any).site_settings)?.structure) ? [['blog', `${base}/blog${qs}`]] : []), ...t.extraPages.map((e) => [e.id, `${base}/p/${e.id}${qs}`] as [string, string])] as [string, string][]).filter(([k]) => !t.menu.hidden.includes(k) && !(t.pagesOff as string[]).includes(k) && !(k === 'galleries' && !isPreview && !(((r as any).site_galleries ?? []) as any[]).some((g) => (g.photos ?? []).length > 0))).map(([k, h]) => ({ key: k, href: h, label: (t.menu.labels as Record<string, string | undefined>)[k]?.trim() || (NAV_DEFAULTS as Record<string, string>)[k] || t.extraPages.find((e) => e.id === k)?.label || k, active: k === 'book' }))} />

        {photoAbove && (
          <div id="book-photo" className="mx-auto max-w-5xl px-6 pt-4">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={photo} alt="" className="w-full object-cover" style={{ aspectRatio: '21/9' }} />
          </div>
        )}

        <section id="booking">
        {designed ? (
          <BookingDesign design={bookDesign} sent={sent} title={t.availability.title} intro={t.availability.intro} h1Style={{ ...head, fontFamily: t.availability.family, fontSize: 'var(--book-h)', lineHeight: 1.1 }} calBlock={calBlock} formBlock={formBlock} sentBlock={sentBlock} pics={pics} ink={ink} soft={soft} line={line} bg={bg} bgColor={okHex(bkSt.bg) ?? undefined} bgPic={(() => { const sp = String((r as any).site_settings?.slotPics?.['bookbg:0'] ?? ''); return sp ? (/^https?:/.test(sp) ? sp : STORAGE_BASE + sp) : bkSt.pic === 'none' ? null : undefined })()} bgAmt={typeof bkSt.amt === 'number' ? bkSt.amt : 100} />
        ) : (
        <div className={photoSide ? 'mx-auto grid max-w-6xl gap-8 px-6 pt-4 md:grid-cols-[5fr_7fr] md:gap-12' : ''}>
          {photoSide && (
            <div id="book-photo" className="md:sticky md:top-6 md:self-start">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={photo as string} alt="" className="aspect-[16/10] w-full object-cover md:aspect-[4/5]" />
            </div>
          )}
          <main id="book-main" className={photoSide ? 'mx-auto w-full max-w-xl pb-24 pt-4' : `mx-auto px-6 pb-24 pt-8 ${!stacked && !sent && calBlock ? 'max-w-5xl' : 'max-w-xl'}`}>
          {headerBlock}
          {sent ? (
            <div className="mt-10">{sentBlock}</div>
          ) : between ? (
            <div className="mt-10 grid gap-10">{formBlock}{calBlock}{sendBtn}</div>
          ) : !stacked && !photoSide && calBlock ? (
            <div className="mt-10 grid gap-10 md:grid-cols-2 md:items-start md:gap-14">{calBlock}{formBlock}</div>
          ) : (
            <div className="mt-10 grid gap-10">{calBlock}{formBlock}</div>
          )}
        </main>
        </div>
        )}
        </section>
        {!sent && t.orderBook.includes('faq') && bookFaq.length > 0 && (
          <section id="book-faq-sec" className="mx-auto max-w-2xl px-6 pb-24">
            <h2 className="el-book_faq mb-6 text-center" style={{ ...head, fontSize: 28, color: ink }}>{t.titles.faq}</h2>
            <FaqAccordion items={bookFaq} questionClassName="el-faq_q" answerClassName="el-faq_a" questionStyle={{ fontFamily: t.head, fontSize: 20, color: ink }} answerStyle={{ fontFamily: t.body, fontSize: 15, color: soft, lineHeight: 1.7 }} />
          </section>
        )}
      </div>
    </>
  )
}
