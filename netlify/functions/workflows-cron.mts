// Runs hourly on Netlify and triggers /api/cron/workflows securely.
// Requires CRON_SECRET set in Netlify environment variables (and optionally URL / SITE_URL).
export default async function handler() {
  const secret = process.env.CRON_SECRET
  if (!secret) {
    console.warn('[workflows-cron] CRON_SECRET is not set; skipping run.')
    return new Response(JSON.stringify({ ok: false, reason: 'missing CRON_SECRET' }), { status: 200 })
  }
  const base = process.env.SITE_URL || process.env.URL || 'https://camrhia.com'
  const res = await fetch(base.replace(/\/$/, '') + '/api/cron/workflows', {
    method: 'POST',
    headers: { Authorization: 'Bearer ' + secret },
  })
  const text = await res.text()
  return new Response(text, { status: res.status, headers: { 'Content-Type': 'application/json' } })
}

export const config = {
  schedule: '0 * * * *',
}
