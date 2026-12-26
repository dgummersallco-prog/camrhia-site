import { adminDb, userFromRequest } from '@/lib/stripeServer'
import { sendClientEmail } from '@/lib/sendClientEmail'
import { fillEmail } from '@/lib/emailDefaults'
import { DEFAULT_REBOOKING_SETTINGS } from '@/lib/rebookingDefaults'
import { isMissingSchemaError } from '@/lib/workflowEngine'

export const dynamic = 'force-dynamic'

export async function GET(req: Request) {
  const auth: any = await userFromRequest(req)
  const uid = auth?.user?.id ?? auth?.id
  if (!uid) return Response.json({ error: 'Please sign in again.' }, { status: 401 })

  const db = adminDb()
  let needsMigration = false
  let settings = DEFAULT_REBOOKING_SETTINGS

  try {
    const { data, error } = await db.from('rebooking_settings').select('*').eq('owner_id', uid).maybeSingle()
    if (error && isMissingSchemaError(error)) needsMigration = true
    else if (data) settings = { ...DEFAULT_REBOOKING_SETTINGS, ...data, referral_reward_text: data.referral_reward_text ?? '' }
  } catch { /* ignore */ }

  const [pastR, unsubR, logR, miniR] = await Promise.all([
    db
      .from('weddings')
      .select('id, names, client_email, session_type, wedding_date, delivered, gallery_delivered_at')
      .eq('owner_id', uid)
      .not('client_email', 'is', null)
      .is('canceled_at', null)
      .order('wedding_date', { ascending: false })
      .limit(300),
    db.from('email_unsubscribes').select('email').eq('owner_id', uid),
    db.from('rebooking_logs').select('id, client_email, kind, ref_key, sent_at').eq('owner_id', uid).order('sent_at', { ascending: false }).limit(100),
    db.from('packages').select('id, name, price, session_type, is_mini').eq('owner_id', uid).eq('is_mini', true),
  ])

  if (logR.error && isMissingSchemaError(logR.error)) needsMigration = true
  const unsubs = new Set(((unsubR.data ?? []) as { email: string }[]).map((u) => u.email.toLowerCase()))

  // Dedupe past clients by email
  const seen = new Set<string>()
  const clients = ((pastR.data ?? []) as any[])
    .filter((w) => {
      const e = String(w.client_email || '').trim().toLowerCase()
      if (!e || seen.has(e) || unsubs.has(e)) return false
      seen.add(e)
      return true
    })
    .map((w) => ({
      weddingId: w.id,
      name: w.names || 'Client',
      email: String(w.client_email).trim().toLowerCase(),
      sessionType: w.session_type || 'session',
      weddingDate: w.wedding_date || null,
      delivered: !!w.delivered,
    }))

  return Response.json({
    needsMigration,
    settings,
    clients,
    minis: miniR.data ?? [],
    logs: logR.error ? [] : (logR.data ?? []),
  })
}

export async function POST(req: Request) {
  const auth: any = await userFromRequest(req)
  const uid = auth?.user?.id ?? auth?.id
  if (!uid) return Response.json({ error: 'Please sign in again.' }, { status: 401 })

  const b: any = await req.json().catch(() => ({}))
  const action = String(b.action || 'save_settings')
  const db = adminDb()

  if (action === 'save_settings') {
    const s = b.settings || {}
    const row = {
      owner_id: uid,
      review_referral_enabled: s.review_referral_enabled !== false,
      review_referral_days: Math.max(1, Math.min(30, Math.round(Number(s.review_referral_days) || 3))),
      review_referral_subject: String(s.review_referral_subject ?? DEFAULT_REBOOKING_SETTINGS.review_referral_subject).trim().slice(0, 200),
      review_referral_body: String(s.review_referral_body ?? DEFAULT_REBOOKING_SETTINGS.review_referral_body).trim().slice(0, 4000),
      referral_reward_text: String(s.referral_reward_text ?? '').trim().slice(0, 400) || null,
      anniversary_enabled: s.anniversary_enabled !== false,
      anniversary_days_before: Math.max(0, Math.min(90, Math.round(Number(s.anniversary_days_before) || 30))),
      anniversary_subject: String(s.anniversary_subject ?? DEFAULT_REBOOKING_SETTINGS.anniversary_subject).trim().slice(0, 200),
      anniversary_body: String(s.anniversary_body ?? DEFAULT_REBOOKING_SETTINGS.anniversary_body).trim().slice(0, 4000),
      mini_invite_enabled: s.mini_invite_enabled !== false,
      mini_invite_subject: String(s.mini_invite_subject ?? DEFAULT_REBOOKING_SETTINGS.mini_invite_subject).trim().slice(0, 200),
      mini_invite_body: String(s.mini_invite_body ?? DEFAULT_REBOOKING_SETTINGS.mini_invite_body).trim().slice(0, 4000),
      holiday_invite_enabled: s.holiday_invite_enabled === true,
      holiday_invite_subject: String(s.holiday_invite_subject ?? DEFAULT_REBOOKING_SETTINGS.holiday_invite_subject).trim().slice(0, 200),
      holiday_invite_body: String(s.holiday_invite_body ?? DEFAULT_REBOOKING_SETTINGS.holiday_invite_body).trim().slice(0, 4000),
      updated_at: new Date().toISOString(),
    }
    const { error } = await db.from('rebooking_settings').upsert(row, { onConflict: 'owner_id' })
    if (error) {
      if (isMissingSchemaError(error)) {
        return Response.json({ error: 'Run phase-workflows.sql in the Supabase SQL Editor to save rebooking settings.' }, { status: 400 })
      }
      return Response.json({ error: error.message }, { status: 500 })
    }
    return Response.json({ ok: true })
  }

  if (action === 'send_invites') {
    const kind: 'mini_invite' | 'holiday_invite' = b.kind === 'holiday_invite' ? 'holiday_invite' : 'mini_invite'
    const weddingIds: string[] = Array.isArray(b.weddingIds) ? b.weddingIds.map(String).filter(Boolean).slice(0, 100) : []
    const refKey = String(b.refKey || (kind + '-' + new Date().toISOString().slice(0, 10))).slice(0, 60)
    if (!weddingIds.length) return Response.json({ error: 'Select at least one past client.' }, { status: 400 })

    const [profR, setR, wR] = await Promise.all([
      db.from('profiles').select('studio_name, display_name, website_slug').eq('id', uid).maybeSingle(),
      db.from('rebooking_settings').select('*').eq('owner_id', uid).maybeSingle(),
      db.from('weddings').select('id, names, client_email, session_type').eq('owner_id', uid).in('id', weddingIds),
    ])
    const prof: any = profR.data
    const cfg: any = { ...DEFAULT_REBOOKING_SETTINGS, ...(setR.data ?? {}) }
    const studio = prof?.studio_name || prof?.display_name || 'Your photographer'
    const photographer = prof?.display_name || studio
    const bookingLink = String(b.bookingLink || '').trim() || (prof?.website_slug ? 'https://sites.camrhia.com/' + prof.website_slug : 'https://camrhia.com')
    const subjectTpl = String(b.subject || (kind === 'holiday_invite' ? cfg.holiday_invite_subject : cfg.mini_invite_subject))
    const bodyTpl = String(b.body || (kind === 'holiday_invite' ? cfg.holiday_invite_body : cfg.mini_invite_body))

    let sent = 0
    let skipped = 0
    for (const w of (wR.data ?? []) as any[]) {
      const email = String(w.client_email || '').trim().toLowerCase()
      if (!email) { skipped++; continue }
      // Record log first to prevent duplicates
      try {
        const { error: logErr } = await db.from('rebooking_logs').insert({
          owner_id: uid,
          wedding_id: w.id,
          client_email: email,
          kind,
          ref_key: refKey,
        })
        if (logErr && !isMissingSchemaError(logErr)) { skipped++; continue }
      } catch { /* ignore if unmigrated */ }

      const vars = {
        client_first_name: String(w.names || '').trim().split(' ')[0] || 'there',
        studio_name: studio,
        photographer_name: photographer,
        session_type: String(w.session_type || 'photo').replace(/_/g, ' '),
      }
      const r = await sendClientEmail({
        weddingId: w.id,
        key: 'message',
        subjectOverride: fillEmail(subjectTpl, vars),
        bodyOverride: fillEmail(bodyTpl, vars),
        linkOverride: bookingLink,
        buttonOverride: kind === 'holiday_invite' ? 'Claim my holiday spot' : 'Claim my mini-session spot',
        includePortalFooter: true,
      })
      if (r.sent) sent++
      else skipped++
    }
    return Response.json({ ok: true, sent, skipped })
  }

  return Response.json({ error: 'Unknown action.' }, { status: 400 })
}
