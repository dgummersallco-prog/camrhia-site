import { adminDb } from '@/lib/stripeServer'

export const dynamic = 'force-dynamic'

export async function GET(request: Request) {
  const pid = (new URL(request.url).searchParams.get('pid') ?? '').trim().slice(0, 60)
  if (!pid) return Response.json({ dates: [] })
  const today = new Date().toISOString().slice(0, 10)
  const { data } = await adminDb()
    .from('availability_blocks')
    .select('block_date')
    .eq('owner_id', pid)
    .gte('block_date', today)
    .limit(2000)
  const dates = Array.from(new Set((data ?? []).map((b: { block_date: string }) => b.block_date)))
  return Response.json({ dates })
}
