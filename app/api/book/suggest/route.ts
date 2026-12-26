import { adminDb, userFromRequest } from '@/lib/stripeServer'
import { sendClientEmail } from '@/lib/sendClientEmail'

export async function POST(req: Request) {
  const auth: any = await (userFromRequest as any)(req)
  const user = auth?.user ?? auth
  if (!user?.id) return Response.json({ error: 'Not signed in' }, { status: 401 })
  const b: any = await req.json().catch(() => ({}))
  const weddingId = typeof b.weddingId === 'string' ? b.weddingId : ''
  const date = typeof b.date === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(b.date) ? b.date : ''
  const tm = /^(\d{1,2}):(\d{2})$/.exec(String(b.time ?? '').trim())
  if (!weddingId || !date) return Response.json({ error: 'Pick a date to suggest' }, { status: 400 })
  const db = adminDb()
  const { data: w } = await db.from('weddings').select('id, owner_id, client_email').eq('id', weddingId).maybeSingle()
  if (!w || w.owner_id !== user.id) return Response.json({ error: 'Not found' }, { status: 404 })
  if (!w.client_email) return Response.json({ error: 'No client email on this request' }, { status: 400 })
  let timeText: string | null = null
  if (tm) {
    const h = Number(tm[1])
    if (h <= 23) timeText = ((h % 12) || 12) + ':' + tm[2] + ' ' + (h >= 12 ? 'PM' : 'AM')
  }
  const dayText = new Date(date + 'T12:00:00').toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' })
  const suggestion = dayText + (timeText ? ' at ' + timeText : '')
  const { error } = await db.from('weddings').update({ wedding_date: date, session_start_time: timeText }).eq('id', weddingId)
  if (error) return Response.json({ error: 'Could not save the new time.' }, { status: 500 })
  const r = await sendClientEmail({ weddingId, key: 'suggest_time', suggestion })
  if (!r.sent) return Response.json({ error: 'Saved, but the email could not be sent: ' + (r.reason || 'unknown') }, { status: 500 })
  try {
    await db.from('weddings').update({ first_response_at: new Date().toISOString() }).eq('id', weddingId).is('first_response_at', null)
  } catch { /* optional column */ }
  return Response.json({ ok: true })
}
