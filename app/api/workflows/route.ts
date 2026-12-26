import { adminDb, userFromRequest } from '@/lib/stripeServer'
import {
  WORKFLOW_STEPS,
  DEFAULT_SESSION_TYPES,
  defaultPrepGuide,
  resolveStepCopy,
} from '@/lib/workflowDefaults'
import {
  isMissingSchemaError,
  scheduleSessionWorkflow,
  sendWorkflowRunNow,
} from '@/lib/workflowEngine'

export const dynamic = 'force-dynamic'

export async function GET(req: Request) {
  const auth: any = await userFromRequest(req)
  const uid = auth?.user?.id ?? auth?.id
  if (!uid) return Response.json({ error: 'Please sign in again.' }, { status: 401 })

  const db = adminDb()
  const url = new URL(req.url)
  const weddingId = url.searchParams.get('weddingId')

  if (weddingId) {
    const { data: w } = await db
      .from('weddings')
      .select('id, owner_id, session_type, wedding_date, client_email')
      .eq('id', weddingId)
      .maybeSingle()
    if (!w || w.owner_id !== uid) return Response.json({ error: 'Not found' }, { status: 404 })

    let prepGuide: string | null = null
    try {
      const { data: wg } = await db.from('weddings').select('prep_guide').eq('id', weddingId).maybeSingle()
      prepGuide = (wg as any)?.prep_guide ?? null
    } catch { /* optional column */ }

    const { data: runs, error } = await db
      .from('workflow_runs')
      .select('id, step_key, trigger_event, status, scheduled_for, sent_at, subject, error')
      .eq('wedding_id', weddingId)
      .order('scheduled_for', { ascending: true })

    if (error && isMissingSchemaError(error)) {
      return Response.json({
        needsMigration: true,
        runs: [],
        prepGuide: prepGuide ?? defaultPrepGuide(w.session_type),
        steps: WORKFLOW_STEPS.map((s) => ({ key: s.key, label: s.label, trigger: s.trigger })),
      })
    }

    return Response.json({
      needsMigration: false,
      runs: runs ?? [],
      prepGuide: prepGuide ?? defaultPrepGuide(w.session_type),
      steps: WORKFLOW_STEPS.map((s) => ({ key: s.key, label: s.label, trigger: s.trigger })),
    })
  }

  const sessionType = (url.searchParams.get('sessionType') || 'family').toLowerCase()
  const [typesR, tplR] = await Promise.all([
    db.from('session_types').select('key, label').order('label', { ascending: true }),
    db.from('workflow_templates').select('session_type, step_key, enabled, offset_days, subject, body').eq('owner_id', uid).eq('session_type', sessionType),
  ])

  const needsMigration = !!tplR.error && isMissingSchemaError(tplR.error)
  const saved = needsMigration ? [] : ((tplR.data ?? []) as any[])
  const sessionTypes = ((typesR.data ?? []) as { key: string; label: string }[]).length
    ? (typesR.data as { key: string; label: string }[])
    : DEFAULT_SESSION_TYPES

  const steps = WORKFLOW_STEPS.map((def) => {
    const row = saved.find((r) => r.step_key === def.key)
    const resolved = resolveStepCopy(def, sessionType, row)
    return {
      ...resolved,
      label: def.label,
      description: def.description,
      trigger: def.trigger,
      offsetLabel: def.offsetLabel,
      isCustom: !!row,
    }
  })

  return Response.json({ needsMigration, sessionType, sessionTypes, steps })
}

export async function POST(req: Request) {
  const auth: any = await userFromRequest(req)
  const uid = auth?.user?.id ?? auth?.id
  if (!uid) return Response.json({ error: 'Please sign in again.' }, { status: 401 })

  const b: any = await req.json().catch(() => ({}))
  const action = String(b.action || 'save_template')
  const db = adminDb()

  if (action === 'save_template') {
    const sessionType = String(b.sessionType || 'family').toLowerCase().trim()
    const steps: any[] = Array.isArray(b.steps) ? b.steps : []
    if (!steps.length) return Response.json({ error: 'No steps provided.' }, { status: 400 })

    const rows = steps
      .filter((s) => WORKFLOW_STEPS.some((d) => d.key === s.step_key))
      .map((s) => ({
        owner_id: uid,
        session_type: sessionType,
        step_key: String(s.step_key),
        enabled: s.enabled !== false,
        offset_days: Math.max(0, Math.min(180, Math.round(Number(s.offset_days) || 0))),
        subject: String(s.subject ?? '').trim().slice(0, 200),
        body: String(s.body ?? '').trim().slice(0, 5000),
        updated_at: new Date().toISOString(),
      }))

    const { error } = await db
      .from('workflow_templates')
      .upsert(rows, { onConflict: 'owner_id,session_type,step_key' })

    if (error) {
      if (isMissingSchemaError(error)) {
        return Response.json({ error: 'Run phase-workflows.sql in the Supabase SQL Editor to save custom workflows.' }, { status: 400 })
      }
      return Response.json({ error: error.message }, { status: 500 })
    }
    return Response.json({ ok: true })
  }

  if (action === 'schedule') {
    const weddingId = String(b.weddingId || '')
    const { data: w } = await db.from('weddings').select('id, owner_id, delivered').eq('id', weddingId).maybeSingle()
    if (!w || w.owner_id !== uid) return Response.json({ error: 'Not found' }, { status: 404 })
    const r1 = await scheduleSessionWorkflow(db, { weddingId, trigger: 'booked' })
    let r2 = { scheduled: 0 }
    if (w.delivered) {
      r2 = await scheduleSessionWorkflow(db, { weddingId, trigger: 'delivered', skipImmediateGallerySend: true })
    }
    return Response.json({ ok: true, scheduled: r1.scheduled + r2.scheduled, needsMigration: !!r1.skipped })
  }

  if (action === 'send_now') {
    const runId = String(b.runId || '')
    const r = await sendWorkflowRunNow(db, runId, uid, { manual: true })
    if (!r.ok) return Response.json({ error: r.reason || 'Could not send.' }, { status: 400 })
    return Response.json({ ok: true })
  }

  if (action === 'toggle_run') {
    const runId = String(b.runId || '')
    const skip = b.skip === true
    const { data: run } = await db.from('workflow_runs').select('id, owner_id, status').eq('id', runId).maybeSingle()
    if (!run || run.owner_id !== uid) return Response.json({ error: 'Not found' }, { status: 404 })
    if (run.status === 'sent') return Response.json({ error: 'Already sent.' }, { status: 400 })
    await db.from('workflow_runs').update({ status: skip ? 'skipped' : 'scheduled' }).eq('id', runId)
    return Response.json({ ok: true })
  }

  if (action === 'save_prep_guide') {
    const weddingId = String(b.weddingId || '')
    const text = String(b.prepGuide ?? '').slice(0, 8000)
    const { error } = await db
      .from('weddings')
      .update({ prep_guide: text.trim() || null })
      .eq('id', weddingId)
      .eq('owner_id', uid)
    if (error) {
      if (isMissingSchemaError(error)) {
        return Response.json({ error: 'Run phase-workflows.sql in the Supabase SQL Editor to save custom prep guides.' }, { status: 400 })
      }
      return Response.json({ error: error.message }, { status: 500 })
    }
    return Response.json({ ok: true })
  }

  return Response.json({ error: 'Unknown action.' }, { status: 400 })
}
