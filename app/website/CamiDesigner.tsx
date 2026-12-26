'use client'
import Link from 'next/link'
import { samplePost } from '@/lib/blogSamples'
import { phCountFor, phNameFor } from '@/lib/phGalleryNames'

import { structureOf } from '@/lib/siteTheme'
import CamriTyping from '@/app/components/CamriTyping'
import { useEffect, useRef, useState } from 'react'
import { EyeDropperButton } from '@/app/components/ColorInput'
import { useRouter } from 'next/navigation'
import { supabase } from '@/lib/supabase'
import { makeVersions } from '@/lib/galleryImages'
import { camiSite, applyPalette, setButtons, type SiteState } from '@/lib/camiSite'
import { FONT_OPTIONS, PAIR_PRESETS } from '@/lib/siteTheme'
import CamriSetup, { camriPick, withModes, PICKERS } from './CamriSetup'
import QuickSetup, { type QuickPatch } from './QuickSetup'
import { useEntitlements } from '@/lib/useEntitlements'
import LayoutPicker from './LayoutPicker'
import AddSectionOverlay from './AddSectionOverlay'
import TextToolbar, { type TextPropPatch } from './TextToolbar'
import { pickerForSection, buildPresetCanvas, SECTION_LABELS, type AddSectionOption } from './SectionCatalog'

type Prof = SiteState & {
  id: string; public_token: string | null; slug: string | null; logo_path: string | null
  instagram_url: string | null; facebook_url: string | null; tiktok_url: string | null; pinterest_url: string | null
}
type Tab = 'style' | 'pages' | 'colors' | 'type' | 'photos' | 'social'
type Msg = { from: 'cami' | 'you'; text: string }

const TABS: Tab[] = ['style', 'pages', 'colors', 'type', 'photos', 'social']
const TAB_TITLES: Record<Tab, string> = { style: 'Style', pages: 'Pages', colors: 'Colors', type: 'Fonts & buttons', photos: 'Photos', social: 'Social links' }
const HEADINGS: Record<Tab, [string, string]> = {
  style: ['What feeling do you want?', 'Pick the layout that feels like you.'],
  pages: ['Which pages do you want?', 'Home and Booking are always on.'],
  colors: ['Pick your three colors', 'Start from a palette or choose your own.'],
  type: ['Fonts and buttons', 'Pick a pairing, or choose every font yourself.'],
  photos: ['Hero photos', 'The big photo that opens your site.'],
  social: ['Where can people find you?', 'All optional. These show on your site.'],
}
const BASE = `${process.env.NEXT_PUBLIC_SUPABASE_URL ?? ''}/storage/v1/object/public/portfolio/`
const COLS = 'id, studio_name, display_name, service_city, service_state, public_token, slug, logo_path, instagram_url, facebook_url, tiktok_url, pinterest_url, site_template, site_accent, site_font_pair, site_headline, site_subhead, site_settings'
const clone = <T,>(x: T): T => JSON.parse(JSON.stringify(x))

const STYLES = [
  { key: 'airy', name: 'Light & airy', blurb: 'Bright white, lots of space.', tpl: 'minimal', pair: 'modern', bg: '#FFFFFF', text: '#2A1F24', acc: '#5C4A44', shape: 'square' },
  { key: 'classic', name: 'Classic & elegant', blurb: 'Big photo, timeless serif.', tpl: 'editorial', pair: 'serif', bg: '#FAF7F2', text: '#2A1F24', acc: '#8A6F4E', shape: 'square' },
  { key: 'romantic', name: 'Romantic', blurb: 'Soft, framed and dreamy.', tpl: 'framed', pair: 'romantic', bg: '#FBF4F1', text: '#3A2A2E', acc: '#C98A8D', shape: 'pill' },
  { key: 'bold', name: 'Bold editorial', blurb: 'Huge headline, magazine feel.', tpl: 'magazine', pair: 'modern', bg: '#FFFFFF', text: '#1B1B1D', acc: '#111111', shape: 'square' },
  { key: 'moody', name: 'Moody & dark', blurb: 'Dark, cinematic, dramatic.', tpl: 'editorial', pair: 'serif', bg: '#17141A', text: '#F4EEE8', acc: '#C9A24D', shape: 'square' },
  { key: 'clean', name: 'Warm & earthy', blurb: 'Cream, clay and soft serif.', tpl: 'split', pair: 'modern', bg: '#F6F1EA', text: '#2A1F24', acc: '#B5532F', shape: 'square' },
  { key: 'peony', name: 'Peony', blurb: 'Soft full-photo hero, centered logo.', tpl: 'peony', pair: 'romantic', bg: '#FBF4F1', text: '#3A2A2E', acc: '#C98B88', shape: 'rounded' },
  { key: 'ivy', name: 'Ivy', blurb: 'Three tall photos, centered title.', tpl: 'ivy', pair: 'serif', bg: '#FFFFFF', text: '#2A1F24', acc: '#2A1F24', shape: 'square' },
  { key: 'wisteria', name: 'Wisteria', blurb: 'One framed photo on a soft panel.', tpl: 'wisteria', pair: 'romantic', bg: '#F4F0F8', text: '#2E2538', acc: '#6E5A87', shape: 'rounded' },
  { key: 'juniper', name: 'Juniper', blurb: 'Two photos and a bold name.', tpl: 'juniper', pair: 'modern', bg: '#F6F1EA', text: '#3A2A22', acc: '#C06A4D', shape: 'square' },
  { key: 'camellia', name: 'Camellia', blurb: 'Photo with a caption bar.', tpl: 'camellia', pair: 'serif', bg: '#F3F0EC', text: '#2A1F24', acc: '#2A1F24', shape: 'square' },
  { key: 'cedar', name: 'Cedar', blurb: 'Dark, headline over the photo.', tpl: 'cedar', pair: 'modern', bg: '#0D0D0F', text: '#F4EEE8', acc: '#C9A24D', shape: 'square' },
  { key: 'olive', name: 'Olive', blurb: 'Photo with a label box.', tpl: 'olive', pair: 'serif', bg: '#F1F2EA', text: '#2B3026', acc: '#6F7A52', shape: 'square' },
  { key: 'magnolia', name: 'Magnolia', blurb: 'Sidebar menu, tall photo.', tpl: 'magnolia', pair: 'serif', bg: '#FAF7F2', text: '#2A1F24', acc: '#8A6F63', shape: 'square' },
  { key: 'lily', name: 'Lily', blurb: 'Photo with an overlapping panel.', tpl: 'lily', pair: 'serif', bg: '#F6F0E6', text: '#3A2A22', acc: '#3A2A22', shape: 'square' },
  { key: 'orchid', name: 'Orchid', blurb: 'One big photo, thumbnails below.', tpl: 'orchid', pair: 'modern', bg: '#FFFFFF', text: '#1B1B1D', acc: '#1B1B1D', shape: 'square' },
  { key: 'lotus', name: 'Lotus', blurb: 'Menu bar along the bottom.', tpl: 'lotus', pair: 'modern', bg: '#FFFFFF', text: '#1B1B1D', acc: '#1B1B1D', shape: 'pill' },
  { key: 'aster', name: 'Aster', blurb: 'Arch-shaped photo, words beside it.', tpl: 'aster', pair: 'serif', bg: '#FBF6EE', text: '#27302A', acc: '#7C8B6F', shape: 'rounded' },
  { key: 'fern', name: 'Fern', blurb: 'Four staggered portraits.', tpl: 'fern', pair: 'romantic', bg: '#FFFFFF', text: '#2A1F24', acc: '#2A1F24', shape: 'square' },
  { key: 'sage', name: 'Sage', blurb: 'Two photos flank a center column.', tpl: 'sage', pair: 'serif', bg: '#F4F6F0', text: '#27302A', acc: '#7C8B6F', shape: 'square' },
  { key: 'rose', name: 'Rose', blurb: 'A circle photo, soft and round.', tpl: 'rose', pair: 'romantic', bg: '#FBF1EE', text: '#3A2A2E', acc: '#C98A8D', shape: 'pill' },
  { key: 'hazel', name: 'Hazel', blurb: 'Panorama over a checkerboard.', tpl: 'hazel', pair: 'serif', bg: '#FFFFFF', text: '#2A1F24', acc: '#A67C52', shape: 'square' },
  { key: 'saffron', name: 'Saffron', blurb: 'Numbered list beside a tall photo.', tpl: 'saffron', pair: 'serif', bg: '#F6EFE4', text: '#3A2A22', acc: '#D08A2E', shape: 'square' },
  { key: 'cypress', name: 'Cypress', blurb: 'Floating menu, photo on photo.', tpl: 'cypress', pair: 'modern', bg: '#FFFFFF', text: '#1B1B1D', acc: '#1B1B1D', shape: 'pill' },
  { key: 'laurel', name: 'Laurel', blurb: 'Framed photo with side text.', tpl: 'laurel', pair: 'modern', bg: '#E9E3DA', text: '#2A2622', acc: '#2A2622', shape: 'square' },
  { key: 'iris', name: 'Iris', blurb: 'Magazine cover masthead.', tpl: 'iris', pair: 'serif', bg: '#F4EFE9', text: '#1F1A17', acc: '#1F1A17', shape: 'square' },
  { key: 'poppy', name: 'Poppy', blurb: 'Cinematic letterbox.', tpl: 'poppy', pair: 'modern', bg: '#101010', text: '#F2EEE8', acc: '#C0452E', shape: 'square' },
  { key: 'thistle', name: 'Thistle', blurb: 'Diagonal split.', tpl: 'thistle', pair: 'modern', bg: '#EEE9F2', text: '#2B2433', acc: '#6E5A87', shape: 'rounded' },
  { key: 'clover', name: 'Clover', blurb: 'Polaroid wall.', tpl: 'clover', pair: 'romantic', bg: '#F3EFE6', text: '#2E3A2B', acc: '#5F7A52', shape: 'rounded' },
  { key: 'mimosa', name: 'Mimosa', blurb: 'Story timeline.', tpl: 'mimosa', pair: 'romantic', bg: '#FBF3DF', text: '#3A2F1E', acc: '#D9A21B', shape: 'pill' },
  { key: 'yarrow', name: 'Yarrow', blurb: 'Save the date.', tpl: 'yarrow', pair: 'serif', bg: '#F7F3EA', text: '#33302A', acc: '#8A8F5C', shape: 'square' },
]
const PALETTES = [
  { name: 'Blush', accent: '#C98A8D', bg: '#FBF6F1', text: '#2A1F24' },
  { name: 'Sage', accent: '#7C8B6F', bg: '#F7F5EE', text: '#27302A' },
  { name: 'Navy & cream', accent: '#1F2D4A', bg: '#FAF7F2', text: '#1F2D4A' },
  { name: 'Terracotta', accent: '#C06A4D', bg: '#FAF4EC', text: '#3A2A22' },
  { name: 'Gold & ivory', accent: '#B08D57', bg: '#FBF8F1', text: '#2A1F24' },
  { name: 'Noir', accent: '#E6D3B3', bg: '#17141A', text: '#F4EEE8' },
]
const ACCENTS = ['#C98A8D', '#D98C8C', '#B76E79', '#A65D57', '#C06A4D', '#D4A373', '#B08D57', '#E6D3B3', '#C9B79C', '#9CAF88', '#7C8B6F', '#5F7A61', '#3F5B4A', '#6B8E9B', '#4A5D7A', '#1F2D4A', '#8E7AA3', '#6B4F5E', '#8B5E3C', '#2A1F24', '#7A7A7A', '#111111']
const BGS = ['#FFFFFF', '#FAF7F2', '#FBF6F1', '#F6F1EA', '#F7F5EE', '#EFE8DD', '#F3E9E4', '#E9EEF0', '#E8EDE6', '#17141A', '#1F1B20', '#2B2B2B']
const TEXTS = ['#2A1F24', '#1B1B1D', '#3A2A22', '#27302A', '#1F2D4A', '#4A4A4A', '#6B4F5E', '#F4EEE8', '#FFFFFF']
const TYPE_SETS: { key: string; name: string; pair?: string; head: string; body: string }[] = [
  { key: 'classic', name: 'Classic', pair: 'serif', head: PAIR_PRESETS.serif.head, body: PAIR_PRESETS.serif.body },
  { key: 'modern', name: 'Modern', pair: 'modern', head: PAIR_PRESETS.modern.head, body: PAIR_PRESETS.modern.body },
  { key: 'romantic', name: 'Romantic', pair: 'romantic', head: PAIR_PRESETS.romantic.head, body: PAIR_PRESETS.romantic.body },
  { key: 'luxury', name: 'Luxury', head: 'cormorant', body: 'josefin' },
  { key: 'editorial', name: 'Editorial', head: 'playfair', body: 'worksans' },
  { key: 'bold', name: 'Bold', head: 'bebasneue', body: 'montserrat' },
]
const SHAPES = [
  { k: 'square', name: 'Rectangle', r: 0 },
  { k: 'rounded', name: 'Soft', r: 10 },
  { k: 'pill', name: 'Pill', r: 999 },
] as const
const PAGES: { k: string; label: string; blurb: string; locked?: boolean; soon?: boolean }[] = [
  { k: 'home', label: 'Home', blurb: 'Your front page', locked: true },
  { k: 'book', label: 'Booking', blurb: 'Check dates, send an inquiry', locked: true },
  { k: 'galleries', label: 'Galleries', blurb: 'Your work, gallery by gallery' },
  { k: 'about', label: 'About', blurb: 'Your story' },
  { k: 'blog', label: 'Blog', blurb: 'Posts and stories' },
  { k: 'pricing', label: 'Pricing', blurb: 'Your packages', soon: true },
  { k: 'faq', label: 'FAQ', blurb: 'Common questions', soon: true },
]

const glass = 'rounded-2xl border border-white/70 bg-white/60 backdrop-blur-xl shadow-[0_18px_40px_-22px_rgba(90,50,60,0.45)]'
const accentBtn = 'rounded-xl bg-[color-mix(in_srgb,rgb(var(--scene-a,201_133_136))_65%,#e6e6e6)] px-5 py-2.5 text-sm font-medium text-white transition hover:opacity-90 disabled:opacity-50'
const ghostBtn = 'rounded-xl border border-white/80 bg-white/60 px-5 py-2.5 text-sm font-medium text-ink transition hover:bg-white/80'
const ringOn = 'border-[rgb(var(--scene-b,201_133_136))] ring-2 ring-[rgb(var(--scene-b,201_133_136))]'
const fam = (k: string) => FONT_OPTIONS[k]?.family ?? 'serif'
const DESIGN_PATHS: Record<string, string[]> = {
  nav: ['explore', 'layout'], galleries: ['galindex', 'layout'], photos: ['galpage', 'layout'], social: ['socialDesign'], faq: ['faqDesign'],
  contact: ['contactDesign'], testimonials: ['testiDesign'], pricing_page: ['pricing', 'pageDesign'], pricing_section: ['pricing', 'sectionDesign'],
  book: ['bookDesign'], galleries_section: ['galSection'], blog_list: ['blog', 'listDesign'], blog_post: ['blog', 'postDesign'],
  about_page: ['about', 'pageDesign'], about_section: ['about', 'sectionDesign'],
}
const getPath = (x: Record<string, any>, p: string[]): unknown => p.reduce<any>((o, k) => (o == null ? o : o[k]), x)
function setPath(x: Record<string, any>, p: string[], v: string) {
  let o = x
  for (let i = 0; i < p.length - 1; i++) o = (o[p[i]] = { ...(o[p[i]] ?? {}) })
  o[p[p.length - 1]] = v
}
const fname = (k: string) => { const o = FONT_OPTIONS[k] as unknown as Record<string, string> | undefined; return o?.label ?? o?.name ?? k }
const FONT_IDS = Object.keys(FONT_OPTIONS)
type Pick = { key: string; text: string; left: number; top: number; w?: number; h?: number; color: string; size?: number; op?: number; bold?: boolean; italic?: boolean; underline?: boolean; align?: string; sec?: string }
const PICK_LABELS: Record<string, string> = { ab_num: 'Number', bpk0: 'Back link', bpk1: 'Back link', bpk2: 'Back link', bpk3: 'Back link', bpk4: 'Back link', bpk5: 'Back link', bpk6: 'Back link', bpk7: 'Back link', bpk8: 'Back link', bpk9: 'Back link', bpk10: 'Back link', bpk11: 'Back link', bpd0: 'Blog post date', bpd1: 'Blog post date', bpd2: 'Blog post date', bpd3: 'Blog post date', bpd4: 'Blog post date', bpd5: 'Blog post date', bpd6: 'Blog post date', bpd7: 'Blog post date', bpd8: 'Blog post date', bpd9: 'Blog post date', bpd10: 'Blog post date', bpd11: 'Blog post date', bpt0: 'Blog post title', bpb0: 'Blog post text', bpt1: 'Blog post title', bpb1: 'Blog post text', bpt2: 'Blog post title', bpb2: 'Blog post text', bpt3: 'Blog post title', bpb3: 'Blog post text', bpt4: 'Blog post title', bpb4: 'Blog post text', bpt5: 'Blog post title', bpb5: 'Blog post text', bpt6: 'Blog post title', bpb6: 'Blog post text', bpt7: 'Blog post title', bpb7: 'Blog post text', bpt8: 'Blog post title', bpb8: 'Blog post text', bpt9: 'Blog post title', bpb9: 'Blog post text', bpt10: 'Blog post title', bpb10: 'Blog post text', bpt11: 'Blog post title', bpb11: 'Blog post text', gpt0: 'Gallery page title', gpc0: 'Photo count', gpd0: 'Date', gpb0: 'Back link', gpt1: 'Gallery page title', gpc1: 'Photo count', gpd1: 'Date', gpb1: 'Back link', gpt2: 'Gallery page title', gpc2: 'Photo count', gpd2: 'Date', gpb2: 'Back link', gpt3: 'Gallery page title', gpc3: 'Photo count', gpd3: 'Date', gpb3: 'Back link', gpt4: 'Gallery page title', gpc4: 'Photo count', gpd4: 'Date', gpb4: 'Back link', gpt5: 'Gallery page title', gpc5: 'Photo count', gpd5: 'Date', gpb5: 'Back link', gpt6: 'Gallery page title', gpc6: 'Photo count', gpd6: 'Date', gpb6: 'Back link', gpt7: 'Gallery page title', gpc7: 'Photo count', gpd7: 'Date', gpb7: 'Back link', gpt8: 'Gallery page title', gpc8: 'Photo count', gpd8: 'Date', gpb8: 'Back link', gpt9: 'Gallery page title', gpc9: 'Photo count', gpd9: 'Date', gpb9: 'Back link', gpt10: 'Gallery page title', gpc10: 'Photo count', gpd10: 'Date', gpb10: 'Back link', gpt11: 'Gallery page title', gpc11: 'Photo count', gpd11: 'Date', gpb11: 'Back link', gpg_title: 'Gallery page title', gpg_count: 'Photo count', gpg_back: 'Back link', gpg_date: 'Date', gpg_line: 'Line',  gal_n0: 'Gallery name 1', gal_n1: 'Gallery name 2', gal_n2: 'Gallery name 3', gal_n3: 'Gallery name 4', gal_n4: 'Gallery name 5', gal_n5: 'Gallery name 6', gal_n6: 'Gallery name 7', gal_n7: 'Gallery name 8', gal_n8: 'Gallery name 9', gal_n9: 'Gallery name 10', gal_n10: 'Gallery name 11', gal_n11: 'Gallery name 12',  tes_q0: 'Testimonial paragraph 1', tes_q1: 'Testimonial paragraph 2', tes_q2: 'Testimonial paragraph 3', tes_q3: 'Testimonial paragraph 4', tes_q4: 'Testimonial paragraph 5', tes_q5: 'Testimonial paragraph 6', tes_n0: 'Testimonial name 1', tes_n1: 'Testimonial name 2', tes_n2: 'Testimonial name 3', tes_n3: 'Testimonial name 4', tes_n4: 'Testimonial name 5', tes_n5: 'Testimonial name 6',  ax1: 'Your text', ax2: 'Your text', ax3: 'Your text', ax4: 'Your text', ax5: 'Your text', ax6: 'Your text', ax7: 'Your text', ax8: 'Your text', ax9: 'Your text', ax10: 'Your text', ax11: 'Your text', ax12: 'Your text', ax13: 'Your text', ax14: 'Your text', ax15: 'Your text', ax16: 'Your text', blog_title: 'Blog title', blog_intro: 'Blog intro', blog_ptitle: 'Post title', blog_excerpt: 'Post excerpt', blog_date: 'Post date', blog_body: 'Post text', book_title: 'Booking title', book_intro: 'Booking intro', book_step: 'Step label', book_lab: 'Form titles', ab_line: 'Divider line', book_faq: 'FAQ heading', hero_headline: 'Headline', menu_links: 'Menu links', menu_brand: 'Your name', ex_label: 'Section label', ex_title: 'Section title', ex_sub: 'Section subtitle', con_msg: 'Contact message', con_social: 'Social links', ft_line: 'Footer line', ft_copy: 'Copyright', gal_name: 'Gallery name', gal_count: 'Gallery count', gal_link: 'Gallery link', tes_quote: 'Testimonial', tes_name: 'Testimonial name', about_text: 'About text', pr_intro: 'Package intro', pr_group: 'Package group', pr_name: 'Package name', pr_price: 'Package price', pr_list: 'Package list', pr_note: 'Package note', faq_q: 'Question', faq_a: 'Answer', feat_title: 'Featured work title', hero_btn: 'Button text', air_label: 'About label', air_more: 'Link text', ls_title: 'Stories title', rom_kicker: 'Small line', rom_story: 'Story title', rom_more: 'Link text', ea_kicker: 'Small line', ea_para: 'Paragraph', ea_follow: 'Section title', pe_tag: 'Tagline', iv_kicker: 'Small line', iv_tag: 'Tagline', wi_hi: 'About heading', ju_kicker: 'Small line', ju_para: 'Intro', ju_s1t: 'Service title', ju_s1d: 'Service text', ju_s2t: 'Service title', ju_s2d: 'Service text', ju_s3t: 'Service title', ju_s3d: 'Service text', ca_sub: 'Subtitle', ca_bar: 'Bar text', ca_w1: 'Word', ca_w2: 'Word', ca_w3: 'Word', ca_w4: 'Word', ce_p1: 'Paragraph', ce_p2: 'Paragraph', ol_kicker: 'Small line', ol_c1: 'Caption', ol_c2: 'Caption', ol_c3: 'Caption', ol_c4: 'Caption', mg_story: 'Heading', mg_text: 'Paragraph', li_kicker: 'Small line', li_para: 'Paragraph', li_meet: 'Heading', li_more: 'Link', as_kicker: 'Small line', as_para: 'Paragraph', as_kind: 'Heading', as_q1: 'Quote', as_n1: 'Name', as_q2: 'Quote', as_n2: 'Name', as_q3: 'Quote', as_n3: 'Name', sg_tag: 'Tagline', sg_recent: 'Heading', ro_script: 'Script word', ro_c1: 'Caption', ro_c2: 'Caption', ro_c3: 'Caption', hz_kicker: 'Small line', hz_para: 'Paragraph', hz_quote: 'Quote', hz_name: 'Name', sf_n1: 'Service', sf_n2: 'Service', sf_n3: 'Service', sf_n4: 'Service', sf_c1: 'Caption', sf_c2: 'Caption', sf_c3: 'Caption', cy_tag: 'Tagline', cy_s1: 'Label', cy_s2: 'Label', cy_s3: 'Label', la_vert: 'Side text', la_para: 'Paragraph', ir_l: 'Left words', ir_r: 'Right words', ir_issue: 'Heading', ir_t1: 'Label', ir_t2: 'Label', ir_t3: 'Label', pr_kicker: 'Small line', pr_c1: 'Caption', pr_c2: 'Caption', pr_c3: 'Caption', pr_c4: 'Caption', th_tag: 'Tagline', cl_p1: 'Caption', cl_p2: 'Caption', cl_p3: 'Caption', cl_p4: 'Caption', cl_p5: 'Caption', cl_sub: 'Subheading', cl_t1: 'Label', cl_t2: 'Label', cl_t3: 'Label', mi_t1: 'Label', mi_t2: 'Label', mi_t3: 'Label', mi_t4: 'Label', ya_script: 'Script line', ya_month: 'Month', ya_calday: 'Weekdays', ya_caldate: 'Dates', ya_head: 'Heading', ya_para: 'Paragraph', ya_link: 'Link', gs_title: 'Section title', gp_title: 'Page title', tes_title: 'Section title', faq_title: 'Page title', ab_h1: 'Story heading', ab_h2: 'Belief heading', ab_h3: 'Invitation heading', ab_p3: 'Invitation text', ab_by: 'By line', ab_loves: 'Loves label', ab_hi: 'Greeting', ab_n1: 'Stat 1', ab_l1: 'Stat 1 label', ab_n2: 'Stat 2', ab_l2: 'Stat 2 label', ab_n3: 'Stat 3', ab_l3: 'Stat 3 label', ab_quote: 'Pull quote', ab_sig: 'Signature', ab_tag: 'Tagline', ab_f1t: 'Fact 1 title', ab_f1d: 'Fact 1 text', ab_f2t: 'Fact 2 title', ab_f2d: 'Fact 2 text', ab_f3t: 'Fact 3 title', ab_f3d: 'Fact 3 text', ab_f4t: 'Fact 4 title', ab_f4d: 'Fact 4 text', ab_f5t: 'Fact 5 title', ab_f5d: 'Fact 5 text', soc_title: 'Social heading', soc_handle: 'Social handle', con_title: 'Booking heading' }

const TEXT_FLD = ['gpg_back','gpg_date', 'tes_q0','tes_q1','tes_q2','tes_q3','tes_q4','tes_q5','tes_n0','tes_n1','tes_n2','tes_n3','tes_n4','tes_n5', 'feat_title', 'hero_btn', 'air_label', 'air_more', 'ls_title', 'rom_kicker', 'rom_story', 'rom_more', 'ea_kicker', 'ea_para', 'ea_follow', 'pe_tag', 'iv_kicker', 'iv_tag', 'wi_hi', 'ju_kicker', 'ju_para', 'ju_s1t', 'ju_s1d', 'ju_s2t', 'ju_s2d', 'ju_s3t', 'ju_s3d', 'ca_sub', 'ca_bar', 'ca_w1', 'ca_w2', 'ca_w3', 'ca_w4', 'ce_p1', 'ce_p2', 'ol_kicker', 'ol_c1', 'ol_c2', 'ol_c3', 'ol_c4', 'mg_story', 'mg_text', 'li_kicker', 'li_para', 'li_meet', 'li_more', 'as_kicker', 'as_para', 'as_kind', 'as_q1', 'as_n1', 'as_q2', 'as_n2', 'as_q3', 'as_n3', 'sg_tag', 'sg_recent', 'ro_script', 'ro_c1', 'ro_c2', 'ro_c3', 'hz_kicker', 'hz_para', 'hz_quote', 'hz_name', 'sf_n1', 'sf_n2', 'sf_n3', 'sf_n4', 'sf_c1', 'sf_c2', 'sf_c3', 'cy_tag', 'cy_s1', 'cy_s2', 'cy_s3', 'la_vert', 'la_para', 'ir_l', 'ir_r', 'ir_issue', 'ir_t1', 'ir_t2', 'ir_t3', 'pr_kicker', 'pr_c1', 'pr_c2', 'pr_c3', 'pr_c4', 'th_tag', 'cl_p1', 'cl_p2', 'cl_p3', 'cl_p4', 'cl_p5', 'cl_sub', 'cl_t1', 'cl_t2', 'cl_t3', 'mi_t1', 'mi_t2', 'mi_t3', 'mi_t4', 'ya_script', 'ya_month', 'ya_calday', 'ya_caldate', 'ya_head', 'ya_para', 'ya_link', 'gs_title', 'gp_title', 'tes_title', 'faq_title', 'ab_h1', 'ab_h2', 'ab_h3', 'ab_p3', 'ab_by', 'ab_loves', 'ab_hi', 'ab_n1', 'ab_l1', 'ab_n2', 'ab_l2', 'ab_n3', 'ab_l3', 'ab_quote', 'ab_sig', 'ab_tag', 'ab_f1t', 'ab_f1d', 'ab_f2t', 'ab_f2d', 'ab_f3t', 'ab_f3d', 'ab_f4t', 'ab_f4d', 'ab_f5t', 'ab_f5d', 'soc_title', 'soc_handle', 'con_title']
function writeTextKey(n: any, key: string, v: string) {
  const s = (n.site_settings = n.site_settings ?? {})
  const bm = key.match(/^bp([tbd])(\d+)$/)
  if (bm) {
    if (bm[1] === 't' && !v.trim()) return
    const b: any = (s.blog = { ...(s.blog ?? {}) })
    let arr: any[] = Array.isArray(b.posts) ? [...b.posts] : []
    const okp = (p: any) => p && p.slug && p.title && p.published !== false
    if (!arr.some(okp)) {
      const N = ({ danube: 6, loire: 3, rhine: 2, seine: 5, thames: 6, tiber: 4, volga: 4, elbe: 6, ebro: 6, tagus: 5, arno: 3, rhone: 4 } as Record<string, number>)[String(b.listDesign ?? '')] ?? 3
      arr = Array.from({ length: N }, (_, k) => ({ id: 'sample' + k, slug: 'sample-' + (k + 1), title: k === 0 ? samplePost(String((b as any).postDesign ?? '')).title : 'Sample blog post ' + (k + 1), date: '2026-11-' + String(20 - k * 2).padStart(2, '0'), cover: null, excerpt: 'A short preview of what this post is about goes here.', body: samplePost(String((b as any).postDesign ?? '')).body, published: true }))
    }
    const real = arr.filter(okp).sort((a, c) => String(c.date ?? '').localeCompare(String(a.date ?? '')))
    const tgt = real[Number(bm[2])]
    if (tgt) { const i = arr.indexOf(tgt); arr[i] = { ...tgt, edited: true, [bm[1] === 't' ? 'title' : bm[1] === 'd' ? 'dateText' : 'body']: v } }
    b.posts = arr
    return
  }
  if (/^gal_n\d+$/.test(key)) { const gt: any = { ...(s.galtext ?? {}) }; const gid = 'ph' + key.slice(5); gt[gid] = { ...(gt[gid] ?? {}), name: v }; s.galtext = gt; return }
  if (/^gpt\d+$/.test(key)) { const gt: any = { ...(s.galtext ?? {}) }; const gid = 'ph' + key.slice(3); gt[gid] = { ...(gt[gid] ?? {}), ptitle: v }; s.galtext = gt; return }
  { const mm = /^gp([cdb])(\d+)$/.exec(key); if (mm) { const gt: any = { ...(s.galtext ?? {}) }; const gid = 'ph' + mm[2]; gt[gid] = { ...(gt[gid] ?? {}), [mm[1] === 'c' ? 'count' : mm[1] === 'd' ? 'date' : 'back']: v }; s.galtext = gt; return } }
  if (/^ax\d+$/.test(key)) { s.addons = (Array.isArray(s.addons) ? s.addons : []).map((a: any) => (a && a.k === key ? { ...a, text: v } : a)); return }
  if (key === 'hero_headline') n.site_headline = v
  else if (key === 'menu_brand') s.menu = { ...(s.menu ?? {}), brand: v }
  else { const f = key === 'about_text' ? 'about' : key === 'con_msg' ? 'contact' : key === 'ft_line' ? 'footer' : TEXT_FLD.includes(key) ? key : 'copyright'; s.text = { ...(s.text ?? {}), [f]: v } }
}
function writeBtnText(n: any, tx: string, v: string) {
  const x = (n.site_settings = n.site_settings ?? {})
  if (tx === 'contactBtn' || tx === 'aboutBtn' || tx === 'galBtn') x[tx] = { ...(x[tx] ?? {}), text: v }
  else if (tx === 'hero_el') x.text = { ...(x.text ?? {}), hero_btn: v }
  else if (tx === 'heroText') x.hero = { ...(x.hero ?? {}), btn_text: v }
  else if (tx === 'bookBtn') x.availability = { ...(x.availability ?? {}), button: v }
}
function writeInline(n: any, d: any) {
  const s = (n.site_settings = n.site_settings ?? {})
  const v = String(d.text ?? '')
  if (d.kind === 'btn') { writeBtnText(n, String(d.tx), v); return }
  if (d.kind === 'key') { writeTextKey(n, String(d.key), v); return }
  if (d.kind === 'blog') { s.blog = { ...(s.blog ?? {}), [String(d.field)]: v }; return }
  if (d.kind === 'blogpost') {
    const arr: any[] = Array.isArray(s.blog?.posts) ? s.blog.posts : []
    if (!arr.some((q) => q && q.id === d.pid)) return
    s.blog = { ...(s.blog ?? {}), posts: arr.map((q) => (q && q.id === d.pid ? { ...q, [String(d.field)]: v } : q)) }
    return
  }
  if (d.kind === 'avail') { s.availability = { ...(s.availability ?? {}), [String(d.field)]: v }; return }
  if (d.kind === 'nav') { s.menu = { ...(s.menu ?? {}), labels: { ...(s.menu?.labels ?? {}), [String(d.nav)]: v } }; return }
  if (d.kind === 'exlabel') { s.explore = { ...(s.explore ?? {}), heading: v }; return }
  if (d.kind === 'ex') { const f = d.field === 'sub' ? 'lines' : 'titles'; const ex = s.explore ?? {}; s.explore = { ...ex, [f]: { ...(ex[f] ?? {}), [String(d.door)]: v } }; return }
  if (d.kind === 'faq') {
    const qs: string[] = Array.isArray(d.qs) ? d.qs.map(String) : []
    const as: string[] = Array.isArray(d.as) ? d.as.map(String) : []
    const prev: any[] = Array.isArray(s.faq) ? s.faq : []
    if (!qs.length) return
    if (as.length !== qs.length && prev.length !== qs.length) return
    s.faq = qs.map((q, i) => { const a = as.length === qs.length ? as[i] : String(prev[i]?.answer ?? prev[i]?.a ?? ''); return { id: String(prev[i]?.id ?? 'f' + (i + 1)), question: q, answer: a, q, a } })
  }
}

const TEXT_KEYS = ['bpd0','bpd1','bpd2','bpd3','bpd4','bpd5','bpd6','bpd7','bpd8','bpd9','bpd10','bpd11','bpt0','bpt1','bpt2','bpt3','bpt4','bpt5','bpt6','bpt7','bpt8','bpt9','bpt10','bpt11','bpb0','bpb1','bpb2','bpb3','bpb4','bpb5','bpb6','bpb7','bpb8','bpb9','bpb10','bpb11','gpt0','gpt1','gpt2','gpt3','gpt4','gpt5','gpt6','gpt7','gpt8','gpt9','gpt10','gpt11','gpc0','gpc1','gpc2','gpc3','gpc4','gpc5','gpc6','gpc7','gpc8','gpc9','gpc10','gpc11','gpd0','gpd1','gpd2','gpd3','gpd4','gpd5','gpd6','gpd7','gpd8','gpd9','gpd10','gpd11','gpb0','gpb1','gpb2','gpb3','gpb4','gpb5','gpb6','gpb7','gpb8','gpb9','gpb10','gpb11','gpg_back','gpg_date', 'gal_n0','gal_n1','gal_n2','gal_n3','gal_n4','gal_n5','gal_n6','gal_n7','gal_n8','gal_n9','gal_n10','gal_n11', 'tes_q0','tes_q1','tes_q2','tes_q3','tes_q4','tes_q5','tes_n0','tes_n1','tes_n2','tes_n3','tes_n4','tes_n5', 'ax1', 'ax2', 'ax3', 'ax4', 'ax5', 'ax6', 'ax7', 'ax8', 'ax9', 'ax10', 'ax11', 'ax12', 'ax13', 'ax14', 'ax15', 'ax16', 'hero_headline', 'menu_brand', 'about_text', 'con_msg', 'ft_line', 'ft_copy', 'feat_title', 'hero_btn', 'air_label', 'air_more', 'ls_title', 'rom_kicker', 'rom_story', 'rom_more', 'ea_kicker', 'ea_para', 'ea_follow', 'pe_tag', 'iv_kicker', 'iv_tag', 'wi_hi', 'ju_kicker', 'ju_para', 'ju_s1t', 'ju_s1d', 'ju_s2t', 'ju_s2d', 'ju_s3t', 'ju_s3d', 'ca_sub', 'ca_bar', 'ca_w1', 'ca_w2', 'ca_w3', 'ca_w4', 'ce_p1', 'ce_p2', 'ol_kicker', 'ol_c1', 'ol_c2', 'ol_c3', 'ol_c4', 'mg_story', 'mg_text', 'li_kicker', 'li_para', 'li_meet', 'li_more', 'as_kicker', 'as_para', 'as_kind', 'as_q1', 'as_n1', 'as_q2', 'as_n2', 'as_q3', 'as_n3', 'sg_tag', 'sg_recent', 'ro_script', 'ro_c1', 'ro_c2', 'ro_c3', 'hz_kicker', 'hz_para', 'hz_quote', 'hz_name', 'sf_n1', 'sf_n2', 'sf_n3', 'sf_n4', 'sf_c1', 'sf_c2', 'sf_c3', 'cy_tag', 'cy_s1', 'cy_s2', 'cy_s3', 'la_vert', 'la_para', 'ir_l', 'ir_r', 'ir_issue', 'ir_t1', 'ir_t2', 'ir_t3', 'pr_kicker', 'pr_c1', 'pr_c2', 'pr_c3', 'pr_c4', 'th_tag', 'cl_p1', 'cl_p2', 'cl_p3', 'cl_p4', 'cl_p5', 'cl_sub', 'cl_t1', 'cl_t2', 'cl_t3', 'mi_t1', 'mi_t2', 'mi_t3', 'mi_t4', 'ya_script', 'ya_month', 'ya_calday', 'ya_caldate', 'ya_head', 'ya_para', 'ya_link', 'gs_title', 'gp_title', 'tes_title', 'faq_title', 'ab_h1', 'ab_h2', 'ab_h3', 'ab_p3', 'ab_by', 'ab_loves', 'ab_hi', 'ab_n1', 'ab_l1', 'ab_n2', 'ab_l2', 'ab_n3', 'ab_l3', 'ab_quote', 'ab_sig', 'ab_tag', 'ab_f1t', 'ab_f1d', 'ab_f2t', 'ab_f2d', 'ab_f3t', 'ab_f3d', 'ab_f4t', 'ab_f4d', 'ab_f5t', 'ab_f5d', 'soc_title', 'soc_handle', 'con_title']
const LONG_TEXT = ['bpb0','bpb1','bpb2','bpb3','bpb4','bpb5','bpb6','bpb7','bpb8','bpb9','bpb10','bpb11','tes_q0','tes_q1','tes_q2','tes_q3','tes_q4','tes_q5', 'about_text', 'con_msg']
const PICK_COLORS = [...TEXTS.slice(0, 7), ...ACCENTS.slice(0, 14), '#FFFFFF']

const POPUP_ON: boolean = false

function hexToHsv(hex: string): [number, number, number] {
  const m = /^#?([0-9a-fA-F]{6})$/.exec(hex)
  if (!m) return [30, 0.2, 1]
  const n = parseInt(m[1], 16)
  const r = ((n >> 16) & 255) / 255
  const g = ((n >> 8) & 255) / 255
  const b = (n & 255) / 255
  const mx = Math.max(r, g, b)
  const mn = Math.min(r, g, b)
  const d = mx - mn
  let h = 0
  if (d) {
    if (mx === r) h = ((g - b) / d) % 6
    else if (mx === g) h = (b - r) / d + 2
    else h = (r - g) / d + 4
    h *= 60
    if (h < 0) h += 360
  }
  return [h, mx ? d / mx : 0, mx]
}

function hsvToHex(h: number, s: number, v: number): string {
  const c = v * s
  const x = c * (1 - Math.abs(((h / 60) % 2) - 1))
  const m = v - c
  const [r, g, b] = h < 60 ? [c, x, 0] : h < 120 ? [x, c, 0] : h < 180 ? [0, c, x] : h < 240 ? [0, x, c] : h < 300 ? [x, 0, c] : [c, 0, x]
  const f = (t: number) => Math.round((t + m) * 255).toString(16).padStart(2, '0')
  return ('#' + f(r) + f(g) + f(b)).toUpperCase()
}

function ColorRow({ label, value, base, cur, onLive, onSet, onReset }: { label: string; value?: string; base: string[]; cur?: string; onLive?: (c: string) => void; onSet: (c: string) => void; onReset?: () => void }) {
  const ok = /^#[0-9a-fA-F]{6}$/.test(value ?? '')
  const shown: string | undefined = ok ? (value as string) : (/^#[0-9a-fA-F]{6}$/.test(cur ?? '') ? (cur as string) : undefined)
  const [open, setOpen] = useState(false)
  const [hsv, setHsv] = useState<[number, number, number]>(() => hexToHsv(shown ?? (base[0] ?? '#F7EBDE')))
  const [hexT, setHexT] = useState(shown ? shown.toUpperCase() : '')
  const [recent, setRecent] = useState<string[]>([])
  const drag = useRef(false)
  const raf = useRef(0)
  const last = useRef('')
  const svRef = useRef<HTMLDivElement>(null)
  const hueRef = useRef<HTMLDivElement>(null)
  const rootRef = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (!open) return
    const away = () => { const a = document.activeElement as HTMLElement | null; if (a && rootRef.current?.contains(a)) a.blur(); setOpen(false) }
    const down = (e: PointerEvent) => { if (rootRef.current && !rootRef.current.contains(e.target as Node)) away() }
    document.addEventListener('pointerdown', down, true)
    window.addEventListener('blur', away)
    return () => { document.removeEventListener('pointerdown', down, true); window.removeEventListener('blur', away) }
  }, [open])
  useEffect(() => {
    try { const j = JSON.parse(localStorage.getItem('cam_recent_colors') ?? '[]'); if (Array.isArray(j)) setRecent(j.filter((x) => typeof x === 'string')) } catch { /* ignore */ }
  }, [])
  useEffect(() => { if (!drag.current && shown) { setHsv(hexToHsv(shown)); setHexT(shown.toUpperCase()) } }, [shown])
  const hex = hsvToHex(hsv[0], hsv[1], hsv[2])
  const live = (c: string) => { last.current = c; if (!raf.current) raf.current = requestAnimationFrame(() => { raf.current = 0; onLive?.(last.current) }) }
  const finish = (c: string) => {
    const nx = [c.toUpperCase(), ...recent.filter((x) => x.toUpperCase() !== c.toUpperCase())].slice(0, 16)
    setRecent(nx)
    try { localStorage.setItem('cam_recent_colors', JSON.stringify(nx)) } catch { /* ignore */ }
    onSet(c)
  }
  const grab = (ref: React.RefObject<HTMLDivElement | null>, fn: (x: number, y: number) => [number, number, number]) => (e: React.PointerEvent) => {
    const el = ref.current
    if (!el) return
    e.preventDefault()
    el.setPointerCapture(e.pointerId)
    drag.current = true
    const move = (ev: { clientX: number; clientY: number }) => {
      const r = el.getBoundingClientRect()
      const x = Math.min(1, Math.max(0, (ev.clientX - r.left) / r.width))
      const y = Math.min(1, Math.max(0, (ev.clientY - r.top) / r.height))
      const nx = fn(x, y)
      setHsv(nx)
      const c = hsvToHex(nx[0], nx[1], nx[2])
      setHexT(c)
      live(c)
      return c
    }
    move(e)
    const onMove = (ev: PointerEvent) => { move(ev) }
    const onUp = (ev: PointerEvent) => {
      const c = move(ev)
      drag.current = false
      el.removeEventListener('pointermove', onMove)
      el.removeEventListener('pointerup', onUp)
      finish(c)
    }
    el.addEventListener('pointermove', onMove)
    el.addEventListener('pointerup', onUp)
  }
  const pal = Array.from(new Set(recent.map((c) => c.toUpperCase()))).slice(0, 16)
  return (
    <div className="mt-4" ref={rootRef}>
      <p className="text-[11px] font-semibold uppercase tracking-wider text-ink-soft">{label}</p>
      <button type="button" onClick={() => setOpen(!open)} className="mt-2 flex w-full items-center justify-between rounded-xl border border-line bg-white px-3 py-2 text-left text-sm text-ink">
        <span className="flex items-center gap-2">
          <span className="h-5 w-5 rounded-full border border-black/15" style={{ background: shown ?? 'repeating-conic-gradient(#ddd 0 25%, #fff 0 50%) 50% / 8px 8px' }} />
          {ok ? (value as string).toUpperCase() : shown ? shown.toUpperCase() : ''}
        </span>
        <span className="text-xs text-ink-soft">{open ? 'Close' : 'Change'}</span>
      </button>
      {open && (
        <div className="mt-2 rounded-2xl border border-line bg-white p-3">
          <div className="flex flex-wrap gap-2" style={{ display: pal.length ? undefined : 'none' }}>
            {pal.map((c) => (
              <button key={c} type="button" aria-label={c} onClick={() => { setHsv(hexToHsv(c)); setHexT(c); onLive?.(c); finish(c) }} className={'rounded-full border border-line transition hover:scale-105 ' + (String(value ?? '').toUpperCase() === c ? 'ring-2 ring-twilight ring-offset-1' : '')} style={{ background: c, width: 26, height: 26, flex: 'none' }} />
            ))}
          </div>
          <div ref={svRef} onPointerDown={grab(svRef, (x, y) => [hsv[0], x, 1 - y])} className="relative mt-3 h-36 w-full cursor-crosshair touch-none rounded-xl" style={{ background: 'linear-gradient(to top,#000,rgba(0,0,0,0)),linear-gradient(to right,#fff,hsl(' + hsv[0] + ',100%,50%))' }}>
            <div className="pointer-events-none absolute h-5 w-5 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-white shadow" style={{ left: hsv[1] * 100 + '%', top: (1 - hsv[2]) * 100 + '%', background: hex }} />
          </div>
          <div ref={hueRef} onPointerDown={grab(hueRef, (x) => [x * 359.9, hsv[1], hsv[2]])} className="relative mt-3 h-4 w-full cursor-pointer touch-none rounded-full" style={{ background: 'linear-gradient(to right,#f00,#ff0,#0f0,#0ff,#00f,#f0f,#f00)' }}>
            <div className="pointer-events-none absolute top-1/2 h-5 w-5 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-white shadow" style={{ left: (hsv[0] / 360) * 100 + '%', background: 'hsl(' + hsv[0] + ',100%,50%)' }} />
          </div>
          <input value={hexT} onChange={(e) => { const v = e.target.value.trim(); setHexT(v); const w = v.startsWith('#') ? v : '#' + v; if (/^#[0-9a-fA-F]{6}$/.test(w)) { setHsv(hexToHsv(w)); live(w.toUpperCase()) } }} onBlur={() => { const w = hexT.startsWith('#') ? hexT : '#' + hexT; if (/^#[0-9a-fA-F]{6}$/.test(w)) finish(w.toUpperCase()) }} onKeyDown={(e) => { if (e.key === 'Enter') (e.target as HTMLInputElement).blur() }} maxLength={7} placeholder="#hex" className="mt-3 w-full rounded-xl border border-line bg-white px-3 py-2 font-fraunces text-sm uppercase text-ink outline-none focus:border-twilight" />
          <div className="mt-3 flex items-center justify-between">
            <button type="button" onClick={() => setOpen(false)} className="text-xs font-semibold tracking-[0.2em] text-twilight">DONE</button>
            {onReset && <button type="button" onClick={onReset} className="text-xs font-medium text-ink underline">Reset</button>}
          </div>
        </div>
      )}
    </div>
  )
}

function SliderRow({ label, value, min, max, step, unit, onLive, onDone }: { label: string; value: number; min: number; max: number; step: number; unit: string; onLive?: (v: number) => void; onDone: (v: number) => void }) {
  const [v, setV] = useState(value)
  const raf = useRef(0)
  const last = useRef(value)
  useEffect(() => { setV(value); last.current = value }, [value])
  const change = (n: number) => {
    setV(n)
    last.current = n
    if (onLive && !raf.current) raf.current = requestAnimationFrame(() => { raf.current = 0; onLive(last.current) })
  }
  return (
    <div className="mt-4">
      <div className="flex items-center justify-between">
        <p className="text-[11px] font-semibold uppercase tracking-wider text-ink-soft">{label}</p>
        <span className="text-xs text-ink-soft">{unit === 'x' ? v.toFixed(2) + 'x' : Math.round(v) + unit}</span>
      </div>
      <input type="range" min={min} max={max} step={step} value={v} onChange={(e) => change(Number(e.target.value))} onPointerUp={() => onDone(last.current)} onKeyUp={() => onDone(last.current)} className="mt-2 w-full accent-twilight" />
    </div>
  )
}
const rgbHex = (c: string) => { const m = c.match(/\d+/g); if (!m || m.length < 3) return '#2A1F24'; return '#' + m.slice(0, 3).map((x) => Number(x).toString(16).padStart(2, '0')).join('').toUpperCase() }

function Mock({ k, bg, tx }: { k: string; bg: string; tx: string }) {
  const dark = k === 'moody'
  const a = dark ? '#3a3340' : '#dcc7b5'
  const b = dark ? '#221e27' : '#b99d89'
  const L = (x: number, y: number, w: number, o = 0.8, h = 3, f = tx) => <rect x={x} y={y} width={w} height={h} rx={1.5} fill={f} opacity={o} />
  const nav = (
    <g>
      {L(10, 6, 24, 0.9)}
      {L(100, 6.5, 12, 0.4, 2)}{L(116, 6.5, 12, 0.4, 2)}{L(132, 6.5, 12, 0.4, 2)}
    </g>
  )
  const id = 'g' + k
  return (
    <svg viewBox="0 0 160 100" className="block w-full" role="img" aria-label={k}>
      <defs><linearGradient id={id} x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor={a} /><stop offset="1" stopColor={b} /></linearGradient></defs>
      <rect width="160" height="100" fill={bg} />
      {nav}
      {k === 'airy' && (<g>{L(52, 34, 56, 0.85, 4)}{L(64, 44, 32, 0.35, 2)}<rect x="66" y="52" width="28" height="8" fill={tx} />{<rect x="30" y="68" width="100" height="26" fill={`url(#${id})`} />}</g>)}
      {k === 'classic' && (<g><rect x="0" y="16" width="160" height="84" fill={`url(#${id})`} />{L(48, 48, 64, 0.95, 5, '#fff')}{L(60, 58, 40, 0.7, 2, '#fff')}<rect x="66" y="68" width="28" height="8" fill="none" stroke="#fff" strokeWidth="1" /></g>)}
      {k === 'romantic' && (<g><rect x="22" y="18" width="116" height="66" fill="none" stroke={tx} strokeWidth="0.8" opacity="0.5" /><rect x="27" y="23" width="106" height="56" fill={`url(#${id})`} />{L(56, 90, 48, 0.8, 3)}</g>)}
      {k === 'bold' && (<g>{L(10, 20, 140, 1, 10)}{L(10, 33, 96, 1, 10)}<rect x="10" y="50" width="140" height="44" fill={`url(#${id})`} /></g>)}
      {k === 'moody' && (<g><rect x="0" y="16" width="160" height="84" fill={`url(#${id})`} />{L(14, 64, 76, 0.95, 5)}{L(14, 74, 44, 0.45, 2)}<rect x="14" y="82" width="28" height="8" fill={tx} /></g>)}
      {k === 'mosaic' && (<g>{L(10, 17, 50, 0.85, 4)}<rect x="10" y="26" width="46" height="36" fill={`url(#${id})`} /><rect x="60" y="26" width="40" height="22" fill={`url(#${id})`} opacity="0.8" /><rect x="104" y="26" width="46" height="36" fill={`url(#${id})`} opacity="0.9" /><rect x="60" y="52" width="40" height="40" fill={`url(#${id})`} opacity="0.7" /><rect x="10" y="66" width="46" height="26" fill={`url(#${id})`} opacity="0.85" /><rect x="104" y="66" width="46" height="26" fill={`url(#${id})`} opacity="0.75" /></g>)}
      {k === 'clean' && (<g>{L(12, 36, 56, 0.85, 5)}{L(12, 46, 40, 0.35, 2)}<rect x="12" y="56" width="28" height="8" fill={tx} /><rect x="84" y="16" width="76" height="84" fill={`url(#${id})`} /></g>)}
    </svg>
  )
}

function FontPick({ label, hint, value, onPick }: { label: string; hint: string; value: string; onPick: (k: string) => void }) {
  const [open, setOpen] = useState(false)
  return (
    <div>
      <p className="text-[11px] font-semibold uppercase tracking-wider text-ink-soft">{label}</p>
      {hint ? <p className="text-xs text-ink-soft">{hint}</p> : null}
      <button type="button" onClick={() => setOpen(!open)} className="mt-2 flex w-full items-center justify-between rounded-xl border border-line bg-white px-3 py-2 text-left text-base text-ink" style={{ fontFamily: fam(value) }}>
        <span>{fname(value)}</span><span className="text-xs text-ink-soft">{open ? '▲' : '▼'}</span>
      </button>
      {open && (
        <div className="mt-2 max-h-52 overflow-y-auto rounded-xl border border-line bg-white">
          {FONT_IDS.map((k) => (
            <button key={k} type="button" onClick={() => { onPick(k); setOpen(false) }} className={'block w-full px-3 py-2 text-left text-base text-ink hover:bg-paper ' + (k === value ? 'bg-paper' : '')} style={{ fontFamily: fam(k) }}>{fname(k)}</button>
          ))}
        </div>
      )}
    </div>
  )
}

const HOME_SECS: [string, string][] = [['explore', 'Explore'], ['portfolio', 'Portfolio'], ['testimonials', 'Testimonials'], ['contact', 'Contact']]

const DESIGN_SECS: [(s: any) => any, string[]][] = [
  [(s) => s.explore?.layout, ['explore']],
  [(s) => s.galSection, ['galsec']],
  [(s) => [s.galindex?.layout, s.galpage?.layout], ['portfolio']],
  [(s) => s.socialDesign, ['social']],
  [(s) => s.faqDesign, ['faq']],
  [(s) => s.contactDesign, ['contact']],
  [(s) => s.testiDesign, ['testimonials']],
  [(s) => s.pricing?.sectionDesign, ['pricesec']],
  [(s) => s.pricing?.pageDesign, ['investment']],
  [(s) => [s.about?.sectionDesign, s.about?.pageDesign], ['about', 'aboutcta']],
  [(s) => s.bookDesign, ['book']],
]

function resetChangedSecs(a: any, b: any) {
  const x = b?.site_settings
  if (!x) return
  const ks = new Set<string>()
  for (const [get, keys] of DESIGN_SECS) {
    const o = JSON.stringify(get(a?.site_settings ?? {}) ?? null)
    const n = JSON.stringify(get(x) ?? null)
    if (o !== n) keys.forEach((k) => ks.add(k))
  }
  if (!ks.size) return
  for (const mk of ['boxFx', 'photoFx', 'btnFx']) {
    if (!x[mk]) continue
    const c: Record<string, any> = { ...x[mk] }
    for (const id of Object.keys(c)) {
      const body = id.replace(/^[tf]:/, '')
      if (Array.from(ks).some((k) => body.startsWith(k + ':'))) delete c[id]
    }
    x[mk] = c
  }
  for (const mk of ['secStyle', 'secZoom']) {
    if (!x[mk]) continue
    const c: Record<string, any> = { ...x[mk] }
    ks.forEach((k) => { delete c[k] })
    x[mk] = c
  }
}

// Quick setup: apply one overall look, with every section design matched to it and the home page pre-filled.
export default function CamiDesigner() {
  const ent = useEntitlements()
  const router = useRouter()
  const [form, setForm] = useState<Prof | null>(null)
  const [history, setHistory] = useState<Prof[]>([])
  const [tab, setTab] = useState<Tab>('style')
  const [device, setDevice] = useState<'desktop' | 'tablet' | 'phone'>('desktop')
  const [ig, setIg] = useState('')
  const [fb, setFb] = useState('')
  const [tt, setTt] = useState('')
  const [pin, setPin] = useState('')
  const [styleSel, setStyleSel] = useState<string | null>(null)
  const [typeSel, setTypeSel] = useState<string | null>(null)
  const [ownFonts, setOwnFonts] = useState(false)
  const [role, setRole] = useState<'accent' | 'bg' | 'text'>('accent')
  const [hexIn, setHexIn] = useState('')
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState<string | null>(null)
  const [pick, setPick] = useState<Pick | null>(null)
  const [selSec, setSelSec] = useState<string | null>(null)
  const [leftTab, setLeftTab] = useState<'design' | 'setup'>('design')
  const [slot, setSlot] = useState<{ key: string; idx: number; multi?: boolean } | null>(null)
  const [selPh, setSelPh] = useState<{ key: string; idx: number; multi?: boolean } | null>(null)
  const [selBtn, setSelBtn] = useState<{ id: string; tx: string; text: string; cbg?: string; ccolor?: string } | null>(null)
  const [selBox, setSelBox] = useState<string | null>(null)
  const [selLn, setSelLn] = useState('')
  const [selAr, setSelAr] = useState<string | null>(null)
  const [selKd, setSelKd] = useState('')
  const [selAp, setSelAp] = useState<string | null>(null)
  const [addTab, setAddTab] = useState<'' | 'layers' | 'elements' | 'content'>('')
  useEffect(() => {
    const h = (e: MessageEvent) => { const d: any = e.data; if (d && d.type === 'camrhia-secbg' && e.source === frameRef.current?.contentWindow) setSecCur(typeof d.bg === 'string' ? d.bg : null) }
    window.addEventListener('message', h)
    return () => window.removeEventListener('message', h)
  }, [])
  useEffect(() => {
    if (!selSec) return
    const ask = () => { try { frameRef.current?.contentWindow?.postMessage({ type: 'camrhia-getbg', key: selSec }, '*') } catch {} }
    const ts = [400, 900, 1500, 2300].map((ms) => setTimeout(ask, ms))
    const iv = setInterval(ask, 1500)
    return () => { ts.forEach(clearTimeout); clearInterval(iv) }
  }, [selSec])

  const [layers, setLayers] = useState<{ id: string; kind: string; label: string; hidden: boolean; ad: string }[]>([])
  useEffect(() => {
    if (!selAp) return
    const sp = ((form?.site_settings as any)?.slotPics ?? {}) as Record<string, string>
    if (!sp['addon-' + selAp + ':0']) setSlot({ key: 'addon-' + selAp, idx: 0, multi: true })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selAp])
  const [secCur, setSecCur] = useState<string | null>(null)
  const [secPad, setSecPad] = useState<{ pt: number; pb: number }>({ pt: 0, pb: 0 })
  const [lib, setLib] = useState<{ id: string; storage_path: string; section?: string }[]>([])
  const [libFilter, setLibFilter] = useState<'all' | 'hero' | 'about' | 'testimonials' | 'gallery'>('all')
  const [libBusy, setLibBusy] = useState(false)
  const [ptext, setPtext] = useState('')
  const [phex, setPhex] = useState('')
  const frameRef = useRef<HTMLIFrameElement>(null)
  const accentProbeRef = useRef<HTMLSpanElement>(null)
  const sendAccent = () => {
    const probe = accentProbeRef.current
    if (!probe || !frameRef.current?.contentWindow) return
    const col = getComputedStyle(probe).backgroundColor
    if (col && col !== "rgba(0, 0, 0, 0)" && col !== "transparent") {
      try { frameRef.current.contentWindow.postMessage({ type: "camrhia-accent", color: col }, "*") } catch {}
    }
  }
  const boxRef = useRef<HTMLDivElement>(null)
  const latest = useRef<Prof | null>(null)
  const [msgs, setMsgs] = useState<Msg[]>([{ from: 'cami', text: "Hi, I'm Camri. What should I change?" }])
  const [camBusy, setCamBusy] = useState(false)
  const [tour, setTour] = useState<number | null>(null)
  const TOUR_Q = ["Let's build your site together. First, what feeling do you want?", 'Now pick your colors.', 'Now your lettering.', 'How should your buttons look?', 'Last one. Tell me what you shoot and where, and I will write your headline.']
  const tourPick = async (label: string, fn: (n: any) => void, next: number) => {
    setMsgs((m) => [...m, { from: 'you', text: label }])
    await commit((n) => { n.site_settings = n.site_settings ?? {}; fn(n) })
    setMsgs((m) => [...m, { from: 'cami', text: TOUR_Q[next] }])
    setTour(next)
  }
  const chip = 'rounded-full border border-black/10 bg-white px-3 py-1.5 text-xs text-ink transition hover:border-twilight'

  const [input, setInput] = useState('')
  const chatEnd = useRef<HTMLDivElement>(null)
  const [view, setView] = useState<'pages' | 'design' | 'settings'>('pages')
  const [curPage, setCurPage] = useState('home')
  useEffect(() => { try { const v = sessionStorage.getItem('camrhia-design-page'); if (v && ['home', 'about', 'blog', 'booking', 'galleries', 'gpages', 'bpages'].includes(v)) setCurPage(v) } catch {} }, [])
  useEffect(() => { try { sessionStorage.setItem('camrhia-design-page', curPage) } catch {} }, [curPage])
  useEffect(() => { try { const q = new URLSearchParams(window.location.search); if (q.get('page') === 'gpages') { setCurPage('gpages'); const n = Number(q.get('gp')); if (n >= 0 && n < 12) setGpIdx(n) } } catch {} }, [])
  useEffect(() => {
    const h = async (e: MessageEvent) => {
      if (e.data?.type !== 'camrhia-reorder' || !Array.isArray(e.data.ids)) return
      const sb = supabase
      if (!sb) return
      const ids: string[] = e.data.ids
      await Promise.all(ids.map((id, i) => sb.from('website_photos').update({ sort_order: i }).eq('id', id)))
    }
    window.addEventListener('message', h)
    return () => window.removeEventListener('message', h)
  }, [])
  const [realGals, setRealGals] = useState<{ id: string; title: string }[]>([])
  const [bpIdx, setBpIdx] = useState(0)
  useEffect(() => {
    const h = (e: MessageEvent) => {
      const d: any = e.data
      if (!d || d.type !== 'camrhia-blogopen' || e.source !== frameRef.current?.contentWindow) return
      const arr: any[] = ((((form?.site_settings as any)?.blog?.posts) ?? []) as any[]).filter((p) => p && p.slug && p.title && p.published !== false).sort((a, b) => String(b.date ?? '').localeCompare(String(a.date ?? '')))
      const m = String(d.slug).match(/^sample-(\d+)$/)
      const i = arr.length ? arr.findIndex((p) => p.slug === d.slug) : m ? Number(m[1]) - 1 : -1
      if (i < 0) return
      setBpIdx(i)
      setCurPage('bpages')
    }
    window.addEventListener('message', h)
    return () => window.removeEventListener('message', h)
  }, [form])
  useEffect(() => {
    if (!form || (curPage !== 'blog' && curPage !== 'bpages')) return
    const has = ((((form.site_settings as any)?.blog?.posts) ?? []) as any[]).some((p) => p && p.slug && p.title && p.published !== false)
    if (has) return
    const N = bpCount
    void commit((n: Prof) => {
      const x: any = (n.site_settings = n.site_settings ?? {})
      const b: any = (x.blog = { ...(x.blog ?? {}) })
      b.posts = Array.from({ length: N }, (_, k) => ({ id: 'sample' + k, slug: 'sample-' + (k + 1), title: k === 0 ? samplePost(String((b as any).postDesign ?? '')).title : 'Sample blog post ' + (k + 1), date: '2026-11-' + String(20 - k * 2).padStart(2, '0'), cover: null, excerpt: 'A short preview of what this post is about goes here.', body: samplePost(String((b as any).postDesign ?? '')).body, published: true }))
    })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [curPage, form])
  useEffect(() => { const h = (e: MessageEvent) => { if (e.data?.type === 'camrhia-galleries' && Array.isArray(e.data.list)) setRealGals(e.data.list) }; window.addEventListener('message', h); return () => window.removeEventListener('message', h) }, [])
  const [gpIdx, setGpIdx] = useState(0)
  const [showSet, setShowSet] = useState(false)
  const [confirmRestart, setConfirmRestart] = useState(false)
  const [sub, setSub] = useState<Tab | null>(null)
  const [camiOpen, setCamiOpen] = useState(false)
  const [dirty, setDirty] = useState(false)
  const [pubMsg, setPubMsg] = useState('')
  const [full, setFull] = useState(false)
  const [setupSkipped, setSetupSkipped] = useState(false)
  const [setupFinished, setSetupFinished] = useState(false)
  const [review, setReview] = useState(false)
  const [fullWalk, setFullWalk] = useState(false)
  const [redo, setRedo] = useState<Prof[]>([])
  const [published, setPublished] = useState<Prof | null>(null)
  const [saveState, setSaveState] = useState<'idle' | 'saving' | 'saved' | 'error'>('idle')
  const [confirmDiscard, setConfirmDiscard] = useState(false)
  const [pubCheck, setPubCheck] = useState<string[] | null>(null)
  const [panelOpen, setPanelOpen] = useState(true)
  const [styleOpen, setStyleOpen] = useState(false)
  const [railTab, setRailTab] = useState<'pages' | 'design' | 'settings'>('pages')
  const [layoutPickerFor, setLayoutPickerFor] = useState<string | null>(null)
  const [addAt, setAddAt] = useState<{ index: number; afterKey: string | null } | null>(null)
  const [chatOpen, setChatOpen] = useState(false)
  const [dragSecIdx, setDragSecIdx] = useState<number | null>(null)
  const [dragOverIdx, setDragOverIdx] = useState<number | null>(null)
  const [boxSize, setBoxSize] = useState<{ w: number; h: number }>({ w: 960, h: 720 })
  const [toast, setToast] = useState<{ msg: string; canUndo?: boolean } | null>(null)
  const [copiedLink, setCopiedLink] = useState(false)
  const toastTimer = useRef<number | null>(null)
  const showToast = (msg: string, canUndo = false) => {
    if (toastTimer.current) window.clearTimeout(toastTimer.current)
    setToast({ msg, canUndo })
    toastTimer.current = window.setTimeout(() => setToast(null), 4200)
  }
  const saveSeq = useRef(0)
  const saveChain = useRef<Promise<void>>(Promise.resolve())
  useEffect(() => {
    try {
      if (setupFinished) { ['camriReview', 'camriStep', 'camriDraft', 'camriStep2', 'camriDraft2', 'camriDsStep', 'camriArrCur'].forEach((k) => window.localStorage.removeItem(k)) }
      else window.localStorage.removeItem('camriReview')
    } catch {}
  }, [review, setupFinished])
  const [setupForce] = useState(() => typeof window !== 'undefined' && window.location.search.includes('setup=1'))
  const commitRef = useRef<((fn: (n: Prof) => void) => Promise<void>) | null>(null)

  useEffect(() => {
    async function load() {
      const sb = supabase
      if (!sb) { router.push('/login'); return }
      const { data: sess } = await sb.auth.getSession()
      if (!sess.session) { router.push('/login'); return }
      const { data, error } = await sb.from('profiles').select(COLS + ', site_draft').eq('id', sess.session.user.id).single()
      if (error) { setErr(error.message.includes('site_draft') ? 'Run the website draft SQL in Supabase first.' : error.message); return }
      const raw = data as unknown as Prof & { site_draft?: Partial<Prof> | null }
      const dr = raw.site_draft
      const p = (dr ? { ...raw, ...dr } : raw) as Prof
      latest.current = p
      setPublished(raw as Prof)
      setDirty(!!dr)
      setForm(p)
      setIg(p.instagram_url ?? ''); setFb(p.facebook_url ?? ''); setTt(p.tiktok_url ?? ''); setPin(p.pinterest_url ?? '')
    }
    load()
  }, [router])

  useEffect(() => { chatEnd.current?.scrollIntoView({ behavior: 'smooth' }) }, [msgs, tab])

  const [frameBusy, setFrameBusy] = useState(true)
  useEffect(() => {
    setFrameBusy(true)
    const bt = setTimeout(() => setFrameBusy(false), 5000)
    setPick(null); setSelPh(null); setSelBtn(null); setSelBox(null); setSelAp(null); setSelAr(null); setSecCur(null); setLayoutPickerFor(null); setAddAt(null)
    setSelSec(null)
    try { frameRef.current?.contentWindow?.postMessage({ type: 'camrhia-pick-clear' }, '*') } catch {}
    return () => clearTimeout(bt)
  }, [curPage])
  useEffect(() => {
    const el = boxRef.current
    if (!el || typeof ResizeObserver === 'undefined') return
    const update = () => setBoxSize({ w: el.clientWidth || 960, h: el.clientHeight || 720 })
    update()
    const ro = new ResizeObserver(update)
    ro.observe(el)
    return () => ro.disconnect()
  }, [full])
  useEffect(() => {
    try { frameRef.current?.contentWindow?.postMessage({ type: 'camrhia-sel-sec', key: selSec }, '*') } catch {}
  }, [selSec])
  useEffect(() => {
    sendAccent()
    const mo = new MutationObserver(() => sendAccent())
    mo.observe(document.documentElement, { attributes: true, attributeFilter: ['style', 'class'] })
    return () => mo.disconnect()
  }, [full])
  useEffect(() => {
    if (!pick) { try { frameRef.current?.contentWindow?.postMessage({ type: 'camrhia-pick-clear' }, '*') } catch {} }
  }, [pick])
  useEffect(() => {
    if (addTab !== 'layers' || !selSec) return
    const ask = () => { try { frameRef.current?.contentWindow?.postMessage({ type: 'camrhia-layers-req', key: selSec }, '*') } catch { /* ignore */ } }
    ask()
    const t = setInterval(ask, 1500)
    return () => clearInterval(t)
  }, [addTab, selSec])

  useEffect(() => {
    function onMsg(e: MessageEvent) {
      const d = e.data
      if (d && d.type === 'camrhia-layers' && e.source === frameRef.current?.contentWindow) { setLayers(Array.isArray(d.list) ? d.list : []); return }
      if (d && d.type === 'camrhia-preview-ready' && e.source === frameRef.current?.contentWindow) { if (latest.current) pushPatch(latest.current); sendAccent(); return }
      if (d && d.type === 'camrhia-section' && typeof d.pt === 'number' && e.source === frameRef.current?.contentWindow) setSecPad({ pt: Number(d.pt) || 0, pb: Number(d.pb) || 0 })
      if (d && d.type === 'camrhia-section' && d.action === 'select' && e.source === frameRef.current?.contentWindow) { setPick(null); setSelPh(null); setSelBtn(null); setLayoutPickerFor(null); setSecCur(typeof d.bg === 'string' ? d.bg : null); setSelSec(String(d.key)); setRailTab('pages'); setLeftTab('design'); return }
      if (d && d.type === 'camrhia-section' && d.action === 'layout' && e.source === frameRef.current?.contentWindow) { setPick(null); setSelPh(null); setSelBtn(null); setSecCur(typeof d.bg === 'string' ? d.bg : null); const k = String(d.key); setSelSec(k); setLayoutPickerFor(k); setRailTab('pages'); setLeftTab('design'); return }
      if (d && d.type === 'camrhia-section' && d.action === 'add-at' && e.source === frameRef.current?.contentWindow) { setAddAt({ index: Number(d.index) || 0, afterKey: d.afterKey ? String(d.afterKey) : null }); return }
      if (d && d.type === 'camrhia-section' && d.action === 'empty-action' && e.source === frameRef.current?.contentWindow) {
        const tgt = String(d.target ?? '')
        if (tgt === 'social') { setRailTab('settings'); return }
        if (tgt === 'pricing') { router.push('/portfolio/packages'); return }
        if (tgt === 'reviews') { router.push('/portfolio/testimonials'); return }
        if (tgt === 'faq') { router.push('/faq'); return }
        if (tgt === 'galleries') { router.push('/website/galleries'); return }
        if (tgt === 'custom-text' && d.key) {
          const ck = String(d.key)
          void commitRef.current?.((n) => {
            const x = (n.site_settings = n.site_settings ?? {})
            const arr: any[] = Array.isArray(x.customs) ? [...x.customs] : []
            const idx = arr.findIndex((c) => c && c.id === ck)
            if (idx >= 0) arr[idx] = { ...arr[idx], canvas: buildPresetCanvas('text') }
            x.customs = arr
          })
          return
        }
        return
      }
      if (d && d.type === 'camrhia-section' && d.action === 'duplicate' && e.source === frameRef.current?.contentWindow) {
        const origKey = String(d.key ?? '')
        if (!origKey) return
        void commitRef.current?.((n) => {
          const x = (n.site_settings = n.site_settings ?? {})
          const arr: any[] = Array.isArray(x.customs) ? [...x.customs] : []
          const found = arr.find((c) => c && c.id === origKey)
          const nid = 'c' + Date.now().toString(36) + Math.random().toString(36).slice(2, 5)
          const pg: string = found ? found.page : (curPage === 'about' || curPage === 'galleries' ? curPage : 'home')
          const clonedCanvas = found ? JSON.parse(JSON.stringify(found.canvas ?? {})) : buildPresetCanvas('split')
          arr.push({ id: nid, page: pg, canvas: clonedCanvas })
          x.customs = arr
          const st: any = structureOf(n as any)
          const list: string[] = pg === 'about' ? [...st.about] : pg === 'galleries' ? [...st.galleries] : [...st.home]
          const at = list.indexOf(origKey)
          list.splice(at >= 0 ? at + 1 : list.length, 0, nid)
          if (pg === 'about') st.about = list; else if (pg === 'galleries') st.galleries = list; else st.home = list
          x.structure = st
        })
        showToast('Section copied below', true)
        return
      }
      if (d && d.type === 'camrhia-section' && d.action === 'delete' && e.source === frameRef.current?.contentWindow) {
        const dk = String(d.key ?? '')
        if (!dk) return
        void commitRef.current?.((n) => {
          const x = (n.site_settings = n.site_settings ?? {})
          x.customs = (Array.isArray(x.customs) ? x.customs : []).filter((c: any) => c && c.id !== dk)
          const st: any = structureOf(n as any)
          st.home = st.home.filter((q: string) => q !== dk)
          st.about = st.about.filter((q: string) => q !== dk)
          st.galleries = st.galleries.filter((q: string) => q !== dk)
          x.structure = st
        })
        setSelSec((prev) => (prev === dk ? null : prev))
        showToast('Section removed', true)
        return
      }
      if (d && d.type === 'camrhia-section' && d.action === 'box' && e.source === frameRef.current?.contentWindow) { setSelBox(d.id ? String(d.id) : null); setSelLn(d.ln ? String(d.ln) : ''); setSelAr(d.ar ? String(d.ar) : null); setSelKd(d.kd ? String(d.kd) : ''); setSelAp(d.ap ? String(d.ap) : null); if (d.ap) { setPick(null); setSelBtn(null); setSelPh(null) } return }
      if (d && d.type === 'camrhia-section' && d.action === 'button' && e.source === frameRef.current?.contentWindow) { setPick(null); setSelPh(null); setSelSec(String(d.sec)); setSelBtn({ id: String(d.id), tx: String(d.tx ?? ''), text: String(d.text ?? ''), cbg: typeof d.cbg === 'string' ? d.cbg : '', ccolor: typeof d.ccolor === 'string' ? d.ccolor : '' }); setLeftTab('design'); return }
      if (d && d.type === 'camrhia-section' && d.action === 'photo' && e.source === frameRef.current?.contentWindow) { setPick(null); setSelBtn(null); setSelSec(String(d.key)); setSecCur(typeof d.bg === 'string' ? d.bg : null); setSelPh({ key: String(d.key), idx: Number(d.idx) || 0, multi: !!d.multi }); setLeftTab('design'); if (d.open) setSlot({ key: String(d.key), idx: Number(d.idx) || 0, multi: !!d.multi }); return }
      if (d && d.type === 'camrhia-section' && e.source === frameRef.current?.contentWindow) {
        commitRef.current?.((n) => {
          const s = (n.site_settings = n.site_settings ?? {})
          if (d.action === 'deladdon') { s.addons = (Array.isArray(s.addons) ? s.addons : []).filter((a: any) => a && a.id !== d.id); return }
          if (d.action === 'boxfx') {
            const bf: Record<string, any> = { ...(s.boxFx ?? {}) }
            bf[d.id] = { ...(bf[d.id]?.z ? { z: bf[d.id].z } : {}), ...(bf[d.id]?.c ? { c: bf[d.id].c } : {}), ...(bf[d.id]?.th ? { th: bf[d.id].th } : {}), x: Number(d.x), y: Number(d.y), s: Number(d.s), ...(Number(d.w) > 0 ? { w: Number(d.w) } : {}), ...(Number(d.v) > 0 ? { v: Number(d.v) } : {}), ...(Math.abs(Number(d.r)) > 0.05 ? { r: Number(d.r) } : {}), ...(d.h ? { h: 1 } : {}) }
            s.boxFx = bf
            return
          }
          if (d.action === 'boxfxs' && Array.isArray(d.list)) {
            const bf: Record<string, any> = { ...(s.boxFx ?? {}) }
            for (const q of d.list as any[]) bf[String(q.id)] = { ...(bf[String(q.id)]?.z ? { z: bf[String(q.id)].z } : {}), ...(bf[String(q.id)]?.c ? { c: bf[String(q.id)].c } : {}), ...(bf[String(q.id)]?.th ? { th: bf[String(q.id)].th } : {}), x: Number(q.x), y: Number(q.y), s: Number(q.s), ...(Number(q.w) > 0 ? { w: Number(q.w) } : {}), ...(Number(q.v) > 0 ? { v: Number(q.v) } : {}), ...(Math.abs(Number(q.r)) > 0.05 ? { r: Number(q.r) } : {}), ...(q.h ? { h: 1 } : {}) }
            s.boxFx = bf
            return
          }
          if (d.action === 'groups') {
            s.boxGroups = Array.isArray(d.list) ? d.list : []
            return
          }
          if (d.action === 'photofx') {
            const pf: Record<string, any> = { ...(s.photoFx ?? {}) }
            pf[d.id] = { ...(pf[d.id] ?? {}), x: Number(d.x), y: Number(d.y) }
            s.photoFx = pf
            return
          }
          if (d.action === 'scale') {
            const sz: Record<string, number> = { ...(s.secZoom ?? {}) }
            const v = Number(d.s)
            if (!(v > 0.39) || v >= 0.995) delete sz[d.key]; else sz[d.key] = Math.round(v * 1000) / 1000
            s.secZoom = sz
            return
          }
          if (d.action === 'hide') {
            const h: string[] = Array.isArray(s.hiddenSecs) ? s.hiddenSecs : []
            if (!h.includes(d.key)) s.hiddenSecs = [...h, d.key]
            setSelSec((prev) => (prev === d.key ? null : prev))
            showToast('Section hidden', true)
            return
          }
          const ord: string[] = [...(d.order as string[])]
          const from = ord.indexOf(d.key)
          if (from < 0) return
          ord.splice(from, 1)
          ord.splice(Math.max(0, Math.min(ord.length, Number(d.to))), 0, d.key)
          const st: any = s.structure
          if (st && st.v === 1) {
            const re = (L: unknown) => { if (!Array.isArray(L) || !L.includes(d.key)) return null; const nm = ord.filter((k) => L.includes(k)); return [...nm, ...L.filter((k: string) => !nm.includes(k))] }
            const nst: any = { ...st }
            let hit = false
            for (const pg of ['home', 'about', 'galleries', 'book']) { const r2 = re(st[pg]); if (r2) { nst[pg] = r2; hit = true } }
            if (Array.isArray(st.extra)) nst.extra = st.extra.map((e: any) => { const r2 = re(e?.sections); if (r2) { hit = true; return { ...e, sections: r2 } } return e })
            if (hit) { s.structure = nst; return }
          }
          s.order_home = ord.includes('explore') ? ord : ['explore', ...ord]
        })
        return
      }
      if (d && d.type === 'camrhia-text' && e.source === frameRef.current?.contentWindow) {
        commitRef.current?.((n) => { writeInline(n, d) })
        if (d.kind === 'key') { setPick((p) => (p && p.key === d.key ? { ...p, text: String(d.text ?? '') } : p)); setPtext(String(d.text ?? '')) }
        return
      }
      if (d && d.type === 'camrhia-pick-pos' && e.source === frameRef.current?.contentWindow) {
        const f = frameRef.current?.getBoundingClientRect()
        const b = boxRef.current?.getBoundingClientRect()
        if (!f || !b) return
        setPick((prev) => prev ? { ...prev, left: f.left - b.left + (Number(d.x) || 0), top: f.top - b.top + (Number(d.y) || 0), w: Number(d.w) || prev.w, h: Number(d.h) || prev.h } : prev)
        return
      }
      if (!d || d.type !== 'camrhia-pick' || e.source !== frameRef.current?.contentWindow) return
      const f = frameRef.current!.getBoundingClientRect()
      const b = boxRef.current?.getBoundingClientRect()
      if (!b) return
      const left = f.left - b.left + (Number(d.x) || 0)
      const top = f.top - b.top + (Number(d.y) || 0)
      setSelSec(null); setSelPh(null); setSelBtn(null); setLayoutPickerFor(null); setRailTab('pages'); setLeftTab('design'); setPick({ key: d.key, text: d.text ?? '', left, top, w: Number(d.w) || 80, h: Number(d.h) || 28, color: rgbHex(String(d.color ?? '')), size: Number(d.size) || 0, op: Number(d.op) || 1, bold: typeof d.bold === 'boolean' ? d.bold : undefined, italic: typeof d.italic === 'boolean' ? d.italic : undefined, underline: typeof d.underline === 'boolean' ? d.underline : undefined, align: typeof d.align === 'string' ? d.align : undefined, sec: typeof d.sec === 'string' && d.sec ? d.sec : undefined })
      setPtext(d.text ?? '')
      setPhex('')
    }
    window.addEventListener('message', onMsg)
    return () => window.removeEventListener('message', onMsg)
  }, [])

  function pushPatch(p: Prof) {
    latest.current = p
    try {
      frameRef.current?.contentWindow?.postMessage({ type: 'camrhia-preview', patch: { site_template: p.site_template, site_accent: p.site_accent, site_font_pair: p.site_font_pair, site_headline: p.site_headline, site_subhead: p.site_subhead, site_settings: p.site_settings, instagram_url: p.instagram_url, facebook_url: p.facebook_url, tiktok_url: p.tiktok_url, pinterest_url: p.pinterest_url } }, '*')
    } catch { /* ignore */ }
  }

  async function save(next: Prof) {
    const sb = supabase
    if (!sb) return
    pushPatch(next)
    setDirty(true)
    setSaveState('saving')
    const seq = ++saveSeq.current
    const draft = {
      site_template: next.site_template ?? 'editorial',
      site_accent: next.site_accent,
      site_font_pair: next.site_font_pair ?? 'serif',
      site_headline: next.site_headline?.trim() || null,
      site_subhead: next.site_subhead?.trim() || null,
      site_settings: next.site_settings ?? {},
      instagram_url: next.instagram_url,
      facebook_url: next.facebook_url,
      tiktok_url: next.tiktok_url,
      pinterest_url: next.pinterest_url,
    }
    const run = async () => {
      const { error } = await sb.from('profiles').update({ site_draft: draft }).eq('id', next.id)
      if (seq !== saveSeq.current) return
      if (error) { setSaveState('error'); setErr(error.message.includes('site_draft') ? 'Run the website draft SQL in Supabase first.' : error.message); return }
      setErr(null)
      setSaveState('saved')
    }
    saveChain.current = saveChain.current.then(run, run)
    await saveChain.current
  }

  async function publish(skipCheck = false) {
    if (!skipCheck) { const issues = publishIssues(); if (issues.length) { setPubCheck(issues); return } }
    setPubCheck(null)
    if (ent.loading) return
    if (!ent.showcase) { window.location.href = '/upgrade/showcase'; return }
    const sb = supabase
    if (!sb || !form) return
    setBusy(true)
    const live = {
      site_template: form.site_template ?? 'editorial',
      site_accent: form.site_accent,
      site_font_pair: form.site_font_pair ?? 'serif',
      site_headline: form.site_headline?.trim() || null,
      site_subhead: form.site_subhead?.trim() || null,
      site_settings: form.site_settings ?? {},
      instagram_url: ig.trim() || null,
      facebook_url: fb.trim() || null,
      tiktok_url: tt.trim() || null,
      pinterest_url: pin.trim() || null,
    }
    const { error } = await sb.from('profiles').update({ ...live, site_draft: null }).eq('id', form.id)
    setBusy(false)
    if (error) { setErr(error.message); return }
    setErr(null)
    setForm({ ...form, ...live })
    latest.current = { ...(latest.current ?? form), ...live }
    setPublished({ ...(published ?? form), ...live } as Prof)
    setHistory([])
    setRedo([])
    setSaveState('idle')
    setDirty(false)
    setPubMsg('Published. Your site is live.')
    setTimeout(() => setPubMsg(''), 3000)
  }

  async function commit(fn: (n: Prof) => void) {
    const base = latest.current ?? form
    if (!base) return
    const next = clone(base)
    fn(next)
    resetChangedSecs(base, next)
    setHistory((h) => [...h, base])
    setRedo([])
    latest.current = next
    setForm(next)
    await save(next)
  }

  commitRef.current = commit

  function liveEdit(fn: (n: Prof) => void) {
    if (!form) return
    const nx = clone(form)
    fn(nx)
    pushPatch(nx)
  }

  function kitOf(n: Prof) {
    const x = (n.site_settings = n.site_settings ?? {}) as Record<string, any>
    if (!x.kit) x.kit = { done: true, layouts: [], palettes: [], fonts: [], pages: [], extra_pages: '', themes: [] }
    if (!Array.isArray(x.kit.themes)) x.kit.themes = []
    return x.kit as Record<string, any>
  }
  function snapTheme(n: Prof, name: string) {
    const { kit: _k, ...rest } = (n.site_settings ?? {}) as Record<string, any>
    return { name, site_template: n.site_template, site_accent: n.site_accent, site_font_pair: n.site_font_pair, site_headline: n.site_headline, site_subhead: n.site_subhead, settings: JSON.parse(JSON.stringify(rest)) }
  }
  function saveThemeAs(n: Prof, name: string) {
    const k = kitOf(n)
    const snap = snapTheme(n, name)
    const i = k.themes.findIndex((t: any) => t.name === name)
    if (i >= 0) k.themes[i] = snap
    else k.themes.push(snap)
  }
  const resetLook = (x: Record<string, any>) => {
    delete x.custom_css; delete x.custom_js; delete x.calendar; delete x.fonts; delete x.colors; delete x.button
    delete x.el; delete x.btnFx; delete x.boxFx; delete x.boxGroups; delete x.addons; delete x.photoFx; delete x.secStyle; delete x.secZoom; delete x.sizes
    if (x.hero) { for (const k of Object.keys(x.hero)) if (/font|align|overlay|size|color|height|canvas|shape|weight|style|opacity/i.test(k)) delete x.hero[k] }
    if (x.menu) { for (const k of Object.keys(x.menu)) if (k !== 'brand') delete x.menu[k] }
    if (x.text) delete x.text.hero_btn
    if (x.hero) delete x.hero.btn_text
    if (x.slotPics) { const sp: Record<string, string> = { ...x.slotPics }; for (const k of Object.keys(sp)) if (k.startsWith('hero:')) delete sp[k]; x.slotPics = sp }
  }
  function applyKitOps(n: Prof, kc: Record<string, any>) {
    const k = kitOf(n)
    const x = n.site_settings as Record<string, any>
    if (kc.save_theme && !k.themes.some((t: any) => t.name === 'Main')) k.themes.push(snapTheme(n, 'Main'))
    if (kc.role_font) {
      const { role, font } = kc.role_font
      if (role === 'title') { x.fonts = { ...(x.fonts ?? {}), head: font }; x.hero = { ...(x.hero ?? {}), headline_font: font } }
      else if (role === 'subtitle') x.hero = { ...(x.hero ?? {}), subhead_font: font }
      else if (role === 'paragraph') { x.fonts = { ...(x.fonts ?? {}), body: font }; x.hero = { ...(x.hero ?? {}), para_font: font } }
    }
    if (kc.move_section || kc.add_page || kc.remove_page) {
      const stc: any = structureOf(n as any)
      const PG = ['home', 'about', 'galleries']
      const take = (sec: string) => { for (const pg of PG) stc[pg] = stc[pg].filter((q: string) => q !== sec); for (const e of stc.extra) e.sections = e.sections.filter((q: string) => q !== sec) }
      if (kc.add_page && stc.extra.length < 8 && !stc.extra.some((e: any) => e.id === kc.add_page.id)) {
        const secs: string[] = kc.add_page.sections ?? []
        secs.forEach(take)
        stc.extra.push({ id: kc.add_page.id, label: kc.add_page.label, sections: secs })
      }
      if (kc.move_section) {
        const { section, to } = kc.move_section
        take(section)
        if (PG.includes(to)) stc[to].push(section)
        else { const e = stc.extra.find((q: any) => q.id === to); if (e) e.sections.push(section) }
      }
      if (kc.remove_page) stc.extra = stc.extra.filter((e: any) => e.id !== kc.remove_page)
      x.structure = stc
    }
    if (kc.layout) {
      const L: string[] = k.layouts ?? []
      if (L.length) {
        let i = Number(k.layout_idx ?? 0)
        if (kc.layout === 'next') i = (i + 1) % L.length
        else if (kc.layout === 'prev') i = (i - 1 + L.length) % L.length
        else if (L.includes(kc.layout)) i = L.indexOf(kc.layout)
        k.layout_idx = i
        const st = STYLES.find((q) => q.key === L[i])
        if (st) { n.site_template = st.tpl; n.site_font_pair = st.pair; clearFontOverrides(x); resetLook(x); x.look = st.key; applyPalette(n, (st as any).acc ?? n.site_accent ?? '#C98A8D', st.bg, st.text); x.button = { ...(x.button ?? {}), shape: (st as any).shape ?? 'square' } }
      }
    }
    if (kc.button) {
      const { which, text, goes_to } = kc.button
      const key = which === 'closing' ? 'contactBtn' : which === 'gallery' ? 'galBtn' : which === 'about' || which === 'booking' ? 'aboutBtn' : ''
      if (key) {
        const b = { ...(x[key] ?? {}) }
        if (typeof text === 'string' && text.trim()) b.text = text.trim()
        if (typeof goes_to === 'string' && goes_to.trim()) b.link = goes_to.trim() === 'booking' ? '' : goes_to.trim()
        x[key] = b
      }
    }
    if (kc.design) { const dp = DESIGN_PATHS[kc.design.field]; if (dp) setPath(x, dp, String(kc.design.key)) }
    if (kc.palette) { const p = (k.palettes ?? []).find((q: any) => q.name === kc.palette); if (p) applyPalette(n, p.accent, p.bg, p.text) }
    if (kc.fonts) {
      const ts = TYPE_SETS.find((t) => t.key === kc.fonts)
      if (ts) {
        clearFontOverrides(x)
        if (ts.pair) n.site_font_pair = ts.pair
        else { x.fonts = { ...(x.fonts ?? {}), head: ts.head, body: ts.body }; x.hero = { ...(x.hero ?? {}), headline_font: ts.head, para_font: ts.body } }
      }
    }
    if (kc.heading_font) { x.fonts = { ...(x.fonts ?? {}), head: kc.heading_font }; x.hero = { ...(x.hero ?? {}), headline_font: kc.heading_font } }
    if (kc.body_font) { x.fonts = { ...(x.fonts ?? {}), body: kc.body_font }; x.hero = { ...(x.hero ?? {}), para_font: kc.body_font } }
    if (kc.theme) {
      const t = k.themes.find((q: any) => q.name === kc.theme)
      if (t) {
        n.site_template = t.site_template; n.site_accent = t.site_accent; n.site_font_pair = t.site_font_pair; n.site_headline = t.site_headline; n.site_subhead = t.site_subhead
        const prevGalHidden = n.site_settings?.hiddenGalleries; const prevGalCats = n.site_settings?.galCategories;
        n.site_settings = { ...JSON.parse(JSON.stringify(t.settings)), kit: k, ...(Array.isArray(prevGalHidden) ? { hiddenGalleries: prevGalHidden } : {}), ...(prevGalCats && typeof prevGalCats === 'object' ? { galCategories: prevGalCats } : {}) }
      }
    }
  }

  async function undo() {
    const cur = latest.current ?? form
    const prev = history[history.length - 1]
    if (!prev || !cur) return false
    setHistory((h) => h.slice(0, -1))
    setRedo((r) => [...r, cur])
    latest.current = prev
    setForm(prev)
    await save(prev)
    return true
  }

  async function redoLast() {
    const cur = latest.current ?? form
    const nxt = redo[redo.length - 1]
    if (!nxt || !cur) return false
    setRedo((r) => r.slice(0, -1))
    setHistory((h) => [...h, cur])
    latest.current = nxt
    setForm(nxt)
    await save(nxt)
    return true
  }

  // Keyboard undo and redo: Cmd/Ctrl+Z and Shift+Cmd/Ctrl+Z (or Ctrl+Y).
  const undoRef = useRef(undo)
  const redoRef = useRef(redoLast)
  undoRef.current = undo
  redoRef.current = redoLast
  useEffect(() => {
    const h = (e: KeyboardEvent) => {
      if (!(e.metaKey || e.ctrlKey)) return
      const k = e.key.toLowerCase()
      const t = e.target as HTMLElement | null
      if (t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.isContentEditable)) return
      if (k === 'z' && !e.shiftKey) { e.preventDefault(); void undoRef.current() }
      else if ((k === 'z' && e.shiftKey) || k === 'y') { e.preventDefault(); void redoRef.current() }
    }
    window.addEventListener('keydown', h)
    return () => window.removeEventListener('keydown', h)
  }, [])

  // Canvas edits made inside the preview (About, featured galleries, Explore) are saved to the draft.
  useEffect(() => {
    const h = (e: MessageEvent) => {
      const d: any = e.data
      if (!d || d.type !== 'camrhia-canvas' || !d.dev || !d.board) return
      if (e.source !== frameRef.current?.contentWindow) return
      const bid = String(d.boardId ?? 'about')
      void commitRef.current?.((n) => {
        const st: any = (n.site_settings = n.site_settings ?? {})
        if (bid === 'explore') st.explore = { ...(st.explore ?? {}), canvas: { ...((st.explore ?? {}).canvas ?? {}), [d.dev]: d.board } }
        else if (bid === 'featured') st.portfolio = { ...(st.portfolio ?? {}), canvas: { ...((st.portfolio ?? {}).canvas ?? {}), [d.dev]: d.board } }
        else if (bid === 'galleries') st.galindex = { ...(st.galindex ?? {}), canvas: { ...((st.galindex ?? {}).canvas ?? {}), [d.dev]: d.board } }
        else if (bid.startsWith('gal:')) {
          const gid2 = bid.slice(4)
          const gpp = { ...(st.galpage ?? {}) }
          const cvs = { ...(gpp.canvases ?? {}) }
          cvs[gid2] = { ...(cvs[gid2] ?? {}), [d.dev]: d.board }
          gpp.canvases = cvs
          st.galpage = gpp
        } else if (bid === 'hero') st.hero = { ...(st.hero ?? {}), canvas: { ...((st.hero ?? {}).canvas ?? {}), [d.dev]: d.board } }
        else if (bid === 'about') { const a2 = { ...(st.about ?? {}) }; a2.canvas = { ...(a2.canvas ?? {}), [d.dev]: d.board }; st.about = a2 }
        else st.customs = ((st.customs ?? []) as any[]).map((c) => (c.id === bid ? { ...c, canvas: { ...(c.canvas ?? {}), [d.dev]: d.board } } : c))
      })
    }
    window.addEventListener('message', h)
    return () => window.removeEventListener('message', h)
  }, [])

  // Throw away unpublished changes and go back to what is live.
  async function discardDraft() {
    const sb = supabase
    if (!sb || !published || !form) return
    const back = clone(published)
    const { error } = await sb.from('profiles').update({ site_draft: null }).eq('id', form.id)
    if (error) { setErr(error.message); return }
    latest.current = back
    setForm(back)
    pushPatch(back)
    setHistory([])
    setRedo([])
    setDirty(false)
    setSaveState('idle')
    setConfirmDiscard(false)
    setPubMsg('Back to your published site.')
    setTimeout(() => setPubMsg(''), 3000)
  }

  function publishIssues(): string[] {
    const f = latest.current ?? form
    if (!f) return []
    const x: any = f.site_settings ?? {}
    const out: string[] = []
    if (!Array.isArray(x.hero?.photos) || x.hero.photos.length === 0) out.push('Your home page has no main photo yet. Visitors will see a plain background.')
    if (!String(x.menu?.brand ?? '').trim() && !String((f as any).studio_name ?? (f as any).display_name ?? '').trim()) out.push('Your business name is not set, so the menu may show a sample name.')
    if (!String(f.site_headline ?? '').trim()) out.push('Your headline is empty, so a sample headline may show.')
    return out
  }

  async function send(text: string) {
    setCamBusy(true)
    try { await sendInner(text) } finally { setCamBusy(false) }
  }
  async function sendInner(text: string) {
    const t = text.trim()
    if (!t || !form) return
    setMsgs((m) => [...m, { from: 'you', text: t }])
    setInput('')
    if (/^\s*(undo|go back|revert|that was wrong|put it back)\b/i.test(t)) {
      const ok = await undo()
      setMsgs((m) => [...m, { from: 'cami', text: ok ? 'Undone.' : 'Nothing to undo yet.' }])
      return
    }
    if (tour === 4) setTour(null)
    let aiDone = false
    try {
      const sess = (await supabase?.auth.getSession())?.data.session
      const st0 = form.site_settings ?? {}
      const kk = (st0 as any).kit ?? {}
      const kitPayload = { layouts: (kk.layouts ?? []).map((key: string) => ({ key, name: STYLES.find((q) => q.key === key)?.name ?? key })), palettes: (kk.palettes ?? []).map((p: any) => ({ name: p.name })), fonts: (kk.fonts ?? []).map((key: string) => ({ key, name: TYPE_SETS.find((t) => t.key === key)?.name ?? key })), themes: (kk.themes ?? []).map((t: any) => t.name), type: kk.type ?? null }
      let planNote = ''
      let madeImgs: { name: string; edge: string; url: string }[] = []
      if (/christmas|halloween|holiday|valentine|thanksgiving|easter|fourth of july|seasonal|animat|snow|sparkle|confetti|effect|magic|wow|dramatic|glow|twinkl|scene|theme|vibe|season|beach|summer|winter|spring|autumn|tropical|ocean|forest|boho|desert|mountain|sunset|night sky/i.test(t)) {
        try {
          const pr = await fetch('/api/ai/camri-plan', { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${sess?.access_token ?? ''}` }, body: JSON.stringify({ message: t }) })
          const pj = pr.ok ? await pr.json() : null
          const planImgs0 = Array.isArray(pj?.images) ? pj.images : []
          if (pj?.text) {
            await sayTyped(pj.text + (planImgs0.length ? ' Making your decorative pieces now. This takes about 40 seconds.' : ''))
            planNote = '\\n\\n(You already told them this plan out loud and must build it: ' + pj.text + ' Use this fresh angle: ' + pj.twist + '.)'
          }
          const planImgs: { name: string; edge: string; prompt: string }[] = Array.isArray(pj?.images) ? pj.images : []
          if (!pr.ok) setMsgs((m) => [...m, { from: 'cami', text: 'My planning step did not answer (' + pr.status + '), so no pictures were made.' }])
          else if (!planImgs.length) setMsgs((m) => [...m, { from: 'cami', text: 'No picture prompts came back from my plan, so no pictures were made.' }])
          madeImgs = (await Promise.all(planImgs.map(async (im) => {
            try {
              const rr = await fetch('/api/ai/camri-image', { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${sess?.access_token ?? ''}` }, body: JSON.stringify({ name: im.name, prompt: im.prompt, shape: im.name === 'divider' || im.name === 'texture' ? 'wide' : 'square' }) })
              if (!rr.ok) {
                const tx = await rr.text().catch(() => '')
                console.error('camri-image status', rr.status, tx)
                let why = tx
                try { const pj2 = JSON.parse(tx); why = pj2.detail || pj2.error || tx } catch { /* plain text */ }
                setMsgs((m) => [...m, { from: 'cami', text: "I couldn't make the " + im.name + " picture. " + String(why).slice(0, 300) }])
                return null
              }
              const jj = await rr.json()
              return jj?.url ? { ...im, url: jj.url as string } : null
            } catch (e) {
              console.error('camri-image failed', e)
              setMsgs((m) => [...m, { from: 'cami', text: "I couldn't make the " + im.name + ' picture. The connection dropped: ' + String((e as any)?.message ?? e).slice(0, 120) }])
              return null
            }
          }))).filter(Boolean) as { name: string; edge: string; url: string }[]
          if (madeImgs.length) planNote += "\\n\\n(A set of small decorative pieces (a hero corner accent, a divider above each section, a sprig on the cards and a soft texture) was just generated and is already placed by the builder, so do not use any image in your css and do not draw scenery or decorations with emoji or css. Design the look around them: refined, 3 main colors at most, readable text, and a happy medium of decoration, not crowded and not plain.)"
        } catch (e) { console.error('camri-plan failed', e) }
      }
      const res = await fetch('/api/ai/camri-site', { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${sess?.access_token ?? ''}` }, body: JSON.stringify({ message: (tour === 4 ? 'Write my homepage headline and subhead. About me: ' + t : t) + planNote, history: msgs.slice(-10).map((m: any) => ({ from: m.from === 'cami' ? 'cami' : 'me', text: m.text })), site: { template: form.site_template, accent: form.site_accent, font_pair: form.site_font_pair, headline: form.site_headline, subhead: form.site_subhead, bg: st0.colors?.bg, text: st0.colors?.text, buttons: st0.button?.shape, css: st0.custom_css, js: st0.custom_js }, kit: kitPayload, structure: structureOf(form as any), page: curPage, fontList: FONT_IDS.slice(0, 150).map((id) => ({ id, label: fname(id) })) }) })
      if (!res.ok) console.error('camri-site status', res.status, await res.clone().text().catch(() => ''))
      const ai = res.ok ? await res.json() : null
      if (ai?.reply && ai.changes) {
        const ch = ai.changes
        if (madeImgs.length) {
          let extra = ''
          for (const im of madeImgs) {
            if (String(ch.css ?? '').includes(im.url)) continue
            const U = im.url
            if (im.name === 'corner') extra += ' #top{position:relative}#top::after{content:"";position:absolute;left:0;bottom:0;width:min(18vw,230px);aspect-ratio:1/1;background:url(' + U + ') left bottom/contain no-repeat;pointer-events:none;z-index:1}'
            else if (im.name === 'divider') extra += ' section[id]:not(#social)::before{content:"";display:block;height:64px;max-width:900px;margin:0 auto 12px;background:url(' + U + ') center/100% auto no-repeat;pointer-events:none}'
            else if (im.name === 'sprig') extra += ' #explore a{position:relative}#explore a::after{content:"";position:absolute;top:-10px;right:-4px;width:56px;height:56px;background:url(' + U + ') center/contain no-repeat;pointer-events:none}'
            else if (im.name === 'texture') extra += ' #footer{background:url(' + U + ') center/cover!important}'
          }
          if (extra) ch.css = String(typeof ch.css === 'string' ? ch.css : (st0.custom_css ?? '')).replace(/\/\*camri-backdrop\*\/[\s\S]*?\/\*camri-end\*\//g, '') + ' /*camri-backdrop*/' + extra + ' /*camri-end*/'
        }
        const stripDecor = /(remove|delete|get rid|take (it|them|that|those) (off|out|away)|without|no more|hate|stupid|ugly|dont want|don't want|too much)/i.test(t) && /(rose|corner|divider|sprig|texture|picture|art|decor|flower|floral|image)/i.test(t)
        if (stripDecor) ch.css = String(typeof ch.css === 'string' ? ch.css : (st0.custom_css ?? '')).replace(/\/\*camri-backdrop\*\/[\s\S]*?\/\*camri-end\*\//g, '')
        if (!stripDecor && !madeImgs.length && typeof ch.css === 'string' && ch.css && !ch.css.includes('camri-backdrop')) {
          const kept = String(st0.custom_css ?? '').match(/\/\*camri-backdrop\*\/[\s\S]*?\/\*camri-end\*\//)
          if (kept) ch.css += ' ' + kept[0]
        }
        if (Array.isArray(ch.images) && ch.images.length && typeof ch.css === 'string') {
          const made = await Promise.all(ch.images.map(async (im: any) => {
            try {
              const rr = await fetch('/api/ai/camri-image', { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${sess?.access_token ?? ''}` }, body: JSON.stringify({ name: im.name, prompt: im.prompt, shape: im.shape }) })
              if (!rr.ok) { console.error('camri-image status', rr.status, await rr.text().catch(() => '')); return null }
              const jj = await rr.json()
              return jj?.url ? { name: im.name, url: jj.url } : null
            } catch (e) { console.error('camri-image failed', e); return null }
          }))
          for (const d of made) if (d) ch.css = String(ch.css).split('IMG:' + d.name).join(d.url)
        }
        if (ch.style || ch.palette || ch.font_pair || ch.buttons || ch.headline || ch.subhead || typeof ch.css === 'string' || typeof ch.js === 'string' || ch.calendar || ch.kit) {
          await commit((n) => {
            n.site_settings = n.site_settings ?? {}
            if (ch.kit) applyKitOps(n, ch.kit)
            const sty = ch.style ? STYLES.find((x) => x.key === ch.style) : null
            if (sty) { n.site_template = sty.tpl; n.site_font_pair = sty.pair; applyPalette(n, n.site_accent ?? '#C98A8D', sty.bg, sty.text) }
            if (ch.palette) applyPalette(n, ch.palette.accent, ch.palette.bg, ch.palette.text)
            if (ch.font_pair) n.site_font_pair = ch.font_pair
            if (ch.buttons) setButtons(n.site_settings, ch.buttons)
            if (ch.headline) n.site_headline = ch.headline
            if (ch.subhead) n.site_subhead = ch.subhead
            if (typeof ch.css === 'string') { if (ch.css) n.site_settings.custom_css = ch.css; else delete n.site_settings.custom_css }
            if (typeof ch.js === 'string') { if (ch.js) n.site_settings.custom_js = ch.js; else delete n.site_settings.custom_js }
            if (ch.calendar && Object.keys(ch.calendar).length) n.site_settings.calendar = { ...(n.site_settings.calendar ?? {}), ...ch.calendar }
            if (ch.kit?.save_theme) saveThemeAs(n, ch.kit.save_theme)
          })
        }
        sayTyped(ai.reply)
        aiDone = true
        if (ai.next === 'js') {
          try {
            const r2 = await fetch('/api/ai/camri-site', { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${sess?.access_token ?? ''}` }, body: JSON.stringify({ message: '[[JS]] ' + t + planNote, history: [], site: { template: form.site_template, accent: form.site_accent, font_pair: form.site_font_pair, headline: form.site_headline, subhead: form.site_subhead, css: typeof ch.css === 'string' ? ch.css : st0.custom_css, js: st0.custom_js }, kit: kitPayload, structure: structureOf(form as any), page: curPage, fontList: [] }) })
            if (!r2.ok) console.error('camri-site js status', r2.status)
            const ai2 = r2.ok ? await r2.json() : null
            if (typeof ai2?.changes?.js === 'string' && ai2.changes.js) {
              await (commitRef.current ?? commit)((n) => { n.site_settings = n.site_settings ?? {}; n.site_settings.custom_js = ai2.changes.js })
              sayTyped(ai2.reply)
            }
          } catch (e) { console.error('camri-site js step failed', e) }
        }
      }
    } catch (e) { console.error('camri-site failed', e) }
    const r = aiDone ? { changed: false, state: form, reply: '' } : camiSite(t, form)
    if (r.changed) await commit((n) => { n.site_template = r.state.site_template; n.site_accent = r.state.site_accent; n.site_font_pair = r.state.site_font_pair; n.site_headline = r.state.site_headline; n.site_subhead = r.state.site_subhead; n.site_settings = r.state.site_settings })
    if (!aiDone) setMsgs((m) => [...m, { from: 'cami', text: r.reply }])
  }

  // Camri's words appear one at a time, like she is thinking as she builds.
  async function sayTyped(text: string): Promise<void> {
    const full = String(text)
    const words = full.split(' ')
    setMsgs((m) => [...m, { from: 'cami', text: words[0] }])
    await (async () => {
      for (let wi = 2; wi <= words.length; wi++) {
        await new Promise((r) => setTimeout(r, 190))
        const part = words.slice(0, wi).join(' ')
        setMsgs((m) => {
          const k = [...m].reverse().findIndex((x) => x.from === 'cami' && full.startsWith(x.text) && part.startsWith(x.text) && x.text.length >= words[0].length)
          if (k < 0) return m
          const idx = m.length - 1 - k
          const c = [...m]
          c[idx] = { ...c[idx], text: part }
          return c
        })
      }
    })()
  }

  async function loadLib() {
    const sb = supabase
    if (!sb || !form) return
    const [libRes, galRes] = await Promise.all([
      sb.from('website_library').select('id, storage_path, section').eq('photographer_id', form.id).order('created_at', { ascending: false }),
      sb.from('website_photos').select('id, storage_path').eq('photographer_id', form.id).order('sort_order', { ascending: true }).limit(120),
    ])
    const seen = new Set<string>()
    const merged: { id: string; storage_path: string; section?: string }[] = []
    for (const ph of (libRes.data ?? []) as { id: string; storage_path: string; section?: string }[]) {
      if (!ph.storage_path || seen.has(ph.storage_path)) continue
      seen.add(ph.storage_path)
      merged.push({ id: ph.id, storage_path: ph.storage_path, section: ph.section || 'hero' })
    }
    for (const ph of (galRes.data ?? []) as { id: string; storage_path: string }[]) {
      if (!ph.storage_path || seen.has(ph.storage_path)) continue
      seen.add(ph.storage_path)
      merged.push({ id: ph.id, storage_path: ph.storage_path, section: 'gallery' })
    }
    setLib(merged)
  }
  useEffect(() => { if (slot) { setLibFilter('all'); void loadLib() } }, [slot])
  async function addLib(files: FileList | null) {
    const sb = supabase
    if (!files || !form || !sb || !slot) return
    setLibBusy(true)
    try {
      const section = slot.key === 'about' ? 'about' : slot.key === 'testimonials' ? 'testimonials' : 'hero'
      let i = 0
      for (const f of Array.from(files)) {
        const v = await makeVersions(f)
        const path = `${form.id}/lib_${Date.now()}_${i++}.jpg`
        const up = await sb.storage.from('portfolio').upload(path, v.web.blob, { contentType: 'image/jpeg', upsert: true })
        if (up.error) throw up.error
        const ins = await sb.from('website_library').insert({ photographer_id: form.id, storage_path: path, section })
        if (ins.error) { await sb.storage.from('portfolio').remove([path]); throw ins.error }
      }
      await loadLib()
    } catch (e) {
      setErr((e as { message?: string })?.message ?? 'Upload failed.')
    } finally {
      setLibBusy(false)
    }
  }
  function chooseSlot(path: string | null) {
    if (!slot) return
    if (slot.key === 'hero' && !slot.multi) {
      const cur: string[] = [...(form?.site_settings?.hero?.photos ?? [])]
      let next = cur
      if (path === null) next = []
      else if (cur.length === 1 && cur[0] === path) next = []
      else next = [path]
      void commit((n) => { const s = (n.site_settings = n.site_settings ?? {}); s.hero = { ...(s.hero ?? {}), photos: next, slideshow: false } })
      if (path === null) setSlot(null)
      return
    }
    const id = slot.key + ':' + slot.idx
    void commit((n) => { const s = (n.site_settings = n.site_settings ?? {}); const sp: Record<string, string> = { ...(s.slotPics ?? {}) }; if (path) sp[id] = path; else delete sp[id]; s.slotPics = sp })
    setSlot(null)
  }
  async function addPhotos(files: FileList | null) {
    const sb = supabase
    if (!files || !form || !sb) return
    setBusy(true)
    try {
      const cur: string[] = [...(form.site_settings?.hero?.photos ?? [])]
      for (const f of Array.from(files)) {
        cur.length = 0
        const v = await makeVersions(f)
        const path = `${form.id}/hero_${Date.now()}_${cur.length}.jpg`
        const up = await sb.storage.from('portfolio').upload(path, v.web.blob, { contentType: 'image/jpeg', upsert: true })
        if (up.error) throw up.error
        cur.push(path)
      }
      await commit((n) => { const s = (n.site_settings = n.site_settings ?? {}); s.hero = { ...(s.hero ?? {}), photos: cur, slideshow: false } })
    } catch (e) {
      setErr((e as { message?: string })?.message ?? 'Upload failed.')
    } finally {
      setBusy(false)
    }
  }
  async function removePhoto(path: string) {
    await commit((n) => { const s = (n.site_settings = n.site_settings ?? {}); const l = ((s.hero?.photos ?? []) as string[]).filter((p) => p !== path); s.hero = { ...(s.hero ?? {}), photos: l, slideshow: l.length > 1 } })
  }

  async function saveSocial() {
    if (!form) return
    const patch = { instagram_url: ig.trim() || null, facebook_url: fb.trim() || null, tiktok_url: tt.trim() || null, pinterest_url: pin.trim() || null }
    const next = { ...form, ...patch }
    setHistory((h) => [...h, form])
    setForm(next)
    await save(next)
  }

  if (!form) return <p className="text-sm text-ink-soft">{err ?? 'Loading…'}</p>

function applyQuickLookInner(clearFontOverrides: (x: any) => void, resetLook: (x: any) => void, n: Prof, key: string) {
  const sty = STYLES.find((st) => st.key === key)
  if (!sty) return
  const x: any = (n.site_settings = n.site_settings ?? {})
  n.site_template = sty.tpl
  n.site_font_pair = sty.pair
  clearFontOverrides(x)
  resetLook(x)
  x.look = key
  applyPalette(n, (sty as any).acc ?? n.site_accent ?? '#C98A8D', sty.bg, sty.text)
  x.button = { ...(x.button ?? {}), shape: (sty as any).shape ?? 'square' }
  const designs = camriPick(key, STYLES as any)
  const base: any = { v: 1, home: [], about: [], galleries: [], extra: [], off: ['galleries', 'about'] }
  const st: any = withModes(base, designs)
  // Pre-fill the home page in the recommended order, using only sections that are turned on.
  const on = (k: string) => {
    if (k === 'galsec') return designs.galleries_mode !== 'none' && designs.galleries_mode !== 'page'
    if (k === 'about') return designs.about_mode === 'section' || designs.about_mode === 'both'
    if (k === 'investment' || k === 'pricesec') return designs.pricing_mode !== 'none'
    return designs[k + '_mode'] !== 'none'
  }
  const wanted = ['explore', 'about', 'galsec', 'testimonials', 'investment', 'faq', 'social', 'contact']
  const home: string[] = []
  for (const k of wanted) {
    const real = k === 'investment' && designs.pricing_mode === 'both' ? 'pricesec' : k
    if (on(k) && !home.includes(real)) home.push(real)
  }
  for (const k of st.home as string[]) if (!home.includes(k) && k !== 'explore') home.push(k)
  st.home = home
  if (!st.off.includes('galleries') && !st.galleries.includes('portfolio')) st.galleries.unshift('portfolio')
  if (!st.off.includes('about') && !st.about.includes('about')) st.about.unshift('about')
  x.structure = st
  if (designs.nav) x.explore = { ...(x.explore ?? {}), layout: designs.nav }
  if (designs.galleries) x.galindex = { ...(x.galindex ?? {}), layout: designs.galleries }
  if (designs.photos) x.galpage = { ...(x.galpage ?? {}), layout: designs.photos }
  if (designs.social) x.socialDesign = designs.social
  if (designs.faq) x.faqDesign = designs.faq
  if (designs.contact) x.contactDesign = designs.contact
  if (designs.testimonials) x.testiDesign = designs.testimonials
  if (designs.pricing_page) x.pricing = { ...(x.pricing ?? {}), pageDesign: designs.pricing_page }
  if (designs.pricing_section) x.pricing = { ...(x.pricing ?? {}), sectionDesign: designs.pricing_section }
  if (designs.book) x.bookDesign = designs.book
  if (designs.galleries_section) x.galSection = designs.galleries_section
  if (designs.about_page || designs.about_section) x.about = { ...(x.about ?? {}), ...(designs.about_page ? { pageDesign: designs.about_page } : {}), ...(designs.about_section ? { sectionDesign: designs.about_section } : {}) }
  // Remember each section's design so the editor's "Your setup" tab can swap it.
  const nameOf: Record<string, Record<string, string>> = {}
  for (const p of Object.values(PICKERS())) { const m = (nameOf[p.field] = nameOf[p.field] ?? {}); p.items.forEach((it) => { m[it.key] = it.name }) }
  const designAlts: Record<string, { label: string; items: { key: string; name: string }[] }> = {}
  for (const f of Object.keys(nameOf)) if (designs[f]) designAlts[f] = { label: f, items: [{ key: designs[f], name: nameOf[f][designs[f]] ?? designs[f] }] }
  const pagesOut = ['home', 'book', ...(st.off.includes('galleries') ? [] : ['galleries']), ...(st.off.includes('about') ? [] : ['about'])]
  const prevKit: any = x.kit ?? {}
  x.kit = { ...prevKit, done: false, layouts: [key], palettes: [{ name: sty.name, accent: (sty as any).acc ?? '#C98A8D', bg: sty.bg, text: sty.text }], fonts: [], type: prevKit.type ?? { title: [], subtitle: [], paragraph: [] }, designAlts, pages: pagesOut, extra_pages: '', themes: prevKit.themes ?? [] }
}

function applyQuickPatch(n: Prof, pt: QuickPatch) {
  const x: any = (n.site_settings = n.site_settings ?? {})
  if (pt.heroPhotos) x.hero = { ...(x.hero ?? {}), photos: pt.heroPhotos, slideshow: pt.heroPhotos.length > 1 }
  if (pt.brand !== undefined) x.menu = { ...(x.menu ?? {}), brand: pt.brand }
  if (pt.headline !== undefined) n.site_headline = pt.headline || null
  if (pt.subhead !== undefined) n.site_subhead = pt.subhead || null
}

  const applyQuickLook = (n: Prof, key: string) => applyQuickLookInner(clearFontOverrides, resetLook, n, key)

  const kitDone = !!(form.site_settings as any)?.kit?.done
  const siteEmpty = !form.site_headline && Object.keys(form.site_settings ?? {}).length === 0
  if (!setupFinished && (setupForce || review || !kitDone) && !review && !fullWalk && !setupForce) {
    const fx = form as any
    const sset: any = form.site_settings ?? {}
    const studio = String(fx.studio_name ?? fx.display_name ?? '').trim()
    const where = [fx.service_city, fx.service_state].filter(Boolean).join(', ')
    return (
      <QuickSetup
        styles={STYLES}
        uid={form.id}
        token={form.public_token}
        previewBase={process.env.NODE_ENV === 'production' ? 'https://sites.camrhia.com' : ''}
        initialLook={typeof sset.look === 'string' ? sset.look : null}
        initialPhotos={Array.isArray(sset.hero?.photos) ? sset.hero.photos : []}
        initialBrand={String(sset.menu?.brand ?? '').trim() || studio}
        initialHeadline={String(form.site_headline ?? '').trim() || studio}
        initialSubhead={String(form.site_subhead ?? '').trim() || (where ? 'Photographer in ' + where : '')}
        onLook={async (key) => { await commit((n) => applyQuickLook(n, key)) }}
        onPatch={async (pt) => { await commit((n) => applyQuickPatch(n, pt)) }}
        onFinish={() => { void commit((n) => { const x: any = (n.site_settings = n.site_settings ?? {}); x.kit = { ...(x.kit ?? {}), done: true } }); setSetupFinished(true) }}
        onOpenWalkthrough={() => setFullWalk(true)}
      />
    )
  }

  if (!setupFinished && (setupForce || review || !kitDone)) {
    return (
      <CamriSetup
        styles={STYLES} palettes={PALETTES} typeSets={TYPE_SETS} pages={PAGES} fam={fam} structure={review ? structureOf(form as any) : { v: 1 as const, home: [], about: [], galleries: [], extra: [], off: [] }}
        links={{ instagram_url: String((form as any).instagram_url ?? ''), facebook_url: String((form as any).facebook_url ?? ''), tiktok_url: String((form as any).tiktok_url ?? ''), pinterest_url: String((form as any).pinterest_url ?? '') }}
        fontList={FONT_IDS.map((id) => ({ id, label: fname(id), family: fam(id), gf: String((FONT_OPTIONS[id] as any)?.gf ?? ''), cat: String((FONT_OPTIONS[id] as any)?.cat ?? (FONT_OPTIONS[id] as any)?.category ?? (FONT_OPTIONS[id] as any)?.kind ?? (FONT_OPTIONS[id] as any)?.group ?? '') }))}
        startStep={review ? 3 : 0}
        onCancel={review ? () => { setReview(false); setSetupFinished(true) } : undefined}
        initial={review ? (() => { const k0: any = (form.site_settings as any)?.kit ?? {}; const w0: any = form.site_settings ?? {}; const d0: Record<string, string> = {}; const put = (k: string, v: any) => { if (typeof v === 'string' && v) d0[k] = v }; put('nav', w0.explore?.layout); put('galleries', w0.galindex?.layout); put('photos', w0.galpage?.layout); if (Array.isArray(w0.galpage?.cards) && w0.galpage.cards.length) d0.galcards = JSON.stringify(w0.galpage.cards); put('social', w0.socialDesign); put('faq', w0.faqDesign); put('contact', w0.contactDesign); put('testimonials', w0.testiDesign); put('pricing_page', w0.pricing?.pageDesign); put('pricing_section', w0.pricing?.sectionDesign); put('book', w0.bookDesign); put('galleries_section', w0.galSection); put('blog_list', w0.blog?.listDesign); put('blog_post', w0.blog?.postDesign); put('about_page', w0.about?.pageDesign); put('about_section', w0.about?.sectionDesign); const da: any = k0.designAlts ?? {}; Object.keys(da).forEach((f) => { const ks = ((da[f]?.items ?? []) as any[]).map((i) => String(i?.key ?? '')).filter(Boolean); if (ks.length) d0[f + '_alts'] = ks.join(',') }); return { designs: d0, layouts: (k0.layouts ?? []) as string[], palettes: ((k0.palettes ?? []) as any[]).map((q) => ({ name: String(q.name), accent: String(q.accent), bg: String(q.bg), text: String(q.text) })), fonts: (k0.fonts ?? []) as string[], type: k0.type ?? undefined } })() : undefined}
        onSkip={() => setSetupSkipped(true)}
        onFinish={async (kit, struct, links, designs) => {
          await commit((n) => {
            const x = (n.site_settings = n.site_settings ?? {})
            x.structure = struct
            if (designs?.nav) x.explore = { ...(x.explore ?? {}), layout: designs.nav }
            if (designs?.galleries) x.galindex = { ...(x.galindex ?? {}), layout: designs.galleries }
            if (designs?.photos) x.galpage = { ...(x.galpage ?? {}), layout: designs.photos }
            if (designs?.galcards) {
              try {
                const cards = (JSON.parse(designs.galcards) as { n: string; d: string }[]).filter((q) => q.n && q.n.trim())
                const byName: Record<string, string> = {}
                cards.forEach((q) => { if (q.d) byName[q.n.trim().toLowerCase()] = q.d })
                x.galpage = { ...(x.galpage ?? {}), byName, cards }
              } catch {}
            }
            if (designs?.social) x.socialDesign = designs.social
            if (designs?.faq) x.faqDesign = designs.faq
            if (designs?.contact) x.contactDesign = designs.contact
            if (designs?.testimonials) x.testiDesign = designs.testimonials
            if (designs?.pricing_page) x.pricing = { ...(x.pricing ?? {}), pageDesign: designs.pricing_page }
            if (designs?.pricing_section) x.pricing = { ...(x.pricing ?? {}), sectionDesign: designs.pricing_section }
            if (designs?.book) x.bookDesign = designs.book
            if (designs?.galleries_section) x.galSection = designs.galleries_section
            if (designs?.blog_list) x.blog = { ...(x.blog ?? {}), listDesign: designs.blog_list }
            if (designs?.blog_post) x.blog = { ...(x.blog ?? {}), postDesign: designs.blog_post }
            if (designs?.about_page || designs?.about_section) x.about = { ...(x.about ?? {}), ...(designs.about_page ? { pageDesign: designs.about_page } : {}), ...(designs.about_section ? { sectionDesign: designs.about_section } : {}) }
            const nn = n as any
            nn.instagram_url = links.instagram_url.trim() || null
            nn.facebook_url = links.facebook_url.trim() || null
            nn.tiktok_url = links.tiktok_url.trim() || null
            nn.pinterest_url = links.pinterest_url.trim() || null
            const prev: any = x.kit ?? null
            const same = (a: any, b: any) => JSON.stringify([a?.accent, a?.bg, a?.text]) === JSON.stringify([b?.accent, b?.bg, b?.text])
            const layoutNew = kit.layouts.length > 0 && (!prev || (prev.layouts?.[0] ?? null) !== kit.layouts[0])
            const palNew = !prev || !same(prev.palettes?.[0], kit.palettes[0])
            const fontNew = !prev || (['title', 'subtitle', 'paragraph'] as const).some((r) => (prev.type?.[r]?.[0] ?? null) !== (kit.type[r][0] ?? null))
            if (layoutNew) {
              const sty = STYLES.find((st) => st.key === kit.layouts[0])
              if (sty) { n.site_template = sty.tpl; n.site_font_pair = sty.pair; clearFontOverrides((n.site_settings = n.site_settings ?? {})); resetLook(n.site_settings); applyPalette(n, (sty as any).acc ?? n.site_accent ?? '#C98A8D', sty.bg, sty.text); const sx = (n.site_settings = n.site_settings ?? {}); sx.button = { ...(sx.button ?? {}), shape: (sty as any).shape ?? 'square' } }
            }
            const pal = kit.palettes[0]
            if (pal) applyPalette(n, pal.accent, pal.bg, pal.text)
            if (fontNew) {
              clearFontOverrides(x)
              const tt = kit.type.title[0]
              const sb = kit.type.subtitle[0]
              const pp = kit.type.paragraph[0]
              if (tt) { x.fonts = { ...(x.fonts ?? {}), head: tt }; x.hero = { ...(x.hero ?? {}), headline_font: tt } }
              if (pp) { x.fonts = { ...(x.fonts ?? {}), body: pp }; x.hero = { ...(x.hero ?? {}), para_font: pp } }
              if (sb) x.hero = { ...(x.hero ?? {}), subhead_font: sb }
            }
            x.kit = prev ? { ...kit, themes: prev.themes ?? [], layout_idx: prev.layout_idx } : kit
          })
          setSetupFinished(true)
        }}
      />
    )
  }


  const photos: string[] = form.site_settings?.hero?.photos ?? []
  const set = form.site_settings ?? {}
  const colors = set.colors ?? {}
  const accent: string = form.site_accent ?? '#C98A8D'
  const bg: string = colors.bg ?? '#FAF7F2'
  const txt: string = colors.text ?? '#2A1F24'
  const curShape: string = set.button?.shape ?? 'square'
  const hidden: string[] = Array.isArray(set.menu?.hidden) ? set.menu.hidden : []
  const pairs = PAIR_PRESETS as unknown as Record<string, { head: string; body: string }>
  const pr = pairs[form.site_font_pair ?? 'serif'] ?? pairs.serif
  const curHead: string = set.fonts?.head ?? pr.head
  const curBody: string = set.fonts?.body ?? pr.body
  const curSub: string = set.hero?.para_font ?? curBody
  const idx = TABS.indexOf(tab)
  const roleVal = role === 'accent' ? accent : role === 'bg' ? bg : txt
  const swatches = role === 'accent' ? ACCENTS : role === 'bg' ? BGS : TEXTS
  const hiddenSecs: string[] = Array.isArray(set.hiddenSecs) ? set.hiddenSecs : []
  const homeKnown = HOME_SECS.map(([k]) => k)
  const homeCustom: string[] = ((set.customs ?? []) as { id: string; page: string }[]).filter((c) => c.page === 'home').map((c) => c.id)
  const savedHome: string[] = Array.isArray(set.order_home) ? set.order_home : []
  const homeFull: string[] = [...savedHome.filter((k) => homeKnown.includes(k) || homeCustom.includes(k)), ...homeKnown.filter((k) => !savedHome.includes(k)), ...homeCustom.filter((k) => !savedHome.includes(k))]
  const homeOrder: string[] = homeFull.filter((k) => homeKnown.includes(k))

  function pickColor(v: string) {
    commit((n) => applyPalette(n, role === 'accent' ? v : n.site_accent ?? accent, role === 'bg' ? v : n.site_settings?.colors?.bg ?? bg, role === 'text' ? v : n.site_settings?.colors?.text ?? txt))
  }
  function moveSec(k: string, dir: number) {
    const i = homeOrder.indexOf(k)
    const j = i + dir
    if (i < 0 || j < 0 || j >= homeOrder.length) return
    const other = homeOrder[j]
    commit((n) => {
      const s = (n.site_settings = n.site_settings ?? {})
      const full = [...homeFull]
      const a = full.indexOf(k)
      const b = full.indexOf(other)
      full[a] = other
      full[b] = k
      s.order_home = full
    })
  }
  function toggleSec(k: string) {
    commit((n) => {
      const s = (n.site_settings = n.site_settings ?? {})
      const h: string[] = Array.isArray(s.hiddenSecs) ? s.hiddenSecs : []
      s.hiddenSecs = h.includes(k) ? h.filter((x) => x !== k) : [...h, k]
    })
  }
  function togglePage(k: string) {
    commit((n) => {
      const s = (n.site_settings = n.site_settings ?? {})
      const h: string[] = Array.isArray(s.menu?.hidden) ? s.menu.hidden : []
      s.menu = { ...(s.menu ?? {}), hidden: h.includes(k) ? h.filter((x) => x !== k) : [...h, k] }
    })
  }
  function clearFontOverrides(s: NonNullable<Prof['site_settings']>) {
    if (s.fonts) { delete s.fonts.head; delete s.fonts.body }
    if (s.hero) { delete s.hero.headline_font; delete s.hero.para_font }
  }
  function setOwn(which: 'head' | 'sub' | 'body', k: string) {
    setTypeSel('own')
    commit((n) => {
      const s = (n.site_settings = n.site_settings ?? {})
      if (which === 'head') { s.fonts = { ...(s.fonts ?? {}), head: k }; s.hero = { ...(s.hero ?? {}), headline_font: k } }
      if (which === 'sub') { s.hero = { ...(s.hero ?? {}), para_font: k } }
      if (which === 'body') { s.fonts = { ...(s.fonts ?? {}), body: k } }
    })
  }

  function setElProp(key: string, patch: TextPropPatch, live?: boolean) {
    (live ? liveEdit : commit)((n) => {
      const s = (n.site_settings = n.site_settings ?? {})
      if (key === 'hero_headline') {
        if (patch.font) s.hero = { ...(s.hero ?? {}), headline_font: patch.font }
        const rest: Record<string, any> = { ...patch }
        delete rest.font
        if (Object.keys(rest).length) s.el = { ...(s.el ?? {}), hero_headline: { ...(s.el?.hero_headline ?? {}), ...rest } }
        return
      }
      s.el = { ...(s.el ?? {}), [key]: { ...(s.el?.[key] ?? {}), ...patch } }
    })
  }
  function resetEl(key: string) {
    commit((n) => {
      const s = (n.site_settings = n.site_settings ?? {})
      if (key === 'hero_headline') { if (s.hero) delete s.hero.headline_font; if (s.el?.hero_headline) delete s.el.hero_headline; return }
      if (s.el?.[key]) { delete s.el[key].font; delete s.el[key].color; delete s.el[key].size; delete s.el[key].op; delete s.el[key].shb; delete s.el[key].shc; delete s.el[key].bold; delete s.el[key].italic; delete s.el[key].underline; delete s.el[key].align }
    })
  }
  function applyText() {
    if (!pick || !TEXT_KEYS.includes(pick.key) || ptext === pick.text) return
    const v = ptext
    const key = pick.key
    setPick({ ...pick, text: v })
    commit((n) => {
      writeTextKey(n, key, v)
    })
  }

  function renderStep(k: Tab) {
    if (k === 'style') return (
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {STYLES.map((st) => (
          <button key={st.key} type="button" onClick={async () => {
            setStyleSel(st.key)
            await commit((n) => { const x = (n.site_settings = n.site_settings ?? {}); n.site_template = st.tpl; n.site_font_pair = st.pair; x.look = st.key; clearFontOverrides(x); applyPalette(n, n.site_accent ?? '#C98A8D', st.bg, st.text) })
          }} className={'rounded-xl border bg-white/70 p-2.5 text-left transition hover:bg-white ' + (styleSel === st.key ? ringOn : 'border-white/80')}>
            <div className="overflow-hidden rounded-lg border border-black/5"><Mock k={(st as any).mock ?? st.key} bg={st.bg} tx={st.text} /></div>
            <p className="mt-2 text-sm font-semibold text-ink">{st.name}</p>
            <p className="text-xs text-ink-soft">{st.blurb}</p>
          </button>
        ))}
      </div>
    )
    if (k === 'pages') return (
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {PAGES.map((pg) => {
          const on = pg.locked || (!pg.soon && !hidden.includes(pg.k))
          return (
            <button key={pg.k} type="button" disabled={pg.locked || pg.soon} onClick={() => togglePage(pg.k)} className={'flex h-24 flex-col justify-between rounded-xl border bg-white/70 p-3 text-left transition ' + (on ? ringOn : 'border-white/80') + (pg.soon ? ' opacity-50' : ' hover:bg-white')}>
              <span className="flex items-center justify-between">
                <span className="text-sm font-semibold text-ink">{pg.label}</span>
                <span className={'flex h-5 w-5 items-center justify-center rounded-full text-[11px] text-white ' + (on ? 'bg-[color-mix(in_srgb,rgb(var(--scene-a,201_133_136))_65%,#e6e6e6)]' : 'bg-ink/20')}>{on ? '✓' : ''}</span>
              </span>
              <span className="text-xs text-ink-soft">{pg.soon ? 'Coming soon' : pg.locked ? 'Always on' : pg.blurb}</span>
            </button>
          )
        })}
      </div>
    )
    if (k === 'colors') return (
      <div>
        <div className="grid grid-cols-3 gap-2 lg:grid-cols-6">
          {PALETTES.map((pl) => (
            <button key={pl.name} type="button" onClick={() => commit((n) => applyPalette(n, pl.accent, pl.bg, pl.text))} className="rounded-xl border border-white/80 bg-white/70 p-2.5 text-left transition hover:bg-white">
              <div className="flex gap-1">{[pl.accent, pl.bg, pl.text].map((c) => <span key={c} className="h-5 w-5 rounded-full border border-black/15" style={{ background: c }} />)}</div>
              <p className="mt-1.5 text-xs font-medium text-ink">{pl.name}</p>
            </button>
          ))}
        </div>
        <div className="mt-4 flex flex-wrap gap-2">
          {([['accent', 'Main color', accent], ['bg', 'Background', bg], ['text', 'Text', txt]] as const).map(([rk, label, v]) => (
            <button key={rk} type="button" onClick={() => { setRole(rk); setHexIn('') }} className={'flex items-center gap-2 rounded-xl border bg-white/70 px-3 py-2 text-sm text-ink transition hover:bg-white ' + (role === rk ? ringOn : 'border-white/80')}>
              <span className="h-5 w-5 rounded-full border border-black/15" style={{ background: v }} />{label}
            </button>
          ))}
        </div>
        <div className="mt-3 flex flex-wrap items-center gap-2.5">
          {swatches.map((c) => (
            <button key={c} type="button" aria-label={c} onClick={() => pickColor(c)} className={'h-8 w-8 rounded-full border border-black/15 transition hover:scale-110 ' + (roleVal.toLowerCase() === c.toLowerCase() ? 'ring-2 ring-offset-2 ring-[rgb(var(--scene-b,201_133_136))]' : '')} style={{ background: c }} />
          ))}
          <input value={hexIn} onChange={(e) => { const v = e.target.value.trim(); setHexIn(v); if (/^#[0-9a-fA-F]{6}$/.test(v)) pickColor(v) }} placeholder="#hex" maxLength={7} className="w-24 rounded-lg border border-white/80 bg-white px-3 py-2 text-sm text-ink outline-none focus:border-twilight" />
          <EyeDropperButton onPick={(v) => { setHexIn(''); pickColor(v) }} />
        </div>
      </div>
    )
    if (k === 'type') return (
      <div>
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-6">
          {TYPE_SETS.map((t) => (
            <div key={t.key} className="flex flex-col items-center gap-1.5">
              <button type="button" onClick={() => {
                setTypeSel(t.key); setOwnFonts(false)
                commit((n) => {
                  const x = (n.site_settings = n.site_settings ?? {})
                  clearFontOverrides(x)
                  if (t.pair) n.site_font_pair = t.pair
                  else { x.fonts = { ...(x.fonts ?? {}), head: t.head, body: t.body }; x.hero = { ...(x.hero ?? {}), headline_font: t.head, para_font: t.body } }
                })
              }} className={'flex h-28 w-full flex-col justify-center rounded-xl border bg-white/80 px-4 text-left transition hover:bg-white ' + (typeSel === t.key ? ringOn : 'border-white/80')}>
                <span className="truncate text-2xl text-ink" style={{ fontFamily: fam(t.head) }}>Your Name</span>
                <span className="mt-1 truncate text-sm text-ink-soft" style={{ fontFamily: fam(t.body) }}>Wedding photography</span>
              </button>
              <span className="text-xs font-medium uppercase tracking-wider text-ink-soft">{t.name}</span>
            </div>
          ))}
        </div>
        <button type="button" onClick={() => setOwnFonts(!ownFonts)} className={ghostBtn + ' mt-4'}>{ownFonts ? 'Hide my own fonts' : 'Choose my own fonts'}</button>
        {ownFonts && (
          <div className="mt-3 grid gap-3 lg:grid-cols-3">
            <FontPick label="Headings" hint="Your name and big titles" value={curHead} onPick={(fk) => setOwn('head', fk)} />
            <FontPick label="Sub headings" hint="The line under your headline" value={curSub} onPick={(fk) => setOwn('sub', fk)} />
            <FontPick label="Paragraphs" hint="Everything else you write" value={curBody} onPick={(fk) => setOwn('body', fk)} />
          </div>
        )}
        <p className="mt-6 text-sm font-medium text-ink">Button shape</p>
        <div className="mt-2 grid max-w-xl grid-cols-3 gap-3">
          {SHAPES.map((sh) => (
            <button key={sh.k} type="button" onClick={() => commit((n) => { const x = (n.site_settings = n.site_settings ?? {}); setButtons(x, sh.k) })}
              className={'flex h-24 flex-col items-center justify-center gap-2 rounded-xl border bg-white/70 transition hover:bg-white ' + (curShape === sh.k ? ringOn : 'border-white/80')}>
              <span className="inline-block px-3 py-1.5 text-xs font-medium text-white" style={{ background: accent, borderRadius: sh.r }}>Book now</span>
              <span className="text-xs text-ink-soft">{sh.name}</span>
            </button>
          ))}
        </div>
      </div>
    )
    if (k === 'photos') return (
      <div className="grid grid-cols-3 gap-3 sm:grid-cols-6">
        {photos.map((ph) => (
          <div key={ph} className="relative aspect-[4/5] overflow-hidden rounded-lg border border-white/80">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={BASE + ph} alt="" className="h-full w-full object-cover" />
            <button type="button" aria-label="Remove photo" onClick={() => removePhoto(ph)} className="absolute right-1 top-1 rounded-full bg-black/55 px-1.5 text-xs text-white">×</button>
          </div>
        ))}
        {photos.length < 6 && (
          <label className="flex aspect-[4/5] cursor-pointer items-center justify-center rounded-lg border border-dashed border-ink/30 bg-white/50 text-center text-xs text-ink-soft hover:bg-white/80">
            <input type="file" accept="image/*" multiple className="hidden" onChange={(e) => { addPhotos(e.target.files); e.target.value = '' }} />
            {busy ? 'Uploading…' : '+ Add photos'}
          </label>
        )}
      </div>
    )
    return (
      <div className="grid gap-3 sm:grid-cols-2">
        {([['Instagram link', ig, setIg], ['Facebook link', fb, setFb], ['TikTok link', tt, setTt], ['Pinterest link', pin, setPin]] as const).map(([ph, v, fn]) => (
          <input key={ph} value={v} onChange={(e) => fn(e.target.value)} placeholder={ph} className="w-full rounded-xl border border-white/80 bg-white/70 px-4 py-3 text-base text-ink outline-none focus:border-twilight" />
        ))}
      </div>
    )
  }

  const PAGE_LABEL: Record<string, string> = { home: 'Home', booking: 'Booking', galleries: 'Galleries page', about: 'About', blog: 'Blog', gpages: 'Gallery layouts', bpages: 'Blog posts', pricing: 'Pricing', faq: 'FAQ' }
  const kitNow = ((form.site_settings as any)?.kit ?? {}) as Record<string, any>
  const stNow = structureOf(form as any)
  const chosenPages: string[] = ['home', ...(stNow.off.includes('about') ? [] : ['about']), ...stNow.extra.map((e) => e.id), ...(((form.site_settings ?? {}) as any).structure && !stNow.off.includes('blog') ? ['blog'] : []), 'booking', ...(stNow.off.includes('galleries') ? [] : ['galleries', 'gpages']), ...(((form.site_settings ?? {}) as any).structure && !stNow.off.includes('blog') ? ['bpages'] : [])]
  const pageLabel = (k: string) => PAGE_LABEL[k] ?? stNow.extra.find((e) => e.id === k)?.label ?? (k.charAt(0).toUpperCase() + k.slice(1))
  const bpReal = ((((form.site_settings ?? {}) as any).blog?.posts ?? []) as any[]).filter((p) => p && p.slug && p.title && p.published !== false).sort((a, b) => String(b.date ?? '').localeCompare(String(a.date ?? '')))
  const bpCount: number = bpReal.length || (({ danube: 6, loire: 3, rhine: 2, seine: 5, thames: 6, tiber: 4, volga: 4, elbe: 6, ebro: 6, tagus: 5, arno: 3, rhone: 4 } as Record<string, number>)[String(((form.site_settings ?? {}) as any).blog?.listDesign ?? '')] ?? 3)
  const bpI = Math.min(bpIdx, Math.max(0, bpCount - 1))
  const bpSlug: string = bpReal[bpI]?.slug ?? 'sample-' + (bpI + 1)
  const PAGE_PATH: Record<string, string> = { home: '', about: '/about', galleries: '/galleries', booking: '/availability', blog: '/blog' }
  const previewBase = process.env.NODE_ENV === 'production' ? 'https://sites.camrhia.com' : ''
  const previewSrc = previewBase + '/site/' + form.public_token + (curPage === 'gpages' ? '/g/ph' + gpIdx : curPage === 'bpages' ? '/blog/' + bpSlug : PAGE_PATH[curPage] ?? (curPage && curPage !== 'home' ? '/p/' + curPage : '')) + '?preview=1'
  const ACC = 'bg-[color-mix(in_srgb,rgb(var(--scene-a,204_138_140))_65%,#e6e6e6)]'
  const tabsDef: { k: 'pages' | 'design' | 'settings'; label: string; icon: string }[] = [
    { k: 'pages', label: 'Pages', icon: 'M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z M14 3v5h5' },
    { k: 'design', label: 'Design', icon: 'M12 3a9 9 0 1 0 0 18c1.5 0 2-1 2-2 0-1.5-1-2-1-3s1-2 2-2h3a3 3 0 0 0 3-3c0-4.5-4-8-9-8z' },
    { k: 'settings', label: 'Settings', icon: 'M4 21v-7 M4 10V3 M12 21v-9 M12 8V3 M20 21v-5 M20 12V3 M1 14h6 M9 8h6 M17 16h6' },
  ]
  const designRows: [Tab, string, string][] = [
    ['style', 'Layout', 'The look of your whole site'],
    ['colors', 'Colors', 'Accent, background and text'],
    ['type', 'Fonts & buttons', 'Your fonts and the shape of your buttons'],
  ]
  const siteUrl = form.slug ? `sites.camrhia.com/${form.slug}` : form.public_token ? `sites.camrhia.com/site/${form.public_token}` : ''

  const backBtn = (label: string, onClick: () => void) => (
    <button type="button" onClick={onClick} className="mb-3 inline-flex w-fit items-center gap-1.5 whitespace-nowrap rounded-lg px-2 py-1 text-xs font-medium text-ink-soft transition hover:bg-[#F3EBE1] hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-twilight">
      <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="m15 18-6-6 6-6" /></svg>
      {label}
    </button>
  )
  const curPageSections = (): string[] => {
    if (curPage === 'home') return [...stNow.home]
    if (curPage === 'about') return [...stNow.about]
    if (curPage === 'galleries') return [...stNow.galleries]
    const ex = stNow.extra.find((e) => e.id === curPage)
    if (ex) return [...ex.sections]
    return []
  }
  const reorderPageSections = (fromIdx: number, toIdx: number) => {
    const list = curPageSections()
    if (fromIdx < 0 || toIdx < 0 || fromIdx >= list.length || toIdx >= list.length || fromIdx === toIdx) return
    const next = [...list]
    const [moved] = next.splice(fromIdx, 1)
    next.splice(toIdx, 0, moved)
    void commit((n) => {
      const x = (n.site_settings = n.site_settings ?? {})
      const st: any = structureOf(n as any)
      if (curPage === 'home') st.home = next
      else if (curPage === 'about') st.about = next
      else if (curPage === 'galleries') st.galleries = next
      else if (Array.isArray(st.extra)) st.extra = st.extra.map((e: any) => (e.id === curPage ? { ...e, sections: next } : e))
      x.structure = st
    })
  }
  const handleAddSection = (opt: AddSectionOption) => {
    const targetIdx = addAt?.index ?? curPageSections().length
    setAddAt(null)
    if (opt.sectionKey === 'hero' && opt.layoutKey) {
      const st = STYLES.find((q) => q.key === opt.layoutKey)
      if (st) {
        setStyleSel(st.key)
        void commit((n) => {
          const x = (n.site_settings = n.site_settings ?? {})
          n.site_template = st.tpl; n.site_font_pair = st.pair; x.look = st.key
          clearFontOverrides(x)
          applyPalette(n, n.site_accent ?? st.acc, st.bg, st.text)
        })
        showToast('Hero look updated')
      }
      return
    }
    if (opt.sectionKey === 'custom' && opt.preset) {
      const nid = 'c' + Date.now().toString(36) + Math.random().toString(36).slice(2, 5)
      const pg = curPage === 'about' || curPage === 'galleries' ? curPage : 'home'
      void commit((n) => {
        const x = (n.site_settings = n.site_settings ?? {})
        const arr: any[] = Array.isArray(x.customs) ? [...x.customs] : []
        arr.push({ id: nid, page: pg, canvas: buildPresetCanvas(opt.preset!) })
        x.customs = arr
        const st: any = structureOf(n as any)
        const list: string[] = pg === 'about' ? [...st.about] : pg === 'galleries' ? [...st.galleries] : [...st.home]
        list.splice(Math.max(0, Math.min(list.length, targetIdx)), 0, nid)
        if (pg === 'about') st.about = list; else if (pg === 'galleries') st.galleries = list; else st.home = list
        x.structure = st
      })
      setSelSec(nid); setRailTab('pages'); showToast('Section added', true)
      return
    }
    void commit((n) => {
      const x = (n.site_settings = n.site_settings ?? {})
      if (opt.field && opt.layoutKey) applyKitOps(n, { design: { field: opt.field, key: opt.layoutKey } })
      const h: string[] = Array.isArray(x.hiddenSecs) ? x.hiddenSecs : []
      if (h.includes(opt.sectionKey)) x.hiddenSecs = h.filter((q) => q !== opt.sectionKey)
      const st: any = structureOf(n as any)
      const list: string[] = curPage === 'home' ? [...st.home] : curPage === 'about' ? [...st.about] : curPage === 'galleries' ? [...st.galleries] : [...(st.extra.find((e: any) => e.id === curPage)?.sections ?? [])]
      if (!list.includes(opt.sectionKey)) {
        // Remove from any other page so structure stays unique
        for (const pg of ['home', 'about', 'galleries']) if (Array.isArray(st[pg])) st[pg] = st[pg].filter((q: string) => q !== opt.sectionKey)
        if (Array.isArray(st.extra)) st.extra = st.extra.map((e: any) => ({ ...e, sections: (e.sections ?? []).filter((q: string) => q !== opt.sectionKey) }))
        const dst: string[] = curPage === 'home' ? st.home : curPage === 'about' ? st.about : curPage === 'galleries' ? st.galleries : (st.extra.find((e: any) => e.id === curPage)?.sections ?? st.home)
        dst.splice(Math.max(0, Math.min(dst.length, targetIdx)), 0, opt.sectionKey)
      }
      x.structure = st
    })
    setSelSec(opt.sectionKey); setRailTab('pages')
    showToast(curPageSections().includes(opt.sectionKey) ? 'Section look swapped' : 'Section added', true)
  }
  const currentLayoutKeyFor = (secKey: string): string | null => {
    if (secKey === 'hero') return String(set.look ?? styleSel ?? '') || null
    const meta = pickerForSection(secKey, String((set as any).bookDesign ?? ''))
    if (!meta || !DESIGN_PATHS[meta.field]) return null
    const v = getPath(set as Record<string, any>, DESIGN_PATHS[meta.field])
    return typeof v === 'string' ? v : null
  }
  const applySectionLayout = (secKey: string, layoutKey: string) => {
    if (secKey === 'hero') {
      const st = STYLES.find((q) => q.key === layoutKey)
      if (!st) return
      setStyleSel(st.key)
      void commit((n) => {
        const x = (n.site_settings = n.site_settings ?? {})
        n.site_template = st.tpl; n.site_font_pair = st.pair; x.look = st.key
        clearFontOverrides(x)
        applyPalette(n, n.site_accent ?? st.acc, st.bg, st.text)
      })
      return
    }
    const meta = pickerForSection(secKey, String((set as any).bookDesign ?? ''))
    if (!meta) return
    void commit((n) => {
      applyKitOps(n, { design: { field: meta.field, key: layoutKey } })
      if (meta.field === 'blog_list' || meta.field === 'blog_post') {
        const bx: any = (n.site_settings = n.site_settings ?? {})
        const re = meta.field === 'blog_list' ? /^[a-z]:blog:/ : /^[a-z]:bp\d+:/
        for (const mk of ['boxFx', 'photoFx', 'btnFx']) {
          if (bx[mk]) { const m2: Record<string, any> = {}; for (const [k, v] of Object.entries(bx[mk])) if (!re.test(k)) m2[k] = v; bx[mk] = m2 }
        }
      }
      if (meta.field === 'galleries' || meta.field === 'photos') {
        const st: any = (n.site_settings as any)?.structure
        if (st && Array.isArray(st.off)) st.off = st.off.filter((q: string) => q !== 'galleries')
      }
    })
  }
  const secTitle = (k: string) => SECTION_LABELS[k] ?? (/^c[a-z0-9]{4,}$/.test(k) ? 'Custom section' : /^bp\d+$/.test(k) ? 'Blog post ' + (Number(k.slice(2)) + 1) : /^gpg\d+$/.test(k) ? 'Gallery layout ' + (Number(k.slice(3)) + 1) : k.charAt(0).toUpperCase() + k.slice(1))
  const focusSecInCanvas = (k: string) => {
    setPick(null); setSelPh(null); setSelBtn(null); setSelBox(null); setSelAp(null); setSelAr(null); setLayoutPickerFor(null); setSelSec(k)
    try { frameRef.current?.contentWindow?.postMessage({ type: 'camrhia-sel-sec', key: k, scroll: true }, '*') } catch {}
  }
  const isCustomSec = (k: string) => /^c[a-z0-9]{4,}$/.test(k)
  const duplicateSec = (origKey: string) => {
    void commit((n) => {
      const x = (n.site_settings = n.site_settings ?? {})
      const arr: any[] = Array.isArray(x.customs) ? [...x.customs] : []
      const found = arr.find((c) => c && c.id === origKey)
      const nid = 'c' + Date.now().toString(36) + Math.random().toString(36).slice(2, 5)
      const pg: string = found ? found.page : (curPage === 'about' || curPage === 'galleries' ? curPage : 'home')
      arr.push({ id: nid, page: pg, canvas: found ? JSON.parse(JSON.stringify(found.canvas ?? {})) : buildPresetCanvas('split') })
      x.customs = arr
      const st: any = structureOf(n as any)
      const list: string[] = pg === 'about' ? [...st.about] : pg === 'galleries' ? [...st.galleries] : [...st.home]
      const at = list.indexOf(origKey)
      list.splice(at >= 0 ? at + 1 : list.length, 0, nid)
      if (pg === 'about') st.about = list; else if (pg === 'galleries') st.galleries = list; else st.home = list
      x.structure = st
    })
    showToast('Section copied below', true)
  }
  const deleteCustomSec = (dk: string) => {
    void commit((n) => {
      const x = (n.site_settings = n.site_settings ?? {})
      x.customs = (Array.isArray(x.customs) ? x.customs : []).filter((c: any) => c && c.id !== dk)
      const st: any = structureOf(n as any)
      st.home = st.home.filter((q: string) => q !== dk)
      st.about = st.about.filter((q: string) => q !== dk)
      st.galleries = st.galleries.filter((q: string) => q !== dk)
      x.structure = st
    })
    setSelSec((prev) => (prev === dk ? null : prev))
    showToast('Section removed', true)
  }
  const pageSections = curPageSections()
  const hiddenList: string[] = Array.isArray((set as any).hiddenSecs) ? (set as any).hiddenSecs : []
  const allowCustomHere = curPage === 'home' || curPage === 'about' || curPage === 'galleries'
  const seoTitleVal = String(((form.site_settings ?? {}) as any).seo?.title ?? '')
  const seoDescVal = String(((form.site_settings ?? {}) as any).seo?.description ?? '')

  return (
    <div className="bld fixed inset-0 z-[60] flex h-[100svh] flex-col bg-[#F3EBE1] text-ink md:flex-row">
      <span ref={accentProbeRef} className="bg-twilight pointer-events-none hidden" aria-hidden="true" />
      {/* Slim far-left icon rail */}
      {!full && (
        <nav aria-label="Editor areas" className="flex shrink-0 flex-row items-center justify-between border-b border-[#EADFD6] bg-[#2A1F24] px-2 py-1.5 text-[#FFFCF8] md:w-16 md:flex-col md:border-b-0 md:border-r md:border-[#3A2A31] md:px-0 md:py-3">
          <div className="flex flex-row items-center gap-1 md:flex-col md:gap-2">
            <button
              type="button"
              title="Back to dashboard"
              aria-label="Back to dashboard"
              onClick={() => router.push('/dashboard')}
              className="flex h-10 w-10 items-center justify-center rounded-xl text-[#FFFCF8]/80 transition hover:bg-white/10 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D9B36A]"
            >
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <path d="m15 18-6-6 6-6" />
              </svg>
            </button>
            <span className="hidden h-px w-7 bg-white/15 md:block" aria-hidden="true" />
            {tabsDef.map((t) => {
              const active = railTab === t.k
              return (
                <button
                  key={t.k}
                  type="button"
                  title={t.label}
                  aria-label={t.label}
                  aria-current={active ? 'page' : undefined}
                  onClick={() => { setRailTab(t.k); setPanelOpen(true); if (t.k !== 'pages') setLayoutPickerFor(null) }}
                  className={
                    'flex h-10 w-auto items-center gap-1.5 rounded-xl px-2.5 text-[11px] font-medium transition duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D9B36A] md:h-12 md:w-12 md:flex-col md:justify-center md:gap-1 md:px-0 ' +
                    (active ? 'bg-twilight text-white shadow-sm' : 'text-[#FFFCF8]/75 hover:bg-white/10 hover:text-white')
                  }
                >
                  <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                    <path d={t.icon} />
                  </svg>
                  <span className="whitespace-nowrap md:text-[10px] md:leading-none">{t.label}</span>
                </button>
              )
            })}
          </div>
          <div className="flex flex-row items-center gap-1 md:flex-col md:gap-2">
            <button
              type="button"
              title="Open walkthrough"
              aria-label="Open walkthrough"
              onClick={() => { setFullWalk(true); setReview(true); setSetupFinished(false) }}
              className="flex h-10 w-auto items-center gap-1 rounded-xl px-2 text-[11px] font-medium text-[#FFFCF8]/75 transition hover:bg-white/10 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D9B36A] md:h-11 md:w-12 md:flex-col md:justify-center md:gap-0.5 md:px-0"
            >
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <circle cx="12" cy="12" r="9" />
                <path d="M9.5 9a2.5 2.5 0 0 1 4.9.7c0 1.6-2.4 2-2.4 3.6" />
                <path d="M12 17h.01" />
              </svg>
              <span className="hidden whitespace-nowrap md:block md:text-[10px] md:leading-none">Guide</span>
            </button>
          </div>
        </nav>
      )}

      {/* Context-switching inspector panel */}
      <aside className={(full ? 'hidden' : 'flex') + (panelOpen ? '' : ' max-md:hidden') + ' max-h-[48svh] w-full shrink-0 flex-col border-b border-[#EADFD6] bg-[#FBF6F0] md:max-h-none md:w-[336px] md:border-b-0 md:border-r lg:w-[364px]'}>
        <div className="flex items-center justify-between border-b border-[#EADFD6] bg-[#FFFCF8] px-4 py-3">
          <div className="min-w-0">
            <h1 className="truncate font-fraunces text-lg font-semibold leading-tight text-ink">
              {railTab === 'pages' ? pageLabel(curPage) : railTab === 'design' ? 'Site design' : 'Site settings'}
            </h1>
            <p className="truncate text-xs text-ink-soft">
              {railTab === 'pages'
                ? (layoutPickerFor ? 'Choose a layout' : (selSec || selPh || selBtn || selBox || selAp || pick) ? 'Editing selection' : 'Sections on this page')
                : railTab === 'design'
                  ? 'Colors, look, and fonts'
                  : 'Search listing, links & address'}
            </p>
          </div>
          <button
            type="button"
            onClick={() => { setFullWalk(true); setReview(true); setSetupFinished(false) }}
            className="whitespace-nowrap rounded-full border border-[#EADFD6] bg-[#FBF6F0] px-3 py-1 text-xs font-medium text-ink transition hover:border-twilight/60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-twilight md:hidden"
          >
            ← Walkthrough
          </button>
        </div>
        {err && <p className="mx-4 mt-3 rounded-xl bg-red-50 px-3 py-2 text-xs text-red-700">{err}</p>}

        <div className="flex min-h-0 flex-1 flex-col">
          {kitNow.done && (
            <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-4 py-3.5 transition-opacity duration-200 ease-out">
              {/* PAGES RAIL TAB */}
              {railTab === 'pages' && (
                <>
                  {layoutPickerFor ? (() => {
                    const lpMeta = pickerForSection(layoutPickerFor, String((set as any).bookDesign ?? ''))
                    if (!lpMeta) return null
                    return (
                      <LayoutPicker
                        meta={lpMeta}
                        activeKey={currentLayoutKeyFor(layoutPickerFor)}
                        onPick={(lk) => applySectionLayout(layoutPickerFor, lk)}
                        onBack={() => setLayoutPickerFor(null)}
                      />
                    )
                  })() : (selSec || selPh || selBtn || selBox || selAp || pick) ? (
                    <>
                      {backBtn('Back to sections', () => {
                        setPick(null); setSelPh(null); setSelBtn(null); setSelBox(null); setSelAp(null); setSelAr(null); setSelSec(null); setLayoutPickerFor(null)
                      })}
                      {/* Existing section/photo/button/box inspector body */}
                      {(() => {
                const SEC_NAME: Record<string, string> = { aboutpage: 'About page', galpage: 'Galleries page', menubar: 'Menu', footer: 'Footer', bookform: 'Booking form', blog: 'Blog page', booking: 'Booking page', 'book-faq-sec': 'FAQ section', hero: 'Hero', stories: 'Love Stories', follow: 'Follow along', featured: 'Featured work', explore: 'Explore section', portfolio: 'Gallery section', galsec: 'Gallery section', about: 'About section', testimonials: 'Testimonials section', investment: 'Pricing section', pricesec: 'Pricing section', faq: 'FAQ section', contact: 'Booking section', social: 'Social links', aboutcta: 'About button' }
                const ss: Record<string, any> = set.secStyle ?? {}
                const okHex = (c: any) => typeof c === 'string' && /^#[0-9a-fA-F]{6}$/.test(c)
                const base: string[] = [form?.site_accent, set.colors?.bg, set.colors?.text, ...PICK_COLORS].filter(okHex) as string[]
                const secBgMut = (key: string, c: string | null) => (n: Prof) => { const x = (n.site_settings = n.site_settings ?? {}); const m: Record<string, any> = { ...(x.secStyle ?? {}) }; const cur = { ...(m[key] ?? {}) }; if (c) cur.bg = c; else delete cur.bg; m[key] = cur; x.secStyle = m }
                const setSecBg = (key: string, c: string | null) => { void commit(secBgMut(key, c)) }
                const secAccMut = (key: string, c: string | null) => (n: Prof) => { const x = (n.site_settings = n.site_settings ?? {}); const m: Record<string, any> = { ...(x.secStyle ?? {}) }; const cur = { ...(m[key] ?? {}) }; if (c) cur.accent = c; else delete cur.accent; m[key] = cur; x.secStyle = m }
                const setSecAcc = (key: string, c: string | null) => { void commit(secAccMut(key, c)) }
                const secPadMut = (key: string, f: 'pt' | 'pb', v: number | null) => (n: Prof) => { const x = (n.site_settings = n.site_settings ?? {}); const m: Record<string, any> = { ...(x.secStyle ?? {}) }; const cur: Record<string, any> = { ...(m[key] ?? {}) }; if (v === null) delete cur[f]; else cur[f] = Math.round(v); m[key] = cur; x.secStyle = m }
                const liveSecAcc = (key: string, c: string) => liveEdit(secAccMut(key, c))
                const liveSecBg = (key: string, c: string) => liveEdit(secBgMut(key, c))
                const boxReset = selBox && (set.boxFx ?? {})[selBox] ? <button type="button" onClick={() => { void commit((n) => { const x = (n.site_settings = n.site_settings ?? {}); const m: Record<string, any> = { ...(x.boxFx ?? {}) }; delete m[selBox]; x.boxFx = m }) }} className="mt-4 rounded-full border border-twilight bg-transparent px-4 py-1.5 text-sm font-medium text-ink transition hover:bg-black/5">Reset position and size</button> : null
                const bfxAll: Record<string, any> = ((form.site_settings ?? {}) as any).boxFx ?? {}
                const effZ = (l: { id: string; ad: string }) => { const f = bfxAll[l.id]; if (f && Number(f.z) > 0) return Number(f.z); if (l.ad) return 6; return f && (Number(f.x) || Number(f.y) || (f.s && f.s !== 1)) ? 20 : 0 }
                const layerOrdered = layers.map((l, i) => ({ l, i })).sort((a, b) => effZ(b.l) - effZ(a.l) || b.i - a.i).map((o) => o.l)
                const moveZ = (pos: number, dir: number) => {
                  const j = pos + dir
                  if (j < 0 || j >= layerOrdered.length) return
                  const ids = layerOrdered.map((l) => l.id)
                  const t = ids[pos]; ids[pos] = ids[j]; ids[j] = t
                  void commit((n) => { const x = (n.site_settings = n.site_settings ?? {}); const m: Record<string, any> = { ...(x.boxFx ?? {}) }; ids.forEach((id, k) => { m[id] = { ...(m[id] ?? {}), z: ids.length - k } }); x.boxFx = m })
                }
                const btn = 'rounded-full border border-twilight bg-transparent px-4 py-1.5 text-sm font-medium text-ink transition hover:bg-black/5'
                const inp = 'mt-3 w-full rounded-xl border border-line bg-white px-3 py-2 text-sm text-ink outline-none focus:border-twilight'
                const pickSec = (key: string): string | null => key === 'about_text' ? 'about' : key === 'hero_headline' ? 'hero' : key === 'con_msg' ? 'contact' : /^ax\d+$/.test(key) ? ((((form.site_settings ?? {}) as any).addons ?? []) as any[]).find((a) => a && a.k === key)?.sec ?? null : null
                const addHere = (_sec: string | null) => null
                if (selAp) {
                  const ad = ((((form.site_settings ?? {}) as any).addons ?? []) as any[]).find((a) => a && a.id === selAp)
                  if (ad) {
                    const apMut = (patch: Record<string, any>) => (n: Prof) => { const x = (n.site_settings = n.site_settings ?? {}); x.addons = (Array.isArray(x.addons) ? x.addons : []).map((a: any) => (a && a.id === selAp ? { ...a, ...patch } : a)) }
                    return (
                      <div className="mt-4">
                        <p className="font-fraunces text-lg font-semibold text-ink">Your photo</p>
                        <div className="mt-3 flex flex-wrap gap-2">
                          <button type="button" onClick={() => setSlot({ key: 'addon-' + selAp, idx: 0, multi: true })} className={btn}>Change photo</button>
                          <button type="button" onClick={() => { void commit((n) => { apMut({ z: undefined, o: undefined })(n); const x = (n.site_settings = n.site_settings ?? {}); const sp: Record<string, string> = { ...(x.slotPics ?? {}) }; delete sp['addon-' + selAp + ':0']; x.slotPics = sp }) }} className={btn}>Reset photo</button>
                        </div>
                        <SliderRow label="Photo zoom" value={Number(ad.z ?? 1)} min={1} max={3} step={0.02} unit="x" onLive={(v) => liveEdit(apMut({ z: v }))} onDone={(v) => { void commit(apMut({ z: v })) }} />
                        <SliderRow label="Photo opacity" value={Math.round(Number(ad.o ?? 1) * 100)} min={10} max={100} step={1} unit="%" onLive={(v) => liveEdit(apMut({ o: v >= 100 ? 1 : v / 100 }))} onDone={(v) => { void commit(apMut({ o: v >= 100 ? 1 : v / 100 })) }} />
                      </div>
                    )
                  }
                }
                if (selBtn) {
                  const bf = (set.btnFx ?? {})[selBtn.id] ?? {}
                  const bMut = (patch: Record<string, any>, del?: string[]) => (n: Prof) => { const x = (n.site_settings = n.site_settings ?? {}); const m: Record<string, any> = { ...(x.btnFx ?? {}) }; const cur: Record<string, any> = { ...(m[selBtn.id] ?? {}), ...patch }; (del ?? []).forEach((k) => { delete cur[k] }); m[selBtn.id] = cur; x.btnFx = m }
                  const setB = (patch: Record<string, any>, del?: string[]) => { void commit(bMut(patch, del)) }
                  const liveB = (patch: Record<string, any>) => liveEdit(bMut(patch))
                  const setBtnText = (v: string) => {
                    const tx = selBtn.tx
                    if (!tx || !v.trim() || v.trim() === selBtn.text) return
                    void commit((n) => { writeBtnText(n, tx, v.trim()) })
                    setSelBtn({ ...selBtn, text: v.trim() })
                  }
                  return (
                    <div className="mt-4">
                      <p className="font-fraunces text-lg font-semibold text-ink">Button</p>
                      {selBtn.tx && <input key={selBtn.id + selBtn.tx} defaultValue={selBtn.text} onBlur={(e) => setBtnText(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter') (e.target as HTMLInputElement).blur() }} className={inp} />}
                      <div className="mt-4">
                        <p className="text-[11px] font-semibold uppercase tracking-wider text-ink-soft">Style</p>
                        <div className="mt-2 flex w-full gap-0.5 rounded-full border border-black/10 bg-white p-0.5">
                          {(['Button', 'Link'] as const).map((tt) => (
                            <button key={tt} type="button" className={'flex-1 rounded-full px-2 py-1.5 text-xs transition ' + ((tt === 'Link') === !!bf.ls ? 'bg-twilight font-medium text-white shadow-sm' : 'text-ink hover:bg-black/5')} onClick={() => { if (tt === 'Link') setB({ ls: 1 }); else setB({}, ['ls']) }}>{tt}</button>
                          ))}
                        </div>
                      </div>
                      <ColorRow label="Button color" value={bf.bg} cur={selBtn.cbg || undefined} base={base} onLive={(c) => liveB({ bg: c })} onSet={(c) => setB({ bg: c })} onReset={() => setB({}, ['bg'])} />
                      <ColorRow label="Button text color" value={bf.color} cur={selBtn.ccolor || undefined} base={base} onLive={(c) => liveB({ color: c })} onSet={(c) => setB({ color: c })} onReset={() => setB({}, ['color'])} />
                      <div className="mt-4">
                        <p className="text-[11px] font-semibold uppercase tracking-wider text-ink-soft">Button shape</p>
                        <div className="mt-2 flex gap-2">
                          {(['square', 'rounded', 'pill'] as const).map((sh) => (
                            <button key={sh} type="button" onClick={() => setB({ shape: sh })} className={'rounded-full border px-4 py-1.5 text-sm capitalize transition ' + (bf.shape === sh ? 'border-twilight bg-twilight text-white' : 'border-line bg-white text-ink hover:bg-black/5')}>{sh}</button>
                          ))}
                        </div>
                      </div>
                      <SliderRow label="Button text size" value={Number(bf.size) || 13} min={9} max={300} step={1} unit="px" onLive={(v) => liveB({ size: v })} onDone={(v) => setB({ size: v })} />
                      <SliderRow label="Button opacity" value={Math.round(Number(bf.op ?? 1) * 100)} min={10} max={100} step={1} unit="%" onLive={(v) => liveB({ op: v >= 100 ? 1 : v / 100 })} onDone={(v) => setB({ op: v >= 100 ? 1 : v / 100 })} />
                      <button type="button" onClick={() => { void commit((n) => { const x = (n.site_settings = n.site_settings ?? {}); const m: Record<string, any> = { ...(x.btnFx ?? {}) }; delete m[selBtn.id]; x.btnFx = m }) }} className={btn + ' mt-4'}>Reset button</button>
                      {boxReset}
                      {addHere(selSec)}
                    </div>
                  )
                }
                if (false) {
                  const pgk = 'ph' + gpIdx
                  const gp: any = (((set as any).gpbg?.pages ?? {}) as any)[pgk] ?? {}
                  const gpMut = (patch: any) => (n: any) => { const ss = n.site_settings ?? (n.site_settings = {}); const g = ss.gpbg ?? (ss.gpbg = {}); const pg = g.pages ?? (g.pages = {}); pg[pgk] = { ...(pg[pgk] ?? {}), ...patch } }
                  const setGp = (patch: any) => { void commit(gpMut(patch)) }
                  const liveGp = (patch: any) => liveEdit(gpMut(patch))
                  const dflt: string = String((set as any).galpage?.layout ?? '') === 'plover' ? '#14110f' : (/^#[0-9a-fA-F]{6}$/.test(String((set as any).colors?.bg ?? '')) ? String((set as any).colors?.bg) : '#ffffff')
                  const c1: string = /^#[0-9a-fA-F]{6}$/.test(String(gp.color ?? '')) ? String(gp.color) : dflt
                  return (
                    <div className="mt-4">
                      <p className="font-fraunces text-lg font-semibold text-ink">{'Gallery page ' + (gpIdx + 1) + ' background'}</p>
                      <ColorRow label="Background color" value={gp.color} cur={dflt} base={base} onLive={(c) => liveGp({ color: c })} onSet={(c) => setGp({ color: c })} onReset={() => setGp({ color: undefined })} />
                      <label className="mt-4 flex items-center gap-2 text-sm text-ink"><input type="checkbox" checked={!!gp.grad} onChange={(e) => setGp({ grad: e.target.checked })} />Gradient</label>
                      {gp.grad ? (
                        <>
                          <ColorRow label="Gradient second color" value={gp.c2} cur={c1} base={base} onLive={(c) => liveGp({ c2: c })} onSet={(c) => setGp({ c2: c })} onReset={() => setGp({ c2: undefined })} />
                          <SliderRow label="Gradient angle" value={Number(gp.ang) || 180} min={0} max={360} step={1} unit="°" onLive={(v) => liveGp({ ang: v })} onDone={(v) => setGp({ ang: v })} />
                        </>
                      ) : null}
                      <p className="mt-4 text-[11px] font-semibold uppercase tracking-wider text-ink-soft">Texture</p>
                      <div className="mt-2 flex flex-wrap gap-2">
                        {([['', 'None'], ['paper', 'Paper'], ['dots', 'Dots'], ['grid', 'Grid'], ['noise', 'Noise']] as const).map(([k, l]) => (
                          <button key={k} type="button" onClick={() => setGp({ tex: k })} className={'rounded-lg border px-3 py-1.5 text-sm text-ink ' + ((gp.tex ?? '') === k ? 'border-ink bg-white' : 'border-line bg-white/70')}>{l}</button>
                        ))}
                      </div>
                      <button type="button" onClick={() => commit((n: any) => { const pg = n.site_settings?.gpbg?.pages; if (pg) delete pg[pgk] })} className="mt-4 text-xs font-medium text-ink underline">Reset background</button>
                    </div>
                  )
                }
                if (pick) {
                  const nm = PICK_LABELS[pick.key] ?? 'Text'
                  const ad = ((((form.site_settings ?? {}) as any).addons ?? []) as any[]).find((a) => a && a.k === pick.key && a.t === 'button')
                  return (
                    <div className="mt-1">
                      <p className="font-fraunces text-lg font-semibold text-ink">{nm}</p>
                      <p className="mt-1 text-xs text-ink-soft">Use the bar above your text to change font, size, color, bold, italic, and alignment.</p>
                      {TEXT_KEYS.includes(pick.key) && (LONG_TEXT.includes(pick.key)
                        ? <textarea value={ptext} onChange={(e) => { const nv = e.target.value; setPtext(nv); const pk = pick ? pick.key : ''; liveEdit((n: any) => writeTextKey(n, pk, nv)) }} onBlur={applyText} rows={4} className={inp} />
                        : <input value={ptext} onChange={(e) => { const nv = e.target.value; setPtext(nv); const pk = pick ? pick.key : ''; liveEdit((n: any) => writeTextKey(n, pk, nv)) }} onBlur={applyText} className={inp} />)}
                      {ad && (
                        <div className="mt-4 space-y-2">
                          <p className="text-[11px] font-semibold uppercase tracking-wider text-ink-soft">Button link</p>
                          <input key={ad.id} defaultValue={ad.url ?? ''} placeholder="https://" onBlur={(e) => { const v = e.target.value.trim(); void commit((n) => { const x = (n.site_settings = n.site_settings ?? {}); x.addons = (Array.isArray(x.addons) ? x.addons : []).map((a: any) => (a && a.id === ad.id ? { ...a, url: v } : a)) }) }} className={inp + ' !mt-0'} />
                        </div>
                      )}
                      <div className="mt-4 flex flex-wrap gap-2">
                        <button type="button" onClick={() => resetEl(pick.key)} className={btn + ' whitespace-nowrap'}>Reset style</button>
                        <button type="button" onClick={() => { applyText(); setPick(null) }} className="whitespace-nowrap rounded-full bg-twilight px-4 py-1.5 text-sm font-medium text-white transition hover:opacity-90">Done</button>
                      </div>
                      {boxReset}
                    </div>
                  )
                }
                if (selPh) {
                  const id = selPh.key === 'hero' ? (selPh.idx === 0 ? 'hero' : 'hero:' + selPh.idx) : selPh.key + ':' + selPh.idx
                  const fx = (set.photoFx ?? {})[id] ?? {}
                  const secNm = SEC_NAME[selPh.key] ?? selPh.key
                  const nm = selPh.key === 'hero' ? (selPh.multi ? 'Hero photo ' + (selPh.idx + 1) : 'Hero main photo') : secNm + ' photo ' + (selPh.idx + 1)
                  const fxMut = (patch: Record<string, any>, del?: string[]) => (n: Prof) => { const x = (n.site_settings = n.site_settings ?? {}); const m: Record<string, any> = { ...(x.photoFx ?? {}) }; const cur: Record<string, any> = { ...(m[id] ?? {}), ...patch }; (del ?? []).forEach((k) => { delete cur[k] }); m[id] = cur; x.photoFx = m }
                  const setFx = (patch: Record<string, any>, del?: string[]) => { void commit(fxMut(patch, del)) }
                  const liveFx = (patch: Record<string, any>) => liveEdit(fxMut(patch))
                  return (
                    <div className="mt-4">
                      <p className="font-fraunces text-lg font-semibold text-ink">{nm}</p>
                      <div className="mt-3 flex flex-wrap gap-2">
                        <button type="button" onClick={() => setSlot({ key: selPh.key, idx: selPh.idx, multi: selPh.multi })} className={btn}>Change photo</button>
                        <button type="button" onClick={() => { void commit((n) => { const x = (n.site_settings = n.site_settings ?? {}); const m: Record<string, any> = { ...(x.photoFx ?? {}) }; delete m[id]; x.photoFx = m }) }} className={btn}>Reset photo</button>
                      </div>
                      <details className="group mt-2">
                        <summary className="flex h-6 w-6 cursor-pointer list-none items-center justify-center rounded-full border border-twilight text-xs font-semibold italic text-twilight [&::-webkit-details-marker]:hidden" title="Tips">i</summary>
                        <p className="mt-2 text-xs text-ink-soft">Drag the photo to move it inside its frame. Use the side handles to stretch it, the corners to scale it, and the round arrow to rotate it.</p>
                      </details>
                      {boxReset}
                      <SliderRow label={nm + ' zoom'} value={Number(fx.z ?? 1)} min={1} max={3} step={0.02} unit="x" onLive={(v) => liveFx({ z: v })} onDone={(v) => setFx({ z: v })} />
                      <SliderRow label={nm + ' opacity'} value={Math.round(Number(fx.o ?? 1) * 100)} min={10} max={100} step={1} unit="%" onLive={(v) => liveFx({ o: v >= 100 ? 1 : v / 100 })} onDone={(v) => setFx({ o: v >= 100 ? 1 : v / 100 })} />
                      {selPh.key === 'hero'
                        ? <ColorRow label="Hero background color" value={ss.top?.bg} cur={secCur ?? undefined} base={base} onLive={(c) => liveSecBg('top', c)} onSet={(c) => setSecBg('top', c)} onReset={() => setSecBg('top', null)} />
                        : <>
                            <ColorRow label={nm + ' background color'} value={fx.bg} cur={secCur ?? undefined} base={base} onLive={(c) => liveFx({ bg: c })} onSet={(c) => setFx({ bg: c })} onReset={() => setFx({}, ['bg'])} />
                          </>}
                      {addHere(selPh.key)}
                    </div>
                  )
                }
                if (selBox && selBox.startsWith('r:')) {
                  const fxL: any = (set.boxFx ?? {})[selBox] ?? {}
                  const lnMut = (patch: Record<string, any>) => (n: Prof) => { const x = (n.site_settings = n.site_settings ?? {}); const m: Record<string, any> = { ...(x.boxFx ?? {}) }; m[selBox] = { ...(m[selBox] ?? {}), ...patch }; x.boxFx = m }
                  const lk = selLn === 'v' ? 'v' : 'w'
                  return (
                    <div className="mt-4">
                      <p className="font-fraunces text-lg font-semibold text-ink">{selAr ? 'Arrow' : ({ circle: 'Circle', x: 'X mark', rect: 'Rectangle', star: 'Star', heart: 'Heart', arrow: 'Arrow' } as Record<string, string>)[selKd] ?? 'Line'}</p>
                      <ColorRow label="Color" value={fxL.c} cur={fxL.c ?? accent} base={base} onLive={(c) => liveEdit(lnMut({ c }))} onSet={(c) => { void commit(lnMut({ c })) }} onReset={() => { void commit((n) => { const x = (n.site_settings = n.site_settings ?? {}); const m: Record<string, any> = { ...(x.boxFx ?? {}) }; if (m[selBox]) { const q = { ...m[selBox] }; q.c = ''; m[selBox] = q }; x.boxFx = m }) }} />
                      <SliderRow key={selBox + 'th'} label="Thickness" value={Math.round(Number(fxL.th ?? 2))} min={1} max={40} step={1} unit="px" onLive={(v) => liveEdit(lnMut({ th: v }))} onDone={(v) => { void commit(lnMut({ th: v })) }} />
                      {selAr && (() => {
                        const adB: any = ((((form.site_settings ?? {}) as any).addons ?? []) as any[]).find((q) => q && q.id === selAr)
                        const bendMut = (v: number) => (n: Prof) => { const x = (n.site_settings = n.site_settings ?? {}); x.addons = (Array.isArray(x.addons) ? x.addons : []).map((q: any) => (q && q.id === selAr ? { ...q, bend: v } : q)) }
                        return <SliderRow key={selAr + 'bend'} label="Bend" value={Math.round(Number(adB?.bend ?? 0))} min={-100} max={100} step={1} unit="" onLive={(v) => liveEdit(bendMut(v))} onDone={(v) => { void commit(bendMut(v)) }} />
                      })()}
                      <SliderRow key={selBox + lk} label="Length" value={Math.round(Number(fxL[lk] ?? 30))} min={2} max={100} step={1} unit="%" onLive={(v) => liveEdit(lnMut({ [lk]: v }))} onDone={(v) => { void commit(lnMut({ [lk]: v })) }} />
                      <SliderRow key={selBox + 'r'} label="Rotate" value={Math.round(Number(fxL.r ?? 0))} min={-180} max={180} step={1} unit="°" onLive={(v) => liveEdit(lnMut({ r: v }))} onDone={(v) => { void commit(lnMut({ r: v })) }} />
                      <div className="mt-3 flex flex-wrap gap-2">
                        {boxReset}
                        <button type="button" className={btn + ' mt-4'} onClick={() => { void commit(lnMut({ h: 1 })) }}>Remove line</button>
                      </div>
                    </div>
                  )
                }
                if (!selSec) return null
                const bgKey = selSec === 'hero' ? 'top' : selSec
                const secNm = SEC_NAME[selSec] ?? (/^bp\d+$/.test(selSec) ? 'Blog post ' + (Number(selSec.slice(2)) + 1) : /^gpg\d+$/.test(selSec) ? 'Gallery layout ' + (Number(selSec.slice(3)) + 1) : selSec)
                const addAddon = (t: string) => void commit((n) => {
                  const x = (n.site_settings = n.site_settings ?? {})
                  const arr: any[] = Array.isArray(x.addons) ? [...x.addons] : []
                  let k: string | undefined
                  if (t === 'text' || t === 'button' || t === 'badge' || t === 'quote') { const used = new Set(arr.map((a) => a?.k)); for (let i = 1; i <= 16; i++) if (!used.has('ax' + i)) { k = 'ax' + i; break }; if (!k) return }
                  arr.push({ id: 'a' + Date.now().toString(36), sec: selSec, t, ...(k ? { k } : {}), ...(t === 'text' ? { text: 'Your text here' } : t === 'button' ? { text: 'Button', url: '' } : t === 'badge' ? { text: 'Now booking' } : t === 'quote' ? { text: '\u201CLoved every moment of our session.\u201D\n\u2014 Client name' } : {}) })
                  x.addons = arr
                })
                return (
                  <div className="mt-4">
                    <div className="flex items-center justify-between gap-2">
                      <p className="truncate font-fraunces text-lg font-semibold text-ink">{secNm}</p>
                      <div className="flex shrink-0 items-center gap-1">
                        {pickerForSection(selSec, String((set as any).bookDesign ?? '')) && (
                          <button type="button" onClick={() => setLayoutPickerFor(selSec)} className="whitespace-nowrap rounded-full border border-[#EADFD6] bg-[#FFFCF8] px-3 py-1 text-xs font-medium text-ink transition hover:border-twilight/60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-twilight">Swap look</button>
                        )}
                        {selSec !== 'hero' && selSec !== 'footer' && selSec !== 'menubar' && selSec !== 'bookform' && selSec !== 'aboutpage' && selSec !== 'galpage' && (
                          <>
                            <button type="button" title="Copy below" aria-label="Copy section below" onClick={() => duplicateSec(selSec)} className="flex h-7 w-7 items-center justify-center rounded-full border border-[#EADFD6] bg-[#FFFCF8] text-ink-soft transition hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-twilight">
                              <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><rect x="9" y="9" width="13" height="13" rx="2" /><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1" /></svg>
                            </button>
                            <button type="button" title={isCustomSec(selSec) ? 'Remove section' : (hiddenList.includes(selSec) ? 'Show section' : 'Hide section')} aria-label={isCustomSec(selSec) ? 'Remove section' : (hiddenList.includes(selSec) ? 'Show section' : 'Hide section')} onClick={() => { if (isCustomSec(selSec)) deleteCustomSec(selSec); else toggleSec(selSec) }} className="flex h-7 w-7 items-center justify-center rounded-full border border-[#EADFD6] bg-[#FFFCF8] text-ink-soft transition hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-twilight">
                              <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M3 6h18" /><path d="M19 6v14c0 1-1 2-2 2H7c-1 0-2-1-2-2V6" /><path d="M8 6V4c0-1 1-2 2-2h4c1 0 2 1 2 2v2" /></svg>
                            </button>
                          </>
                        )}
                      </div>
                    </div>
                    {/^gpg\d+$/.test(selSec) && (() => {
                      const gi = Number(selSec.slice(3))
                      const gname = (realGals[gi]?.title ?? '') || String((((set as any).galtext ?? {}) as any)['ph' + gi]?.name ?? '').trim() || phNameFor(String((set as any).galindex?.layout ?? ''), gi)
                      return (
                        <a href={'/website/galleries?back=' + encodeURIComponent('/website?page=gpages&gp=' + gpIdx)} className="mt-3 block rounded-xl border border-line bg-white px-4 py-3 text-sm text-ink transition hover:bg-white/70">
                          <span className="block text-[11px] font-semibold uppercase tracking-wider text-ink-soft">{'Connected to gallery'}</span>
                          <span className="mt-0.5 block font-medium">{gname}</span>
                          <span className="mt-1 block text-xs text-twilight">Add photos to this gallery →</span>
                        </a>
                      )
                    })()}
                    {selSec !== 'menubar' && (<ColorRow label={secNm + ' background color'} value={ss[bgKey]?.bg} cur={secCur ?? undefined} base={base} onLive={(c) => liveSecBg(bgKey, c)} onSet={(c) => setSecBg(bgKey, c)} onReset={() => setSecBg(bgKey, null)} />)}
                    {selSec !== 'bookform' && selSec !== 'menubar' && !/^bp\d+$/.test(String(selSec)) && (<ColorRow label={secNm + ' accent color'} value={ss[bgKey]?.accent} cur={accent} base={base} onLive={(c) => liveSecAcc(bgKey, c)} onSet={(c) => setSecAcc(bgKey, c)} onReset={() => setSecAcc(bgKey, null)} />)}
                    {selSec === 'menubar' && (() => {
                      const mm = (p: Record<string, any>) => (n: Prof) => { const x: any = (n.site_settings = n.site_settings ?? {}); x.menu = { ...(x.menu ?? {}), ...p } }
                      return (<ColorRow label="Menu background color" value={(set as any).menu?.bg} cur="#FFFFFF" base={base} onLive={(c: string) => liveEdit(mm({ bg: c }))} onSet={(c: string) => { void commit(mm({ bg: c })) }} onReset={() => { void commit(mm({ bg: undefined })) }} />)
                    })()}
                    {selSec === 'social' && (() => {
                      const sm = (p: Record<string, any>) => (n: Prof) => { const x: any = (n.site_settings = n.site_settings ?? {}); x.secStyle = { ...(x.secStyle ?? {}), social: { ...(x.secStyle?.social ?? {}), ...p } } }
                      return (
                        <>
                          <ColorRow label="Icon color" value={ss.social?.icon} cur="#2A1F24" base={base} onLive={(c: string) => liveEdit(sm({ icon: c }))} onSet={(c: string) => { void commit(sm({ icon: c })) }} onReset={() => { void commit(sm({ icon: undefined })) }} />
                          <ColorRow label="Circle color" value={ss.social?.circle} cur="#000000" base={base} onLive={(c: string) => liveEdit(sm({ circle: c }))} onSet={(c: string) => { void commit(sm({ circle: c })) }} onReset={() => { void commit(sm({ circle: undefined })) }} />
                        </>
                      )
                    })()}
                    {false && (
                      <ColorRow label="Form text color" value={ss.booking?.form} cur="#2A1F24" base={base} onLive={(c: string) => liveEdit((n: Prof) => { const x: any = (n.site_settings = n.site_settings ?? {}); x.secStyle = { ...(x.secStyle ?? {}), booking: { ...(x.secStyle?.booking ?? {}), form: c } } })} onSet={(c: string) => { void commit((n: Prof) => { const x: any = (n.site_settings = n.site_settings ?? {}); x.secStyle = { ...(x.secStyle ?? {}), booking: { ...(x.secStyle?.booking ?? {}), form: c } } }) }} onReset={() => { void commit((n: Prof) => { const x: any = (n.site_settings = n.site_settings ?? {}); const b: any = { ...(x.secStyle?.booking ?? {}) }; delete b.form; x.secStyle = { ...(x.secStyle ?? {}), booking: b } }) }} />
                    )}
                    {selSec === 'bookform' && (() => {
                      const bf: any = (set as any).bookForm ?? {}
                      const up = (p: Record<string, any>) => (n: Prof) => { const x: any = (n.site_settings = n.site_settings ?? {}); x.bookForm = { ...(x.bookForm ?? {}), ...p } }
                      const rows: [string, string][] = [['phone', 'Phone'], ['type', 'Session type'], ['package', 'Package'], ['date', 'Date'], ['city', 'Location'], ['message', 'Message']]
                      return (
                        <div className="mt-3 space-y-3">
                          <p className="text-[11px] font-semibold uppercase tracking-wider text-ink-soft">Show on the form</p>
                          <div className="space-y-2">
                            {rows.map(([k, l]) => (
                              <button key={k} type="button" role="switch" aria-checked={!bf.hide?.[k]} onClick={() => { void commit(up({ hide: { ...(bf.hide ?? {}), [k]: !bf.hide?.[k] } })) }} className="flex w-full items-center justify-between rounded-xl bg-white px-3 py-2 text-left text-sm text-ink"><span>{l}</span><span className={'relative h-5 w-9 rounded-full transition ' + (bf.hide?.[k] ? 'bg-line' : 'bg-twilight')}><span className={'absolute top-0.5 h-4 w-4 rounded-full bg-white shadow transition-all ' + (bf.hide?.[k] ? 'left-0.5' : 'left-[18px]')} /></span></button>
                            ))}
                          </div>
                          
                          
                          
                        </div>
                      )
                    })()}
                    {selSec === 'booking' && String((set as any).bookDesign ?? '') === 'louise' && (
                      <>
                        <button type="button" onClick={() => setSlot({ key: 'bookbg', idx: 0, multi: false })} className={btn + ' mt-2'}>Change background picture</button>
                        <button type="button" onClick={() => { void commit((n: Prof) => { const x: any = (n.site_settings = n.site_settings ?? {}); const sp: Record<string, any> = { ...(x.slotPics ?? {}) }; delete sp['bookbg:0']; x.slotPics = sp; x.secStyle = { ...(x.secStyle ?? {}), booking: { ...(x.secStyle?.booking ?? {}), pic: 'none' } } }) }} className={btn + ' mt-2'}>Remove background picture</button>
                        <SliderRow key="bookbg-amt" label="Picture strength" value={Math.round(Number(ss.booking?.amt ?? 100))} min={0} max={100} step={1} unit="%" onLive={(v) => liveEdit((n: Prof) => { const x: any = (n.site_settings = n.site_settings ?? {}); x.secStyle = { ...(x.secStyle ?? {}), booking: { ...(x.secStyle?.booking ?? {}), amt: v } } })} onDone={(v) => { void commit((n: Prof) => { const x: any = (n.site_settings = n.site_settings ?? {}); x.secStyle = { ...(x.secStyle ?? {}), booking: { ...(x.secStyle?.booking ?? {}), amt: v } } }) }} />
                      </>
                    )}
                    <SliderRow key={bgKey + 'pt'} label={secNm + ' top padding'} value={Math.round(Number(ss[bgKey]?.pt ?? secPad.pt) || 0)} min={0} max={400} step={1} unit="px" onLive={(v) => liveEdit(secPadMut(bgKey, 'pt', v))} onDone={(v) => { void commit(secPadMut(bgKey, 'pt', v)) }} />
                    <SliderRow key={bgKey + 'pb'} label={secNm + ' bottom padding'} value={Math.round(Number(ss[bgKey]?.pb ?? secPad.pb) || 0)} min={0} max={400} step={1} unit="px" onLive={(v) => liveEdit(secPadMut(bgKey, 'pb', v))} onDone={(v) => { void commit(secPadMut(bgKey, 'pb', v)) }} />
                    {(ss[bgKey]?.pt !== undefined || ss[bgKey]?.pb !== undefined) && <button type="button" onClick={() => { void commit((n) => { secPadMut(bgKey, 'pt', null)(n); secPadMut(bgKey, 'pb', null)(n) }) }} className="mt-1 text-xs font-medium text-ink underline">Reset padding</button>}
                    {Object.entries((set.boxFx ?? {}) as Record<string, any>).some(([k, v]) => v?.h && (k.startsWith('t:' + selSec + ':') || k.startsWith('r:' + selSec + ':') || k.startsWith('f:' + selSec + ':') || k === 'f:' + selSec)) && (
                      <button type="button" className={btn + ' mt-3'} onClick={() => { void commit((n) => { const x = (n.site_settings = n.site_settings ?? {}); const m: Record<string, any> = { ...(x.boxFx ?? {}) }; for (const k of Object.keys(m)) if (m[k]?.h && (k.startsWith('t:' + selSec + ':') || k.startsWith('r:' + selSec + ':') || k.startsWith('f:' + selSec + ':') || k === 'f:' + selSec)) delete m[k]; x.boxFx = m }) }}>Bring back removed items</button>
                    )}
                    {/^gpg\d+$/.test(selSec) && (() => {
                      const pgk = 'ph' + selSec.slice(3)
                      const gp: any = (((set as any).gpbg?.pages ?? {}) as any)[pgk] ?? {}
                      const gpMut = (patch: any) => (n: any) => { const sx = n.site_settings ?? (n.site_settings = {}); const g = sx.gpbg ?? (sx.gpbg = {}); const pg = g.pages ?? (g.pages = {}); pg[pgk] = { ...(pg[pgk] ?? {}), ...patch } }
                      const setGp = (patch: any) => { void commit(gpMut(patch)) }
                      const liveGp = (patch: any) => liveEdit(gpMut(patch))
                      return (
                        <div>
                          <label className="mt-4 flex items-center gap-2 text-sm text-ink"><input type="checkbox" checked={!!gp.grad} onChange={(e) => setGp({ grad: e.target.checked })} />Gradient</label>
                          {gp.grad ? (
                            <>
                              <ColorRow label="Gradient second color" value={gp.c2} cur={secCur ?? undefined} base={base} onLive={(c) => liveGp({ c2: c })} onSet={(c) => setGp({ c2: c })} onReset={() => setGp({ c2: undefined })} />
                              <SliderRow label="Gradient angle" value={Number(gp.ang) || 180} min={0} max={360} step={1} unit="°" onLive={(v) => liveGp({ ang: v })} onDone={(v) => setGp({ ang: v })} />
                            </>
                          ) : null}
                          <p className="mt-4 text-[11px] font-semibold uppercase tracking-wider text-ink-soft">Texture</p>
                          <div className="mt-2 flex flex-wrap gap-2">
                            {([['', 'None'], ['paper', 'Paper'], ['dots', 'Dots'], ['grid', 'Grid'], ['noise', 'Noise']] as const).map(([k, l]) => (
                              <button key={k} type="button" onClick={() => setGp({ tex: k })} className={'rounded-lg border px-3 py-1.5 text-sm text-ink ' + ((gp.tex ?? '') === k ? 'border-ink bg-white' : 'border-line bg-white/70')}>{l}</button>
                            ))}
                          </div>
                        </div>
                      )
                    })()}
                    <p className="mt-7 border-t border-black/10 pt-5 text-sm font-semibold text-ink">Add to this section</p>
                    {selAp && <button type="button" className={btn + ' mt-3'} onClick={() => setSlot({ key: 'addon-' + selAp, idx: 0, multi: true })}>Change photo</button>}
                    <div className="mt-3 flex gap-1 rounded-full border border-black/10 bg-white p-1">
                      {([['layers', 'Layers'], ['elements', 'Elements'], ['content', 'Content']] as const).map(([k, lb]) => (
                        <button key={k} type="button" onClick={() => setAddTab(addTab === k ? '' : k)} className={'flex-1 rounded-full px-3 py-2 text-sm font-medium transition ' + (addTab === k ? 'bg-twilight text-white shadow-sm' : 'text-ink hover:bg-black/5')}>{lb}</button>
                      ))}
                    </div>
                    {addTab === 'layers' && (
                      <div className="mt-3 max-h-80 divide-y divide-line overflow-y-auto rounded-2xl border border-line bg-white p-1">
                        {layers.length === 0 && <p className="text-xs text-ink-soft">Nothing in this section yet.</p>}
                        {layers.length > 1 && <p className="px-3 py-2 text-[11px] text-ink-soft">Top of the list sits in front. Use the arrows to move something in front of or behind the others.</p>}
                        {layerOrdered.map((l, pos) => (
                          <div key={l.id + l.ad} className={'flex items-center gap-2 px-3 py-2.5 text-sm ' + (selBox === l.id ? 'bg-[#EEF5FB]' : 'bg-white') + (l.hidden ? ' opacity-50' : '')}>
                            <button type="button" className="flex min-w-0 flex-1 items-center gap-2 text-left text-ink" onClick={() => { try { frameRef.current?.contentWindow?.postMessage({ type: 'camrhia-pick', key: selSec, id: l.id }, '*') } catch { /* ignore */ } }}>
                              <span className="w-4 shrink-0 text-center text-twilight">{l.kind === 'text' ? 'T' : l.kind === 'photo' ? '\u25A3' : '\u2014'}</span>
                              <span className="truncate">{l.label}</span>
                            </button>
                            <span className="flex shrink-0 gap-0.5">
                              <button type="button" title="Bring forward" disabled={pos === 0} onClick={() => moveZ(pos, -1)} className="rounded-md px-1.5 py-0.5 text-xs text-ink-soft hover:bg-black/5 hover:text-ink disabled:opacity-25">▲</button>
                              <button type="button" title="Send backward" disabled={pos === layerOrdered.length - 1} onClick={() => moveZ(pos, 1)} className="rounded-md px-1.5 py-0.5 text-xs text-ink-soft hover:bg-black/5 hover:text-ink disabled:opacity-25">▼</button>
                            </span>
                          </div>
                        ))}
                      </div>
                    )}
                    {(addTab === 'elements' || addTab === 'content') && (
                      <div className="mt-3 grid gap-2" style={{ gridTemplateColumns: "repeat(3, minmax(0, 1fr))" }}>
                        {(addTab === 'elements' ? [['line', 'Line'], ['circle', 'Circle'], ['x', 'X mark'], ['arrow', 'Arrow'], ['rect', 'Rectangle'], ['star', 'Star'], ['heart', 'Heart']] : [['text', 'Text'], ['button', 'Button'], ['photo', 'Photo'], ['badge', 'Badge'], ['quote', 'Quote'], ['social', 'Social']]).map(([t, lb]) => {
                          const ic: Record<string, React.ReactNode> = {
                            line: <path d="M4 12h16" />,
                            circle: <circle cx="12" cy="12" r="8" />,
                            x: <path d="M6 6l12 12M18 6L6 18" />,
                            arrow: <path d="M4 12h15M14 7l5 5-5 5" />,
                            rect: <rect x="4" y="6" width="16" height="12" rx="2" />,
                            star: <path d="M12 4l2.4 5 5.4.7-4 3.8 1 5.4-4.8-2.6-4.8 2.6 1-5.4-4-3.8 5.4-.7z" />,
                            heart: <path d="M12 19s-7-4.4-7-9.5A3.8 3.8 0 0 1 12 8a3.8 3.8 0 0 1 7 1.5C19 14.6 12 19 12 19z" />,
                            text: <path d="M5 6h14M12 6v13" />,
                            button: <><rect x="3" y="8" width="18" height="8" rx="4" /><path d="M9 12h6" /></>,
                            photo: <><rect x="4" y="5" width="16" height="14" rx="2" /><circle cx="9" cy="10" r="1.5" /><path d="M5 17l5-4 4 3 3-2 3 2" /></>,
                            badge: <><rect x="3" y="8" width="18" height="8" rx="4" /><circle cx="8" cy="12" r="1" /></>,
                            quote: <path d="M9 8c-2 .5-3 2-3 4v3h4v-4H8M17 8c-2 .5-3 2-3 4v3h4v-4h-2" />,
                            social: <><rect x="4" y="4" width="16" height="16" rx="5" /><circle cx="12" cy="12" r="3.6" /><circle cx="16.6" cy="7.4" r=".8" /></>,
                          }
                          return (
                            <button key={t} type="button" className="flex flex-col items-center gap-1.5 rounded-xl border border-line bg-white px-1 py-3 text-xs font-medium text-ink transition hover:border-[#9CC4E4] hover:bg-[#EEF5FB]" onClick={() => { addAddon(t); setAddTab('') }}>
                              <svg viewBox="0 0 24 24" width="26" height="26" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" className="text-twilight">{ic[t]}</svg>
                              {lb}
                            </button>
                          )
                        })}
                      </div>
                    )}
                  </div>
                )
              })()}

                    </>
                  ) : (
                    /* DEFAULT: Clean Page Section List */
                    <div className="flex flex-col gap-3">
                      {curPage === 'bpages' && (
                        <div className="rounded-xl border border-[#EADFD6] bg-[#FFFCF8] p-3">
                          <p className="text-xs font-semibold text-ink">Blog posts</p>
                          <div className="mt-2 flex flex-wrap gap-1.5">
                            {Array.from({ length: bpCount }, (_, i) => (
                              <button key={i} type="button" onClick={() => { setBpIdx(i); setSelSec('bp' + i); setPick(null) }} className={'h-8 w-8 rounded-full border text-xs font-medium transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-twilight ' + (bpI === i ? 'border-twilight bg-twilight text-white' : 'border-[#EADFD6] bg-white text-ink hover:border-twilight/60')}>{i + 1}</button>
                            ))}
                          </div>
                        </div>
                      )}
                      {curPage === 'gpages' && (
                        <div className="rounded-xl border border-[#EADFD6] bg-[#FFFCF8] p-3">
                          <p className="text-xs font-semibold text-ink">Gallery pages</p>
                          <div className="mt-2 flex flex-wrap gap-1.5">
                            {Array.from({ length: phCountFor(String((set as any).galindex?.layout ?? '')) }, (_, i) => (
                              <button key={i} type="button" onClick={() => { setGpIdx(i); setSelSec('gpg' + i); setPick(null) }} className={'h-8 w-8 rounded-full border text-xs font-medium transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-twilight ' + (gpIdx === i ? 'border-twilight bg-twilight text-white' : 'border-[#EADFD6] bg-white text-ink hover:border-twilight/60')}>{i + 1}</button>
                            ))}
                          </div>
                        </div>
                      )}

                      <div className="flex items-center justify-between">
                        <p className="text-xs font-semibold uppercase tracking-wider text-ink-soft">
                          {pageSections.length + (curPage === 'home' ? 1 : 0)} sections
                        </p>
                        <button
                          type="button"
                          onClick={() => setAddAt({ index: pageSections.length, afterKey: pageSections[pageSections.length - 1] ?? null })}
                          className="inline-flex items-center gap-1 whitespace-nowrap rounded-full bg-twilight px-3 py-1.5 text-xs font-medium text-white transition hover:opacity-90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-twilight"
                        >
                          <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" aria-hidden="true"><path d="M12 5v14M5 12h14" /></svg>
                          Add a section
                        </button>
                      </div>

                      {/* Pinned Hero row on Home */}
                      {curPage === 'home' && (
                        <div className="flex items-center gap-2 rounded-xl border border-[#EADFD6] bg-[#FFFCF8] p-2.5 shadow-[0_4px_14px_-8px_rgba(42,31,36,0.16)] transition hover:border-twilight/60">
                          <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-lg bg-[#F3EBE1] text-ink-soft" title="Pinned at top">
                            <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><rect x="3" y="4" width="18" height="16" rx="2" /><path d="M3 10h18" /></svg>
                          </span>
                          <button type="button" onClick={() => focusSecInCanvas('hero')} className="min-w-0 flex-1 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-twilight rounded">
                            <p className="truncate text-sm font-medium text-ink">Hero banner</p>
                            <p className="truncate text-[11px] text-ink-soft">Top of your homepage</p>
                          </button>
                          <button type="button" onClick={() => { setSelSec('hero'); setLayoutPickerFor('hero') }} className="whitespace-nowrap rounded-full border border-[#EADFD6] bg-[#FBF6F0] px-2.5 py-1 text-[11px] font-medium text-ink transition hover:border-twilight/60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-twilight">
                            Swap look
                          </button>
                        </div>
                      )}

                      {/* Special page rows (About / Galleries / Booking / Blog) */}
                      {(curPage === 'about' || curPage === 'galleries' || curPage === 'booking' || curPage === 'blog') && (() => {
                        const mainKey = curPage === 'about' ? 'aboutpage' : curPage === 'galleries' ? 'galpage' : curPage === 'booking' ? 'booking' : 'blog'
                        return (
                          <div className="flex items-center gap-2 rounded-xl border border-[#EADFD6] bg-[#FFFCF8] p-2.5 shadow-[0_4px_14px_-8px_rgba(42,31,36,0.16)] transition hover:border-twilight/60">
                            <button type="button" onClick={() => focusSecInCanvas(mainKey)} className="min-w-0 flex-1 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-twilight rounded">
                              <p className="truncate text-sm font-medium text-ink">{secTitle(mainKey)}</p>
                              <p className="truncate text-[11px] text-ink-soft">Main layout for this page</p>
                            </button>
                            <button type="button" onClick={() => { setSelSec(mainKey); setLayoutPickerFor(mainKey) }} className="whitespace-nowrap rounded-full border border-[#EADFD6] bg-[#FBF6F0] px-2.5 py-1 text-[11px] font-medium text-ink transition hover:border-twilight/60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-twilight">
                              Swap look
                            </button>
                          </div>
                        )
                      })()}

                      {/* Reorderable section rows */}
                      <div className="flex flex-col gap-2">
                        {pageSections.map((k, idx) => {
                          const isHid = hiddenList.includes(k)
                          const isOver = dragOverIdx === idx && dragSecIdx !== null && dragSecIdx !== idx
                          const hasPicker = !!pickerForSection(k, String((set as any).bookDesign ?? ''))
                          return (
                            <div
                              key={k}
                              draggable
                              onDragStart={(e) => { setDragSecIdx(idx); e.dataTransfer.effectAllowed = 'move' }}
                              onDragOver={(e) => { e.preventDefault(); setDragOverIdx(idx) }}
                              onDragLeave={() => setDragOverIdx((v) => (v === idx ? null : v))}
                              onDrop={(e) => {
                                e.preventDefault()
                                if (dragSecIdx !== null && dragSecIdx !== idx) reorderPageSections(dragSecIdx, idx)
                                setDragSecIdx(null); setDragOverIdx(null)
                              }}
                              onDragEnd={() => { setDragSecIdx(null); setDragOverIdx(null) }}
                              className={
                                'flex items-center gap-1.5 rounded-xl border bg-[#FFFCF8] p-2 transition duration-150 ' +
                                (isOver ? 'border-twilight ring-2 ring-twilight/30' : 'border-[#EADFD6] hover:border-twilight/50') +
                                (isHid ? ' opacity-60' : '')
                              }
                            >
                              {/* Drag handle */}
                              <span className="flex h-7 w-5 shrink-0 cursor-grab items-center justify-center text-ink-soft/60 active:cursor-grabbing" aria-hidden="true" title="Drag to reorder">
                                <svg width="12" height="12" viewBox="0 0 24 24" fill="currentColor">
                                  <circle cx="9" cy="6" r="2" /><circle cx="15" cy="6" r="2" />
                                  <circle cx="9" cy="12" r="2" /><circle cx="15" cy="12" r="2" />
                                  <circle cx="9" cy="18" r="2" /><circle cx="15" cy="18" r="2" />
                                </svg>
                              </span>
                              <button type="button" onClick={() => focusSecInCanvas(k)} className="min-w-0 flex-1 rounded py-0.5 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-twilight">
                                <p className="truncate text-sm font-medium text-ink">{secTitle(k)}</p>
                                {isHid && <p className="text-[11px] text-ink-soft">Hidden from visitors</p>}
                              </button>
                              {/* Keyboard Up / Down */}
                              <button
                                type="button"
                                disabled={idx === 0}
                                aria-label={'Move ' + secTitle(k) + ' up'}
                                onClick={() => reorderPageSections(idx, idx - 1)}
                                className="flex h-7 w-6 items-center justify-center rounded-lg text-ink-soft transition hover:bg-[#F3EBE1] hover:text-ink disabled:opacity-30 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-twilight"
                              >
                                <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="m18 15-6-6-6 6" /></svg>
                              </button>
                              <button
                                type="button"
                                disabled={idx === pageSections.length - 1}
                                aria-label={'Move ' + secTitle(k) + ' down'}
                                onClick={() => reorderPageSections(idx, idx + 1)}
                                className="flex h-7 w-6 items-center justify-center rounded-lg text-ink-soft transition hover:bg-[#F3EBE1] hover:text-ink disabled:opacity-30 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-twilight"
                              >
                                <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="m6 9 6 6 6-6" /></svg>
                              </button>
                              {hasPicker && (
                                <button
                                  type="button"
                                  title="Swap look"
                                  aria-label={'Swap look for ' + secTitle(k)}
                                  onClick={() => { setSelSec(k); setLayoutPickerFor(k) }}
                                  className="flex h-7 w-7 items-center justify-center rounded-lg text-ink-soft transition hover:bg-[#F3EBE1] hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-twilight"
                                >
                                  <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><rect x="3" y="3" width="7" height="7" rx="1" /><rect x="14" y="3" width="7" height="7" rx="1" /><rect x="3" y="14" width="7" height="7" rx="1" /><rect x="14" y="14" width="7" height="7" rx="1" /></svg>
                                </button>
                              )}
                              <button
                                type="button"
                                title={isHid ? 'Show section' : 'Hide section'}
                                aria-label={(isHid ? 'Show ' : 'Hide ') + secTitle(k)}
                                onClick={() => toggleSec(k)}
                                className="flex h-7 w-7 items-center justify-center rounded-lg text-ink-soft transition hover:bg-[#F3EBE1] hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-twilight"
                              >
                                {isHid ? (
                                  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M9.88 9.88a3 3 0 1 0 4.24 4.24" /><path d="M10.73 5.08A10.43 10.43 0 0 1 12 5c7 0 10 7 10 7a13.16 13.16 0 0 1-1.67 2.68" /><path d="M6.61 6.61A13.526 13.526 0 0 0 2 12s3 7 10 7a9.74 9.74 0 0 0 5.39-1.61" /><line x1="2" x2="22" y1="2" y2="22" /></svg>
                                ) : (
                                  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M2 12s3-7 10-7 10 7 10 7-3 7-10 7-10-7-10-7Z" /><circle cx="12" cy="12" r="3" /></svg>
                                )}
                              </button>
                            </div>
                          )
                        })}
                        {pageSections.length === 0 && curPage !== 'home' && (
                          <div className="rounded-xl border border-dashed border-[#EADFD6] bg-[#FFFCF8] p-4 text-center">
                            <p className="text-xs text-ink-soft">No extra sections on this page yet.</p>
                          </div>
                        )}
                      </div>

                      <p className="pt-1 text-center text-[11px] text-ink-soft">
                        Tip: hover between sections on the preview to drop a new one right there.
                      </p>
                    </div>
                  )}
                </>
              )}

              {/* DESIGN RAIL TAB */}
              {railTab === 'design' && (
                <div className="space-y-5">
                  <div className="rounded-2xl border border-[#EADFD6] bg-[#FFFCF8] p-3.5">
                    <p className="mb-2 text-sm font-semibold text-ink">Whole-site look</p>
                    {renderStep('style')}
                  </div>
                  <div className="rounded-2xl border border-[#EADFD6] bg-[#FFFCF8] p-3.5">
                    <p className="mb-2 text-sm font-semibold text-ink">Colors</p>
                    {renderStep('colors')}
                  </div>
                  <div className="rounded-2xl border border-[#EADFD6] bg-[#FFFCF8] p-3.5">
                    <p className="mb-2 text-sm font-semibold text-ink">Fonts & buttons</p>
                    {renderStep('type')}
                  </div>
                  {(kitNow.themes ?? []).length > 0 && (
                    <div className="rounded-2xl border border-[#EADFD6] bg-[#FFFCF8] p-3.5">
                      <p className="mb-2 text-sm font-semibold text-ink">Saved themes</p>
                      <div className="flex flex-wrap gap-1.5">
                        {(kitNow.themes as any[]).map((t) => (
                          <span key={t.name} className="inline-flex items-center overflow-hidden rounded-full border border-[#EADFD6] bg-white text-xs text-ink">
                            <button type="button" className="px-3 py-1.5 transition hover:bg-[#F3EBE1]" onClick={() => { void commit((n) => applyKitOps(n, { theme: t.name })) }}>{t.name}</button>
                            <button type="button" aria-label={'Delete ' + t.name} className="px-2 py-1.5 text-ink-soft transition hover:text-red-600" onClick={() => { void commit((n) => { const k = kitOf(n); k.themes = k.themes.filter((q: any) => q.name !== t.name) }) }}>×</button>
                          </span>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              )}

              {/* SETTINGS RAIL TAB */}
              {railTab === 'settings' && (
                <div className="space-y-4">
                  <div className="rounded-2xl border border-[#EADFD6] bg-[#FFFCF8] p-4">
                    <p className="text-sm font-semibold text-ink">Search listing</p>
                    <p className="mt-1 text-xs text-ink-soft">How your studio appears on Google and link previews. Leave blank to use your studio name and city.</p>
                    <div className="mt-3 rounded-xl border border-[#EADFD6] bg-[#FBF6F0] p-3">
                      <p className="truncate text-[11px] text-ink-soft">{siteUrl || 'your-studio.camrhia.com'}</p>
                      <p className="mt-0.5 truncate text-sm font-semibold text-ink">{seoTitleVal || ((form as any).studio_name || 'Your Studio Name')}</p>
                      <p className="mt-0.5 line-clamp-2 text-xs text-ink-soft">{seoDescVal || 'Your photography portfolio, stories, and easy date inquiry.'}</p>
                    </div>
                    <label className="mt-3 block text-xs font-medium text-ink">
                      <span className="flex justify-between"><span>Page title</span><span className="tabular-nums text-ink-soft">{seoTitleVal.length}/70</span></span>
                      <input
                        defaultValue={seoTitleVal}
                        maxLength={70}
                        onBlur={(e) => {
                          const v = e.target.value.trim().slice(0, 70)
                          void commit((n) => { const x: any = (n.site_settings = n.site_settings ?? {}); x.seo = { ...(x.seo ?? {}), title: v } })
                        }}
                        className="mt-1 w-full rounded-xl border border-[#EADFD6] bg-white px-3 py-2 text-sm text-ink outline-none focus:border-twilight"
                      />
                    </label>
                    <label className="mt-3 block text-xs font-medium text-ink">
                      <span className="flex justify-between"><span>Description</span><span className="tabular-nums text-ink-soft">{seoDescVal.length}/160</span></span>
                      <textarea
                        defaultValue={seoDescVal}
                        maxLength={160}
                        rows={3}
                        onBlur={(e) => {
                          const v = e.target.value.trim().slice(0, 160)
                          void commit((n) => { const x: any = (n.site_settings = n.site_settings ?? {}); x.seo = { ...(x.seo ?? {}), description: v } })
                        }}
                        className="mt-1 w-full rounded-xl border border-[#EADFD6] bg-white px-3 py-2 text-sm text-ink outline-none focus:border-twilight"
                      />
                    </label>
                  </div>

                  <div className="rounded-2xl border border-[#EADFD6] bg-[#FFFCF8] p-4">
                    <p className="mb-2 text-sm font-semibold text-ink">Social links</p>
                    {renderStep('social')}
                  </div>

                  <div className="rounded-2xl border border-[#EADFD6] bg-[#FFFCF8] p-4 space-y-2.5">
                    <p className="text-sm font-semibold text-ink">Website address</p>
                    {siteUrl && (
                      <div className="flex items-center justify-between gap-2 rounded-xl border border-[#EADFD6] bg-[#FBF6F0] px-3 py-2">
                        <span className="truncate font-mono text-xs text-ink [font-variant-numeric:slashed-zero]">{siteUrl}</span>
                        <button type="button" onClick={() => { try { void navigator.clipboard.writeText('https://' + siteUrl) } catch {} setCopiedLink(true); setTimeout(() => setCopiedLink(false), 2000) }} className="whitespace-nowrap rounded-full bg-white px-2.5 py-1 text-xs font-medium text-ink border border-[#EADFD6] hover:border-twilight/60">
                          {copiedLink ? 'Copied' : 'Copy'}
                        </button>
                      </div>
                    )}
                    <button type="button" onClick={() => router.push('/website/domain')} className="w-full whitespace-nowrap rounded-xl border border-[#EADFD6] bg-white px-4 py-2.5 text-left text-sm font-medium text-ink transition hover:border-twilight/60">
                      Connect a custom domain →
                    </button>
                    <button type="button" onClick={() => { setFullWalk(true); setReview(true); setSetupFinished(false) }} className="w-full whitespace-nowrap rounded-xl border border-[#EADFD6] bg-white px-4 py-2.5 text-left text-sm font-medium text-ink transition hover:border-twilight/60">
                      ← Walkthrough
                    </button>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* Collapsible Camri chat drawer */}
          <div className="relative shrink-0 border-t border-[#EADFD6] bg-[#FFFCF8]">
            <button
              type="button"
              onClick={() => setChatOpen((o) => !o)}
              aria-expanded={chatOpen}
              className="flex w-full items-center justify-between gap-2 px-4 py-2.5 text-left transition hover:bg-[#FBF6F0] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-twilight"
            >
              <span className="flex items-center gap-2 text-xs font-semibold text-ink">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src="/camri/02_sitting_waving.png" alt="" className="h-6 w-auto" />
                Ask Camri for help
              </span>
              <span className="flex items-center gap-1.5 text-[11px] font-medium text-ink-soft">
                {camBusy ? 'Thinking…' : chatOpen ? 'Hide' : 'Open'}
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className={'transition-transform duration-150 ' + (chatOpen ? 'rotate-180' : '')} aria-hidden="true">
                  <path d="m18 15-6-6-6 6" />
                </svg>
              </span>
            </button>
            {chatOpen && (
              <div className="border-t border-[#EADFD6] bg-[#FBF6F0] px-4 pb-3 pt-2.5">
                {(camBusy || msgs.length > 0) && (
                  <div className="mb-2 max-h-28 overflow-y-auto rounded-xl border border-[#EADFD6] bg-white px-3 py-2 text-xs leading-relaxed text-ink">
                    {camBusy ? <CamriTyping /> : msgs[msgs.length - 1].text}
                  </div>
                )}
                <form onSubmit={(e) => { e.preventDefault(); send(input) }} className="flex gap-2">
                  <input value={input} onChange={(e) => setInput(e.target.value)} placeholder={'Ask Camri to adjust ' + pageLabel(curPage)} className="min-w-0 flex-1 rounded-xl border border-[#EADFD6] bg-white px-3 py-2 text-xs text-ink outline-none focus:border-twilight" />
                  <button type="submit" className={accentBtn + ' whitespace-nowrap !px-3.5 !py-2 !text-xs'}>Send</button>
                </form>
              </div>
            )}
          </div>
        </div>

        {/* Sticky Publish / Preview footer */}
        {pubMsg && <p className="border-t border-[#EADFD6] bg-[#FFFCF8] px-4 py-2 text-center text-xs font-medium text-ink-soft">{pubMsg}</p>}
        {pubCheck && (
          <div role="alertdialog" aria-label="Before you publish" className="mx-3 mt-2 rounded-xl border border-[#8C6B3F]/40 bg-[#FFFCF8] p-3">
            <p className="text-xs font-semibold text-ink">Before you go live</p>
            <ul className="mt-1.5 list-disc space-y-1 pl-4 text-xs text-ink">
              {pubCheck.map((t) => <li key={t}>{t}</li>)}
            </ul>
            <div className="mt-2.5 flex flex-wrap gap-2">
              <button type="button" onClick={() => setPubCheck(null)} className="whitespace-nowrap rounded-full border border-[#EADFD6] bg-white px-3 py-1.5 text-xs font-semibold text-ink">Keep editing</button>
              <button type="button" onClick={() => { void publish(true) }} className="whitespace-nowrap rounded-full bg-twilight px-3 py-1.5 text-xs font-semibold text-white">Go live anyway</button>
            </div>
          </div>
        )}
        {confirmDiscard && (
          <div role="alertdialog" aria-label="Discard changes" className="mx-3 mt-2 rounded-xl border border-[#8C6B3F]/40 bg-[#FFFCF8] p-3">
            <p className="text-xs text-ink">Discard every change since you last went live? Your live site stays untouched.</p>
            <div className="mt-2.5 flex flex-wrap gap-2">
              <button type="button" onClick={() => setConfirmDiscard(false)} className="whitespace-nowrap rounded-full border border-[#EADFD6] bg-white px-3 py-1.5 text-xs font-semibold text-ink">Keep editing</button>
              <button type="button" onClick={() => { void discardDraft() }} className="whitespace-nowrap rounded-full bg-twilight px-3 py-1.5 text-xs font-semibold text-white">Discard changes</button>
            </div>
          </div>
        )}
        <div className="flex flex-col gap-2 border-t border-[#EADFD6] bg-[#FFFCF8] px-4 py-3">
          <div className="flex items-center justify-between gap-2">
            <p className="truncate text-xs font-medium text-ink-soft" aria-live="polite">
              {saveState === 'saving' ? 'Saving your draft…' : saveState === 'error' ? 'Not saved. Check connection.' : dirty ? 'Draft saved · unpublished changes' : 'Your site is up to date.'}
            </p>
            {dirty && !confirmDiscard && (
              <button type="button" onClick={() => setConfirmDiscard(true)} className="whitespace-nowrap text-xs font-medium text-ink-soft underline underline-offset-2 hover:text-ink">
                Discard
              </button>
            )}
          </div>
          <div className="flex items-center gap-2">
            <button type="button" onClick={() => setFull(true)} className="flex-1 whitespace-nowrap rounded-xl border border-[#EADFD6] bg-[#FBF6F0] py-2.5 text-sm font-medium text-ink transition hover:bg-[#F3EBE1] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-twilight">
              Preview
            </button>
            <button type="button" onClick={() => { void publish() }} disabled={busy} className="relative flex-1 whitespace-nowrap rounded-xl bg-twilight py-2.5 text-sm font-medium text-white shadow-[0_8px_20px_-8px_rgba(42,31,36,0.35)] transition hover:opacity-90 disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-twilight focus-visible:ring-offset-1">
              {ent.showcase || ent.loading ? 'Go live' : 'Upgrade'}
              {dirty && <span className="absolute -right-1 -top-1 h-2.5 w-2.5 rounded-full bg-[#D9B36A] ring-2 ring-[#FFFCF8]" aria-hidden="true" />}
            </button>
          </div>
        </div>
      </aside>

      {/* Main area: single-row top bar + preview canvas */}
      <main className="relative flex min-h-0 min-w-0 flex-1 flex-col bg-[#EDE5DC]">
        <header className="flex shrink-0 items-center justify-between gap-2 border-b border-[#EADFD6] bg-[#FFFCF8] px-3 py-2 md:px-4">
          {/* Left: page tabs with tidy horizontal overflow */}
          <div className="flex min-w-0 flex-1 items-center gap-1 overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
            {full && (
              <button type="button" onClick={() => setFull(false)} className="mr-1 shrink-0 whitespace-nowrap rounded-full bg-twilight px-3.5 py-1.5 text-xs font-medium text-white transition hover:opacity-90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-twilight">
                ← Back to editor
              </button>
            )}
            {chosenPages.map((k) => {
              const active = curPage === k
              return (
                <button
                  key={k}
                  type="button"
                  onClick={() => setCurPage(k)}
                  className={
                    'shrink-0 whitespace-nowrap rounded-full px-3 py-1.5 text-xs font-medium transition duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-twilight ' +
                    (active ? 'bg-twilight text-white shadow-sm' : 'text-ink-soft hover:bg-[#F3EBE1] hover:text-ink')
                  }
                >
                  {pageLabel(k)}
                </button>
              )
            })}
          </div>

          {/* Right: autosave indicator, undo/redo icons, device icons, copy link */}
          <div className="flex shrink-0 items-center gap-1.5">
            {!full && (
              <span
                aria-live="polite"
                className={
                  'hidden items-center gap-1.5 whitespace-nowrap rounded-full px-2.5 py-1 text-xs font-medium sm:inline-flex ' +
                  (saveState === 'error' ? 'bg-red-50 text-red-700' : saveState === 'saving' ? 'bg-[#F3EBE1] text-ink-soft' : 'bg-[#FBF6F0] text-ink-soft')
                }
              >
                <span className={'h-1.5 w-1.5 rounded-full ' + (saveState === 'error' ? 'bg-red-600' : saveState === 'saving' ? 'animate-pulse bg-[#D9B36A]' : 'bg-[#5E7F5A]')} aria-hidden="true" />
                {saveState === 'saving' ? 'Saving…' : saveState === 'error' ? 'Not saved' : 'Saved'}
              </span>
            )}
            {!full && (
              <div className="flex items-center rounded-full border border-[#EADFD6] bg-[#FBF6F0] p-0.5">
                <button type="button" onClick={() => { void undo() }} disabled={history.length === 0} title="Undo (Cmd+Z)" aria-label="Undo" className="flex h-7 w-7 items-center justify-center rounded-full text-ink-soft transition hover:bg-white hover:text-ink disabled:opacity-35 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-twilight">
                  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M9 14 4 9l5-5" /><path d="M4 9h10.5a5.5 5.5 0 0 1 5.5 5.5v0a5.5 5.5 0 0 1-5.5 5.5H11" /></svg>
                </button>
                <button type="button" onClick={() => { void redoLast() }} disabled={redo.length === 0} title="Redo (Shift+Cmd+Z)" aria-label="Redo" className="flex h-7 w-7 items-center justify-center rounded-full text-ink-soft transition hover:bg-white hover:text-ink disabled:opacity-35 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-twilight">
                  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="m15 14 5-5-5-5" /><path d="M20 9H9.5A5.5 5.5 0 0 0 4 14.5v0A5.5 5.5 0 0 0 9.5 20H13" /></svg>
                </button>
              </div>
            )}
            <div role="group" aria-label="Preview size" className="flex items-center rounded-full border border-[#EADFD6] bg-[#FBF6F0] p-0.5">
              {([
                ['desktop', 'Desktop preview', 'M3 4h18v12H3z M8 20h8 M12 16v4'],
                ['tablet', 'Tablet preview', 'M5 2h14a1 1 0 0 1 1 1v18a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V3a1 1 0 0 1 1-1z M12 18h.01'],
                ['phone', 'Phone preview', 'M7 2h10a1 1 0 0 1 1 1v18a1 1 0 0 1-1 1H7a1 1 0 0 1-1-1V3a1 1 0 0 1 1-1z M12 18h.01'],
              ] as const).map(([d, lbl, ic]) => (
                <button key={d} type="button" onClick={() => setDevice(d)} title={lbl} aria-label={lbl} aria-pressed={device === d} className={'flex h-7 w-7 items-center justify-center rounded-full transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-twilight ' + (device === d ? 'bg-twilight text-white shadow-sm' : 'text-ink-soft hover:bg-white hover:text-ink')}>
                  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={ic} /></svg>
                </button>
              ))}
            </div>
            {!full && siteUrl && (
              <button
                type="button"
                title="Copy website link"
                aria-label="Copy website link"
                onClick={() => { try { void navigator.clipboard.writeText('https://' + siteUrl) } catch {} setCopiedLink(true); setTimeout(() => setCopiedLink(false), 2000) }}
                className="inline-flex h-8 items-center gap-1.5 whitespace-nowrap rounded-full border border-[#EADFD6] bg-[#FBF6F0] px-2.5 text-xs font-medium text-ink-soft transition hover:bg-white hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-twilight"
              >
                <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71" /><path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71" /></svg>
                <span className="hidden lg:inline">{copiedLink ? 'Copied' : 'Copy link'}</span>
              </button>
            )}
          </div>
        </header>

        <div className="min-h-0 flex-1 p-2.5 md:p-3.5">
          <div ref={boxRef} className="relative h-full overflow-hidden rounded-2xl border border-[#EADFD6] bg-[#E6DDD3] shadow-[0_12px_32px_-16px_rgba(42,31,36,0.28)]">
            {form.public_token ? (
              <div className="flex h-full justify-center">
                <iframe ref={frameRef} src={previewSrc} title="Website preview" onLoad={() => { sendAccent(); setTimeout(() => { sendAccent(); setFrameBusy(false) }, 300) }} style={{ width: device === 'phone' ? 390 : device === 'tablet' ? 820 : '100%', maxWidth: '100%', height: '100%', border: 0, background: '#fff', opacity: frameBusy ? 0 : 1, transition: 'opacity 220ms ease, width 220ms cubic-bezier(.22,1,.36,1)' }} />
                <div className={'pointer-events-none absolute inset-0 flex items-center justify-center transition-opacity duration-200 ' + (frameBusy ? 'opacity-100' : 'opacity-0')}>
                  <span className="rounded-full border border-[#EADFD6] bg-[#FFFCF8]/95 px-4 py-2 text-xs font-medium text-ink-soft shadow-sm">Loading {pageLabel(curPage)}…</span>
                </div>
              </div>
            ) : (
              <p className="p-8 text-center text-sm text-ink-soft">Your website link isn&apos;t set up yet. Finish setting up your portfolio in the app first.</p>
            )}

            {/* Floating dark text formatting bar anchored above the selected text */}
            {!full && pick && (() => {
              const el = (set.el?.[pick.key] ?? {}) as Record<string, any>
              const ad = ((((form.site_settings ?? {}) as any).addons ?? []) as any[]).find((a) => a && a.k === pick.key && a.t === 'button')
              const swatches = Array.from(new Set([form?.site_accent, set.colors?.bg, set.colors?.text, ...PICK_COLORS].filter((c): c is string => typeof c === 'string' && /^#[0-9a-fA-F]{6}$/.test(c))))
              return (
                <TextToolbar
                  containerWidth={boxSize.w}
                  containerHeight={boxSize.h}
                  rect={{ x: pick.left, y: pick.top, w: pick.w ?? 100, h: pick.h ?? 28 }}
                  label={PICK_LABELS[pick.key] ?? 'Text'}
                  fontValue={String(el.font ?? (pick.key === 'hero_headline' ? (set.hero?.headline_font ?? curHead) : curBody))}
                  fontOptions={FONT_IDS.map((id) => ({ id, label: fname(id), family: fam(id) }))}
                  colorValue={String(el.color ?? pick.color ?? '#2A1F24')}
                  sizeValue={Number(el.size) || pick.size || 16}
                  opValue={typeof el.op === 'number' ? el.op : (pick.op ?? 1)}
                  shbValue={Number(el.shb) || 0}
                  shcValue={String(el.shc ?? '#000000')}
                  boldValue={typeof el.bold === 'boolean' ? el.bold : !!pick.bold}
                  italicValue={typeof el.italic === 'boolean' ? el.italic : !!pick.italic}
                  underlineValue={typeof el.underline === 'boolean' ? el.underline : !!pick.underline}
                  alignValue={String(el.align ?? pick.align ?? 'left')}
                  swatches={swatches}
                  linkUrl={ad ? String(ad.url ?? '') : null}
                  onLinkChange={ad ? (url) => { void commit((n) => { const x = (n.site_settings = n.site_settings ?? {}); x.addons = (Array.isArray(x.addons) ? x.addons : []).map((a: any) => (a && a.id === ad.id ? { ...a, url } : a)) }) } : undefined}
                  onLive={(patch: TextPropPatch) => setElProp(pick.key, patch, true)}
                  onCommit={(patch: TextPropPatch) => setElProp(pick.key, patch)}
                  onReset={() => resetEl(pick.key)}
                  onClose={() => { applyText(); setPick(null) }}
                />
              )
            })()}

            {/* Add a section overlay */}
            {!full && addAt && (
              <AddSectionOverlay
                existingKeys={pageSections}
                allowCustom={allowCustomHere}
                onSelect={handleAddSection}
                onClose={() => setAddAt(null)}
              />
            )}

            {/* Subtle toast with Undo */}
            {toast && (
              <div role="status" aria-live="polite" className="absolute bottom-4 left-1/2 z-40 flex -translate-x-1/2 items-center gap-3 rounded-full border border-white/15 bg-[#2A1F24]/95 px-4 py-2 text-xs font-medium text-[#FFFCF8] shadow-[0_12px_28px_-8px_rgba(42,31,36,0.45)]">
                <span>{toast.msg}</span>
                {toast.canUndo && (
                  <button type="button" onClick={() => { void undo(); setToast(null) }} className="whitespace-nowrap rounded-full bg-white/15 px-2.5 py-0.5 text-xs font-semibold text-[#FFFCF8] transition hover:bg-white/25">
                    Undo
                  </button>
                )}
              </div>
            )}
          {slot && (
            <div className="absolute inset-0 z-40 flex items-center justify-center bg-black/30 p-4" onClick={() => setSlot(null)}>
              <div onClick={(e) => e.stopPropagation()} className="max-h-[85%] w-full max-w-xl overflow-y-auto rounded-2xl border border-line bg-white p-4">
                <div className="flex items-center justify-between border-b border-[#EFE4D8] pb-2">
                  <p className="font-fraunces text-lg font-semibold text-ink">{slot.key === 'hero' && !slot.multi ? 'Choose your hero photos' : 'Choose a photo'}</p>
                  <button type="button" aria-label="Close" onClick={() => setSlot(null)} className="rounded-lg px-2 text-lg text-ink-soft hover:text-ink">×</button>
                </div>
                <div className="mt-3 flex flex-wrap items-center gap-1.5">
                  {([
                    ['all', 'All'],
                    ['hero', 'Hero'],
                    ['about', 'About'],
                    ['testimonials', 'Testimonials'],
                    ['gallery', 'From galleries'],
                  ] as const).map(([fk, fl]) => {
                    const cnt = fk === 'all' ? lib.length : lib.filter((ph) => (ph.section || 'hero') === fk).length
                    if (fk !== 'all' && cnt === 0) return null
                    const on = libFilter === fk
                    return (
                      <button
                        key={fk}
                        type="button"
                        onClick={() => setLibFilter(fk)}
                        className={'whitespace-nowrap rounded-full px-3 py-1 text-xs font-semibold transition focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-twilight ' + (on ? 'bg-twilight text-white' : 'border border-line bg-white text-ink-soft hover:border-twilight hover:text-ink')}
                      >
                        {fl} ({cnt})
                      </button>
                    )
                  })}
                </div>
                <div className="mt-3 flex max-h-[min(52svh,400px)] flex-wrap content-start gap-1.5 overflow-y-auto pr-1">
                  {lib.filter((ph) => libFilter === 'all' || (ph.section || 'hero') === libFilter).map((ph) => (
                    <button key={ph.id} type="button" onClick={() => chooseSlot(ph.storage_path)} style={{ width: 76, height: 76, flex: 'none' }} className={'relative overflow-hidden rounded-md border transition hover:ring-2 hover:ring-twilight focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-twilight ' + (slot.key === 'hero' && !slot.multi && (form?.site_settings?.hero?.photos ?? []).includes(ph.storage_path) ? 'border-twilight ring-2 ring-twilight' : 'border-line')}>
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img src={BASE + ph.storage_path} alt="" className="h-full w-full object-cover" />
                    </button>
                  ))}
                  <label style={{ width: 76, height: 76, flex: 'none' }} className="flex cursor-pointer items-center justify-center rounded-md border border-dashed border-twilight bg-white/60 px-1 text-center text-xs font-medium text-ink hover:bg-white">
                    <input type="file" accept="image/*" multiple className="hidden" onChange={(e) => { void addLib(e.target.files); e.target.value = '' }} />
                    {libBusy ? 'Uploading…' : '+ Add photos'}
                  </label>
                </div>
                {lib.length === 0 && !libBusy && <p className="mt-3 text-sm text-ink-soft">No photos yet. Upload some here, or add them in Website photos.</p>}
                <div className="mt-4 flex flex-wrap items-center justify-between gap-2">
                  <div className="flex gap-2">
                    <button type="button" className="whitespace-nowrap rounded-full border border-twilight bg-transparent px-4 py-2 text-sm font-medium text-ink transition hover:bg-black/5 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-twilight" onClick={() => chooseSlot(null)}>Use default</button>
                    <button type="button" className="whitespace-nowrap rounded-full bg-twilight px-5 py-2 text-sm font-medium text-white transition hover:opacity-90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-twilight" onClick={() => setSlot(null)}>Done</button>
                  </div>
                  <Link href="/galleries/photos" className="whitespace-nowrap text-xs font-semibold text-twilight underline-offset-2 hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-twilight">
                    Manage website photos →
                  </Link>
                </div>
              </div>
            </div>
          )}
          </div>
        </div>
      </main>
    </div>
  )
}
