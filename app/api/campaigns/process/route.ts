import { adminDb } from '@/lib/stripeServer'
import { authUser, sendBatch } from '@/lib/campaigns'

export async function POST(req: Request) {
  const user = await authUser(req)
  if (!user) return Response.json({ error: 'Not signed in' }, { status: 401 })
  const b: any = await req.json().catch(() => ({}))
  const db: any = adminDb()
  const { data: c } = await db.from('email_campaigns').select('*').eq('id', String(b.id || '')).maybeSingle()
  if (!c || c.owner_id !== user.id) return Response.json({ error: 'Not found' }, { status: 404 })
  if (c.status !== 'sending') return Response.json({ sent: 0, handled: 0, remaining: 0 })
  const r = await sendBatch(db, c, 50)
  return Response.json(r)
}
