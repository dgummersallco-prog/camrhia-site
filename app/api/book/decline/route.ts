import { adminDb, userFromRequest } from '@/lib/stripeServer'
import { sendClientEmail } from '@/lib/sendClientEmail'

export async function POST(req: Request) {
  const auth: any = await (userFromRequest as any)(req)
  const user = auth?.user ?? auth
  if (!user?.id) return Response.json({ error: 'Not signed in' }, { status: 401 })
  const b: any = await req.json().catch(() => ({}))
  const weddingId = typeof b.weddingId === 'string' ? b.weddingId : ''
  const notify = b.notify === true
  if (!weddingId) return Response.json({ error: 'Missing session' }, { status: 400 })
  const db = adminDb()
  const { data: w } = await db.from('weddings').select('id, owner_id, client_email').eq('id', weddingId).maybeSingle()
  if (!w || w.owner_id !== user.id) return Response.json({ error: 'Not found' }, { status: 404 })
  let emailed = false
  if (notify && w.client_email) {
    try {
      const r = await sendClientEmail({ weddingId, key: 'declined' })
      emailed = r.sent
    } catch (e) {
      console.error('decline email failed', e)
    }
  }
  const nowIso = new Date().toISOString()
  const { error } = await db.from('weddings').update({ canceled_at: nowIso }).eq('id', weddingId)
  if (error) return Response.json({ error: 'Could not decline that request.' }, { status: 500 })
  try {
    await db.from('weddings').update({ pipeline_stage: 'lost' }).eq('id', weddingId)
    await db.from('weddings').update({ first_response_at: nowIso }).eq('id', weddingId).is('first_response_at', null)
  } catch { /* optional columns */ }
  return Response.json({ ok: true, emailed })
}
