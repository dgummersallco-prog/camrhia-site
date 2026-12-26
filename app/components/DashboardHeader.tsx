'use client'
import CamriHelper from '@/app/components/CamriHelper'

import { useEffect, useState, useLayoutEffect } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { supabase } from '@/lib/supabase'
import Wordmark from '@/app/components/Wordmark'
import { fetchUnreadCount } from '@/lib/unreadMessages'
import { DASH_BG_KEY, applyDashBg } from '@/lib/dashBg'
import DashScenes from '@/app/components/DashScenes'

type Tab = 'dashboard' | 'messages' | 'sessions' | 'contracts' | 'payments' | 'calendar' | 'storage' | 'galleries' | 'portfolio' | 'website' | 'reminders' | 'billing' | 'settings' | 'team' | 'clients' | 'edit' | 'insights' | 'minis' | 'help' | 'packages' | 'questionnaires' | 'specials' | 'domains' | 'goals' | 'emails' | 'requests' | 'campaigns' | 'pipeline' | 'workflows' | 'rebooking'

const ICONS: Record<string, string> = {
  requests: 'M22 12h-6l-2 3h-4l-2-3H2M5.45 5.11 2 12v6a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2v-6l-3.45-6.89A2 2 0 0 0 16.76 4H7.24a2 2 0 0 0-1.79 1.11z',
  campaigns: 'M22 2 11 13 M22 2l-7 20-4-9-9-4 20-7z',
  domains: 'M10 13a5 5 0 0 0 7.5.5l3-3a5 5 0 0 0-7-7l-1.7 1.7 M14 11a5 5 0 0 0-7.5-.5l-3 3a5 5 0 0 0 7 7l1.7-1.7',
  specials: 'M12 3l2.2 5.8L20 11l-5.8 2.2L12 19l-2.2-5.8L4 11l5.8-2.2z',
  dashboard: 'M3 10.5 12 3l9 7.5V20a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z',
  messages: 'M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z',
  sessions: 'M23 19a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4l2-3h6l2 3h4a2 2 0 0 1 2 2z M12 9a4 4 0 1 0 0 8a4 4 0 1 0 0-8z',
  contracts: 'M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z M14 3v5h5 M9 13h6 M9 17h6',
  payments: 'M12 2v20 M17 6H9.5a3.5 3.5 0 0 0 0 7h5a3.5 3.5 0 0 1 0 7H6',
  calendar: 'M5 4h14a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2z M16 2v4 M8 2v4 M3 10h18',
  galleries: 'M5 3h14a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2z M8.5 7a1.5 1.5 0 1 0 0 3a1.5 1.5 0 1 0 0-3z M21 15l-5-5L5 21',
  portfolio: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18z M3 12h18 M12 3a14 14 0 0 1 0 18 M12 3a14 14 0 0 0 0 18',
  website: 'M12 3a9 9 0 1 0 0 18a9 9 0 1 0 0-18z M3 12h18 M12 3a14 14 0 0 1 0 18 M12 3a14 14 0 0 0 0 18',
  reminders: 'M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9 M10.3 21a1.94 1.94 0 0 0 3.4 0',
  edit: 'M5 3h14a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2z M7 3v18 M17 3v18 M3 8h4 M3 16h4 M17 8h4 M17 16h4',
  storage: 'M22 12H2 M5.45 5.11 2 12v6a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2v-6l-3.45-6.89A2 2 0 0 0 16.76 4H7.24a2 2 0 0 0-1.79 1.11z M6 16h.01 M10 16h.01',
  help: 'M12 3a9 9 0 1 0 0 18a9 9 0 1 0 0-18z M9.5 9a2.5 2.5 0 1 1 3.5 2.3c-.7.4-1 .9-1 1.7 M12 17h.01',
  minis: 'M8 2v4 M16 2v4 M3 10h18 M5 4h14a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2z',
  insights: 'M4 20V10 M10 20V4 M16 20v-7 M22 20H2',
  clients: 'M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2 M9 3a4 4 0 1 0 0 8a4 4 0 1 0 0-8z M22 21v-2a4 4 0 0 0-3-3.87 M16 3.13a4 4 0 0 1 0 7.75',
  team: 'M12 3a4 4 0 1 0 0 8a4 4 0 1 0 0-8z M4 21v-1a6 6 0 0 1 6-6h4a6 6 0 0 1 6 6v1',
  settings: 'M4 21v-7 M4 10V3 M12 21v-9 M12 8V3 M20 21v-5 M20 12V3 M1 14h6 M9 8h6 M17 16h6',
  billing: 'M3 5h18a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2z M1 10h22',
  goals: 'M12 3a9 9 0 1 0 0 18a9 9 0 1 0 0-18z M12 7a5 5 0 1 0 0 10a5 5 0 1 0 0-10z M12 11a1 1 0 1 0 0 2a1 1 0 1 0 0-2z',
  emails: 'M4 4h16a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2z M22 6l-10 7L2 6',
  packages: 'M21 8l-9-5-9 5v8l9 5 9-5z M3 8l9 5 9-5 M12 13v8',
  questionnaires: 'M9 2h6a1 1 0 0 1 1 1v2a1 1 0 0 1-1 1H9a1 1 0 0 1-1-1V3a1 1 0 0 1 1-1z M16 4h2a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h2 M9 12h6 M9 16h4',
  affiliate: 'M20 12v10H4V12 M2 7h20v5H2z M12 22V7 M12 7H7.5a2.5 2.5 0 0 1 0-5C11 2 12 7 12 7z M12 7h4.5a2.5 2.5 0 0 0 0-5C13 2 12 7 12 7z',
  invoices: 'M6 2h9l5 5v15H6z M14 2v6h6 M9 13h7 M9 17h5',
  proposals: 'M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z M14 3v5h5 M9 12h6 M9 16h3',
  expenses: 'M6 3h12v18l-3-2-3 2-3-2-3 2z M9 8h6 M9 12h6 M9 16h3',
  reviews: 'M12 3l2.8 5.7 6.2.9-4.5 4.4 1.1 6.2L12 17.3 6.4 20.2l1.1-6.2L3 9.6l6.2-.9z',
  pipeline: 'M3 5h5v14H3z M10 5h5v9h-5z M17 5h4v6h-4z',
  workflows: 'M6 4v16 M6 8h7a3 3 0 0 1 0 6H6 M17 14h2 M19 14l-2-2 M19 14l-2 2',
  rebooking: 'M3 12a9 9 0 1 0 3-6.7L3 8 M3 3v5h5',
}

type NavEntry = { tab: string; href: string; label: string }
type NavGroup = { label: string | null; entries: NavEntry[] }

const COVERS: Record<string, string[]> = {
  payments: ['payments', 'insights'],
  packages: ['packages', 'minis'],
  settings: ['settings', 'billing'],
}

const ITEMS: { tab: Tab | 'affiliate'; href: string; label: string }[] = [
  { tab: 'dashboard', href: '/dashboard', label: 'Home' },
  { tab: 'requests', href: '/requests', label: 'Booking requests' },
  { tab: 'pipeline', href: '/pipeline', label: 'Pipeline' },
  { tab: 'clients', href: '/clients', label: 'Clients' },
  { tab: 'galleries', href: '/galleries', label: 'Galleries' },
  { tab: 'edit', href: '/edit', label: 'Editing room' },
  { tab: 'goals', href: '/goals', label: 'Goal setter' },
  { tab: 'packages', href: '/portfolio/packages', label: 'Packages' },
  { tab: 'questionnaires', href: '/questionnaires', label: 'Questionnaires' },
  { tab: 'sessions', href: '/sessions', label: 'Sessions' },
  { tab: 'contracts', href: '/contracts', label: 'Contracts' },
  { tab: 'emails', href: '/emails', label: 'Booking emails' },
  { tab: 'workflows', href: '/workflows', label: 'Workflows' },
  { tab: 'reminders', href: '/reminders', label: 'App notifications' },
  { tab: 'payments', href: '/payments', label: 'Money' },
  { tab: 'insights', href: '/insights', label: 'Insights' },
  { tab: 'minis', href: '/minis', label: 'Mini-sessions' },
  { tab: 'team', href: '/team', label: 'Team' },
  { tab: 'messages', href: '/messages', label: 'Messages' },
  { tab: 'calendar', href: '/calendar', label: 'Calendar' },
  { tab: 'website', href: '/website', label: 'Website' },
  { tab: 'domains', href: '/domains', label: 'Domains' },
  { tab: 'specials', href: '/specials', label: 'Ad specials' },
  { tab: 'campaigns', href: '/campaigns', label: 'Email campaigns' },
  { tab: 'rebooking', href: '/rebooking', label: 'Rebooking' },
  { tab: 'billing', href: '/billing', label: 'Billing' },
  { tab: 'settings', href: '/settings', label: 'Settings' },
  { tab: 'help', href: '/help', label: 'Help' },
]

// Returns the color only if white text stays readable on it.
// The dashboard keeps one gold accent for everyone.
function usableAccent(c: string | null | undefined): string | null {
  void c
  return null
}

function Icon({ name }: { name: string }) {
  return (
    <svg viewBox="0 0 24 24" className="h-5 w-5 shrink-0" fill="none" stroke="currentColor" strokeWidth={1.5} strokeLinecap="round" strokeLinejoin="round">
      <path d={ICONS[name]} />
    </svg>
  )
}

import FxGlobal from './fx/FxGlobal'

import { usePathname as useWebPath } from 'next/navigation'

function DashboardHeaderInner({ active, hideNav }: { active: Tab; hideNav?: boolean }) {
  const [campHome, setCampHome] = useState(false)
  const [menuOpen, setMenuOpen] = useState(false)
  const [acctOpen, setAcctOpen] = useState(false)
  const [initial, setInitial] = useState('')
  useEffect(() => {
    async function run() {
      const sb = supabase
      if (!sb) return
      const { data } = await sb.auth.getSession()
      const u = data.session?.user
      if (!u) return
      const { data: pr } = await sb.from('profiles').select('display_name, studio_name').eq('id', u.id).maybeSingle()
      const p = pr as { display_name?: string | null; studio_name?: string | null } | null
      const n = (p?.display_name || p?.studio_name || u.email || '').trim()
      setInitial(n ? n.charAt(0).toUpperCase() : '')
    }
    run().catch(() => {})
  }, [])
  useLayoutEffect(() => { const h = (e: Event) => setCampHome(Number((e as CustomEvent).detail) >= 0); setCampHome(Number((window as any).__camriStep ?? -1) >= 0); window.addEventListener('camri-step', h); return () => window.removeEventListener('camri-step', h) }, [])
  const router = useRouter()
  const [open, setOpen] = useState(false)
  const [gear, setGear] = useState(false)
  const [unread, setUnread] = useState(0)
  const [newLeads, setNewLeads] = useState(0)
  const [newReqs, setNewReqs] = useState(0)
  const [openG, setOpenG] = useState<Record<string, boolean>>({})
  useEffect(() => {
    try {
      const v = localStorage.getItem('camrhia-nav-open')
      if (v) setOpenG(JSON.parse(v))
    } catch {}
  }, [])
  const [blocked, setBlocked] = useState(false)
  const [trialLeft, setTrialLeft] = useState<number | null>(null)
  const [showTeam, setShowTeam] = useState(false)
  const [isAffiliate, setIsAffiliate] = useState(false)

  useEffect(() => {
    async function run() {
      const sb = supabase
      if (!sb) return
      const { data } = await sb.auth.getSession()
      if (!data.session) return
      const uid = data.session.user.id
      const [pr, mem] = await Promise.all([
        sb.from('profiles').select('account_type, subscription_status, trial_ends_at').eq('id', uid).maybeSingle(),
        sb.from('studio_members').select('studio_owner_id, status').eq('member_id', uid).limit(1),
      ])
      const p = pr.data as { account_type?: string | null; subscription_status?: string | null; trial_ends_at?: string | null } | null
      if (!p || p.account_type === 'couple') return
      const row = ((mem.data ?? []) as { studio_owner_id: string; status: string }[]).find((m) => m.status === 'active')
      let access: boolean
      if (row) {
        const { data: os } = await sb.rpc('get_studio_owner_status', { p_owner_id: row.studio_owner_id })
        access = os === 'active' || os === 'comped'
      } else {
        const trialActive = !!p.trial_ends_at && new Date(p.trial_ends_at) > new Date()
        access = p.subscription_status === 'active' || p.subscription_status === 'comped' || trialActive
        if (trialActive && p.subscription_status !== 'active' && p.subscription_status !== 'comped') {
          setTrialLeft(Math.max(1, Math.ceil((new Date(p.trial_ends_at as string).getTime() - Date.now()) / 86400000)))
        }
      }
      setBlocked(!access)
    }
    run().catch(() => {})
  }, [])

  useEffect(() => {
    async function run() {
      const sb = supabase
      if (!sb) return
      const { data } = await sb.auth.getSession()
      if (!data.session) return
      const uid = data.session.user.id
      const [pr, mem] = await Promise.all([
        sb.from('profiles').select('plan_tier').eq('id', uid).maybeSingle(),
        sb.from('studio_members').select('role').eq('member_id', uid).eq('status', 'active').maybeSingle(),
      ])
      const tier = (pr.data as { plan_tier?: string | null } | null)?.plan_tier
      const role = (mem.data as { role?: string | null } | null)?.role
      setShowTeam(tier === 'studio' || role === 'admin')
    }
    run().catch(() => {})
  }, [])

  useEffect(() => {
    let off = false
    async function run() {
      const sb = supabase
      if (!sb) return
      const { data } = await sb.auth.getSession()
      if (!data.session) return
      const n = await fetchUnreadCount(sb, data.session.user.id)
      if (!off) setUnread(n)
    }
    run()
    const t = setInterval(run, 30000)
    window.addEventListener('camrhia-unread', run)
    return () => { off = true; clearInterval(t); window.removeEventListener('camrhia-unread', run) }
  }, [])


  useEffect(() => {
    let off = false
    async function run() {
      const sb = supabase
      if (!sb) return
      const { data } = await sb.auth.getSession()
      if (!data.session) return
      const { count: rc } = await sb.from('weddings').select('id', { count: 'exact', head: true }).eq('owner_id', data.session.user.id).eq('status', 'pending').not('client_email', 'is', null).is('booking_email_sent_at', null).is('canceled_at', null)
      if (!off) setNewReqs(rc ?? 0)
      const { data: fp } = await sb.from('funnel_pages').select('id').eq('owner_id', data.session.user.id)
      const ids = ((fp ?? []) as { id: string }[]).map((x) => x.id)
      if (!ids.length) { if (!off) setNewLeads(0); return }
      const { data: ls } = await sb.from('funnel_leads').select('id').in('funnel_id', ids).is('handled_at', null)
      if (!off) setNewLeads(((ls ?? []) as unknown[]).length)
    }
    run().catch(() => {})
    const t = setInterval(() => { run().catch(() => {}) }, 30000)
    window.addEventListener('camrhia-leads', run); window.addEventListener('camrhia-requests', run)
    return () => { off = true; clearInterval(t); window.removeEventListener('camrhia-leads', run); window.removeEventListener('camrhia-requests', run) }
  }, [])
  useEffect(() => {
    const root = document.documentElement
    const apply = (c: string) => {
      root.style.setProperty('--color-twilight', c)
      root.style.setProperty('--color-blush-wash', `color-mix(in srgb, ${c} 12%, white)`)
    }
    const clear = () => {
      root.style.removeProperty('--color-twilight')
      root.style.removeProperty('--color-blush-wash')
    }
    try {
      const cached = usableAccent(localStorage.getItem('camrhia_accent'))
      if (cached) { clear(); localStorage.removeItem('camrhia_accent') }
    } catch {}
    async function run() {
      const sb = supabase
      if (!sb) return
      const { data } = await sb.auth.getSession()
      if (!data.session) return
      const { data: pr } = await sb.from('profiles').select('accent_color').eq('id', data.session.user.id).maybeSingle()
      const a = usableAccent((pr as { accent_color?: string | null } | null)?.accent_color)
      if (a) {
        clear()
        try { localStorage.removeItem('camrhia_accent') } catch {}
      } else {
        clear()
        try { localStorage.removeItem('camrhia_accent') } catch {}
      }
    }
    run()
  }, [])

  // Publish the visible top bar height so the website start screen can sit right below it.
  useLayoutEffect(() => {
    const root = document.documentElement
    const measure = () => {
      const hs = Array.from(document.querySelectorAll<HTMLElement>('header[data-dash-top]'))
      const vis = hs.find((h) => h.getClientRects().length > 0 && getComputedStyle(h).display !== 'none')
      // Include the free-trial banner under the top bar when it is showing.
      const banner = document.querySelector<HTMLElement>('[data-dash-trial]')
      const bannerH = banner && banner.getClientRects().length > 0 ? banner.getBoundingClientRect().height : 0
      root.style.setProperty('--dash-header-h', vis ? Math.round(vis.getBoundingClientRect().bottom + bannerH) + 'px' : '0px')
    }
    measure()
    const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(measure) : null
    document.querySelectorAll('header[data-dash-top]').forEach((h) => ro?.observe(h))
    const banner = document.querySelector('[data-dash-trial]')
    if (banner) ro?.observe(banner)
    // Catch the banner being added or removed.
    const mo = typeof MutationObserver !== 'undefined' ? new MutationObserver(measure) : null
    mo?.observe(document.body, { childList: true, subtree: true })
    window.addEventListener('resize', measure)
    return () => { ro?.disconnect(); mo?.disconnect(); window.removeEventListener('resize', measure); root.style.removeProperty('--dash-header-h') }
  }, [campHome, hideNav, open, trialLeft])
  const webPath = useWebPath()
  useLayoutEffect(() => {
    const root = document.documentElement
    const slim = true
    root.classList.add('dash-shell')
    if (slim) root.classList.add('dash-top')
    return () => {
      window.setTimeout(() => {
        if (!document.querySelector('[data-dash-header]')) {
          root.classList.remove('dash-shell')
          root.classList.remove('dash-top')
        }
      }, 0)
    }
  }, [active])

  useEffect(() => {
    async function run() {
      try {
        const c = localStorage.getItem(DASH_BG_KEY)
        if (c) localStorage.removeItem(DASH_BG_KEY)
      } catch {}
      const sb = supabase
      if (!sb) return
      const { data } = await sb.auth.getSession()
      if (!data.session) return
      const { data: pr } = await sb.from('profiles').select('dash_bg').eq('id', data.session.user.id).maybeSingle()
      const v = (pr as { dash_bg?: string | null } | null)?.dash_bg ?? null
      void v // custom backgrounds retired: the monthly scene is the only background
    }
    run().catch(() => {})
  }, [])

  async function signOut() {
    applyDashBg(null, null)
    try { localStorage.removeItem('camrhia_accent') } catch {}
    document.documentElement.style.removeProperty('--color-twilight')
    document.documentElement.style.removeProperty('--color-blush-wash')
    if (supabase) await supabase.auth.signOut()
    router.push('/login')
  }

  useEffect(() => {
    async function run() {
      const sb = supabase
      if (!sb) return
      const { data } = await sb.auth.getSession()
      if (!data.session) return
      const { data: aff } = await sb.from('affiliates').select('id').eq('id', data.session.user.id).maybeSingle()
      if (aff) setIsAffiliate(true)
    }
    run()
  }, [])

  const item = (it: NavEntry, accent = false) => {
    const isActive = entryActive(it)
    return (
      <Link
        key={it.href}
        href={it.href}
        onClick={() => setOpen(false)}
        className={`relative flex items-center gap-3.5 rounded-2xl px-3 py-2.5 text-[15px] transition ${
          isActive
            ? 'bg-gradient-to-r from-white/25 via-white/30 to-white/20 font-semibold text-[#FBF6EA] shadow-[inset_0_0_0_1px_rgba(255,255,255,0.6),0_4px_14px_-6px_rgba(0,0,0,0.6)]'
            : accent
              ? 'text-[#FFFFFF] hover:bg-white/5'
              : 'text-[#FFFFFF] hover:bg-white/5 hover:text-white'
        }`}
      >
        <span className={isActive ? 'text-[#FFFFFF]' : 'text-[#FFFFFF]'}><Icon name={it.tab} /></span>
        {it.label}
        {(it.tab === 'edit' || it.tab === 'website') && (
          <span className="rounded-full border border-white/70 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-white">Beta</span>
        )}
        {it.tab === 'messages' && unread > 0 && (
          <span className="ml-auto rounded-full bg-white px-2 py-0.5 text-[11px] font-semibold text-[#A5646A]">{unread > 9 ? '9+' : unread}</span>
        )}
        {it.tab === 'requests' && newLeads + newReqs > 0 && (
          <span className="ml-auto rounded-full bg-white px-2 py-0.5 text-[11px] font-semibold text-[#A5646A]">{newLeads + newReqs > 9 ? '9+' : newLeads + newReqs}</span>
        )}
      </Link>
    )
  }

  // Calm menu: 5 daily areas, with set-up-once tools kept together at the end.
  const byTab = (t: string): NavEntry => ITEMS.find((i) => i.tab === t)!
  const GROUPS: NavGroup[] = [
    { label: null, entries: [byTab('dashboard')] },
    { label: 'Clients & Bookings', entries: [byTab('requests'), byTab('pipeline'), byTab('sessions'), byTab('clients'), byTab('messages'), byTab('calendar'), byTab('minis')] },
    { label: 'Galleries & Edit', entries: [byTab('galleries'), byTab('edit')] },
    {
      label: 'Money',
      entries: [
        { tab: 'payments', href: '/payments', label: 'Overview' },
        { tab: 'proposals', href: '/proposals', label: 'Proposals' },
        { tab: 'invoices', href: '/invoices', label: 'Invoices' },
        { tab: 'expenses', href: '/expenses', label: 'Expenses & Mileage' },
        byTab('goals'),
        byTab('insights'),
      ],
    },
    {
      label: 'Website & Marketing',
      entries: [byTab('website'), byTab('domains'), byTab('specials'), byTab('campaigns'), byTab('rebooking'), { tab: 'reviews', href: '/galleries/reviews', label: 'Reviews' }, { tab: 'website', href: '/website/search', label: 'SEO' }],
    },
    {
      label: 'Templates',
      entries: [byTab('packages'), byTab('contracts'), byTab('questionnaires'), byTab('emails'), byTab('workflows')],
    },
    {
      label: 'Studio & Settings',
      entries: [
        byTab('reminders'),
        ...(showTeam || active === 'team' ? [byTab('team')] : []),
        byTab('billing'),
        byTab('settings'),
        byTab('help'),
      ],
    },
  ]
  const entryActive = (e: NavEntry) => {
    const p = webPath || ''
    if (e.href === '/website') return p === '/website' || (p.startsWith('/website/') && !p.startsWith('/website/search'))
    if (e.href === '/galleries') return p === '/galleries' || (p.startsWith('/galleries/') && !p.startsWith('/galleries/reviews'))
    if (p === e.href || p.startsWith(e.href + '/')) return true
    if (e.tab === 'minis') return active === 'packages' && p.startsWith('/minis')
    return false
  }
  const hasActive = (g: NavGroup) =>
    g.entries.some((e) => entryActive(e) || (!webPath && ((COVERS as unknown as Record<string, string[] | undefined>)[e.tab] ?? [e.tab]).includes(active)))
  const isOpen = (g: NavGroup) => !g.label || (openG[g.label] ?? hasActive(g))
  const grpBadge = (g: NavGroup) =>
    g.entries.reduce((n, t) => n + (t.tab === 'requests' ? newLeads + newReqs : t.tab === 'messages' ? unread : 0), 0)
  const toggleG = (g: NavGroup) => {
    if (!g.label) return
    const n = { ...openG, [g.label]: !isOpen(g) }
    setOpenG(n)
    try { localStorage.setItem('camrhia-nav-open', JSON.stringify(n)) } catch {}
  }
  const groupedNav = GROUPS.map((g, gi) => (
    <div key={gi} className={gi === 0 ? '' : 'mt-4' + (g.label === 'Templates' ? ' border-t border-white/25 pt-4' : '')}>
      {g.label && (
        <button type="button" onClick={() => toggleG(g)} className="mb-1 flex w-full items-center gap-3 px-3 py-1 text-left">
          <span className="whitespace-nowrap text-[11px] font-medium uppercase tracking-[0.22em] text-[#FFFFFF]">{g.label}</span>
          <span className="h-px flex-1 bg-[#FFFFFF]/40" />
          {!isOpen(g) && grpBadge(g) > 0 && (
            <span className="rounded-full bg-white px-1.5 text-[10px] font-semibold text-[#A5646A]">{grpBadge(g)}</span>
          )}
          <span className="text-xs text-[#FFFFFF]">{isOpen(g) ? '\u2212' : '+'}</span>
        </button>
      )}
      {g.label === 'Templates' && isOpen(g) && (
        <p className="mb-1 px-3 text-xs text-white/80">Set up once</p>
      )}
      <div className={'flex flex-col gap-1 ' + (isOpen(g) ? '' : 'hidden')}>
        {g.entries.map((e) => item(e))}
      </div>
    </div>
  ))

  // The 5 daily pillars in the slim top bar.
  const PILLARS: { key: string; href: string; label: string }[] = [
    { key: 'home', href: '/dashboard', label: 'Home' },
    { key: 'clients', href: '/clients', label: 'Clients' },
    { key: 'galleries', href: '/galleries', label: 'Galleries' },
    { key: 'money', href: '/payments', label: 'Money' },
    { key: 'website', href: '/website', label: 'Website' },
  ]
  const under = (p: string, base: string) => p === base || p.startsWith(base + '/')
  const pillarNow = ((): string | null => {
    const p = webPath || ''
    if (under(p, '/dashboard')) return 'home'
    if (under(p, '/galleries/reviews')) return 'website'
    if (under(p, '/galleries') || under(p, '/edit') || under(p, '/storage')) return 'galleries'
    if (['/payments', '/proposals', '/invoices', '/expenses', '/goals', '/insights'].some((x) => under(p, x))) return 'money'
    if (['/website', '/domains', '/specials', '/campaigns', '/portfolio'].some((x) => under(p, x)) && !under(p, '/portfolio/packages')) return 'website'
    if (['/requests', '/pipeline', '/sessions', '/clients', '/messages', '/calendar', '/minis'].some((x) => under(p, x))) return 'clients'
    return null
  })()
  const pillarLinks = (compact: boolean) =>
    PILLARS.map((pl) => {
      const on = pillarNow === pl.key
      return (
        <Link
          key={pl.key}
          href={pl.href}
          aria-current={on ? 'page' : undefined}
          onClick={() => setOpen(false)}
          className={
            'flex shrink-0 items-center gap-2 whitespace-nowrap rounded-full text-sm font-medium transition ' +
            (compact ? 'px-3.5 py-1.5 ' : 'px-4 py-1.5 ') +
            (on
              ? 'bg-white/25 text-[#FBF6EA] shadow-[inset_0_0_0_1px_rgba(255,255,255,0.6)]'
              : 'text-[#FFFFFF] hover:bg-white/10')
          }
        >
          {!compact && <Icon name={pl.key === 'home' ? 'dashboard' : pl.key === 'clients' ? 'clients' : pl.key === 'money' ? 'payments' : pl.key} />}
          {pl.label}
        </Link>
      )
    })

  // Website pages share the same calm menu, so every page stays one click away.
  const websiteNav = groupedNav

  const footer = (
    <div className="relative flex items-center justify-between">
      <button onClick={signOut} className="rounded-xl px-3 py-2.5 text-left text-sm text-[#FFFFFF] transition hover:bg-white/5 hover:text-white">Sign out</button>
      <Link href="/settings" onClick={() => setOpen(false)} aria-label="Settings" className="inline-flex h-10 w-10 items-center justify-center rounded-xl text-white transition hover:bg-white/10">
        <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth={1.5} strokeLinecap="round" strokeLinejoin="round">
          <path d="M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6z" />
          <path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z" />
        </svg>
      </Link>
    </div>
  )

  return (
    <>
      <span data-dash-header hidden />
      <DashScenes />
      {/* Desktop sidebar */}
      {active === 'dashboard' && hideNav && !campHome && (
        <div className="absolute right-6 top-6 z-40 md:right-10 md:top-8 xl:right-14">
          <button type="button" aria-label="Account" onClick={() => setAcctOpen((o) => !o)} className="flex h-10 w-10 items-center justify-center rounded-full bg-twilight text-sm font-semibold text-white shadow-md transition hover:opacity-90">{initial || 'A'}</button>
          {acctOpen && (
            <>
              <button type="button" aria-label="Close menu" onClick={() => setAcctOpen(false)} className="fixed inset-0 z-40 cursor-default" />
              <div style={{ transformOrigin: 'calc(100% - 1.25rem) 0' }} className="fx-pop absolute right-0 top-full z-50 mt-2 w-44 rounded-2xl border border-line bg-white p-2 shadow-xl">
                <Link href="/settings" onClick={() => setAcctOpen(false)} className="block rounded-lg px-3 py-2 text-sm text-ink transition hover:bg-black/5">Settings</Link>
                <button type="button" onClick={signOut} className="block w-full rounded-lg px-3 py-2 text-left text-sm text-ink transition hover:bg-black/5">Sign out</button>
              </div>
            </>
          )}
        </div>
      )}
      <aside style={{ display: 'none' }} className="fixed bottom-0 left-0 top-0 z-40 hidden w-60 flex-col border-r border-[#FFFFFF]/30 bg-[linear-gradient(180deg,rgb(var(--scene-a,204_138_140)/0.26)_0%,rgb(var(--scene-b,158_98_106)/0.3)_100%)] px-3 py-7 shadow-[8px_0_40px_-18px_rgba(0,0,0,0.45)] backdrop-blur-xl [text-shadow:0_1px_6px_rgba(0,0,0,0.35)] xl:flex">
        <Link href="/" className="mb-8 block px-3 text-center"><Wordmark className="text-5xl text-[#FFFFFF]!" /></Link>
        <nav className="flex min-h-0 flex-1 flex-col overflow-y-auto [scrollbar-color:rgba(232,214,196,0.7)_transparent] [scrollbar-width:thin]">
          {active === 'website' ? websiteNav : groupedNav}
        </nav>
        {footer}
      </aside>

      {/* Desktop slim bar */}
      <header data-dash-top style={hideNav && !campHome ? { display: 'none' } : undefined} className={'sticky top-0 hidden items-center ' + (campHome ? 'z-[110] ' : 'z-40 ') + ' gap-3 border-b border-[#FFFFFF]/30 bg-[color-mix(in_srgb,rgb(var(--scene-a,185_122_126))_65%,#e6e6e6)] px-8 py-2.5 ' + 'xl:flex'}>
        <Link href="/dashboard" className="mr-auto"><Wordmark className="text-3xl text-[#FFFFFF]!" /></Link>
        <nav aria-label="Main" className="flex min-w-0 items-center gap-1">{pillarLinks(false)}</nav>
        <div className="relative">
          <button type="button" onClick={() => setMenuOpen((o) => !o)} className="flex items-center gap-1 rounded-full px-4 py-1.5 text-sm text-[#FFFFFF] transition hover:bg-white/10">Menu <span className="text-xs">{menuOpen ? '\u25B4' : '\u25BE'}</span></button>
          {menuOpen && (
            <>
              <button type="button" aria-label="Close menu" onClick={() => setMenuOpen(false)} className="fixed inset-0 z-40 cursor-default" />
              <div style={{ transformOrigin: 'calc(100% - 2.6rem) 0' }} className="fx-pop absolute right-0 top-full z-50 mt-2 grid max-h-[calc(100svh-5rem)] w-[46rem] max-w-[calc(100vw-2rem)] grid-cols-3 gap-x-6 gap-y-5 overflow-y-auto rounded-2xl border border-line bg-white p-5 shadow-xl">
                {GROUPS.map((g, gi) => (
                  <div key={gi} className={'min-w-0' + (g.label === 'Templates' ? ' border-t border-line pt-3' : '')}>
                    <p className="mb-1 whitespace-nowrap px-2 text-[11px] font-semibold uppercase tracking-[0.18em] text-ink-soft">{g.label ?? 'Home'}</p>
                    {g.label === 'Templates' && (
                      <p className="mb-1 px-2 text-xs text-ink-soft">Set up once</p>
                    )}
                    <div>
                    {g.entries.map((it) => (
                      <Link key={it.href} href={it.href} onClick={() => setMenuOpen(false)} aria-current={entryActive(it) ? 'page' : undefined} className={'flex items-center gap-2 rounded-lg px-2 py-1.5 text-sm transition hover:bg-black/5 ' + (entryActive(it) ? 'bg-black/5 font-semibold text-ink' : 'text-ink')}>
                        <span className="min-w-0 truncate">{it.label}</span>
                        {it.tab === 'messages' && unread > 0 && (
                          <span className="ml-auto rounded-full bg-twilight px-1.5 text-[10px] font-semibold text-white">{unread > 9 ? '9+' : unread}</span>
                        )}
                        {it.tab === 'requests' && newLeads + newReqs > 0 && (
                          <span className="ml-auto rounded-full bg-twilight px-1.5 text-[10px] font-semibold text-white">{newLeads + newReqs > 9 ? '9+' : newLeads + newReqs}</span>
                        )}
                      </Link>
                    ))}
                    </div>
                  </div>
                ))}
              </div>
            </>
          )}
        </div>
        <div className="relative">
          <button type="button" aria-label="Account" onClick={() => setAcctOpen((o) => !o)} className="flex h-9 w-9 items-center justify-center rounded-full bg-white/25 text-sm font-semibold text-[#FBF6EA] shadow-[inset_0_0_0_1px_rgba(255,255,255,0.6)] transition hover:bg-white/35">{initial || 'A'}</button>
          {acctOpen && (
            <>
              <button type="button" aria-label="Close menu" onClick={() => setAcctOpen(false)} className="fixed inset-0 z-40 cursor-default" />
              <div style={{ transformOrigin: 'calc(100% - 1.1rem) 0' }} className="fx-pop absolute right-0 top-full z-50 mt-2 w-44 rounded-2xl border border-line bg-white p-2 shadow-xl">
                <Link href="/settings" onClick={() => setAcctOpen(false)} className="block rounded-lg px-3 py-2 text-sm text-ink transition hover:bg-black/5">Settings</Link>
                <button type="button" onClick={signOut} className="block w-full rounded-lg px-3 py-2 text-left text-sm text-ink transition hover:bg-black/5">Sign out</button>
              </div>
            </>
          )}
        </div>
      </header>

      {/* Mobile top bar */}
      <header data-dash-top style={hideNav && !campHome ? { display: 'none' } : undefined} className={"sticky top-0 border-b border-[#FFFFFF]/30 bg-[color-mix(in_srgb,rgb(var(--scene-a,185_122_126))_65%,#e6e6e6)] xl:hidden " + (campHome ? "z-[110]" : "z-40")}>
        <div className="flex items-center justify-between px-6 py-3">
          <Link href="/"><Wordmark className="text-3xl text-[#FFFFFF]!" /></Link>
          <button
            onClick={() => setOpen((o) => !o)}
            aria-label={open ? 'Close menu' : 'Open menu'}
            className="-mr-2 inline-flex h-11 w-11 items-center justify-center rounded-lg text-[#FFFFFF]"
          >
            <svg viewBox="0 0 24 24" className="h-6 w-6" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round">
              {open ? <path d="M6 6l12 12M18 6L6 18" /> : <path d="M4 7h16M4 12h16M4 17h16" />}
            </svg>
          </button>
        </div>
        <nav aria-label="Main" className="flex gap-1 overflow-x-auto px-4 pb-2.5 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">{pillarLinks(true)}</nav>
        {open && (
          <nav className="flex max-h-[calc(100svh-4.5rem)] flex-col overflow-y-auto overscroll-contain border-t border-[#FFFFFF]/30 px-4 pb-4 pt-3">
            {groupedNav}
            <div className="mt-4">{footer}</div>
          </nav>
        )}
      </header>

      {trialLeft !== null && !blocked && (
        <a data-dash-trial href="/keep" className="block bg-brass/15 px-4 py-2 text-center text-sm text-ink transition hover:bg-brass/25">
          {trialLeft} {trialLeft === 1 ? 'day' : 'days'} left in your free trial. <span className="font-medium underline">Choose what to keep</span>
        </a>
      )}

      {blocked && active !== 'billing' && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center overflow-y-auto bg-paper px-6 py-10">
          <div className="w-full max-w-md text-center">
            <Wordmark className="text-4xl" />
            <h1 className="mt-8 font-fraunces text-3xl font-semibold text-ink">Your free 14 days are up</h1>
            <p className="mt-3 text-sm text-ink-soft">
              Choose what you would like to keep and everything here will be right where you left it.
            </p>
            <p className="mt-2 text-xs text-ink-soft">On a studio team? Ask your studio owner to renew.</p>
            <a href="/keep" className="mt-6 inline-block rounded-full bg-twilight px-6 py-3 text-sm font-medium text-white transition hover:opacity-90">Choose what to keep</a>
            <div className="mt-4">
              <button type="button" onClick={signOut} className="text-sm text-ink-soft underline hover:text-ink">Sign out</button>
            </div>
          </div>
        </div>
      )}
    </>
  )
}

export function DashboardHeader(props: Parameters<typeof DashboardHeaderInner>[0]) {
  return (
    <>
      <DashboardHeaderInner {...props} />
      <FxGlobal />
      <CamriHelper />
    </>
  )
}
