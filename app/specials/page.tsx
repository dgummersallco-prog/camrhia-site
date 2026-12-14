'use client'

import CamriTyping from '@/app/components/CamriTyping'
import MicButton from '@/app/components/MicButton'
import { useCallback, useEffect, useRef, useState } from 'react'
import { useRouter } from 'next/navigation'
import { ICONS } from '@/lib/specialIcons'
import ColorInput from '@/app/components/ColorInput'
import { supabase } from '@/lib/supabase'
import { makeVersions } from '@/lib/galleryImages'
import { FONT_OPTIONS } from '@/lib/siteTheme'
import { DashboardHeader } from '@/app/components/DashboardHeader'
import DesignGroup from '@/app/components/DesignGroup'
import { useEntitlements } from '@/lib/useEntitlements'
import FreeCanvas, { type FreeBox } from '@/app/go/[slug]/FreeCanvas'
import Editable from '@/app/components/Editable'
import SpecialView, { bgCss, DECOR_EMOJI, DEFAULT_THEME, readTheme, themeToContent, textureStyle, type Decor, type FormStyle, type SpecialData, type SpecialTheme, type TextBlock } from '@/app/go/[slug]/SpecialView'
import { DateInput } from '@/app/components/DateInput'

const STORAGE_BASE = `${process.env.NEXT_PUBLIC_SUPABASE_URL ?? ''}/storage/v1/object/public/portfolio/`
const ALL_FONTS_HREF =
  'https://fonts.googleapis.com/css2?' +
  Object.values(FONT_OPTIONS).map((f) => 'family=' + f.gf.split(':')[0]).join('&') +
  '&display=swap'

type Funnel = {
  id: string
  slug: string
  name: string
  content: Record<string, unknown> | null
  cta_label: string
  published: boolean
}
type MiniOpt = { id: string; title: string; description: string | null; location: string | null; price: number; duration_min: number | null; tz: string; photos_included?: number | null; slots: { id: string; starts_at: string }[] }
type Lead = { id: string; funnel_id: string; name: string; email: string; phone: string | null; note: string | null; created_at: string; handled_at?: string | null }
type Form = { id: string; slug: string; published: boolean; cta_label: string; text: Record<string, string>; photos: string[]; theme: SpecialTheme }

const TEXT_KEYS = ['hero_headline', 'brand_name', 'hero_sub', 'price_line', 'when_where', 'details_body', 'spots_note', 'terms', 'thanks_message', 'form_title', 'details_title', 'terms_title', 'package_id', 'mini_id', 'mini_off', 'og_title', 'og_desc', 'og_image', 'og_site', 'og_art', 'og_name_size', 'og_title_size', 'og_sub_size', 'og_wide', 'og_design']

const SWATCHES = ['#FAF7F2', '#FFFFFF', '#2A1F24', '#111111', '#A9545F', '#B08D57', '#1F3A2E', '#2F6DB5', '#F3E3CF', '#FBEFF1']

const DECOR_OPTIONS: { id: Decor; label: string }[] = [
  { id: 'none', label: 'None' },
  { id: 'santa', label: '🎅🎄⭐ Holiday' },
  { id: 'leaves', label: '🍂🍁🍃 Fall' },
  { id: 'flowers', label: '🌸🌷🌼 Spring' },
  { id: 'pencils', label: '✏️📚🍎 School' },
  { id: 'hearts', label: '❤️💕🌹 Love' },
  { id: 'pumpkins', label: '🎃🍂🦇 Pumpkin patch' },
  { id: 'sun', label: '☀️🌊🐚 Beach' },
]

const TITLE_SIZES = [{ id: '32', label: 'S' }, { id: '40', label: 'M' }, { id: '48', label: 'L' }, { id: '60', label: 'XL' }, { id: '72', label: '2XL' }]
const SUB_SIZES = [{ id: '14', label: 'S' }, { id: '16', label: 'M' }, { id: '18', label: 'L' }, { id: '22', label: 'XL' }, { id: '26', label: '2XL' }]
const ALIGNS: { id: 'left' | 'center'; label: string }[] = [{ id: 'left', label: 'Left' }, { id: 'center', label: 'Center' }]
const LINE_ALIGNS: { id: TextBlock['align']; label: string }[] = [{ id: 'left', label: 'Left' }, { id: 'center', label: 'Center' }, { id: 'right', label: 'Right' }]
const LINE_SPACING = [{ id: '0', label: 'Normal' }, { id: '10', label: 'Wide' }, { id: '25', label: 'Wider' }, { id: '40', label: 'Widest' }]

const PLACES: { id: TextBlock['place']; label: string }[] = [
  { id: 'title', label: 'With the title' },
  { id: 'subtitle', label: 'With the subtitle' },
  { id: 'claim', label: 'Above the sign-up box' },
]

const PACKAGES: Record<string, { price: string; mins: string; photos: string }> = {
  'Holiday': { price: '250', mins: '20', photos: '10' },
  'Fall family': { price: '250', mins: '20', photos: '10' },
  'Spring blossom': { price: '250', mins: '15', photos: '7' },
  'Back to school': { price: '65', mins: '15', photos: '5' },
  'Valentine': { price: '225', mins: '20', photos: '5' },
  'Pumpkin patch': { price: '200', mins: '20', photos: '10' },
  'Summer beach': { price: '250', mins: '15', photos: '10' },
  'Branding': { price: '200', mins: '30', photos: '10' },
}

type Example = { name: string; cta: string; text: Record<string, string>; theme: Partial<SpecialTheme> }
function palLum(h: string): number { const m = /^#?([0-9a-f]{6})$/i.exec(h); if (!m) return 0.5; const n = parseInt(m[1], 16); return (0.299 * (n >> 16) + 0.587 * ((n >> 8) & 255) + 0.114 * (n & 255)) / 255 }

function liftText(text: Record<string, string>, theme: SpecialTheme): { text: Record<string, string>; theme: SpecialTheme } {
  const t = { ...text }
  const add: TextBlock[] = []
  const mk = (txt: string, o: Partial<TextBlock>): TextBlock => ({ text: txt, font: theme.bodyFont, color: theme.textColor, size: 17, align: 'left', place: 'claim', spacing: 0, upper: false, top: 0, ...o } as TextBlock)
  if ((t.price_line ?? '').trim()) { add.push(mk(t.price_line, { font: theme.headFont, color: theme.bgImage ? '#FFFFFF' : theme.accent, size: 24, align: 'center', place: 'subtitle' })); t.price_line = '' }
  if ((t.when_where ?? '').trim()) { add.push(mk(t.when_where, { font: theme.subFont, color: theme.subColor, size: 16, align: 'center', place: 'subtitle', top: -12 })); t.when_where = '' }
  if ((t.details_body ?? '').trim()) { add.push(mk((t.details_title ?? '').trim() || 'What is included', { font: theme.headFont, size: 26, top: 28 })); add.push(mk(t.details_body, { top: -8 })); t.details_body = ''; t.details_title = '' }
  if ((t.terms ?? '').trim()) { add.push(mk((t.terms_title ?? '').trim() || 'Good to know', { font: theme.headFont, size: 26, top: 28 })); add.push(mk(t.terms, { top: -8 })); t.terms = ''; t.terms_title = '' }
  return { text: t, theme: { ...theme, blocks: [...theme.blocks, ...add] } }
}

const EXAMPLES: Example[] = [
  {
    name: 'Holiday',
    cta: 'Reserve my session',
    theme: { bgColor: '#1F3A2E', decor: 'santa', headFont: 'playfair', titleColor: '#F6EFE2', titleSizePx: 56, subFont: 'lora', subColor: '#E9DFC9', textColor: '#F6EFE2', accent: '#C8A24A', btnText: '#1F3A2E', bodyFont: 'lora', cardBg: '#F6EFE2', cardText: '#1F3A2E', cardRadius: 20 },
    text: {
      hero_headline: 'Holiday Mini Sessions',
      brand_name: 'Juniper & Pine Photography',
      hero_sub: 'Twenty minutes by the tree, and your holiday cards are done.',
      price_line: '$250 · 20 minutes · 10 edited photos',
      when_where: 'Saturday, December 5 · The Lodge at Pine Hollow, Park City, UT',
      details_body: '20 minute session for your family\n10 edited photos in an online gallery\nA cozy holiday set with warm lights\nExtra photos and prints available',
      spots_note: 'Only 6 spots available',
      terms: 'Bookings are final and non-refundable, but you can pass your spot to a friend.',
      form_title: 'Save your holiday spot',
      thanks_message: 'Thank you! I will email you within a day to lock in your time.',
    },
  },
  {
    name: 'Fall family',
    cta: 'Book my mini',
    theme: { bgColor: '#F3E3CF', decor: 'leaves', headFont: 'cormorant', titleColor: '#4A2C17', titleSizePx: 60, titleAlign: 'left', subColor: '#6B4A33', subAlign: 'left', textColor: '#4A2C17', accent: '#B5532A', shape: 'rounded', cardBg: '#4A2C17', cardText: '#F6E8D3', cardRadius: 14 },
    text: {
      hero_headline: 'Fall Family Minis',
      brand_name: 'Marigold Lane Studio',
      hero_sub: 'Golden light, a short session, and no stress.',
      price_line: '$250 · 20 minutes · 10 edited photos',
      when_where: 'October 10 & 11 · Harlow Farm, Rhinebeck, NY',
      details_body: '20 minute outdoor session\n10 edited photos in an online gallery\nKids and pets welcome\nPrints and albums available',
      spots_note: 'Only 8 spots per day',
      terms: 'Rain date included. Bookings are final and non-refundable.',
      form_title: 'Pick your fall day',
      thanks_message: 'You are on the list! Watch your email for next steps.',
    },
  },
  {
    name: 'Spring blossom',
    cta: 'Save my spot',
    theme: { bgColor: '#FBEFF1', decor: 'flowers', headFont: 'playfair', titleColor: '#4B2A33', titleSizePx: 50, subFont: 'lora', subColor: '#7A4A57', textColor: '#4B2A33', accent: '#D77A8F', bodyFont: 'lora', cardBg: '#FFFFFF', cardText: '#4B2A33', cardRadius: 30 },
    text: {
      hero_headline: 'Spring Blossom Minis',
      brand_name: 'Wren & Willow Photo',
      hero_sub: 'Soft light, fresh blooms, and photos you will want on your wall.',
      price_line: '$250 · 15 minutes · 7 edited photos',
      when_where: 'Saturday, April 11 · Bloom Hill Gardens, Santa Barbara, CA',
      details_body: '15 minute session among the blossoms\n7 edited photos in an online gallery\nGreat for families, couples and moms\nExtra photos available',
      spots_note: 'Blossoms are short lived, so spots are limited',
      terms: 'Bookings are final and non-refundable. Weather dates are announced by email.',
      form_title: 'Join the blossom list',
      thanks_message: 'Thank you! I will be in touch soon with your time.',
    },
  },
  {
    name: 'Back to school',
    cta: 'Get on the list',
    theme: { bgColor: '#F2F6FA', decor: 'pencils', headFont: 'josefin', titleColor: '#17324D', titleSizePx: 48, titleAlign: 'left', subFont: 'worksans', subColor: '#3D5A78', subAlign: 'left', textColor: '#17324D', accent: '#F2B632', btnText: '#17324D', bodyFont: 'worksans', shape: 'square', cardBg: '#17324D', cardText: '#FFFFFF', cardRadius: 4 },
    text: {
      hero_headline: 'Back-to-School Portraits',
      brand_name: 'Penny Lane Portraits',
      hero_sub: 'A quick portrait to remember this grade.',
      price_line: '$65 · 15 minutes · 5 edited photos',
      when_where: 'Saturday, August 8 · Lincoln Park Pavilion, Austin, TX',
      details_body: '15 minute portrait session per child\n5 edited photos in an online gallery\nSiblings can share one slot\nPrints ready for grandparents',
      spots_note: 'Limited time slots',
      terms: 'Bookings are final and non-refundable.',
      form_title: 'Sign up for a time slot',
      thanks_message: 'Thank you! I will email you to confirm your time.',
    },
  },
  {
    name: 'Valentine',
    cta: 'Book our date',
    theme: { bgColor: '#2A1F24', decor: 'hearts', headFont: 'cormorant', titleColor: '#F6F1EA', titleSizePx: 60, subColor: '#E7D6DB', textColor: '#F6F1EA', accent: '#E0607E', btnText: '#FFFFFF', cardBg: '#4A2A33', cardText: '#F6F1EA', cardRadius: 24 },
    text: {
      hero_headline: 'Valentine Couples Minis',
      brand_name: 'Rosewood Collective',
      hero_sub: 'A short, relaxed session just for the two of you.',
      price_line: '$225 · 20 minutes · 5 edited photos',
      when_where: 'Saturday, February 6 · The Glass House Loft, Chicago, IL',
      details_body: '20 minute couples session\n5 edited photos in an online gallery\nPosing help, so no experience needed\nPrints available',
      spots_note: 'Only 5 spots',
      terms: 'Bookings are final and non-refundable, but can be gifted.',
      form_title: 'Reserve your date night',
      thanks_message: 'Thank you! I will email you shortly to pick your time.',
    },
  },
  {
    name: 'Pumpkin patch',
    cta: 'Pick my time',
    theme: { bgColor: '#1C1A24', decor: 'pumpkins', headFont: 'playfair', titleColor: '#FFF4E0', titleSizePx: 56, subFont: 'lora', subColor: '#F2D9B8', textColor: '#FFF4E0', accent: '#E8731A', btnText: '#1C1A24', bodyFont: 'lora', cardBg: '#2E2A3A', cardText: '#FFF4E0', cardRadius: 18 },
    text: {
      hero_headline: 'Pumpkin Patch Minis',
      brand_name: 'Hollow Oak Photography',
      hero_sub: 'Hay bales, pumpkins and the cutest fall photos.',
      price_line: '$200 · 20 minutes · 10 edited photos',
      when_where: 'Saturday, October 17 · Miller Family Pumpkin Patch, Marietta, GA',
      details_body: '20 minute session at the patch\n10 edited photos in an online gallery\nCostumes welcome\nPrints available',
      spots_note: 'Only 10 spots',
      terms: 'Bookings are final and non-refundable.',
      form_title: 'Choose your patch time',
      thanks_message: 'Thank you! I will email you to confirm your time.',
    },
  },
  {
    name: 'Summer beach',
    cta: 'Grab a sunset slot',
    theme: { bgColor: '#FFF3C4', decor: 'sun', headFont: 'josefin', titleColor: '#12414F', titleSizePx: 50, subFont: 'worksans', subColor: '#2F6A7A', textColor: '#12414F', accent: '#F6C42D', btnText: '#3A2F00', bodyFont: 'worksans', cardBg: '#12414F', cardText: '#FFF3C4', cardRadius: 22 },
    text: {
      hero_headline: 'Summer Beach Minis',
      brand_name: 'Salt & Sun Studio',
      hero_sub: 'Sand, sun and sunset light for the whole family.',
      price_line: '$250 · 15 minutes · 10 edited photos',
      when_where: 'Saturday, July 11 · Pebble Cove Beach, Clearwater, FL',
      details_body: '15 minute sunset session\n10 edited photos in an online gallery\nFamilies and couples welcome\nPrints available',
      spots_note: 'Only 6 spots',
      terms: 'Bookings are final and non-refundable. Weather dates by email.',
      form_title: 'Book your golden hour',
      thanks_message: 'Thank you! I will email you to pick your time.',
    },
  },
  {
    name: 'Branding',
    cta: 'Book my brand shoot',
    theme: { bgColor: '#FFFFFF', headFont: 'josefin', titleColor: '#111111', titleSizePx: 56, titleAlign: 'left', subFont: 'worksans', subColor: '#444444', subAlign: 'left', textColor: '#111111', accent: '#111111', bodyFont: 'worksans', shape: 'square', cardBg: '#111111', cardText: '#FFFFFF', cardRadius: 0 },
    text: {
      hero_headline: 'Branding Mini Sessions',
      brand_name: 'Atelier North',
      hero_sub: 'Fresh photos for your website and social media, in one short visit.',
      price_line: '$200 · 30 minutes · 10 edited photos',
      when_where: 'First Friday of the month · Downtown studio, Scottsdale, AZ',
      details_body: '30 minute session with two outfit changes\n10 edited photos for web and social\nPlanning call before the session\nFull usage for your business',
      spots_note: 'Only 4 spots this month',
      terms: 'Bookings are final and non-refundable.',
      form_title: 'Request your session',
      thanks_message: 'Thank you! I will email you to plan your session.',
    },
  },
]

const inputCls = 'mt-1 w-full rounded-xl border border-line bg-paper px-3 py-2 text-ink outline-none focus:border-twilight'
const rand = () => Math.random().toString(36).slice(2, 8)
const makeSlug = () => `special-${rand()}`

function toData(text: Record<string, string>, photos: string[], label: string, minis?: MiniOpt[]): SpecialData {
  const m = minis?.find((x) => x.id === text.mini_id)
  return {
    brand: text.brand_name ?? '',
    headline: text.hero_headline ?? '',
    sub: text.hero_sub ?? '',
    price: text.price_line ?? '',
    photos,
    details: text.details_body ?? '',
    spots: text.spots_note ?? '',
    label: label || 'Claim my spot',
    thanks: text.thanks_message ?? '',
    whenWhere: text.when_where ?? '',
    terms: text.terms ?? '',
    formTitle: text.form_title ?? '',
    detailsTitle: text.details_title ?? '',
    termsTitle: text.terms_title ?? '',
    miniId: text.mini_off === '1' ? undefined : text.mini_id || undefined,
    mini: m ? { id: m.id, title: m.title, price: m.price, duration_min: m.duration_min, location: m.location, tz: m.tz, slots: m.slots } : null,
  }
}

function toForm(f: Funnel | null): Form {
  const c = (f?.content ?? {}) as Record<string, unknown>
  const text: Record<string, string> = {}
  TEXT_KEYS.forEach((k) => { text[k] = String(c[k] ?? '') })
  return {
    id: f?.id ?? '',
    slug: f?.slug ?? makeSlug(),
    published: f?.published ?? false,
    cta_label: f?.cta_label ?? 'Claim my spot',
    text,
    photos: Array.isArray(c.photos) ? (c.photos as string[]) : [],
    theme: readTheme(c),
  }
}

function StepCard({ n, title, children }: { n: number; title: string; children: React.ReactNode }) {
  return (
    <section className="rounded-2xl border border-line bg-card p-6">
      <div className="flex items-center gap-3">
        <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-twilight text-sm font-medium text-white">{n}</span>
        <h2 className="font-fraunces text-xl font-semibold text-ink">{title}</h2>
      </div>
      <div className="mt-4">{children}</div>
    </section>
  )
}

function scrollPreviewTo(key: string) {
  const el = document.getElementById('special-preview')
  if (!el || document.body.dataset.pvClick) return
  if (key === 'claim') {
    const c = el.querySelector('#claim') as HTMLElement | null
    if (c) el.scrollTo({ top: c.getBoundingClientRect().top - el.getBoundingClientRect().top + el.scrollTop - 40, behavior: 'smooth' })
  } else {
    el.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior })
  }
}

function MiniCard({ title, children }: { title: string; summary?: string; children: React.ReactNode }) {
  return (
    <DesignGroup title={title} stay onOpen={() => scrollPreviewTo(title === 'Sign-up form' || title === 'Summary' ? 'claim' : 'top')}>
      {children}
    </DesignGroup>
  )
}

function NudgeBtns({ value, min, max, onChange }: { value: number; min: number; max: number; onChange: (n: number) => void }) {
  const cls = 'flex h-8 w-8 items-center justify-center rounded-full border border-line bg-card text-base leading-none text-twilight transition hover:border-twilight disabled:opacity-30'
  return (
    <div className="flex items-center gap-1">
      <button type="button" aria-label="Smaller" disabled={value <= min} onClick={() => onChange(Math.max(min, value - 1))} className={cls}>-</button>
      <button type="button" aria-label="Bigger" disabled={value >= max} onClick={() => onChange(Math.min(max, value + 1))} className={cls}>+</button>
    </div>
  )
}

function SizeField({ value, min, max, onChange }: { value: number; min: number; max: number; onChange: (n: number) => void }) {
  const [txt, setTxt] = useState(String(value))
  useEffect(() => setTxt(String(value)), [value])
  return (
    <div className="mt-1 flex items-center gap-3">
      <input
        type="number"
        value={txt}
        min={min}
        max={max}
        onChange={(e) => { setTxt(e.target.value); const n = Number(e.target.value); if (Number.isFinite(n) && n >= min && n <= max) onChange(n) }}
        onBlur={() => setTxt(String(value))}
        className="w-16 [appearance:textfield] [&::-webkit-inner-spin-button]:appearance-none [&::-webkit-outer-spin-button]:appearance-none rounded-xl border border-line bg-card px-3 py-2 text-center text-ink outline-none focus:border-twilight"
      />
      <NudgeBtns value={value} min={min} max={max} onChange={onChange} />
      <span className="text-sm text-ink-soft">px</span>
      <input type="range" min={min} max={max} value={value} onChange={(e) => onChange(Number(e.target.value))} className="flex-1 accent-twilight" />
    </div>
  )
}

// A number you can type or nudge with the arrows. No slider.
function SizeBox({ value, min, max, onChange }: { value: number; min: number; max: number; onChange: (n: number) => void }) {
  const [txt, setTxt] = useState(String(value))
  useEffect(() => setTxt(String(value)), [value])
  return (
    <div className="mt-1 flex items-center gap-2">
      <input
        type="number"
        value={txt}
        min={min}
        max={max}
        onChange={(e) => { setTxt(e.target.value); const n = Number(e.target.value); if (Number.isFinite(n) && n >= min && n <= max) onChange(n) }}
        onBlur={() => setTxt(String(value))}
        className="w-16 [appearance:textfield] [&::-webkit-inner-spin-button]:appearance-none [&::-webkit-outer-spin-button]:appearance-none rounded-xl border border-line bg-card px-3 py-2 text-center text-ink outline-none focus:border-twilight"
      />
      <NudgeBtns value={value} min={min} max={max} onChange={onChange} />
      <span className="text-sm text-ink-soft">px</span>
    </div>
  )
}

// A slider with a plain readout. No number box.
function PadSlider({ value, min, max, onChange }: { value: number; min: number; max: number; onChange: (n: number) => void }) {
  return (
    <div className="mt-1 flex items-center gap-3">
      <input type="range" min={min} max={max} value={value} onChange={(e) => onChange(Number(e.target.value))} className="flex-1 accent-twilight" />
      <span className="w-16 text-right text-sm text-ink-soft">{value} px</span>
    </div>
  )
}

function PctSlider({ value, min, max, onChange }: { value: number; min: number; max: number; onChange: (n: number) => void }) {
  return (
    <div className="mt-1 flex items-center gap-3">
      <input type="range" min={min} max={max} value={value} onChange={(e) => onChange(Number(e.target.value))} className="flex-1 accent-twilight" />
      <span className="w-16 text-right text-sm text-ink-soft">{value}%</span>
    </div>
  )
}

function Label({ children }: { children: React.ReactNode }) {
  return <span className="text-sm font-medium text-ink">{children}</span>
}

function Chips<T extends string>({ value, options, onChange }: { value: T; options: { id: T; label: string }[]; onChange: (v: T) => void }) {
  return (
    <div className="mt-1 flex flex-wrap gap-2">
      {options.map((o) => (
        <button key={o.id} type="button" onClick={() => onChange(o.id)} className={`rounded-full border px-4 py-1.5 text-sm transition ${value === o.id ? 'border-twilight bg-twilight/10 text-twilight' : 'border-line bg-card text-ink-soft hover:border-twilight'}`}>{o.label}</button>
      ))}
    </div>
  )
}

function ColorField({ label, value, onChange }: { label: string; value: string; onChange: (v: string) => void }) {
  return <ColorInput label={label} value={value} onChange={onChange} swatches={SWATCHES} />
}

function FontPicker({ label, value, onChange }: { label: string; value: string; onChange: (k: string) => void }) {
  const [open, setOpen] = useState(false)
  const [cat, setCat] = useState('all')
  const box = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (!open) return
    const h = (e: MouseEvent) => { if (box.current && !box.current.contains(e.target as Node)) setOpen(false) }
    document.addEventListener('mousedown', h)
    return () => document.removeEventListener('mousedown', h)
  }, [open])
  const cats = Array.from(new Set(Object.values(FONT_OPTIONS).map((f) => f.cat)))
  const list = Object.entries(FONT_OPTIONS).filter(([, f]) => cat === 'all' || f.cat === cat)
  const cur = FONT_OPTIONS[value]
  return (
    <div ref={box}>
      <Label>{label}</Label>
      <button type="button" onClick={() => setOpen(!open)} className="mt-1 block w-full rounded-xl border border-line bg-card px-3 py-2 text-left text-lg text-ink" style={{ fontFamily: cur?.family }}>
        {cur?.label ?? 'Pick a font'}
      </button>
      {open && (
        <div className="mt-2 rounded-xl border border-line bg-card p-3">
          <div className="mb-2 flex flex-wrap items-center gap-2">
            {['all', ...cats].map((c) => (
              <button key={c} type="button" onClick={() => setCat(c)} className={`rounded-full border px-3 py-1 text-xs capitalize ${cat === c ? 'border-twilight bg-twilight/10 text-twilight' : 'border-line text-ink-soft'}`}>{c}</button>
            ))}
            <button type="button" onClick={() => setOpen(false)} className="ml-auto rounded-full bg-twilight px-4 py-1 text-xs font-medium text-white">Done</button>
          </div>
          <div className="max-h-64 overflow-y-auto">
            {list.map(([k, f]) => (
              <button key={k} type="button" onClick={() => onChange(k)} className={`block w-full rounded-lg px-3 py-2 text-left text-xl hover:bg-paper ${k === value ? 'bg-paper' : ''}`} style={{ fontFamily: f.family }}>{f.label}</button>
            ))}
          </div>
        </div>
      )}
    </div>
  )
}


// ---- Link picture designer: a small design area, 1200 x 630, with its own background and elements ----
type OgDesign = { bg: string; bgImage: string; free: FreeBox[] }
const OG_W = 1200
const OG_H = 630

function ogSeed(text: Record<string, string>, th: SpecialTheme): OgDesign {
  const mk = (t: string, font: string, color: string, size: number, y: number, upper: boolean): FreeBox => ({
    kind: 'text', icon: 'heart', src: '', text: t, font, color, size, align: 'center', spacing: upper ? 10 : 0, upper, x: 10, y, w: 80, rot: 0,
  })
  const free: FreeBox[] = []
  if (text.brand_name) free.push(mk(text.brand_name, th.nameFont || th.subFont, th.nameColor || th.textColor, 9, 12, true))
  if (text.hero_headline) free.push(mk(text.hero_headline, th.headFont, th.titleColor, 31, 20, false))
  if (text.hero_sub) free.push(mk(text.hero_sub.split('\n')[0], th.subFont, th.subColor, 11, 40, false))
  return { bg: th.bgColor, bgImage: th.bgImage || '', free }
}

function ogParse(raw: string | undefined): OgDesign | null {
  if (!raw) return null
  try {
    const j = JSON.parse(raw)
    if (j && typeof j.bg === 'string' && Array.isArray(j.free)) return { bg: j.bg, bgImage: typeof j.bgImage === 'string' ? j.bgImage : '', free: j.free as FreeBox[] }
  } catch { /* fall through */ }
  return null
}

async function ogRender(d: OgDesign): Promise<Blob | null> {
  const cv = document.createElement('canvas')
  cv.width = OG_W; cv.height = OG_H
  const ctx = cv.getContext('2d') as CanvasRenderingContext2D & { letterSpacing?: string }
  if (!ctx) return null
  const load = (src: string) => new Promise<HTMLImageElement>((res, rej) => { const i = new Image(); i.crossOrigin = 'anonymous'; i.onload = () => res(i); i.onerror = rej; i.src = src })
  ctx.fillStyle = d.bg; ctx.fillRect(0, 0, OG_W, OG_H)
  if (d.bgImage) {
    try {
      const img = await load(d.bgImage)
      const r = Math.max(OG_W / img.width, OG_H / img.height)
      ctx.drawImage(img, (OG_W - img.width * r) / 2, (OG_H - img.height * r) / 2, img.width * r, img.height * r)
    } catch { /* skip a picture that will not load */ }
  }
  for (const b of d.free) {
    const left = (b.x / 100) * OG_W
    const top = (b.y / 100) * OG_W
    ctx.save()
    if (b.kind === 'text') {
      if (!b.text.trim()) { ctx.restore(); continue }
      const fs = (b.size / 3.9 / 100) * OG_W
      const fam = FONT_OPTIONS[b.font]?.family ?? 'sans-serif'
      try { await document.fonts.load(`${fs}px ${fam}`) } catch { /* ignore */ }
      ctx.font = `${fs}px ${fam}`
      if ('letterSpacing' in ctx) ctx.letterSpacing = b.spacing ? (b.spacing / 100) * fs + 'px' : '0px'
      const w = (b.w / 100) * OG_W
      const src = b.upper ? b.text.toUpperCase() : b.text
      const lines: string[] = []
      for (const para of src.split('\n')) {
        let line = ''
        for (const word of para.split(/\s+/).filter(Boolean)) {
          const test = line ? line + ' ' + word : word
          if (ctx.measureText(test).width > w && line) { lines.push(line); line = word } else line = test
        }
        lines.push(line)
      }
      const lh = fs * 1.2
      const h = lines.length * lh
      ctx.translate(left + w / 2, top + h / 2)
      ctx.rotate((b.rot * Math.PI) / 180)
      ctx.fillStyle = b.color
      ctx.textBaseline = 'middle'
      ctx.textAlign = b.align
      const ax = b.align === 'left' ? -w / 2 : b.align === 'right' ? w / 2 : 0
      lines.forEach((l, i) => ctx.fillText(l, ax, -h / 2 + (i + 0.5) * lh))
    } else if (b.kind === 'icon') {
      const px = (b.size / 3.9 / 100) * OG_W
      ctx.translate(left + px / 2, top + px / 2)
      ctx.rotate((b.rot * Math.PI) / 180)
      ctx.translate(-px / 2, -px / 2)
      ctx.scale(px / 24, px / 24)
      ctx.strokeStyle = b.color; ctx.lineWidth = 1.5; ctx.lineCap = 'round'; ctx.lineJoin = 'round'
      ctx.stroke(new Path2D((ICONS[b.icon] ?? ICONS.heart).d))
    } else if (b.src) {
      try {
        const img = await load(b.src)
        const w = (b.w / 100) * OG_W
        const h = (w * img.height) / img.width
        ctx.translate(left + w / 2, top + h / 2)
        ctx.rotate((b.rot * Math.PI) / 180)
        ctx.drawImage(img, -w / 2, -h / 2, w, h)
      } catch { /* skip */ }
    }
    ctx.restore()
  }
  return await new Promise<Blob | null>((res) => cv.toBlob(res, 'image/jpeg', 0.92))
}

function OgDesigner({ text, theme, setText, busy, pickPic, camri, chooseFinished, setMessage, sel, setSel }: {
  text: Record<string, string>
  theme: SpecialTheme
  setText: (k: string, v: string) => void
  busy: boolean
  pickPic: (file: File) => Promise<string>
  camri: (prompt: string) => Promise<string>
  chooseFinished: () => void
  setMessage: (m: string) => void
  sel: number | null
  setSel: (n: number | null) => void
}) {
  const parsed = ogParse(text.og_design)
  const d = parsed ?? ogSeed(text, theme)
  const [prompt, setPrompt] = useState('')
  const [working, setWorking] = useState(false)
  const fileRef = useRef<HTMLInputElement>(null)
  const replaceRef = useRef<number | 'bg' | null>(null)
  const put = (n: OgDesign) => setText('og_design', JSON.stringify(n))
  const setFreeAt = (i: number, patch: Partial<FreeBox>) => put({ ...d, free: d.free.map((b, j) => (j === i ? { ...b, ...patch } : b)) })
  const add = (kind: FreeBox['kind'], src = '') => {
    if (d.free.length >= 40) return
    const box: FreeBox = { kind, icon: 'heart', src, text: '', font: theme.subFont, color: theme.titleColor, size: kind === 'icon' ? 24 : kind === 'text' ? 12 : 20, align: 'center', spacing: 0, upper: false, x: kind === 'text' ? 10 : kind === 'icon' ? 46 : 30, y: 20, w: kind === 'image' ? 40 : 80, rot: 0 }
    put({ ...d, free: [...d.free, box] })
    setSel(d.free.length)
  }
  const curEl = sel !== null && sel < d.free.length ? sel : d.free.length ? 0 : -1
  const run = async (fn: () => Promise<void>) => {
    setWorking(true)
    try { await fn() } catch (e) { setMessage(e instanceof Error ? e.message : 'That did not work.') } finally { setWorking(false) }
  }
  const onFile = (f: File) => run(async () => {
    const url = await pickPic(f)
    const t = replaceRef.current
    replaceRef.current = null
    if (t === 'bg') put({ ...d, bgImage: url })
    else if (t !== null) setFreeAt(t, { src: url })
    else add('image', url)
  })
  const makeWithCamri = () => run(async () => { const url = await camri(prompt.trim()); put({ ...d, bgImage: url }) })
  const off = busy || working

  return (
    <div className="space-y-4">
      <input ref={fileRef} type="file" accept="image/*" className="hidden" onChange={(e) => { const f = e.target.files?.[0]; if (f) onFile(f); e.target.value = '' }} />
      <div className="space-y-3 rounded-xl border border-line bg-paper p-4">
        <p className="text-sm font-medium text-ink">Background</p>
        <div className="max-w-xs">
          <ColorField label="Color" value={d.bg} onChange={(v) => put({ ...d, bg: v })} />
        </div>
        <div className="flex flex-wrap gap-2">
          <button type="button" disabled={off} onClick={() => { replaceRef.current = 'bg'; fileRef.current?.click() }} className="rounded-full border border-line bg-card px-4 py-2 text-sm text-ink transition hover:border-twilight">{d.bgImage ? 'Change background picture' : 'Add a background picture'}</button>
          {d.bgImage && <button type="button" onClick={() => put({ ...d, bgImage: '' })} className="rounded-full border border-line bg-card px-4 py-2 text-sm text-ink-soft transition hover:border-twilight">Remove picture</button>}
        </div>
        <div>
          <Label>Or have Camri paint one</Label>
          <input placeholder="Describe it, like soft candlelit pine branches" value={prompt} onChange={(e) => setPrompt(e.target.value)} className={inputCls} />
          <button type="button" disabled={off || !prompt.trim()} onClick={makeWithCamri} className="mt-2 rounded-full bg-twilight px-4 py-2 text-sm font-medium text-white transition hover:opacity-90 disabled:opacity-50">{working ? 'Working... this can take a minute' : 'Make with Camri'}</button>
        </div>
      </div>

      <div className="space-y-3 rounded-xl border border-line bg-paper p-4">
        <p className="text-sm font-medium text-ink">Words, icons and pictures</p>
        <p className="text-xs text-ink-soft">Drag them right on the Link preview beside you. Select one to get its move handle, width dot and tilt, or type its words straight onto the picture.</p>
        {d.free.length > 0 && (
          <Chips value={String(curEl)} options={d.free.map((b, i) => ({ id: String(i), label: `${i + 1} ${b.kind === 'text' ? 'Text' : b.kind === 'icon' ? 'Icon' : 'Picture'}` }))} onChange={(v) => setSel(Number(v))} />
        )}
        {curEl >= 0 && (() => {
          const b = d.free[curEl]
          const i = curEl
          return (
            <div key={i} className="space-y-4 rounded-xl border border-twilight bg-card p-4">
              <div className="flex items-center justify-end gap-3">
                <button type="button" onClick={() => { put({ ...d, free: [...d.free, { ...b, y: b.y + 4 }] }); setSel(d.free.length) }} className="text-xs text-ink-soft underline hover:text-ink">Copy</button>
                <button type="button" onClick={() => { put({ ...d, free: d.free.filter((_, j) => j !== i) }); setSel(null) }} className="text-xs text-ink-soft underline hover:text-red-700">Remove</button>
              </div>
              {b.kind === 'text' && (
                <>
                  <label className="block">
                    <Label>Words</Label>
                    <textarea rows={2} value={b.text} onChange={(e) => setFreeAt(i, { text: e.target.value })} className={inputCls} />
                  </label>
                  <FontPicker label="Font" value={b.font} onChange={(k) => setFreeAt(i, { font: k })} />
                </>
              )}
              {b.kind === 'icon' && (
                <div>
                  <Label>Icon</Label>
                  <div className="mt-1 flex flex-wrap gap-2">
                    {Object.entries(ICONS).map(([k, ic]) => (
                      <button key={k} type="button" title={ic.label} onClick={() => setFreeAt(i, { icon: k })} className={`rounded-lg border p-2 ${b.icon === k ? 'border-twilight bg-twilight/10 text-twilight' : 'border-line bg-card text-ink-soft hover:border-twilight'}`}>
                        <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth={1.5} strokeLinecap="round" strokeLinejoin="round"><path d={ic.d} /></svg>
                      </button>
                    ))}
                  </div>
                </div>
              )}
              {b.kind === 'image' && (
                <button type="button" disabled={off} onClick={() => { replaceRef.current = i; fileRef.current?.click() }} className="rounded-full border border-line bg-card px-4 py-2 text-sm text-ink transition hover:border-twilight">{b.src ? 'Change picture' : 'Choose a picture'}</button>
              )}
              {b.kind !== 'image' && (
                <div className="flex items-end gap-4">
                  <div className="min-w-0 max-w-xs flex-1">
                    <ColorField label="Color" value={b.color} onChange={(v) => setFreeAt(i, { color: v })} />
                  </div>
                  <div>
                    <Label>Size</Label>
                    <SizeBox value={b.size} min={4} max={200} onChange={(n) => setFreeAt(i, { size: n })} />
                  </div>
                </div>
              )}
              {b.kind === 'text' && (
                <div>
                  <Label>Letter spacing</Label>
                  <Chips value={String(b.spacing)} options={LINE_SPACING} onChange={(v) => setFreeAt(i, { spacing: Number(v) })} />
                </div>
              )}
            </div>
          )
        })()}
        <div className="flex flex-wrap gap-2">
          <button type="button" onClick={() => add('text')} className="rounded-full border border-line bg-card px-4 py-2 text-sm text-ink transition hover:border-twilight">+ Text</button>
          <button type="button" onClick={() => add('icon')} className="rounded-full border border-line bg-card px-4 py-2 text-sm text-ink transition hover:border-twilight">+ Icon</button>
          <button type="button" disabled={off} onClick={() => { replaceRef.current = null; fileRef.current?.click() }} className="rounded-full border border-line bg-card px-4 py-2 text-sm text-ink transition hover:border-twilight">+ Picture</button>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <button type="button" onClick={() => { if (window.confirm('Start over from your special design? This replaces the picture design.')) put(ogSeed(text, theme)) }} className="rounded-full border border-line bg-card px-4 py-2 text-sm text-ink transition hover:border-twilight">Start over from my design</button>
        <button type="button" disabled={off} onClick={chooseFinished} className="rounded-full border border-line bg-card px-4 py-2 text-sm text-ink transition hover:border-twilight">Upload a finished picture instead</button>
        {text.og_image && <button type="button" onClick={() => setText('og_image', '')} className="text-xs text-ink-soft underline hover:text-red-700">Remove saved picture</button>}
      </div>
      <p className="text-xs text-ink-soft">Your link picture is made when you tap Save at the bottom.</p>
    </div>
  )
}

export default function SpecialsPage() {
  const ent = useEntitlements()
  const router = useRouter()
  const [userId, setUserId] = useState<string | null>(null)
  const [items, setItems] = useState<Funnel[]>([])
  const [leads, setLeads] = useState<Lead[]>([])
  const [form, setForm] = useState<Form | null>(null)
  const [message, setMessage] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)
  const [uploading, setUploading] = useState(false)
  const bgInput = useRef<HTMLInputElement>(null)
  const [minis, setMinis] = useState<MiniOpt[]>([])
  const [ssDate, setSsDate] = useState('')
  const [ssWhere, setSsWhere] = useState('')
  const [ssStart, setSsStart] = useState('17:00')
  const [ssEnd, setSsEnd] = useState('20:00')
  const [ssMins, setSsMins] = useState('20')
  const [ssPrice, setSsPrice] = useState('')
  const [ssPhotos, setSsPhotos] = useState('')
  const [ssBusy, setSsBusy] = useState(false)
  const [ssErr, setSsErr] = useState<string | null>(null)
  const lastMini = useRef('')
  const autoRan = useRef(false)
  const [autoStage, setAutoStage] = useState(0)
  const [profile, setProfile] = useState<Record<string, unknown> | null>(null)
  const [myLook, setMyLook] = useState<Record<string, unknown> | null>(null)
  const [ready, setReady] = useState(false)
  const [spMsgs, setSpMsgs] = useState<{ from: 'you' | 'cami'; text: string }[]>([])
  const [spInput, setSpInput] = useState('')
  const [spBusy, setSpBusy] = useState(false)
  const [spUndo, setSpUndo] = useState<Form | null>(null)
  const [spTour, setSpTour] = useState<number | null>(null)
  const [spOffer, setSpOffer] = useState<{ price?: number; minutes?: number; photos?: number; when?: string; place?: string; spots?: number }>({})
  const SP_Q = ["Let's design your special together. What's the occasion?", 'Now pick a color mood.', 'How should your buttons look?', 'Last one. Tell me about your offer in a sentence or two and I will write the headline and details.']
  const SP_PALS = [
    { name: 'Warm cream & rose', theme: { bgColor: '#FAF7F2', titleColor: '#2A1F24', subColor: '#6B5A5E', textColor: '#2A1F24', accent: '#A9545F', btnText: '#FFFFFF', cardBg: '#FFFFFF', cardText: '#2A1F24' } },
    { name: 'Deep green & gold', theme: { bgColor: '#1F3A2E', titleColor: '#F6EFE2', subColor: '#E9DFC9', textColor: '#F6EFE2', accent: '#B08D57', btnText: '#1F3A2E', cardBg: '#F6EFE2', cardText: '#1F3A2E' } },
    { name: 'Soft blush', theme: { bgColor: '#FBEFF1', titleColor: '#4A2A32', subColor: '#7A5A62', textColor: '#4A2A32', accent: '#C98A8D', btnText: '#2A1F24', cardBg: '#FFFFFF', cardText: '#4A2A32' } },
    { name: 'Baby blue & tan', theme: { bgColor: '#F3F8FC', titleColor: '#2A1F24', subColor: '#5B6B78', textColor: '#2A1F24', accent: '#B59882', btnText: '#FFFFFF', cardBg: '#FFFFFF', cardText: '#2A1F24' } },
    { name: 'Sage & cream', theme: { bgColor: '#EEF1E8', titleColor: '#2F3B2C', subColor: '#5E6B58', textColor: '#2F3B2C', accent: '#7C8F6B', btnText: '#FFFFFF', cardBg: '#FBFAF4', cardText: '#2F3B2C' } },
    { name: 'Dark & dramatic', theme: { bgColor: '#17141A', titleColor: '#F4EEE8', subColor: '#D9CFC4', textColor: '#F4EEE8', accent: '#E6D3B3', btnText: '#17141A', cardBg: '#2A242E', cardText: '#F4EEE8' } },
  ]
  const spChip = 'rounded-full border border-black/10 bg-white px-3 py-1.5 text-xs text-ink transition hover:border-twilight'
  const spSay = (text: string) => setSpMsgs((m) => [...m, { from: 'cami', text }])
  const spMe = (text: string) => setSpMsgs((m) => [...m, { from: 'you', text }])
  const spPatch = (label: string, fn: (f: Form) => Form, next: number) => {
    if (!form) return
    spMe(label)
    setSpUndo(form)
    setForm(fn(form))
    spSay(SP_Q[next])
    setSpTour(next)
  }
  const applyOffer = (o: { price?: number; minutes?: number; photos?: number; when?: string; place?: string; spots?: number }) => {
    setForm((f) => {
      if (!f) return f
      const text = { ...f.text }
      const parts: string[] = []
      if (o.price != null) parts.push('$' + o.price.toLocaleString(undefined, { maximumFractionDigits: 2 }))
      if (o.minutes != null) parts.push(o.minutes + ' min')
      if (o.photos != null) parts.push(o.photos + ' photos')
      if (parts.length) text.price_line = parts.join(' · ')
      const ww = [o.when, o.place].filter(Boolean).join(' · ')
      if (ww) text.when_where = ww
      if (o.spots != null) text.spots_note = 'Only ' + o.spots + (o.spots === 1 ? ' spot' : ' spots') + ' available'
      return { ...f, text }
    })
    if (o.price != null) setSsPrice(String(o.price))
    if (o.minutes != null) setSsMins(String(o.minutes))
    if (o.photos != null) setSsPhotos(String(o.photos))
    if (o.place) setSsWhere(o.place)
  }
  async function spAsk(raw: string) {
    const t = raw.trim()
    if (!t || spBusy || !form) return
    const last = spTour === 3
    const outgoing = last ? 'Write my special page copy: headline, subhead, and what is included. About my offer: ' + t : t
    if (last) setSpTour(null)
    setSpInput('')
    setSpBusy(true)
    spMe(t)
    try {
      const sess = (await supabase?.auth.getSession())?.data.session
      const th = form.theme as unknown as Record<string, string>
      const fonts = Array.from(new Set(EXAMPLES.flatMap((e) => [e.theme.headFont, e.theme.subFont, e.theme.bodyFont]).filter(Boolean)))
      const res = await fetch('/api/ai/camri-special', { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${sess?.access_token ?? ''}` }, body: JSON.stringify({ message: outgoing, history: spMsgs.slice(-8), presets: EXAMPLES.map((e) => e.name), decors: Object.keys(DECOR_EMOJI), fonts, current: { offer: spOffer, cta_label: form.cta_label, text: form.text, colors: { bg: th.bgColor, accent: th.accent, title: th.titleColor, text: th.textColor }, decor: th.decor, shape: th.shape } }) })
      const j = await res.json()
      if (!res.ok) throw new Error(j.error ?? 'Camri hit a snag.')
      const ch = j.changes ?? {}
      if (ch.preset) { setSpUndo(form); makeItForMe(ch.preset) }
      else if (ch.cta_label || Object.keys(ch.text ?? {}).length || Object.keys(ch.theme ?? {}).length) {
        setSpUndo(form)
        setForm((f) => f && ({ ...f, cta_label: ch.cta_label ?? f.cta_label, text: { ...f.text, ...(ch.text ?? {}) }, theme: { ...f.theme, ...(ch.theme ?? {}) } }))
      }
      const merged = { ...spOffer, ...(ch.offer ?? {}) }
      if (Object.keys(merged).length) { setSpOffer(merged); applyOffer(merged) }
      spSay(j.reply)
      if (last) spSay('Add your photos, check the preview, then save and publish in step 3.')
    } catch (e) {
      spSay((e as Error).message)
    } finally {
      setSpBusy(false)
    }
  }
  const photoInput = useRef<HTMLInputElement>(null)

  const load = useCallback(async (uid: string) => {
    const sb = supabase
    if (!sb) return
    const { data } = await sb.from('funnel_pages').select('*').eq('owner_id', uid).order('created_at', { ascending: false })
    const rows = (data ?? []) as Funnel[]
    setItems(rows)
    if (rows.length) {
      const { data: l } = await sb.from('funnel_leads').select('*').in('funnel_id', rows.map((r) => r.id)).order('created_at', { ascending: false })
      setLeads((l ?? []) as Lead[])
    } else {
      setLeads([])
    }
  }, [])

  useEffect(() => {
    async function init() {
      const sb = supabase
      if (!sb) return
      const { data: sess } = await sb.auth.getSession()
      if (!sess.session) { router.replace('/login?next=/specials'); return }
      setUserId(sess.session.user.id)
      setForm((f) => {
        const base = f ?? toForm(null)
        try {
          const q = new URLSearchParams(window.location.search)
          const qDate = q.get('date')
          if (!qDate || f) return base
          const day = new Date(qDate + 'T12:00:00').toLocaleDateString(undefined, { weekday: 'long', month: 'long', day: 'numeric' })
          return { ...base, text: { ...base.text, when_where: day } }
        } catch { return base }
      })
      try {
        const q = new URLSearchParams(window.location.search)
        const qDate = q.get('date')
        if (qDate) {
          setSsDate(qDate)
          if (q.get('price')) setSsPrice(q.get('price') as string)
          if (q.get('mins')) setSsMins(q.get('mins') as string)
          if (q.get('start')) setSsStart(q.get('start') as string)
          if (q.get('end')) setSsEnd(q.get('end') as string)
        }
      } catch {}
      ;(async () => {
        const { data: m } = await sb.from('mini_sessions').select('id,title,description,location,price,duration_min,tz,photos_included').eq('owner_id', sess.session.user.id).eq('active', true).order('created_at', { ascending: false })
        const list = (m ?? []) as Omit<MiniOpt, 'slots'>[]
        let slots: { id: string; mini_id: string; starts_at: string }[] = []
        if (list.length) {
          const { data: sl } = await sb.from('mini_slots').select('id,mini_id,starts_at').in('mini_id', list.map((x) => x.id)).eq('status', 'open').order('starts_at')
          slots = (sl ?? []) as typeof slots
        }
        setMinis(list.map((x) => ({ ...x, slots: slots.filter((y) => y.mini_id === x.id) })))
      })()
      ;(async () => {
        const { data: pr } = await sb.from('profiles').select('*').eq('id', sess.session.user.id).maybeSingle()
        setProfile((pr ?? null) as Record<string, unknown> | null)
      })()
      setMyLook(((sess.session.user.user_metadata ?? {}) as Record<string, unknown>).special_look as Record<string, unknown> | null ?? null)
      await load(sess.session.user.id)
      setReady(true)
    }
    init()
  }, [router, load])

  const LOOK_KEYS = ['bgColor', 'bgColor2', 'bgDir', 'bgImage', 'overlay', 'overlayColor', 'bgPosX', 'bgPosY', 'bgBlur', 'decor', 'decorSize', 'decorDensity', 'decorAmt', 'texture', 'textureAmt', 'headFont', 'subFont', 'bodyFont', 'nameFont', 'titleColor', 'subColor', 'textColor', 'accent', 'btnText', 'cardBg', 'cardText'] as const
  const saveLook = async () => {
    if (!form) return
    const look: Record<string, unknown> = {}
    for (const k of LOOK_KEYS) look[k] = (form.theme as Record<string, unknown>)[k]
    if (!supabase) return
    const { error } = await supabase.auth.updateUser({ data: { special_look: look } })
    if (error) { flash('Could not save your look'); return }
    setMyLook(look)
    flash('Look saved')
  }
  const useLook = () => {
    if (!myLook) return
    const patch: Record<string, unknown> = {}
    for (const k of LOOK_KEYS) if (myLook[k] !== undefined) patch[k] = myLook[k]
    setTheme(patch as Partial<SpecialTheme>)
    flash('Your look is applied')
  }
  const flash = (m: string) => { setMessage(m); setTimeout(() => setMessage(null), 2500) }
  const setTheme = (patch: Partial<SpecialTheme>) => setForm((f) => (f ? { ...f, theme: { ...f.theme, ...patch } } : f))
  const pickMini = (id: string) =>
    setForm((f) => {
      if (!f) return f
      const m = minis.find((x) => x.id === id)
      const text: Record<string, string> = { ...f.text, mini_id: id }
      if (m) {
        text.price_line = '$' + Number(m.price).toLocaleString(undefined, { maximumFractionDigits: 2 }) + (m.duration_min ? ' · ' + m.duration_min + ' min' : '')
        if (!text.when_where.trim() && m.location) text.when_where = m.location
        if (!text.details_body.trim() && m.description) text.details_body = m.description
      } else {
        text.price_line = ''
      }
      return { ...f, text }
    })
  const linkedMini = form ? minis.find((x) => x.id === form.text.mini_id) : undefined
  const ssSlots = (() => {
    const mins = parseInt(ssMins, 10)
    const out: Date[] = []
    if (!ssDate || !ssStart || !ssEnd || !(mins >= 5)) return out
    const start = new Date(`${ssDate}T${ssStart}`).getTime()
    const end = new Date(`${ssDate}T${ssEnd}`).getTime()
    for (let t = start; t + mins * 60000 <= end && out.length < 41; t += mins * 60000) out.push(new Date(t))
    return out
  })()
  const clock = (d: Date) => d.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })
  const buildSlots = async (titleOverride?: string) => {
    setSsErr(null)
    const sb = supabase
    if (!sb || !userId || !form) return
    const pr = parseFloat(ssPrice)
    const mins = parseInt(ssMins, 10)
    const photosN = parseInt(ssPhotos, 10)
    if (!ssDate) { setSsErr('Pick the day.'); return }
    if (!(pr >= 0.5)) { setSsErr('Enter a price of at least $0.50.'); return }
    if (ssSlots.length === 0) { setSsErr('Make the end time later than the start time.'); return }
    if (ssSlots.length > 40) { setSsErr('That makes more than 40 times. Shorten the window or make each session longer.'); return }
    setSsBusy(true)
    try {
      const tz = Intl.DateTimeFormat().resolvedOptions().timeZone || 'America/Denver'
      const title = ((typeof titleOverride === 'string' ? titleOverride : form.text.hero_headline) || 'Mini session').trim()
      const where = ssWhere.trim()
      const { data: mini, error: me } = await sb.from('mini_sessions').insert({ owner_id: userId, title, location: where || null, price: pr, duration_min: mins, tz, photos_included: photosN >= 0 ? photosN : null }).select('id').single()
      if (me || !mini) throw new Error(me?.message || 'Could not save.')
      const rows = ssSlots.map((d) => ({ mini_id: mini.id, owner_id: userId, starts_at: d.toISOString() }))
      const { data: sl, error: se } = await sb.from('mini_slots').insert(rows).select('id,starts_at')
      if (se) { await sb.from('mini_sessions').delete().eq('id', mini.id); throw new Error(se.message) }
      const slots = ((sl ?? []) as { id: string; starts_at: string }[]).sort((a, b) => a.starts_at.localeCompare(b.starts_at))
      const opt: MiniOpt = { id: mini.id, title, description: null, location: where || null, price: pr, duration_min: mins, tz, photos_included: photosN >= 0 ? photosN : null, slots }
      setMinis((prev) => [opt, ...prev])
      lastMini.current = mini.id
      const day = new Intl.DateTimeFormat('en-US', { weekday: 'long', month: 'long', day: 'numeric' }).format(ssSlots[0])
      const priceLine = '$' + pr.toLocaleString(undefined, { maximumFractionDigits: 2 }) + ' · ' + mins + ' min' + (photosN >= 0 ? ' · ' + photosN + ' photos' : '')
      setForm((f) => (f ? { ...f, text: { ...f.text, mini_id: mini.id, price_line: priceLine, when_where: where ? day + ' · ' + where : day, spots_note: slots.length + (slots.length === 1 ? ' spot left' : ' spots left') } } : f))
      flash('Time slots built.')
    } catch (e) {
      setSsErr(e instanceof Error ? e.message : 'Could not build the time slots.')
    } finally {
      setSsBusy(false)
    }
  }
  const makeItForMe = (name: string) => {
    const ex = EXAMPLES.find((e) => e.name === name)
    if (!ex || !form) return
    const prof = (profile ?? {}) as Record<string, unknown>
    const studio = String(prof.studio_name ?? '').trim()
    const city = [prof.service_city, prof.service_state].filter(Boolean).join(', ')
    const pick = minis.find((m) => m.id === form.text.mini_id) ?? minis.find((m) => m.slots.length > 0) ?? null
    const text: Record<string, string> = { ...form.text, ...ex.text }
    text.brand_name = studio
    let where = pick?.location || city
    const first = pick?.slots[0]
    if (pick && first) {
      const d = new Intl.DateTimeFormat('en-US', { weekday: 'long', month: 'long', day: 'numeric', timeZone: pick.tz }).format(new Date(first.starts_at))
      where = where ? d + ' · ' + where : d
    }
    text.when_where = where || ''
    text.price_line = ''
    text.spots_note = ''
    text.mini_id = ''
    if (pick) {
      text.mini_id = pick.id
      text.price_line = '$' + Number(pick.price).toLocaleString(undefined, { maximumFractionDigits: 2 }) + (pick.duration_min ? ' · ' + pick.duration_min + ' min' : '')
      text.spots_note = pick.slots.length + (pick.slots.length === 1 ? ' spot left' : ' spots left')
      if (pick.description) text.details_body = pick.description
    }
    { const L = liftText(text, { ...DEFAULT_THEME, ...ex.theme }); setForm({ ...form, cta_label: ex.cta, text: L.text, theme: L.theme }) }
    const pk = PACKAGES[name]
    if (pk) { setSsPrice(pk.price); setSsMins(pk.mins); setSsPhotos(pk.photos) }
    scrollPreviewTo('top')
    flash('Filled in. Change anything below, then publish.')
  }
  const setBlock = (i: number, patch: Partial<TextBlock>) =>
    setForm((f) => (f ? { ...f, theme: { ...f.theme, blocks: f.theme.blocks.map((b, j) => (j === i ? { ...b, ...patch } : b)) } } : f))
  const addBlock = () =>
    setForm((f) => (f && f.theme.blocks.length < 40 ? { ...f, theme: { ...f.theme, blocks: [...f.theme.blocks, { text: '', font: f.theme.subFont, color: f.theme.textColor, size: 18, align: 'center' as const, place: 'subtitle' as const, spacing: 0, upper: false, top: 0 }] } } : f))
  const removeBlock = (i: number) =>
    { setForm((f) => (f ? { ...f, theme: { ...f.theme, blocks: f.theme.blocks.filter((_, j) => j !== i) } } : f)); setSelLine(-1) }
  const [selLine, setSelLine] = useState(-1)
  const moveBlock = (i: number, dir: -1 | 1) => { if (!form) return; const bl = [...form.theme.blocks]; let j = i + dir; while (j >= 0 && j < bl.length && bl[j].place !== bl[i].place) j += dir; if (j < 0 || j >= bl.length) return; [bl[i], bl[j]] = [bl[j], bl[i]]; setForm({ ...form, theme: { ...form.theme, blocks: bl } }); setSelLine(j) }
  const [selForm, setSelForm] = useState('box')
  const openEditor = (key: string) => {
    const map: Record<string, string> = { brand: 'Studio name', title: 'Title', sub: 'Paragraph', background: 'Background', button: 'Sign-up form', claim: 'Sign-up form' }
    let name = map[key]
    if (key.startsWith('free-')) { setSelFree(Number(key.slice(5))); name = 'Elements' }
    else if (key.startsWith('line-')) { setSelLine(Number(key.slice(5))); name = 'Paragraph' }
    else if (key === 'sub') setSelLine(-1)
    if (!name) return
    const det = document.querySelector(`details[data-group][data-title="${name}"]`) as HTMLDetailsElement | null
    if (det && !det.open) {
      document.body.dataset.pvClick = '1'
      ;(det.querySelector(':scope > summary') as HTMLElement | null)?.click()
      delete document.body.dataset.pvClick
    }
  }
  const [selFree, setSelFree] = useState<number | null>(null)
  const setFree = (i: number, patch: Partial<FreeBox>) =>
    setForm((f) => (f ? { ...f, theme: { ...f.theme, free: f.theme.free.map((b, j) => (j === i ? { ...b, ...patch } : b)) } } : f))
  const addFree = (kind: FreeBox['kind'], src = '') => {
    const n = form ? form.theme.free.length : 0
    setForm((f) => {
      if (!f || f.theme.free.length >= 60) return f
      const box: FreeBox = {
        kind, icon: 'heart', src, text: '', font: f.theme.subFont, color: f.theme.textColor,
        size: kind === 'icon' ? 48 : 18, align: 'center', spacing: 0, upper: false,
        x: kind === 'text' ? 10 : kind === 'icon' ? 44 : 30, y: 20 + f.theme.free.length * 10, w: kind === 'image' ? 40 : 80, rot: 0,
      }
      return { ...f, theme: { ...f.theme, free: [...f.theme.free, box] } }
    })
    setSelFree(n)
  }
  const elInput = useRef<HTMLInputElement>(null)
  const elReplace = useRef<number | null>(null)
  async function uploadElement(file: File) {
    const sb = supabase
    if (!sb || !form || !userId) return
    setUploading(true)
    try {
      const png = file.type === 'image/png' && file.size < 6_000_000
      const v = png ? null : await makeVersions(file)
      const path = `${userId}/special_el_${Date.now()}_${rand()}.${png ? 'png' : 'jpg'}`
      const up = await sb.storage.from('portfolio').upload(path, png ? file : v!.web.blob, { contentType: png ? 'image/png' : 'image/jpeg', upsert: true })
      if (up.error) throw up.error
      const url = STORAGE_BASE + path
      if (elReplace.current !== null) setFree(elReplace.current, { src: url })
      else addFree('image', url)
    } catch (e) {
      setMessage(e instanceof Error ? e.message : 'Could not upload that picture.')
    } finally {
      elReplace.current = null
      setUploading(false)
    }
  }
  const ogInput = useRef<HTMLInputElement>(null)
  const [ogFocus, setOgFocus] = useState(false)
  const [ogTab, setOgTab] = useState<'bar' | 'pic'>('pic')
  const [ogSel, setOgSel] = useState<number | null>(0)
  const [ogCrop, setOgCrop] = useState(true)
  const ogDirty = useRef(false)
  const setOgText = (k: string, v: string) => {
    if (k === 'og_design') ogDirty.current = true
    if (k === 'og_image') ogDirty.current = false
    setText(k, v)
  }
  const ogD = form ? (ogParse(form.text.og_design) ?? ogSeed(form.text, form.theme)) : null
  const ogSetAt = (i: number, patch: Partial<FreeBox>) => {
    if (!form || !ogD) return
    setOgText('og_design', JSON.stringify({ ...ogD, free: ogD.free.map((b, j) => (j === i ? { ...b, ...patch } : b)) }))
  }
  async function ogUploadPic(file: File): Promise<string> {
    const sb = supabase
    if (!sb || !userId) throw new Error('Please sign in again.')
    const png = file.type === 'image/png' && file.size < 6_000_000
    const v = png ? null : await makeVersions(file)
    const path = `${userId}/special_ogel_${Date.now()}_${rand()}.${png ? 'png' : 'jpg'}`
    const up = await sb.storage.from('portfolio').upload(path, png ? file : v!.web.blob, { contentType: png ? 'image/png' : 'image/jpeg', upsert: true })
    if (up.error) throw up.error
    return STORAGE_BASE + path
  }
  async function ogCamri(prompt: string): Promise<string> {
    const sb = supabase
    if (!sb) throw new Error('Please sign in again.')
    const sess = (await sb.auth.getSession()).data.session
    const r = await fetch('/api/ai/camri-image', { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${sess?.access_token ?? ''}` }, body: JSON.stringify({ name: 'texture', prompt, shape: 'wide' }) })
    const j = await r.json().catch(() => ({}))
    if (!r.ok || !j.url) throw new Error(j.error || 'Camri could not make that picture.')
    return j.url as string
  }
  async function uploadOg(file: Blob) {
    const sb = supabase
    if (!sb || !form || !userId) return
    setUploading(true)
    try {
      const body = file instanceof File ? (await makeVersions(file)).web.blob : file
      const path = `${userId}/special_og_${Date.now()}.jpg`
      const up = await sb.storage.from('portfolio').upload(path, body, { contentType: 'image/jpeg', upsert: true })
      if (up.error) throw up.error
      const old = form.text.og_image
      ogDirty.current = false
      setText('og_image', STORAGE_BASE + path)
      if (old && old.startsWith(STORAGE_BASE + userId + '/special_og_')) await sb.storage.from('portfolio').remove([old.slice(STORAGE_BASE.length)])
    } catch (e) {
      setMessage(e instanceof Error ? e.message : 'Could not upload that picture.')
    } finally {
      setUploading(false)
    }
  }
  const removeFree = (i: number) => { setForm((f) => (f ? { ...f, theme: { ...f.theme, free: f.theme.free.filter((_, j) => j !== i) } } : f)); setSelFree(null) }
  const dupFree = (i: number) => setForm((f) => (f && f.theme.free.length < 60 ? { ...f, theme: { ...f.theme, free: [...f.theme.free, { ...f.theme.free[i], y: Math.min(100, f.theme.free[i].y + 6) }] } } : f))
  const setText = (k: string, v: string) => setForm((f) => (f ? { ...f, text: { ...f.text, [k]: v } } : f))
  const onText = (key: string, v: string) => {
    if (key === 'brand') setText('brand_name', v)
    else if (key === 'title') setText('hero_headline', v)
    else if (key === 'sub') setText('hero_sub', v)
    else if (key.startsWith('line-')) setBlock(Number(key.slice(5)), { text: v })
    else if (key.startsWith('free-')) setFree(Number(key.slice(5)), { text: v })
  }
  const setFS = (patch: Partial<FormStyle>) => setForm((f) => (f ? { ...f, theme: { ...f.theme, form: { ...f.theme.form, ...patch } } } : f))
  const curLine = form && selLine < form.theme.blocks.length ? selLine : -1
  const curEl = form && form.theme.free.length ? Math.min(selFree ?? 0, form.theme.free.length - 1) : -1

  async function save() {
    const sb = supabase
    if (!sb || !form || !userId) return
    setSaving(true)
    try {
      const content: Record<string, unknown> = {}
      Object.entries(form.text).forEach(([k, v]) => { if (v.trim()) content[k] = v.trim() })
      content.photos = form.photos
      Object.assign(content, themeToContent(form.theme))
      if (ogDirty.current) {
        const od = ogParse(form.text.og_design)
        if (od) {
          const blob = await ogRender(od)
          if (!blob) throw new Error('Could not make the link picture.')
          const path = `${userId}/special_og_${Date.now()}.jpg`
          const up = await sb.storage.from('portfolio').upload(path, blob, { contentType: 'image/jpeg', upsert: true })
          if (up.error) throw up.error
          const oldOg = form.text.og_image
          content.og_image = STORAGE_BASE + path
          if (oldOg && oldOg.startsWith(STORAGE_BASE + userId + '/special_og_')) await sb.storage.from('portfolio').remove([oldOg.slice(STORAGE_BASE.length)])
        }
      }
      const row = {
        name: form.text.hero_headline.trim() || 'Special',
        style: 'special',
        content,
        cta_label: form.cta_label.trim() || 'Claim my spot',
        cta_url: null,
        published: ent.showcase ? form.published : false,
        updated_at: new Date().toISOString(),
      }
      const wantSlug = form.slug.replace(/^-+|-+$/g, '')
      if (wantSlug.length < 3) throw new Error('Your link needs at least 3 letters or numbers.')
      let saved: Funnel | null = null
      if (form.id) {
        const { data, error } = await sb.from('funnel_pages').update({ ...row, slug: wantSlug }).eq('id', form.id).select().single()
        if (error && error.code === '23505') throw new Error('That link name is taken. Try another one.')
        if (error) throw error
        saved = data as Funnel
      } else {
        let slug = wantSlug
        for (let i = 0; i < 3 && !saved; i++) {
          const { data, error } = await sb.from('funnel_pages').insert({ ...row, slug, owner_id: userId }).select().single()
          if (error && error.code !== '23505') throw error
          if (data) saved = data as Funnel
          else if (slug.startsWith('special-')) slug = makeSlug()
          else throw new Error('That link name is taken. Try another one.')
        }
        if (!saved) throw new Error('Could not create the page. Try again.')
      }
      ogDirty.current = false
      setForm(toForm(saved))
      flash('Saved')
      await load(userId)
    } catch (e) {
      setMessage(e instanceof Error ? e.message : 'Could not save')
    } finally {
      setSaving(false)
    }
  }

  useEffect(() => {
    if (!ready || !userId || !form || !profile || autoRan.current) return
    let q: URLSearchParams
    try { q = new URLSearchParams(window.location.search) } catch { return }
    const date = q.get('date')
    if (q.get('auto') !== '1' || !date) return
    autoRan.current = true
    try { window.history.replaceState(null, '', '/specials') } catch {}
    const theme = (q.get('theme') || 'Mini day').trim()
    const isMini = q.get('mini') === '1'
    const n = parseInt(q.get('n') || '', 10) || 0
    const priceN = Number(q.get('price')) || 0
    const minsN = parseInt(q.get('mins') || '', 10) || 0
    const month = new Date(date + 'T12:00:00').getMonth()
    const tpl = q.get('tpl') || ''
    const exName = EXAMPLES.some((e) => e.name === tpl) ? tpl : /brand|headshot/i.test(theme) ? 'Branding' : month === 11 || month === 0 ? 'Holiday' : month === 1 ? 'Valentine' : month >= 2 && month <= 4 ? 'Spring blossom' : month >= 5 && month <= 7 ? 'Summer beach' : 'Fall family'
    const ex = EXAMPLES.find((e) => e.name === exName) ?? EXAMPLES[0]
    const studio = String((profile as Record<string, unknown>).studio_name ?? '').trim()
    const day = new Date(date + 'T12:00:00').toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric' })
    const headline = theme === 'Mini day' ? 'Mini Sessions' : theme + (isMini ? ' Mini Sessions' : ' Sessions')
    const text: Record<string, string> = {
      ...form.text,
      ...ex.text,
      brand_name: studio,
      hero_headline: headline,
      hero_sub: 'Limited spots on ' + day + '.',
      price_line: priceN > 0 ? '$' + priceN.toLocaleString() + (minsN ? ' · ' + minsN + ' min' : '') : '',
      when_where: day,
      details_body: (minsN ? minsN + ' minute session\n' : '') + 'Edited photos in an online gallery',
      spots_note: n > 0 ? 'Only ' + n + (n === 1 ? ' spot' : ' spots') : '',
      terms: '',
      form_title: 'Reserve your spot',
      thanks_message: 'Thank you! I will email you with your details.',
      mini_id: '',
    }
    ;(async () => {
      { const L = liftText(text, { ...DEFAULT_THEME, ...ex.theme }); setForm({ ...form, cta_label: 'Claim my spot', text: L.text, theme: L.theme }) }
      if (isMini) {
        await buildSlots(headline)
        if (!lastMini.current) { setMessage('Add a price, then use the time slots box below to build your times.'); return }
      }
      setAutoStage(2)
    })()
  }, [ready, userId, form, profile])

  useEffect(() => {
    if (autoStage !== 2 || !form) return
    setAutoStage(3)
    save().then(() => scrollPreviewTo('top'))
  }, [autoStage, form])

  const ownUpload = (u: string) => !!userId && u.startsWith(STORAGE_BASE + userId + '/special_')

  async function uploadBackground(file: File) {
    const sb = supabase
    if (!sb || !form || !userId) return
    setUploading(true)
    try {
      const v = await makeVersions(file)
      const path = `${userId}/special_bg_${Date.now()}.jpg`
      const up = await sb.storage.from('portfolio').upload(path, v.web.blob, { contentType: 'image/jpeg', upsert: true })
      if (up.error) throw up.error
      const old = form.theme.bgImage
      setTheme({ bgImage: STORAGE_BASE + path, overlay: 0, titleColor: '#FFFFFF', subColor: '#FFFFFF' })
      if (ownUpload(old)) await sb.storage.from('portfolio').remove([old.slice(STORAGE_BASE.length)])
    } catch (e) {
      setMessage(e instanceof Error ? e.message : 'Could not upload that photo.')
    } finally {
      setUploading(false)
    }
  }

  async function uploadPhotos(files: FileList) {
    const sb = supabase
    if (!sb || !form || !userId) return
    setUploading(true)
    try {
      const urls: string[] = []
      for (const file of Array.from(files).slice(0, Math.max(0, 8 - form.photos.length))) {
        const v = await makeVersions(file)
        const path = `${userId}/special_${Date.now()}_${rand()}.jpg`
        const up = await sb.storage.from('portfolio').upload(path, v.web.blob, { contentType: 'image/jpeg', upsert: true })
        if (up.error) throw up.error
        urls.push(STORAGE_BASE + path)
      }
      setForm((f) => (f ? { ...f, photos: [...f.photos, ...urls] } : f))
    } catch (e) {
      setMessage(e instanceof Error ? e.message : 'Could not upload that photo.')
    } finally {
      setUploading(false)
    }
  }

  async function removePhoto(url: string) {
    const sb = supabase
    setForm((f) => (f ? { ...f, photos: f.photos.filter((u) => u !== url) } : f))
    if (sb && ownUpload(url)) await sb.storage.from('portfolio').remove([url.slice(STORAGE_BASE.length)])
  }

  async function removeBackground() {
    const sb = supabase
    const url = form?.theme.bgImage ?? ''
    setTheme({ bgImage: '' })
    if (sb && ownUpload(url)) await sb.storage.from('portfolio').remove([url.slice(STORAGE_BASE.length)])
  }

  async function remove(id: string) {
    const sb = supabase
    if (!sb || !userId) return
    if (!window.confirm('Delete this special and its sign-ups for good?')) return
    await sb.from('funnel_pages').delete().eq('id', id)
    setForm(toForm(null))
    await load(userId)
  }

  const linkFor = (slug: string) => `${typeof window !== 'undefined' ? window.location.origin : 'https://camrhia.com'}/go/${slug}`

  return (
    <div className="min-h-screen bg-paper xl:pl-60">
      <DashboardHeader active="specials" />
      <main className="mx-auto max-w-6xl px-6 py-8">
        <div className="mb-6 flex flex-wrap items-center justify-between gap-4">
          <div>
            <p className="mb-2 font-mono text-xs uppercase tracking-widest text-brass">Specials</p>
            <h1 className="font-fraunces text-3xl font-semibold text-ink">Specials</h1>
            <p className="mt-1 text-sm text-ink-soft">A simple page for an offer, like holiday minis. Sign-ups land here.</p>
          </div>
          {form?.id && <button type="button" onClick={() => { setForm(toForm(null)); window.scrollTo({ top: 0 }) }} className="rounded-full border border-line px-5 py-2.5 text-sm text-ink transition hover:border-twilight">+ New special</button>}
        </div>

        {message && <p className="mb-4 text-sm text-ink-soft">{message}</p>}

        {form && (
          <>
            <link rel="stylesheet" href={ALL_FONTS_HREF} />

                                

            <div className="relative mb-6 mt-2 rounded-2xl border border-[#E8DDD0] bg-white/90 px-4 py-3 shadow-sm">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              
              <div className="flex items-center gap-2">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src="/camri/13_face_avatar.png" alt="" className="h-6 w-6 rounded-full" />
                <p className="font-fraunces text-base font-semibold text-ink">Design with Camri</p>
              </div>
              <div className="mt-2 space-y-2">
                {spMsgs.slice(-2).map((m, i) => (
                  <div key={i} className={'max-w-[88%] rounded-2xl px-3 py-2 text-sm ' + (m.from === 'you' ? 'ml-auto bg-twilight text-white' : 'bg-[#EBDDCF] text-ink')}>{m.text}</div>
                ))}
                {spBusy && (
                  <div className="flex items-center gap-2 text-sm text-ink-soft">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src="/camri/04_thinking.png" alt="" className="h-10 w-auto" /> <CamriTyping />
                  </div>
                )}
              </div>
              <div className="mt-3 flex flex-wrap gap-1.5">
                {spTour === null && <button type="button" className="px-1 text-xs text-ink-soft underline" onClick={() => { spSay(SP_Q[0]); setSpTour(0) }}>Walk me through it</button>}
                {spTour === 0 && EXAMPLES.map((ex) => <button key={ex.name} type="button" className={spChip} onClick={() => { spMe(ex.name); setSpUndo(form); makeItForMe(ex.name); spSay(SP_Q[1]); setSpTour(1) }}>{DECOR_EMOJI[ex.theme.decor ?? 'none']} {ex.name}</button>)}
                {spTour === 1 && SP_PALS.map((pl) => <button key={pl.name} type="button" className={spChip} onClick={() => spPatch(pl.name, (f) => ({ ...f, theme: { ...f.theme, ...pl.theme } }), 2)}>{pl.name}</button>)}
                {spTour === 2 && (['square', 'rounded', 'pill'] as const).map((k) => <button key={k} type="button" className={spChip} onClick={() => spPatch(k === 'square' ? 'Square' : k === 'rounded' ? 'Soft' : 'Pill', (f) => ({ ...f, theme: { ...f.theme, shape: k } }), 3)}>{k === 'square' ? 'Square' : k === 'rounded' ? 'Soft' : 'Pill'}</button>)}
                {spTour !== null && <button type="button" className="px-2 text-xs text-ink-soft underline" onClick={() => { setSpTour(null); spSay('Okay, I am here whenever you want to change something.') }}>Skip</button>}
              </div>
              {spUndo && <button type="button" onClick={() => { setForm(spUndo); setSpUndo(null) }} className="mt-2 text-xs text-twilight underline">Undo Camri&apos;s last change</button>}
              <form onSubmit={(e) => { e.preventDefault(); spAsk(spInput) }} className="mt-3 flex gap-2">
                <input value={spInput} onChange={(e) => setSpInput(e.target.value)} placeholder={spTour === 3 ? 'Describe your offer' : 'Ask Camri to write, restyle or advise'} className="min-w-0 flex-1 rounded-xl border border-black/10 bg-white px-3 py-2.5 text-sm text-ink outline-none focus:border-twilight" />
                <MicButton disabled={spBusy} onText={setSpInput} onDone={(t) => { void spAsk(t) }} />
                <button type="submit" disabled={spBusy} className="rounded-xl bg-twilight px-4 py-2 text-sm font-medium text-white disabled:opacity-60">Send</button>
              </form>
            </div>

            <div className="mb-10 grid gap-8 lg:grid-cols-[minmax(0,1fr)_420px]">
              <div className="space-y-6">
                <div onPointerDownCapture={() => setOgFocus(false)} onFocusCapture={() => setOgFocus(false)}>
                <StepCard n={1} title="Design your special">
                  <div className="space-y-5">
                    <MiniCard title="Background" summary={form.theme.bgImage ? 'Photo added' : 'Color'}>
                      <div className="flex flex-wrap gap-2">
                        <button type="button" onClick={saveLook} className="rounded-full border border-line bg-card px-4 py-2 text-sm text-ink transition hover:border-twilight">Save my look</button>
                        {myLook ? <button type="button" onClick={useLook} className="rounded-full border border-line bg-card px-4 py-2 text-sm text-ink transition hover:border-twilight">Use my saved look</button> : null}
                      </div>
                      <details className="rounded-xl border border-line bg-card">
                        <summary className="flex cursor-pointer list-none items-center justify-between px-4 py-3 text-sm font-medium text-ink [&::-webkit-details-marker]:hidden"><span>Emoji presets</span><span className="text-ink-soft">▾</span></summary>
                        <div className="px-4 pb-4">
                          <p className="text-xs text-ink-soft">Pick the occasion. I fill in the look, the words, your studio and your photos. Change anything after.</p>
                          <div className="mt-2 flex flex-wrap gap-2">
                            {EXAMPLES.map((ex) => (
                              <button key={ex.name} type="button" onClick={() => makeItForMe(ex.name)} className="flex items-center gap-1.5 rounded-full border border-line bg-card px-3 py-1.5 text-sm text-ink transition hover:border-twilight">{DECOR_EMOJI[ex.theme.decor ?? 'none']} {ex.name}</button>
                            ))}
                          </div>
                          {form.theme.decor !== 'none' && (
                            <div className="mt-4 space-y-3 border-t border-line pt-4">
                              <div>
                                <Label>Pattern</Label>
                                <Chips value="on" options={[{ id: 'on', label: 'On' }, { id: 'off', label: 'Off' }]} onChange={(v) => { if (v === 'off') setTheme({ decor: 'none' }) }} />
                              </div>
                              <div>
                                <Label>Size</Label>
                                <PctSlider value={form.theme.decorSize} min={50} max={160} onChange={(n) => setTheme({ decorSize: n })} />
                              </div>
                              <div>
                                <Label>Spacing</Label>
                                <Chips value={form.theme.decorDensity} options={[{ id: 'sparse', label: 'Spread out' }, { id: 'normal', label: 'Normal' }, { id: 'dense', label: 'Packed' }]} onChange={(v) => setTheme({ decorDensity: v })} />
                              </div>
                              <div>
                                <Label>Strength</Label>
                                <PctSlider value={form.theme.decorAmt} min={5} max={60} onChange={(n) => setTheme({ decorAmt: n })} />
                              </div>
                            </div>
                          )}
                        </div>
                      </details>
                      <details className="rounded-xl border border-line bg-card">
                        <summary className="flex cursor-pointer list-none items-center justify-between px-4 py-3 text-sm font-medium text-ink [&::-webkit-details-marker]:hidden"><span>Textures</span><span className="text-ink-soft">▾</span></summary>
                        <div className="px-4 pb-4">
                          <div className="flex flex-wrap gap-2">
                            {([['none', 'None'], ['paper', 'Paper'], ['linen', 'Linen'], ['grain', 'Film grain'], ['watercolor', 'Watercolor'], ['marble', 'Marble']] as const).map(([id, label]) => {
                              const st = textureStyle(id)
                              const on = form.theme.texture === id
                              return (
                                <button key={id} type="button" onClick={() => setTheme({ texture: id })} className={`overflow-hidden rounded-xl border text-xs text-ink transition ${on ? 'border-twilight ring-2 ring-twilight/40' : 'border-line hover:border-twilight'}`}>
                                  <span className="block h-12 w-20" style={{ background: form.theme.bgColor, ...(st ? { backgroundImage: st.backgroundImage, backgroundSize: `${Math.round(parseInt(st.backgroundSize, 10) / 3)}px` } : {}) }} />
                                  <span className="block px-2 py-1">{label}</span>
                                </button>
                              )
                            })}
                          </div>
                          {form.theme.texture !== 'none' ? (
                            <div className="mt-3">
                              <Label>Strength</Label>
                              <PctSlider value={form.theme.textureAmt} min={5} max={100} onChange={(n) => setTheme({ textureAmt: n })} />
                            </div>
                          ) : null}
                        </div>
                      </details>
                      <div className="flex flex-wrap items-center gap-4">
                        {form.theme.bgImage ? (
                          <div className="relative">
                            {/* eslint-disable-next-line @next/next/no-img-element */}
                            <img src={form.theme.bgImage} alt="" className="h-24 w-36 rounded-xl object-cover" />
                            <button type="button" onClick={removeBackground} className="absolute -right-2 -top-2 flex h-6 w-6 items-center justify-center rounded-full bg-ink text-xs text-white">×</button>
                          </div>
                        ) : null}
                        <button type="button" disabled={uploading} onClick={() => bgInput.current?.click()} className="rounded-full border border-line bg-card px-4 py-2 text-sm text-ink transition hover:border-twilight disabled:opacity-50">
                          {uploading ? 'Uploading…' : form.theme.bgImage ? 'Replace background photo' : '+ Background photo'}
                        </button>
                        <input ref={bgInput} type="file" accept="image/*" className="hidden" onChange={(e) => { const f = e.target.files?.[0]; if (f) uploadBackground(f); e.target.value = '' }} />
                      </div>
                      {form.theme.bgImage ? (
                        <>
                          <div className="max-w-xs">
                            <ColorField label="Tint color" value={form.theme.overlayColor} onChange={(v) => setTheme({ overlayColor: v })} />
                          </div>
                          <div>
                            <Label>Tint amount</Label>
                            <PctSlider value={form.theme.overlay} min={0} max={80} onChange={(n) => setTheme({ overlay: n })} />
                          </div>
                          <div>
                            <Label>Move photo left or right</Label>
                            <PctSlider value={form.theme.bgPosX} min={0} max={100} onChange={(n) => setTheme({ bgPosX: n })} />
                          </div>
                          <div>
                            <Label>Move photo up or down</Label>
                            <PctSlider value={form.theme.bgPosY} min={0} max={100} onChange={(n) => setTheme({ bgPosY: n })} />
                          </div>
                          <div>
                            <Label>Blur</Label>
                            <PctSlider value={form.theme.bgBlur} min={0} max={20} onChange={(n) => setTheme({ bgBlur: n })} />
                          </div>
                        </>
                      ) : (
                        <>
                          <div>
                            <Label>Color palettes</Label>
                            <div className="mt-1 flex flex-wrap gap-2">
                              {SP_PALS.map((pl) => (
                                <button key={pl.name} type="button" title={pl.name} aria-label={pl.name} onClick={() => setTheme({ ...pl.theme, bgColor2: '' })} className={`flex overflow-hidden rounded-full border-2 transition ${form.theme.bgColor === pl.theme.bgColor && form.theme.accent === pl.theme.accent ? 'border-twilight' : 'border-line hover:border-twilight'}`}>
                                  <span className="h-9 w-9" style={{ background: pl.theme.bgColor }} />
                                  <span className="h-9 w-5" style={{ background: pl.theme.accent }} />
                                  <span className="h-9 w-5" style={{ background: pl.theme.titleColor }} />
                                </button>
                              ))}
                            </div>
                          </div>
                          <div className="max-w-xs">
                            <ColorField label="Background color" value={form.theme.bgColor} onChange={(v) => setTheme({ bgColor: v })} />
                            <div className="mt-4 space-y-3">
                              <p className="text-xs text-ink-soft">Make your own palette: pick your colors and the whole page follows.</p>
                              <ColorField label="Headline color" value={form.theme.titleColor} onChange={(v) => setTheme({ titleColor: v })} />
                              <ColorField label="Text color" value={form.theme.textColor} onChange={(v) => setTheme({ textColor: v, subColor: v })} />
                              <ColorField label="Accent and button color" value={form.theme.accent} onChange={(v) => setTheme({ accent: v, btnText: palLum(v) > 0.6 ? '#2A1F24' : '#FFFFFF' })} />
                            </div>
                          </div>
                          <div>
                            <Label>Gradient</Label>
                            <Chips value={form.theme.bgColor2 ? 'on' : 'off'} options={[{ id: 'off', label: 'Off' }, { id: 'on', label: 'On' }]} onChange={(v) => setTheme({ bgColor2: v === 'on' ? form.theme.bgColor2 || form.theme.accent : '' })} />
                          </div>
                          {form.theme.bgColor2 && (
                            <>
                              <div className="max-w-xs">
                                <ColorField label="Second color" value={form.theme.bgColor2} onChange={(v) => setTheme({ bgColor2: v })} />
                              </div>
                              <div>
                                <Label>Gradient direction</Label>
                                <Chips value={form.theme.bgDir} options={[{ id: 'down', label: 'Top to bottom' }, { id: 'up', label: 'Bottom to top' }, { id: 'diag', label: 'Diagonal' }, { id: 'radial', label: 'Glow from the top' }]} onChange={(v) => setTheme({ bgDir: v })} />
                              </div>
                            </>
                          )}
                        </>
                      )}
                    </MiniCard>

                    <MiniCard title="Studio name" summary={form.text.brand_name}>
                      <label className="block">
                        <Label>Words</Label>
                        <input placeholder="Your studio name" value={form.text.brand_name} onChange={(e) => setText('brand_name', e.target.value)} className={inputCls} />
                      </label>
                      <FontPicker label="Font" value={form.theme.nameFont} onChange={(k) => setTheme({ nameFont: k })} />
                      <div className="flex items-end gap-4">
                        <div className="min-w-0 max-w-xs flex-1">
                          <ColorField label="Color" value={form.theme.nameColor || form.theme.textColor} onChange={(v) => setTheme({ nameColor: v })} />
                        </div>
                        <div>
                          <Label>Size</Label>
                          <SizeBox value={form.theme.nameSizePx} min={8} max={60} onChange={(n) => setTheme({ nameSizePx: n })} />
                        </div>
                      </div>
                      <div>
                        <Label>Padding</Label>
                        <PadSlider value={form.theme.nameTop} min={-300} max={400} onChange={(n) => setTheme({ nameTop: n })} />
                      </div>
                    </MiniCard>

                    <MiniCard title="Title" summary={form.text.hero_headline}>
                      <label className="block">
                        <Label>Words</Label>
                        <input placeholder="Holiday mini sessions" value={form.text.hero_headline} onChange={(e) => setText('hero_headline', e.target.value)} className={inputCls} />
                      </label>
                      <FontPicker label="Font" value={form.theme.headFont} onChange={(k) => setTheme({ headFont: k })} />
                      <div className="flex items-end gap-4">
                        <div className="min-w-0 max-w-xs flex-1">
                          <ColorField label="Color" value={form.theme.titleColor} onChange={(v) => setTheme({ titleColor: v })} />
                        </div>
                        <div>
                          <Label>Size</Label>
                          <SizeBox value={form.theme.titleSizePx} min={12} max={160} onChange={(n) => setTheme({ titleSizePx: n })} />
                        </div>
                      </div>
                      <div>
                        <Label>Padding</Label>
                        <PadSlider value={form.theme.titleTop} min={-300} max={400} onChange={(n) => setTheme({ titleTop: n })} />
                      </div>
                    </MiniCard>

                    <MiniCard title="Paragraph" summary={form.text.hero_sub}>
                      <p className="text-sm text-ink-soft">Type right on the preview, or here. Pick a paragraph to change its look, and add as many as you want.</p>
                      {['price_line', 'when_where', 'details_body', 'terms'].some((k) => ((form.text as Record<string, string>)[k] ?? '').trim()) && (
                        <button type="button" onClick={() => { const L = liftText(form.text as Record<string, string>, form.theme); setForm({ ...form, text: L.text, theme: L.theme }) }} className="rounded-full border border-line bg-card px-4 py-2 text-sm text-ink transition hover:border-twilight">Make the rest of the page text editable</button>
                      )}
                      <div className="flex flex-wrap items-center gap-2">
                        <Chips value={String(curLine)} options={[{ id: '-1', label: 'Paragraph 1' }, ...form.theme.blocks.map((bk, i) => ({ id: String(i), label: (i + 2) + '. ' + (bk.text.trim().slice(0, 16) || 'New line') }))]} onChange={(v) => setSelLine(Number(v))} />
                        {form.theme.blocks.length < 40 && (
                          <button type="button" onClick={() => { addBlock(); setSelLine(form.theme.blocks.length) }} className="rounded-full border border-line bg-card px-4 py-2 text-sm text-ink transition hover:border-twilight">+ Add a paragraph</button>
                        )}
                      </div>
                      {curLine < 0 ? (
                        <div className="space-y-4">
                          <label className="block">
                            <Label>Words</Label>
                            <textarea rows={3} placeholder="Family portraits by the lake, 20 minutes each" value={form.text.hero_sub} onChange={(e) => setText('hero_sub', e.target.value)} className={inputCls} />
                          </label>
                          <FontPicker label="Font" value={form.theme.subFont} onChange={(k) => setTheme({ subFont: k })} />
                          <div className="flex items-end gap-4">
                            <div className="min-w-0 max-w-xs flex-1">
                              <ColorField label="Color" value={form.theme.subColor} onChange={(v) => setTheme({ subColor: v })} />
                            </div>
                            <div>
                              <Label>Size</Label>
                              <SizeBox value={form.theme.subSizePx} min={8} max={80} onChange={(n) => setTheme({ subSizePx: n })} />
                            </div>
                          </div>
                          <div>
                            <Label>Padding</Label>
                            <PadSlider value={form.theme.subTop} min={-300} max={400} onChange={(n) => setTheme({ subTop: n })} />
                          </div>
                        </div>
                      ) : (() => {
                        const b = form.theme.blocks[curLine]
                        const i = curLine
                        return (
                          <div className="space-y-4">
                            <label className="block">
                              <Label>Words</Label>
                              <textarea rows={2} value={b.text} onChange={(e) => setBlock(i, { text: e.target.value })} className={inputCls} />
                            </label>
                            <FontPicker label="Font" value={b.font} onChange={(k) => setBlock(i, { font: k })} />
                            <div className="flex items-end gap-4">
                              <div className="min-w-0 max-w-xs flex-1">
                                <ColorField label="Color" value={b.color} onChange={(v) => setBlock(i, { color: v })} />
                              </div>
                              <div>
                                <Label>Size</Label>
                                <SizeBox value={b.size} min={8} max={160} onChange={(n) => setBlock(i, { size: n })} />
                              </div>
                            </div>
                            <div>
                              <Label>Padding</Label>
                              <PadSlider value={b.top} min={-300} max={400} onChange={(n) => setBlock(i, { top: n })} />
                            </div>
                            <div>
                              <Label>Align</Label>
                              <Chips value={b.align} options={LINE_ALIGNS} onChange={(v) => setBlock(i, { align: v })} />
                            </div>
                            <div>
                              <Label>Letter spacing</Label>
                              <Chips value={String(b.spacing)} options={LINE_SPACING} onChange={(v) => setBlock(i, { spacing: Number(v) })} />
                            </div>
                            <div>
                              <Label>Where it goes</Label>
                              <Chips value={b.place} options={[{ id: 'title', label: 'Under the title' }, { id: 'subtitle', label: 'Under paragraph 1' }, { id: 'claim', label: 'Above sign-up' }]} onChange={(v) => setBlock(i, { place: v as TextBlock['place'] })} />
                            </div>
                            <div className="flex items-center gap-4">
                              <button type="button" onClick={() => moveBlock(i, -1)} className="rounded-full border border-line bg-card px-4 py-2 text-sm text-ink transition hover:border-twilight">Move up</button>
                              <button type="button" onClick={() => moveBlock(i, 1)} className="rounded-full border border-line bg-card px-4 py-2 text-sm text-ink transition hover:border-twilight">Move down</button>
                              <button type="button" onClick={() => removeBlock(i)} className="text-xs text-ink-soft underline hover:text-red-700">Remove this line</button>
                            </div>
                          </div>
                        )
                      })()}
                    </MiniCard>

                    <MiniCard title="Elements" summary={form.theme.free.length ? `${form.theme.free.length} added` : 'None'}>
                      <p className="text-sm text-ink-soft">Free form. Add text, an icon or a picture, then drag it anywhere in the preview. Select one to get its move handle (top), tilt handle (bottom) and width dot (corner). Elements float over the page and do not push anything down.</p>
                      <input ref={elInput} type="file" accept="image/*" className="hidden" onChange={(e) => { const f = e.target.files?.[0]; if (f) uploadElement(f); e.target.value = '' }} />
                      {form.theme.free.length > 0 && (
                        <Chips value={String(curEl)} options={form.theme.free.map((b, i) => ({ id: String(i), label: `${i + 1} ${b.kind === 'text' ? 'Text' : b.kind === 'icon' ? 'Icon' : 'Picture'}` }))} onChange={(v) => setSelFree(Number(v))} />
                      )}
                      {curEl >= 0 && (() => {
                        const b = form.theme.free[curEl]
                        const i = curEl
                        return (
                          <div key={i} className="space-y-4 rounded-xl border border-twilight bg-paper p-4">
                            <div className="flex items-center justify-end gap-3">
                              <button type="button" onClick={() => dupFree(i)} className="text-xs text-ink-soft underline hover:text-ink">Copy</button>
                              <button type="button" onClick={() => removeFree(i)} className="text-xs text-ink-soft underline hover:text-red-700">Remove</button>
                            </div>
                            {b.kind === 'text' && (
                              <>
                                <label className="block">
                                  <Label>Words</Label>
                                  <textarea rows={2} value={b.text} onChange={(e) => setFree(i, { text: e.target.value })} className={inputCls} />
                                </label>
                                <FontPicker label="Font" value={b.font} onChange={(k) => setFree(i, { font: k })} />
                              </>
                            )}
                            {b.kind === 'icon' && (
                              <div>
                                <Label>Icon</Label>
                                <div className="mt-1 flex flex-wrap gap-2">
                                  {Object.entries(ICONS).map(([k, ic]) => (
                                    <button key={k} type="button" title={ic.label} onClick={() => setFree(i, { icon: k })} className={`rounded-lg border p-2 ${b.icon === k ? 'border-twilight bg-twilight/10 text-twilight' : 'border-line bg-card text-ink-soft hover:border-twilight'}`}>
                                      <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth={1.5} strokeLinecap="round" strokeLinejoin="round"><path d={ic.d} /></svg>
                                    </button>
                                  ))}
                                </div>
                              </div>
                            )}
                            {b.kind === 'image' && (
                              <button type="button" disabled={uploading} onClick={() => { elReplace.current = i; elInput.current?.click() }} className="rounded-full border border-line bg-card px-4 py-2 text-sm text-ink transition hover:border-twilight">{uploading ? 'Uploading...' : b.src ? 'Change picture' : 'Choose a picture'}</button>
                            )}
                            {b.kind !== 'image' && (
                              <div className="flex items-end gap-4">
                                <div className="min-w-0 max-w-xs flex-1">
                                  <ColorField label="Color" value={b.color} onChange={(v) => setFree(i, { color: v })} />
                                </div>
                                <div>
                                  <Label>Size</Label>
                                  <SizeBox value={b.size} min={6} max={300} onChange={(n) => setFree(i, { size: n })} />
                                </div>
                              </div>
                            )}
                            {b.kind === 'text' && (
                              <>
                                <div>
                                  <Label>Align</Label>
                                  <Chips value={b.align} options={LINE_ALIGNS} onChange={(v) => setFree(i, { align: v })} />
                                </div>
                                <div>
                                  <Label>Letter spacing</Label>
                                  <Chips value={String(b.spacing)} options={LINE_SPACING} onChange={(v) => setFree(i, { spacing: Number(v) })} />
                                </div>
                              </>
                            )}
                            {b.kind !== 'icon' && (
                              <div>
                                <Label>Width</Label>
                                <SizeField value={Math.round(b.w)} min={5} max={100} onChange={(n) => setFree(i, { w: n })} />
                              </div>
                            )}
                          </div>
                        )
                      })()}
                      {form.theme.free.length < 60 && (
                        <div className="flex flex-wrap gap-2">
                          <button type="button" onClick={() => addFree('text')} className="rounded-full border border-line bg-card px-4 py-2 text-sm text-ink transition hover:border-twilight">+ Text</button>
                          <button type="button" onClick={() => addFree('icon')} className="rounded-full border border-line bg-card px-4 py-2 text-sm text-ink transition hover:border-twilight">+ Icon</button>
                          <button type="button" disabled={uploading} onClick={() => { elReplace.current = null; elInput.current?.click() }} className="rounded-full border border-line bg-card px-4 py-2 text-sm text-ink transition hover:border-twilight">+ Picture</button>
                        </div>
                      )}
                    </MiniCard>

                    <MiniCard title="Session settings">
                      <div>
                        <Label>What is this special?</Label>
                        <Chips value={form.text.mini_off === '1' ? 'off' : 'on'} options={[{ id: 'on', label: 'Mini session: people pick a time' }, { id: 'off', label: 'Just a special: sign-up only' }]} onChange={(v) => setText('mini_off', v === 'off' ? '1' : '')} />
                      </div>
                      {form.text.mini_off === '1' ? (
                        <p className="text-sm text-ink-soft">People fill out the sign-up form and you follow up with them. No times to pick and no payment. Switch back any time and your times are still here.</p>
                      ) : (
                        <>
                      {linkedMini ? (
                        <>
                          <p className="text-sm text-ink">
                            ${Number(linkedMini.price).toLocaleString(undefined, { maximumFractionDigits: 2 })}
                            {linkedMini.duration_min ? ' · ' + linkedMini.duration_min + ' min' : ''}
                            {linkedMini.photos_included != null ? ' · ' + linkedMini.photos_included + ' photos' : ''}
                            {linkedMini.location ? ' · ' + linkedMini.location : ''}
                          </p>
                          <p className="text-sm text-ink-soft">{linkedMini.slots.length} {linkedMini.slots.length === 1 ? 'time' : 'times'} open. Clients pick a time on your special, then pay.</p>
                          <button type="button" onClick={() => pickMini('')} className="rounded-full border border-line bg-card px-4 py-2 text-sm text-ink transition hover:border-twilight">Build different times</button>
                        </>
                      ) : (
                        <>
                          <div className="grid gap-4 sm:grid-cols-2">
                            <label className="block"><Label>Day</Label><DateInput value={ssDate} onChange={(e) => setSsDate(e.target.value)} className={inputCls} /></label>
                            <label className="block"><Label>Where</Label><input placeholder="Pine Hollow Lodge, Park City, UT" value={ssWhere} onChange={(e) => setSsWhere(e.target.value)} className={inputCls} /></label>
                            <label className="block"><Label>Start time</Label><input type="time" value={ssStart} onChange={(e) => setSsStart(e.target.value)} className={inputCls} /></label>
                            <label className="block"><Label>End time</Label><input type="time" value={ssEnd} onChange={(e) => setSsEnd(e.target.value)} className={inputCls} /></label>
                            <label className="block"><Label>Price ($)</Label><input inputMode="decimal" placeholder="150" value={ssPrice} onChange={(e) => setSsPrice(e.target.value)} className={inputCls} /></label>
                            <label className="block"><Label>Photos included</Label><input inputMode="numeric" placeholder="10" value={ssPhotos} onChange={(e) => setSsPhotos(e.target.value)} className={inputCls} /></label>
                          </div>
                          <div>
                            <Label>Minutes per session</Label>
                            <Chips value={ssMins} options={[{ id: '10', label: '10' }, { id: '15', label: '15' }, { id: '20', label: '20' }, { id: '30', label: '30' }, { id: '45', label: '45' }, { id: '60', label: '60' }]} onChange={setSsMins} />
                          </div>
                          {ssSlots.length > 0 && (
                            <div>
                              <p className="mb-2 text-sm text-ink-soft">{ssSlots.length} {ssSlots.length === 1 ? 'time' : 'times'} will be built:</p>
                              <div className="flex flex-wrap gap-2">
                                {ssSlots.slice(0, 40).map((d) => (
                                  <span key={d.getTime()} className="rounded-full border border-line bg-card px-3 py-1 text-xs text-ink">{clock(d)}</span>
                                ))}
                              </div>
                            </div>
                          )}
                          {ssErr && <p className="text-sm text-red-700">{ssErr}</p>}
                          <button type="button" disabled={ssBusy} onClick={() => buildSlots()} className="rounded-full px-5 py-2 text-sm font-medium text-white transition hover:opacity-90 disabled:opacity-50" style={{ backgroundColor: '#A9545F' }}>{ssBusy ? 'Building…' : 'Build my time slots'}</button>
                        </>
                      )}
                        </>
                      )}
                    </MiniCard>

                    <MiniCard title="Sign-up form" summary={form.text.form_title || 'Sign up'}>
                      <Chips value={selForm} options={[{ id: 'box', label: 'Box' }, { id: 'title', label: 'Title' }, { id: 'labels', label: 'Labels' }, { id: 'fields', label: 'Fields' }, { id: 'button', label: 'Button' }]} onChange={setSelForm} />
                      {selForm === 'box' && (
                        <div className="space-y-4">
                          <div className="max-w-xs">
                            <ColorField label="Box color" value={form.theme.cardBg} onChange={(v) => setTheme({ cardBg: v })} />
                          </div>
                          <div className="max-w-xs">
                            <ColorField label="Text color" value={form.theme.cardText} onChange={(v) => setTheme({ cardText: v })} />
                          </div>
                          <div>
                            <Label>Corner roundness</Label>
                            <SizeField value={form.theme.cardRadius} min={0} max={60} onChange={(n) => setTheme({ cardRadius: n })} />
                          </div>
                          <div>
                            <Label>Space above the box (minus moves it up)</Label>
                            <SizeField value={form.theme.form.top} min={-300} max={400} onChange={(n) => setFS({ top: n })} />
                          </div>
                          <div>
                            <Label>Padding inside the box</Label>
                            <SizeField value={form.theme.form.pad} min={0} max={80} onChange={(n) => setFS({ pad: n })} />
                          </div>
                        </div>
                      )}
                      {selForm === 'title' && (
                        <div className="space-y-4">
                          <div>
                            <Label>Show the title</Label>
                            <Chips value={form.theme.form.titleOn ? 'on' : 'off'} options={[{ id: 'on', label: 'On' }, { id: 'off', label: 'Off' }]} onChange={(v) => setFS({ titleOn: v === 'on' })} />
                          </div>
                          <label className="block">
                            <Label>Words</Label>
                            <input placeholder="Claim your spot" value={form.text.form_title} onChange={(e) => setText('form_title', e.target.value)} className={inputCls} />
                          </label>
                          <FontPicker label="Font" value={form.theme.form.titleFont || form.theme.headFont} onChange={(k) => setFS({ titleFont: k })} />
                          <div>
                            <Label>Size</Label>
                            <SizeField value={form.theme.form.titleSize} min={10} max={80} onChange={(n) => setFS({ titleSize: n })} />
                          </div>
                          <div className="max-w-xs">
                            <ColorField label="Color" value={form.theme.form.titleColor || form.theme.cardText} onChange={(v) => setFS({ titleColor: v })} />
                          </div>
                          <div>
                            <Label>Align</Label>
                            <Chips value={form.theme.form.titleAlign} options={LINE_ALIGNS} onChange={(v) => setFS({ titleAlign: v })} />
                          </div>
                        </div>
                      )}
                      {selForm === 'labels' && (
                        <div className="space-y-4">
                          <p className="text-sm text-ink-soft">The small words above each box (Your name, Email and so on).</p>
                          <FontPicker label="Font" value={form.theme.form.labelFont || form.theme.bodyFont} onChange={(k) => setFS({ labelFont: k })} />
                          <div>
                            <Label>Size</Label>
                            <SizeField value={form.theme.form.labelSize} min={8} max={30} onChange={(n) => setFS({ labelSize: n })} />
                          </div>
                          <div className="max-w-xs">
                            <ColorField label="Color" value={form.theme.form.labelColor || form.theme.cardText} onChange={(v) => setFS({ labelColor: v })} />
                          </div>
                        </div>
                      )}
                      {selForm === 'fields' && (
                        <div className="space-y-4">
                          <div className="max-w-xs">
                            <ColorField label="Typing box color" value={form.theme.form.boxBg || '#FAF7F2'} onChange={(v) => setFS({ boxBg: v })} />
                          </div>
                          <div className="max-w-xs">
                            <ColorField label="Typing box text color" value={form.theme.form.boxText || '#2A1F24'} onChange={(v) => setFS({ boxText: v })} />
                          </div>
                          <label className="block">
                            <Label>Name box words</Label>
                            <input placeholder="Your name" value={form.theme.form.labName} onChange={(e) => setFS({ labName: e.target.value })} className={inputCls} />
                          </label>
                          <label className="block">
                            <Label>Email box words</Label>
                            <input placeholder="Email" value={form.theme.form.labEmail} onChange={(e) => setFS({ labEmail: e.target.value })} className={inputCls} />
                          </label>
                          <div>
                            <Label>Phone box</Label>
                            <Chips value={form.theme.form.showPhone ? 'on' : 'off'} options={[{ id: 'on', label: 'On' }, { id: 'off', label: 'Off' }]} onChange={(v) => setFS({ showPhone: v === 'on' })} />
                            {form.theme.form.showPhone && <input placeholder="Phone (optional)" value={form.theme.form.labPhone} onChange={(e) => setFS({ labPhone: e.target.value })} className={inputCls} />}
                          </div>
                          <div>
                            <Label>Note box</Label>
                            <Chips value={form.theme.form.showNote ? 'on' : 'off'} options={[{ id: 'on', label: 'On' }, { id: 'off', label: 'Off' }]} onChange={(v) => setFS({ showNote: v === 'on' })} />
                            {form.theme.form.showNote && <input placeholder="Anything you want us to know (optional)" value={form.theme.form.labNote} onChange={(e) => setFS({ labNote: e.target.value })} className={inputCls} />}
                          </div>
                        </div>
                      )}
                      {selForm === 'button' && (
                        <div className="space-y-4">
                          <label className="block">
                            <Label>Words</Label>
                            <input value={form.cta_label} onChange={(e) => setForm({ ...form, cta_label: e.target.value })} className={inputCls} />
                          </label>
                          <FontPicker label="Font" value={form.theme.form.btnFont || form.theme.bodyFont} onChange={(k) => setFS({ btnFont: k })} />
                          <div>
                            <Label>Text size</Label>
                            <SizeField value={form.theme.btnSizePx} min={10} max={40} onChange={(n) => setTheme({ btnSizePx: n })} />
                          </div>
                          <div className="max-w-xs">
                            <ColorField label="Button color" value={form.theme.accent} onChange={(v) => setTheme({ accent: v })} />
                          </div>
                          <div className="max-w-xs">
                            <ColorField label="Button text color" value={form.theme.btnText} onChange={(v) => setTheme({ btnText: v })} />
                          </div>
                          <div>
                            <Label>Shape</Label>
                            <Chips value={form.theme.shape} options={[{ id: 'square', label: 'Square' }, { id: 'rounded', label: 'Rounded' }, { id: 'pill', label: 'Pill' }]} onChange={(v) => setTheme({ shape: v })} />
                          </div>
                        </div>
                      )}
                    </MiniCard>
                  </div>
                </StepCard>
                </div>

                <div onPointerDownCapture={() => setOgFocus(true)} onFocusCapture={() => setOgFocus(true)} className={`rounded-2xl transition ${ogFocus ? 'ring-2 ring-twilight shadow-xl' : ''}`}>
                <StepCard n={2} title="Design your link preview">
                  <div className="space-y-5">
                    <p className="text-sm text-ink-soft">This is the card people see when your link is texted or shared. It shows on the right while you work.</p>
                    <div className="space-y-3">
                      <DesignGroup title="Part 1: The picture" stay onOpen={() => setOgTab('pic')}>
                          <input ref={ogInput} type="file" accept="image/*" className="hidden" onChange={(e) => { const f = e.target.files?.[0]; if (f) uploadOg(f); e.target.value = '' }} />
                          <OgDesigner text={form.text} theme={form.theme} setText={setOgText} busy={uploading} pickPic={ogUploadPic} camri={ogCamri} chooseFinished={() => ogInput.current?.click()} setMessage={setMessage} sel={ogSel} setSel={setOgSel} />
                                                  <label className="flex items-center gap-2 text-xs text-ink-soft">
                            <input type="checkbox" checked={ogCrop} onChange={(e) => setOgCrop(e.target.checked)} className="accent-twilight" />
                            Dim the sides Instagram cuts off. Keep your words in the bright middle.
                          </label>
                      </DesignGroup>
                      <DesignGroup title="Part 2: The bar underneath" stay onOpen={() => setOgTab('bar')}>
                      <label className="block">
                        <Label>Title</Label>
                        <input placeholder={form.text.hero_headline || 'Title'} value={form.text.og_title} onChange={(e) => setText('og_title', e.target.value)} className={inputCls} />
                      </label>
                      <label className="block">
                        <Label>Description</Label>
                        <textarea rows={3} placeholder={form.text.hero_sub || 'Description'} value={form.text.og_desc} onChange={(e) => setText('og_desc', e.target.value)} className={inputCls} />
                      </label>
                      <label className="block">
                        <Label>Small line underneath</Label>
                        <input placeholder={form.text.brand_name || 'Studio name'} value={form.text.og_site} onChange={(e) => setText('og_site', e.target.value)} className={inputCls} />
                        <span className="mt-1 block text-xs text-ink-soft">Some apps show your web address here instead.</span>
                      </label>
                      </DesignGroup>
                    </div>
                  </div>
                </StepCard>
                </div>

                <StepCard n={3} title="Publish">
                  <label className="flex items-center gap-2 text-sm text-ink">
                    <input type="checkbox" checked={form.published && ent.showcase} disabled={!ent.showcase} onChange={(e) => setForm({ ...form, published: e.target.checked })} className="accent-twilight" />
                    Published (anyone with the link can see it)
                    {!ent.loading && !ent.showcase && <a href="/upgrade/showcase" className="ml-2 font-medium underline">Upgrade to publish</a>}
                  </label>
                  <div className="mt-4 flex flex-wrap items-center gap-3">
                    <button type="button" onClick={save} disabled={saving} className="rounded-full bg-twilight px-6 py-2.5 text-sm font-medium text-white transition hover:opacity-90 disabled:opacity-50">{saving ? 'Saving…' : 'Save'}</button>
                    {form.id && <button type="button" onClick={() => remove(form.id)} className="ml-auto text-xs text-ink-soft underline hover:text-red-700">Delete</button>}
                  </div>
                </StepCard>
              </div>

              <div className="flex flex-col lg:sticky lg:top-6 lg:self-start">
                <div className={`transition ${ogFocus ? 'opacity-40' : ''}`}>
                <p className="mb-2 font-mono text-xs uppercase tracking-widest text-ink-soft/60">Live preview</p>
                <style>{`#special-preview [data-edit]{cursor:pointer}#special-preview [data-edit]:hover{outline:1px dashed #A9545F;outline-offset:3px}#special-preview [contenteditable]{cursor:text;outline:none}#special-preview [contenteditable]:focus{outline:1px solid #A9545F;outline-offset:3px}#special-preview [data-ph]:empty::before{content:attr(data-ph);opacity:.4;pointer-events:none}`}</style>
                <div id="special-preview" onClick={(e) => { setOgFocus(false); const t = (e.target as HTMLElement).closest('[data-edit]') as HTMLElement | null; if (t?.dataset.edit) openEditor(t.dataset.edit) }} className="mx-auto h-[720px] w-[390px] max-w-full overflow-y-auto rounded-[2rem] border-4 border-ink/80" style={{ background: bgCss(form.theme) }}>
                  <SpecialView preview funnelId={form.id || 'preview'} theme={form.theme} d={toData(form.text, form.photos, form.cta_label, minis)} edit={{ selected: selFree, onSelect: setSelFree, onMove: (i, x, y) => setFree(i, { x: Math.round(x * 10) / 10, y: Math.round(y * 10) / 10 }), onWidth: (i, w) => setFree(i, { w: Math.round(w * 10) / 10 }), onRotate: (i, r) => setFree(i, { rot: r }), onText }} />
                </div>
                </div>
                <div onPointerDownCapture={() => setOgFocus(true)} onFocusCapture={() => setOgFocus(true)} className={`mx-auto mt-5 w-[390px] max-w-full transition ${ogFocus ? '' : 'opacity-40'}`}>
                  <p className={`mb-1 font-mono text-xs uppercase tracking-widest ${ogFocus ? 'text-twilight' : 'text-ink-soft/60'}`}>{ogFocus ? 'You are editing: Link preview' : 'Link preview'}</p>
                  <style>{`#og-preview [contenteditable]{cursor:text;outline:none}#og-preview [contenteditable]:hover{outline:1px dashed #A9545F;outline-offset:2px}#og-preview [contenteditable]:focus{outline:1px solid #A9545F;outline-offset:2px}#og-preview [data-ph]:empty::before{content:attr(data-ph);opacity:.4;pointer-events:none}`}</style>
                  <div id="og-preview" className={`overflow-hidden rounded-2xl border bg-card transition ${ogFocus ? 'border-twilight shadow-xl ring-2 ring-twilight' : 'border-line'}`}>
                    {ogTab === 'pic' && ogD ? (() => {
                      const cur = ogSel !== null && ogSel < ogD.free.length ? ogSel : ogD.free.length ? 0 : -1
                      return (
                        <div className="relative w-full overflow-hidden" style={{ aspectRatio: OG_W + ' / ' + OG_H, background: ogD.bg }}>
                          {ogD.bgImage ? <img src={ogD.bgImage} alt="" draggable={false} className="absolute inset-0 h-full w-full object-cover" /> : null}
                          <FreeCanvas
                            boxes={ogD.free}
                            edit={{
                              selected: cur >= 0 ? cur : null,
                              onSelect: setOgSel,
                              onMove: (i, x, y) => ogSetAt(i, { x: Math.round(x * 10) / 10, y: Math.round(y * 10) / 10 }),
                              onWidth: (i, w) => ogSetAt(i, { w: Math.round(w * 10) / 10 }),
                              onRotate: (i, r) => ogSetAt(i, { rot: r }),
                              onText: (key, v) => { const i = Number(key.replace('free-', '')); if (Number.isFinite(i)) ogSetAt(i, { text: v }) },
                            }}
                          />
                          {ogCrop && (
                            <>
                              <div className="pointer-events-none absolute inset-y-0 left-0 z-30 bg-black/40" style={{ width: '23.75%' }} />
                              <div className="pointer-events-none absolute inset-y-0 right-0 z-30 bg-black/40" style={{ width: '23.75%' }} />
                            </>
                          )}
                        </div>
                      )
                    })() : form.text.og_image ? <img src={form.text.og_image} alt="" onClick={() => setOgTab('pic')} className="aspect-[1200/630] w-full cursor-pointer object-cover" /> : <div onClick={() => setOgTab('pic')} className="flex aspect-[1200/630] w-full cursor-pointer items-center justify-center bg-line/40 text-xs text-ink-soft">No picture yet</div>}
                    <div className="px-3 py-2" onClick={() => setOgTab('bar')}>
                      <Editable tag="p" single value={form.text.og_title} onChange={(v) => setText('og_title', v)} placeholder={form.text.hero_headline || 'Title'} className="text-sm font-semibold text-ink" />
                      <Editable tag="p" value={form.text.og_desc} onChange={(v) => setText('og_desc', v)} placeholder={form.text.hero_sub || 'Description'} className="text-xs text-ink-soft" />
                      <Editable tag="p" single value={form.text.og_site} onChange={(v) => setText('og_site', v)} placeholder={form.text.brand_name || 'camrhia.com'} className="mt-0.5 text-xs text-ink-soft/60" />
                    </div>
                  </div>
                  <p className="mt-2 text-xs text-ink-soft">This is the little card people see when you text or share your link, before they tap it. Tap the words to type on it, or use step 2 for the picture.</p>
                </div>
              </div>
            </div>

            <div className="mb-10 grid gap-6 md:grid-cols-2">
              <StepCard n={4} title="Make a post">
                <p className="text-sm leading-relaxed text-ink-soft">Make it in Canva, CapCut or Instagram: a photo, your offer in one line, and “Tap the link to claim your spot”.</p>
                <p className="mt-3 text-sm leading-relaxed text-ink-soft">Then boost it to people near you. Start with $5 to $10 a day and a 10 to 25 mile radius.</p>
                <button type="button" onClick={() => { const t = [form.text.hero_headline, form.text.when_where, form.text.price_line, form.text.spots_note].filter((x) => x && x.trim()).join('\n') + '\n\nTap the link to claim your spot: ' + linkFor(form.slug); navigator.clipboard.writeText(t); flash('Post copied') }} className="mt-3 rounded-full border border-line px-4 py-2 text-sm text-ink transition hover:border-twilight">Copy my post</button>
              </StepCard>
              <StepCard n={5} title="Send your ad to this address">
                <p className="text-sm leading-relaxed text-ink-soft">Use this link as the button on your post. It sends people to this special, not your main site.</p>
                <div className="mt-3 flex items-center overflow-hidden rounded-xl bg-paper px-4 py-3 text-sm font-medium text-ink">
                  <span className="shrink-0 text-ink-soft">{linkFor('').replace(/^https?:\/\//, '')}</span>
                  <input value={form.slug} onChange={(e) => { const v = e.target.value.toLowerCase().replace(/[^a-z0-9-]/g, '-').replace(/-{2,}/g, '-').slice(0, 40); setForm((f) => (f ? { ...f, slug: v } : f)) }} aria-label="Link name" className="min-w-0 flex-1 bg-transparent outline-none" />
                </div>
                <p className="mt-2 text-xs text-ink-soft">Tap the end of the link to rename it, like holiday-minis. Save to keep it. Anyone with your old link will need the new one.</p>
                <button type="button" onClick={() => { navigator.clipboard.writeText(linkFor(form.slug)); flash('Link copied') }} className="mt-3 rounded-full border border-line px-4 py-2 text-sm text-ink transition hover:border-twilight">Copy link</button>
                {!form.id && <p className="mt-2 text-xs text-ink-soft">The link starts working once you save and publish in step 3.</p>}
              </StepCard>
            </div>
          </>
        )}

        {items.length > 0 && (
          <section className="mb-8 rounded-2xl border border-line bg-card p-8">
            <p className="font-mono text-xs uppercase tracking-widest text-ink-soft/60">Your specials</p>
            <ul className="mt-3 divide-y divide-line">
              {items.map((it) => (
                <li key={it.id} className="flex flex-wrap items-center gap-3 py-4">
                  <div className="min-w-0 flex-1">
                    <p className="font-fraunces text-xl font-semibold text-ink">{it.name}</p>
                    <p className="text-sm text-ink-soft">{leads.filter((l) => l.funnel_id === it.id).length} sign-ups</p>
                  </div>
                  <span className={`rounded-full px-3 py-1 text-xs font-medium ${it.published ? 'bg-sage/15 text-sage' : 'bg-line text-ink-soft'}`}>{it.published ? 'Published' : 'Draft'}</span>
                  <button type="button" onClick={() => { setForm(toForm(it)); window.scrollTo({ top: 0, behavior: 'smooth' }) }} className="rounded-full border border-line px-4 py-1.5 text-sm text-ink transition hover:border-twilight">Edit</button>
                </li>
              ))}
            </ul>
          </section>
        )}

        <section className={`${ready ? '' : 'hidden'} rounded-2xl border border-line bg-card p-8`}>
          <p className="font-mono text-xs uppercase tracking-widest text-ink-soft/60">Examples</p>
          <p className="mt-2 text-sm text-ink-soft">Ideas to look at. Scroll inside any phone to see the whole page.</p>
          <div className="mt-6 flex flex-wrap justify-center gap-8">
            {EXAMPLES.map((ex) => {
              const theme = { ...DEFAULT_THEME, ...ex.theme }
              return (
                <div key={ex.name} className="text-center">
                  <div className="mx-auto h-[400px] w-[200px] overflow-y-auto rounded-[1.5rem] border-[3px] border-ink/80" style={{ background: theme.bgColor }}>
                    <div style={{ width: 390, zoom: 0.5 }}>
                      <SpecialView preview funnelId="preview" theme={theme} d={toData(ex.text, [`/examples/${ex.name.toLowerCase().replace(/\s+/g, '-')}.jpg`], ex.cta)} />
                    </div>
                  </div>
                  <p className="mt-3 text-sm font-medium text-ink">{ex.name}</p>
                </div>
              )
            })}
          </div>
        </section>
      </main>
    </div>
  )
}
