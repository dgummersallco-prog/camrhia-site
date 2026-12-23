import type { Metadata } from 'next'

const SITE = 'https://camrhia.com'

// Gives a page its own canonical address and share-preview address.
export function withSeo(m: { title: string; description: string }, path: string, type: 'website' | 'article' = 'website'): Metadata {
  return {
    ...m,
    alternates: { canonical: SITE + path },
    openGraph: {
      title: m.title,
      description: m.description,
      url: SITE + path,
      siteName: 'Camrhia',
      type,
      images: [{ url: '/shots/home.jpg', width: 1200, height: 630, alt: 'Camrhia photographer dashboard' }],
    },
    twitter: {
      card: 'summary_large_image',
      title: m.title,
      description: m.description,
      images: ['/shots/home.jpg'],
    },
  }
}
