// Catalog of built-in section layouts, verified thumbnail paths in public/, and custom section presets.
// Zero database changes needed: every layout writes to the existing site_settings fields.

export type LayoutItem = {
  key: string
  name: string
  img: string
  blurb?: string
}

export type SectionPickerMeta = {
  title: string
  field: string // key in DESIGN_PATHS (or 'hero' for site template/look)
  ar: string // CSS aspect-ratio string
  cols?: 2 | 1
  items: LayoutItem[]
}

const cap = (k: string) => k.charAt(0).toUpperCase() + k.slice(1)
const mk = (dir: string, keys: string[], nameMap?: Record<string, string>): LayoutItem[] =>
  keys.map((k) => ({ key: k, name: nameMap?.[k] ?? cap(k), img: `/${dir}/${k}.png` }))

// Hero thumbnails match files in public/layouts/ (note Bold.png capitalization)
export const HERO_LAYOUT_ITEMS: LayoutItem[] = [
  ['airy', 'Light & airy'],
  ['classic', 'Classic & elegant'],
  ['romantic', 'Romantic'],
  ['bold', 'Bold editorial'],
  ['moody', 'Moody & dark'],
  ['clean', 'Warm & earthy'],
  ['peony', 'Peony'],
  ['ivy', 'Ivy'],
  ['wisteria', 'Wisteria'],
  ['juniper', 'Juniper'],
  ['camellia', 'Camellia'],
  ['cedar', 'Cedar'],
  ['olive', 'Olive'],
  ['magnolia', 'Magnolia'],
  ['lily', 'Lily'],
  ['orchid', 'Orchid'],
  ['lotus', 'Lotus'],
  ['aster', 'Aster'],
  ['fern', 'Fern'],
  ['sage', 'Sage'],
  ['rose', 'Rose'],
  ['hazel', 'Hazel'],
  ['saffron', 'Saffron'],
  ['cypress', 'Cypress'],
  ['laurel', 'Laurel'],
  ['iris', 'Iris'],
  ['clover', 'Clover'],
  ['mimosa', 'Mimosa'],
  ['yarrow', 'Yarrow'],
  ['thistle', 'Thistle'],
  ['poppy', 'Poppy'],
  ['mosaic', 'Mosaic'],
].map(([k, name]) => ({
  key: k,
  name,
  img: `/layouts/${k === 'bold' ? 'Bold' : k}.png`,
}))

export const EXPLORE_ITEMS = mk(
  'explore',
  ['birch', 'willow', 'aspen', 'alder', 'maple', 'elm', 'hawthorn', 'linden', 'rowan', 'beech', 'sorrel', 'tansy'],
  { hawthorn: 'Hawthorne' }
)
export const ABOUT_SEC_ITEMS = mk('about-section', ['saffron', 'cumin', 'clove', 'anise', 'fennel'])
export const ABOUT_PAGE_ITEMS = mk('about-page', ['lyra', 'vega', 'orion', 'cygnus', 'draco', 'aries', 'libra', 'pavo', 'lynx', 'hydra'])
export const GALSEC_ITEMS = mk('galleries-section', ['sahara', 'gobi', 'mojave', 'atacama', 'namib', 'sonora', 'kalahari', 'thar'])
export const GAL_INDEX_ITEMS = mk('galleries', ['jade', 'jasper', 'amber', 'pearl', 'ruby', 'topaz', 'garnet', 'agate', 'quartz', 'moonstone'])
export const PHOTO_ITEMS = mk('photos', ['lark', 'wren', 'finch', 'heron', 'swift', 'plover', 'egret', 'kestrel', 'osprey', 'sparrow'])
export const PRICE_SEC_ITEMS = mk('pricing-section', ['capri', 'skye', 'bali', 'fiji', 'crete', 'malta', 'aruba', 'maui'])
export const PRICE_PAGE_ITEMS = mk('pricing-page', ['corsica', 'sardinia', 'tahiti', 'santorini', 'zanzibar', 'madeira', 'mykonos', 'bermuda', 'tobago', 'lanai', 'azores', 'ibiza'])
export const TESTI_ITEMS = mk('testimonials', ['linen', 'velvet', 'silk', 'satin', 'tweed', 'mohair', 'lace', 'wool', 'cotton', 'chiffon'])
export const FAQ_ITEMS = mk('faq', ['sage', 'basil', 'thyme', 'mint', 'dill'])
export const SOCIAL_ITEMS = mk('social', ['coral', 'reef', 'ember', 'dune', 'tide'])
export const CONTACT_ITEMS = mk(
  'contact',
  ['center', 'split', 'bar', 'framed', 'photo', 'duo'],
  { center: 'Centered', split: 'Split', bar: 'Slim bar', framed: 'Framed', photo: 'Photo', duo: 'Duo' }
)
export const BOOK_CAL_ITEMS = mk('booking', ['tahoe', 'como', 'garda', 'bled', 'annecy', 'tekapo'])
export const BOOK_NOCAL_ITEMS = mk('booking', ['louise', 'placid', 'lucerne', 'orta', 'maggiore', 'braies'])
export const BLOG_LIST_ITEMS = mk('blog-list', ['danube', 'loire', 'rhine', 'seine', 'thames', 'tiber', 'volga', 'elbe', 'ebro', 'tagus', 'arno', 'rhone'])
export const BLOG_POST_ITEMS = mk('blog-post', ['eiger', 'rainier', 'denali', 'olympus', 'whitney', 'elbrus', 'etna', 'shasta', 'blanc', 'kenya', 'fuji', 'cervin'])

export function pickerForSection(secKey: string, currentBookDesign?: string): SectionPickerMeta | null {
  if (secKey === 'hero') return { title: 'Hero layout', field: 'hero', ar: '4/3', cols: 2, items: HERO_LAYOUT_ITEMS }
  if (secKey === 'explore') return { title: 'Explore layout', field: 'nav', ar: '2/1', cols: 1, items: EXPLORE_ITEMS }
  if (secKey === 'about') return { title: 'About section layout', field: 'about_section', ar: '2/1', cols: 1, items: ABOUT_SEC_ITEMS }
  if (secKey === 'aboutpage') return { title: 'About page layout', field: 'about_page', ar: '4/5', cols: 2, items: ABOUT_PAGE_ITEMS }
  if (secKey === 'galsec') return { title: 'Gallery section layout', field: 'galleries_section', ar: '2/1', cols: 1, items: GALSEC_ITEMS }
  if (secKey === 'portfolio') return { title: 'Galleries layout', field: 'galleries', ar: '4/5', cols: 2, items: GAL_INDEX_ITEMS }
  if (secKey === 'galpage' || /^gpg\d+$/.test(secKey)) return { title: 'Photo display layout', field: 'photos', ar: '4/5', cols: 2, items: PHOTO_ITEMS }
  if (secKey === 'pricesec' || secKey === 'investment') return { title: 'Pricing layout', field: 'pricing_section', ar: '2/1', cols: 1, items: PRICE_SEC_ITEMS }
  if (secKey === 'pricingpage') return { title: 'Pricing page layout', field: 'pricing_page', ar: '3/4', cols: 2, items: PRICE_PAGE_ITEMS }
  if (secKey === 'testimonials') return { title: 'Testimonials layout', field: 'testimonials', ar: '2/1', cols: 1, items: TESTI_ITEMS }
  if (secKey === 'faq' || secKey === 'book-faq-sec') return { title: 'FAQ layout', field: 'faq', ar: '2/1', cols: 1, items: FAQ_ITEMS }
  if (secKey === 'social') return { title: 'Social links layout', field: 'social', ar: '2/1', cols: 1, items: SOCIAL_ITEMS }
  if (secKey === 'contact') return { title: 'Booking section layout', field: 'contact', ar: '2/1', cols: 1, items: CONTACT_ITEMS }
  if (secKey === 'booking') {
    const noCal = ['louise', 'placid', 'lucerne', 'orta', 'maggiore', 'braies'].includes(String(currentBookDesign ?? ''))
    return { title: 'Booking page layout', field: 'book', ar: '1/1', cols: 2, items: noCal ? BOOK_NOCAL_ITEMS : BOOK_CAL_ITEMS }
  }
  if (secKey === 'blog') return { title: 'Blog page layout', field: 'blog_list', ar: '4/3', cols: 2, items: BLOG_LIST_ITEMS }
  if (/^bp\d+$/.test(secKey)) return { title: 'Blog post layout', field: 'blog_post', ar: '3/4', cols: 2, items: BLOG_POST_ITEMS }
  return null
}

export type AddCategory =
  | 'all'
  | 'hero'
  | 'explore'
  | 'about'
  | 'galleries'
  | 'pricing'
  | 'testimonials'
  | 'faq'
  | 'social'
  | 'contact'
  | 'custom'

export type AddSectionOption = {
  id: string
  category: Exclude<AddCategory, 'all'>
  sectionKey: string // built-in key or 'custom'
  field?: string // DESIGN_PATHS key or 'hero'
  layoutKey?: string
  name: string
  desc: string
  img?: string
  ar: string
  preset?: 'blank' | 'text' | 'split' | 'quote' | 'cta'
}

export const ADD_CATEGORIES: { id: AddCategory; label: string }[] = [
  { id: 'all', label: 'All sections' },
  { id: 'hero', label: 'Hero' },
  { id: 'explore', label: 'Explore' },
  { id: 'about', label: 'About' },
  { id: 'galleries', label: 'Galleries' },
  { id: 'pricing', label: 'Services & pricing' },
  { id: 'testimonials', label: 'Testimonials' },
  { id: 'faq', label: 'FAQ' },
  { id: 'social', label: 'Social links' },
  { id: 'contact', label: 'Contact & booking' },
  { id: 'custom', label: 'Blank canvas' },
]

export const ADD_SECTION_OPTIONS: AddSectionOption[] = [
  // Custom freeform canvas presets
  { id: 'custom-split', category: 'custom', sectionKey: 'custom', name: 'Photo & story', desc: 'Photo beside heading and paragraph', ar: '2/1', preset: 'split' },
  { id: 'custom-text', category: 'custom', sectionKey: 'custom', name: 'Text block', desc: 'Clean editorial heading and note', ar: '2/1', preset: 'text' },
  { id: 'custom-quote', category: 'custom', sectionKey: 'custom', name: 'Featured quote', desc: 'Centered pull-quote with attribution', ar: '2/1', preset: 'quote' },
  { id: 'custom-cta', category: 'custom', sectionKey: 'custom', name: 'Call to action', desc: 'Bold prompt with a booking button', ar: '2/1', preset: 'cta' },
  { id: 'custom-blank', category: 'custom', sectionKey: 'custom', name: 'Blank canvas', desc: 'Start with a fresh empty section', ar: '2/1', preset: 'blank' },

  // Hero (featured subset + all)
  ...HERO_LAYOUT_ITEMS.slice(0, 12).map((it) => ({
    id: 'hero-' + it.key,
    category: 'hero' as const,
    sectionKey: 'hero',
    field: 'hero',
    layoutKey: it.key,
    name: it.name,
    desc: 'Hero banner style',
    img: it.img,
    ar: '4/3',
  })),
  // Explore
  ...EXPLORE_ITEMS.map((it) => ({
    id: 'explore-' + it.key,
    category: 'explore' as const,
    sectionKey: 'explore',
    field: 'nav',
    layoutKey: it.key,
    name: it.name,
    desc: 'Navigation links section',
    img: it.img,
    ar: '2/1',
  })),
  // About
  ...ABOUT_SEC_ITEMS.map((it) => ({
    id: 'about-' + it.key,
    category: 'about' as const,
    sectionKey: 'about',
    field: 'about_section',
    layoutKey: it.key,
    name: it.name,
    desc: 'Intro & bio block',
    img: it.img,
    ar: '2/1',
  })),
  // Galleries
  ...GALSEC_ITEMS.map((it) => ({
    id: 'galsec-' + it.key,
    category: 'galleries' as const,
    sectionKey: 'galsec',
    field: 'galleries_section',
    layoutKey: it.key,
    name: it.name,
    desc: 'Featured gallery strip',
    img: it.img,
    ar: '2/1',
  })),
  // Pricing
  ...PRICE_SEC_ITEMS.map((it) => ({
    id: 'pricesec-' + it.key,
    category: 'pricing' as const,
    sectionKey: 'pricesec',
    field: 'pricing_section',
    layoutKey: it.key,
    name: it.name,
    desc: 'Packages & starting prices',
    img: it.img,
    ar: '2/1',
  })),
  // Testimonials
  ...TESTI_ITEMS.map((it) => ({
    id: 'testimonials-' + it.key,
    category: 'testimonials' as const,
    sectionKey: 'testimonials',
    field: 'testimonials',
    layoutKey: it.key,
    name: it.name,
    desc: 'Client quote showcase',
    img: it.img,
    ar: '2/1',
  })),
  // FAQ
  ...FAQ_ITEMS.map((it) => ({
    id: 'faq-' + it.key,
    category: 'faq' as const,
    sectionKey: 'faq',
    field: 'faq',
    layoutKey: it.key,
    name: it.name,
    desc: 'Questions & answers',
    img: it.img,
    ar: '2/1',
  })),
  // Social
  ...SOCIAL_ITEMS.map((it) => ({
    id: 'social-' + it.key,
    category: 'social' as const,
    sectionKey: 'social',
    field: 'social',
    layoutKey: it.key,
    name: it.name,
    desc: 'Follow & social handles',
    img: it.img,
    ar: '2/1',
  })),
  // Contact
  ...CONTACT_ITEMS.map((it) => ({
    id: 'contact-' + it.key,
    category: 'contact' as const,
    sectionKey: 'contact',
    field: 'contact',
    layoutKey: it.key,
    name: it.name,
    desc: 'Inquiry & booking prompt',
    img: it.img,
    ar: '2/1',
  })),
]

export function buildPresetCanvas(preset: NonNullable<AddSectionOption['preset']>) {
  if (preset === 'blank') {
    return { desktop: { h: 46, items: [] }, phone: { h: 64, items: [] } }
  }
  if (preset === 'text') {
    return {
      desktop: {
        h: 52,
        items: [
          { id: 'h1', type: 'heading', text: 'Your heading here', x: 16, y: 10, w: 68, h: 12, z: 1, fs: 3.4, align: 'center' },
          { id: 'c1', type: 'card', title: '', text: 'Share a short story about your work, your process, or what clients love most about shooting with you.', x: 20, y: 26, w: 60, h: 20, z: 2, fs: 1.35, bg: false, align: 'center' },
        ],
      },
      phone: {
        h: 92,
        items: [
          { id: 'h1', type: 'heading', text: 'Your heading here', x: 6, y: 12, w: 88, h: 18, z: 1, fs: 7.4, align: 'center' },
          { id: 'c1', type: 'card', title: '', text: 'Share a short story about your work, your process, or what clients love most about shooting with you.', x: 6, y: 36, w: 88, h: 44, z: 2, fs: 3.8, bg: false, align: 'center' },
        ],
      },
    }
  }
  if (preset === 'quote') {
    return {
      desktop: {
        h: 48,
        items: [
          { id: 'q1', type: 'heading', text: '“Every frame felt effortless and completely true to us.”', x: 14, y: 10, w: 72, h: 20, z: 1, fs: 2.8, align: 'center' },
          { id: 'a1', type: 'card', title: '', text: '— Recent client', x: 30, y: 34, w: 40, h: 8, z: 2, fs: 1.15, bg: false, align: 'center' },
        ],
      },
      phone: {
        h: 86,
        items: [
          { id: 'q1', type: 'heading', text: '“Every frame felt effortless and completely true to us.”', x: 6, y: 14, w: 88, h: 36, z: 1, fs: 6.4, align: 'center' },
          { id: 'a1', type: 'card', title: '', text: '— Recent client', x: 10, y: 56, w: 80, h: 14, z: 2, fs: 3.4, bg: false, align: 'center' },
        ],
      },
    }
  }
  if (preset === 'cta') {
    return {
      desktop: {
        h: 46,
        items: [
          { id: 'h1', type: 'heading', text: 'Ready to save your date?', x: 18, y: 10, w: 64, h: 12, z: 1, fs: 3.2, align: 'center' },
          { id: 'b1', type: 'button', text: 'Inquire now', x: 40, y: 27, w: 20, h: 9, z: 2 },
        ],
      },
      phone: {
        h: 80,
        items: [
          { id: 'h1', type: 'heading', text: 'Ready to save your date?', x: 8, y: 14, w: 84, h: 20, z: 1, fs: 7.0, align: 'center' },
          { id: 'b1', type: 'button', text: 'Inquire now', x: 24, y: 44, w: 52, h: 14, z: 2 },
        ],
      },
    }
  }
  // split (default)
  return {
    desktop: {
      h: 72,
      items: [
        { id: 'p1', type: 'photo', src: null, x: 6, y: 8, w: 42, h: 56, z: 1, radius: 4 },
        { id: 'h1', type: 'heading', text: 'A moment worth keeping', x: 54, y: 14, w: 40, h: 14, z: 2, fs: 3.0 },
        { id: 'c1', type: 'card', title: '', text: 'Tell visitors what makes this experience special and invite them to reach out.', x: 54, y: 31, w: 38, h: 26, z: 3, fs: 1.35, bg: false },
      ],
    },
    phone: {
      h: 132,
      items: [
        { id: 'p1', type: 'photo', src: null, x: 6, y: 6, w: 88, h: 56, z: 1, radius: 6 },
        { id: 'h1', type: 'heading', text: 'A moment worth keeping', x: 6, y: 68, w: 88, h: 16, z: 2, fs: 6.8 },
        { id: 'c1', type: 'card', title: '', text: 'Tell visitors what makes this experience special and invite them to reach out.', x: 6, y: 88, w: 88, h: 36, z: 3, fs: 3.6, bg: false },
      ],
    },
  }
}

export const SECTION_LABELS: Record<string, string> = {
  aboutpage: 'About page',
  galpage: 'Galleries page',
  menubar: 'Menu',
  footer: 'Footer',
  bookform: 'Booking form',
  blog: 'Blog page',
  booking: 'Booking page',
  'book-faq-sec': 'FAQ section',
  hero: 'Hero',
  stories: 'Stories',
  follow: 'Follow along',
  featured: 'Featured work',
  explore: 'Explore',
  portfolio: 'Galleries',
  galsec: 'Featured galleries',
  about: 'About',
  testimonials: 'Testimonials',
  investment: 'Pricing',
  pricesec: 'Pricing',
  faq: 'FAQ',
  contact: 'Contact & booking',
  social: 'Social links',
  aboutcta: 'About button',
}
