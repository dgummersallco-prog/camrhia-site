export type FontCat = 'serif' | 'sans' | 'script' | 'display'
type FontOpt = { label: string; family: string; gf: string; cat: FontCat; weights: number[] }

const GENERIC: Record<FontCat, string> = {
  serif: 'Georgia, serif',
  sans: 'system-ui, sans-serif',
  script: 'cursive',
  display: 'Georgia, serif',
}
function mk(label: string, cat: FontCat, gf?: string): FontOpt {
  const g = gf ?? label.replace(/ /g, '+')
  const m = /wght@([0-9;]+)/.exec(g)
  const weights = m ? m[1].split(';').map(Number) : [400]
  return { label, cat, family: `'${label}', ${GENERIC[cat]}`, gf: g, weights }
}

const LEGACY: Record<string, FontOpt> = {
  cormorant: mk('Cormorant Garamond', 'serif', 'Cormorant+Garamond:wght@400;500;600'),
  playfair: mk('Playfair Display', 'serif', 'Playfair+Display:wght@400;500;600'),
  dmserif: mk('DM Serif Display', 'serif', 'DM+Serif+Display'),
  bodoni: mk('Bodoni Moda', 'serif', 'Bodoni+Moda:wght@400;500;600'),
  italiana: mk('Italiana', 'serif', 'Italiana'),
  lora: mk('Lora', 'serif', 'Lora:wght@400;500'),
  josefin: mk('Josefin Sans', 'sans', 'Josefin+Sans:wght@300;400;600'),
  montserrat: mk('Montserrat', 'sans', 'Montserrat:wght@300;400;500;600'),
  worksans: mk('Work Sans', 'sans', 'Work+Sans:wght@300;400;500'),
  raleway: mk('Raleway', 'sans', 'Raleway:wght@300;400;500;600'),
}

const MORE: [string, FontCat][] = [
  ['EB Garamond', 'serif'], ['Libre Baskerville', 'serif'], ['Cinzel', 'serif'], ['Cormorant', 'serif'],
  ['Cormorant Infant', 'serif'], ['Marcellus', 'serif'], ['Gilda Display', 'serif'], ['Prata', 'serif'],
  ['Abril Fatface', 'serif'], ['Fraunces', 'serif'], ['Crimson Text', 'serif'], ['Spectral', 'serif'],
  ['Libre Caslon Text', 'serif'], ['Old Standard TT', 'serif'], ['Rufina', 'serif'], ['Yeseva One', 'serif'],
  ['Bellefair', 'serif'], ['Noto Serif Display', 'serif'], ['Young Serif', 'serif'], ['Instrument Serif', 'serif'],
  ['Newsreader', 'serif'],
  ['Inter', 'sans'], ['Poppins', 'sans'], ['Jost', 'sans'], ['Lato', 'sans'], ['Open Sans', 'sans'],
  ['Nunito Sans', 'sans'], ['Manrope', 'sans'], ['DM Sans', 'sans'], ['Outfit', 'sans'], ['Figtree', 'sans'],
  ['Karla', 'sans'], ['Quicksand', 'sans'], ['Questrial', 'sans'], ['Tenor Sans', 'sans'], ['Syncopate', 'sans'],
  ['Archivo', 'sans'], ['Space Grotesk', 'sans'], ['Cabin', 'sans'], ['Mulish', 'sans'], ['Poiret One', 'sans'],
  ['Didact Gothic', 'sans'], ['Urbanist', 'sans'], ['Albert Sans', 'sans'],
  ['Great Vibes', 'script'], ['Allura', 'script'], ['Dancing Script', 'script'], ['Pinyon Script', 'script'],
  ['Parisienne', 'script'], ['Sacramento', 'script'], ['Alex Brush', 'script'], ['Playball', 'script'],
  ['Tangerine', 'script'], ['Italianno', 'script'], ['Satisfy', 'script'], ['Mrs Saint Delafield', 'script'],
  ['La Belle Aurore', 'script'], ['Cookie', 'script'],
  ['Monsieur La Doulaise', 'script'], ['Ballet', 'script'], ['Petit Formal Script', 'script'], ['Imperial Script', 'script'],
  ['Bebas Neue', 'display'], ['Oswald', 'display'], ['Anton', 'display'], ['Limelight', 'display'],
  ['Julius Sans One', 'display'], ['Federo', 'display'], ['Barlow Condensed', 'display'],
  ['Space Mono', 'display'], ['DM Mono', 'display'], ['IBM Plex Mono', 'display'], ['Courier Prime', 'display'], ['JetBrains Mono', 'display'],
]

const W: Record<string, string> = {
  'Inter': '100;200;300;400;500;600;700',
  'Poppins': '100;200;300;400;500;600;700',
  'Jost': '100;200;300;400;500;600;700',
  'Lato': '100;300;400;700',
  'Open Sans': '300;400;500;600;700',
  'Nunito Sans': '200;300;400;600;700',
  'Manrope': '200;300;400;500;600;700',
  'DM Sans': '100;200;300;400;500;600;700',
  'Outfit': '100;200;300;400;500;600;700',
  'Urbanist': '100;200;300;400;500;600;700',
  'Oswald': '200;300;400;500;600;700',
  'Fraunces': '100;200;300;400;500;600;700',
  'Cormorant': '300;400;500;600;700',
  'Barlow Condensed': '100;200;300;400;500;600;700',
  'Archivo': '100;200;300;400;500;600;700',
  'Mulish': '200;300;400;500;600;700',
  'Karla': '200;300;400;500;600;700',
  'Quicksand': '300;400;500;600;700',
  'Spectral': '200;300;400;500;600;700',
  'EB Garamond': '400;500;600;700',
  'Cinzel': '400;500;600;700',
}
export const FONT_OPTIONS: Record<string, FontOpt> = { ...LEGACY }
for (const [label, cat] of MORE) {
  const key = label.toLowerCase().replace(/[^a-z0-9]/g, '')
  if (!FONT_OPTIONS[key]) FONT_OPTIONS[key] = mk(label, cat, W[label] ? label.replace(/ /g, '+') + ':wght@' + W[label] : undefined)
}

const SYS: [string, string, FontCat, string][] = [
  ['Times New Roman', "'Times New Roman', Times, Tinos, serif", 'serif', 'Tinos:wght@400;700'],
  ['Georgia', "Georgia, Gelasio, serif", 'serif', 'Gelasio:wght@400;500;600;700'],
  ['Cambria', "Cambria, Caladea, serif", 'serif', 'Caladea:wght@400;700'],
  ['Arial', "Arial, Arimo, sans-serif", 'sans', 'Arimo:wght@400;500;600;700'],
  ['Helvetica', "'Helvetica Neue', Helvetica, Arimo, sans-serif", 'sans', 'Arimo:wght@400;500;600;700'],
  ['Calibri', "Calibri, Carlito, sans-serif", 'sans', 'Carlito:wght@400;700'],
  ['Courier New', "'Courier New', Courier, Cousine, monospace", 'display', 'Cousine:wght@400;700'],
]
for (const [label, family, cat, gf] of SYS) {
  FONT_OPTIONS[label.toLowerCase().replace(/[^a-z0-9]/g, '')] = { label, family, cat, gf, weights: [400, 700] }
}

export const PAIR_PRESETS: Record<string, { name: string; head: string; body: string }> = {
  serif: { name: 'Classic', head: 'cormorant', body: 'montserrat' },
  modern: { name: 'Modern', head: 'josefin', body: 'worksans' },
  romantic: { name: 'Romantic', head: 'playfair', body: 'lora' },
}

const tsh = (n: number, c?: string) => {
  const b = Math.min(40, Math.max(0, n))
  const col = /^#[0-9a-fA-F]{6}$/.test(c ?? '') ? (c as string) : '#000000'
  const o = Math.max(1, Math.round(b * 0.22))
  return `${o}px ${o}px ${Math.max(1, Math.round(b * 0.15))}px ${col}, ${o * 2}px ${o * 2}px ${Math.round(b * 0.6)}px color-mix(in srgb, ${col} 60%, transparent)`
}
const EL_DEF: Record<string, [number, number]> = { ab_num: [11, 11], bpk0: [11, 11], bpk1: [11, 11], bpk2: [11, 11], bpk3: [11, 11], bpk4: [11, 11], bpk5: [11, 11], bpk6: [11, 11], bpk7: [11, 11], bpk8: [11, 11], bpk9: [11, 11], bpk10: [11, 11], bpk11: [11, 11], bpd0: [12, 12], bpd1: [12, 12], bpd2: [12, 12], bpd3: [12, 12], bpd4: [12, 12], bpd5: [12, 12], bpd6: [12, 12], bpd7: [12, 12], bpd8: [12, 12], bpd9: [12, 12], bpd10: [12, 12], bpd11: [12, 12], bpt0: [54, 32], bpb0: [17, 17], bpt1: [54, 32], bpb1: [17, 17], bpt2: [54, 32], bpb2: [17, 17], bpt3: [54, 32], bpb3: [17, 17], bpt4: [54, 32], bpb4: [17, 17], bpt5: [54, 32], bpb5: [17, 17], bpt6: [54, 32], bpb6: [17, 17], bpt7: [54, 32], bpb7: [17, 17], bpt8: [54, 32], bpb8: [17, 17], bpt9: [54, 32], bpb9: [17, 17], bpt10: [54, 32], bpb10: [17, 17], bpt11: [54, 32], bpb11: [17, 17], gpc0: [11, 12], gpd0: [12, 14], gpb0: [11, 11], gpc1: [11, 12], gpd1: [12, 14], gpb1: [11, 11], gpc2: [11, 12], gpd2: [12, 14], gpb2: [11, 11], gpc3: [11, 12], gpd3: [12, 14], gpb3: [11, 11], gpc4: [11, 12], gpd4: [12, 14], gpb4: [11, 11], gpc5: [11, 12], gpd5: [12, 14], gpb5: [11, 11], gpc6: [11, 12], gpd6: [12, 14], gpb6: [11, 11], gpc7: [11, 12], gpd7: [12, 14], gpb7: [11, 11], gpc8: [11, 12], gpd8: [12, 14], gpb8: [11, 11], gpc9: [11, 12], gpd9: [12, 14], gpb9: [11, 11], gpc10: [11, 12], gpd10: [12, 14], gpb10: [11, 11], gpc11: [11, 12], gpd11: [12, 14], gpb11: [11, 11], gpt0: [32, 64], gpt1: [32, 64], gpt2: [32, 64], gpt3: [32, 64], gpt4: [32, 64], gpt5: [32, 64], gpt6: [32, 64], gpt7: [32, 64], gpt8: [32, 64], gpt9: [32, 64], gpt10: [32, 64], gpt11: [32, 64], gpg_title: [32, 64], gpg_count: [11, 12], gpg_back: [11, 11], gpg_date: [12, 14], gpg_line: [14, 16], gal_n0: [30, 30], gal_n1: [30, 30], gal_n2: [30, 30], gal_n3: [30, 30], gal_n4: [30, 30], gal_n5: [30, 30], gal_n6: [30, 30], gal_n7: [30, 30], gal_n8: [30, 30], gal_n9: [30, 30], gal_n10: [30, 30], gal_n11: [30, 30], tes_q0: [18, 18], tes_n0: [11, 11], tes_q1: [18, 18], tes_n1: [11, 11], tes_q2: [18, 18], tes_n2: [11, 11], tes_q3: [18, 18], tes_n3: [11, 11], tes_q4: [18, 18], tes_n4: [11, 11], tes_q5: [18, 18], tes_n5: [11, 11], ax1: [20, 22], ax2: [20, 22], ax3: [20, 22], ax4: [20, 22], ax5: [20, 22], ax6: [20, 22], ax7: [20, 22], ax8: [20, 22], ax9: [20, 22], ax10: [20, 22], ax11: [20, 22], ax12: [20, 22], ax13: [20, 22], ax14: [20, 22], ax15: [20, 22], ax16: [20, 22], blog_title: [48, 90], blog_intro: [16, 20], blog_ptitle: [24, 30], blog_excerpt: [15, 16], blog_date: [11, 12], blog_body: [17, 17], book_title: [34, 46], book_intro: [15, 15], ab_line: [11, 11], book_lab: [11, 11], book_step: [11, 11], book_faq: [24, 28], menu_links: [11, 11], menu_brand: [24, 24], ex_label: [11, 11], ex_title: [24, 30], ex_sub: [10, 11], con_msg: [15, 15], con_social: [11, 11], ft_line: [13, 13], ft_copy: [11, 11], gal_name: [30, 30], gal_count: [11, 11], gal_link: [11, 11], tes_quote: [18, 18], tes_name: [11, 11], about_text: [16, 16], pr_intro: [15, 15], pr_group: [12, 12], pr_name: [24, 24], pr_price: [30, 30], pr_list: [14, 14], pr_note: [14, 14], faq_q: [20, 20], faq_a: [15, 15], feat_title: [20, 22], hero_btn: [11, 11], air_label: [11, 11], air_more: [15, 15], ls_title: [26, 38], rom_kicker: [12, 13], rom_story: [56, 84], rom_more: [13, 13], ea_kicker: [13, 13], ea_para: [18, 22], ea_follow: [24, 30], pe_tag: [22, 28], iv_kicker: [20, 24], iv_tag: [11, 14], wi_hi: [32, 54], ju_kicker: [12, 17], ju_para: [16, 30], ju_s1t: [12, 18], ju_s1d: [12, 16], ju_s2t: [12, 18], ju_s2d: [12, 16], ju_s3t: [12, 18], ju_s3d: [12, 16], ca_sub: [18, 30], ca_bar: [12, 16], ca_w1: [13, 18], ca_w2: [13, 18], ca_w3: [13, 18], ca_w4: [13, 18], ce_p1: [15, 24], ce_p2: [15, 24], ol_kicker: [12, 16], ol_c1: [11, 15], ol_c2: [11, 15], ol_c3: [11, 15], ol_c4: [11, 15], mg_story: [30, 44], mg_text: [16, 21], li_kicker: [12, 16], li_para: [16, 21], li_meet: [30, 44], li_more: [12, 16], as_kicker: [12, 16], as_para: [16, 21], as_kind: [13, 18], as_q1: [16, 22], as_n1: [12, 16], as_q2: [16, 22], as_n2: [12, 16], as_q3: [16, 22], as_n3: [12, 16], sg_tag: [22, 34], sg_recent: [26, 38], ro_script: [56, 96], ro_c1: [14, 20], ro_c2: [14, 20], ro_c3: [14, 20], hz_kicker: [11, 15], hz_para: [16, 22], hz_quote: [22, 36], hz_name: [12, 16], sf_n1: [40, 64], sf_n2: [40, 64], sf_n3: [40, 64], sf_n4: [40, 64], sf_c1: [12, 16], sf_c2: [12, 16], sf_c3: [12, 16], cy_tag: [26, 42], cy_s1: [14, 20], cy_s2: [14, 20], cy_s3: [14, 20], la_vert: [11, 15], la_para: [17, 24], ir_l: [34, 56], ir_r: [34, 56], ir_issue: [16, 24], ir_t1: [13, 18], ir_t2: [13, 18], ir_t3: [13, 18], pr_kicker: [13, 18], pr_c1: [12, 16], pr_c2: [12, 16], pr_c3: [12, 16], pr_c4: [12, 16], th_tag: [22, 34], cl_p1: [16, 24], cl_p2: [16, 24], cl_p3: [16, 24], cl_p4: [16, 24], cl_p5: [16, 24], cl_sub: [24, 38], cl_t1: [12, 16], cl_t2: [12, 16], cl_t3: [12, 16], mi_t1: [13, 18], mi_t2: [13, 18], mi_t3: [13, 18], mi_t4: [13, 18], ya_script: [40, 64], ya_month: [22, 30], ya_calday: [9, 12], ya_caldate: [13, 20], ya_head: [38, 56], ya_para: [17, 24], ya_link: [13, 18], gs_title: [32, 72], gp_title: [32, 64], tes_title: [32, 72], faq_title: [32, 72], ab_h1: [32, 70], ab_h2: [32, 70], ab_h3: [32, 70], ab_p3: [17, 24], ab_by: [14, 24], ab_loves: [12, 19], ab_hi: [28, 51], ab_n1: [48, 96], ab_l1: [11, 19], ab_n2: [48, 96], ab_l2: [11, 19], ab_n3: [48, 96], ab_l3: [11, 19], ab_quote: [38, 96], ab_sig: [32, 58], ab_tag: [12, 22], ab_f1t: [18, 26], ab_f1d: [15, 19], ab_f2t: [18, 26], ab_f2d: [15, 19], ab_f3t: [18, 26], ab_f3d: [15, 19], ab_f4t: [18, 26], ab_f4d: [15, 19], ab_f5t: [18, 26], ab_f5d: [15, 19], soc_title: [28, 54], soc_handle: [16, 26], con_title: [24, 46] }
export const EL_KEYS = Object.keys(EL_DEF)
export const SECTION_KEYS = ['about', 'portfolio', 'investment', 'testimonials', 'faq', 'contact'] as const
export const DEFAULT_TITLES: Record<string, string> = {
  about: 'About', portfolio: 'Portfolio', investment: 'Investment', testimonials: 'Kind words', faq: 'FAQ', contact: "Let's connect",
}
export const NAV_DEFAULTS: Record<string, string> = {
  blog: 'Blog',
  home: 'Home', galleries: 'Galleries', about: 'About', book: 'Book',
}

function hex(v: unknown, d: string): string {
  return /^#[0-9a-fA-F]{3,8}$/.test(String(v ?? '')) ? String(v) : d
}
function pick<T extends string>(v: unknown, allowed: readonly T[], d: T): T {
  return (allowed as readonly string[]).includes(String(v)) ? (v as T) : d
}
function num(v: unknown, min: number, max: number, d: number): number {
  if (v === null || v === undefined || v === '') return d
  const n = Number(v)
  return Number.isFinite(n) ? Math.min(max, Math.max(min, n)) : d
}
function str(v: unknown): string | null {
  return typeof v === 'string' && v.trim() ? v.trim() : null
}
function pairNum(v: any, min: number, max: number, dp: number, dd: number) {
  return { phone: num(v?.phone, min, max, dp), desktop: num(v?.desktop, min, max, dd) }
}

export function resolveTheme(r: Record<string, any>) {
  const s = (r.site_settings ?? {}) as Record<string, any>
  const tpl = pick(r.site_template, ['editorial', 'split', 'minimal', 'framed', 'magazine', 'mosaic', 'peony', 'ivy', 'wisteria', 'juniper', 'camellia', 'cedar', 'olive', 'magnolia', 'lily', 'orchid', 'lotus', 'aster', 'fern', 'sage', 'rose', 'hazel', 'saffron', 'cypress', 'laurel', 'iris', 'poppy', 'thistle', 'clover', 'mimosa', 'yarrow'] as const, 'editorial')
  const preset = PAIR_PRESETS[r.site_font_pair as string] ?? PAIR_PRESETS.serif
  const headKey: string = FONT_OPTIONS[s.fonts?.head as string] ? (s.fonts.head as string) : preset.head
  const bodyKey: string = FONT_OPTIONS[s.fonts?.body as string] ? (s.fonts.body as string) : preset.body
  const bookKey: string | null = FONT_OPTIONS[s.availability?.font as string] ? (s.availability.font as string) : null
  const galKey: string | null = null
  const hwRaw = Number(s.fonts?.headWeight)
  const headWeight: number | null = Number.isFinite(hwRaw) && hwRaw >= 100 && hwRaw <= 900 ? hwRaw : null
  const accent = hex(r.site_accent, hex(r.accent_color, '#A9545F'))
  const bg = hex(s.colors?.bg, tpl === 'minimal' ? '#FFFFFF' : tpl === 'split' ? '#F6F1EA' : '#FAF7F2')
  const ink = hex(s.colors?.text, '#2A1F24')
  const tint = hex(s.colors?.tint, tpl === 'minimal' ? '#F7F5F2' : '#F0EAE1')
  const shape = pick(s.button?.shape, ['square', 'rounded', 'pill'] as const, 'square')
  const btnText = hex(s.button?.text, '#FFFFFF')

  const savedOrder: string[] = Array.isArray(s.order)
    ? (s.order as string[]).filter((k) => (SECTION_KEYS as readonly string[]).includes(k))
    : []
  const order: string[] = [...savedOrder, ...SECTION_KEYS.filter((k) => !savedOrder.includes(k))]

  const orderOf = (saved: unknown, def: string[]) => {
    const sv = Array.isArray(saved) ? (saved as string[]).filter((k) => def.includes(k)) : []
    return [...sv, ...def.filter((k) => !sv.includes(k))]
  }
  const customs = (Array.isArray(s.customs) ? (s.customs as any[]) : [])
    .filter((c) => c && typeof c.id === 'string' && ['home', 'about', 'galleries'].includes(c.page))
    .map((c) => ({ id: String(c.id), page: c.page as 'home' | 'about' | 'galleries', canvas: (c.canvas ?? {}) as any }))
  const customIds = (pg: string) => customs.filter((c) => c.page === pg).map((c) => c.id)
  const homeDef = ['explore', 'portfolio', 'testimonials', 'contact', ...customIds('home')]
  const hasEx = Array.isArray(s.order_home) && s.order_home.includes('explore')
  let orderHome: string[] = hasEx
    ? orderOf(s.order_home, homeDef)
    : (() => {
        const o = orderOf(s.order_home, homeDef.filter((k) => k !== 'explore'))
        o.splice(0, 0, 'explore')
        return o
      })().filter((k) => k !== 'portfolio')
  let orderBook: string[] = []
  let orderAbout = orderOf(s.order_about, ['about', 'investment', 'faq', 'aboutcta', ...customIds('about')])
  let orderGalleries = orderOf(s.order_galleries, ['portfolio', ...customIds('galleries')])

  const strc = s.structure && typeof s.structure === 'object' && s.structure.v === 1 ? (s.structure as Record<string, any>) : null
  const MOVABLE_KEYS = ['explore', 'portfolio', 'galsec', 'pricesec', 'testimonials', 'contact', 'about', 'investment', 'faq', 'aboutcta', 'social']
  const extraPages: { id: string; label: string; sections: string[] }[] = []
  const pagesOff: string[] = []
  if (strc) {
    const usedKeys = new Set<string>()
    const cleanKeys = (a: unknown, pg: string): string[] => {
      const out: string[] = []
      for (const k of Array.isArray(a) ? (a as unknown[]) : []) {
        if (typeof k !== 'string' || usedKeys.has(k) || k === 'aboutcta') continue
        if (!MOVABLE_KEYS.includes(k) && !customIds(pg).includes(k)) continue
        usedKeys.add(k)
        out.push(k)
      }
      return out
    }
    orderHome = cleanKeys(strc.home, 'home')
    orderAbout = cleanKeys(strc.about, 'about')
    orderBook = cleanKeys(strc.book, '__none')
    orderGalleries = cleanKeys(strc.galleries, 'galleries')
    for (const p of (Array.isArray(strc.extra) ? (strc.extra as any[]) : []).slice(0, 8)) {
      const id = typeof p?.id === 'string' ? p.id : ''
      if (!/^[a-z0-9-]{1,24}$/.test(id) || ['home', 'about', 'galleries', 'book', 'p', 'site'].includes(id) || extraPages.some((e) => e.id === id)) continue
      const label = typeof p.label === 'string' && p.label.trim() ? p.label.trim().slice(0, 24) : id
      extraPages.push({ id, label, sections: cleanKeys(p.sections, '__none') })
    }
    for (const c of customIds('home')) if (!usedKeys.has(c)) { usedKeys.add(c); orderHome.push(c) }
    for (const c of customIds('about')) if (!usedKeys.has(c)) { usedKeys.add(c); orderAbout.push(c) }
    for (const c of customIds('galleries')) if (!usedKeys.has(c)) { usedKeys.add(c); orderGalleries.push(c) }
    for (const k of Array.isArray(strc.off) ? (strc.off as unknown[]) : []) if (k === 'about' || k === 'galleries' || k === 'blog') pagesOff.push(k)
    if (!pagesOff.includes('galleries') && !orderGalleries.includes('portfolio')) orderGalleries.unshift('portfolio')
    if (!pagesOff.includes('about') && !orderAbout.includes('about')) orderAbout.unshift('about')
    extraPages.forEach((e) => { if (e.id === 'pricing' && !e.sections.includes('investment')) e.sections.unshift('investment') })
  }

  const titles: Record<string, string> = { ...DEFAULT_TITLES }
  for (const k of Object.keys(DEFAULT_TITLES)) {
    const v = str(s.titles?.[k])
    if (v) titles[k] = v
  }

  const heroFont = (k: unknown): string | null => (typeof k === 'string' && FONT_OPTIONS[k] ? k : null)
  const heroColor = (v: unknown): string | null => (typeof v === 'string' && /^#[0-9a-fA-F]{6}$/.test(v) ? v : null)
  const hfHead = heroFont(s.hero?.headline_font)
  const hfSub = heroFont(s.hero?.subhead_font)
  const hfPara = heroFont(s.hero?.para_font)
  const heroFontKeys: string[] = [hfHead, hfSub, hfPara].filter((k): k is string => !!k)
  const hero = {
    cardBg: (typeof s.hero?.card_bg === 'string' && /^#[0-9a-fA-F]{6}$/.test(s.hero.card_bg) ? s.hero.card_bg : null) as string | null,
    photos: Array.isArray(s.hero?.photos) ? (s.hero.photos as unknown[]).filter((x): x is string => typeof x === 'string' && !!x).slice(0, 6) : [],
    slideshow: !!s.hero?.slideshow,
    overlay: num(s.hero?.overlay, 0, 0.8, 0.35),
    align: pick(s.hero?.align, ['left', 'center', 'right'] as const, 'center'),
    valign: pick(s.hero?.valign, ['top', 'center', 'bottom'] as const, 'bottom'),
    ctaText: str(s.hero?.cta_text) ?? 'Check availability',
    heroCtaText: str(s.hero?.btn_text) ?? str(s.hero?.cta_text) ?? 'Check availability',
    ctaShow: s.hero?.cta_show !== false,
    headColor: heroColor(s.hero?.headline_color),
    headFont: hfHead ? FONT_OPTIONS[hfHead].family : null,
    subColor: heroColor(s.hero?.subhead_color),
    subFont: hfSub ? FONT_OPTIONS[hfSub].family : null,
    paraText: str(s.hero?.para_text),
    paraColor: heroColor(s.hero?.para_color),
    paraFont: hfPara ? FONT_OPTIONS[hfPara].family : null,
  }
  const gallery = {
    layout: pick(s.gallery?.layout, ['masonry', 'grid', 'single', 'tall', 'editorial', 'custom'] as const, 'masonry'),
    card: pick(s.gallery?.card, ['portrait', 'square', 'landscape'] as const, 'portrait'),
  }
  const cardRatio = gallery.card === 'square' ? '1/1' : gallery.card === 'landscape' ? '3/2' : '4/5'
  const menu = {
    solid: s.menu?.style === 'solid',
    none: s.menu?.style === 'none',
    bg: (typeof s.menu?.bg === 'string' && /^#[0-9a-fA-F]{6}$/.test(s.menu.bg) ? s.menu.bg : null) as string | null,
    logoPos: (['left', 'center', 'right'].includes(s.menu?.logoPos) ? s.menu.logoPos : '') as '' | 'left' | 'center' | 'right',
    brand: (typeof s.menu?.brand === 'string' ? s.menu.brand : null) as string | null,
    linkColor: (/^#[0-9a-fA-F]{6}$/.test(String(s.el?.menu_links?.color ?? '')) ? s.el.menu_links.color : null) as string | null,
    backColor: (/^#[0-9a-fA-F]{6}$/.test(String(s.menu?.backColor ?? '')) ? s.menu.backColor : null) as string | null,
    icon: (s.menu?.icon === 'burger' ? 'burger' : '') as '' | 'burger',
    show: (s.menu?.show === 'name' ? 'name' : s.menu?.show === 'logo' ? 'logo' : '') as '' | 'logo' | 'name',
    labels: (s.menu?.labels ?? {}) as Record<string, string>,
    hidden: Array.isArray(s.menu?.hidden) ? (s.menu.hidden as string[]) : [],
  }
  const text = { about: str(s.text?.about), contact: str(s.text?.contact), contactBtn: str(s.contactBtn?.text) ?? str(s.hero?.cta_text) ?? 'Check availability', footer: str(s.text?.footer), copyright: str(s.text?.copyright), portfolioBtn: str(s.portfolioBtn?.text) ?? 'View all galleries' }
  const availability = {
    title: str(s.availability?.title) ?? 'Check availability',
    intro: str(s.availability?.intro) ?? 'Pick a date to see if I am free, then tell me a little about your day.',
    button: str(s.availability?.button) ?? 'Send inquiry',
    success: str(s.availability?.success),
    float: s.availability?.float !== false,
    layout: pick(s.availability?.layout, ['centered', 'side', 'banner', 'between'] as const, 'side'),
    photo: s.availability?.photo === true,
    font: bookKey,
    family: bookKey ? FONT_OPTIONS[bookKey].family : FONT_OPTIONS[headKey].family,
    redirect: s.availability?.redirect !== false,
  }

  const pricing = {
    layout: pick(s.pricing?.layout, ['cards', 'menu', 'columns'] as const, 'cards'),
    featured: str(s.pricing?.featured),
    intro: str(s.pricing?.intro),
    note: str(s.pricing?.note),
    pkgIntro: (((s as any).pricing?.pkgIntro) ?? {}) as Record<string, string>,
    button: s.pricing?.button !== false,
  }

  const testi = {
    layout: pick(s.testimonials?.layout, ['grid', 'stacked', 'cards'] as const, 'grid'),
  }

  const portfolio = {
    layout: pick(s.portfolio?.layout, ['grid', 'banners', 'feature', 'carousel', 'rows', 'custom'] as const, 'grid'),
    shape: pick(s.portfolio?.shape, ['auto', 'portrait', 'landscape', 'square', 'tall'] as const, 'auto'),
    radius: pick(s.portfolio?.radius, ['sharp', 'soft', 'round'] as const, 'sharp'),
    spacing: pick(s.portfolio?.spacing, ['tight', 'normal', 'airy'] as const, 'normal'),
    name: pick(s.portfolio?.name, ['over', 'hover', 'below'] as const, 'over'),
  }

  const about = {
    layout: pick(s.about?.layout, ['left', 'right', 'stacked', 'textfirst'] as const, 'left'),
  }

  const galpage = {
    layout: pick(s.galpage?.layout ?? s.gallery?.layout, ['masonry', 'grid', 'single', 'tall', 'editorial', 'custom', 'lark', 'wren', 'finch', 'heron', 'swift', 'plover', 'egret', 'kestrel', 'osprey', 'sparrow'] as const, 'masonry'),
    showCount: s.galpage?.show_count !== false,
    showMore: s.galpage?.show_more !== false,
    showButton: s.galpage?.show_button !== false,
  }

  const galindex = {
    layout: pick(s.galindex?.layout, ['grid', 'banners', 'feature'] as const, 'grid'),
  }

  const calendar = {
    show: s.calendar?.show !== false,
    sync: s.calendar?.sync === true,
    bg: hex(s.calendar?.bg, '#FFFFFF'),
    selected: hex(s.calendar?.selected, accent),
    day: hex(s.calendar?.day, ink),
    month: hex(s.calendar?.month, ink),
    available: hex(s.calendar?.available, '#3F9142'),
    unavailable: hex(s.calendar?.unavailable, '#8A8A8A'),
  }

  const sizes = {
    text: pairNum(s.sizes?.text, 80, 130, 100, 100),
    headline: pairNum(s.sizes?.headline, 24, 140, 44, 72),
    sectionSpace: pairNum(s.sizes?.sectionSpace, 16, 220, 56, 88),
    photoGap: pairNum(s.sizes?.photoGap, 0, 60, 8, 12),
    coverSize: pairNum(s.sizes?.coverSize, 40, 100, 100, 100),
    heroHeight: pairNum(s.sizes?.heroHeight, 40, 100, 80, 92),
    logo: pairNum(s.sizes?.logo, 16, 120, 30, 38),
    logoNudge: pairNum(s.sizes?.logoNudge, -80, 80, 0, 0),
    logoNudgeY: pairNum(s.sizes?.logoNudgeY, -40, 40, 0, 0),
    menuNudgeY: pairNum(s.sizes?.menuNudgeY, -40, 40, 0, 0),
    calScale: pairNum(s.sizes?.calScale, 50, 160, 100, 100),
    button: pairNum(s.sizes?.button, 9, 20, 11, 12),
    heroBtn: pairNum(s.sizes?.hero_btn ?? s.sizes?.button, 9, 20, 11, 12),
    pfBtn: pairNum(s.sizes?.pf_btn ?? s.sizes?.button, 9, 20, 11, 12),
    ctBtn: pairNum(s.sizes?.ct_btn ?? s.sizes?.button, 9, 20, 11, 12),
    bkBtn: pairNum(s.sizes?.bk_btn ?? s.sizes?.button, 9, 20, 11, 12),
    abBtn: pairNum(s.sizes?.ab_btn ?? s.sizes?.button, 9, 20, 11, 12),
    gbBtn: pairNum(s.sizes?.gb_btn ?? s.sizes?.button, 9, 20, 11, 12),
    back: Object.fromEntries(['galleries', 'about', 'book'].map((k) => [k, pairNum(s.sizes?.['bk_' + k], 8, 24, 11, 11)])) as Record<string, ReturnType<typeof pairNum>>,
    exTitle: pairNum(s.sizes?.ex_title, 14, 90, 26, 32),
    exSub: pairNum(s.sizes?.ex_sub, 9, 28, 11, 11),
    subhead: pairNum(s.sizes?.subhead, 9, 28, 11, 12),
    galHeading: pairNum(s.sizes?.galHeading, 24, 120, 38, 56),
    secHead: pairNum(s.sizes?.secHead, 20, 100, 36, 48),
    secTitles: Object.fromEntries(['about', 'portfolio', 'investment', 'words', 'faq', 'contact'].map((k) => [k, pairNum((s.sizes as any)?.['sec_' + k] ?? s.sizes?.secHead, 20, 100, 36, 48)])) as Record<string, ReturnType<typeof pairNum>>,
    el: Object.fromEntries(EL_KEYS.map((k) => [k, pairNum((s.sizes as any)?.['el_' + k], 8, 90, EL_DEF[k][0], EL_DEF[k][1])])) as Record<string, ReturnType<typeof pairNum>>,
    paraSize: pairNum(s.sizes?.paraSize, 10, 40, 15, 15),
    fsAbout: pairNum(s.sizes?.fsAbout, 60, 200, 100, 100),
    fsPkgName: pairNum(s.sizes?.fsPkgName, 60, 200, 100, 100),
    fsPkgPrice: pairNum(s.sizes?.fsPkgPrice, 60, 200, 100, 100),
    fsPkgList: pairNum(s.sizes?.fsPkgList, 60, 200, 100, 100),
    fsTesti: pairNum(s.sizes?.fsTesti, 60, 200, 100, 100),
    fsFaqQ: pairNum(s.sizes?.fsFaqQ, 60, 200, 100, 100),
    fsFaqA: pairNum(s.sizes?.fsFaqA, 60, 200, 100, 100),
    fsContact: pairNum(s.sizes?.fsContact, 60, 200, 100, 100),
    fsFoot: pairNum(s.sizes?.fsFoot, 60, 200, 100, 100),
    fsCover: pairNum(s.sizes?.fsCover, 60, 200, 100, 100),
    fsSocial: pairNum(s.sizes?.fsSocial, 60, 200, 100, 100),
    galGap: pairNum(s.sizes?.galGap ?? s.sizes?.photoGap, 0, 60, 8, 12),
    bookHeading: pairNum(s.sizes?.bookHeading, 24, 120, 34, 48),
    menu: pairNum(s.sizes?.menu, 9, 22, 12, 11),
  }
  const vars = (d: 'phone' | 'desktop') =>
    `--text:${sizes.text[d]}%;--hl:${sizes.headline[d]}px;--space:${sizes.sectionSpace[d]}px;--gap:${sizes.photoGap[d]}px;--cover-w:${sizes.coverSize[d]}%;--cover-n:${sizes.coverSize[d] / 100};--hero-h:${sizes.heroHeight[d]}vh;--logo:${sizes.logo[d]}px;--nudge:${sizes.logoNudge[d]}px;--nudgey:${sizes.menuNudgeY[d]}px;--menuy:${sizes.menuNudgeY[d]}px;--cal:${sizes.calScale[d]}%;--sub:${sizes.subhead[d]}px;--btn:${sizes.button[d]}px;--gal-h:${sizes.galHeading[d]}px;--gal-gap:${sizes.galGap[d]}px;--book-h:${sizes.bookHeading[d]}px;--menu:${sizes.menu[d]}px;--sec-h:${sizes.secHead[d]}px;--hpara:${sizes.paraSize[d]}px;--fs-about:${sizes.fsAbout[d] / 100};--fs-pname:${sizes.fsPkgName[d] / 100};--fs-pprice:${sizes.fsPkgPrice[d] / 100};--fs-plist:${sizes.fsPkgList[d] / 100};--fs-testi:${sizes.fsTesti[d] / 100};--fs-faqq:${sizes.fsFaqQ[d] / 100};--fs-faqa:${sizes.fsFaqA[d] / 100};--fs-contact:${sizes.fsContact[d] / 100};--fs-foot:${sizes.fsFoot[d] / 100};--fs-cover:${sizes.fsCover[d] / 100};--fs-social:${sizes.fsSocial[d] / 100};`
  const heroBtnCss = (() => {
    const hb: any = s.hero ?? {}
    const okHex = (v: any) => (typeof v === 'string' && /^#[0-9a-fA-F]{6}$/.test(v) ? v : null)
    const bg = okHex(hb.btn_bg)
    const fg = okHex(hb.btn_color)
    const rad = hb.btn_shape === 'pill' ? 999 : hb.btn_shape === 'rounded' ? 10 : hb.btn_shape === 'square' ? 0 : null
    const r: string[] = []
    if (bg) r.push(`background:${bg}!important`)
    if (fg) r.push(`color:${fg}!important`)
    if (rad !== null) r.push(`border-radius:${rad}px!important`)
    let out = r.length ? `#top .cr-btn{${r.join(';')}}` : ''
    if (s.sizes?.hero_btn) {
      const sz = (n: number) => `font-size:${n}px!important;padding:${(n * 1.15).toFixed(1)}px ${(n * 2.7).toFixed(1)}px!important`
      out += `#top .cr-btn{${sz(sizes.heroBtn.phone)}}@media (min-width:768px){#top .cr-btn{${sz(sizes.heroBtn.desktop)}}}`
    }
    return out
  })()
  const exploreCss = (() => {
    const ex: any = s.explore ?? {}
    const okHex = (v: any) => (typeof v === 'string' && /^#[0-9a-fA-F]{6}$/.test(v) ? v : null)
    const tile = okHex(ex.tile_bg)
    let out = ''
    if (tile) out += `#explore .ex-tile{background:${tile}!important}`
    return out
  })()
  const contactBtnCss = (() => {
    const cb: any = s.contactBtn ?? {}
    const okHex = (v: any) => (typeof v === 'string' && /^#[0-9a-fA-F]{6}$/.test(v) ? v : null)
    const bg = okHex(cb.bg)
    const fg = okHex(cb.color)
    const rad = cb.shape === 'pill' ? 999 : cb.shape === 'rounded' ? 10 : cb.shape === 'square' ? 0 : null
    const r: string[] = []
    if (bg) r.push(`background:${bg}!important`)
    if (fg) r.push(`color:${fg}!important`)
    if (rad !== null) r.push(`border-radius:${rad}px!important`)
    let out = r.length ? `.cr-btn.ct-btn{${r.join(';')}}` : ''
    if (s.sizes?.ct_btn) {
      const sz = (n: number) => `font-size:${n}px!important;padding:${(n * 1.15).toFixed(1)}px ${(n * 2.7).toFixed(1)}px!important`
      out += `.cr-btn.ct-btn{${sz(sizes.ctBtn.phone)}}@media (min-width:768px){.cr-btn.ct-btn{${sz(sizes.ctBtn.desktop)}}}`
    }
    return out
  })()
  const bookBtnCss = (() => {
    const cb: any = s.bookBtn ?? {}
    const okHex = (v: any) => (typeof v === 'string' && /^#[0-9a-fA-F]{6}$/.test(v) ? v : null)
    const bg = okHex(cb.bg)
    const fg = okHex(cb.color)
    const rad = cb.shape === 'pill' ? 999 : cb.shape === 'rounded' ? 10 : cb.shape === 'square' ? 0 : null
    const r: string[] = []
    if (bg) r.push(`background:${bg}!important`)
    if (fg) r.push(`color:${fg}!important`)
    if (rad !== null) r.push(`border-radius:${rad}px!important`)
    let out = r.length ? `.cr-btn.bk-btn{${r.join(';')}}` : ''
    if (s.sizes?.bk_btn) {
      const sz = (n: number) => `font-size:${n}px!important;padding:${(n * 1.15).toFixed(1)}px ${(n * 2.7).toFixed(1)}px!important`
      out += `.cr-btn.bk-btn{${sz(sizes.bkBtn.phone)}}@media (min-width:768px){.cr-btn.bk-btn{${sz(sizes.bkBtn.desktop)}}}`
    }
    return out
  })()
  const backCss = ['galleries', 'about', 'book'].map((pg) => {
    const cb: any = (s.backBtn ?? {})[pg] ?? {}
    const c = typeof cb.color === 'string' && /^#[0-9a-fA-F]{6}$/.test(cb.color) ? cb.color : null
    let out = c ? `.cr-back-${pg}{color:${c}!important}` : ''
    if (s.sizes?.['bk_' + pg]) {
      const z = sizes.back[pg]
      out += `.cr-back-${pg}{font-size:${z.phone}px!important}@media (min-width:768px){.cr-back-${pg}{font-size:${z.desktop}px!important}}`
    }
    return out
  }).join('')
  const galBtnCss = (() => {
    const cb: any = s.galBtn ?? {}
    const okHex = (v: any) => (typeof v === 'string' && /^#[0-9a-fA-F]{6}$/.test(v) ? v : null)
    const bg = okHex(cb.bg)
    const fg = okHex(cb.color)
    const rad = cb.shape === 'pill' ? 999 : cb.shape === 'rounded' ? 10 : cb.shape === 'square' ? 0 : null
    const r: string[] = []
    if (bg) r.push(`background:${bg}!important`)
    if (fg) r.push(`color:${fg}!important`)
    if (rad !== null) r.push(`border-radius:${rad}px!important`)
    let out = r.length ? `.cr-btn.gb-btn{${r.join(';')}}` : ''
    if (s.sizes?.gb_btn) {
      const sz = (n: number) => `font-size:${n}px!important;padding:${(n * 1.15).toFixed(1)}px ${(n * 2.7).toFixed(1)}px!important`
      out += `.cr-btn.gb-btn{${sz(sizes.gbBtn.phone)}}@media (min-width:768px){.cr-btn.gb-btn{${sz(sizes.gbBtn.desktop)}}}`
    }
    return out
  })()
  const aboutBtnCss = (() => {
    const cb: any = s.aboutBtn ?? {}
    const okHex = (v: any) => (typeof v === 'string' && /^#[0-9a-fA-F]{6}$/.test(v) ? v : null)
    const bg = okHex(cb.bg)
    const fg = okHex(cb.color)
    const rad = cb.shape === 'pill' ? 999 : cb.shape === 'rounded' ? 10 : cb.shape === 'square' ? 0 : null
    const r: string[] = []
    if (bg) r.push(`background:${bg}!important`)
    if (fg) r.push(`color:${fg}!important`)
    if (rad !== null) r.push(`border-radius:${rad}px!important`)
    let out = r.length ? `.cr-btn.ab-btn{${r.join(';')}}` : ''
    if (s.sizes?.ab_btn) {
      const sz = (n: number) => `font-size:${n}px!important;padding:${(n * 1.15).toFixed(1)}px ${(n * 2.7).toFixed(1)}px!important`
      out += `.cr-btn.ab-btn{${sz(sizes.abBtn.phone)}}@media (min-width:768px){.cr-btn.ab-btn{${sz(sizes.abBtn.desktop)}}}`
    }
    return out
  })()
  const secTitleCss = ['about', 'portfolio', 'investment', 'words', 'faq', 'contact'].map((id) => {
    if (!(s.sizes as any)?.['sec_' + id]) return ''
    const z = sizes.secTitles[id]
    return `#${id} .cr-sech{font-size:${z.phone}px!important}@media (min-width:768px){#${id} .cr-sech{font-size:${z.desktop}px!important}}`
  }).join('')
  const elFontKeys = Array.from(new Set(EL_KEYS.map((k) => (s.el as any)?.[k]?.font).filter((k: any) => typeof k === 'string' && FONT_OPTIONS[k]))) as string[]
  const elCss = EL_KEYS.map((k) => {
    const e: any = (s.el as any)?.[k] ?? {}
    const r: string[] = []
    if (k !== 'menu_links' && typeof e.color === 'string' && /^#[0-9a-fA-F]{6}$/.test(e.color)) r.push(`color:${e.color}!important`)
    if (Number(e.op) >= 0.05 && Number(e.op) < 1) r.push(`opacity:${Number(e.op)}!important`)
    if (Number(e.shb) > 0) r.push(`text-shadow:${tsh(Number(e.shb), e.shc)}!important`)
    if (typeof e.font === 'string' && FONT_OPTIONS[e.font]) r.push(`font-family:${FONT_OPTIONS[e.font].family}!important`)
    if (e.bold === true) r.push('font-weight:700!important')
    else if (e.bold === false) r.push('font-weight:400!important')
    if (e.italic === true) r.push('font-style:italic!important')
    else if (e.italic === false) r.push('font-style:normal!important')
    if (e.underline === true) r.push('text-decoration:underline!important')
    else if (e.underline === false) r.push('text-decoration:none!important')
    if (e.align === 'left' || e.align === 'center' || e.align === 'right') r.push(`text-align:${e.align}!important`)
    let out = r.length ? `.el-${k}{${r.join(';')}}` : ''
    if (typeof e.font === 'string' && FONT_OPTIONS[e.font]) out += `:is(#nav,#top,#explore,#about,#aboutpage,#portfolio,#investment,#words,#faq,#contact) .el-${k}.el-${k}{font-family:${FONT_OPTIONS[e.font].family}!important}`
    if ((s.sizes as any)?.['el_' + k]) {
      const z = sizes.el[k]
      out += `.el-${k}{font-size:${z.phone}px!important}@media (min-width:768px){.el-${k}{font-size:${z.desktop}px!important}}`
    }
    const fz = Number(e.size)
    if (fz >= 8 && fz <= 800) out += `.el-${k}{font-size:${Math.max(8, Math.round(fz * 0.72))}px!important}@media (min-width:768px){.el-${k}{font-size:${fz}px!important}}`
    return out
  }).join('') + (() => {
    const h: any = (s.el as any)?.hero_headline ?? {}
    const q: string[] = []
    if (typeof h.color === 'string' && /^#[0-9a-fA-F]{6}$/.test(h.color)) q.push(`color:${h.color}!important`)
    if (Number(h.op) >= 0.05 && Number(h.op) < 1) q.push(`opacity:${Number(h.op)}!important`)
    if (Number(h.shb) > 0) q.push(`text-shadow:${tsh(Number(h.shb), h.shc)}!important`)
    if (h.bold === true) q.push('font-weight:700!important')
    else if (h.bold === false) q.push('font-weight:400!important')
    if (h.italic === true) q.push('font-style:italic!important')
    else if (h.italic === false) q.push('font-style:normal!important')
    if (h.underline === true) q.push('text-decoration:underline!important')
    else if (h.underline === false) q.push('text-decoration:none!important')
    if (h.align === 'left' || h.align === 'center' || h.align === 'right') q.push(`text-align:${h.align}!important`)
    let o = q.length ? `#top h1{${q.join(';')}}` : ''
    const fz = Number(h.size)
    if (fz >= 14 && fz <= 800) o += `#top h1{font-size:${Math.max(14, Math.round(fz * 0.62))}px!important}@media (min-width:768px){#top h1{font-size:${fz}px!important}}`
    return o
  })()
  const portfolioBtnCss = (() => {
    const cb: any = s.portfolioBtn ?? {}
    const okHex = (v: any) => (typeof v === 'string' && /^#[0-9a-fA-F]{6}$/.test(v) ? v : null)
    const bg = okHex(cb.bg)
    const fg = okHex(cb.color)
    const rad = cb.shape === 'pill' ? 999 : cb.shape === 'rounded' ? 10 : cb.shape === 'square' ? 0 : null
    const r: string[] = []
    if (bg) r.push(`background:${bg}!important`)
    if (fg) r.push(`color:${fg}!important`)
    if (rad !== null) r.push(`border-radius:${rad}px!important`)
    let out = r.length ? `.cr-btn.pf-btn{${r.join(';')}}` : ''
    if (s.sizes?.pf_btn) {
      const sz = (n: number) => `font-size:${n}px!important;padding:${(n * 1.15).toFixed(1)}px ${(n * 2.7).toFixed(1)}px!important`
      out += `.cr-btn.pf-btn{${sz(sizes.pfBtn.phone)}}@media (min-width:768px){.cr-btn.pf-btn{${sz(sizes.pfBtn.desktop)}}}`
    }
    return out
  })()
  const heroCss =
    '[data-addon]{overflow-wrap:anywhere;word-break:break-word;max-width:100%}' +
    (hero.headFont || hero.headColor ? `#top h1{${hero.headFont ? `font-family:${hero.headFont}!important;` : ''}${hero.headColor ? `color:${hero.headColor}!important;` : ''}}` : '') +
    (hero.subFont || hero.subColor ? `#top .cr-sub{${hero.subFont ? `font-family:${hero.subFont}!important;` : ''}${hero.subColor ? `color:${hero.subColor}!important;` : ''}}` : '') +
    `#top .cr-hpara{font-size:var(--hpara)!important;${hero.paraFont ? `font-family:${hero.paraFont}!important;` : ''}${hero.paraColor ? `color:${hero.paraColor}!important;` : ''}}`
  const cssVars = `:root{${vars('phone')}}@media (min-width:768px){:root{${vars('desktop')}}}.cr-btn{font-size:var(--btn)!important;padding:calc(var(--btn)*1.15) calc(var(--btn)*2.7)!important}${heroCss}${heroBtnCss}${galBtnCss}${backCss}${exploreCss}${contactBtnCss}${bookBtnCss}${aboutBtnCss}${secTitleCss}${elCss}${portfolioBtnCss}`

  return {
    tpl,
    headKey,
    bodyKey,
    head: FONT_OPTIONS[headKey].family,
    body: FONT_OPTIONS[bodyKey].family,
    fontsHref:
      'https://fonts.googleapis.com/css2?' +
      Array.from(new Set([headKey, bodyKey, ...(bookKey ? [bookKey] : []), ...(galKey ? [galKey] : []), ...heroFontKeys, ...elFontKeys])).map((k) => 'family=' + FONT_OPTIONS[k].gf).join('&') +
      '&display=swap',
    accent,
    bg,
    ink,
    tint,
    soft: `color-mix(in srgb, ${ink} 68%, ${bg})`,
    line: `color-mix(in srgb, ${ink} 14%, transparent)`,
    radius: shape === 'pill' ? 999 : shape === 'rounded' ? 10 : 0,
    shape,
    btnText,
    order,
    orderHome,
    extraPages,
    pagesOff,
    aboutBtnText: (str(s.aboutBtn?.text) ?? str(s.hero?.cta_text) ?? 'Check availability') as string,
    galBtnText: (str(s.galBtn?.text) ?? str(s.hero?.cta_text) ?? 'Check availability') as string,
    galBtnLink: (str(s.galBtn?.link) ?? '') as string,
    backText: Object.fromEntries(['galleries', 'about', 'book'].map((pg) => [pg, str((s.backBtn ?? {})[pg]?.text)])) as Record<string, string | null>,
    socialHidden: (Array.isArray(s.socials_off) ? s.socials_off : []) as string[],
    galText: (s.galtext && typeof s.galtext === 'object' ? s.galtext : {}) as Record<string, { name?: string; line?: string }>,
    orderAbout,
    orderBook,
    titles,
    text,
    hero,
    gallery,
    cardRatio,
    menu,
    availability,
    pricing,
    portfolio,
    about,
    galpage,
    galindex,
    calendar,
    testi,
    headWeight,
    customs,
    orderGalleries,
    galFamily: galKey ? FONT_OPTIONS[galKey].family : null,
    sizes,
    cssVars,
  }
}

export function structureOf(r: Record<string, any>) {
  const t = resolveTheme(r)
  return {
    v: 1 as const,
    home: [...t.orderHome],
    about: [...t.orderAbout],
    galleries: [...t.orderGalleries],
    extra: t.extraPages.map((e) => ({ id: e.id, label: e.label, sections: [...e.sections] })),
    off: [...t.pagesOff],
  }
}
