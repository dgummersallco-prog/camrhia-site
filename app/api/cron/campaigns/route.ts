import { adminDb } from '@/lib/stripeServer'
import { sendBatch, snapshotRecipients } from '@/lib/campaigns'

export const dynamic = 'force-dynamic'

async function run(req: Request) {
  const secret = process.env.CRON_SECRET
  if (!secret || req.headers.get('authorization') !== 'Bearer ' + secret) return Response.json({ error: 'No' }, { status: 401 })
  const db: any = adminDb()
  const nowIso = new Date().toISOString()
  let started = 0
  let batches = 0

  const { data: due } = await db.from('email_campaigns').select('*').eq('status', 'scheduled').lte('scheduled_at', nowIso).limit(20)
  for (const c of (due ?? []) as any[]) {
    await db.from('email_campaigns').update({ status: 'sending', started_at: nowIso }).eq('id', c.id)
    await snapshotRecipients(db, c)
    started++
  }

  const { data: active } = await db.from('email_campaigns').select('*').eq('status', 'sending').limit(5)
  for (const c of (active ?? []) as any[]) {
    for (let i = 0; i < 3; i++) {
      const r = await sendBatch(db, c, 50)
      batches++
      if (r.remaining === 0 || r.handled === 0) break
    }
  }
  return Response.json({ ok: true, started, batches })
}

export async function GET(req: Request) { return run(req) }
export async function POST(req: Request) { return run(req) }
