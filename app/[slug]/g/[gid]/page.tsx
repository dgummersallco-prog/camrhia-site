import { photoUrlForMeta } from '@/lib/siteMeta'
import { siteMetadata, tokenForSlug, loadPublicProfile } from '@/lib/siteMeta'
import { notFound } from "next/navigation"
import { supabase } from "@/lib/supabase"
import Page from "../../../site/[token]/g/[gid]/page"

export const dynamic = "force-dynamic"

export default async function VanityGalleryPage(props: { params: Promise<{ slug: string; gid: string }>; searchParams: Promise<any> }) {
  const { slug, gid } = await props.params
  if (!supabase) notFound()
  const { data: token } = await supabase.rpc("get_token_by_slug", { p_slug: slug })
  if (!token || typeof token !== "string") notFound()
  return (Page as any)({ params: Promise.resolve({ token, gid }), searchParams: props.searchParams })
}

export async function generateMetadata({ params }: { params: Promise<{ slug: string; gid: string }> }) {
  const { slug, gid } = await params
  const token = await tokenForSlug(slug)
  if (!token) return { title: 'Gallery not available' }
  const r = await loadPublicProfile(token)
  const gal = ((r?.site_galleries ?? []) as any[]).find((g) => g.id === gid)
  const base = siteMetadata(r, gal?.title ? String(gal.title) : 'Gallery')
  const first = gal?.photos?.[0]?.storage_path
  const img = photoUrlForMeta(first)
  return img ? { ...base, openGraph: { ...(base.openGraph ?? {}), images: [{ url: img }] }, twitter: { ...(base.twitter ?? {}), images: [img] } } : base
}
