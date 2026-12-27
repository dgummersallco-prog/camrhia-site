import { createHash } from 'node:crypto'

const sha256 = (v: string) =>
  createHash('sha256').update(v.trim().toLowerCase()).digest('hex')

export type MetaCapiEvent = {
  eventName: 'CompleteRegistration' | 'Subscribe'
  eventId: string
  eventSourceUrl?: string
  email?: string | null
  firstName?: string | null
  lastName?: string | null
  fbc?: string | null
  fbp?: string | null
  clientIp?: string | null
  clientUserAgent?: string | null
  value?: number
  currency?: string
}

/**
 * Sends a server-side Meta Conversions API event when both META_PIXEL_ID and
 * META_CAPI_TOKEN are set. Quietly no-ops when either env var is missing.
 */
export async function sendMetaCapiEvent(ev: MetaCapiEvent): Promise<{ ok: boolean; skipped?: boolean }> {
  const pixelId = process.env.META_PIXEL_ID
  const token = process.env.META_CAPI_TOKEN
  if (!pixelId || !token) return { ok: false, skipped: true }

  const userData: Record<string, unknown> = {}
  if (ev.email) userData.em = [sha256(ev.email)]
  if (ev.firstName) userData.fn = [sha256(ev.firstName)]
  if (ev.lastName) userData.ln = [sha256(ev.lastName)]
  if (ev.fbc) userData.fbc = ev.fbc
  if (ev.fbp) userData.fbp = ev.fbp
  if (ev.clientIp) userData.client_ip_address = ev.clientIp
  if (ev.clientUserAgent) userData.client_user_agent = ev.clientUserAgent

  const customData: Record<string, unknown> = {}
  if (typeof ev.value === 'number' && Number.isFinite(ev.value)) {
    customData.value = Math.round(ev.value * 100) / 100
    customData.currency = ev.currency ?? 'USD'
  }

  const payload = {
    data: [
      {
        event_name: ev.eventName,
        event_time: Math.floor(Date.now() / 1000),
        event_id: ev.eventId,
        action_source: 'website',
        ...(ev.eventSourceUrl ? { event_source_url: ev.eventSourceUrl } : {}),
        user_data: userData,
        ...(Object.keys(customData).length > 0 ? { custom_data: customData } : {}),
      },
    ],
  }

  try {
    const url = 'https://graph.facebook.com/v21.0/' + encodeURIComponent(pixelId) + '/events?access_token=' + encodeURIComponent(token)
    const res = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    })
    if (!res.ok) {
      const text = await res.text().catch(() => '')
      console.error('[meta capi] request failed:', res.status, text.slice(0, 300))
      return { ok: false }
    }
    return { ok: true }
  } catch (err) {
    console.error('[meta capi] error:', err instanceof Error ? err.message : err)
    return { ok: false }
  }
}
