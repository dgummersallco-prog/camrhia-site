'use client'

import { useEffect } from 'react'
import { usePathname } from 'next/navigation'

export function SiteVisitTracker({ token }: { token: string }) {
  const pathname = usePathname()
  useEffect(() => {
    try {
      if (window.self !== window.top) return
      if (navigator.webdriver) return
      let vid = ''
      try {
        vid = window.localStorage.getItem('siteVid') || ''
        if (!vid) { vid = Math.random().toString(36).slice(2) + Date.now().toString(36); window.localStorage.setItem('siteVid', vid) }
      } catch {}
      let src = ''
      try { src = window.sessionStorage.getItem('siteSrc') || '' } catch {}
      if (!src) {
        const q = new URLSearchParams(window.location.search)
        src = q.get('utm_source') || q.get('ref') || ''
        if (!src && document.referrer) {
          try {
            const h = new URL(document.referrer).hostname.replace(/^www\./, '')
            if (h && h !== window.location.hostname.replace(/^www\./, '')) src = h
          } catch {}
        }
        src = (src || 'direct').toLowerCase().slice(0, 60)
        try { window.sessionStorage.setItem('siteSrc', src) } catch {}
      }
      const device = window.innerWidth < 768 ? 'phone' : window.innerWidth < 1100 ? 'tablet' : 'desktop'
      const path = pathname.replace(/^\/site\/[^/]+/, '') || '/'
      fetch('/api/site/track', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ token, path, source: src, device, visitor: vid }),
        keepalive: true,
      }).catch(() => {})
    } catch {}
  }, [pathname, token])
  return null
}
