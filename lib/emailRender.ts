export type EmailLook = 'soft' | 'bold' | 'editorial'

export type EmailDesign = {
  look?: EmailLook
  button_color?: string
  button_text?: string
  logo_url?: string
  hero_url?: string
  photos?: string[]
  footer_line?: string
  website?: string
  instagram?: string
}

type Look = {
  label: string
  outer: string; card: string; ink: string; soft: string; accent: string
  head: string; body: string
}

export const EMAIL_LOOKS: Record<EmailLook, Look> = {
  soft: {
    label: 'Soft', outer: '#f6f1ec', card: '#ffffff', ink: '#2A1F24', soft: '#8a7a72', accent: '#b59882',
    head: "Georgia, 'Times New Roman', serif", body: "Georgia, 'Times New Roman', serif",
  },
  bold: {
    label: 'Bold', outer: '#000000', card: '#111111', ink: '#ffffff', soft: '#a8a8a8', accent: '#e8ff3a',
    head: "'Arial Black', Arial, Helvetica, sans-serif", body: 'Arial, Helvetica, sans-serif',
  },
  editorial: {
    label: 'Editorial', outer: '#ffffff', card: '#ffffff', ink: '#1a1a1a', soft: '#777777', accent: '#1a1a1a',
    head: "Georgia, 'Times New Roman', serif", body: 'Arial, Helvetica, sans-serif',
  },
}

const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')
const safeUrl = (u?: string) => { const s = String(u ?? '').trim(); return /^https:\/\/[^\s"'<>]+$/i.test(s) ? s : '' }
const hex = (c?: string | null) => (c && /^#[0-9a-fA-F]{6}$/.test(c) ? c : '')
const siteUrl = (u?: string) => {
  let s = String(u ?? '').trim()
  if (!s) return ''
  if (!/^https?:\/\//i.test(s)) s = 'https://' + s
  return safeUrl(s.replace(/^http:\/\//i, 'https://'))
}
const igUrl = (h?: string) => {
  const s = String(h ?? '').trim().replace(/^https?:\/\/(www\.)?instagram\.com\//i, '').replace(/^@/, '').replace(/\/$/, '')
  return /^[A-Za-z0-9._]{1,30}$/.test(s) ? 'https://instagram.com/' + s : ''
}
function textOn(c: string) {
  const n = parseInt(c.slice(1), 16)
  const r = (n >> 16) & 255, g = (n >> 8) & 255, b = n & 255
  return (r * 299 + g * 587 + b * 114) / 1000 > 150 ? '#111111' : '#ffffff'
}

export function renderEmail(o: {
  studio: string
  bodyText: string
  buttonLabel: string
  link: string
  design?: EmailDesign | null
}): { html: string; text: string } {
  const d: EmailDesign = o.design ?? {}
  const lookKey: EmailLook = d.look && EMAIL_LOOKS[d.look] ? d.look : 'soft'
  const L = EMAIL_LOOKS[lookKey]
  const accent = hex(d.button_color) || L.accent
  const label = (d.button_text ?? '').trim() || o.buttonLabel

  const logo = safeUrl(d.logo_url)
  const headStyle =
    lookKey === 'bold'
      ? 'font-family:' + L.head + ';font-size:24px;letter-spacing:0.04em;text-transform:uppercase;color:' + accent
      : lookKey === 'editorial'
        ? 'font-family:' + L.head + ';font-size:22px;letter-spacing:0.08em;text-transform:uppercase;color:' + L.ink
        : 'font-family:' + L.body + ';font-size:12px;letter-spacing:0.2em;text-transform:uppercase;color:' + L.soft
  const header =
    '<tr><td align="center" style="padding:28px 32px 8px">' +
    (logo
      ? '<img src="' + logo + '" alt="' + esc(o.studio) + '" width="180" style="display:block;margin:0 auto;max-width:180px;height:auto;border:0">'
      : '<div style="' + headStyle + '">' + esc(o.studio) + '</div>') +
    '</td></tr>'

  const hero = safeUrl(d.hero_url)
  const heroRow = hero
    ? '<tr><td style="padding:16px 0 0"><img src="' + hero + '" alt="" width="560" style="display:block;width:100%;max-width:560px;height:auto;border:0"></td></tr>'
    : ''

  const paragraphs = o.bodyText
    .split(/\n{2,}/)
    .map((p) => '<p style="margin:0 0 16px;font-family:' + L.body + ';font-size:16px;line-height:1.6;color:' + L.ink + '">' + esc(p).replace(/\n/g, '<br>') + '</p>')
    .join('')
  const button =
    '<p style="margin:28px 0 0"><a href="' + o.link + '" style="display:inline-block;background:' + accent + ';color:' + textOn(accent) +
    ';text-decoration:none;padding:14px 28px;border-radius:999px;font-family:Arial,Helvetica,sans-serif;font-size:15px">' + esc(label) + '</a></p>'
  const bodyRow = '<tr><td style="padding:24px 32px 8px">' + paragraphs + button + '</td></tr>'

  const photos = (d.photos ?? []).map(safeUrl).filter(Boolean).slice(0, 3)
  const photoRow = photos.length
    ? '<tr><td style="padding:16px 28px 0"><table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr>' +
      photos.map((p) => '<td width="' + Math.floor(100 / photos.length) + '%" style="padding:4px"><img src="' + p + '" alt="" style="display:block;width:100%;height:auto;border:0"></td>').join('') +
      '</tr></table></td></tr>'
    : ''

  const site = siteUrl(d.website)
  const ig = igUrl(d.instagram)
  const links: string[] = []
  if (site) links.push('<a href="' + site + '" style="color:' + L.soft + '">' + esc(site.replace(/^https:\/\//, '').replace(/\/$/, '')) + '</a>')
  if (ig) links.push('<a href="' + ig + '" style="color:' + L.soft + '">Instagram</a>')
  const line = (d.footer_line ?? '').trim()
  const footerInner = (line ? '<div>' + esc(line) + '</div>' : '') + (links.length ? '<div style="margin-top:6px">' + links.join(' &nbsp;·&nbsp; ') + '</div>' : '')
  const footer = footerInner
    ? '<tr><td align="center" style="padding:24px 32px 28px;font-family:Arial,Helvetica,sans-serif;font-size:12px;line-height:1.5;color:' + L.soft + '">' + footerInner + '</td></tr>'
    : '<tr><td style="padding:12px"></td></tr>'

  const html =
    '<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:' + L.outer + '"><tr><td align="center" style="padding:24px 12px">' +
    '<table role="presentation" width="560" cellpadding="0" cellspacing="0" style="width:100%;max-width:560px;background:' + L.card + ';border-radius:16px;overflow:hidden">' +
    header + heroRow + bodyRow + photoRow + footer +
    '</table></td></tr></table>'

  const text =
    o.bodyText + '\n\n' + label + ': ' + o.link +
    (line ? '\n\n' + line : '') + (site ? '\n' + site : '') + (ig ? '\n' + ig : '')
  return { html, text }
}
