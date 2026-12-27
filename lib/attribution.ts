// First-party cookie helpers for web referral & UTM/fbclid attribution.

export const REF_COOKIE = 'cam_ref'
export const FIRST_TOUCH_COOKIE = 'cam_ft'
export const LAST_TOUCH_COOKIE = 'cam_lt'
export const ATTR_MAX_AGE = 60 * 60 * 24 * 30 // 30 days

export type TouchData = {
  utm_source?: string | null
  utm_medium?: string | null
  utm_campaign?: string | null
  utm_content?: string | null
  utm_term?: string | null
  fbclid?: string | null
  referrer?: string | null
}

const clean = (v: unknown, max = 120): string | null => {
  if (typeof v !== 'string') return null
  const s = v.trim().slice(0, max)
  return s ? s : null
}

export function sanitizeRefCode(v: unknown): string | null {
  if (typeof v !== 'string') return null
  const s = v.trim().slice(0, 64)
  return /^[A-Za-z0-9_-]{2,64}$/.test(s) ? s : null
}

export function sanitizeTouch(input: unknown): TouchData | null {
  if (!input || typeof input !== 'object') return null
  const raw = input as Record<string, unknown>
  const out: TouchData = {
    utm_source: clean(raw.utm_source, 80),
    utm_medium: clean(raw.utm_medium, 80),
    utm_campaign: clean(raw.utm_campaign, 120),
    utm_content: clean(raw.utm_content, 120),
    utm_term: clean(raw.utm_term, 120),
    fbclid: clean(raw.fbclid, 200),
    referrer: clean(raw.referrer, 200),
  }
  return Object.values(out).some(Boolean) ? out : null
}

export function parseCookies(header: string | null | undefined): Record<string, string> {
  const out: Record<string, string> = {}
  if (!header) return out
  for (const part of header.split(';')) {
    const idx = part.indexOf('=')
    if (idx < 0) continue
    const k = part.slice(0, idx).trim()
    const v = part.slice(idx + 1).trim()
    if (!k) continue
    try { out[k] = decodeURIComponent(v) } catch { out[k] = v }
  }
  return out
}

function parseTouchJson(raw: string | undefined): TouchData | null {
  if (!raw) return null
  try { return sanitizeTouch(JSON.parse(raw)) } catch { return null }
}

export function readAttributionCookies(cookieHeader: string | null | undefined): {
  refCode: string | null
  firstTouch: TouchData | null
  lastTouch: TouchData | null
  fbc: string | null
  fbp: string | null
} {
  const c = parseCookies(cookieHeader)
  return {
    refCode: sanitizeRefCode(c[REF_COOKIE]),
    firstTouch: parseTouchJson(c[FIRST_TOUCH_COOKIE]),
    lastTouch: parseTouchJson(c[LAST_TOUCH_COOKIE]),
    fbc: c._fbc ?? null,
    fbp: c._fbp ?? null,
  }
}

export function touchFromSearchParams(params: URLSearchParams, referrer?: string | null): TouchData | null {
  let refHost: string | null = null
  if (referrer) {
    try {
      const h = new URL(referrer).hostname.replace(/^www\./, '').toLowerCase()
      if (h && !h.endsWith('camrhia.com')) refHost = h
    } catch {
      refHost = null
    }
  }
  return sanitizeTouch({
    utm_source: params.get('utm_source'),
    utm_medium: params.get('utm_medium'),
    utm_campaign: params.get('utm_campaign'),
    utm_content: params.get('utm_content'),
    utm_term: params.get('utm_term'),
    fbclid: params.get('fbclid'),
    referrer: refHost,
  })
}

export function setClientCookie(name: string, value: string, maxAge: number = ATTR_MAX_AGE) {
  if (typeof document === 'undefined') return
  const secure = window.location.protocol === 'https:' ? '; Secure' : ''
  document.cookie = name + '=' + encodeURIComponent(value) + '; Max-Age=' + maxAge + '; Path=/; SameSite=Lax' + secure
}

export function readClientCookie(name: string): string | null {
  if (typeof document === 'undefined') return null
  const c = parseCookies(document.cookie)
  return c[name] ?? null
}
