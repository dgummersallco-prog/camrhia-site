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
    <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-line bg-card p-5">
      <div className="min-w-0">
        <p className="font-fraunces text-lg font-semibold text-ink">Camrhia on your iPhone</p>
        <p className="mt-1 text-sm text-ink-soft">Run your sessions from anywhere: clients, messages, calendar and payments, all in your pocket. Same login as here.</p>
      </div>
      <div className="flex items-center gap-4">
        <a href={APP_STORE_URL} target="_blank" rel="noopener noreferrer" className="rounded-full bg-twilight px-5 py-2.5 text-sm font-medium text-white transition hover:opacity-90">Get the app</a>
        <button type="button" onClick={() => { try { localStorage.setItem(KEY, '1') } catch {} setHidden(true) }} className="text-xs text-ink-soft underline hover:text-ink">Hide</button>
      </div>
    </div>
  )
}
