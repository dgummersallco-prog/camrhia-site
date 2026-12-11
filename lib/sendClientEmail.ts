import { adminDb } from '@/lib/stripeServer'
import { DEFAULT_EMAIL_TEMPLATES, fillEmail } from '@/lib/emailDefaults'

const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')
const FROM_ADDRESS = process.env.EMAIL_FROM_ADDRESS || 'bookings@camrhia.com'

export async function sendClientEmail(opts: { weddingId: string; key: string }): Promise<{ sent: boolean; reason?: string }> {
  const apiKey = process.env.RESEND_API_KEY
  if (!apiKey) return { sent: false, reason: 'no api key' }
  const db = adminDb()

  const { data: wd } = await db
    .from('weddings')
    .select('owner_id, names, wedding_date, session_type, client_email, client_token')
    .eq('id', opts.weddingId)
    .maybeSingle()
  const w: any = wd
  if (!w || !w.client_email) return { sent: false, reason: 'no client email' }

  const [profR, tplR, userR] = await Promise.all([
    db.from('profiles').select('studio_name, display_name, accent_color').eq('id', w.owner_id).maybeSingle(),
    db.from('email_templates').select('subject, body, enabled').eq('owner_id', w.owner_id).eq('key', opts.key).maybeSingle(),
    db.auth.admin.getUserById(w.owner_id),
  ])
  const p: any = profR.data
  const row: any = tplR.data
  const def = DEFAULT_EMAIL_TEMPLATES.find((d) => d.key === opts.key)
  if (!def) return { sent: false, reason: 'unknown template' }
  const enabled = row ? row.enabled !== false : def.enabled
  if (!enabled) return { sent: false, reason: 'turned off' }
  const subjectT: string = row?.subject || def.subject
  const bodyT: string = row?.body || def.body

  const studio: string = p?.studio_name || p?.display_name || 'Your photographer'
  const photographer: string = p?.display_name || studio
  const dateStr = w.wedding_date
    ? new Date(w.wedding_date + 'T00:00:00').toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' })
    : 'your session day'
  const vars: Record<string, string> = {
    client_first_name: String(w.names || '').trim().split(' ')[0] || 'there',
    studio_name: studio,
    photographer_name: photographer,
    session_type: String(w.session_type || 'photo').replace(/_/g, ' '),
    session_date: dateStr,
  }
  const subject = fillEmail(subjectT, vars)
  const bodyText = fillEmail(bodyT, vars)
  const link = 'https://camrhia.com/c/' + w.client_token
  const accent = /^#[0-9a-fA-F]{6}$/.test(p?.accent_color ?? '') ? p.accent_color : '#2A1F24'
  const btn = opts.key === 'booking' ? 'Sign, answer & pay' : 'Open my session'

  const paragraphs = bodyText
    .split(/\n{2,}/)
    .map((para) => '<p style="margin:0 0 16px;font-size:16px;line-height:1.6">' + esc(para).replace(/\n/g, '<br>') + '</p>')
    .join('')
  const html =
    '<div style="background:#f6f1ec;padding:32px 16px;font-family:Georgia,serif">' +
    '<div style="max-width:520px;margin:0 auto;background:#ffffff;border-radius:16px;padding:32px;color:#2A1F24">' +
    '<p style="margin:0 0 20px;font-size:12px;letter-spacing:0.2em;text-transform:uppercase;color:#8a7a72;font-family:Arial,sans-serif">' + esc(studio) + '</p>' +
    paragraphs +
    '<p style="margin:28px 0 0"><a href="' + link + '" style="display:inline-block;background:' + accent + ';color:#ffffff;text-decoration:none;padding:14px 28px;border-radius:999px;font-family:Arial,sans-serif;font-size:15px">' + esc(btn) + '</a></p>' +
    '</div></div>'

  const replyTo: string | undefined = (userR as any)?.data?.user?.email || undefined
  const fromName = studio.replace(/["<>]/g, '')
  const res = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: { Authorization: 'Bearer ' + apiKey, 'Content-Type': 'application/json' },
    body: JSON.stringify({
      from: '"' + fromName + '" <' + FROM_ADDRESS + '>',
      to: [w.client_email],
      reply_to: replyTo,
      subject,
      html,
      text: bodyText + '\n\n' + btn + ': ' + link,
    }),
  })
  if (!res.ok) return { sent: false, reason: 'resend ' + res.status }
  return { sent: true }
}
