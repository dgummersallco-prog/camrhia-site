import { adminDb } from '@/lib/stripeServer'

const FROM_ADDRESS = process.env.EMAIL_FROM_ADDRESS || 'bookings@camrhia.com'

function esc(s: string) {
  return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')
}

export async function notifyOwnerOfBooking(opts: { weddingId: string; instant: boolean }): Promise<{ sent: boolean; reason?: string }> {
  const apiKey = process.env.RESEND_API_KEY
  if (!apiKey) return { sent: false, reason: 'no api key' }
  const db = adminDb()
  const { data: wd } = await db
    .from('weddings')
    .select('owner_id, names, wedding_date, session_type, package_name, client_email, client_phone')
    .eq('id', opts.weddingId)
    .maybeSingle()
  const w: any = wd
  if (!w) return { sent: false, reason: 'no booking' }
  const userR = await db.auth.admin.getUserById(w.owner_id)
  const to: string | undefined = (userR as any)?.data?.user?.email || undefined
  if (!to) return { sent: false, reason: 'no owner email' }

  const name = String(w.names || 'A new client').trim()
  const type = String(w.session_type || 'photo').replace(/_/g, ' ')
  const date = w.wedding_date
    ? new Date(w.wedding_date + 'T00:00:00').toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' })
    : 'Date not set'
  const link = opts.instant ? 'https://camrhia.com/sessions/' + opts.weddingId : 'https://camrhia.com/requests'
  const subject = opts.instant ? 'New booking: ' + name : 'New booking request from ' + name
  const lead = opts.instant
    ? 'A booking just came in and the booking email already went to your client.'
    : 'Someone wants to book you. Review it and send the booking email when you are ready.'
  const rows: [string, string][] = [['Client', name], ['Session', type], ['Date', date]]
  if (w.package_name) rows.push(['Package', String(w.package_name)])
  if (w.client_email) rows.push(['Email', String(w.client_email)])
  if (w.client_phone) rows.push(['Phone', String(w.client_phone)])

  const rowHtml = rows.map(([k, v]) => '<tr><td style="padding:6px 0;color:#7a6a70;font-size:14px;width:90px;">' + esc(k) + '</td><td style="padding:6px 0;color:#2A1F24;font-size:14px;font-weight:600;">' + esc(v) + '</td></tr>').join('')
  const html =
    '<!doctype html><html><body style="margin:0;background:#F4F0EC;padding:24px 12px;font-family:Helvetica,Arial,sans-serif;">' +
    '<table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr><td align="center">' +
    '<table role="presentation" width="100%" style="max-width:520px;" cellpadding="0" cellspacing="0">' +
    '<tr><td style="background:#B59882;padding:22px 28px;border-radius:14px 14px 0 0;color:#ffffff;font-size:20px;font-weight:600;">Camrhia</td></tr>' +
    '<tr><td style="background:#ffffff;padding:28px;border-radius:0 0 14px 14px;">' +
    '<p style="margin:0 0 16px;color:#2A1F24;font-size:16px;line-height:1.5;">' + esc(lead) + '</p>' +
    '<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin:0 0 22px;">' + rowHtml + '</table>' +
    '<a href="' + link + '" style="display:inline-block;background:#2A1F24;color:#ffffff;text-decoration:none;padding:12px 22px;border-radius:10px;font-size:15px;font-weight:600;">' + (opts.instant ? 'Open session' : 'Review request') + '</a>' +
    '</td></tr></table></td></tr></table></body></html>'
  const text = lead + '\n\n' + rows.map(([k, v]) => k + ': ' + v).join('\n') + '\n\n' + link

  const res = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: { Authorization: 'Bearer ' + apiKey, 'Content-Type': 'application/json' },
    body: JSON.stringify({ from: '"Camrhia" <' + FROM_ADDRESS + '>', to: [to], subject, html, text }),
  })
  if (!res.ok) return { sent: false, reason: 'resend ' + res.status }
  return { sent: true }
}
