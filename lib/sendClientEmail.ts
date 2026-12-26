import { adminDb } from '@/lib/stripeServer'
import { DEFAULT_EMAIL_TEMPLATES, fillEmail } from '@/lib/emailDefaults'
import { renderEmail, type EmailDesign } from '@/lib/emailRender'

const FROM_ADDRESS = process.env.EMAIL_FROM_ADDRESS || 'bookings@camrhia.com'

export async function sendDirectEmail(opts: {
  to: string
  studio: string
  subject: string
  bodyText: string
  buttonLabel: string
  link: string
  design?: EmailDesign | null
  replyTo?: string
}): Promise<{ sent: boolean; reason?: string }> {
  const apiKey = process.env.RESEND_API_KEY
  if (!apiKey) return { sent: false, reason: 'no api key' }
  const to = String(opts.to || '').trim()
  if (!to) return { sent: false, reason: 'no recipient email' }

  const { html, text } = renderEmail({
    studio: opts.studio,
    bodyText: opts.bodyText,
    buttonLabel: opts.buttonLabel,
    link: opts.link,
    design: opts.design ?? null,
  })
  const fromName = opts.studio.replace(/["<>]/g, '') || 'Camrhia'
  const payload: Record<string, unknown> = {
    from: '"' + fromName + '" <' + FROM_ADDRESS + '>',
    to: [to],
    subject: opts.subject,
    html,
    text,
  }
  if (opts.replyTo) payload.reply_to = opts.replyTo

  const res = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: { Authorization: 'Bearer ' + apiKey, 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  })
  if (!res.ok) return { sent: false, reason: 'resend ' + res.status }
  return { sent: true }
}

export async function sendClientEmail(opts: {
  weddingId: string
  key: string
  lineId?: string
  suggestion?: string
  bodyOverride?: string
  linkOverride?: string
  subjectOverride?: string
  buttonOverride?: string
  includePortalFooter?: boolean
  dropQuestionnaireFromNudge?: boolean
}): Promise<{ sent: boolean; reason?: string }> {
  const apiKey = process.env.RESEND_API_KEY
  if (!apiKey) return { sent: false, reason: 'no api key' }
  const db = adminDb()

  const { data: wd } = await db
    .from('weddings')
    .select('owner_id, names, wedding_date, session_type, client_email, client_token, gallery_url, gallery_password, ask_questions, ask_contract, ask_payment')
    .eq('id', opts.weddingId)
    .maybeSingle()
  const w: any = wd
  if (!w || !w.client_email) return { sent: false, reason: 'no client email' }

  const [profR, tplR] = await Promise.all([
    db.from('profiles').select('studio_name, display_name, email_design').eq('id', w.owner_id).maybeSingle(),
    db.from('email_templates').select('subject, body, enabled').eq('owner_id', w.owner_id).eq('key', opts.key).maybeSingle(),
  ])
  const p: any = profR.data
  const row: any = tplR.data
  const def: any = opts.key === 'message'
    ? { key: 'message', trigger: 'on_booking', days: null, enabled: true, subject: 'A message from {studio_name}', body: '' }
    : DEFAULT_EMAIL_TEMPLATES.find((d) => d.key === opts.key)
  if (!def) return { sent: false, reason: 'unknown template' }
  const enabled = row ? row.enabled !== false : def.enabled
  if (!enabled) return { sent: false, reason: 'turned off' }
  const subjectT: string = row?.subject || def.subject
  const bodyT: string = row?.body || def.body

  const studio: string = p?.studio_name || p?.display_name || 'Your photographer'
  const photographer: string = p?.display_name || studio
  const portalUrl = w.client_token ? 'https://camrhia.com/c/' + w.client_token : ''
  const dateStr = w.wedding_date
    ? new Date(w.wedding_date + 'T00:00:00').toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' })
    : 'your session day'
  const vars: Record<string, string> = {
    client_first_name: String(w.names || '').trim().split(' ')[0] || 'there',
    studio_name: studio,
    photographer_name: photographer,
    session_type: String(w.session_type || 'photo').replace(/_/g, ' '),
    session_date: dateStr,
    suggested_time: opts.suggestion || 'another time',
    portal_url: portalUrl,
  }
  if (opts.key === 'balance' && opts.lineId) {
    const { data: ln } = await db.from('payment_schedule').select('amount, due_date').eq('id', opts.lineId).maybeSingle()
    const l: any = ln
    if (l) {
      vars.balance_amount = Number(l.amount).toLocaleString('en-US', { style: 'currency', currency: 'USD' })
      vars.balance_due = l.due_date ? new Date(l.due_date + 'T00:00:00').toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' }) : 'soon'
    }
  }
  const subject = opts.subjectOverride ?? fillEmail(subjectT, vars)
  let bodyText = opts.bodyOverride ?? fillEmail(bodyT, vars)
  if (opts.key === 'booking' && !row?.body) {
    const want: string[] = []
    if (w.ask_contract !== false) want.push('sign your contract')
    if (w.ask_questions !== false) want.push('answer a short questionnaire')
    if (w.ask_payment !== false) want.push('pay your deposit')
    if (want.length === 0) {
      bodyText = bodyText.replace(/To lock in your [^,]+, please take two minutes[^\n]*/, 'Your ' + vars.session_type + ' session on ' + vars.session_date + ' is confirmed. Use the button below to see your session.')
    } else if (want.length < 3) {
      const list = want.length === 1 ? want[0] : want.slice(0, -1).join(', ') + ' and ' + want[want.length - 1]
      bodyText = bodyText.replace('please take two minutes to sign your contract, answer a short questionnaire, and pay your deposit using the button below.', 'please ' + list + ' using the button below.')
    }
  }
  if (opts.key === 'nudge' && !row?.body && opts.dropQuestionnaireFromNudge) {
    bodyText = bodyText.replace(
      'your contract, your questionnaire, or your deposit.',
      'your contract or your deposit.',
    )
  }
  if (opts.key === 'gallery' && w.gallery_password) bodyText += '\n\nYour gallery PIN: ' + w.gallery_password
  const link = opts.linkOverride
    ? opts.linkOverride
    : opts.key === 'declined' || opts.key === 'suggest_time'
      ? ''
      : opts.key === 'gallery' && w.gallery_url
        ? w.gallery_url
        : portalUrl

  // Every non-decline client email links to the single client portal.
  const shouldAppendPortal =
    opts.includePortalFooter !== false &&
    opts.key !== 'declined' &&
    opts.key !== 'suggest_time' &&
    !!portalUrl &&
    link !== portalUrl &&
    !bodyText.includes(portalUrl)
  if (shouldAppendPortal) {
    bodyText += '\n\nYour session portal (contract, invoices, prep guide & gallery all in one place): ' + portalUrl
  }

  const steps: string[] = []
  if (w.ask_contract !== false) steps.push('sign')
  if (w.ask_questions !== false) steps.push('answer')
  if (w.ask_payment !== false) steps.push('pay')
  const single: Record<string, string> = { sign: 'Sign my contract', answer: 'Answer my questions', pay: 'Pay my deposit' }
  const bookingLabel = steps.length === 0 ? 'View my session' : steps.length === 1 ? single[steps[0]] : steps.slice(0, -1).join(', ').replace(/^./, (c) => c.toUpperCase()) + ' & ' + steps[steps.length - 1]
  const buttonLabel = opts.buttonOverride || (p as any)?.email_design?.button_labels?.[opts.key] || (opts.key === 'booking' ? bookingLabel : opts.key.startsWith('contract') ? 'Sign my contract' : opts.key === 'nudge' ? 'Finish my booking' : opts.key === 'balance' ? 'Pay my balance' : opts.key === 'gallery' ? 'View my gallery' : 'Open my session')

  const sendRes = await sendDirectEmail({
    to: w.client_email,
    studio,
    subject,
    bodyText,
    buttonLabel,
    link,
    design: p?.email_design ?? null,
    replyTo: 's-' + opts.weddingId + '@reply.camrhia.com',
  })
  if (!sendRes.sent) return sendRes
  const nowIso = new Date().toISOString()
  if (opts.key === 'booking') await db.from('weddings').update({ booking_email_sent_at: nowIso }).eq('id', opts.weddingId)
  // Record first response time safely (degrades gracefully before SQL migration)
  try {
    await db.from('weddings').update({ first_response_at: nowIso }).eq('id', opts.weddingId).is('first_response_at', null)
  } catch { /* optional column */ }
  return { sent: true }
}
