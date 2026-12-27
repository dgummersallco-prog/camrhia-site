'use client'

import { useCallback, useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'
import { supabaseAdmin as supabase } from '@/lib/supabaseAdmin'

type Recent = {
  id: string
  email: string
  name: string
  createdAt: string
  status: string | null
  trialEndsAt: string | null
  endingSoon?: boolean
  source?: string | null
  state: string
  detail: string
}

type FilterTab = 'all' | 'trial' | 'ending' | 'paying' | 'past_due' | 'comped' | 'canceled'

const FILTER_TABS: { value: FilterTab; label: string }[] = [
  { value: 'all', label: 'All' },
  { value: 'trial', label: 'In trial' },
  { value: 'ending', label: 'Trial ending ≤3 days' },
  { value: 'paying', label: 'Paying' },
  { value: 'past_due', label: 'Past due' },
  { value: 'comped', label: 'Comped' },
  { value: 'canceled', label: 'Canceled' },
]

const STATE_LABEL: Record<string, string> = {
  paying: 'Paying',
  comped: 'Comped',
  trial: 'In trial',
  trial_ended: 'Trial ended',
  canceled: 'Canceled',
  past_due: 'Past due',
}

const STATE_STYLE: Record<string, string> = {
  paying: 'bg-sage/15 text-sage',
  comped: 'bg-twilight/10 text-twilight',
  trial: 'bg-brass/15 text-brass',
  trial_ended: 'bg-ink-soft/10 text-ink-soft',
  canceled: 'bg-red-100 text-red-700',
  past_due: 'bg-amber-100 text-amber-800',
}

type UserResult = {
  userId: string
  email: string
  subscriptionStatus: string | null
}

const STATUS_STYLES: Record<string, string> = {
  active: 'bg-sage/15 text-sage',
  comped: 'bg-twilight/10 text-twilight',
  inactive: 'bg-ink-soft/10 text-ink-soft',
  trial: 'bg-brass/15 text-brass',
}

export default function AdminUsersPage() {
  const router = useRouter()
  const [token, setToken] = useState<string | null>(null)
  const [email, setEmail] = useState('')
  const [searching, setSearching] = useState(false)
  const [result, setResult] = useState<UserResult | null>(null)
  const [searchError, setSearchError] = useState<string | null>(null)
  const [actionLoading, setActionLoading] = useState(false)
  const [actionMsg, setActionMsg] = useState<string | null>(null)

  const [tab, setTab] = useState<FilterTab>('all')
  const [listQuery, setListQuery] = useState('')
  const [loadingList, setLoadingList] = useState(false)
  const [recent, setRecent] = useState<{ today: number; last7: number; total: number; hasMore: boolean; list: Recent[] } | null>(null)

  useEffect(() => {
    async function init() {
      if (!supabase) { router.replace('/admin/login'); return }
      const { data: { session } } = await supabase.auth.getSession()
      if (!session) { router.replace('/admin/login'); return }
      setToken(session.access_token)
    }
    init()
  }, [router])

  useEffect(() => {
    if (!supabase) return
    const { data: { subscription } } = supabase.auth.onAuthStateChange((event) => {
      if (event === 'SIGNED_OUT') router.replace('/admin/login')
    })
    return () => subscription.unsubscribe()
  }, [router])

  const loadList = useCallback(async (offset = 0, append = false, searchText = '') => {
    if (!token) return
    setLoadingList(true)
    try {
      const r = await fetch('/api/admin/user-access', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({ action: 'recent', limit: 100, offset, search: searchText }),
      })
      const j = await r.json()
      if (j && Array.isArray(j.list)) {
        setRecent((prev) => ({
          today: j.today ?? 0,
          last7: j.last7 ?? 0,
          total: j.total ?? j.list.length,
          hasMore: !!j.hasMore,
          list: append && prev ? [...prev.list, ...j.list] : j.list,
        }))
      }
    } catch {}
    setLoadingList(false)
  }, [token])

  useEffect(() => {
    if (token) void loadList(0, false, '')
  }, [token, loadList])

  async function callApi(body: object) {
    return fetch('/api/admin/user-access', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify(body),
    })
  }

  async function handleSearch(e: React.FormEvent) {
    e.preventDefault()
    setSearching(true)
    setResult(null)
    setSearchError(null)
    setActionMsg(null)
    try {
      const res = await callApi({ action: 'lookup', email })
      const data = await res.json()
      if (!res.ok) throw new Error(data.error ?? 'Search failed')
      setResult(data)
    } catch (err: unknown) {
      setSearchError(err instanceof Error ? err.message : 'Something went wrong.')
    } finally {
      setSearching(false)
    }
  }

  async function handleAccess(action: 'grant' | 'revoke') {
    if (!result) return
    setActionLoading(true)
    setActionMsg(null)
    try {
      const res = await callApi({ action, userId: result.userId })
      const data = await res.json()
      if (!res.ok) throw new Error(data.error ?? 'Action failed')
      setResult({ ...result, subscriptionStatus: data.newStatus })
      setActionMsg(action === 'grant' ? 'Free access granted.' : 'Access revoked — status set to inactive.')
      void loadList(0, false, listQuery)
    } catch (err: unknown) {
      setActionMsg(err instanceof Error ? err.message : 'Something went wrong.')
    } finally {
      setActionLoading(false)
    }
  }

  const visibleList = (recent?.list ?? []).filter((r) => {
    if (tab === 'all') return true
    if (tab === 'trial') return r.state === 'trial'
    if (tab === 'ending') return r.state === 'trial' && !!r.endingSoon
    if (tab === 'paying') return r.state === 'paying'
    if (tab === 'past_due') return r.state === 'past_due'
    if (tab === 'comped') return r.state === 'comped'
    if (tab === 'canceled') return r.state === 'canceled'
    return true
  })

  return (
    <div className="min-h-[100svh] bg-paper flex flex-col">
      <main className="flex-1 mx-auto w-full max-w-5xl px-6 py-8">
        <div className="mb-8">
          <h1 className="font-fraunces text-2xl font-semibold text-ink">Users</h1>
          <p className="text-sm text-ink-soft mt-0.5">
            Search photographers, track trials and sources, or grant comped access.
          </p>
        </div>

        {/* Exact lookup & comp access */}
        <section className="mb-8 rounded-2xl border border-line bg-card p-6">
          <p className="font-fraunces text-lg font-semibold text-ink mb-3">Grant free access</p>
          <form onSubmit={handleSearch} className="flex flex-wrap items-stretch gap-2">
            <input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
              placeholder="user@example.com"
              className="flex-1 min-w-[220px] rounded-xl border border-line bg-paper px-4 py-2.5 text-sm text-ink placeholder:text-ink-soft/50 focus:outline-none focus:ring-2 focus:ring-twilight/25 focus:border-twilight transition"
            />
            <button
              type="submit"
              disabled={searching || !token}
              className="whitespace-nowrap rounded-xl bg-twilight px-5 py-2.5 text-sm font-semibold text-white hover:opacity-90 disabled:opacity-50 transition"
            >
              {searching ? 'Searching…' : 'Search'}
            </button>
          </form>

          {searchError && (
            <div className="mt-4 rounded-xl bg-red-50 border border-red-200 px-4 py-3 text-sm text-red-700">
              {searchError}
            </div>
          )}

          {result && (
            <div className="mt-4 rounded-xl border border-line bg-paper p-5">
              <div className="flex items-start justify-between gap-4 mb-4">
                <div className="min-w-0">
                  <p className="font-medium text-ink text-sm break-all">{result.email}</p>
                  <p className="font-mono text-xs text-ink-soft/60 mt-0.5 break-all">{result.userId}</p>
                </div>
                <span className={`whitespace-nowrap inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium capitalize shrink-0 ${STATUS_STYLES[result.subscriptionStatus ?? ''] ?? 'bg-ink-soft/10 text-ink-soft'}`}>
                  {result.subscriptionStatus ?? 'no profile'}
                </span>
              </div>
              <div className="border-t border-line pt-4 flex flex-wrap items-center gap-3">
                {result.subscriptionStatus !== 'comped' ? (
                  <button
                    onClick={() => handleAccess('grant')}
                    disabled={actionLoading}
                    className="whitespace-nowrap rounded-full bg-twilight px-4 py-2 text-sm font-semibold text-white hover:opacity-90 disabled:opacity-50 transition"
                  >
                    {actionLoading ? 'Updating…' : 'Grant free access for life'}
                  </button>
                ) : (
                  <button
                    onClick={() => handleAccess('revoke')}
                    disabled={actionLoading}
                    className="whitespace-nowrap rounded-full border border-line px-4 py-2 text-sm font-medium text-ink-soft hover:text-ink hover:border-ink/30 disabled:opacity-50 transition"
                  >
                    {actionLoading ? 'Updating…' : 'Revoke access'}
                  </button>
                )}
                {actionMsg && <p className="text-sm text-ink-soft">{actionMsg}</p>}
              </div>
            </div>
          )}
        </section>

        {/* Paginated photographer directory */}
        <section className="rounded-2xl border border-line bg-card p-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <p className="font-fraunces text-lg font-semibold text-ink">Photographer accounts</p>
              {recent && (
                <p className="mt-0.5 text-sm text-ink-soft">
                  {recent.today} in the last 24h · {recent.last7} in the last 7d · {recent.total} total
                </p>
              )}
            </div>
            <form
              onSubmit={(e) => { e.preventDefault(); void loadList(0, false, listQuery) }}
              className="flex items-center gap-2"
            >
              <input
                type="text"
                value={listQuery}
                onChange={(e) => setListQuery(e.target.value)}
                placeholder="Filter by email or name"
                className="w-52 rounded-xl border border-line bg-paper px-3 py-2 text-sm text-ink placeholder:text-ink-soft/50 focus:outline-none focus:border-twilight"
              />
              <button
                type="submit"
                className="whitespace-nowrap rounded-xl border border-line bg-paper px-3.5 py-2 text-sm font-medium text-ink hover:border-twilight"
              >
                Filter
              </button>
            </form>
          </div>

          <div className="mt-4 flex flex-wrap gap-1.5">
            {FILTER_TABS.map((t) => (
              <button
                key={t.value}
                type="button"
                onClick={() => setTab(t.value)}
                className={`whitespace-nowrap rounded-full border px-3.5 py-1.5 text-xs font-medium transition ${
                  tab === t.value
                    ? 'border-twilight bg-twilight text-white'
                    : 'border-line bg-paper text-ink-soft hover:border-twilight hover:text-ink'
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>

          {!recent && loadingList ? (
            <p className="mt-5 text-sm text-ink-soft">Loading…</p>
          ) : (
            <div className="mt-4 overflow-x-auto">
              <table className="w-full min-w-[42rem] text-sm">
                <thead>
                  <tr className="border-b border-line text-left text-xs uppercase tracking-widest text-ink-soft/60">
                    <th className="py-2.5 pr-4 font-normal">Account</th>
                    <th className="py-2.5 pr-4 font-normal">Source</th>
                    <th className="py-2.5 pr-4 font-normal">Details</th>
                    <th className="py-2.5 text-right font-normal">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-line">
                  {visibleList.length === 0 ? (
                    <tr><td colSpan={4} className="py-6 text-center text-ink-soft">No matching photographer accounts.</td></tr>
                  ) : visibleList.map((r) => (
                    <tr key={r.id + r.createdAt} className="hover:bg-paper/60">
                      <td className="py-3 pr-4">
                        <p className="font-medium text-ink">{r.name || r.email}</p>
                        {r.name && <p className="text-xs text-ink-soft">{r.email}</p>}
                        {r.createdAt && <p className="text-xs text-ink-soft/70">{new Date(r.createdAt).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })}</p>}
                      </td>
                      <td className="py-3 pr-4 text-xs font-mono text-ink-soft whitespace-nowrap">
                        {r.source ?? 'direct'}
                      </td>
                      <td className="py-3 pr-4 text-xs text-ink-soft">{r.detail}</td>
                      <td className="py-3 text-right whitespace-nowrap">
                        <span className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium ${STATE_STYLE[r.state] ?? 'bg-ink-soft/10 text-ink-soft'}`}>
                          {STATE_LABEL[r.state] ?? r.state}
                          {r.endingSoon ? ' · ≤3d' : ''}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {recent?.hasMore && (
            <div className="mt-4 text-center">
              <button
                type="button"
                disabled={loadingList}
                onClick={() => void loadList(recent.list.length, true, listQuery)}
                className="whitespace-nowrap rounded-full border border-line px-5 py-2 text-sm text-ink hover:border-twilight disabled:opacity-50"
              >
                {loadingList ? 'Loading…' : 'Load more'}
              </button>
            </div>
          )}
        </section>
      </main>
    </div>
  )
}
