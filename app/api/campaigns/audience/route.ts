import { adminDb } from '@/lib/stripeServer'
import { authUser, buildAudience } from '@/lib/campaigns'

export async function POST(req: Request) {
  const user = await authUser(req)
  if (!user) return Response.json({ error: 'Not signed in' }, { status: 401 })
  const db: any = adminDb()
  const list = await buildAudience(db, user.id, {})
  return Response.json({ count: list.length, people: list.slice(0, 5000) })
}
