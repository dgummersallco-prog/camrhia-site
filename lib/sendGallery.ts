import type { SupabaseClient } from '@supabase/supabase-js'

function localDate(iso: string): string {
  const d = new Date(iso)
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}

// Links a published gallery to the client's session and notifies the client's app (first send only).
// Returns an error message, or null on success.
export async function sendGalleryToClient(
  sb: SupabaseClient,
  o: { weddingId: string; coupleUserId?: string | null; token: string; expiresAt: string | null; pin: string; alreadySent: boolean },
): Promise<string | null> {
  const now = new Date().toISOString()
  const { error } = await sb
    .from('weddings')
    .update({
      gallery_url: `${window.location.origin}/g/${o.token}`,
      gallery_source: 'link',
      gallery_password: o.pin || null,
      gallery_expires_at: o.expiresAt ? localDate(o.expiresAt) : null,
      delivered: true,
      ...(o.alreadySent ? {} : { gallery_delivered_at: now, gallery_sent_at: now }),
    })
    .eq('id', o.weddingId)
  if (error) return error.message
  await sb.from('weddings').update({ shoot_completed_at: now }).eq('id', o.weddingId).is('shoot_completed_at', null)
  if (!o.alreadySent) {
    try {
      const { data: sess } = await sb.auth.getSession()
      const tk = sess.session?.access_token
      if (tk) await fetch('/api/gallery/email-client', { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + tk }, body: JSON.stringify({ weddingId: o.weddingId }) })
    } catch {
      // the email is a bonus; delivery already succeeded
    }
  }
  if (o.coupleUserId) {
    await sb.from('notifications').insert({
      user_id: o.coupleUserId,
      type: 'gallery_ready',
      title: o.alreadySent ? 'Your gallery was updated' : 'Your gallery is ready',
      body: o.alreadySent ? 'Your photographer updated your gallery. Tap to view your photos.' : 'Your photographer shared your gallery. Tap to view your photos.',
      wedding_id: o.weddingId,
    })
  }
  return null
}
