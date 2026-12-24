import type { MetadataRoute } from 'next'
import { headers } from 'next/headers'

export default async function robots(): Promise<MetadataRoute.Robots> {
  const host = ((await headers()).get('host') ?? '').split(':')[0].toLowerCase()
  const platform = !host || host === 'localhost' || host === 'camrhia.com' || host.endsWith('.camrhia.com') || host.endsWith('.netlify.app')
  if (host === 'sites.camrhia.com') return { rules: { userAgent: '*', allow: '/', disallow: ['/api/'] } }
  if (!platform) {
    return { rules: { userAgent: '*', allow: '/', disallow: ['/api/'] }, sitemap: 'https://' + host + '/sitemap.xml' }
  }
  return {
    rules: {
      userAgent: '*',
      allow: '/',
      disallow: ['/admin/', '/affiliate/dashboard', '/api/'],
    },
    sitemap: 'https://camrhia.com/sitemap.xml',
  }
}
