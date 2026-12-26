import { adminDb, userFromRequest } from '@/lib/stripeServer'
import { sendClientEmail } from '@/lib/sendClientEmail'

export const dynamic = 'force-dynamic'

export async function POST(req: Request) {
  try {
    const auth: any = await userFromRequest(req)
    const uid = auth?.user?.id ?? auth?.id
    if (!uid) return Response.json({ error: 'Please sign in again.' }, { status: 401 })
    const b: any = await req.json().catch(() => ({}))
    const id = typeof b.proposalId === 'string' ? b.proposalId : ''
    if (!id) return Response.json({ error: 'Missing proposal.' }, { status: 400 })

    const db = adminDb()
    const { data: prop } = await db.from('proposals').select('*').eq('id', id).maybeSingle()
    const p: any = prop
    if (!p || p.owner_id !== uid) return Response.json({ error: 'Not found.' }, { status: 404 })
    if (p.status === 'void') return Response.json({ error: 'This proposal is void.' }, { status: 400 })

    const nowIso = new Date().toISOString()
    await db
      .from('proposals')
      .update({ status: p.status === 'draft' ? 'sent' : p.status, sent_at: nowIso })
      .eq('id', id)

    // Move session pipeline stage safely
    try {
      await db
        .from('weddings')
        .update({ pipeline_stage: 'proposal_sent' })
        .eq('id', p.wedding_id)
        .or('pipeline_stage.is.null,pipeline_stage.eq.new')
      await db.from('weddings').update({ first_response_at: nowIso }).eq('id', p.wedding_id).is('first_response_at', null)
    } catch { /* optional columns */ }

    const [wR, profR] = await Promise.all([
      db.from('weddings').select('names, client_email').eq('id', p.wedding_id).maybeSingle(),
      db.from('profiles').select('studio_name, display_name').eq('id', uid).maybeSingle(),
    ])
    const w: any = wR.data
    const prof: any = profR.data
    const studio = prof?.studio_name || prof?.display_name || 'Your photographer'
    const first = String(w?.names || '').trim().split(' ')[0] || 'there'
    const expTxt = p.expires_at
      ? new Date(p.expires_at + 'T00:00:00').toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' })
      : ''
    const body =
      'Hi ' + first + ',\n\nYour proposal #' + p.number +
      (p.title ? ' for ' + p.title : '') +
      ' is ready. You can choose your package, sign your contract, and lock in your date online using the button below.' +
      (expTxt ? ' This proposal is open through ' + expTxt + '.' : '') +
      '\n\nThank you,\n' + studio

    const res = await sendClientEmail({
      weddingId: p.wedding_id,
      key: 'message',
      bodyOverride: body,
      subjectOverride: 'Proposal #' + p.number + ' from ' + studio,
      linkOverride: 'https://camrhia.com/proposal/' + p.token,
      buttonOverride: 'View proposal',
      includePortalFooter: true,
    })
    return Response.json({ ok: true, emailed: res.sent, reason: res.reason ?? null })
  } catch (err: unknown) {
    return Response.json({ error: err instanceof Error ? err.message : 'Could not send' }, { status: 500 })
  }
}
