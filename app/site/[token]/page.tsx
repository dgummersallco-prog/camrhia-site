import { supabase } from "@/lib/supabase"
import Link from "next/link"
import { SiteView } from "./SiteView"

export const dynamic = 'force-dynamic'

const STORAGE_BASE = process.env.NEXT_PUBLIC_SUPABASE_URL
  ? `${process.env.NEXT_PUBLIC_SUPABASE_URL}/storage/v1/object/public/portfolio/`
  : ''

function photoUrl(path: string | null | undefined): string | null {
  return path ? (path.startsWith('/') ? path : `${STORAGE_BASE}${path}`) : null
}

export async function generateMetadata({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params
  if (!supabase) return {}
  const { data } = await supabase.rpc('get_public_profile', { p_token: token })
  if (!data) return { title: 'Website not available' }
  const m = data as Record<string, any>
  const name = m.studio_name ?? m.display_name ?? 'Photographer'
  const place = [m.service_city, m.service_state].filter(Boolean).join(', ')
  const city = String(m.service_city ?? '').trim()
  const title = city ? `${city} photographer · ${name}` : place ? `${name} · ${place}` : name
  const bio = typeof m.bio === 'string' ? m.bio.replace(/\s+/g, ' ').trim() : ''
  const description = bio ? (bio.length > 155 ? bio.slice(0, 152) + '...' : bio) : `${name} is a photographer${place ? ' serving ' + place : ''}. See their work and request a date.`
  const first = (Array.isArray(m.cover_paths) && m.cover_paths.length > 0 ? m.cover_paths[0] : m.cover_path) as string | null
  const image = photoUrl(first)
  return {
    title,
    description,
    openGraph: { title, description, type: 'website', ...(image ? { images: [{ url: image }] } : {}) },
    twitter: { card: image ? 'summary_large_image' : 'summary', title, description, ...(image ? { images: [image] } : {}) },
  }
}

export default async function SitePage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params
  if (!supabase) return <div style={{ padding: 40 }}>Configuration error.</div>
  const { data: result, error } = await supabase.rpc('get_public_profile', { p_token: token })
  if (error || !result) {
    return (
      <div style={{ minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center', flexDirection: 'column', gap: 12, fontFamily: 'system-ui', padding: 40, textAlign: 'center' }}>
        <h1 style={{ fontSize: 24, fontWeight: 600 }}>This website isn&apos;t available.</h1>
        <Link href="https://camrhia.com" style={{ color: '#5B6B8C', textDecoration: 'underline' }}>Explore Camrhia</Link>
      </div>
    )
  }
  const pr = result as Record<string, any>
  const ldName = String(pr.studio_name ?? pr.display_name ?? 'Photographer')
  const ldCity = String(pr.service_city ?? '').trim()
  const ldState = String(pr.service_state ?? '').trim()
  const ldFirst = (Array.isArray(pr.cover_paths) && pr.cover_paths.length > 0 ? pr.cover_paths[0] : pr.cover_path) as string | null
  const ldImage = photoUrl(ldFirst)
  const ldBio = typeof pr.bio === 'string' ? pr.bio.replace(/\s+/g, ' ').trim().slice(0, 300) : ''
  const ld: Record<string, any> = {
    '@context': 'https://schema.org',
    '@type': 'ProfessionalService',
    name: ldName,
    ...(ldBio ? { description: ldBio } : {}),
    ...(ldImage ? { image: ldImage } : {}),
    ...(ldCity || ldState ? { address: { '@type': 'PostalAddress', ...(ldCity ? { addressLocality: ldCity } : {}), ...(ldState ? { addressRegion: ldState } : {}) }, areaServed: [ldCity, ldState].filter(Boolean).join(', ') } : {}),
  }
  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(ld).replace(/</g, '\u003c') }} />
      <SiteView initial={pr} token={token} />
    </>
  )
}
