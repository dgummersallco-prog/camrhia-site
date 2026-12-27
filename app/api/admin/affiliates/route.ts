import { createClient } from '@supabase/supabase-js'
import { AFFILIATE_RATE, MASTER_OVERRIDE_RATE } from '@/lib/economics'

function adminClient() {
  return createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY!
  )
}

async function verifyAdmin(request: Request) {
  const token = request.headers.get('authorization')?.replace('Bearer ', '')
  if (!token) return null
  const { data: { user }, error } = await adminClient().auth.getUser(token)
  if (error || !user) return null
  const { data: adminRow } = await adminClient()
    .from('admins')
    .select('id')
    .eq('id', user.id)
    .maybeSingle()
  if (!adminRow) return null
  return user
}

async function findAuthUserIdByEmail(supabase: ReturnType<typeof adminClient>, email: string): Promise<string | null> {
  const rpcRes = await supabase.rpc('admin_lookup_user_by_email', { p_email: email })
  if (!rpcRes.error && Array.isArray(rpcRes.data) && rpcRes.data[0]?.id) {
    return rpcRes.data[0].id as string
  }
  const { data: prof } = await supabase.from('profiles').select('id').ilike('email', email.trim()).maybeSingle()
  if (prof?.id) return prof.id as string
  const lower = email.trim().toLowerCase()
  for (let page = 1; page <= 20; page++) {
    const { data, error } = await supabase.auth.admin.listUsers({ page, perPage: 200 })
    if (error || !data?.users?.length) break
    const hit = data.users.find((u) => (u.email ?? '').toLowerCase() === lower)
    if (hit) return hit.id
    if (data.users.length < 200) break
  }
  return null
}

type Aff = {
  id: string
  name: string | null
  email: string | null
  referral_code: string | null
  is_master: boolean | null
  commission_rate: number | null
  override_rate: number | null
  parent_affiliate_id: string | null
  approved: boolean | null
  created_at: string
}

type AffMeta = {
  id: string
  email: string | null
  phone: string | null
  social_handle: string | null
  followers: string | null
  best_reach: string | null
}

export async function POST(request: Request) {
  const caller = await verifyAdmin(request)
  if (!caller) {
    return Response.json({ error: 'Unauthorized' }, { status: 401 })
  }

  const { action, affiliateId, isMaster, approved, applicationId } = await request.json()
  const supabase = adminClient()

  if (action === 'list') {
    const { data, error } = await supabase
      .from('affiliates')
      .select('id, name, email, referral_code, is_master, commission_rate, override_rate, parent_affiliate_id, approved, created_at')
      .order('created_at', { ascending: false })
    if (error) return Response.json({ error: error.message }, { status: 500 })

    const affs = (data ?? []) as Aff[]
    const { data: refData } = await supabase.from('referrals').select('affiliate_id, status')
    const refs = (refData ?? []) as { affiliate_id: string; status: string }[]
    const nameById = new Map(affs.map((a) => [a.id, a.name ?? a.email ?? 'Unknown']))

    // Fetch auth metadata directly for these affiliate IDs (no 1,000-user cap)
    const metaMap = new Map<string, AffMeta>()
    if (affs.length > 0) {
      const rpcMeta = await supabase.rpc('admin_list_affiliates_meta', { p_ids: affs.map((a) => a.id) })
      if (!rpcMeta.error && Array.isArray(rpcMeta.data)) {
        for (const m of rpcMeta.data as AffMeta[]) metaMap.set(m.id, m)
      }
    }

    const rows = affs.map((a) => {
      const m = metaMap.get(a.id)
      return {
        id: a.id,
        name: a.name,
        email: a.email ?? m?.email ?? null,
        referral_code: a.referral_code,
        is_master: !!a.is_master,
        approved: !!a.approved,
        commission_rate: a.commission_rate,
        override_rate: a.override_rate,
        recruited_by: a.parent_affiliate_id ? nameById.get(a.parent_affiliate_id) ?? 'Unknown' : null,
        active_referrals: refs.filter((r) => r.affiliate_id === a.id && r.status === 'active').length,
        total_referrals: refs.filter((r) => r.affiliate_id === a.id).length,
        created_at: a.created_at,
        phone: m?.phone ?? null,
        handle: m?.social_handle ?? null,
        followers: m?.followers ?? null,
        best_reach: m?.best_reach ?? null,
      }
    })
    const { data: appData } = await supabase
      .from('affiliate_applications')
      .select('id, name, email, phone, handle, followers, best_reach, recruit_code, created_at')
      .eq('status', 'pending')
      .order('created_at', { ascending: false })
    const { data: mData } = await supabase.from('affiliates').select('name, team_code, referral_code').eq('is_master', true)
    const apps = (appData ?? []).map((x: { recruit_code?: string | null }) => {
      const c = String(x.recruit_code ?? '').toLowerCase()
      const m = c ? (mData ?? []).find((y: { team_code?: string | null; referral_code?: string | null; name?: string | null }) => String(y.team_code ?? '').toLowerCase() === c || String(y.referral_code ?? '').toLowerCase() === c) : null
      return { ...x, team_of: m ? m.name : null }
    })
    return Response.json({ rows, applications: apps })
  }

  if (action === 'masters') {
    const { data: affData, error: affErr } = await supabase
      .from('affiliates')
      .select('id, name, email, referral_code, is_master, commission_rate, override_rate, parent_affiliate_id, approved, created_at')
    if (affErr) return Response.json({ error: affErr.message }, { status: 500 })
    const affs = (affData ?? []) as Aff[]

    const { data: refData } = await supabase.from('referrals').select('affiliate_id, status')
    const refs = (refData ?? []) as { affiliate_id: string; status: string }[]

    const { data: ledData } = await supabase
      .from('commission_ledger')
      .select('affiliate_id, amount, kind, paid_out, source_affiliate_id')
    const led = (ledData ?? []) as {
      affiliate_id: string
      amount: number | string
      kind: string | null
      paid_out: boolean | null
      source_affiliate_id: string | null
    }[]

    const active = (id: string) => refs.filter((r) => r.affiliate_id === id && r.status === 'active').length
    const sum = (rows: typeof led) => rows.reduce((s, l) => s + Number(l.amount ?? 0), 0)

    const masters = affs
      .filter((a) => a.is_master)
      .map((m) => {
        const mine = led.filter((l) => l.affiliate_id === m.id)
        const recruits = affs
          .filter((a) => a.parent_affiliate_id === m.id)
          .map((r) => ({
            id: r.id,
            name: r.name,
            email: r.email,
            active_referrals: active(r.id),
            override_earned: sum(mine.filter((l) => l.kind === 'override' && l.source_affiliate_id === r.id)),
          }))
        return {
          id: m.id,
          name: m.name,
          email: m.email,
          referral_code: m.referral_code,
          own_active: active(m.id),
          recruits,
          direct_earned: sum(mine.filter((l) => l.kind !== 'override')),
          override_earned: sum(mine.filter((l) => l.kind === 'override')),
          unpaid: sum(mine.filter((l) => !l.paid_out)),
        }
      })
    return Response.json({ masters })
  }

  if (action === 'set_master') {
    if (typeof affiliateId !== 'string' || typeof isMaster !== 'boolean') {
      return Response.json({ error: 'affiliateId and isMaster are required' }, { status: 400 })
    }
    const patch = isMaster
      ? { is_master: true, commission_rate: AFFILIATE_RATE, override_rate: MASTER_OVERRIDE_RATE }
      : { is_master: false, commission_rate: AFFILIATE_RATE, override_rate: 0 }
    const { error } = await supabase.from('affiliates').update(patch).eq('id', affiliateId)
    if (error) return Response.json({ error: error.message }, { status: 500 })
    return Response.json({ ok: true })
  }

  if (action === 'approve_application') {
    if (typeof applicationId !== 'string') return Response.json({ error: 'applicationId is required' }, { status: 400 })
    const { data: appRow } = await supabase.from('affiliate_applications').select('*').eq('id', applicationId).maybeSingle()
    if (!appRow) return Response.json({ error: 'Application not found' }, { status: 404 })
    const a = appRow as { name: string; email: string; phone: string | null; handle: string | null; followers: string | null; best_reach: string | null; recruit_code: string | null; referral_code: string | null }
    const { data: inv, error: invErr } = await supabase.auth.admin.inviteUserByEmail(a.email, {
      redirectTo: 'https://camrhia.com/affiliate/set-password',
      data: {
        account_kind: 'affiliate',
        name: a.name,
        referral_code: a.referral_code,
        phone: a.phone ?? '',
        social_handle: a.handle ?? '',
        followers: a.followers ?? '',
        best_reach: a.best_reach ?? '',
        ...(a.recruit_code ? { recruit_code: a.recruit_code } : {}),
      },
    })
    let uid = inv?.user?.id
    if (invErr) {
      if (!/already|registered|exists/i.test(invErr.message)) return Response.json({ error: invErr.message }, { status: 400 })
      const foundId = await findAuthUserIdByEmail(supabase, a.email)
      if (!foundId) return Response.json({ error: 'That email already has a Camrhia account, but it could not be found.' }, { status: 400 })
      const { error: cErr } = await supabase.rpc('create_affiliate_for', { p_uid: foundId, p_name: a.name })
      if (cErr) return Response.json({ error: cErr.message }, { status: 500 })
      uid = foundId
    }
    if (uid) await supabase.from('affiliates').update({ approved: true, commission_rate: AFFILIATE_RATE }).eq('id', uid)
    await supabase.from('affiliate_applications').update({ status: 'approved' }).eq('id', applicationId)
    return Response.json({ ok: true })
  }

  if (action === 'decline_application') {
    if (typeof applicationId !== 'string') return Response.json({ error: 'applicationId is required' }, { status: 400 })
    const { error } = await supabase.from('affiliate_applications').delete().eq('id', applicationId)
    if (error) return Response.json({ error: error.message }, { status: 500 })
    return Response.json({ ok: true })
  }

  if (action === 'remove_affiliate') {
    if (typeof affiliateId !== 'string') return Response.json({ error: 'affiliateId is required' }, { status: 400 })
    const { error } = await supabase.from('affiliates').delete().eq('id', affiliateId)
    if (error) return Response.json({ error: error.code === '23503' ? 'This affiliate has referrals or commission records, so they cannot be deleted outright.' : error.message }, { status: 500 })
    return Response.json({ ok: true })
  }

  if (action === 'set_approved') {
    if (typeof affiliateId !== 'string' || typeof approved !== 'boolean') {
      return Response.json({ error: 'affiliateId and approved are required' }, { status: 400 })
    }
    const { error } = await supabase.from('affiliates').update({ approved }).eq('id', affiliateId)
    if (error) return Response.json({ error: error.message }, { status: 500 })
    let emailed = false
    if (approved) {
      const { data: row } = await supabase.from('affiliates').select('email').eq('id', affiliateId).maybeSingle()
      const to = (row as { email: string | null } | null)?.email
      if (to) {
        const { error: mailErr } = await supabase.auth.resetPasswordForEmail(to, { redirectTo: 'https://camrhia.com/affiliate/set-password' })
        emailed = !mailErr
      }
    }
    return Response.json({ ok: true, emailed })
  }

  return Response.json({ error: 'Unknown action' }, { status: 400 })
}
