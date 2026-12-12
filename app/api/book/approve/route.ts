import { adminDb, userFromRequest } from '@/lib/stripeServer'
import { sendClientEmail } from '@/lib/sendClientEmail'

export async function POST(req: Request) {
  const auth: any = await (userFromRequest as any)(req)
  const user = auth?.user ?? auth
  if (!user?.id) return Response.json({ error: 'Not signed in' }, { status: 401 })
  const b: any = await req.json().catch(() => ({}))
  const weddingId = typeof b.weddingId === 'string' ? b.weddingId : ''
  if (!weddingId) return Response.json({ error: 'Missing session' }, { status: 400 })
  const db = adminDb()
  const { data: w } = await db.from('weddings').select('id, owner_id, client_email').eq('id', weddingId).maybeSingle()
  if (!w || w.owner_id !== user.id) return Response.json({ error: 'Not found' }, { status: 404 })
  if (!w.client_email) return Response.json({ error: 'No client email on this session' }, { status: 400 })
  await db.rpc('reseed_payment_schedule', { p_wedding_id: weddingId })
  const r = await sendClientEmail({ weddingId, key: 'booking' })
  if (!r.sent) return Response.json({ error: 'Could not send: ' + (r.reason || 'unknown') }, { status: 500 })
  try { await db.rpc('claim_web_session', { p_wedding_id: weddingId }) } catch (e) { console.error('claim failed', e) }
  return Response.json({ ok: true })
}
