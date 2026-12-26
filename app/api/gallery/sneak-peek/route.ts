import { adminDb, userFromRequest } from '@/lib/stripeServer'
import { sendClientEmail } from '@/lib/sendClientEmail'
import { isMissingSchemaError } from '@/lib/workflowEngine'

export const dynamic = 'force-dynamic'

export async function POST(req: Request) {
  const auth: any = await userFromRequest(req)
  const uid = auth?.user?.id ?? auth?.id
  if (!uid) return Response.json({ error: 'Please sign in again.' }, { status: 401 })

  const b: any = await req.json().catch(() => ({}))
  const galleryId = String(b.galleryId || '')
  const photoIds: string[] = Array.isArray(b.photoIds)
    ? b.photoIds.map((x: unknown) => String(x)).filter(Boolean).slice(0, 10)
    : []
  const sendNow = b.sendNow === true

  const db = adminDb()
  const { data: g } = await db
    .from('galleries')
    .select('id, owner_id, session_id, title, token')
    .eq('id', galleryId)
    .maybeSingle()
  if (!g || g.owner_id !== uid) return Response.json({ error: 'Gallery not found.' }, { status: 404 })

  if (sendNow && (photoIds.length < 5 || photoIds.length > 10)) {
    return Response.json({ error: 'Pick 5 to 10 photos for a sneak peek.' }, { status: 400 })
  }

  const { error: upErr } = await db
    .from('galleries')
    .update({
      sneak_peek_photo_ids: photoIds,
      ...(sendNow ? { sneak_peek_sent_at: new Date().toISOString() } : {}),
    })
    .eq('id', galleryId)

  if (upErr) {
    if (isMissingSchemaError(upErr)) {
      return Response.json({ error: 'Run phase-workflows.sql in the Supabase SQL Editor to enable sneak peeks.' }, { status: 400 })
    }
    return Response.json({ error: upErr.message }, { status: 500 })
  }

  if (!sendNow) return Response.json({ ok: true, count: photoIds.length })

  if (!g.session_id) {
    return Response.json({ ok: true, emailed: false, reason: 'No session attached to this gallery yet.' })
  }

  const [wR, profR] = await Promise.all([
    db.from('weddings').select('names, client_email, client_token, session_type').eq('id', g.session_id).maybeSingle(),
    db.from('profiles').select('studio_name, display_name').eq('id', uid).maybeSingle(),
  ])
  const w: any = wR.data
  const prof: any = profR.data
  if (!w?.client_email) {
    return Response.json({ ok: true, emailed: false, reason: 'No client email on this session.' })
  }

  const studio = prof?.studio_name || prof?.display_name || 'Your photographer'
  const first = String(w.names || '').trim().split(' ')[0] || 'there'
  const portalUrl = w.client_token ? 'https://camrhia.com/c/' + w.client_token : 'https://camrhia.com/g/' + g.token
  const customNote = String(b.message ?? '').trim()
  const body =
    customNote ||
    `Hi ${first},\n\nI could not wait to share a few favorites from your ${String(w.session_type || 'photo').replace(/_/g, ' ')} session! Here is a sneak peek of ${photoIds.length} photos while I finish editing the rest of your gallery.\n\nTap below to see your sneak peek inside your portal.\n\nWith gratitude,\n${prof?.display_name || studio}`

  const res = await sendClientEmail({
    weddingId: g.session_id,
    key: 'message',
    subjectOverride: `Your sneak peek is ready, ${first}!`,
    bodyOverride: body,
    linkOverride: portalUrl,
    buttonOverride: 'View my sneak peek',
    includePortalFooter: true,
  })
  return Response.json({ ok: true, emailed: res.sent, reason: res.reason ?? null })
}
