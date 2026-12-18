import { adminDb, userFromRequest } from '@/lib/stripeServer'
import { sendClientEmail } from '@/lib/sendClientEmail'

export async function POST(req: Request) {
  const auth: any = await (userFromRequest as any)(req)
  const user = auth?.user ?? auth
  if (!user?.id) return Response.json({ error: 'Not signed in' }, { status: 401 })
  const b: any = await req.json().catch(() => ({}))
  const weddingId = typeof b.weddingId === 'string' ? b.weddingId : ''
  const inquiryId = typeof b.inquiryId === 'string' ? b.inquiryId : ''
  const body = typeof b.body === 'string' ? b.body.trim() : ''
  if (!body || (!weddingId && !inquiryId)) return Response.json({ error: 'Missing message' }, { status: 400 })
  const db = adminDb()

  if (inquiryId) {
    const { data: q } = await db.from('inquiries').select('id, photographer_id, client_email').eq('id', inquiryId).maybeSingle()
    const iq: any = q
    if (!iq || iq.photographer_id !== user.id) return Response.json({ error: 'Not found' }, { status: 404 })
    // App inquiries have no email address, they see the reply in the app.
    if (!iq.client_email) return Response.json({ ok: true, sent: false })
    const { data: prof } = await db.from('profiles').select('studio_name, display_name').eq('id', user.id).maybeSingle()
    const studio = String((prof as any)?.studio_name || (prof as any)?.display_name || 'Your photographer').replace(/["<>\r\n]/g, '')
    const key = process.env.RESEND_API_KEY
    if (!key) return Response.json({ error: 'Saved, but email is not set up.' }, { status: 500 })
    const r = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: { Authorization: 'Bearer ' + key, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        from: '"' + studio + '" <' + (process.env.EMAIL_FROM_ADDRESS || 'bookings@camrhia.com') + '>',
        to: [iq.client_email],
        reply_to: 'i-' + inquiryId + '@reply.camrhia.com',
        subject: 'A message from ' + studio,
        text: body,
      }),
    })
    if (!r.ok) return Response.json({ error: 'Saved, but the email did not send.' }, { status: 500 })
    return Response.json({ ok: true, sent: true })
  }

  const { data: w } = await db.from('weddings').select('id, owner_id, client_email, couple_user_id').eq('id', weddingId).maybeSingle()
  if (!w || w.owner_id !== user.id) return Response.json({ error: 'Not found' }, { status: 404 })
  // Clients with the app already see the message there. Everyone else gets it by email.
  if (w.couple_user_id || !w.client_email) return Response.json({ ok: true, sent: false })
  const r = await sendClientEmail({ weddingId, key: 'message', bodyOverride: body })
  if (!r.sent) return Response.json({ error: 'Saved, but the email did not send: ' + (r.reason || 'unknown') }, { status: 500 })
  return Response.json({ ok: true, sent: true })
}
