import { createClient } from '@supabase/supabase-js'
import { randomUUID } from 'node:crypto'
import { readAttributionCookies, sanitizeRefCode, sanitizeTouch } from '@/lib/attribution'
import { sendMetaCapiEvent } from '@/lib/metaCapi'

export const dynamic = 'force-dynamic'

export async function POST(request: Request) {
  const body = await request.json().catch(() => ({}))
  const first = String(body.first || '').trim()
  const last = String(body.last || '').trim()
  const email = String(body.email || '').trim().toLowerCase()
  const password = String(body.password || '')

  if (!first || !email.includes('@')) {
    return Response.json({ error: 'Add your name and a valid email.' }, { status: 400 })
  }
  if (password.length < 8) {
    return Response.json({ error: 'Use a password with at least 8 characters.' }, { status: 400 })
  }

  const cookieAttr = readAttributionCookies(request.headers.get('cookie'))
  const refCode = cookieAttr.refCode ?? sanitizeRefCode(body.refCode)
  const firstTouch = cookieAttr.firstTouch ?? sanitizeTouch(body.firstTouch)
  const lastTouch = cookieAttr.lastTouch ?? sanitizeTouch(body.lastTouch) ?? firstTouch
  const eventId = typeof body.eventId === 'string' && body.eventId.length <= 120 ? body.eventId : randomUUID()

  const admin = createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY!
  )
  const displayName = `${first} ${last}`.trim()

  const { data, error } = await admin.auth.admin.createUser({
    email,
    password,
    email_confirm: true,
    user_metadata: { account_type: 'photographer', display_name: displayName, first_name: first, last_name: last },
  })
  if (error || !data.user) {
    const exists = /already|registered|exists/i.test(error?.message || '')
    return Response.json({ error: exists ? 'exists' : error?.message || 'Could not create account.' }, { status: exists ? 409 : 400 })
  }

  const trialEndsAt = new Date()
  trialEndsAt.setDate(trialEndsAt.getDate() + 14)

  const baseProfile = {
    id: data.user.id,
    account_type: 'photographer',
    display_name: displayName || null,
    first_name: first || null,
    last_name: last || null,
    payout_email: email,
    payout_business_name: displayName ? `${displayName} Photography` : null,
    trial_ends_at: trialEndsAt.toISOString(),
  }

  const attrFields = {
    referred_by_code: refCode,
    utm_source: firstTouch?.utm_source ?? null,
    utm_medium: firstTouch?.utm_medium ?? null,
    utm_campaign: firstTouch?.utm_campaign ?? null,
    utm_content: firstTouch?.utm_content ?? null,
    utm_term: firstTouch?.utm_term ?? null,
    fbclid: firstTouch?.fbclid ?? null,
    initial_referrer: firstTouch?.referrer ?? null,
    last_utm_source: lastTouch?.utm_source ?? null,
    last_utm_medium: lastTouch?.utm_medium ?? null,
    last_utm_campaign: lastTouch?.utm_campaign ?? null,
    last_utm_content: lastTouch?.utm_content ?? null,
    last_utm_term: lastTouch?.utm_term ?? null,
    last_fbclid: lastTouch?.fbclid ?? null,
    last_referrer: lastTouch?.referrer ?? null,
  }

  const { error: profErr } = await admin.from('profiles').upsert({ ...baseProfile, ...attrFields }, { onConflict: 'id' })
  if (profErr) {
    // Graceful fallback if phase-admin-fixes.sql has not been run in Supabase yet.
    if (/column|schema cache/i.test(profErr.message)) {
      const { error: retryErr } = await admin.from('profiles').upsert(baseProfile, { onConflict: 'id' })
      if (retryErr) console.error('[billing signup] profile fallback upsert error:', retryErr.message)
    } else {
      console.error('[billing signup] profile upsert error:', profErr.message)
    }
  }

  // Create referral row matching the existing app flow if a valid referral code was captured.
  if (refCode) {
    try {
      const { data: aff } = await admin
        .from('affiliates')
        .select('id, email')
        .ilike('referral_code', refCode)
        .maybeSingle()

      if (aff?.id && aff.id !== data.user.id && (aff.email ?? '').toLowerCase() !== email) {
        const { error: refErr } = await admin.from('referrals').insert({
          affiliate_id: aff.id,
          referred_user_id: data.user.id,
          status: 'trial',
        })
        if (refErr && refErr.code !== '23505') {
          console.error('[billing signup] referral insert error:', refErr.message)
        }
      }
    } catch (err) {
      console.error('[billing signup] referral lookup error:', err instanceof Error ? err.message : err)
    }
  }

  // Server-side Meta Conversions API event (deduped with browser Pixel via eventId).
  const ip = request.headers.get('x-forwarded-for')?.split(',')[0]?.trim() || request.headers.get('x-nf-client-connection-ip') || null
  const ua = request.headers.get('user-agent') || null
  const fbc = cookieAttr.fbc ?? (firstTouch?.fbclid ? `fb.1.${Date.now()}.${firstTouch.fbclid}` : null)
  void sendMetaCapiEvent({
    eventName: 'CompleteRegistration',
    eventId,
    eventSourceUrl: 'https://camrhia.com/try',
    email,
    firstName: first,
    lastName: last,
    fbc,
    fbp: cookieAttr.fbp,
    clientIp: ip,
    clientUserAgent: ua,
  })

  return Response.json({ ok: true, eventId })
}
