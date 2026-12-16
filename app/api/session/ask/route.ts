import { adminDb, userFromRequest } from '@/lib/stripeServer'
import { sendClientEmail } from '@/lib/sendClientEmail'

const COLS: Record<string, string> = { questions: 'ask_questions', contract: 'ask_contract', payment: 'ask_payment' }

export async function POST(req: Request) {
  const auth: any = await (userFromRequest as any)(req)
  const user = auth?.user ?? auth
  if (!user?.id) return Response.json({ error: 'Not signed in' }, { status: 401 })
  const b: any = await req.json().catch(() => ({}))
  const weddingId = typeof b.weddingId === 'string' ? b.weddingId : ''
  const col = COLS[String(b.step)]
  if (!weddingId || !col) return Response.json({ error: 'Missing details' }, { status: 400 })
  const db = adminDb()
  const { data: w } = await db.from('weddings').select('id, owner_id, client_email').eq('id', weddingId).maybeSingle()
  if (!w || w.owner_id !== user.id) return Response.json({ error: 'Not found' }, { status: 404 })
  if (!w.client_email) return Response.json({ error: 'No client email on this session' }, { status: 400 })
  const up = await db.from('weddings').update({ [col]: true }).eq('id', weddingId)
  if (up.error) return Response.json({ error: 'Could not save' }, { status: 500 })
  const r = await sendClientEmail({ weddingId, key: 'booking' })
  if (!r.sent) return Response.json({ error: 'Could not send: ' + (r.reason || 'unknown') }, { status: 500 })
  return Response.json({ ok: true })
}
