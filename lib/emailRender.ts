import { FONT_OPTIONS } from '@/lib/siteTheme'

export type EmailDesign = {
  banner_color?: string
  banner_font?: string
  body_color?: string
  body_font?: string
  button_color?: string
  footer_color?: string
  footer_line?: string
  website?: string
  instagram?: string
  facebook?: string
  tiktok?: string
  youtube?: string
  pinterest?: string
  button_labels?: Record<string, string>
  logo_url?: string
  logo_size?: number
  banner_size?: number
  show_name?: boolean
  banner_title?: string
  banner_text_color?: string
}

const OPTS = FONT_OPTIONS as Record<string, { label: string; family: string; cat: string; gf: string }>

const SOCIALS: [keyof EmailDesign, string, string][] = [
  ['instagram', 'Instagram', 'https://instagram.com/'],
  ['facebook', 'Facebook', 'https://facebook.com/'],
  ['tiktok', 'TikTok', 'https://tiktok.com/@'],
  ['youtube', 'YouTube', 'https://youtube.com/@'],
  ['pinterest', 'Pinterest', 'https://pinterest.com/'],
]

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
function socialUrl(base: string, v: string) {
  const t = v.trim()
  if (!t) return ''
  if (/^https?:\/\//i.test(t)) return t
  return base + t.replace(/^@/, '').replace(/^(www\.)?[a-z]+\.com\/@?/i, '')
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
  const footBg = hex(d.footer_color, '#F4F0EC')
  const bannerInk = hex(d.banner_text_color, textOn(banner))
  const bodyInk = textOn(bodyBg)
  const btnInk = textOn(btn)
  const footInk = textOn(footBg)
  const bannerFont = fontStack(d.banner_font)
  const bodyFont = fontStack(d.body_font)
  const link = safeUrl(opts.link)
  const logoUrl = d.logo_url ? safeUrl(d.logo_url) : ''
  const nameSize = Math.min(48, Math.max(14, Number(d.banner_size) || 26))
  const logoW = Math.min(320, Math.max(60, Number(d.logo_size) || 200))
  const nameHtml = esc((d.banner_title || '').trim() || opts.studio)
  const bannerInner = logoUrl
    ? '<img src="' + esc(logoUrl) + '" alt="' + esc(opts.studio) + '" width="' + logoW + '" style="display:block;margin:0 auto;width:' + logoW + 'px;max-width:100%;height:auto;border:0;">' + (d.show_name ? '<div style="margin-top:12px;">' + nameHtml + '</div>' : '')
    : nameHtml
  const paras = String(opts.bodyText || '').split(/\n\s*\n/).map((p) => '<p style="margin:0 0 16px 0;">' + esc(p).replace(/\n/g, '<br>') + '</p>').join('')

  const site = siteUrl(d.website || '')
  const links: string[] = []
  const textLinks: string[] = []
  if (site) {
    links.push('<a href="' + esc(site) + '" style="color:' + footInk + ';">' + esc(site.replace(/^https?:\/\//, '')) + '</a>')
    textLinks.push(site)
  }
  for (const [k, name, base] of SOCIALS) {
    const u = socialUrl(base, String(d[k] || ''))
    if (u && /^https?:\/\//i.test(u)) {
      links.push('<a href="' + esc(u) + '" style="color:' + footInk + ';">' + name + '</a>')
      textLinks.push(u)
    }
  }
  const footBits: string[] = []
  if (d.footer_line) footBits.push(esc(d.footer_line))
  if (links.length) footBits.push(links.join(' &nbsp;·&nbsp; '))
  const footer = footBits.length
    ? '<tr><td style="background:' + footBg + ';padding:24px 32px;font-family:' + bodyFont + ';font-size:13px;line-height:1.8;color:' + footInk + ';text-align:center;">' + footBits.join('<br>') + '</td></tr>'
    : ''

  const html =
    '<!DOCTYPE html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">' +
    fontLink([d.banner_font, d.body_font]) +
    '</head><body style="margin:0;padding:0;background:' + bodyBg + ';">' +
    '<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:' + bodyBg + ';"><tr><td align="center" style="padding:0;">' +
    '<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:560px;background:' + bodyBg + ';">' +
    '<tr><td style="background:' + banner + ';padding:32px 24px;text-align:center;font-family:' + bannerFont + ';font-size:' + nameSize + 'px;line-height:1.3;color:' + bannerInk + ';">' + bannerInner + '</td></tr>' +
    '<tr><td style="padding:32px 32px 8px 32px;font-family:' + bodyFont + ';font-size:16px;line-height:1.65;color:' + bodyInk + ';">' + paras + '</td></tr>' +
    (opts.link ? '<tr><td align="center" style="padding:8px 32px 32px 32px;"><a href="' + esc(link) + '" style="display:inline-block;background:' + btn + ';color:' + btnInk + ';font-family:' + bodyFont + ';font-size:16px;font-weight:bold;text-decoration:none;padding:14px 28px;border-radius:8px;">' + esc(opts.buttonLabel) + '</a></td></tr>' : '<tr><td style="padding:0 0 24px 0;"></td></tr>') +
    footer +
    '</table></td></tr></table></body></html>'

  const textParts = [String(opts.bodyText || '')]
  if (opts.link) textParts.push(opts.buttonLabel + ': ' + opts.link)
  if (d.footer_line) textParts.push(d.footer_line)
  if (textLinks.length) textParts.push(textLinks.join('\n'))
  return { html, text: textParts.join('\n\n') }
}
