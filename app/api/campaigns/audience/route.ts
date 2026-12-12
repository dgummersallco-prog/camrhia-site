import { adminDb } from '@/lib/stripeServer'
import { authUser, buildAudience, cleanAudience } from '@/lib/campaigns'

export async function POST(req: Request) {
  const user = await authUser(req)
  if (!user) return Response.json({ error: 'Not signed in' }, { status: 401 })
  const b: any = await req.json().catch(() => ({}))
  const db: any = adminDb()
  const list = await buildAudience(db, user.id, cleanAudience(b.audience))
  return Response.json({ count: list.length })
}
