import { adminDb } from '@/lib/stripeServer'

export const dynamic = 'force-dynamic'

const clean = (v: unknown, n: number) => String(v ?? '').trim().slice(0, n)

export async function POST(request: Request) {
  try {
    const b = await request.json()
    const token = clean(b.token, 80)
    const date = clean(b.date, 10)
    const time = clean(b.time, 8)
    const note = clean(b.note, 500)
    if (!token || !/^\d{4}-\d{2}-\d{2}$/.test(date)) return Response.json({ error: 'Pick a day.' }, { status: 400 })
    const db = adminDb()
    const { data: w } = await db.from('weddings').select('id, owner_id, names, wedding_date, session_start_time, canceled_at').eq('client_token', token).maybeSingle()
    const s: any = w
    if (!s || s.canceled_at) return Response.json({ error: 'Not found.' }, { status: 404 })
    const title = 'Reschedule request from ' + (s.names ?? 'a client')
    const since = new Date(Date.now() - 3600 * 1000).toISOString()
    const { data: dup } = await db.from('notifications').select('id').eq('wedding_id', s.id).eq('title', title).gte('created_at', since).limit(1)
    if ((dup ?? []).length) return Response.json({ ok: true })
    const pretty = (d: string) => new Date(d + 'T12:00:00').toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' })
    let t = ''
    if (/^\d{2}:\d{2}/.test(time)) { const h = parseInt(time.slice(0, 2), 10); t = ' at ' + (h % 12 || 12) + ':' + time.slice(3, 5) + (h >= 12 ? ' PM' : ' AM') }
    const now = s.wedding_date ? 'Now ' + pretty(s.wedding_date) + (s.session_start_time ? ' at ' + s.session_start_time : '') + '. ' : ''
    await db.from('notifications').insert({
      user_id: s.owner_id,
      type: 'booking',
      title,
      body: 'Wants ' + pretty(date) + t + '. ' + now + (note ? note : ''),
      wedding_id: s.id,
    })
    return Response.json({ ok: true })
  } catch (e) {
    console.error('reschedule failed', e)
    return Response.json({ error: 'Something went wrong.' }, { status: 500 })
  }
}
