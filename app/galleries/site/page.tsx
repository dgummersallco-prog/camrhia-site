'use client'

import { DashboardHeader } from '@/app/components/DashboardHeader'
import { GallerySectionTabs } from '@/app/components/GallerySectionTabs'
import WebsiteGalleries from '@/app/website/galleries/page'

export default function WebsiteGalleriesInSidebar() {
  return (
    <div className="min-h-screen bg-paper xl:pl-60">
      <DashboardHeader active="galleries" />
      <div className="mx-auto w-full max-w-6xl px-6 pt-8"><GallerySectionTabs /></div>
      <WebsiteGalleries />
    </div>
  )
}
