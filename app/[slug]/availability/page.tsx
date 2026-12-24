import { siteMetadata, tokenForSlug, loadPublicProfile } from '@/lib/siteMeta'
import { notFound } from "next/navigation"
import { supabase } from "@/lib/supabase"
import Page from "../../site/[token]/availability/page"

export const dynamic = "force-dynamic"

export default async function VanityPage(props: { params: Promise<{ slug: string }>; searchParams: Promise<any> }) {
  const { slug } = await props.params
  if (!supabase) notFound()
  const { data: token } = await supabase.rpc("get_token_by_slug", { p_slug: slug })
  if (!token || typeof token !== "string") notFound()
  return (Page as any)({ params: Promise.resolve({ token }), searchParams: props.searchParams })
}

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params
  const token = await tokenForSlug(slug)
  if (!token) return { title: 'Website not available' }
  return siteMetadata(await loadPublicProfile(token), 'Check availability')
}
