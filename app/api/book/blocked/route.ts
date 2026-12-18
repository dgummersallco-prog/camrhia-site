import { adminDb } from '@/lib/stripeServer'

export const dynamic = 'force-dynamic'

export async function GET(request: Request) {
  const pid = (new URL(request.url).searchParams.get('pid') ?? '').trim().slice(0, 60)
  if (!pid) return Response.json({ dates: [] })
  const db = adminDb()
  const today = new Date().toISOString().slice(0, 10)
  const { data } = await db
    .from('availability_blocks')
    .select('block_date')
    .eq('owner_id', pid)
    .gte('block_date', today)
    .limit(2000)
  const dates = Array.from(new Set((data ?? []).map((b: { block_date: string }) => b.block_date)))
  const { data: prof } = await db.from('profiles').select('avail_hours, avail_notice_days, avail_max_per_day').eq('id', pid).maybeSingle()
  const p: any = prof
  if (p?.avail_max_per_day) {
    const { data: ws } = await db.from('weddings').select('wedding_date').eq('owner_id', pid).gte('wedding_date', today).is('canceled_at', null).limit(5000)
    const counts: Record<string, number> = {}
    for (const w of (ws ?? []) as { wedding_date: string }[]) counts[w.wedding_date] = (counts[w.wedding_date] ?? 0) + 1
    for (const [d, n] of Object.entries(counts)) if (n >= p.avail_max_per_day && !dates.includes(d)) dates.push(d)
  }
  return Response.json({ dates, hours: p?.avail_hours ?? null, notice: p?.avail_notice_days ?? null })
}
