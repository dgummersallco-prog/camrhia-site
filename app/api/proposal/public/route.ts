import { adminDb } from '@/lib/stripeServer'

export const dynamic = 'force-dynamic'

export async function POST(req: Request) {
  try {
    const b: any = await req.json().catch(() => ({}))
    const token = typeof b.token === 'string' ? b.token : ''
    if (!/^[0-9a-f-]{36}$/i.test(token)) return Response.json({ error: 'Not found' }, { status: 404 })

    const db = adminDb()
    const { data: prop } = await db.from('proposals').select('*').eq('token', token).maybeSingle()
    const p: any = prop
    if (!p || p.status === 'draft') return Response.json({ error: 'Not found' }, { status: 404 })

    let status = p.status
    if ((status === 'sent' || status === 'viewed') && p.expires_at) {
      const exp = new Date(p.expires_at + 'T23:59:59Z')
      if (exp.getTime() < Date.now()) status = 'expired'
    }

    // Track proposal view (degrades gracefully before phase-workflows.sql is run)
    if (b.track !== false && status !== 'expired' && status !== 'void') {
      try {
        const nowIso = new Date().toISOString()
        const nextCount = (Number(p.view_count) || 0) + 1
        const patch: Record<string, any> = {
          view_count: nextCount,
          ...(p.viewed_at ? {} : { viewed_at: nowIso }),
          ...(p.status === 'sent' ? { status: 'viewed' } : {}),
        }
        const { error: upErr } = await db.from('proposals').update(patch).eq('id', p.id)
        if (!upErr && p.status === 'sent') status = 'viewed'
        if (!upErr && p.status === 'sent') {
          await db
            .from('weddings')
            .update({ pipeline_stage: 'viewed' })
            .eq('id', p.wedding_id)
            .or('pipeline_stage.is.null,pipeline_stage.eq.new,pipeline_stage.eq.proposal_sent')
        }
      } catch {
        // optional tracking columns not migrated yet
      }
    }

    const [wR, profR, invR] = await Promise.all([
      db.from('weddings').select('names, wedding_date, session_type').eq('id', p.wedding_id).maybeSingle(),
      db.from('profiles').select('studio_name, display_name').eq('id', p.owner_id).maybeSingle(),
      p.invoice_id
        ? db.from('invoices').select('token, status').eq('id', p.invoice_id).maybeSingle()
        : Promise.resolve({ data: null }),
    ])
    const w: any = wR.data
    const prof: any = profR.data
    const inv: any = invR.data

    return Response.json({
      proposal: {
        number: p.number,
        title: p.title,
        note: p.note,
        packages: Array.isArray(p.packages) ? p.packages : [],
        selected_package: p.selected_package ?? null,
        contract_body: p.contract_body ?? null,
        plan: p.plan || { type: 'full' },
        due_date: p.due_date,
        expires_at: p.expires_at,
        status,
        accepted_at: p.accepted_at,
        signer_name: p.signer_name,
      },
      client: w?.names ?? '',
      sessionDate: w?.wedding_date ?? null,
      studio: prof?.studio_name || prof?.display_name || 'Photography',
      invoiceToken: inv?.token ?? null,
      invoiceStatus: inv?.status ?? null,
    })
  } catch (err: unknown) {
    return Response.json({ error: err instanceof Error ? err.message : 'Error' }, { status: 500 })
  }
}
