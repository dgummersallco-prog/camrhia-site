import { adminDb, userFromRequest } from '@/lib/stripeServer'
import { sendClientEmail } from '@/lib/sendClientEmail'

export const dynamic = 'force-dynamic'

export async function POST(req: Request) {
  try {
    const auth: any = await userFromRequest(req)
    const uid = auth?.user?.id ?? auth?.id
    if (!uid) return Response.json({ error: 'Please sign in again.' }, { status: 401 })

    const b: any = await req.json().catch(() => ({}))
    const weddingId = typeof b.weddingId === 'string' ? b.weddingId.trim() : ''
    const date = typeof b.date === 'string' ? b.date.trim() : ''
    const time = typeof b.time === 'string' ? b.time.trim() : ''

    if (!weddingId || !/^\d{4}-\d{2}-\d{2}$/.test(date)) {
      return Response.json({ error: 'Pick a valid session and date.' }, { status: 400 })
    }

    const db = adminDb()
    const { data: w } = await db
      .from('weddings')
      .select('id, owner_id, names, client_email, canceled_at')
      .eq('id', weddingId)
      .maybeSingle()
    const sess: any = w
    if (!sess || sess.owner_id !== uid || sess.canceled_at) {
      return Response.json({ error: 'Session not found.' }, { status: 404 })
    }

    let formattedTime: string | null = null
    const m = /^(\d{1,2}):(\d{2})$/.exec(time)
    if (m) {
      const h = Number(m[1])
      if (h <= 23) formattedTime = ((h % 12) || 12) + ':' + m[2] + ' ' + (h >= 12 ? 'PM' : 'AM')
    } else if (time) {
      formattedTime = time.slice(0, 20)
    }

    const patch: Record<string, any> = { wedding_date: date }
    if (formattedTime) patch.session_start_time = formattedTime
    const { error } = await db.from('weddings').update(patch).eq('id', weddingId)
    if (error) return Response.json({ error: error.message }, { status: 500 })

    const { data: prof } = await db.from('profiles').select('studio_name, display_name').eq('id', uid).maybeSingle()
    const studio = (prof as any)?.studio_name || (prof as any)?.display_name || 'Your photographer'
    const first = String(sess.names || '').trim().split(' ')[0] || 'there'
    const prettyDate = new Date(date + 'T12:00:00').toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' })
    const body =
      'Hi ' + first + ',\n\nYour reschedule request is confirmed! Your session is now set for ' +
      prettyDate + (formattedTime ? ' at ' + formattedTime : '') +
      '.\n\nSee you then,\n' + studio

    const emailRes = await sendClientEmail({
      weddingId,
      key: 'message',
      subjectOverride: 'Session rescheduled — ' + prettyDate,
      bodyOverride: body,
    })

    return Response.json({ ok: true, emailed: emailRes.sent })
  } catch (err: unknown) {
    return Response.json({ error: err instanceof Error ? err.message : 'Could not reschedule.' }, { status: 500 })
  }
}
