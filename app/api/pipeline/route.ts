import { adminDb, userFromRequest } from '@/lib/stripeServer'
import { sendClientEmail } from '@/lib/sendClientEmail'
import { fillEmail } from '@/lib/emailDefaults'
import { DEFAULT_PIPELINE_SETTINGS, formatResponseTime, type PipelineStage } from '@/lib/pipelineDefaults'
import { isMissingSchemaError } from '@/lib/workflowEngine'

export const dynamic = 'force-dynamic'

function computeStage(w: any, latestProp: any): PipelineStage {
  if (w.pipeline_stage && ['new', 'proposal_sent', 'viewed', 'booked', 'lost'].includes(w.pipeline_stage)) {
    return w.pipeline_stage as PipelineStage
  }
  if (w.canceled_at) return 'lost'
  if (latestProp?.status === 'accepted' || w.status === 'booked' || w.booking_email_sent_at) return 'booked'
  if (latestProp?.viewed_at || latestProp?.status === 'viewed') return 'viewed'
  if (latestProp?.status === 'sent') return 'proposal_sent'
  return 'new'
}

export async function GET(req: Request) {
  const auth: any = await userFromRequest(req)
  const uid = auth?.user?.id ?? auth?.id
  if (!uid) return Response.json({ error: 'Please sign in again.' }, { status: 401 })

  const db = adminDb()
  let needsMigration = false

  // Fetch sessions gracefully even if new columns aren't migrated yet
  let weddings: any[] = []
  const wFull = await db
    .from('weddings')
    .select('id, names, client_email, wedding_date, session_type, package_name, total_price, status, created_at, canceled_at, booking_email_sent_at, pipeline_stage, first_response_at')
    .eq('owner_id', uid)
    .order('created_at', { ascending: false })
    .limit(200)
  if (wFull.error && isMissingSchemaError(wFull.error)) {
    needsMigration = true
    const wBasic = await db
      .from('weddings')
      .select('id, names, client_email, wedding_date, session_type, package_name, total_price, status, created_at, canceled_at, booking_email_sent_at')
      .eq('owner_id', uid)
      .order('created_at', { ascending: false })
      .limit(200)
    weddings = (wBasic.data ?? []) as any[]
  } else {
    weddings = (wFull.data ?? []) as any[]
  }

  let proposals: any[] = []
  const pFull = await db
    .from('proposals')
    .select('id, wedding_id, number, title, token, status, sent_at, viewed_at, view_count, followup_sent_at, followup_skipped_at, accepted_at, created_at')
    .eq('owner_id', uid)
    .order('number', { ascending: false })
    .limit(200)
  if (pFull.error && isMissingSchemaError(pFull.error)) {
    needsMigration = true
    const pBasic = await db
      .from('proposals')
      .select('id, wedding_id, number, title, token, status, sent_at, accepted_at, created_at')
      .eq('owner_id', uid)
      .order('number', { ascending: false })
      .limit(200)
    proposals = (pBasic.data ?? []) as any[]
  } else {
    proposals = (pFull.data ?? []) as any[]
  }

  let settings = DEFAULT_PIPELINE_SETTINGS
  try {
    const { data: sr, error: sErr } = await db
      .from('pipeline_settings')
      .select('*')
      .eq('owner_id', uid)
      .maybeSingle()
    if (sErr && isMissingSchemaError(sErr)) needsMigration = true
    else if (sr) {
      settings = {
        auto_followup_enabled: sr.auto_followup_enabled !== false,
        followup_days: Number(sr.followup_days) || 2,
        followup_subject: sr.followup_subject || DEFAULT_PIPELINE_SETTINGS.followup_subject,
        followup_body: sr.followup_body || DEFAULT_PIPELINE_SETTINGS.followup_body,
      }
    }
  } catch { /* ignore */ }

  const propByWedding: Record<string, any> = {}
  for (const p of proposals) {
    if (!propByWedding[p.wedding_id] && p.status !== 'void') {
      propByWedding[p.wedding_id] = p
    }
  }

  const items = weddings.map((w) => {
    const prop = propByWedding[w.id] ?? null
    const stage = computeStage(w, prop)
    const responseAt = w.first_response_at || prop?.sent_at || w.booking_email_sent_at || null
    const responseTime = formatResponseTime(w.created_at, responseAt)
    const followupDueMs =
      prop?.sent_at && !prop?.followup_sent_at && !prop?.followup_skipped_at && (prop.status === 'sent' || prop.status === 'viewed')
        ? Date.parse(prop.sent_at) + Math.max(1, settings.followup_days) * 86400000
        : null
    let followupStatus: 'none' | 'sent' | 'skipped' | 'scheduled' | 'off' = 'none'
    if (prop?.followup_sent_at) followupStatus = 'sent'
    else if (prop?.followup_skipped_at) followupStatus = 'skipped'
    else if (followupDueMs !== null) followupStatus = settings.auto_followup_enabled ? 'scheduled' : 'off'

    return {
      id: w.id,
      name: w.names || 'Unnamed inquiry',
      email: w.client_email || null,
      sessionType: w.session_type || 'session',
      weddingDate: w.wedding_date || null,
      packageName: w.package_name || null,
      value: Number(w.total_price) || 0,
      createdAt: w.created_at,
      stage,
      responseTime,
      responseMs: responseAt ? Math.max(0, Date.parse(responseAt) - Date.parse(w.created_at)) : null,
      proposal: prop
        ? {
            id: prop.id,
            number: prop.number,
            title: prop.title,
            token: prop.token,
            status: prop.status,
            sentAt: prop.sent_at,
            viewedAt: prop.viewed_at ?? null,
            viewCount: Number(prop.view_count) || 0,
            followupSentAt: prop.followup_sent_at ?? null,
            followupStatus,
            followupDueAt: followupDueMs ? new Date(followupDueMs).toISOString() : null,
          }
        : null,
    }
  })

  const responded = items.filter((i) => i.responseMs !== null)
  const avgResponseHrs = responded.length
    ? Math.round((responded.reduce((s, i) => s + (i.responseMs || 0), 0) / responded.length) / 3600000 * 10) / 10
    : null

  return Response.json({
    needsMigration,
    settings,
    items,
    stats: {
      total: items.length,
      avgResponseHrs,
      booked: items.filter((i) => i.stage === 'booked').length,
      awaitingFollowup: items.filter((i) => i.proposal?.followupStatus === 'scheduled').length,
    },
  })
}

export async function POST(req: Request) {
  const auth: any = await userFromRequest(req)
  const uid = auth?.user?.id ?? auth?.id
  if (!uid) return Response.json({ error: 'Please sign in again.' }, { status: 401 })

  const b: any = await req.json().catch(() => ({}))
  const action = String(b.action || '')
  const db = adminDb()

  if (action === 'move_stage') {
    const weddingId = String(b.weddingId || '')
    const stage = String(b.stage || '')
    if (!['new', 'proposal_sent', 'viewed', 'booked', 'lost'].includes(stage)) {
      return Response.json({ error: 'Invalid stage.' }, { status: 400 })
    }
    const { error } = await db
      .from('weddings')
      .update({
        pipeline_stage: stage,
        ...(stage === 'lost' ? { canceled_at: new Date().toISOString() } : {}),
        ...(stage === 'booked' ? { status: 'booked', canceled_at: null } : {}),
      })
      .eq('id', weddingId)
      .eq('owner_id', uid)
    if (error) {
      if (isMissingSchemaError(error)) {
        return Response.json({ error: 'Run phase-workflows.sql in the Supabase SQL Editor to move pipeline stages.' }, { status: 400 })
      }
      return Response.json({ error: error.message }, { status: 500 })
    }
    return Response.json({ ok: true })
  }

  if (action === 'save_settings') {
    const row = {
      owner_id: uid,
      auto_followup_enabled: b.auto_followup_enabled !== false,
      followup_days: Math.max(1, Math.min(30, Math.round(Number(b.followup_days) || 2))),
      followup_subject: String(b.followup_subject ?? DEFAULT_PIPELINE_SETTINGS.followup_subject).trim().slice(0, 200),
      followup_body: String(b.followup_body ?? DEFAULT_PIPELINE_SETTINGS.followup_body).trim().slice(0, 4000),
      updated_at: new Date().toISOString(),
    }
    const { error } = await db.from('pipeline_settings').upsert(row, { onConflict: 'owner_id' })
    if (error) {
      if (isMissingSchemaError(error)) {
        return Response.json({ error: 'Run phase-workflows.sql in the Supabase SQL Editor to save follow-up settings.' }, { status: 400 })
      }
      return Response.json({ error: error.message }, { status: 500 })
    }
    return Response.json({ ok: true })
  }

  if (action === 'send_followup') {
    const proposalId = String(b.proposalId || '')
    const { data: prop } = await db.from('proposals').select('*').eq('id', proposalId).eq('owner_id', uid).maybeSingle()
    if (!prop) return Response.json({ error: 'Proposal not found.' }, { status: 404 })

    const [wR, profR, setR] = await Promise.all([
      db.from('weddings').select('names, client_email, session_type, wedding_date').eq('id', prop.wedding_id).maybeSingle(),
      db.from('profiles').select('studio_name, display_name').eq('id', uid).maybeSingle(),
      db.from('pipeline_settings').select('*').eq('owner_id', uid).maybeSingle(),
    ])
    const w: any = wR.data
    const prof: any = profR.data
    const cfg: any = setR.data ?? DEFAULT_PIPELINE_SETTINGS
    if (!w?.client_email) return Response.json({ error: 'No client email on file for this inquiry.' }, { status: 400 })

    const studio = prof?.studio_name || prof?.display_name || 'Your photographer'
    const vars = {
      client_first_name: String(w.names || '').trim().split(' ')[0] || 'there',
      studio_name: studio,
      photographer_name: prof?.display_name || studio,
      session_type: String(w.session_type || 'photo').replace(/_/g, ' '),
      session_date: w.wedding_date || 'your date',
    }
    const res = await sendClientEmail({
      weddingId: prop.wedding_id,
      key: 'message',
      subjectOverride: fillEmail(cfg.followup_subject || DEFAULT_PIPELINE_SETTINGS.followup_subject, vars),
      bodyOverride: fillEmail(cfg.followup_body || DEFAULT_PIPELINE_SETTINGS.followup_body, vars),
      linkOverride: 'https://camrhia.com/proposal/' + prop.token,
      buttonOverride: 'View proposal',
      includePortalFooter: true,
    })
    if (!res.sent) return Response.json({ error: 'Could not send: ' + (res.reason || 'unknown') }, { status: 500 })

    try {
      await db.from('proposals').update({ followup_sent_at: new Date().toISOString() }).eq('id', proposalId)
    } catch { /* optional column */ }
    return Response.json({ ok: true })
  }

  return Response.json({ error: 'Unknown action.' }, { status: 400 })
}
