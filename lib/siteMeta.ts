import type { Metadata } from 'next'
import { supabase } from '@/lib/supabase'

const STORAGE_BASE = process.env.NEXT_PUBLIC_SUPABASE_URL
  ? process.env.NEXT_PUBLIC_SUPABASE_URL + '/storage/v1/object/public/portfolio/'
  : ''

function photoUrl(path: unknown): string | null {
  if (typeof path !== 'string' || !path) return null
  return path.startsWith('http') || path.startsWith('/') ? path : STORAGE_BASE + path
}

export async function loadPublicProfile(token: string): Promise<Record<string, any> | null> {
  if (!supabase) return null
  const { data } = await supabase.rpc('get_public_profile', { p_token: token })
  return data ? (data as Record<string, any>) : null
}

export async function tokenForSlug(slug: string): Promise<string | null> {
  if (!supabase) return null
  const { data } = await supabase.rpc('get_token_by_slug', { p_slug: slug })
  return typeof data === 'string' && data ? data : null
}

// Title, description and preview image for a photographer's public website.
// Uses the photographer's own search title and description when they set them (stored in site_settings.seo,
// no new database columns needed), otherwise builds them from the studio name and city.
// The preview image is the hero photo, then the cover photo.
export function siteMetadata(m: Record<string, any> | null, pageLabel?: string): Metadata {
  if (!m) return { title: 'Website not available' }
  const name = String(m.studio_name ?? '').trim() || String(m.display_name ?? '').trim() || 'Photographer'
  const place = [m.service_city, m.service_state].filter(Boolean).join(', ')
  const city = String(m.service_city ?? '').trim()
  const seo = ((m.site_settings ?? {}) as Record<string, any>).seo ?? {}
  const customTitle = typeof seo.title === 'string' ? seo.title.trim() : ''
  const customDesc = typeof seo.description === 'string' ? seo.description.trim() : ''
  const baseTitle = customTitle || (city ? city + ' photographer · ' + name : place ? name + ' · ' + place : name)
  const title = pageLabel ? pageLabel + ' · ' + (customTitle || name) : baseTitle
  const bio = typeof m.bio === 'string' ? m.bio.replace(/\s+/g, ' ').trim() : ''
  const description = customDesc || (bio ? (bio.length > 155 ? bio.slice(0, 152) + '...' : bio) : name + ' is a photographer' + (place ? ' serving ' + place : '') + '. See their work and request a date.')
  const hero = (m.site_settings ?? {}) as Record<string, any>
  const heroFirst = Array.isArray(hero.hero?.photos) ? hero.hero.photos.find((p: unknown) => typeof p === 'string' && p) : null
  const cover = (Array.isArray(m.cover_paths) && m.cover_paths.length > 0 ? m.cover_paths[0] : m.cover_path) as string | null
  const image = photoUrl(heroFirst) ?? photoUrl(cover)
  return {
    title,
    description,
    openGraph: { title, description, type: 'website', siteName: name, ...(image ? { images: [{ url: image }] } : {}) },
    twitter: { card: image ? 'summary_large_image' : 'summary', title, description, ...(image ? { images: [image] } : {}) },
  }
}

export function photoUrlForMeta(path: unknown): string | null {
  return photoUrl(path)
}
