'use client'

import { useRouter } from 'next/navigation'
import { supabase } from '@/lib/supabase'
import SceneSidebar from '@/app/components/SceneSidebar'

export function GallerySidebar({ active }: { active: 'galleries' | 'collections' | 'homepage' | 'send' | 'site' | 'photos' | 'reviews' | 'storage' }) {
  const router = useRouter()
  return (
    <SceneSidebar
      groups={[
        { items: [{ href: '/dashboard', label: 'Home', icon: 'M3 10.5 12 3l9 7.5V20a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z' }] },
        { label: 'Galleries', items: [{ href: '/galleries', label: 'Client galleries' }, { href: '/galleries/collections', label: 'Collections' }, { href: '/galleries/homepage', label: 'Showcase' }] },
        { label: 'Website', items: [{ href: '/galleries/site', label: 'Website galleries' }, { href: '/galleries/photos', label: 'Website photos' }, { href: '/galleries/reviews', label: 'Reviews' }] },
        { label: 'Account', items: [{ href: '/storage', label: 'Storage' }] },
      ]}
      activeHref={active === 'homepage' ? '/galleries/homepage' : active === 'collections' ? '/galleries/collections' : active === 'storage' ? '/storage' : active === 'send' ? '/galleries/send' : active === 'site' ? '/galleries/site' : active === 'photos' ? '/galleries/photos' : active === 'reviews' ? '/galleries/reviews' : '/galleries'}
      homeHref="/galleries"
      onSignOut={async () => { if (supabase) await supabase.auth.signOut(); router.push('/login') }}
    />
  )
}
