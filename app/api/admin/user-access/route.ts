import { createClient } from '@supabase/supabase-js'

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

async function findAuthUserByEmailFallback(supabase: ReturnType<typeof adminClient>, targetEmail: string) {
  const lower = targetEmail.trim().toLowerCase()
  for (let page = 1; page <= 20; page++) {
    const { data, error } = await supabase.auth.admin.listUsers({ page, perPage: 200 })
    if (error || !data?.users?.length) break
    const hit = data.users.find((u) => u.email?.toLowerCase() === lower)
    if (hit) return hit
    if (data.users.length < 200) break
  }
  return null
}

type PhotographerRow = {
  id: string
  email: string | null
  created_at: string | null
  last_sign_in_at: string | null
  display_name: string | null
  subscription_status: string | null
  trial_ends_at: string | null
  stripe_subscription_id: string | null
  billing_interval: string | null
  utm_source: string | null
  referred_by_code: string | null
}

export async function POST(request: Request) {
  const caller = await verifyAdmin(request)
  if (!caller) {
    return Response.json({ error: 'Unauthorized' }, { status: 401 })
  }

  const body = await request.json().catch(() => ({}))
  const { action, email, userId, search, limit, offset } = body as {
    action?: string
    email?: string
    userId?: string
    search?: string
    limit?: number
    offset?: number
  }
  const supabase = adminClient()

  // ── Lookup user by email (no 1,000-user cap) ──────────────────────────────
  if (action === 'lookup') {
    if (!email) {
      return Response.json({ error: 'email is required' }, { status: 400 })
    }

    const rpcRes = await supabase.rpc('admin_lookup_user_by_email', { p_email: email })
    if (!rpcRes.error && Array.isArray(rpcRes.data)) {
      const hit = rpcRes.data[0] as { id: string; email: string; subscription_status: string | null } | undefined
      if (!hit) return Response.json({ error: 'No account found with that email.' }, { status: 404 })
      return Response.json({
        userId: hit.id,
        email: hit.email,
        subscriptionStatus: hit.subscription_status ?? null,
      })
    }

    // Graceful fallback before phase-admin-fixes.sql is run
    const { data: prof } = await supabase
      .from('profiles')
      .select('id, email, subscription_status')
      .ilike('email', email.trim())
      .maybeSingle()

    if (prof) {
      return Response.json({
        userId: prof.id,
        email: prof.email ?? email.trim(),
        subscriptionStatus: prof.subscription_status ?? null,
      })
    }

    const target = await findAuthUserByEmailFallback(supabase, email)
    if (!target) {
      return Response.json({ error: 'No account found with that email.' }, { status: 404 })
    }

    const { data: profile } = await supabase
      .from('profiles')
      .select('subscription_status')
      .eq('id', target.id)
      .maybeSingle()

    return Response.json({
      userId: target.id,
      email: target.email,
      subscriptionStatus: profile?.subscription_status ?? null,
    })
  }

  // ── Paginated photographer list (server-side, no 1,000-user cap) ──────────
  if (action === 'recent') {
    const pageLimit = Math.max(1, Math.min(500, Number(limit) || 100))
    const pageOffset = Math.max(0, Number(offset) || 0)
    const searchStr = typeof search === 'string' && search.trim() ? search.trim() : null

    let rows: PhotographerRow[] = []
    let total = 0
    let usedFallback = false

    const rpcRes = await supabase.rpc('admin_list_photographers', {
      p_search: searchStr,
      p_limit: pageLimit,
      p_offset: pageOffset,
    })

    if (!rpcRes.error && Array.isArray(rpcRes.data)) {
      const data = rpcRes.data as (PhotographerRow & { total_count?: number | string })[]
      rows = data
      total = data.length > 0 ? Number(data[0].total_count ?? data.length) : 0
    } else {
      // Graceful fallback against profiles directly (still avoids auth.admin.listUsers 1,000 cap)
      usedFallback = true
      let q = supabase
        .from('profiles')
        .select('id, email, created_at, display_name, subscription_status, trial_ends_at, stripe_subscription_id, billing_interval', { count: 'exact' })
        .eq('account_type', 'photographer')
        .order('created_at', { ascending: false })
        .range(pageOffset, pageOffset + pageLimit - 1)
      if (searchStr) {
        q = q.or(`email.ilike.%${searchStr}%,display_name.ilike.%${searchStr}%`)
      }
      const fb = await q
      if (fb.error) return Response.json({ error: fb.error.message }, { status: 500 })
      total = fb.count ?? 0
      rows = ((fb.data ?? []) as {
        id: string
        email: string | null
        created_at: string | null
        display_name: string | null
        subscription_status: string | null
        trial_ends_at: string | null
        stripe_subscription_id: string | null
        billing_interval: string | null
      }[]).map((p) => ({
        ...p,
        last_sign_in_at: null,
        utm_source: null,
        referred_by_code: null,
      }))
    }

    const ids = rows.map((r) => r.id)
    const churnMap = new Map<string, { reason: string | null; canceled_at: string }>()
    if (ids.length > 0) {
      const { data: churns } = await supabase
        .from('churn_log')
        .select('user_id, reason, canceled_at')
        .in('user_id', ids)
      for (const c of (churns ?? []) as { user_id: string | null; reason: string | null; canceled_at: string }[]) {
        if (c.user_id && !churnMap.has(c.user_id)) churnMap.set(c.user_id, c)
      }
    }

    const nowMs = Date.now()
    const dayAgo = new Date(nowMs - 86400000).toISOString()
    const weekAgo = new Date(nowMs - 7 * 86400000).toISOString()
    const [todayRes, last7Res] = await Promise.all([
      supabase.from('profiles').select('*', { count: 'exact', head: true }).eq('account_type', 'photographer').gte('created_at', dayAgo),
      supabase.from('profiles').select('*', { count: 'exact', head: true }).eq('account_type', 'photographer').gte('created_at', weekAgo),
    ])

    const fmt = (iso: string) => new Date(iso).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })

    const list = rows.map((p) => {
      const st = p.subscription_status ?? null
      const trialEnd = p.trial_ends_at ? new Date(p.trial_ends_at) : null
      const daysLeft = trialEnd ? Math.ceil((trialEnd.getTime() - nowMs) / 86400000) : null
      const churn = churnMap.get(p.id)

      let state = 'trial_ended'
      let detail = ''
      let endingSoon = false

      if (st === 'active') {
        state = 'paying'
        detail = p.billing_interval === 'annual' ? 'Annual plan' : 'Monthly plan'
      } else if (st === 'comped') {
        state = 'comped'
        detail = 'Free access granted'
      } else if (st === 'past_due') {
        state = 'past_due'
        detail = 'Payment past due'
      } else if (trialEnd && trialEnd.getTime() > nowMs) {
        state = 'trial'
        endingSoon = (daysLeft ?? 99) <= 3
        detail = `Free trial, ${Math.max(1, daysLeft ?? 1)} day(s) left, ends ${fmt(trialEnd.toISOString())}`
      } else if (churn) {
        state = 'canceled'
        detail = 'Canceled ' + fmt(churn.canceled_at) + (churn.reason ? ': ' + churn.reason : '')
      } else if (p.stripe_subscription_id) {
        state = 'past_due'
        detail = 'Had a subscription, now past due or ended'
      } else {
        state = 'trial_ended'
        detail = trialEnd ? 'Trial ended ' + fmt(trialEnd.toISOString()) + ', never subscribed' : 'No trial or plan on file'
      }

      const seen = p.last_sign_in_at ? 'last seen ' + fmt(p.last_sign_in_at) : null
      const source = p.referred_by_code ? `ref:${p.referred_by_code}` : (p.utm_source || null)

      return {
        id: p.id,
        email: p.email ?? '',
        name: p.display_name ?? '',
        createdAt: p.created_at ?? '',
        status: st,
        trialEndsAt: p.trial_ends_at ?? null,
        endingSoon,
        source,
        state,
        detail: seen ? `${detail} · ${seen}` : detail,
      }
    })

    return Response.json({
      today: todayRes.count ?? 0,
      last7: last7Res.count ?? 0,
      total,
      hasMore: pageOffset + rows.length < total,
      usedFallback,
      list,
    })
  }

  // ── Grant or revoke comped access ─────────────────────────────────────────
  if (action === 'grant' || action === 'revoke') {
    if (!userId) {
      return Response.json({ error: 'userId is required' }, { status: 400 })
    }

    const newStatus = action === 'grant' ? 'comped' : 'inactive'
    const { error: updateError } = await supabase
      .from('profiles')
      .update({ subscription_status: newStatus })
      .eq('id', userId)

    if (updateError) {
      return Response.json({ error: updateError.message }, { status: 500 })
    }

    return Response.json({ success: true, newStatus })
  }

  return Response.json({ error: 'Invalid action' }, { status: 400 })
}
