import { createHmac, timingSafeEqual } from 'crypto'
import { adminDb, userFromRequest } from '@/lib/stripeServer'
import { fillEmail } from '@/lib/emailDefaults'
import { renderEmail, esc } from '@/lib/emailRender'

export const FROM_ADDRESS = process.env.EMAIL_FROM_ADDRESS || 'bookings@camrhia.com'
const SITE = 'https://camrhia.com'

export type Audience = { exclude?: string[]; include?: string[] }
export type Person = { email: string; first: string; name: string; type: string }

export async function authUser(req: Request): Promise<{ id: string; email?: string } | null> {
  const auth: any = await (userFromRequest as any)(req)
  const user = auth?.user ?? auth
  return user?.id ? user : null
}

export function cleanAudience(a: any): Audience {
  const ex = Array.isArray(a?.exclude) ? a.exclude.filter((t: unknown) => typeof t === 'string').slice(0, 20000) : []
  const inc = Array.isArray(a?.include) ? a.include.filter((t: unknown) => typeof t === 'string' && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(t).trim())).slice(0, 5000) : []
  return { exclude: ex.map((e: string) => e.toLowerCase()), include: inc.map((e: string) => e.trim().toLowerCase()) }
}

const DESIGN_KEYS = ['banner_color', 'banner_font', 'body_color', 'body_font', 'button_color', 'banner_text_color', 'banner_title']
export function cleanDesign(d: any): Record<string, any> {
  const out: Record<string, any> = {}
  for (const k of DESIGN_KEYS) {
    const v = d?.[k]
    if (typeof v === 'string' && v && v.length <= 120) out[k] = v
  }
  if (typeof d?.logo_url === 'string' && (d.logo_url === '' || (/^https?:\/\//.test(d.logo_url) && d.logo_url.length <= 500))) out.logo_url = d.logo_url
  for (const k of ['banner_size', 'logo_size']) {
    const n = Number(d?.[k])
    if (Number.isFinite(n) && n > 0 && n < 1000) out[k] = n
  }
  if (typeof d?.show_name === 'boolean') out.show_name = d.show_name
  return out
}

function sigKey() {
  return process.env.CRON_SECRET || process.env.SUPABASE_SERVICE_ROLE_KEY || 'camrhia'
}
export function unsubSig(ownerId: string, email: string) {
  return createHmac('sha256', sigKey()).update(ownerId + ':' + email.toLowerCase()).digest('hex')
}
export function unsubOk(ownerId: string, email: string, sig: string) {
  const a = Buffer.from(unsubSig(ownerId, email))
  const b = Buffer.from(String(sig || ''))
  return a.length === b.length && timingSafeEqual(a, b)
}
export function unsubUrl(ownerId: string, email: string) {
  return SITE + '/unsubscribe?o=' + encodeURIComponent(ownerId) + '&e=' + encodeURIComponent(email.toLowerCase()) + '&s=' + unsubSig(ownerId, email)
}

export function fixLink(raw: string) {
  const t = String(raw || '').trim()
  if (!t) return ''
  return /^https?:\/\//i.test(t) ? t : 'https://' + t
}

export async function ownerContext(db: any, ownerId: string) {
  const [profR, userR] = await Promise.all([
    db.from('profiles').select('studio_name, display_name, email_design').eq('id', ownerId).maybeSingle(),
    db.auth.admin.getUserById(ownerId),
  ])
  const p: any = profR.data
  const studio: string = p?.studio_name || p?.display_name || 'Your photographer'
  return {
    studio,
    photographer: (p?.display_name as string) || studio,
    design: p?.email_design ?? null,
    email: (userR as any)?.data?.user?.email as string | undefined,
  }
}

export async function buildAudience(db: any, ownerId: string, aud: Audience): Promise<Person[]> {
  const { data } = await db
    .from('weddings')
    .select('names, client_email, session_type, status, booking_email_sent_at')
    .eq('owner_id', ownerId)
    .not('client_email', 'is', null)
    .is('canceled_at', null)
    .limit(20000)
  const { data: un } = await db.from('email_unsubscribes').select('email').eq('owner_id', ownerId).limit(20000)
  const off = new Set(((un ?? []) as any[]).map((r) => String(r.email).toLowerCase()))
  const ex = new Set((aud.exclude ?? []).map((e) => String(e).toLowerCase()))
  const seen = new Set<string>()
  const out: Person[] = []
  for (const r of (data ?? []) as any[]) {
    const e = String(r.client_email || '').trim().toLowerCase()
    if (!e || !e.includes('@') || off.has(e) || ex.has(e) || seen.has(e)) continue
    if (r.status === 'pending' && !r.booking_email_sent_at) continue
    seen.add(e)
    const name = String(r.names || '').trim()
    out.push({ email: e, first: name.split(' ')[0] || '', name, type: String(r.session_type || '') })
  }
  for (const raw of aud.include ?? []) {
    const e = String(raw || '').trim().toLowerCase()
    if (!e || !e.includes('@') || off.has(e) || seen.has(e)) continue
    seen.add(e)
    out.push({ email: e, first: '', name: '', type: '' })
  }
  return out
}

export async function snapshotRecipients(db: any, c: any): Promise<number> {
  const list = await buildAudience(db, c.owner_id, c.audience || {})
  const rows = list.map((r) => ({ campaign_id: c.id, owner_id: c.owner_id, email: r.email, first_name: r.first }))
  for (let i = 0; i < rows.length; i += 500) {
    await db.from('email_campaign_sends').upsert(rows.slice(i, i + 500), { onConflict: 'campaign_id,email', ignoreDuplicates: true })
  }
  return list.length
}

export function renderCampaign(o: { studio: string; design: any; subject: string; body: string; buttonLabel: string; buttonLink: string; vars: Record<string, string>; unsub: string }) {
  const subject = fillEmail(o.subject, o.vars)
  const bodyText = fillEmail(o.body, o.vars)
  const r = renderEmail({ studio: o.studio, bodyText, buttonLabel: o.buttonLabel || 'Learn more', link: fixLink(o.buttonLink), design: o.design })
  const foot = '<div style="text-align:center;padding:20px 16px;font-family:Arial,Helvetica,sans-serif;font-size:12px;line-height:1.6;color:#8a8a8a;">You are getting this because you have worked with ' + esc(o.studio) + '. <a href="' + esc(o.unsub) + '" style="color:#8a8a8a;">Unsubscribe</a></div>'
  const html = r.html.includes('</body>') ? r.html.replace('</body>', foot + '</body>') : r.html + foot
  const text = r.text + '\n\nUnsubscribe: ' + o.unsub
  return { subject, html, text }
}

export async function sendBatch(db: any, c: any, limit: number): Promise<{ sent: number; handled: number; remaining: number }> {
  const apiKey = process.env.RESEND_API_KEY
  if (!apiKey) return { sent: 0, handled: 0, remaining: 1 }
  const [ctx, unR, pendR] = await Promise.all([
    ownerContext(db, c.owner_id),
    db.from('email_unsubscribes').select('email').eq('owner_id', c.owner_id).limit(20000),
    db.from('email_campaign_sends').select('id, email, first_name').eq('campaign_id', c.id).is('sent_at', null).is('error', null).order('created_at', { ascending: true }).limit(limit),
  ])
  const off = new Set(((unR.data ?? []) as any[]).map((r) => String(r.email).toLowerCase()))
  const rows = (pendR.data ?? []) as any[]
  const fromName = ctx.studio.replace(/["<>]/g, '')
  const design = { ...(ctx.design || {}), ...(c.design || {}) }
  const todo: any[] = []
  const payload: any[] = []
  let skipped = 0
  for (const r of rows) {
    if (off.has(String(r.email).toLowerCase())) {
      await db.from('email_campaign_sends').update({ error: 'unsubscribed' }).eq('id', r.id)
      skipped++
      continue
    }
    const url = unsubUrl(c.owner_id, r.email)
    const m = renderCampaign({
      studio: ctx.studio,
      design,
      subject: c.subject,
      body: c.body,
      buttonLabel: c.button_label || '',
      buttonLink: c.button_link || '',
      vars: { client_first_name: r.first_name || 'there', studio_name: ctx.studio, photographer_name: ctx.photographer },
      unsub: url,
    })
    todo.push(r)
    payload.push({
      from: '"' + fromName + '" <' + FROM_ADDRESS + '>',
      to: [r.email],
      reply_to: ctx.email,
      subject: m.subject,
      html: m.html,
      text: m.text,
      headers: { 'List-Unsubscribe': '<' + url + '>', 'List-Unsubscribe-Post': 'List-Unsubscribe=One-Click' },
    })
  }
  let sent = 0
  if (payload.length) {
    const ids = todo.map((r) => r.id)
    const res = await fetch('https://api.resend.com/emails/batch', {
      method: 'POST',
      headers: { Authorization: 'Bearer ' + apiKey, 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    })
    if (res.ok) {
      await db.from('email_campaign_sends').update({ sent_at: new Date().toISOString() }).in('id', ids)
      sent = todo.length
    } else if (res.status !== 429 && res.status < 500) {
      await db.from('email_campaign_sends').update({ error: 'resend ' + res.status }).in('id', ids)
    }
  }
  const { count } = await db.from('email_campaign_sends').select('id', { count: 'exact', head: true }).eq('campaign_id', c.id).is('sent_at', null).is('error', null)
  const remaining = count ?? 0
  if (remaining === 0) await db.from('email_campaigns').update({ status: 'sent', finished_at: new Date().toISOString() }).eq('id', c.id)
  return { sent, handled: sent + skipped, remaining }
}
