import { FONT_OPTIONS } from '@/lib/siteTheme'

export type EmailDesign = {
  banner_color?: string
  banner_font?: string
  body_color?: string
  body_font?: string
  button_color?: string
  footer_line?: string
  website?: string
  instagram?: string
}

const OPTS = FONT_OPTIONS as Record<string, { label: string; family: string; cat: string; gf: string }>

export function esc(s: string) {
  return String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')
}
function hex(v: string | undefined, fb: string) {
  return v && /^#[0-9a-fA-F]{6}$/.test(v) ? v : fb
}
function safeUrl(u: string) {
  return /^https?:\/\//i.test(u) ? u : '#'
}
function siteUrl(u: string) {
  const t = u.trim()
  if (!t) return ''
  return /^https?:\/\//i.test(t) ? t : 'https://' + t
}
function igUrl(u: string) {
  const t = u.trim()
  if (!t) return ''
  if (/^https?:\/\//i.test(t)) return t
  return 'https://instagram.com/' + t.replace(/^@/, '').replace(/^instagram\.com\//i, '')
}
export function textOn(bg: string) {
  const h = bg.replace('#', '')
  const r = parseInt(h.slice(0, 2), 16), g = parseInt(h.slice(2, 4), 16), b = parseInt(h.slice(4, 6), 16)
  return (0.299 * r + 0.587 * g + 0.114 * b) / 255 > 0.6 ? '#2A1F24' : '#FFFFFF'
}
export function fontStack(key?: string) {
  const f = key ? OPTS[key] : undefined
  if (!f) return "Georgia, 'Times New Roman', serif"
  const base = String(f.family).replace(/"/g, "'").replace(/,\s*(serif|sans-serif|cursive|fantasy|monospace)\s*$/i, '')
  const sans = /sans/i.test(String(f.cat))
  return base + ', ' + (sans ? 'Arial, Helvetica, sans-serif' : "Georgia, 'Times New Roman', serif")
}
function fontLink(keys: (string | undefined)[]) {
  const names = Array.from(new Set(keys.map((k) => (k && OPTS[k] ? String(OPTS[k].gf).split(':')[0] : '')).filter(Boolean)))
  if (!names.length) return ''
  return '<link href="https://fonts.googleapis.com/css2?family=' + names.join('&family=') + '&display=swap" rel="stylesheet">'
}

export function renderEmail(opts: { studio: string; bodyText: string; buttonLabel: string; link: string; design?: EmailDesign | null }): { html: string; text: string } {
  const d = opts.design || {}
  const banner = hex(d.banner_color, '#B59882')
  const bodyBg = hex(d.body_color, '#FFFFFF')
  const btn = hex(d.button_color, '#2A1F24')
  const bannerInk = textOn(banner)
  const bodyInk = textOn(bodyBg)
  const btnInk = textOn(btn)
  const bannerFont = fontStack(d.banner_font)
  const bodyFont = fontStack(d.body_font)
  const link = safeUrl(opts.link)
  const paras = String(opts.bodyText || '').split(/\n\s*\n/).map((p) => '<p style="margin:0 0 16px 0;">' + esc(p).replace(/\n/g, '<br>') + '</p>').join('')

  const site = siteUrl(d.website || '')
  const ig = igUrl(d.instagram || '')
  const footBits: string[] = []
  if (d.footer_line) footBits.push(esc(d.footer_line))
  const links: string[] = []
  if (site) links.push('<a href="' + esc(site) + '" style="color:' + bodyInk + ';">' + esc(site.replace(/^https?:\/\//, '')) + '</a>')
  if (ig) links.push('<a href="' + esc(ig) + '" style="color:' + bodyInk + ';">Instagram</a>')
  if (links.length) footBits.push(links.join(' &nbsp;·&nbsp; '))
  const footer = footBits.length
    ? '<tr><td style="padding:0 32px 28px 32px;font-family:' + bodyFont + ';font-size:13px;line-height:1.6;color:' + bodyInk + ';opacity:0.75;text-align:center;">' + footBits.join('<br>') + '</td></tr>'
    : ''

  const html =
    '<!DOCTYPE html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">' +
    fontLink([d.banner_font, d.body_font]) +
    '</head><body style="margin:0;padding:0;background:#F4F0EC;">' +
    '<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#F4F0EC;"><tr><td align="center" style="padding:24px 12px;">' +
    '<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:560px;background:' + bodyBg + ';border-radius:12px;overflow:hidden;">' +
    '<tr><td style="background:' + banner + ';padding:32px 24px;text-align:center;font-family:' + bannerFont + ';font-size:26px;line-height:1.3;color:' + bannerInk + ';">' + esc(opts.studio) + '</td></tr>' +
    '<tr><td style="padding:32px 32px 8px 32px;font-family:' + bodyFont + ';font-size:16px;line-height:1.65;color:' + bodyInk + ';">' + paras + '</td></tr>' +
    '<tr><td align="center" style="padding:8px 32px 32px 32px;"><a href="' + esc(link) + '" style="display:inline-block;background:' + btn + ';color:' + btnInk + ';font-family:' + bodyFont + ';font-size:16px;font-weight:bold;text-decoration:none;padding:14px 28px;border-radius:8px;">' + esc(opts.buttonLabel) + '</a></td></tr>' +
    footer +
    '</table></td></tr></table></body></html>'

  const textParts = [String(opts.bodyText || ''), opts.buttonLabel + ': ' + opts.link]
  if (d.footer_line) textParts.push(d.footer_line)
  if (site) textParts.push(site)
  if (ig) textParts.push(ig)
  return { html, text: textParts.join('\n\n') }
}
