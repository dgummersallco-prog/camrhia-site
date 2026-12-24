import { siteMetadata, tokenForSlug, loadPublicProfile } from '@/lib/siteMeta'
import { notFound } from "next/navigation"
import { supabase } from "@/lib/supabase"
import Page from "../../../site/[token]/blog/[slug]/page"

export const dynamic = "force-dynamic"

export default async function VanityPostPage(props: { params: Promise<{ slug: string; post: string }>; searchParams: Promise<any> }) {
  const { slug, post } = await props.params
  if (!supabase) notFound()
  const { data: token } = await supabase.rpc("get_token_by_slug", { p_slug: slug })
  if (!token || typeof token !== "string") notFound()
  return (Page as any)({ params: Promise.resolve({ token, slug: post }), searchParams: props.searchParams })
}

export async function generateMetadata({ params }: { params: Promise<{ slug: string; post: string }> }) {
  const { slug, post } = await params
  const token = await tokenForSlug(slug)
  if (!token) return { title: 'Not available' }
  const r = await loadPublicProfile(token)
  const p = (((r?.site_settings ?? {}) as any).blog?.posts ?? []) as { slug: string; title: string }[]
  const hit = p.find((x) => x.slug === post)
  return siteMetadata(r, hit?.title ?? 'Journal')
}
