import type { ReactNode } from 'react'
import { SiteVisitTracker } from './SiteVisitTracker'

export default async function SiteLayout({ children, params }: { children: ReactNode; params: Promise<{ token: string }> }) {
  const { token } = await params
  return (
    <>
      {children}
      <SiteVisitTracker token={token} />
    </>
  )
}
