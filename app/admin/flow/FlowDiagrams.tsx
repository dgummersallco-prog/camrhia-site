'use client'

import { useEffect, useMemo, useRef, useState, type PointerEvent as RPE } from 'react'

type Col = 'gray' | 'purple' | 'teal'
type Box = { c?: Col; dashed?: boolean; plain?: boolean; x: number; y: number; w: number; h: number; t: string; s?: string | string[] }
type Arr = { x1: number; y1: number; x2: number; y2: number; dashed?: boolean; both?: boolean }
type Lbl = { x: number; y: number; t: string }
type Dia = { w?: number; id: string; title: string; desc: string; h: number; boxes: Box[]; arrows: Arr[]; labels?: Lbl[] }

const PAL: Record<Col, { f: string; s: string; t: string; u: string }> = {
  gray: { f: '#EFEFEF', s: '#5E5E5E', t: '#444444', u: '#5E5E5E' },
  purple: { f: '#EEEDFE', s: '#534AB7', t: '#3C3489', u: '#534AB7' },
  teal: { f: '#E1F5EE', s: '#0F6E56', t: '#085041', u: '#0F6E56' },
}

const gy = (x: number, y: number, w: number, h: number, t: string, s?: string | string[]): Box => ({ c: 'gray', x, y, w, h, t, s })
const pu = (x: number, y: number, w: number, h: number, t: string, s?: string | string[]): Box => ({ c: 'purple', x, y, w, h, t, s })
const te = (x: number, y: number, w: number, h: number, t: string, s?: string | string[]): Box => ({ c: 'teal', x, y, w, h, t, s })
const ds = (x: number, y: number, w: number, h: number, t: string, s?: string | string[], plain?: boolean): Box => ({ dashed: true, plain, x, y, w, h, t, s })
const ar = (x1: number, y1: number, x2: number, y2: number, o?: { dashed?: boolean; both?: boolean }): Arr => ({ x1, y1, x2, y2, ...o })

const DIAGRAMS: Dia[] = [
  {
    id: 'photog',
    title: "Photographer's full flow",
    desc: 'From setup and a lead, through accepting the booking, the shoot, editing and gallery delivery.',
    h: 464,
    boxes: [
      ds(40, 24, 600, 44, 'Set up once: website, packages, contract, questionnaire, booking emails', undefined, true),
      gy(40, 100, 180, 56, 'Posts and ads', 'Lead lands on website'),
      pu(250, 100, 180, 56, 'Booking request', 'You get notified'),
      pu(460, 100, 180, 56, 'Accept or decline', 'Accept sends the email'),
      te(460, 200, 180, 56, 'Session upcoming', 'Track everything here'),
      te(250, 200, 180, 56, 'Shoot complete', 'You mark it done'),
      te(40, 200, 180, 56, 'Editing', 'Upload photos'),
      te(40, 300, 180, 56, 'Gallery ready', 'Website or own link'),
      te(250, 300, 180, 56, 'Publish and send', 'Client gets emailed'),
      te(460, 300, 180, 56, 'Delivered', 'Session shows delivered'),
      ds(40, 384, 600, 40, 'Messages with your client, any time', undefined, true),
    ],
    arrows: [ar(130, 68, 130, 98), ar(222, 128, 248, 128), ar(432, 128, 458, 128), ar(550, 156, 550, 198), ar(458, 228, 432, 228), ar(248, 228, 222, 228), ar(130, 256, 130, 298), ar(222, 328, 248, 328), ar(432, 328, 458, 328)],
  },
  {
    id: 'client',
    title: "Client's full flow",
    desc: 'From seeing a post or ad, through booking, the steps, the shoot and getting the gallery.',
    h: 392,
    boxes: [
      gy(40, 24, 180, 56, 'Sees post or ad', 'Social or paid'),
      pu(250, 24, 180, 56, 'Opens website', 'Or ad landing page'),
      pu(460, 24, 180, 56, 'Books', 'Sees thank-you screen'),
      te(460, 124, 180, 56, 'Booking email', 'Arrives after accept'),
      te(250, 124, 180, 56, 'Finishes steps', 'Ticked steps only'),
      te(40, 124, 180, 56, 'Creates account', 'Optional, gets dashboard'),
      te(40, 224, 180, 56, 'Pays balance', 'Reminders sent first'),
      gy(250, 224, 180, 56, 'Shoot day', 'Photos taken'),
      te(460, 224, 180, 56, 'Gets gallery', 'Email plus dashboard'),
      ds(40, 312, 600, 40, 'Messages with your photographer, any time', undefined, true),
    ],
    arrows: [ar(222, 52, 248, 52), ar(432, 52, 458, 52), ar(550, 80, 550, 122), ar(458, 152, 432, 152), ar(248, 152, 222, 152), ar(130, 180, 130, 222), ar(222, 252, 248, 252), ar(432, 252, 458, 252)],
  },
  {
    id: 'booking',
    title: 'Lead to booking email',
    desc: 'A post or ad leads to the booking page, a pending session is created, and the booking email goes out right away or after Accept.',
    h: 650,
    boxes: [
      gy(170, 24, 150, 40, 'Social post'),
      gy(360, 24, 150, 40, 'Paid ad'),
      pu(150, 100, 190, 44, "Photographer's website"),
      pu(360, 100, 150, 44, 'Ad landing page'),
      pu(240, 176, 200, 44, 'Booking page'),
      pu(190, 248, 300, 56, 'Session created, pending', 'Contract made, photographer notified'),
      te(40, 332, 170, 44, 'Send right away'),
      pu(400, 332, 200, 44, 'Review first'),
      pu(400, 404, 200, 44, 'Booking requests'),
      te(280, 480, 150, 40, 'Accept'),
      gy(470, 480, 150, 40, 'Decline'),
      te(40, 556, 260, 56, 'Booking email to client', 'Shows only ticked steps'),
      gy(470, 556, 150, 56, 'Declined email', 'Lead stops'),
    ],
    arrows: [
      ar(245, 64, 245, 98), ar(435, 64, 435, 98), ar(290, 64, 385, 98), ar(385, 64, 300, 98), ar(270, 144, 316, 174), ar(410, 144, 364, 174),
      ar(340, 220, 340, 246), ar(290, 304, 160, 330), ar(390, 304, 470, 330), ar(500, 376, 500, 402), ar(470, 448, 380, 478), ar(530, 448, 545, 478),
      ar(125, 376, 125, 554), ar(330, 520, 260, 554), ar(545, 520, 545, 554),
    ],
  },
  {
    id: 'clientside',
    title: 'Client side after the booking email',
    desc: 'The client does the ticked steps with no login, then is invited to create an account with a dashboard.',
    h: 440,
    boxes: [
      te(240, 24, 200, 50, 'Booking email'),
      te(180, 100, 240, 56, 'Client session page', 'No login, ticked steps only'),
      te(40, 190, 120, 40, 'Questions'),
      te(170, 190, 110, 40, 'Contract'),
      te(290, 190, 110, 40, 'Deposit'),
      gy(40, 270, 360, 56, "Photographer's session updates", 'Deposit paid marks it booked'),
      ds(40, 360, 360, 50, 'Left-out steps', 'Photographer sends later'),
      pu(470, 100, 170, 56, 'Account invite', 'Shown when steps end'),
      pu(470, 186, 170, 44, 'Create account'),
      pu(470, 260, 170, 70, 'Client dashboard', ['Sessions, messages,', 'galleries']),
    ],
    arrows: [
      ar(340, 74, 310, 98), ar(250, 156, 115, 188), ar(290, 156, 230, 188), ar(330, 156, 342, 188), ar(100, 230, 100, 268), ar(225, 230, 225, 268), ar(345, 230, 345, 268),
      ar(220, 358, 220, 328, { dashed: true }), ar(420, 128, 468, 128), ar(555, 156, 555, 184), ar(555, 230, 555, 258),
    ],
  },
  {
    id: 'editing',
    title: 'Booked to editing done',
    desc: 'Both sides see the session and can message. Reminders go out, the balance is paid, the shoot happens, photos are uploaded and edited.',
    h: 500,
    boxes: [
      te(240, 24, 200, 44, 'Session booked'),
      pu(40, 100, 250, 56, 'Photographer sees', 'Answers, payments, contract'),
      pu(390, 100, 250, 56, 'Client sees', 'Answers, payments, contract'),
      gy(390, 190, 250, 56, 'Reminder emails', 'Before shoot, balance due'),
      te(240, 270, 200, 44, 'Balance paid'),
      gy(40, 340, 170, 44, 'Shoot day'),
      te(255, 340, 170, 44, 'Shoot complete'),
      te(470, 340, 170, 44, 'Photos uploaded'),
      te(470, 420, 170, 44, 'In Editing'),
      te(255, 420, 170, 44, 'Editing done'),
    ],
    arrows: [
      ar(300, 68, 200, 98), ar(380, 68, 480, 98), ar(292, 134, 388, 134, { both: true }), ar(515, 156, 515, 188), ar(450, 246, 410, 268), ar(280, 314, 160, 338),
      ar(212, 362, 253, 362), ar(427, 362, 468, 362), ar(555, 384, 555, 418), ar(468, 442, 427, 442),
    ],
    labels: [{ x: 340, y: 118, t: 'Messages' }],
  },
  {
    id: 'gallery',
    title: 'Gallery delivery',
    desc: 'Two ways to deliver: a Camrhia gallery from the website, or the photographer own link added in the app.',
    h: 470,
    boxes: [
      te(240, 24, 200, 40, 'Editing done'),
      pu(40, 100, 280, 44, 'Create Camrhia gallery'),
      pu(40, 168, 64, 40, 'Photos'),
      pu(110, 168, 64, 40, 'Layout'),
      pu(180, 168, 64, 40, 'PIN'),
      pu(250, 168, 70, 40, 'Expiry'),
      te(40, 232, 280, 44, 'Publish and send'),
      te(40, 300, 280, 44, 'Session marked delivered'),
      gy(40, 370, 136, 44, 'Email with PIN'),
      gy(184, 370, 136, 44, 'Client dashboard'),
      pu(360, 100, 280, 44, 'Add own link in app'),
      te(360, 200, 280, 56, 'Shoot complete popup', 'Send gallery?'),
      te(360, 300, 280, 44, 'Session marked delivered'),
      gy(360, 370, 280, 44, 'Text or email the link'),
    ],
    arrows: [
      ar(300, 64, 200, 98), ar(380, 64, 480, 98), ar(180, 144, 180, 166), ar(180, 208, 180, 230), ar(180, 276, 180, 298), ar(130, 344, 108, 368), ar(230, 344, 252, 368),
      ar(500, 144, 500, 198), ar(500, 256, 500, 298), ar(500, 344, 500, 368),
    ],
  },
]

const FULL: Dia = {
  id: 'full',
  title: 'Full flow, post to delivered gallery',
  desc: 'The whole flow in one piece: lead, booking, accept, booking email, client steps and account, reminders, shoot, editing, and gallery delivery on both paths.',
  h: 1800,
  boxes: [
    gy(170, 24, 150, 40, 'Social post'),
    gy(360, 24, 150, 40, 'Paid ad'),
    pu(150, 100, 190, 44, "Photographer's website"),
    pu(360, 100, 150, 44, 'Ad landing page'),
    pu(240, 176, 200, 44, 'Booking page'),
    pu(190, 248, 300, 56, 'Session created, pending', 'Contract made, photographer notified'),
    te(40, 332, 170, 44, 'Send right away'),
    pu(400, 332, 200, 44, 'Review first'),
    pu(400, 404, 200, 44, 'Booking requests'),
    te(280, 480, 150, 40, 'Accept'),
    gy(470, 480, 150, 40, 'Decline'),
    te(40, 556, 260, 56, 'Booking email to client', 'Shows only ticked steps'),
    gy(470, 556, 150, 56, 'Declined email', 'Lead stops'),
    te(50, 650, 240, 56, 'Client session page', 'No login, ticked steps only'),
    pu(470, 650, 170, 56, 'Account invite', 'Shown when steps end'),
    pu(470, 736, 170, 44, 'Create account'),
    pu(470, 810, 170, 70, 'Client dashboard', ['Sessions, messages,', 'galleries']),
    te(40, 740, 120, 40, 'Questions'),
    te(170, 740, 110, 40, 'Contract'),
    te(290, 740, 110, 40, 'Deposit'),
    gy(40, 820, 250, 56, "Photographer's session updates", 'Deposit paid marks it booked'),
    ds(320, 820, 130, 56, 'Left-out steps', 'Sent later by you'),
    gy(40, 920, 250, 56, 'Reminder emails', 'Before shoot, balance due'),
    te(40, 1000, 250, 44, 'Balance paid'),
    gy(40, 1068, 250, 44, 'Shoot day'),
    te(40, 1136, 250, 44, 'Shoot complete'),
    te(40, 1204, 250, 44, 'Photos uploaded'),
    te(40, 1272, 250, 44, 'In Editing'),
    te(40, 1340, 250, 44, 'Editing done'),
    ds(330, 920, 310, 56, 'Both sides see the session', 'Answers, payments, contract'),
    ds(330, 1000, 310, 44, 'Messages both ways, any time', undefined, true),
    pu(40, 1440, 280, 56, 'Create Camrhia gallery', 'Photos, layout, PIN, expiry'),
    te(40, 1572, 280, 44, 'Publish and send'),
    te(40, 1640, 280, 44, 'Session marked delivered'),
    gy(40, 1710, 136, 44, 'Email with PIN'),
    gy(184, 1710, 136, 44, 'Client dashboard'),
    pu(360, 1440, 280, 44, 'Add own link in app'),
    te(360, 1530, 280, 56, 'Shoot complete popup', 'Send gallery?'),
    te(360, 1640, 280, 44, 'Session marked delivered'),
    gy(360, 1710, 280, 44, 'Text or email the link'),
  ],
  arrows: [
    ar(245, 64, 245, 98), ar(435, 64, 435, 98), ar(290, 64, 385, 98), ar(385, 64, 300, 98), ar(270, 144, 316, 174), ar(410, 144, 364, 174),
    ar(340, 220, 340, 246), ar(290, 304, 160, 330), ar(390, 304, 470, 330), ar(500, 376, 500, 402), ar(470, 448, 380, 478), ar(530, 448, 545, 478),
    ar(125, 376, 125, 554), ar(330, 520, 260, 554), ar(545, 520, 545, 554),
    ar(170, 612, 170, 648), ar(292, 678, 468, 678), ar(110, 706, 100, 738), ar(170, 706, 225, 738), ar(230, 706, 345, 738),
    ar(555, 706, 555, 734), ar(555, 780, 555, 808), ar(100, 780, 100, 818), ar(225, 780, 225, 818), ar(345, 780, 270, 818),
    ar(318, 848, 292, 848, { dashed: true }),
    ar(165, 876, 165, 918), ar(165, 976, 165, 998), ar(165, 1044, 165, 1066), ar(165, 1112, 165, 1134), ar(165, 1180, 165, 1202),
    ar(165, 1248, 165, 1270), ar(165, 1316, 165, 1338), ar(165, 1384, 165, 1438), ar(230, 1384, 470, 1438),
    ar(180, 1496, 180, 1570), ar(180, 1616, 180, 1638), ar(130, 1684, 108, 1708), ar(230, 1684, 252, 1708),
    ar(500, 1484, 500, 1528), ar(500, 1586, 500, 1638), ar(500, 1684, 500, 1708),
  ],
}

function wrapLines(txt: string, max: number): { t: string; first: boolean }[] {
  const out: { t: string; first: boolean }[] = []
  txt.split('\n').map((l) => l.trim()).filter(Boolean).forEach((l) => {
    let cur = ''
    let first = true
    l.split(/\s+/).forEach((w) => {
      if (cur && (cur + ' ' + w).length > max) {
        out.push({ t: cur, first })
        first = false
        cur = w
      } else {
        cur = cur ? cur + ' ' + w : w
      }
    })
    if (cur) out.push({ t: cur, first })
  })
  return out
}

function spreadDia(d: Dia, fx: number, fy: number): Dia {
  const dist = (b: Box, x: number, y: number) => {
    const ddx = Math.max(b.x - x, 0, x - (b.x + b.w))
    const ddy = Math.max(b.y - y, 0, y - (b.y + b.h))
    return Math.hypot(ddx, ddy)
  }
  const nb = d.boxes.map((b) => ({ ...b, x: Math.round(b.x * fx), y: Math.round(b.y * fy) }))
  const pt = (x: number, y: number) => {
    let best = -1
    let bd = 7
    d.boxes.forEach((b, i) => {
      const k = dist(b, x, y)
      if (k < bd) { bd = k; best = i }
    })
    if (best < 0) return { x: x * fx, y: y * fy }
    const b = d.boxes[best]
    return { x: nb[best].x + (x - b.x), y: nb[best].y + (y - b.y) }
  }
  return {
    ...d,
    w: Math.round(680 * fx),
    h: Math.round(d.h * fy),
    boxes: nb,
    arrows: d.arrows.map((a) => {
      const p1 = pt(a.x1, a.y1)
      const p2 = pt(a.x2, a.y2)
      return { ...a, x1: p1.x, y1: p1.y, x2: p2.x, y2: p2.y }
    }),
  }
}

const FULL_WIDE = spreadDia(FULL, 1.25, 1.7)

const EXTRA = 1800

function Diagram({ d }: { d: Dia }) {
  const mk = 'arrow-' + d.id
  const key = 'flow-' + d.id
  const svgRef = useRef<SVGSVGElement>(null)
  const [pos, setPos] = useState<Record<number, { dx: number; dy: number }>>({})
  const [notes, setNotes] = useState<Record<number, string>>({})
  const [sel, setSel] = useState<number | null>(null)
  const drag = useRef<{ i: number; px: number; py: number; ox: number; oy: number; moved: boolean } | null>(null)

  useEffect(() => {
    try {
      const raw = localStorage.getItem(key)
      if (raw) {
        const j = JSON.parse(raw)
        setPos(j.pos ?? {})
        setNotes(j.notes ?? {})
      }
    } catch {}
  }, [key])

  function save(p: Record<number, { dx: number; dy: number }>, n: Record<number, string>) {
    try { localStorage.setItem(key, JSON.stringify({ pos: p, notes: n })) } catch {}
  }

  const bind = useMemo(() => {
    const hit = (x: number, y: number) => {
      let best = -1
      let bd = 7
      d.boxes.forEach((b, i) => {
        const ddx = Math.max(b.x - x, 0, x - (b.x + b.w))
        const ddy = Math.max(b.y - y, 0, y - (b.y + b.h))
        const dist = Math.hypot(ddx, ddy)
        if (dist < bd) { bd = dist; best = i }
      })
      return best
    }
    return d.arrows.map((a) => ({ a: hit(a.x1, a.y1), b: hit(a.x2, a.y2) }))
  }, [d])

  const off = (i: number) => (i >= 0 && pos[i] ? pos[i] : { dx: 0, dy: 0 })
  const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v))
  const grow = (i: number) => {
    if (sel === i) return 130
    const t = notes[i] ?? ''
    if (!t.trim()) return 0
    const n = wrapLines(t, Math.max(8, Math.floor(Math.max(d.boxes[i].w - 16, 100) / 6.2))).length
    return n * 16 + 10
  }
  const gAdj = (i: number, y: number) => (i >= 0 && y > d.boxes[i].y + d.boxes[i].h / 2 ? grow(i) : 0)

  function toSvg(e: RPE) {
    const svg = svgRef.current
    const m = svg ? svg.getScreenCTM() : null
    if (!svg || !m) return { x: 0, y: 0 }
    const pt = svg.createSVGPoint()
    pt.x = e.clientX
    pt.y = e.clientY
    return pt.matrixTransform(m.inverse())
  }

  return (
    <div>
      <svg ref={svgRef} viewBox={'0 0 ' + (d.w ?? 680) + ' ' + (d.h + EXTRA)} width="100%" role="img" aria-label={d.desc} style={{ display: 'block', maxWidth: d.w ?? 760, margin: '0 auto' }}>
        <defs>
          <marker id={mk} viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
            <path d="M2 1L8 5L2 9" fill="none" stroke="#5E5E5E" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
          </marker>
        </defs>
        {d.arrows.map((a, i) => {
          const o1 = off(bind[i].a)
          const o2 = off(bind[i].b)
          return (
            <line key={i} x1={a.x1 + o1.dx} y1={a.y1 + o1.dy + gAdj(bind[i].a, a.y1)} x2={a.x2 + o2.dx} y2={a.y2 + o2.dy + gAdj(bind[i].b, a.y2)} stroke="#5E5E5E" strokeWidth={1.5} strokeDasharray={a.dashed ? '3 4' : undefined} markerEnd={'url(#' + mk + ')'} markerStart={a.both ? 'url(#' + mk + ')' : undefined} />
          )
        })}
        {(d.labels ?? []).map((l, i) => (
          <text key={i} x={l.x} y={l.y} textAnchor="middle" dominantBaseline="central" fontSize={12} fill="#5E5E5E">{l.t}</text>
        ))}
        {d.boxes.map((b, i) => {
          const sub = b.s === undefined ? [] : Array.isArray(b.s) ? b.s : [b.s]
          const n = 1 + sub.length
          const y0 = b.y + b.h / 2 - (n - 1) * 10
          const cx = b.x + b.w / 2
          const col = b.c ? PAL[b.c] : null
          const o = off(i)
          return (
            <g
              key={i}
              transform={'translate(' + o.dx + ' ' + o.dy + ')'}
              style={{ cursor: 'grab', touchAction: 'none' }}
              onPointerDown={(e) => {
                const p = toSvg(e)
                drag.current = { i, px: p.x, py: p.y, ox: o.dx, oy: o.dy, moved: false }
                ;(e.currentTarget as Element).setPointerCapture(e.pointerId)
              }}
              onPointerMove={(e) => {
                const g = drag.current
                if (!g || g.i !== i) return
                const p = toSvg(e)
                const mx = p.x - g.px
                const my = p.y - g.py
                if (Math.abs(mx) + Math.abs(my) > 3) g.moved = true
                if (!g.moved) return
                const nx = clamp(g.ox + mx, -b.x, (d.w ?? 680) - b.w - b.x)
                const ny = clamp(g.oy + my, -b.y, d.h + EXTRA - b.h - b.y)
                setPos((p0) => ({ ...p0, [i]: { dx: nx, dy: ny } }))
              }}
              onPointerUp={() => {
                const g = drag.current
                drag.current = null
                if (!g) return
                if (g.moved) save(pos, notes)
                else setSel(i)
              }}
            >
              {b.dashed ? (
                <rect x={b.x} y={b.y} width={b.w} height={b.h + grow(i)} rx={8} fill="#FDFBF7" stroke="#5E5E5E" strokeWidth={sel === i ? 2 : 1} strokeDasharray="5 4" />
              ) : (
                <rect x={b.x} y={b.y} width={b.w} height={b.h + grow(i)} rx={8} fill={col!.f} stroke={col!.s} strokeWidth={sel === i ? 2 : 0.5} />
              )}
              <text x={cx} y={y0} textAnchor="middle" dominantBaseline="central" fontSize={b.plain ? 12 : 14} fontWeight={b.plain ? 400 : 500} fill={col ? col.t : b.plain ? '#5E5E5E' : '#444444'} style={{ pointerEvents: 'none' }}>{b.t}</text>
              {sub.map((s, j) => (
                <text key={j} x={cx} y={y0 + 20 * (j + 1)} textAnchor="middle" dominantBaseline="central" fontSize={12} fill={col ? col.u : '#5E5E5E'} style={{ pointerEvents: 'none' }}>{s}</text>
              ))}
              
            </g>
          )
        })}
        {d.boxes.map((b, i) => {
          const isSel = sel === i
          const txt = notes[i] ?? ''
          if (!isSel && !txt.trim()) return null
          const o = off(i)
          const w = Math.max(b.w - 16, 100)
          const px = b.x + 8
          const top = b.y + b.h
          if (isSel) {
            return (
              <g key={'n' + i} transform={'translate(' + o.dx + ' ' + o.dy + ')'}>
                <foreignObject x={px} y={top} width={w} height={128}>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
                    <textarea
                      autoFocus
                      value={txt}
                      onChange={(e) => {
                        const nn = { ...notes, [i]: e.target.value }
                        setNotes(nn)
                        save(pos, nn)
                      }}
                      placeholder="Add a note (one bullet per line)"
                      style={{ width: '100%', height: 88, fontSize: 13, padding: 6, border: '1px solid #C9C2B8', borderRadius: 8, background: '#fff', color: '#2A1F24', resize: 'none', boxSizing: 'border-box' }}
                    />
                    <button type="button" onClick={() => setSel(null)} style={{ alignSelf: 'flex-end', fontSize: 12, padding: '2px 12px', border: '1px solid #C9C2B8', borderRadius: 999, background: '#fff', color: '#2A1F24' }}>Done</button>
                  </div>
                </foreignObject>
              </g>
            )
          }
          const lines = wrapLines(txt, Math.max(8, Math.floor(w / 6.2)))
          return (
            <g key={'n' + i} transform={'translate(' + o.dx + ' ' + o.dy + ')'}>
              {lines.map((ln, k) => (
                <text key={k} x={px + (ln.first ? 2 : 12)} y={top + 8 + k * 16} fontSize={12} fill="#444444" dominantBaseline="central" style={{ pointerEvents: 'none' }}>{(ln.first ? '\u2022 ' : '') + ln.t}</text>
              ))}
            </g>
          )
        })}
      </svg>
      <div className="mt-3 flex items-center justify-between gap-3 text-xs text-ink-soft">
        <span>Drag a box to move it. Click a box to add a note.</span>
        <button type="button" onClick={() => { setPos({}); save({}, notes) }} className="rounded-full border border-line px-3 py-1 hover:text-ink">Reset layout</button>
      </div>
    </div>
  )
}

export default function FlowDiagrams() {
  const [mode, setMode] = useState<'full' | 'step'>('full')
  const list = mode === 'full' ? [FULL_WIDE] : DIAGRAMS
  return (
    <div className="mt-6">
      <div className="flex justify-center"><div className="inline-flex rounded-full border border-line bg-card p-1">
        {([['full', 'Full flow'], ['step', 'Step flow']] as ['full' | 'step', string][]).map(([k, l]) => (
          <button key={k} type="button" onClick={() => setMode(k)} className={'rounded-full px-5 py-1.5 text-sm font-medium transition ' + (mode === k ? 'bg-twilight text-white' : 'text-ink-soft hover:text-ink')}>{l}</button>
        ))}
      </div></div>
      <div className="mt-4 space-y-4">
        {list.map((d) => (
          <div key={d.id} className="rounded-2xl border border-line bg-card p-5">
            <h2 className="mb-3 font-fraunces text-xl text-ink">{d.title}</h2>
            <Diagram d={d} />
          </div>
        ))}
      </div>
    </div>
  )
}
