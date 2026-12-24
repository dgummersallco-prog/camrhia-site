import type { MetadataRoute } from 'next'
import { getAllPostMeta } from '@/lib/posts'
import { headers } from 'next/headers'
import { supabase } from '@/lib/supabase'

function platformSitemap(): MetadataRoute.Sitemap {
  const base = 'https://camrhia.com'

  const posts = getAllPostMeta().map((post) => ({
    url: `${base}/blog/${post.slug}`,
    lastModified: new Date(post.date),
    changeFrequency: 'monthly' as const,
    priority: 0.7,
  }))

  return [
    {
      url: base,
      lastModified: new Date(),
      changeFrequency: 'monthly',
      priority: 1,
    },
    {
      url: `${base}/blog`,
      lastModified: new Date(),
      changeFrequency: 'weekly',
      priority: 0.8,
    },
    ...posts,
    {
      url: `${base}/faq`,
      lastModified: new Date(),
      changeFrequency: 'monthly',
      priority: 0.8,
    },
    {
      url: `${base}/affiliate/signup`,
      lastModified: new Date(),
      changeFrequency: 'monthly',
      priority: 0.7,
    },
    {
      url: `${base}/support`,
      lastModified: new Date(),
      changeFrequency: 'monthly',
      priority: 0.5,
    },
    {
      url: `${base}/privacy`,
      lastModified: new Date(),
      changeFrequency: 'yearly',
      priority: 0.3,
    },
    {
      url: `${base}/terms`,
      lastModified: new Date(),
      changeFrequency: 'yearly',
      priority: 0.3,
    },
  ]
}

const isPlatformHost = (h: string) => !h || h === 'localhost' || h === 'camrhia.com' || h.endsWith('.camrhia.com') || h.endsWith('.netlify.app')

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const host = ((await headers()).get('host') ?? '').split(':')[0].toLowerCase()
  // sites.camrhia.com hosts photographer websites, so it must not list Camrhia's own marketing pages.
  if (host === 'sites.camrhia.com') return []
  if (isPlatformHost(host) || !supabase) return platformSitemap()
  const { data: token } = await supabase.rpc('resolve_custom_domain', { p_host: host })
  if (typeof token !== 'string' || !token) return platformSitemap()
  const { data } = await supabase.rpc('get_public_profile', { p_token: token })
  const r = (data ?? {}) as Record<string, any>
  const base = 'https://' + host
  const now = new Date()
  const galleries = (Array.isArray(r.site_galleries) ? r.site_galleries : []) as any[]
  const out: MetadataRoute.Sitemap = [{ url: base, lastModified: now, changeFrequency: 'monthly', priority: 1 }]
  if (galleries.length > 0) out.push({ url: base + '/galleries', lastModified: now, changeFrequency: 'monthly', priority: 0.8 })
  if (typeof r.bio === 'string' && r.bio.trim()) out.push({ url: base + '/about', lastModified: now, changeFrequency: 'yearly', priority: 0.7 })
  for (const g of galleries) if (g?.id) out.push({ url: base + '/g/' + g.id, lastModified: now, changeFrequency: 'monthly', priority: 0.6 })
  return out
}
