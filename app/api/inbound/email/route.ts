import crypto from 'crypto'
import { adminDb } from '@/lib/stripeServer'

function verify(raw: string, h: Headers, secret: string): boolean {
  const id = h.get('svix-id')
  const ts = h.get('svix-timestamp')
  const header = h.get('svix-signature')
  if (!id || !ts || !header) return false
  if (Math.abs(Date.now() / 1000 - Number(ts)) > 300) return false
  const key = Buffer.from(secret.replace(/^whsec_/, ''), 'base64')
  const expected = Buffer.from(crypto.createHmac('sha256', key).update(id + '.' + ts + '.' + raw).digest('base64'))
  return header.split(' ').some((p) => {
    const got = Buffer.from(p.split(',')[1] || '')
    return got.length === expected.length && crypto.timingSafeEqual(got, expected)
  })
}

function htmlToText(h: string): string {
  return h
    .replace(/<style[\s\S]*?<\/style>/gi, '')
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<\/(p|div|li|tr)>/gi, '\n')
    .replace(/<[^>]+>/g, '')
    .replace(/&nbsp;/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&#39;/g, "'")
    .replace(/&quot;/g, '"')
}

// Keep what the client wrote, drop the quoted copy of our email underneath it.
function cleanReply(t: string): string {
  let s = '\n' + t.replace(/\r/g, '')
  const cuts = [/\nOn [\s\S]{5,300}? wrote:\s*\n/, /\n-{2,}\s*Original Message\s*-{2,}/i, /\nFrom:\s.+\nSent:\s/, /\n_{5,}\s*\n/]
  let end = s.length
  for (const re of cuts) {
    const m = re.exec(s)
    if (m && m.index < end) end = m.index
  }
  s = s.slice(0, end).split('\n').filter((l) => !l.trim().startsWith('>')).join('\n').trim()
  return s
}

export async function POST(req: Request) {
  const secret = process.env.RESEND_WEBHOOK_SECRET
  const apiKey = process.env.RESEND_API_KEY
  if (!secret || !apiKey) return Response.json({ error: 'Not configured' }, { status: 500 })
  const raw = await req.text()
  if (!verify(raw, req.headers, secret)) return Response.json({ error: 'Bad signature' }, { status: 401 })
  let event: any
  try { event = JSON.parse(raw) } catch { return Response.json({ error: 'Bad body' }, { status: 400 }) }
  if (event?.type !== 'email.received') return Response.json({ ok: true })

  const d = event.data || {}
  const emailId: string = d.email_id
  let kind = ''
  let refId = ''
  for (const t of Array.isArray(d.to) ? d.to : []) {
    const m = /([si])-([0-9a-f-]{36})@reply\.camrhia\.com/i.exec(String(t))
    if (m) { kind = m[1].toLowerCase(); refId = m[2]; break }
  }
  if (!emailId || !refId) return Response.json({ ok: true, skipped: 'no match' })
  const isLead = kind === 'i'

  const db = adminDb()
  const { data: dup } = await db.from(isLead ? 'inquiry_messages' : 'messages').select('id').eq('email_id', emailId).maybeSingle()
  if (dup) return Response.json({ ok: true, skipped: 'duplicate' })
  const found: any = isLead
    ? await db.from('inquiries').select('id, photographer_id, couple_names').eq('id', refId).maybeSingle()
    : await db.from('weddings').select('id, owner_id, names').eq('id', refId).maybeSingle()
  const w: any = found.data ? (isLead ? { id: found.data.id, owner_id: found.data.photographer_id, names: found.data.couple_names } : found.data) : null
  if (!w) return Response.json({ ok: true, skipped: 'no session' })

  const r = await fetch('https://api.resend.com/emails/receiving/' + emailId, { headers: { Authorization: 'Bearer ' + apiKey } })
  if (!r.ok) return Response.json({ error: 'Could not fetch email ' + r.status }, { status: 502 })
  const mail: any = await r.json()
  const full: string = String(mail.text || htmlToText(String(mail.html || '')))
  const body = (cleanReply(full) || full.trim()).slice(0, 8000)
  if (!body) return Response.json({ ok: true, skipped: 'empty' })

  const { error } = isLead
    ? await db.from('inquiry_messages').insert({ inquiry_id: refId, sender_id: null, body, via: 'email', email_id: emailId })
    : await db.from('messages').insert({ wedding_id: refId, sender: 'couple', body, via: 'email', email_id: emailId })
  if (error) { console.error('inbound insert failed', error.message); return Response.json({ error: 'Save failed' }, { status: 500 }) }

  const who = String(w.names || 'Your client')
  try {
    await db.from('notifications').insert({ user_id: w.owner_id, type: 'message', title: 'Message from ' + who, body: body.slice(0, 140), ...(isLead ? {} : { wedding_id: refId }) })
  } catch (e) { console.error('notify failed', e) }
  try {
    const { data: u } = await db.auth.admin.getUserById(w.owner_id)
    const to = u?.user?.email
    if (to) {
      await fetch('https://api.resend.com/emails', {
        method: 'POST',
        headers: { Authorization: 'Bearer ' + apiKey, 'Content-Type': 'application/json' },
        body: JSON.stringify({
          from: '"Camrhia" <' + (process.env.EMAIL_FROM_ADDRESS || 'bookings@camrhia.com') + '>',
          to: [to],
          subject: who + ' replied',
          text: who + ' wrote:\n\n' + body + '\n\nReply in Camrhia: https://camrhia.com/messages\n',
        }),
      })
    }
  } catch (e) { console.error('owner email failed', e) }
  return Response.json({ ok: true })
}
