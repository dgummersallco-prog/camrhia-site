import { siteMetadata, tokenForSlug, loadPublicProfile } from '@/lib/siteMeta'
import { notFound } from "next/navigation"
import { supabase } from "@/lib/supabase"
import SitePage from "../site/[token]/page"

// Short vanity URL: camrhia.com/<studio-name> shows the photographer's website.
export const dynamic = "force-dynamic"

export default async function VanityPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params
  if (!supabase) notFound()
  const { data: token } = await supabase.rpc("get_token_by_slug", { p_slug: slug })
  if (!token || typeof token !== "string") notFound()
  return SitePage({ params: Promise.resolve({ token }) })
}

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params
  const token = await tokenForSlug(slug)
  if (!token) return { title: 'Website not available' }
  return siteMetadata(await loadPublicProfile(token))
}
