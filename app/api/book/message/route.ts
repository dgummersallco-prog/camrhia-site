import { adminDb } from '@/lib/stripeServer'

export const dynamic = 'force-dynamic'

const clean = (v: unknown, n: number) => String(v ?? '').trim().slice(0, n)
const fail = (error: string, status = 400) => Response.json({ error }, { status })

export async function POST(request: Request) {
  try {
    const b = await request.json()
    if (clean(b.website, 200)) return Response.json({ ok: true })
    const name = clean(b.name, 100)
    const email = clean(b.email, 200).toLowerCase()
    const message = clean(b.message, 2000)
    const photographerId = clean(b.photographerId, 60)
    if (!name) return fail('Please enter your name.')
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) return fail('Please enter a valid email.')
    if (!message) return fail('Please write a message.')
    if (!photographerId) return fail('Photographer not found.', 404)

    const db = adminDb()
    const { data: prof } = await db.from('profiles').select('id, account_type').eq('id', photographerId).maybeSingle()
    if (!prof || (prof as any).account_type !== 'photographer') return fail('Photographer not found.', 404)

    const since = new Date(Date.now() - 3600 * 1000).toISOString()
    const mine = await db.from('inquiries').select('id', { count: 'exact', head: true })
      .eq('photographer_id', photographerId).eq('client_email', email).gte('updated_at', since)
    if ((mine.count ?? 0) >= 5) return fail('You have sent several messages recently. Please try again later.', 429)
    const all = await db.from('inquiries').select('id', { count: 'exact', head: true })
      .eq('photographer_id', photographerId).gte('updated_at', since)
    if ((all.count ?? 0) >= 30) return fail('This photographer is receiving a lot of messages. Please try again later.', 429)

    const found = await db.from('inquiries').select('id').eq('photographer_id', photographerId).eq('client_email', email)
      .order('created_at', { ascending: false }).limit(1).maybeSingle()
    let inquiryId: string | null = (found.data as any)?.id ?? null
    if (!inquiryId) {
      const ins = await db.from('inquiries').insert({ photographer_id: photographerId, couple_id: null, couple_names: name, client_email: email, status: 'new' }).select('id').single()
      if (ins.error || !ins.data) return fail('Could not send your message. Please try again.', 500)
      inquiryId = (ins.data as any).id
    }
    const msg = await db.from('inquiry_messages').insert({ inquiry_id: inquiryId, sender_id: null, body: message, via: 'web' })
    if (msg.error) return fail('Could not send your message. Please try again.', 500)
    await db.from('inquiries').update({ updated_at: new Date().toISOString() }).eq('id', inquiryId)

    try {
      await db.from('notifications').insert({ user_id: photographerId, type: 'message', title: 'Message from ' + name, body: message.slice(0, 140) })
    } catch (e) { console.error('lead notify failed', e) }
    try {
      const key = process.env.RESEND_API_KEY
      const { data: u } = await db.auth.admin.getUserById(photographerId)
      const to = u?.user?.email
      if (key && to) {
        await fetch('https://api.resend.com/emails', {
          method: 'POST',
          headers: { Authorization: 'Bearer ' + key, 'Content-Type': 'application/json' },
          body: JSON.stringify({
            from: '"Camrhia" <' + (process.env.EMAIL_FROM_ADDRESS || 'bookings@camrhia.com') + '>',
            to: [to],
            reply_to: email,
            subject: name + ' sent you a message',
            text: name + ' (' + email + ') wrote:\n\n' + message + '\n\nReply in Camrhia: https://camrhia.com/messages\n',
          }),
        })
      }
    } catch (e) { console.error('lead owner email failed', e) }
    return Response.json({ ok: true })
  } catch (e) {
    return fail('Something went wrong. Please try again.', 500)
  }
}
