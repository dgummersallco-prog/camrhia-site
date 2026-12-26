import { adminDb } from '@/lib/stripeServer'
import { sendClientEmail } from '@/lib/sendClientEmail'
import { loadWorkflowStepsByWedding, markWorkflowStepSkippedIfPending } from '@/lib/workflowEngine'

export const dynamic = 'force-dynamic'

const DAY = 86400000

async function run(req: Request) {
  const secret = process.env.CRON_SECRET
  if (!secret || req.headers.get('authorization') !== 'Bearer ' + secret) {
    return Response.json({ error: 'Unauthorized' }, { status: 401 })
  }
  const db = adminDb()
  const now = Date.now()
  const todayStr = new Date(now).toISOString().slice(0, 10)
  const todayMs = Date.parse(todayStr + 'T00:00:00Z')
  const out = { reminders: 0, nudges: 0, balances: 0, shootDone: 0, skipped: 0 }

  const base = () =>
    db
      .from('weddings')
      .select('id, owner_id, wedding_date, status, booking_email_sent_at')
      .not('client_email', 'is', null)
      .not('booking_email_sent_at', 'is', null)
      .is('canceled_at', null)
      .is('shoot_completed_at', null)

  const { data: remRows } = await base()
    .is('reminder_sent_at', null)
    .gte('wedding_date', todayStr)
    .lte('wedding_date', new Date(todayMs + 30 * DAY).toISOString().slice(0, 10))
    .limit(200)
  const { data: nudgeRows } = await base()
    .is('nudge_sent_at', null)
    .lte('booking_email_sent_at', new Date(now - 2 * DAY).toISOString())
    .gte('booking_email_sent_at', new Date(now - 14 * DAY).toISOString())
    .limit(200)
  const { data: doneRows } = await db
    .from('weddings')
    .select('id')
    .not('client_email', 'is', null)
    .is('canceled_at', null)
    .not('shoot_completed_at', 'is', null)
    .is('shoot_done_email_sent_at', null)
    .or('delivered.is.null,delivered.eq.false')
    .limit(100)

  const rem: any[] = (remRows ?? []) as any[]
  const nud: any[] = (nudgeRows ?? []) as any[]
  const done: any[] = (doneRows ?? []) as any[]

  // Gracefully check workflow ownership (returns empty map before phase-workflows.sql is run)
  const allSessionIds = Array.from(new Set([...rem, ...nud, ...done].map((r) => r.id as string)))
  const wfByWedding = await loadWorkflowStepsByWedding(db, allSessionIds, [
    'reminder_7d',
    'reminder_1d',
    'thank_you',
    'questionnaire',
  ])

  const owners = Array.from(new Set([...rem, ...nud].map((r) => r.owner_id as string)))
  const tpl: Record<string, { enabled: boolean; days: number | null }> = {}
  if (owners.length) {
    const { data: ts } = await db.from('email_templates').select('owner_id, key, enabled, days').in('owner_id', owners).in('key', ['reminder', 'nudge'])
    for (const t of (ts ?? []) as any[]) tpl[t.owner_id + ':' + t.key] = { enabled: t.enabled !== false, days: t.days ?? null }
  }

  for (const w of rem) {
    const steps = wfByWedding.get(w.id)
    // Workflow owns pre-session reminders when workflow_runs has reminder steps for this session
    if (steps?.has('reminder_7d') || steps?.has('reminder_1d')) {
      out.skipped++
      continue
    }
    const t = tpl[w.owner_id + ':reminder']
    if (t && !t.enabled) continue
    const days = t?.days ?? 7
    const until = Math.round((Date.parse(w.wedding_date + 'T00:00:00Z') - todayMs) / DAY)
    if (until < 1 || until > days) continue
    if (Date.parse(w.booking_email_sent_at) > now - 2 * DAY) continue
    try {
      const r = await sendClientEmail({ weddingId: w.id, key: 'reminder' })
      if (r.sent) {
        await db.from('weddings').update({ reminder_sent_at: new Date().toISOString() }).eq('id', w.id)
        await markWorkflowStepSkippedIfPending(db, w.id, 'reminder_7d', 'Already sent by session reminder email')
        out.reminders++
      } else out.skipped++
    } catch (e) {
      console.error('reminder failed', e)
      out.skipped++
    }
  }

  const ids = nud.map((w) => w.id as string)
  const hasContract = new Set<string>()
  const signed = new Set<string>()
  const owes = new Set<string>()
  const openProposal = new Set<string>()
  if (ids.length) {
    const { data: cs } = await db.from('contracts').select('wedding_id, status').in('wedding_id', ids)
    for (const c of (cs ?? []) as any[]) {
      hasContract.add(c.wedding_id)
      if (c.status === 'signed') signed.add(c.wedding_id)
    }
    const { data: ps } = await db.from('payment_schedule').select('wedding_id, amount, status').in('wedding_id', ids).eq('sort_order', 0)
    for (const p of (ps ?? []) as any[]) if (Number(p.amount) > 0 && p.status !== 'paid') owes.add(p.wedding_id)
    // Skip nudge when an open proposal is being followed up by the pipeline
    try {
      const { data: ops } = await db.from('proposals').select('wedding_id').in('wedding_id', ids).in('status', ['sent', 'viewed'])
      for (const op of (ops ?? []) as any[]) if (op.wedding_id) openProposal.add(op.wedding_id)
    } catch { /* graceful */ }
  }
  for (const w of nud) {
    if (openProposal.has(w.id)) {
      out.skipped++
      continue
    }
    const qStep = wfByWedding.get(w.id)?.get('questionnaire')
    // Avoid sending nudge right after the automated questionnaire email
    if (qStep?.sent_at && Date.parse(qStep.sent_at) > now - DAY) {
      out.skipped++
      continue
    }
    const t = tpl[w.owner_id + ':nudge']
    if (t && !t.enabled) continue
    const unfinished = owes.has(w.id) || (hasContract.has(w.id) && !signed.has(w.id))
    if (!unfinished) continue
    try {
      const r = await sendClientEmail({
        weddingId: w.id,
        key: 'nudge',
        dropQuestionnaireFromNudge: !!qStep,
      })
      if (r.sent) {
        await db.from('weddings').update({ nudge_sent_at: new Date().toISOString() }).eq('id', w.id)
        out.nudges++
      } else out.skipped++
    } catch (e) {
      console.error('nudge failed', e)
      out.skipped++
    }
  }

  for (const w of done) {
    // Workflow owns post-shoot thank-you when workflow_runs has thank_you for this session
    if (wfByWedding.get(w.id)?.has('thank_you')) {
      out.skipped++
      continue
    }
    try {
      const r = await sendClientEmail({ weddingId: w.id, key: 'shoot_done' })
      if (r.sent || r.reason === 'turned off') {
        await db.from('weddings').update({ shoot_done_email_sent_at: new Date().toISOString() }).eq('id', w.id)
        if (r.sent) {
          await markWorkflowStepSkippedIfPending(db, w.id, 'thank_you', 'Already sent by shoot complete email')
          out.shootDone++
        }
      } else out.skipped++
    } catch (e) {
      console.error('shoot done failed', e)
      out.skipped++
    }
  }

  const { data: balRows } = await db
    .from('payment_schedule')
    .select('id, wedding_id, amount, due_date, status')
    .gte('sort_order', 1)
    .neq('status', 'paid')
    .gt('amount', 0)
    .is('reminder_sent_at', null)
    .gte('due_date', todayStr)
    .lte('due_date', new Date(todayMs + 7 * DAY).toISOString().slice(0, 10))
    .limit(200)
  const bl: any[] = (balRows ?? []) as any[]
  if (bl.length) {
    const wIds = Array.from(new Set(bl.map((l) => l.wedding_id as string)))
    const { data: wd } = await db.from('weddings').select('id, owner_id').in('id', wIds).not('client_email', 'is', null).not('booking_email_sent_at', 'is', null).is('canceled_at', null)
    const okW: Record<string, string> = {}
    for (const w of (wd ?? []) as any[]) okW[w.id] = w.owner_id
    const ownerIds = Array.from(new Set(Object.values(okW)))
    const off = new Set<string>()
    if (ownerIds.length) {
      const { data: bts } = await db.from('email_templates').select('owner_id, enabled').in('owner_id', ownerIds).eq('key', 'balance')
      for (const t of (bts ?? []) as any[]) if (t.enabled === false) off.add(t.owner_id)
    }
    for (const l of bl) {
      const owner = okW[l.wedding_id]
      if (!owner || off.has(owner)) continue
      try {
        const r = await sendClientEmail({ weddingId: l.wedding_id, key: 'balance', lineId: l.id })
        if (r.sent) {
          await db.from('payment_schedule').update({ reminder_sent_at: new Date().toISOString() }).eq('id', l.id)
          out.balances++
        } else out.skipped++
      } catch (e) {
        console.error('balance failed', e)
        out.skipped++
      }
    }
  }

  return Response.json({ ok: true, ...out })
}

export async function GET(req: Request) { return run(req) }
export async function POST(req: Request) { return run(req) }
