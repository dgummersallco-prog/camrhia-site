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
  const db = adminDb()
  const { data: g } = await db
    .from('galleries')
    .select('id, owner_id, session_id, title, token, expires_at')
    .eq('id', galleryId)
    .maybeSingle()
  if (!g || g.owner_id !== uid) return Response.json({ error: 'Gallery not found.' }, { status: 404 })
  if (!g.expires_at) return Response.json({ error: 'Set an expiration date first.' }, { status: 400 })
  if (!g.session_id) return Response.json({ error: 'Attach a session so we know who to email.' }, { status: 400 })

  const [wR, profR] = await Promise.all([
    db.from('weddings').select('names, client_email').eq('id', g.session_id).maybeSingle(),
    db.from('profiles').select('studio_name, display_name').eq('id', uid).maybeSingle(),
  ])
  const w: any = wR.data
  const prof: any = profR.data
  if (!w?.client_email) return Response.json({ error: 'No client email on the linked session.' }, { status: 400 })

  const daysLeft = Math.max(1, Math.ceil((Date.parse(g.expires_at) - Date.now()) / 86400000))
  const dayPhrase = daysLeft === 1 ? 'tomorrow' : 'in ' + daysLeft + ' days'
  const expDate = new Date(g.expires_at).toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' })
  const studio = prof?.studio_name || prof?.display_name || 'Your photographer'
  const first = String(w.names || '').trim().split(' ')[0] || 'there'

  const res = await sendClientEmail({
    weddingId: g.session_id,
    key: 'message',
    subjectOverride: `Final reminder: your gallery closes ${dayPhrase}`,
    bodyOverride: `Hi ${first},\n\nYour photo gallery "${g.title}" from ${studio} closes ${dayPhrase} (${expDate}). Once it closes, you will not be able to download your photos directly from the link.\n\nTake two minutes today to save your favorites and download your full gallery.\n\nWarmly,\n${prof?.display_name || studio}`,
    linkOverride: 'https://camrhia.com/g/' + g.token,
    buttonOverride: 'Download my gallery now',
    includePortalFooter: true,
  })
  if (!res.sent) return Response.json({ error: 'Could not send: ' + (res.reason || 'unknown') }, { status: 500 })

  const { error } = await db
    .from('galleries')
    .update({ expiry_reminder_sent_at: new Date().toISOString() })
    .eq('id', galleryId)
  if (error && !isMissingSchemaError(error)) console.error('expiry reminder stamp failed', error)

  return Response.json({ ok: true })
}
