'use client'

import { useEffect } from 'react'
import { usePathname } from 'next/navigation'
import { supabase } from '@/lib/supabase'
import {
  FIRST_TOUCH_COOKIE,
  LAST_TOUCH_COOKIE,
  REF_COOKIE,
  readClientCookie,
  sanitizeRefCode,
  setClientCookie,
  touchFromSearchParams,
} from '@/lib/attribution'

const TRACKED = ['/', '/pricing', '/blog', '/faq', '/how-it-works', '/for-your-clients', '/find', '/try', '/go', '/support', '/signup', '/login', '/start']

function tracked(path: string) {
  return TRACKED.some((t) => (t === '/' ? path === '/' : path === t || path.startsWith(t + '/')))
}

function visitorId(): string {
  try {
    let v = window.localStorage.getItem('camVid')
    if (!v) { v = Math.random().toString(36).slice(2) + Date.now().toString(36); window.localStorage.setItem('camVid', v) }
    return v
  } catch { return 'anon' }
}

function captureAttribution() {
  try {
    const q = new URLSearchParams(window.location.search)
    const refParam = sanitizeRefCode(q.get('ref'))
    if (refParam) setClientCookie(REF_COOKIE, refParam)

    const touch = touchFromSearchParams(q, document.referrer)
    if (touch) {
      if (!readClientCookie(FIRST_TOUCH_COOKIE)) {
        setClientCookie(FIRST_TOUCH_COOKIE, JSON.stringify(touch))
      }
      // Update last-touch whenever new campaign params, fbclid, or external referrer arrive.
      if (touch.utm_source || touch.utm_medium || touch.utm_campaign || touch.fbclid || touch.referrer) {
        setClientCookie(LAST_TOUCH_COOKIE, JSON.stringify(touch))
      }
    }
  } catch {}
}

function sourceOf(): string {
  try {
    const q = new URLSearchParams(window.location.search)
    const utmSource = (q.get('utm_source') || '').trim().toLowerCase()
    const utmMedium = (q.get('utm_medium') || '').trim().toLowerCase()
    const utmCampaign = (q.get('utm_campaign') || '').trim().toLowerCase()
    const refParam = (q.get('ref') || '').trim().toLowerCase()
    const fbclid = q.get('fbclid')

    let label = ''
    if (utmSource) {
      label = [utmSource, utmMedium, utmCampaign].filter(Boolean).join('|')
    } else if (refParam) {
      label = `ref|${refParam}`
    } else if (fbclid) {
      label = 'meta|paid'
    }

    if (label) {
      const sliced = label.slice(0, 60)
      window.sessionStorage.setItem('camSrc', sliced)
      return sliced
    }

    const saved = window.sessionStorage.getItem('camSrc')
    if (saved) return saved

    let src = ''
    if (document.referrer) {
      try { const h = new URL(document.referrer).hostname.replace(/^www\./, ''); if (h && !h.endsWith('camrhia.com')) src = h } catch {}
    }
    src = (src || 'direct').toLowerCase().slice(0, 60)
    window.sessionStorage.setItem('camSrc', src)
    return src
  } catch { return 'direct' }
}

function send(kind: 'view' | 'click', path: string, label: string | null) {
  if (!supabase) return
  if (/bot|crawl|spider|headless/i.test(navigator.userAgent) || navigator.webdriver) return
  const device = window.innerWidth < 768 ? 'phone' : window.innerWidth < 1100 ? 'tablet' : 'desktop'
  let ref: string | null = null
  try { ref = document.referrer ? new URL(document.referrer).hostname : null } catch {}
  void supabase.rpc('track_event', { p_kind: kind, p_path: path, p_label: label, p_source: sourceOf(), p_referrer: ref, p_device: device, p_sid: visitorId() })
}

export default function SiteTracker() {
  const pathname = usePathname()
  useEffect(() => {
    if (window.location.hostname.toLowerCase() === 'sites.camrhia.com') return
    captureAttribution()
    if (pathname && tracked(pathname)) send('view', pathname, null)
  }, [pathname])
  useEffect(() => {
    if (window.location.hostname.toLowerCase() === 'sites.camrhia.com') return
    function onClick(e: MouseEvent) {
      const a = (e.target as HTMLElement | null)?.closest?.('a') as HTMLAnchorElement | null
      if (!a) return
      let href = ''
      try { href = new URL(a.href, window.location.href).pathname } catch { return }
      if (!/^\/(try|signup|pricing|start)(\/|$)/.test(href)) return
      if (!tracked(window.location.pathname)) return
      send('click', window.location.pathname, href)
    }
    document.addEventListener('click', onClick, true)
    return () => document.removeEventListener('click', onClick, true)
  }, [])
  return null
}
