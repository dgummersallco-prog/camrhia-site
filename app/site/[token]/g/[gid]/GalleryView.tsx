'use client'

import { Addons } from '../../Addons'

import { blogPosts } from '@/lib/blog'
import { useSiteBase } from '@/app/site/useSiteBase'
import React, { useEffect, useState } from 'react'
import Link from 'next/link'
import { PortfolioLightbox } from '../../../../p/[token]/PortfolioLightbox'
import { resolveTheme, NAV_DEFAULTS } from '@/lib/siteTheme'
import { SiteNav } from '../../SiteNav'
import { installPreviewGlow } from '@/lib/previewGlow'
import { phCountFor, phNameFor } from '@/lib/phGalleryNames'
import { installPreviewPick } from '@/lib/previewPick'
import { AboutCanvas } from '../../AboutCanvas'
import { galleryPhotosStarter } from '@/lib/aboutCanvas'
import { getHiddenGalleryIds } from '@/lib/siteGallerySettings'

const STORAGE_BASE = process.env.NEXT_PUBLIC_SUPABASE_URL
  ? `${process.env.NEXT_PUBLIC_SUPABASE_URL}/storage/v1/object/public/portfolio/`
  : ''
function photoUrl(path: string | null | undefined): string | null {
  return path ? ((path.startsWith('/') || path.startsWith('data:') || path.startsWith('http')) ? path : `${STORAGE_BASE}${path}`) : null
}

const PH_DIMS: [number, number][] = [[1200, 800], [800, 1000], [1000, 1000], [1200, 800], [800, 1200], [1200, 900]]
const phSvg = (w: number, h: number) => 'data:image/svg+xml;utf8,' + encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}"><rect width="${w}" height="${h}" fill="#EFECE7"/><g fill="none" stroke="#BDB7AD" stroke-width="${Math.round(w / 110)}" stroke-linejoin="round" stroke-linecap="round"><circle cx="${w * 0.58}" cy="${h * 0.37}" r="${w * 0.04}"/><path d="M${w * 0.35} ${h * 0.68} L${w * 0.48} ${h * 0.45} L${w * 0.56} ${h * 0.58} L${w * 0.61} ${h * 0.5} L${w * 0.7} ${h * 0.68} Z"/></g></svg>`)

export function GalleryView({ initial, token, gid }: { initial: Record<string, any>; token: string; gid: string }) {
  const [r, setR] = useState<Record<string, any>>(initial)
  const [isPreview, setIsPreview] = useState(false)

  useEffect(() => installPreviewGlow(), [])
  useEffect(() => installPreviewPick(), [])

  useEffect(() => {
    if (new URLSearchParams(window.location.search).get('preview') !== '1') return
    setIsPreview(true)
    function onMsg(e: MessageEvent) {
      const d = e.data as { type?: string; patch?: Record<string, any> } | null
      if (d && d.type === 'camrhia-preview' && d.patch) setR((prev) => ({ ...prev, ...d.patch }))
    }
    window.addEventListener('message', onMsg)
    window.parent?.postMessage({ type: 'camrhia-preview-ready', ...(() => { const seg = window.location.pathname.split('/').filter(Boolean); const base = seg[0] === 'site' ? 2 : 0; const rest = seg[base]; const page = rest === 'about' ? 'about' : rest === 'galleries' ? 'galleries' : rest === 'g' ? 'gallery' : rest === 'availability' ? 'availability' : !rest ? 'home' : null; return { page, gid: rest === 'g' ? seg[base + 1] ?? null : null } })() }, '*')
    return () => window.removeEventListener('message', onMsg)
  }, [])

  const qs = isPreview ? '?preview=1' : ''
  const base = useSiteBase(token)
  const homeHref = base || '/'
  const t = resolveTheme(r)
  const { accent, bg, ink, soft, line } = t
  const name: string = r.studio_name ?? r.display_name ?? 'Studio'
  const logo: string | null = null
  const head = { fontFamily: t.head, fontWeight: 500, letterSpacing: '0.01em' } as const

  const hiddenGalleryIds = getHiddenGalleryIds((r as any).site_settings)
  const galleries = ((r.site_galleries ?? []) as any[]).filter((g) => !hiddenGalleryIds.has(String(g.id)) && (g.photos ?? []).length > 0)
  const phIdx = isPreview && /^ph\d+$/.test(gid) && !galleries.some((g) => g.id === gid) ? Number(gid.slice(2)) : -1
  const phReal: any = phIdx >= 0 ? galleries[phIdx] : undefined
  const kIdx = phIdx >= 0 ? phIdx : galleries.findIndex((g) => g.id === gid)
  const kGid = 'ph' + kIdx
  const phLayout = String((r.site_settings as any)?.galindex?.layout ?? '')
  const phGal = phIdx >= 0 && !phReal ? { id: gid, title: (typeof (r.site_settings as any)?.galtext?.[gid]?.ptitle === 'string' ? String((r.site_settings as any).galtext[gid].ptitle) : phNameFor(phLayout, phIdx)), cover_photo_id: null, sections: [] as any[], photos: Array.from({ length: 12 }, (_, k) => ({ id: gid + '-' + k, storage_path: phSvg(PH_DIMS[k % 6][0], PH_DIMS[k % 6][1]), sort_order: k })) } : undefined
  const gal = galleries.find((g) => g.id === gid) ?? phReal ?? phGal
  const pageTitle = typeof (r.site_settings as any)?.galtext?.[kGid]?.ptitle === 'string' ? String((r.site_settings as any).galtext[kGid].ptitle) : gal?.title
  const GP_OK = ['masonry', 'grid', 'single', 'tall', 'editorial', 'lark', 'wren', 'finch', 'heron', 'swift', 'plover', 'egret', 'kestrel', 'osprey', 'sparrow']
  const ownL = (((r.site_settings as any)?.galpage?.byName ?? {}) as Record<string, string>)[(kIdx >= 0 ? (String((r.site_settings as any)?.galtext?.[kGid]?.name ?? '').trim() || (phIdx >= 0 && !phReal ? phNameFor(phLayout, phIdx) : String(gal?.title ?? '').trim())) : String(gal?.title ?? '').trim()).toLowerCase()]
  const layout0 = (GP_OK.includes(ownL) ? ownL : t.galpage.layout) as typeof t.galpage.layout

  useEffect(() => {
    if (!isPreview) return
    window.parent?.postMessage({ type: 'camrhia-galleries', list: galleries.map((x) => ({ id: x.id, title: x.title })) }, '*')
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isPreview, galleries.length])

  const [ord, setOrd] = useState<string[] | null>(null)
  useEffect(() => {
    if (!isPreview || !gal || (gal as any) === phGal) return
    const sorted = [...((gal as any).photos ?? [])].sort((a: any, b: any) => (a.sort_order ?? 0) - (b.sort_order ?? 0))
    const ordered = ord ? [...sorted].sort((a: any, b: any) => ord.indexOf(a.id) - ord.indexOf(b.id)) : sorted
    const byUrl = new Map<string, string>()
    ordered.forEach((p: any) => { const u = photoUrl(p.storage_path); if (u) byUrl.set(u, p.id) })
    const commitOrder = (ids: string[]) => {
      setOrd(ids)
      window.parent?.postMessage({ type: 'camrhia-reorder', ids }, '*')
    }
    const moveBy = (id: string, delta: number) => {
      const ids = ordered.map((p: any) => p.id as string)
      const i = ids.indexOf(id)
      const j = Math.max(0, Math.min(ids.length - 1, i + delta))
      if (i < 0 || i === j) return
      const [m] = ids.splice(i, 1)
      ids.splice(j, 0, m)
      commitOrder(ids)
    }
    const els = Array.from(document.querySelectorAll('img[data-zoom]')).map((e) => e as HTMLImageElement).filter((e) => byUrl.has(e.getAttribute('src') || ''))
    const cols = () => {
      if (!els.length) return 1
      const t0 = els[0].getBoundingClientRect().top
      return Math.max(1, els.filter((e) => Math.abs(e.getBoundingClientRect().top - t0) < 6).length)
    }
    let cur = ''
    let hideT: any = null
    const bar = document.createElement('div')
    bar.style.cssText = 'position:absolute;z-index:99999;display:none;gap:4px;padding:4px;background:rgba(0,0,0,.55);border-radius:10px;'
    const mk = (label: string, title: string, fn: () => void) => {
      const bt = document.createElement('button')
      bt.textContent = label
      bt.title = title
      bt.style.cssText = 'width:26px;height:26px;border:0;border-radius:8px;background:#fff;color:#2A1F24;font-size:12px;cursor:pointer;'
      bt.onclick = (ev) => { ev.preventDefault(); ev.stopPropagation(); fn() }
      bar.appendChild(bt)
    }
    mk('\u25C0', 'Move left', () => moveBy(cur, -1))
    mk('\u25B2', 'Move up', () => moveBy(cur, -cols()))
    mk('\u25BC', 'Move down', () => moveBy(cur, cols()))
    mk('\u25B6', 'Move right', () => moveBy(cur, 1))
    const hide = () => { hideT = setTimeout(() => { bar.style.display = 'none' }, 180) }
    const keep = () => { if (hideT) clearTimeout(hideT) }
    bar.addEventListener('mouseenter', keep)
    bar.addEventListener('mouseleave', hide)
    document.body.appendChild(bar)
    let drag: string | null = null
    const offs: Array<() => void> = []
    els.forEach((im) => {
      const id = byUrl.get(im.getAttribute('src') || '') as string
      im.draggable = true
      im.style.cursor = 'grab'
      const ds = (e: DragEvent) => { drag = id; e.dataTransfer?.setData('text/plain', id) }
      const dov = (e: DragEvent) => { e.preventDefault() }
      const dr = (e: DragEvent) => {
        e.preventDefault()
        if (!drag || drag === id) return
        const ids = ordered.map((p: any) => p.id as string)
        const from = ids.indexOf(drag)
        const to = ids.indexOf(id)
        drag = null
        if (from < 0 || to < 0) return
        const [m] = ids.splice(from, 1)
        ids.splice(to, 0, m)
        commitOrder(ids)
      }
      const en = () => {
        keep()
        cur = id
        const r = im.getBoundingClientRect()
        bar.style.left = r.left + window.scrollX + 8 + 'px'
        bar.style.top = r.top + window.scrollY + 8 + 'px'
        bar.style.display = 'flex'
      }
      im.addEventListener('dragstart', ds)
      im.addEventListener('dragover', dov)
      im.addEventListener('drop', dr)
      im.addEventListener('mouseenter', en)
      im.addEventListener('mouseleave', hide)
      offs.push(() => { im.removeEventListener('dragstart', ds); im.removeEventListener('dragover', dov); im.removeEventListener('drop', dr); im.removeEventListener('mouseenter', en); im.removeEventListener('mouseleave', hide) })
    })
    return () => { offs.forEach((f) => f()); if (hideT) clearTimeout(hideT); bar.remove() }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  })

  const gsec: any = (((r.site_settings as any)?.secStyle ?? {}) as any)['gpg' + (kIdx >= 0 ? kIdx : '-' + gid)] ?? {}
  const gpb: any = (((r.site_settings as any)?.gpbg?.pages ?? {}) as any)[kGid] ?? {}
  const gpHx = (v: any): string | null => (typeof v === 'string' && /^#[0-9a-fA-F]{6}$/.test(v) ? v : null)
  const gpC1 = gpHx(gsec.bg) ?? gpHx(gpb.color) ?? (layout0 === 'plover' ? '#14110f' : bg)
  const GP_TEX: Record<string, string> = {
    paper: 'repeating-linear-gradient(0deg, rgba(0,0,0,.03) 0 1px, transparent 1px 3px)',
    dots: 'radial-gradient(rgba(0,0,0,.14) 1px, transparent 1.5px) 0 0 / 14px 14px',
    grid: 'linear-gradient(rgba(0,0,0,.07) 1px, transparent 1px) 0 0 / 28px 28px, linear-gradient(90deg, rgba(0,0,0,.07) 1px, transparent 1px) 0 0 / 28px 28px',
    noise: `url("data:image/svg+xml;utf8,<svg xmlns='http://www.w3.org/2000/svg' width='160' height='160'><filter id='n'><feTurbulence type='fractalNoise' baseFrequency='.8' numOctaves='2'/><feColorMatrix values='0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 .1 0'/></filter><rect width='100%25' height='100%25' filter='url(%23n)'/></svg>")`,
  }
  const gpLayers: string[] = []
  if (GP_TEX[String(gpb.tex ?? '')]) gpLayers.push(GP_TEX[String(gpb.tex)])
  gpLayers.push(gpb.grad ? `linear-gradient(${Math.round(Number(gpb.ang) || 180)}deg, ${gpC1}, ${gpHx(gpb.c2) ?? gpC1})` : gpC1)
  const gpBg = gpLayers.join(', ')

  const shell = (inner: React.ReactNode) => (
    <>
      <link rel="stylesheet" href={t.fontsHref} />
      <style>{`${t.cssVars}html{font-size:var(--text)}html,body{background:${gpBg}}`}</style>
      <div data-sec={kIdx >= 0 ? 'gpg' + kIdx : 'gpg-' + gid} style={{ background: gpBg, backgroundColor: gpC1, color: layout0 === 'plover' ? '#f3ead8' : ink, fontFamily: t.body, minHeight: '100vh' }}>{inner}</div><Addons list={(r as any).site_settings?.addons} accent={t.accent} pics={(r as any).site_settings?.slotPics} />
    </>
  )

  const nav = (
    <SiteNav t={t} logo={logo} name={name} homeHref={`${homeHref}${qs}`} headStyle={head} pageBg={gpC1} back={{ href: `${base}/galleries${qs}`, label: t.backText.galleries ?? '← Galleries', key: 'galleries' }} items={([['home', `${homeHref}${qs}`], ['galleries', `${base}/galleries${qs}`], ['about', `${base}/about${qs}`], ['book', `${base}/availability${qs}`], ...((blogPosts((r as any).site_settings).length || ((r as any).site_settings)?.structure) ? [['blog', `${base}/blog${qs}`]] : []), ...t.extraPages.map((e) => [e.id, `${base}/p/${e.id}${qs}`] as [string, string])] as [string, string][]).filter(([k]) => !t.menu.hidden.includes(k) && !(t.pagesOff as string[]).includes(k)).map(([k, h]) => ({ key: k, href: h, label: (t.menu.labels as Record<string, string | undefined>)[k]?.trim() || (NAV_DEFAULTS as Record<string, string>)[k] || t.extraPages.find((e) => e.id === k)?.label || k, active: k === 'galleries' }))} />
  )

  const gpgT = (kIdx >= 0 ? 'el-gpt' + kIdx + ' ' : '') + (kIdx >= 0 ? '' : 'el-gpg_title')
  const gtx: any = (r.site_settings as any)?.text ?? {}
  const gt: any = (r.site_settings as any)?.galtext?.[kGid] ?? {}
  const altText = [pageTitle, 'by ' + String((r as any).studio_name ?? (r as any).display_name ?? 'photographer'), [(r as any).service_city, (r as any).service_state].filter(Boolean).join(', ')].filter(Boolean).join(' · ')
  const gpgCount = (n: number) => { const v = String(gt.count ?? gtx.gpg_count ?? n + ' photos').trim(); return v ? <p className={(kIdx >= 0 ? 'el-gpc' + kIdx + ' ' : '') + (kIdx >= 0 ? '' : 'el-gpg_count ') + 'mt-3 text-[11px] uppercase tracking-[0.25em]'} style={{ color: soft }}>{v}</p> : null }
  const gpgDateTxt = String(gt.date ?? gtx.gpg_date ?? (phIdx >= 0 && !phReal ? 'June 21, 2024' : '')).trim()
  const gpgDate = gpgDateTxt ? <p className={(kIdx >= 0 ? 'el-gpd' + kIdx + ' ' : '') + (kIdx >= 0 ? '' : 'el-gpg_date ') + 'mt-3 text-[11px] uppercase tracking-[0.25em]'} style={{ color: soft }}>{gpgDateTxt}</p> : null
  const gpgLine = <div className="el-gpg_line mx-auto mt-6" style={{ height: 1, width: 'clamp(60px, 9vw, 120px)', background: 'currentColor', color: layout0 === 'plover' ? '#f3ead8' : ink, opacity: 0.45 }} />
  const gpgBack = String(gt.back ?? gtx.gpg_back ?? '\u2190 Back to galleries')
  const phBar = phIdx >= 0 && false ? (
    <div style={{ position: 'sticky', top: 0, zIndex: 50, background: 'rgba(255,255,255,0.96)', borderBottom: '1px solid #e5e0d8', padding: '8px 12px', display: 'flex', gap: 6, flexWrap: 'wrap', alignItems: 'center', justifyContent: 'center', fontFamily: 'system-ui', fontSize: 12, color: '#2A1F24' }}>
      <span style={{ opacity: 0.6, marginRight: 4 }}>Gallery page</span>
      {Array.from({ length: phCountFor(phLayout) }, (_, i) => (
        <a key={i} href={`${base}/g/ph${i}${qs}`} style={{ width: 26, height: 26, borderRadius: 13, display: 'flex', alignItems: 'center', justifyContent: 'center', textDecoration: 'none', border: '1px solid #d9d2c7', background: i === phIdx ? '#2A1F24' : '#fff', color: i === phIdx ? '#fff' : '#2A1F24' }}>{i + 1}</a>
      ))}
    </div>
  ) : null

  if (!gal) {
    return shell(
      <>
        {nav}
        <div className="px-6 py-24 text-center">
          <h1 className="text-2xl" style={head}>This gallery isn&apos;t available.</h1>
          <p className="mt-3 text-sm" style={{ color: soft }}>Add a gallery with photos and it will show here.</p>
        </div>
      </>
    )
  }

  const photos = [...gal.photos].sort((a: any, b: any) => (a.sort_order ?? 0) - (b.sort_order ?? 0)).sort((a: any, b: any) => (ord ? ord.indexOf(a.id) - ord.indexOf(b.id) : 0))
  const others = galleries.filter((g) => g.id !== gid)
  const secs = [...(gal.sections ?? [])].sort((a: any, b: any) => (a.sort_order ?? 0) - (b.sort_order ?? 0))
  const secIds = new Set(secs.map((x: any) => x.id))
  const groups: { id: string; title: string | null; photos: any[] }[] = []
  const loose = photos.filter((p: any) => !p.section_id || !secIds.has(p.section_id))
  if (loose.length) groups.push({ id: 'loose', title: null, photos: loose })
  for (const sec of secs) {
    const ps = photos.filter((p: any) => p.section_id === sec.id)
    if (ps.length) groups.push({ id: sec.id, title: sec.title as string, photos: ps })
  }
  const layout = layout0
  const NEWL = ['lark', 'wren', 'finch', 'heron', 'swift', 'plover', 'egret', 'kestrel', 'osprey', 'sparrow']

  const imgs = (list: any[]) =>
    list.map((p: any, i: number) => {
      const u = photoUrl(p.storage_path)
      if (!u) return null
      // eslint-disable-next-line @next/next/no-img-element
      if (layout === 'tall') return <img key={p.id} src={u} alt={altText} data-zoom="1" loading="lazy" className="block w-full object-cover" style={{ aspectRatio: '9/16', cursor: 'zoom-in' }} />
      if (layout === 'editorial') return <img key={p.id} src={u} alt={altText} data-zoom="1" loading="lazy" className={'block w-full object-cover' + (i % 3 === 0 ? ' col-span-2' : '')} style={{ aspectRatio: i % 3 === 0 ? '3/2' : '4/5', cursor: 'zoom-in' }} />
      return layout === 'grid'
        ? <img key={p.id} src={u} alt={altText} data-zoom="1" loading="lazy" className="block w-full object-cover" style={{ aspectRatio: '1/1', cursor: 'zoom-in' }} />
        : <img key={p.id} src={u} alt={altText} data-zoom="1" loading="lazy" className="block w-full" style={{ cursor: 'zoom-in', marginBottom: layout === 'masonry' ? 'var(--gal-gap)' : 0 }} />
    })

  const pic = (p: any, cls = '', style: any = {}) => {
    const u = photoUrl(p.storage_path)
    if (!u) return null
    // eslint-disable-next-line @next/next/no-img-element
    return <img key={p.id} src={u} alt={altText} data-zoom="1" loading="lazy" className={'block object-cover ' + cls} style={{ cursor: 'zoom-in', ...style }} />
  }
  const gp = 'var(--gal-gap)'

  return shell(
    <>
      <PortfolioLightbox />{phBar}
      {nav}
      {layout !== 'custom' && layout !== 'egret' && (<header className="px-6 pb-10 pt-8 text-center">
        <h1 className={gpgT} style={{ ...head, fontSize: 'clamp(32px, 5vw, 68px)', lineHeight: 1.05, minHeight: '1.05em', color: layout === 'plover' ? '#f3ead8' : undefined }}>{pageTitle}</h1>
        {gpgDate}{gpgLine}{t.galpage.showCount && gpgCount(photos.length)}
      </header>)}

      <main id="gal-main" className={NEWL.includes(layout) ? 'mx-auto max-w-[1600px] px-4 pb-16 sm:px-8' : 'mx-auto max-w-6xl px-6 pb-16'}>
        {layout === 'custom' ? (<AboutCanvas
            canvas={(r.site_settings?.galpage?.canvases ?? {})[gid]} photo2={null} aboutPhoto={null} toUrl={(pth) => photoUrl(pth)} editing={isPreview}
            title={null} bio="" headStyle={head} ink={ink} soft={soft} tint="rgba(0,0,0,0.04)"
            bodyFont={t.body} headWeight={t.headWeight} defaultButton={t.hero.ctaText} boardId={'gal:' + gid}
            fallback={(dv) => galleryPhotosStarter(dv, photos.map((p: any) => p.storage_path))}
            renderSpecial={(type) => {
              if (type === 'title') return <h1 style={{ ...head, fontSize: 'clamp(32px, 5vw, 68px)', lineHeight: 1.05, minHeight: '1.05em', margin: 0, color: 'inherit' }}>{pageTitle}</h1>
              if (type === 'subtitle') return <p className="text-[11px] uppercase tracking-[0.25em]" style={{ color: soft, margin: 0 }}>{photos.length} photos</p>
              return null
            }}
            renderButton={(label) => (
              <Link href={galLink(t.galBtnLink, base, qs, homeHref)} className="cr-btn gb-btn inline-block px-8 py-3 text-[11px] uppercase tracking-[0.22em]" style={{ background: accent, color: t.btnText, borderRadius: t.radius }}>{label}</Link>
            )}
          />) : (<div className={layout === 'egret' ? 'md:grid md:grid-cols-[260px_1fr] md:gap-12' : 'flex flex-col gap-14'}>
          {layout === 'egret' && (
            <aside className="mb-10 md:sticky md:top-24 md:mb-0 md:self-start">
              <h1 className={gpgT} style={{ ...head, fontSize: 'clamp(32px, 5vw, 68px)', lineHeight: 1.05, minHeight: '1.05em' }}>{pageTitle}</h1>
              {gpgDate}{gpgLine}{t.galpage.showCount && gpgCount(photos.length)}
              <Link href={`${base}/galleries${qs}`} className={(kIdx >= 0 ? 'el-gpb' + kIdx + ' ' : '') + (kIdx >= 0 ? '' : 'el-gpg_back ') + 'mt-6 inline-block text-xs uppercase tracking-[0.2em]'} style={{ color: accent }}>{gpgBack}</Link>
            </aside>
          )}
          <div className="flex flex-col gap-14">
          {groups.map((grp) => (
            <div key={grp.id}>
              {grp.title && <h2 className="mb-6 text-center text-3xl" style={head}>{grp.title}</h2>}
              {layout === 'masonry' && <div className="columns-1 sm:columns-2 lg:columns-3" style={{ columnGap: 'var(--gal-gap)' }}>{imgs(grp.photos)}</div>}
              {layout === 'grid' && <div className="grid grid-cols-2 lg:grid-cols-3" style={{ gap: 'var(--gal-gap)' }}>{imgs(grp.photos)}</div>}
              {layout === 'single' && <div className="mx-auto flex max-w-3xl flex-col" style={{ gap: 'var(--gal-gap)' }}>{imgs(grp.photos)}</div>}
              {layout === 'tall' && <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4" style={{ gap: 'var(--gal-gap)' }}>{imgs(grp.photos)}</div>}
              {layout === 'editorial' && <div className="grid grid-cols-2" style={{ gap: 'var(--gal-gap)' }}>{imgs(grp.photos)}</div>}
              {layout === 'lark' && <div className="flex flex-wrap" style={{ gap: gp }}>{grp.photos.map((p: any) => pic(p, '', { height: 'clamp(170px, 24vw, 360px)', flexGrow: 1, minWidth: 100, maxWidth: '70%' }))}<span style={{ flexGrow: 20 }} /></div>}
              {layout === 'wren' && <div className="columns-2 lg:columns-3 2xl:columns-4" style={{ columnGap: gp }}>{grp.photos.map((p: any) => pic(p, 'w-full', { marginBottom: gp }))}</div>}
              {layout === 'finch' && <div className="mx-auto flex max-w-[1200px] flex-col" style={{ gap: gp }}>{grp.photos.map((p: any) => pic(p, 'w-full'))}</div>}
              {layout === 'heron' && <div className="flex flex-col" style={{ gap: gp }}>{grp.photos[0] && pic(grp.photos[0], 'w-full', { aspectRatio: '21/9' })}<div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 2xl:grid-cols-6" style={{ gap: gp }}>{grp.photos.slice(1).map((p: any) => pic(p, 'w-full', { aspectRatio: '1/1' }))}</div></div>}
              {layout === 'swift' && <div className="grid grid-flow-dense grid-cols-2 md:grid-cols-4" style={{ gap: gp, gridAutoRows: 'clamp(150px, 20vw, 320px)' }}>{grp.photos.map((p: any, i: number) => pic(p, 'h-full w-full ' + (i % 3 === 0 ? 'col-span-2 row-span-2' + (Math.floor(i / 3) % 2 ? ' md:col-start-3' : '') : 'col-span-1 md:col-span-2')))}</div>}
              {layout === 'plover' && <div className="columns-2 lg:columns-3 2xl:columns-4" style={{ columnGap: gp }}>{grp.photos.map((p: any) => pic(p, 'w-full', { marginBottom: gp }))}</div>}
              {layout === 'egret' && <div className="grid grid-cols-2 xl:grid-cols-3" style={{ gap: gp }}>{grp.photos.map((p: any) => pic(p, 'w-full', { aspectRatio: '4/5' }))}</div>}
              {layout === 'kestrel' && <div className="grid grid-cols-2" style={{ gap: gp }}>{grp.photos.map((p: any, i: number) => pic(p, 'w-full ' + (i % 3 === 0 ? 'col-span-2' : 'col-span-1'), { aspectRatio: i % 3 === 0 ? '21/9' : '16/10' }))}</div>}
              {layout === 'osprey' && <div className="mx-auto flex max-w-[1200px] flex-col gap-12">{Array.from({ length: Math.ceil(grp.photos.length / 2) }, (_, k) => (<div key={k}><div className="grid grid-cols-2" style={{ gap: '4px' }}>{grp.photos.slice(k * 2, k * 2 + 2).map((p: any) => pic(p, 'w-full', { aspectRatio: '4/5' }))}</div><p className="mt-3 text-center text-[10px] tracking-[0.3em]" style={{ color: soft }}>{k + 1}</p></div>))}</div>}
              {layout === 'sparrow' && <div className="grid grid-cols-2 lg:grid-cols-3 2xl:grid-cols-4" style={{ gap: 'calc(var(--gal-gap) + 24px)' }}>{grp.photos.map((p: any) => pic(p, 'w-full', { aspectRatio: '4/5' }))}</div>}
            </div>
          ))}
          </div>
        </div>)}

        {false && layout !== 'custom' && (
          <div className="mt-14 text-center">
            <Link href={galLink(t.galBtnLink, base, qs, homeHref)} id="gal-btn" className="cr-btn gb-btn inline-block px-8 py-3 text-[11px] uppercase tracking-[0.22em]" style={{ background: accent, color: t.btnText, borderRadius: t.radius }}>
              {t.galBtnText}
            </Link>
          </div>
        )}

        {t.galpage.showMore && others.length > 0 && (
          <div className="mt-16 border-t pt-10 text-center" style={{ borderColor: line }}>
            <p className="mb-5 text-[11px] uppercase tracking-[0.25em]" style={{ color: soft }}>More galleries</p>
            <div className="flex flex-wrap justify-center gap-x-8 gap-y-3">
              {others.map((g) => (
                <Link key={g.id} href={`${base}/g/${g.id}${qs}`} className="text-2xl" style={{ ...head, color: accent }}>{g.title}</Link>
              ))}
            </div>
          </div>
        )}
      </main>

      <footer id="gal-footer" className="px-6 pb-12 text-center text-[11px] uppercase tracking-[0.2em]" style={{ color: soft }}>
        {t.text.footer && <p className="mb-3 whitespace-pre-line normal-case tracking-normal" style={{ fontSize: 13 }}>{t.text.footer}</p>}
        © {new Date().getFullYear()} {name} · <a href="https://camrhia.com" style={{ color: accent }}>Powered by Camrhia</a>
      </footer>
    </>
  )
}

function galLink(gl: string | undefined, base: string, qs: string, homeHref: string): string {
  const x = String(gl ?? '').trim()
  if (x === 'galleries') return `${base}/galleries${qs}`
  if (x === 'about') return `${base}/about${qs}`
  if (x === 'home') return `${homeHref}${qs}`
  if (x.startsWith('g:')) return `${base}/g/${x.slice(2)}${qs}`
  if (/^https?:\/\//i.test(x)) return x
  return `${base}/availability${qs}`
}
