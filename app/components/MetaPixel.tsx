'use client'

import { useEffect } from 'react'
import { usePathname } from 'next/navigation'

const PIXEL_ID = process.env.NEXT_PUBLIC_META_PIXEL_ID ?? ''

const ALLOWED_PREFIXES = [
  '/',
  '/pricing',
  '/blog',
  '/faq',
  '/how-it-works',
  '/for-your-clients',
  '/find',
  '/support',
  '/terms',
  '/privacy',
  '/go',
  '/try',
  '/signup',
  '/start',
]

function isAllowedHost(): boolean {
  if (typeof window === 'undefined') return false
  const host = window.location.hostname.toLowerCase()
  if (host === 'sites.camrhia.com') return false
  return host === 'camrhia.com' || host === 'www.camrhia.com' || host.endsWith('.netlify.app')
}

function isAllowedPath(path: string | null): boolean {
  if (!path) return false
  return ALLOWED_PREFIXES.some((p) => (p === '/' ? path === '/' : path === p || path.startsWith(p + '/')))
}

type FbqFn = ((...args: unknown[]) => void) & {
  callMethod?: (...args: unknown[]) => void
  queue?: unknown[][]
  loaded?: boolean
  version?: string
  push?: (...args: unknown[]) => void
}

declare global {
  interface Window {
    fbq?: FbqFn
    _fbq?: FbqFn
  }
}

function ensurePixel() {
  if (!PIXEL_ID || typeof window === 'undefined') return false
  if (!isAllowedHost()) return false
  if (window.fbq) return true

  const n: FbqFn = function (...args: unknown[]) {
    if (n.callMethod) n.callMethod(...args)
    else n.queue?.push(args)
  }
  if (!window._fbq) window._fbq = n
  n.push = n
  n.loaded = true
  n.version = '2.0'
  n.queue = []
  window.fbq = n

  const s = document.createElement('script')
  s.async = true
  s.src = 'https://connect.facebook.net/en_US/fbevents.js'
  const first = document.getElementsByTagName('script')[0]
  first?.parentNode?.insertBefore(s, first)

  window.fbq('init', PIXEL_ID)
  return true
}

export function trackMetaEvent(
  eventName: 'PageView' | 'CompleteRegistration' | 'Subscribe',
  params?: Record<string, unknown>,
  eventId?: string
) {
  if (!PIXEL_ID || !isAllowedHost()) return
  if (!ensurePixel() || !window.fbq) return
  if (eventId) {
    window.fbq('track', eventName, params ?? {}, { eventID: eventId })
  } else if (params) {
    window.fbq('track', eventName, params)
  } else {
    window.fbq('track', eventName)
  }
}

export default function MetaPixel() {
  const pathname = usePathname()

  useEffect(() => {
    if (!PIXEL_ID) return
    if (!isAllowedHost() || !isAllowedPath(pathname)) return
    trackMetaEvent('PageView')
  }, [pathname])

  return null
}
