'use client'

import { DashboardHeader } from '@/app/components/DashboardHeader'
import SearchPanel from '../SearchPanel'

export default function WebsiteSeoPage() {
  return (
    <div className="min-h-screen bg-paper xl:pl-60">
      <DashboardHeader active="website" />
      <main className="mx-auto w-full max-w-6xl px-6 py-8">
        <p className="mb-2 font-mono text-xs uppercase tracking-widest text-brass">Your website</p>
        <h1 className="font-fraunces text-4xl font-semibold text-ink">SEO</h1>
        <div className="mt-8"><SearchPanel /></div>
      </main>
    </div>
  )
}
