import { adminDb, userFromRequest } from '@/lib/stripeServer'
import { sendClientEmail } from '@/lib/sendClientEmail'

export async function POST(req: Request) {
  const auth: any = await (userFromRequest as any)(req)
  const user = auth?.user ?? auth
  if (!user?.id) return Response.json({ error: 'Not signed in' }, { status: 401 })
  const b: any = await req.json().catch(() => ({}))
  const weddingId = typeof b.weddingId === 'string' ? b.weddingId : ''
  const body = typeof b.body === 'string' ? b.body.trim() : ''
  if (!weddingId || !body) return Response.json({ error: 'Missing message' }, { status: 400 })
  const db = adminDb()
  const { data: w } = await db.from('weddings').select('id, owner_id, client_email, couple_user_id').eq('id', weddingId).maybeSingle()
  if (!w || w.owner_id !== user.id) return Response.json({ error: 'Not found' }, { status: 404 })
  // Clients with the app already see the message there. Everyone else gets it by email.
  if (w.couple_user_id || !w.client_email) return Response.json({ ok: true, sent: false })
  const r = await sendClientEmail({ weddingId, key: 'message', bodyOverride: body })
  if (!r.sent) return Response.json({ error: 'Saved, but the email did not send: ' + (r.reason || 'unknown') }, { status: 500 })
  return Response.json({ ok: true, sent: true })
}
