'use client'

import { useEffect, useState } from 'react'
import { APP_STORE_URL } from '@/lib/appStore'

const KEY = 'camrhia-app-card-hidden'

export default function GetTheApp() {
  const [hidden, setHidden] = useState(true)
  useEffect(() => {
    try { setHidden(localStorage.getItem(KEY) === '1') } catch { setHidden(false) }
  }, [])
  if (hidden) return null
  return (
    <div className="inline-flex max-w-full items-center gap-4 rounded-full border border-line bg-card px-4 py-1.5">
      <p className="min-w-0 truncate text-xs text-ink"><span className="font-medium">Camrhia on your iPhone.</span> <span className="text-ink-soft">Run your sessions from anywhere.</span></p>
      <div className="flex shrink-0 items-center gap-3">
        <a href={APP_STORE_URL} target="_blank" rel="noopener noreferrer" className="rounded-full bg-twilight px-3.5 py-1.5 text-xs font-medium text-white transition hover:opacity-90">Get the app</a>
        <button type="button" onClick={() => { try { localStorage.setItem(KEY, '1') } catch {} setHidden(true) }} className="text-xs text-ink-soft underline hover:text-ink">Hide</button>
      </div>
    </div>
  )
}
