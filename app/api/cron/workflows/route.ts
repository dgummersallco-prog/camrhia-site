import { adminDb } from '@/lib/stripeServer'
import { processDueWorkflows } from '@/lib/workflowEngine'

export const dynamic = 'force-dynamic'

async function run(req: Request) {
  const secret = process.env.CRON_SECRET
  if (!secret || req.headers.get('authorization') !== 'Bearer ' + secret) {
    return Response.json({ error: 'Unauthorized' }, { status: 401 })
  }
  const db = adminDb()
  const out = await processDueWorkflows(db)
  return Response.json({ ok: true, ...out })
}

export async function GET(req: Request) { return run(req) }
export async function POST(req: Request) { return run(req) }
