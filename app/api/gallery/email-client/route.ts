import { adminDb, userFromRequest } from '@/lib/stripeServer'
import { sendClientEmail } from '@/lib/sendClientEmail'
import { loadWorkflowStepsByWedding, scheduleSessionWorkflow } from '@/lib/workflowEngine'

export async function POST(req: Request) {
  const auth: any = await (userFromRequest as any)(req)
  const user = auth?.user ?? auth
  if (!user?.id) return Response.json({ error: 'Not signed in' }, { status: 401 })
  const b: any = await req.json().catch(() => ({}))
  const weddingId = typeof b.weddingId === 'string' ? b.weddingId : ''
  if (!weddingId) return Response.json({ error: 'Missing session' }, { status: 400 })
  const db = adminDb()
  const { data: w } = await db.from('weddings').select('id, owner_id, client_email, gallery_url').eq('id', weddingId).maybeSingle()
  if (!w || w.owner_id !== user.id) return Response.json({ error: 'Not found' }, { status: 404 })
  if (!w.client_email || !w.gallery_url) return Response.json({ ok: true, emailed: false })

  // If the workflow already sent gallery_ready, do not send a duplicate email.
  const wf = await loadWorkflowStepsByWedding(db, [weddingId], ['gallery_ready'])
  if (wf.get(weddingId)?.get('gallery_ready')?.status === 'sent') {
    return Response.json({ ok: true, emailed: false, reason: 'already sent by workflow' })
  }

  const r = await sendClientEmail({ weddingId, key: 'gallery', includePortalFooter: true })
  if (r.sent) {
    const nowIso = new Date().toISOString()
    try {
      await db.from('weddings').update({ gallery_sent_at: nowIso, delivered: true }).eq('id', weddingId).is('gallery_sent_at', null)
      await db.from('weddings').update({ gallery_delivered_at: nowIso }).eq('id', weddingId).is('gallery_delivered_at', null)
    } catch { /* ignore */ }
  }
  try {
    await scheduleSessionWorkflow(db, {
      weddingId,
      trigger: 'delivered',
      skipImmediateGallerySend: r.sent,
    })
  } catch { /* graceful before SQL migration */ }
  return Response.json({ ok: true, emailed: r.sent, reason: r.reason ?? null })
}
