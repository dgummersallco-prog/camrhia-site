import { adminDb } from '@/lib/stripeServer'
import { authUser, buildAudience, cleanAudience, cleanDesign, fixLink, sendBatch, snapshotRecipients } from '@/lib/campaigns'

export async function POST(req: Request) {
  const user = await authUser(req)
  if (!user) return Response.json({ error: 'Not signed in' }, { status: 401 })
  const b: any = await req.json().catch(() => ({}))
  const subject = String(b.subject || '').trim()
  const body = String(b.body || '').trim()
  if (!subject || !body) return Response.json({ error: 'Add a subject and a message.' }, { status: 400 })
  const audience = cleanAudience(b.audience)
  const db: any = adminDb()
  const list = await buildAudience(db, user.id, audience)
  if (!list.length) return Response.json({ error: 'No one is selected.' }, { status: 400 })

  let scheduledAt: string | null = null
  if (b.scheduleAt) {
    const t = new Date(String(b.scheduleAt)).getTime()
    if (!isNaN(t) && t > Date.now() + 60000) scheduledAt = new Date(t).toISOString()
  }
  const { data: c, error } = await db
    .from('email_campaigns')
    .insert({
      owner_id: user.id,
      subject,
      body,
      button_label: String(b.buttonLabel || '').trim() || null,
      button_link: fixLink(String(b.buttonLink || '')) || null,
      audience,
      design: cleanDesign(b.design),
      status: scheduledAt ? 'scheduled' : 'sending',
      scheduled_at: scheduledAt,
      started_at: scheduledAt ? null : new Date().toISOString(),
    })
    .select('*')
    .single()
  if (error || !c) return Response.json({ error: 'Could not start that campaign.' }, { status: 500 })
  if (scheduledAt) return Response.json({ id: c.id, scheduled: true, total: list.length })

  await snapshotRecipients(db, c)
  const r = await sendBatch(db, c, 50)
  return Response.json({ id: c.id, total: list.length, sent: r.sent, handled: r.handled, remaining: r.remaining })
}
