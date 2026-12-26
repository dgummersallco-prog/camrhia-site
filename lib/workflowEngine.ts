import { sendClientEmail } from '@/lib/sendClientEmail'
import {
  WORKFLOW_STEPS,
  resolveStepCopy,
  type WorkflowStepKey,
  type WorkflowTemplateRow,
} from '@/lib/workflowDefaults'
import { DEFAULT_PIPELINE_SETTINGS } from '@/lib/pipelineDefaults'
import { DEFAULT_REBOOKING_SETTINGS } from '@/lib/rebookingDefaults'
import { fillEmail } from '@/lib/emailDefaults'

const DAY = 86400000

export function isMissingSchemaError(err: unknown): boolean {
  const msg = String((err as any)?.message ?? err ?? '').toLowerCase()
  const code = String((err as any)?.code ?? '')
  return (
    code === '42P01' ||
    code === '42703' ||
    code === 'PGRST204' ||
    code === 'PGRST205' ||
    msg.includes('does not exist') ||
    msg.includes('could not find the table') ||
    msg.includes('schema cache')
  )
}

function buildScheduledFor(trigger: string, offsetDays: number, weddingDate: string | null, nowMs: number): string {
  const baseMs = weddingDate ? Date.parse(weddingDate + 'T16:00:00Z') : nowMs
  const validDate = Number.isFinite(baseMs)
  if (trigger === 'on_booking' || trigger === 'on_delivery' || trigger === 'after_delivery') {
    return new Date(nowMs + Math.max(0, offsetDays) * DAY).toISOString()
  }
  if (trigger === 'before_session') {
    if (!validDate) return new Date(nowMs + 365 * DAY).toISOString()
    const target = baseMs - Math.max(0, offsetDays) * DAY
    return new Date(target).toISOString()
  }
  // after_session
  if (!validDate) return new Date(nowMs + 365 * DAY).toISOString()
  return new Date(baseMs + Math.max(0, offsetDays) * DAY).toISOString()
}

export async function loadResolvedTemplates(db: any, ownerId: string, sessionType: string): Promise<WorkflowTemplateRow[]> {
  let savedRows: any[] = []
  try {
    const { data, error } = await db
      .from('workflow_templates')
      .select('session_type, step_key, enabled, offset_days, subject, body')
      .eq('owner_id', ownerId)
      .in('session_type', [sessionType, 'default'])
    if (error && !isMissingSchemaError(error)) console.error('workflow_templates load error', error)
    savedRows = (data ?? []) as any[]
  } catch {
    savedRows = []
  }

  return WORKFLOW_STEPS.map((step) => {
    const exact = savedRows.find((r) => r.session_type === sessionType && r.step_key === step.key)
    const fallback = savedRows.find((r) => r.session_type === 'default' && r.step_key === step.key)
    return resolveStepCopy(step, sessionType, exact ?? fallback ?? null)
  })
}

export async function loadWorkflowStepsByWedding(
  db: any,
  weddingIds: string[],
  stepKeys?: string[],
): Promise<Map<string, Map<string, { status: string; sent_at: string | null }>>> {
  const map = new Map<string, Map<string, { status: string; sent_at: string | null }>>()
  if (!weddingIds.length) return map
  try {
    let q = db
      .from('workflow_runs')
      .select('wedding_id, step_key, status, sent_at')
      .in('wedding_id', weddingIds)
    if (stepKeys?.length) q = q.in('step_key', stepKeys)
    const { data, error } = await q
    if (error) {
      if (!isMissingSchemaError(error)) console.error('loadWorkflowStepsByWedding error', error)
      return map
    }
    for (const r of (data ?? []) as any[]) {
      let inner = map.get(r.wedding_id)
      if (!inner) {
        inner = new Map()
        map.set(r.wedding_id, inner)
      }
      inner.set(r.step_key, { status: r.status, sent_at: r.sent_at ?? null })
    }
  } catch (e) {
    if (!isMissingSchemaError(e)) console.error('loadWorkflowStepsByWedding error', e)
  }
  return map
}

export async function markWorkflowStepSkippedIfPending(
  db: any,
  weddingId: string,
  stepKey: WorkflowStepKey,
  reason: string,
): Promise<void> {
  try {
    const { error } = await db
      .from('workflow_runs')
      .update({ status: 'skipped', error: reason })
      .eq('wedding_id', weddingId)
      .eq('step_key', stepKey)
      .neq('status', 'sent')
    if (error && !isMissingSchemaError(error)) {
      console.error('markWorkflowStepSkippedIfPending error', error)
    }
  } catch (e) {
    if (!isMissingSchemaError(e)) console.error('markWorkflowStepSkippedIfPending error', e)
  }
}

export async function scheduleSessionWorkflow(
  db: any,
  opts: {
    weddingId: string
    trigger: 'booked' | 'delivered'
    skipImmediateGallerySend?: boolean
    skipImmediateQuestionnaire?: boolean
  },
): Promise<{ scheduled: number; skipped?: boolean }> {
  try {
    const { data: w, error: wErr } = await db
      .from('weddings')
      .select('id, owner_id, session_type, wedding_date, client_email, canceled_at, ask_questions, reminder_sent_at, shoot_done_email_sent_at, gallery_sent_at')
      .eq('id', opts.weddingId)
      .maybeSingle()
    if (wErr || !w || w.canceled_at) return { scheduled: 0, skipped: true }

    // Check if rebooking already sent review/referral for this session (graceful if unmigrated)
    let reviewAlreadySentByRebooking = false
    if (opts.trigger === 'delivered' && w.client_email) {
      try {
        const email = String(w.client_email).trim().toLowerCase()
        const { data: rlog, error: rErr } = await db
          .from('rebooking_logs')
          .select('id')
          .eq('owner_id', w.owner_id)
          .eq('client_email', email)
          .eq('kind', 'review_referral')
          .eq('ref_key', w.id)
          .maybeSingle()
        if (!rErr && rlog) reviewAlreadySentByRebooking = true
      } catch { /* optional table */ }
    }

    const sessionType = String(w.session_type || 'family')
    const templates = await loadResolvedTemplates(db, w.owner_id, sessionType)
    const now = Date.now()
    const targetTriggers =
      opts.trigger === 'booked'
        ? ['on_booking', 'before_session', 'after_session']
        : ['on_delivery', 'after_delivery']

    let scheduled = 0
    for (const def of WORKFLOW_STEPS) {
      if (!targetTriggers.includes(def.trigger)) continue
      const tpl = templates.find((t) => t.step_key === def.key)
      if (!tpl) continue

      const alreadySentViaDelivery =
        opts.trigger === 'delivered' &&
        def.key === 'gallery_ready' &&
        (!!opts.skipImmediateGallerySend || !!w.gallery_sent_at)
      const scheduledFor = buildScheduledFor(def.trigger, tpl.offset_days, w.wedding_date, now)

      // Past pre-session reminders shouldn't spam immediately on last-minute bookings
      const isStaleBefore =
        def.trigger === 'before_session' &&
        w.wedding_date &&
        Date.parse(scheduledFor) < now - DAY

      let skipReason: string | null = null
      if (!alreadySentViaDelivery) {
        if (def.key === 'questionnaire' && opts.skipImmediateQuestionnaire) {
          skipReason = 'Included in booking confirmation email'
        } else if (def.key === 'questionnaire' && w.ask_questions === false) {
          skipReason = 'Questionnaire turned off for this session'
        } else if (def.key === 'reminder_7d' && w.reminder_sent_at) {
          skipReason = 'Already sent by session reminder email'
        } else if (def.key === 'thank_you' && w.shoot_done_email_sent_at) {
          skipReason = 'Already sent by shoot complete email'
        } else if (def.key === 'review_request' && reviewAlreadySentByRebooking) {
          skipReason = 'Already sent by rebooking review & referral email'
        } else if (!tpl.enabled) {
          skipReason = null
        } else if (isStaleBefore) {
          skipReason = 'Date already passed'
        }
      }

      // Don't overwrite already sent/skipped runs
      const { data: existing, error: exErr } = await db
        .from('workflow_runs')
        .select('id, status')
        .eq('wedding_id', w.id)
        .eq('step_key', def.key)
        .maybeSingle()
      if (exErr && isMissingSchemaError(exErr)) return { scheduled: 0, skipped: true }

      const shouldSkip = !alreadySentViaDelivery && (!tpl.enabled || isStaleBefore || !!skipReason)
      const status = alreadySentViaDelivery
        ? 'sent'
        : shouldSkip
          ? 'skipped'
          : 'scheduled'
      const sentTimestamp = alreadySentViaDelivery
        ? (w.gallery_sent_at || new Date(now).toISOString())
        : null

      if (existing) {
        if (existing.status === 'sent') continue
        await db
          .from('workflow_runs')
          .update({
            status,
            scheduled_for: alreadySentViaDelivery ? sentTimestamp : scheduledFor,
            sent_at: sentTimestamp,
            subject: tpl.subject,
            body: tpl.body,
            error: skipReason,
          })
          .eq('id', existing.id)
          .neq('status', 'sent')
      } else {
        const { error: insErr } = await db.from('workflow_runs').insert({
          owner_id: w.owner_id,
          wedding_id: w.id,
          step_key: def.key,
          trigger_event: opts.trigger,
          status,
          scheduled_for: alreadySentViaDelivery ? sentTimestamp : scheduledFor,
          sent_at: sentTimestamp,
          subject: tpl.subject,
          body: tpl.body,
          error: skipReason,
        })
        if (insErr && !isMissingSchemaError(insErr)) continue
      }
      if (status === 'scheduled') scheduled++
    }
    return { scheduled }
  } catch (e) {
    if (!isMissingSchemaError(e)) console.error('scheduleSessionWorkflow error', e)
    return { scheduled: 0, skipped: true }
  }
}

export async function sendWorkflowRunNow(
  db: any,
  runId: string,
  ownerId?: string,
  opts?: { manual?: boolean },
): Promise<{ ok: boolean; reason?: string }> {
  const { data: run, error } = await db
    .from('workflow_runs')
    .select('*')
    .eq('id', runId)
    .maybeSingle()
  if (error || !run) return { ok: false, reason: 'Run not found' }
  if (ownerId && run.owner_id !== ownerId) return { ok: false, reason: 'Not allowed' }
  if (run.status === 'sent') return { ok: true, reason: 'already sent' }

  // Atomic claim so double-running cron never double-sends
  const { data: claimed } = await db
    .from('workflow_runs')
    .update({ status: 'processing', error: null })
    .eq('id', run.id)
    .in('status', ['scheduled', 'failed', 'skipped'])
    .select('id')
    .maybeSingle()
  if (!claimed) return { ok: false, reason: 'already claimed' }

  const { data: w } = await db
    .from('weddings')
    .select('id, owner_id, names, wedding_date, session_type, city, state, client_email, client_token, gallery_url, gallery_password, canceled_at, ask_questions, reminder_sent_at, shoot_done_email_sent_at, gallery_sent_at')
    .eq('id', run.wedding_id)
    .maybeSingle()
  if (!w || w.canceled_at || !w.client_email) {
    await db.from('workflow_runs').update({ status: 'skipped', error: !w?.client_email ? 'No client email' : 'Session canceled' }).eq('id', run.id)
    return { ok: false, reason: 'skipped' }
  }

  // On automatic runs, skip duplicate or already-completed messages
  if (!opts?.manual) {
    if (run.step_key === 'questionnaire') {
      if (w.ask_questions === false) {
        await db.from('workflow_runs').update({ status: 'skipped', error: 'Questionnaire turned off for this session' }).eq('id', run.id)
        return { ok: false, reason: 'skipped' }
      }
      try {
        const [{ data: qs }, { data: ans }] = await Promise.all([
          db.from('questionnaire_questions').select('id').eq('owner_id', w.owner_id).eq('session_type', w.session_type),
          db.from('questionnaire_answers').select('question_id, answer').eq('wedding_id', w.id),
        ])
        const qList = (qs ?? []) as { id: string }[]
        const answered = new Set(((ans ?? []) as { question_id: string; answer: string | null }[]).filter((a) => String(a.answer ?? '').trim().length > 0).map((a) => a.question_id))
        if (qList.length > 0 && qList.every((q) => answered.has(q.id))) {
          await db.from('workflow_runs').update({ status: 'skipped', error: 'Questionnaire already completed' }).eq('id', run.id)
          return { ok: false, reason: 'skipped' }
        }
      } catch { /* proceed */ }
    }
    if (run.step_key === 'reminder_7d' && w.reminder_sent_at) {
      await db.from('workflow_runs').update({ status: 'skipped', error: 'Already sent by session reminder email' }).eq('id', run.id)
      return { ok: false, reason: 'skipped' }
    }
    if (run.step_key === 'thank_you' && w.shoot_done_email_sent_at) {
      await db.from('workflow_runs').update({ status: 'skipped', error: 'Already sent by shoot complete email' }).eq('id', run.id)
      return { ok: false, reason: 'skipped' }
    }
    if (run.step_key === 'gallery_ready' && w.gallery_sent_at) {
      await db.from('workflow_runs').update({ status: 'skipped', error: 'Already sent by gallery ready email' }).eq('id', run.id)
      return { ok: false, reason: 'skipped' }
    }
    if (run.step_key === 'review_request') {
      try {
        const email = String(w.client_email).trim().toLowerCase()
        const { data: rlog, error: rErr } = await db
          .from('rebooking_logs')
          .select('id')
          .eq('owner_id', w.owner_id)
          .eq('client_email', email)
          .eq('kind', 'review_referral')
          .eq('ref_key', w.id)
          .maybeSingle()
        if (!rErr && rlog) {
          await db.from('workflow_runs').update({ status: 'skipped', error: 'Already sent by rebooking review & referral email' }).eq('id', run.id)
          return { ok: false, reason: 'skipped' }
        }
      } catch { /* optional table */ }
    }
  }

  const { data: prof } = await db
    .from('profiles')
    .select('studio_name, display_name')
    .eq('id', w.owner_id)
    .maybeSingle()
  const studio = prof?.studio_name || prof?.display_name || 'Your photographer'
  const photographer = prof?.display_name || studio
  const locationParts = [w.city, w.state].filter(Boolean).join(', ')
  const dateStr = w.wedding_date
    ? new Date(w.wedding_date + 'T00:00:00').toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' })
    : 'your session day'
  const portalUrl = 'https://camrhia.com/c/' + w.client_token

  const vars: Record<string, string> = {
    client_first_name: String(w.names || '').trim().split(' ')[0] || 'there',
    studio_name: studio,
    photographer_name: photographer,
    session_type: String(w.session_type || 'photo').replace(/_/g, ' '),
    session_date: dateStr,
    location: locationParts || 'TBD',
    location_clause: locationParts ? ' in ' + locationParts : '',
    portal_url: portalUrl,
  }

  const def = WORKFLOW_STEPS.find((s) => s.key === run.step_key)
  const subject = fillEmail(run.subject || def?.defaultSubject || 'An update from {studio_name}', vars)
  let body = fillEmail(run.body || def?.defaultBody || '', vars)
  if (run.step_key === 'gallery_ready' && w.gallery_password) {
    body += '\n\nYour gallery PIN: ' + w.gallery_password
  }

  const linkOverride =
    (run.step_key === 'gallery_ready' || run.step_key === 'review_request') && w.gallery_url
      ? w.gallery_url
      : portalUrl
  const buttonOverride =
    run.step_key === 'questionnaire'
      ? 'Open questionnaire'
      : run.step_key === 'prep_guide'
        ? 'Read prep guide'
        : run.step_key === 'gallery_ready'
          ? 'View my gallery'
          : run.step_key === 'review_request'
            ? 'Leave a review'
            : 'Open my session'

  const emailRes = await sendClientEmail({
    weddingId: w.id,
    key: 'message',
    subjectOverride: subject,
    bodyOverride: body,
    linkOverride,
    buttonOverride,
    includePortalFooter: true,
  })

  if (!emailRes.sent) {
    await db
      .from('workflow_runs')
      .update({ status: 'failed', error: emailRes.reason || 'send failed' })
      .eq('id', run.id)
    return { ok: false, reason: emailRes.reason }
  }

  const sentAt = new Date().toISOString()
  await db
    .from('workflow_runs')
    .update({ status: 'sent', sent_at: sentAt, error: null })
    .eq('id', run.id)

  // Keep legacy *_sent_at columns and rebooking_logs in sync so nothing double-sends
  try {
    if (run.step_key === 'reminder_7d' || run.step_key === 'reminder_1d') {
      await db.from('weddings').update({ reminder_sent_at: sentAt }).eq('id', w.id).is('reminder_sent_at', null)
    } else if (run.step_key === 'thank_you') {
      await db.from('weddings').update({ shoot_done_email_sent_at: sentAt }).eq('id', w.id).is('shoot_done_email_sent_at', null)
    } else if (run.step_key === 'gallery_ready') {
      await db.from('weddings').update({ gallery_sent_at: sentAt, delivered: true }).eq('id', w.id).is('gallery_sent_at', null)
      await db.from('weddings').update({ gallery_delivered_at: sentAt }).eq('id', w.id).is('gallery_delivered_at', null)
    } else if (run.step_key === 'review_request' && w.client_email) {
      await db.from('rebooking_logs').insert({
        owner_id: w.owner_id,
        wedding_id: w.id,
        client_email: String(w.client_email).trim().toLowerCase(),
        kind: 'review_referral',
        ref_key: w.id,
      })
    }
  } catch { /* never fail a sent email */ }

  try {
    await db.from('notifications').insert({
      user_id: w.owner_id,
      wedding_id: w.id,
      type: 'workflow',
      title: 'Sent: ' + (def?.label || run.step_key),
      body: 'Automated email went out to ' + (w.names || w.client_email) + '.',
    })
  } catch { /* never block */ }

  return { ok: true }
}

export async function processDueWorkflows(db: any) {
  const nowIso = new Date().toISOString()
  const out = {
    workflowsSent: 0,
    workflowsFailed: 0,
    followupsSent: 0,
    expiryRemindersSent: 0,
    reviewReferralsSent: 0,
    anniversariesSent: 0,
    skipped: 0,
  }

  // 1. Due automated workflow steps
  try {
    const { data: due, error } = await db
      .from('workflow_runs')
      .select('id')
      .eq('status', 'scheduled')
      .lte('scheduled_for', nowIso)
      .order('scheduled_for', { ascending: true })
      .limit(100)
    if (!error) {
      for (const r of (due ?? []) as { id: string }[]) {
        const res = await sendWorkflowRunNow(db, r.id)
        if (res.ok) out.workflowsSent++
        else if (res.reason === 'skipped' || res.reason === 'already claimed') out.skipped++
        else out.workflowsFailed++
      }
    }
  } catch (e) {
    if (!isMissingSchemaError(e)) console.error('cron workflows error', e)
  }

  // 2. Lead pipeline proposal auto follow-ups (default 2 days after send, on by default)
  try {
    const { data: props, error } = await db
      .from('proposals')
      .select('id, owner_id, wedding_id, number, title, token, status, sent_at, viewed_at, expires_at')
      .in('status', ['sent', 'viewed'])
      .is('followup_sent_at', null)
      .is('followup_skipped_at', null)
      .not('sent_at', 'is', null)
      .limit(100)

    if (!error && props?.length) {
      const owners = Array.from(new Set((props as any[]).map((p) => p.owner_id)))
      const { data: settingsRows } = await db
        .from('pipeline_settings')
        .select('*')
        .in('owner_id', owners)
      const settingsMap: Record<string, any> = {}
      for (const s of (settingsRows ?? []) as any[]) settingsMap[s.owner_id] = s

      for (const p of props as any[]) {
        if (p.expires_at && Date.parse(p.expires_at + 'T23:59:59Z') < Date.now()) continue
        const cfg = settingsMap[p.owner_id] ?? DEFAULT_PIPELINE_SETTINGS
        if (cfg.auto_followup_enabled === false) continue
        const days = Math.max(1, Math.min(30, Number(cfg.followup_days) || 2))
        if (Date.parse(p.sent_at) > Date.now() - days * DAY) continue
        // Avoid spamming super old proposals
        if (Date.parse(p.sent_at) < Date.now() - 30 * DAY) continue

        // Atomic claim via followup_sent_at is null check
        const claimIso = new Date().toISOString()
        const { data: claimed } = await db
          .from('proposals')
          .update({ followup_sent_at: claimIso })
          .eq('id', p.id)
          .is('followup_sent_at', null)
          .select('id')
          .maybeSingle()
        if (!claimed) continue

        const [wR, profR] = await Promise.all([
          db.from('weddings').select('names, client_email, session_type, wedding_date, canceled_at, pipeline_stage').eq('id', p.wedding_id).maybeSingle(),
          db.from('profiles').select('studio_name, display_name').eq('id', p.owner_id).maybeSingle(),
        ])
        const w: any = wR.data
        const prof: any = profR.data
        if (!w?.client_email || w.canceled_at || w.pipeline_stage === 'booked' || w.pipeline_stage === 'lost') {
          await db.from('proposals').update({ followup_skipped_at: claimIso, followup_sent_at: null }).eq('id', p.id)
          out.skipped++
          continue
        }
        const studio = prof?.studio_name || prof?.display_name || 'Your photographer'
        const vars = {
          client_first_name: String(w.names || '').trim().split(' ')[0] || 'there',
          studio_name: studio,
          photographer_name: prof?.display_name || studio,
          session_type: String(w.session_type || 'photo').replace(/_/g, ' '),
          session_date: w.wedding_date || 'your date',
        }
        const subject = fillEmail(cfg.followup_subject || DEFAULT_PIPELINE_SETTINGS.followup_subject, vars)
        const body = fillEmail(cfg.followup_body || DEFAULT_PIPELINE_SETTINGS.followup_body, vars)

        const res = await sendClientEmail({
          weddingId: p.wedding_id,
          key: 'message',
          subjectOverride: subject,
          bodyOverride: body,
          linkOverride: 'https://camrhia.com/proposal/' + p.token,
          buttonOverride: 'View proposal',
          includePortalFooter: true,
        })
        if (res.sent) {
          out.followupsSent++
          try {
            await db.from('notifications').insert({
              user_id: p.owner_id,
              wedding_id: p.wedding_id,
              type: 'pipeline',
              title: 'Follow-up sent',
              body: 'Automatic follow-up sent for Proposal #' + p.number + ' (' + (w.names || w.client_email) + ').',
            })
          } catch { /* ignore */ }
        } else {
          // Allow retry next run
          await db.from('proposals').update({ followup_sent_at: null }).eq('id', p.id)
          out.skipped++
        }
      }
    }
  } catch (e) {
    if (!isMissingSchemaError(e)) console.error('cron pipeline followups error', e)
  }

  // 3. Gallery expiry reminders (plain urgent words)
  try {
    const soonIso = new Date(Date.now() + 30 * DAY).toISOString()
    const { data: gals, error } = await db
      .from('galleries')
      .select('id, owner_id, session_id, title, token, expires_at, expiry_reminder_days, expiry_reminder_sent_at')
      .eq('status', 'published')
      .not('expires_at', 'is', null)
      .not('session_id', 'is', null)
      .is('expiry_reminder_sent_at', null)
      .gt('expires_at', nowIso)
      .lte('expires_at', soonIso)
      .limit(100)

    if (!error && gals?.length) {
      for (const g of gals as any[]) {
        const remindDays = Math.max(1, Math.min(30, Number(g.expiry_reminder_days) || 7))
        const daysLeft = Math.ceil((Date.parse(g.expires_at) - Date.now()) / DAY)
        if (daysLeft > remindDays || daysLeft <= 0) continue

        const { data: claimed } = await db
          .from('galleries')
          .update({ expiry_reminder_sent_at: new Date().toISOString() })
          .eq('id', g.id)
          .is('expiry_reminder_sent_at', null)
          .select('id')
          .maybeSingle()
        if (!claimed) continue

        const [wR, profR] = await Promise.all([
          db.from('weddings').select('names, client_email').eq('id', g.session_id).maybeSingle(),
          db.from('profiles').select('studio_name, display_name').eq('id', g.owner_id).maybeSingle(),
        ])
        const w: any = wR.data
        const prof: any = profR.data
        if (!w?.client_email) { out.skipped++; continue }

        const studio = prof?.studio_name || prof?.display_name || 'Your photographer'
        const first = String(w.names || '').trim().split(' ')[0] || 'there'
        const expDate = new Date(g.expires_at).toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' })
        const dayPhrase = daysLeft === 1 ? 'tomorrow' : 'in ' + daysLeft + ' days'
        const subject = `Final reminder: your gallery closes ${dayPhrase}`
        const body =
          `Hi ${first},\n\nYour photo gallery "${g.title}" from ${studio} closes ${dayPhrase} (${expDate}). Once it closes, you will not be able to download your photos directly from the link.\n\nTake two minutes today to save your favorites and download your full gallery.\n\nWarmly,\n${prof?.display_name || studio}`

        const res = await sendClientEmail({
          weddingId: g.session_id,
          key: 'message',
          subjectOverride: subject,
          bodyOverride: body,
          linkOverride: 'https://camrhia.com/g/' + g.token,
          buttonOverride: 'Download my gallery now',
          includePortalFooter: true,
        })
        if (res.sent) {
          out.expiryRemindersSent++
          try {
            await db.from('notifications').insert({
              user_id: g.owner_id,
              wedding_id: g.session_id,
              type: 'gallery',
              title: 'Expiry reminder sent',
              body: `Sent a closing reminder for "${g.title}" (closes ${dayPhrase}).`,
            })
          } catch { /* ignore */ }
        } else {
          await db.from('galleries').update({ expiry_reminder_sent_at: null }).eq('id', g.id)
          out.skipped++
        }
      }
    }
  } catch (e) {
    if (!isMissingSchemaError(e)) console.error('cron gallery expiry error', e)
  }

  // 4. Rebooking: review + referral after delivery & annual session anniversary invites
  try {
    const { data: settingsRows, error: rsErr } = await db.from('rebooking_settings').select('*').limit(500)
    if (!rsErr && settingsRows?.length) {
      const year = String(new Date().getUTCFullYear())
      for (const cfgRaw of settingsRows as any[]) {
        const cfg = { ...DEFAULT_REBOOKING_SETTINGS, ...cfgRaw }
        const ownerId = cfgRaw.owner_id

        const { data: prof } = await db
          .from('profiles')
          .select('studio_name, display_name, website_slug')
          .eq('id', ownerId)
          .maybeSingle()
        const studio = prof?.studio_name || prof?.display_name || 'Your photographer'
        const photographer = prof?.display_name || studio
        const bookLink = prof?.website_slug ? 'https://sites.camrhia.com/' + prof.website_slug : 'https://camrhia.com'

        // 4a. Review + Referral after delivery
        if (cfg.review_referral_enabled) {
          const days = Math.max(1, Math.min(30, Number(cfg.review_referral_days) || 3))
          const cutoff = new Date(Date.now() - days * DAY).toISOString()
          const oldest = new Date(Date.now() - (days + 21) * DAY).toISOString()
          const { data: delRows } = await db
            .from('weddings')
            .select('id, names, client_email, session_type, wedding_date, gallery_url')
            .eq('owner_id', ownerId)
            .eq('delivered', true)
            .not('client_email', 'is', null)
            .not('gallery_delivered_at', 'is', null)
            .lte('gallery_delivered_at', cutoff)
            .gte('gallery_delivered_at', oldest)
            .is('canceled_at', null)
            .limit(40)

          const delIds = ((delRows ?? []) as any[]).map((w) => w.id as string)
          const wfReviewOwned = await loadWorkflowStepsByWedding(db, delIds, ['review_request'])

          for (const w of (delRows ?? []) as any[]) {
            if (wfReviewOwned.get(w.id)?.has('review_request')) {
              out.skipped++
              continue
            }
            const email = String(w.client_email).trim().toLowerCase()
            const { error: logErr } = await db.from('rebooking_logs').insert({
              owner_id: ownerId,
              wedding_id: w.id,
              client_email: email,
              kind: 'review_referral',
              ref_key: w.id,
            })
            if (logErr) continue // already sent (unique constraint)

            const vars = {
              client_first_name: String(w.names || '').trim().split(' ')[0] || 'there',
              studio_name: studio,
              photographer_name: photographer,
              session_type: String(w.session_type || 'photo').replace(/_/g, ' '),
            }
            const rewardNote = cfg.referral_reward_text ? '\n\n' + cfg.referral_reward_text : ''
            const res = await sendClientEmail({
              weddingId: w.id,
              key: 'message',
              subjectOverride: fillEmail(cfg.review_referral_subject, vars),
              bodyOverride: fillEmail(cfg.review_referral_body, vars) + rewardNote,
              linkOverride: w.gallery_url || bookLink,
              buttonOverride: 'Leave a quick review',
              includePortalFooter: true,
            })
            if (res.sent) {
              out.reviewReferralsSent++
              await markWorkflowStepSkippedIfPending(db, w.id, 'review_request', 'Already sent by rebooking review & referral email')
            }
            else {
              await db.from('rebooking_logs').delete().eq('owner_id', ownerId).eq('client_email', email).eq('kind', 'review_referral').eq('ref_key', w.id)
            }
          }
        }

        // 4b. Annual anniversary invite
        if (cfg.anniversary_enabled) {
          const daysBefore = Math.max(0, Math.min(90, Number(cfg.anniversary_days_before) || 30))
          const targetDate = new Date(Date.now() + daysBefore * DAY)
          const mmdd = String(targetDate.getUTCMonth() + 1).padStart(2, '0') + '-' + String(targetDate.getUTCDate()).padStart(2, '0')
          const { data: pastRows } = await db
            .from('weddings')
            .select('id, names, client_email, session_type, wedding_date')
            .eq('owner_id', ownerId)
            .eq('delivered', true)
            .not('client_email', 'is', null)
            .not('wedding_date', 'is', null)
            .is('canceled_at', null)
            .limit(200)

          for (const w of (pastRows ?? []) as any[]) {
            if (!w.wedding_date || String(w.wedding_date).slice(5, 10) !== mmdd) continue
            const origYear = Number(String(w.wedding_date).slice(0, 4))
            if (!origYear || origYear >= Number(year)) continue
            const email = String(w.client_email).trim().toLowerCase()

            // Respect unsubscribes
            const { data: unsub } = await db
              .from('email_unsubscribes')
              .select('email')
              .eq('owner_id', ownerId)
              .eq('email', email)
              .maybeSingle()
            if (unsub) continue

            const { error: logErr } = await db.from('rebooking_logs').insert({
              owner_id: ownerId,
              wedding_id: w.id,
              client_email: email,
              kind: 'anniversary',
              ref_key: year,
            })
            if (logErr) continue

            const vars = {
              client_first_name: String(w.names || '').trim().split(' ')[0] || 'there',
              studio_name: studio,
              photographer_name: photographer,
              session_type: String(w.session_type || 'photo').replace(/_/g, ' '),
            }
            const res = await sendClientEmail({
              weddingId: w.id,
              key: 'message',
              subjectOverride: fillEmail(cfg.anniversary_subject, vars),
              bodyOverride: fillEmail(cfg.anniversary_body, vars),
              linkOverride: bookLink,
              buttonOverride: 'Book your annual session',
              includePortalFooter: true,
            })
            if (res.sent) out.anniversariesSent++
            else {
              await db.from('rebooking_logs').delete().eq('owner_id', ownerId).eq('client_email', email).eq('kind', 'anniversary').eq('ref_key', year)
            }
          }
        }
      }
    }
  } catch (e) {
    if (!isMissingSchemaError(e)) console.error('cron rebooking error', e)
  }

  return out
}
