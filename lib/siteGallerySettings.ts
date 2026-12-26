import type { SupabaseClient } from '@supabase/supabase-js'

export const WEBSITE_GALLERY_CATEGORIES = [
  'Weddings',
  'Engagements',
  'Couples',
  'Families',
  'Seniors',
  'Maternity',
  'Newborn',
  'Portraits',
  'Branding',
] as const

export function getHiddenGalleryIds(siteSettings: any): Set<string> {
  const arr = siteSettings?.hiddenGalleries
  if (!Array.isArray(arr)) return new Set()
  return new Set(arr.map((x) => String(x)).filter(Boolean))
}

export function getGalleryCategories(siteSettings: any): Record<string, string> {
  const raw = siteSettings?.galCategories
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return {}
  const out: Record<string, string> = {}
  for (const [k, v] of Object.entries(raw)) {
    if (typeof v === 'string' && v.trim()) out[k] = v.trim()
  }
  return out
}

export function isGalleryHidden(siteSettings: any, galleryId: string): boolean {
  return getHiddenGalleryIds(siteSettings).has(galleryId)
}

export async function saveWebsiteGalleryMeta(
  sb: SupabaseClient,
  uid: string,
  patch: { hiddenGalleries?: string[]; galCategories?: Record<string, string> },
): Promise<{ error: string | null }> {
  const { data, error: readErr } = await sb
    .from('profiles')
    .select('site_settings, site_draft')
    .eq('id', uid)
    .single()
  if (readErr) return { error: readErr.message }

  const curSettings =
    data?.site_settings && typeof data.site_settings === 'object' && !Array.isArray(data.site_settings)
      ? { ...(data.site_settings as Record<string, any>) }
      : {}

  if (patch.hiddenGalleries !== undefined) {
    curSettings.hiddenGalleries = Array.from(new Set(patch.hiddenGalleries.map(String).filter(Boolean)))
  }
  if (patch.galCategories !== undefined) {
    const clean: Record<string, string> = {}
    for (const [k, v] of Object.entries(patch.galCategories)) {
      if (typeof v === 'string' && v.trim()) clean[k] = v.trim()
    }
    curSettings.galCategories = clean
  }

  const updatePayload: Record<string, any> = { site_settings: curSettings }

  const rawDraft = data?.site_draft
  if (rawDraft && typeof rawDraft === 'object' && !Array.isArray(rawDraft)) {
    const nextDraft = { ...(rawDraft as Record<string, any>) }
    const draftSettings =
      nextDraft.site_settings && typeof nextDraft.site_settings === 'object' && !Array.isArray(nextDraft.site_settings)
        ? { ...(nextDraft.site_settings as Record<string, any>) }
        : {}
    if (patch.hiddenGalleries !== undefined) draftSettings.hiddenGalleries = curSettings.hiddenGalleries
    if (patch.galCategories !== undefined) draftSettings.galCategories = curSettings.galCategories
    nextDraft.site_settings = draftSettings
    updatePayload.site_draft = nextDraft
  }

  const { error: upErr } = await sb.from('profiles').update(updatePayload).eq('id', uid)
  return { error: upErr ? upErr.message : null }
}
