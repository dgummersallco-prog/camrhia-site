'use client'

import { useEffect, useMemo, useRef, useState, type PointerEvent as RPE } from 'react'

type Col = 'gray' | 'purple' | 'teal' | 'amber'
type Box = { head?: boolean; c?: Col; dashed?: boolean; plain?: boolean; x: number; y: number; w: number; h: number; t: string; s?: string | string[] }
type Arr = { x1: number; y1: number; x2: number; y2: number; dashed?: boolean; both?: boolean }
type Lbl = { x: number; y: number; t: string }
type Dia = { w?: number; id: string; title: string; desc: string; h: number; boxes: Box[]; arrows: Arr[]; labels?: Lbl[] }

const PAL: Record<Col, { f: string; s: string; t: string; u: string }> = {
  gray: { f: '#EFEFEF', s: '#5E5E5E', t: '#444444', u: '#5E5E5E' },
  purple: { f: '#EEEDFE', s: '#534AB7', t: '#3C3489', u: '#534AB7' },
  teal: { f: '#E1F5EE', s: '#0F6E56', t: '#085041', u: '#0F6E56' },
  amber: { f: '#FBF1DC', s: '#A87B1F', t: '#6B4A0B', u: '#8A6112' },
}

const gy = (x: number, y: number, w: number, h: number, t: string, s?: string | string[]): Box => ({ c: 'gray', x, y, w, h, t, s })
const pu = (x: number, y: number, w: number, h: number, t: string, s?: string | string[]): Box => ({ c: 'purple', x, y, w, h, t, s })
const te = (x: number, y: number, w: number, h: number, t: string, s?: string | string[]): Box => ({ c: 'teal', x, y, w, h, t, s })
const am = (x: number, y: number, w: number, h: number, t: string, s?: string | string[]): Box => ({ c: 'amber', x, y, w, h, t, s })
const hd = (x: number, y: number, w: number, h: number, t: string, s?: string | string[]): Box => ({ head: true, x, y, w, h, t, s })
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
  id: 'fullmix4',
  w: 760,
  title: 'Full flow, post to delivered gallery',
  desc: 'The whole flow as nine steps, showing the purpose, what each step is, what the photographer does, what the client goes through, and what Camrhia is responsible for.',
  h: 4368,
  boxes: [
    pu(20, 14, 110, 36, "Photographer", []),
    te(142, 14, 80, 36, "Client", []),
    am(234, 14, 100, 36, "Camrhia", []),
    gy(346, 14, 150, 36, "Both or all three", []),
    hd(508, 14, 120, 36, "Step heading", []),
    ds(640, 14, 100, 36, "Optional", []),
    hd(40, 96, 680, 76, "1. Get the lead", ["Purpose: get a client to the booking page", "Camrhia responsibility: an easy site builder that leads to a professional booking flow"]),
    gy(40, 218, 330, 116, "Social post", ["What it is: a post that links to booking", "Photographer: posts their work", "Client: sees it, taps the link", "Camrhia: gives a booking link to post"]),
    gy(390, 218, 330, 116, "Paid ad", ["What it is: an ad that links to booking", "Photographer: runs the ad", "Client: sees it, taps the ad", "Camrhia: a ready landing page for the ad"]),
    gy(40, 380, 330, 116, "Photographer website", ["What it is: their site, made in Camrhia", "Photographer: builds it in the site builder", "Client: lands on it, taps book", "Camrhia: easy site builder, leads to booking"]),
    gy(390, 380, 330, 116, "Ad landing page", ["What it is: holiday and event special page", "Photographer: customizes the offer only", "Client: lands on it, taps book", "Camrhia: hosts it, separate from the site"]),
    hd(40, 542, 680, 76, "2. Booking request", ["Purpose: capture who they are and the date", "Camrhia responsibility: a booking flow that feels professional and never loses a lead"]),
    gy(40, 664, 680, 96, "Booking page", ["What it is: the form where a lead becomes a booking request", "Client: fills in name, email, phone and date", "Camrhia: a professional booking flow, already built into the site"]),
    gy(40, 806, 680, 136, "Session created, pending", ["What it is: the booking record that everything else hangs on", "Photographer: gets a notification", "Client: sees a confirmation", "Camrhia: creates the session and contract, and notifies the photographer", "Camrhia: one shared database, so the app and dashboard always match"]),
    hd(40, 988, 680, 76, "3. Accept or decline", ["Purpose: you choose who you work with", "Camrhia responsibility: make accept or decline one tap, with the right email sent"]),
    gy(40, 1110, 330, 116, "Send right away", ["What it is: auto-send the booking email", "Photographer setting: email goes out now", "Client: gets the booking email", "Camrhia: sends it for them"]),
    gy(390, 1110, 330, 116, "Review first", ["What it is: you approve each request", "Photographer setting: you check each request", "Client: waits", "Camrhia: holds it in Booking requests"]),
    gy(390, 1272, 330, 116, "Booking requests", ["What it is: the list of new requests", "Photographer: opens the request", "Client: waits for an answer", "Camrhia: lists every request in one place"]),
    gy(390, 1434, 160, 96, "Accept", ["What it is: say yes", "Photographer decides", "Camrhia: sends email"]),
    gy(560, 1434, 160, 96, "Decline", ["What it is: say no", "Photographer decides", "Camrhia: sends email"]),
    gy(530, 1576, 190, 116, "Declined email", ["What it is: a polite no", "Client: gets it", "Camrhia: sends it", "Lead stops here"]),
    hd(40, 1738, 680, 76, "4. Booking email", ["Purpose: get the client set up", "Camrhia responsibility: a branded email that gets the client started in one tap"]),
    gy(40, 1860, 680, 116, "Booking email to client", ["What it is: the first email, with a button to the client page", "Photographer: ticks the steps on the Emails page", "Client: opens it with one button", "Camrhia: sends it branded, with only the ticked steps"]),
    hd(40, 2022, 680, 76, "5. Client steps", ["Purpose: lock in the booking", "Camrhia responsibility: make signing, answering and paying simple, no app and no login"]),
    gy(40, 2144, 680, 136, "Client session page", ["What it is: a private page for the client, reached by email link", "Client: opens it, no login needed", "Client: answers questions, signs contract, pays deposit", "Photographer: sees each one come in", "Camrhia: runs the page, and a paid deposit marks the session booked"]),
    ds(40, 2326, 680, 116, "Left out a step?", ["What it is: the steps you chose not to send up front", "Photographer: sends it later from the session", "Client: gets it by email", "Camrhia: sends the email for them"]),
    hd(40, 2488, 680, 76, "6. Camrhia account", ["Purpose: a home for galleries and messages", "Camrhia responsibility: one home for the client, their galleries and their messages"]),
    gy(40, 2610, 680, 116, "Account invite", ["What it is: an invite to the client dashboard", "Client: creates a Camrhia account", "Camrhia: invites the client when their steps end", "Camrhia: client dashboard holds sessions, messages and galleries"]),
    ds(40, 2772, 680, 96, "Messages", ["What it is: chat between photographer and client", "Both: message each other any time", "Camrhia: keeps the conversation in one place"]),
    hd(40, 2914, 680, 76, "7. Before the shoot", ["Purpose: everything ready before shoot day", "Camrhia responsibility: reminders and payments that run themselves"]),
    gy(40, 3036, 680, 96, "Reminder emails", ["What it is: automatic emails that keep payments on time", "Client: gets them", "Camrhia: sends reminders before the shoot and when the balance is due"]),
    gy(40, 3178, 680, 116, "Balance paid", ["What it is: the final payment before the shoot", "Client: pays the balance", "Photographer: sees it paid", "Camrhia: takes the payment and updates the app and dashboard"]),
    hd(40, 3340, 680, 76, "8. Shoot and editing", ["Purpose: capture and edit the photos", "Camrhia responsibility: keep the client informed while the photographer edits"]),
    gy(40, 3462, 680, 116, "Shoot day", ["What it is: the day of the session", "Photographer: shoots", "Client: shows up", "Camrhia: the session is ready in the app"]),
    gy(40, 3624, 680, 116, "Shoot complete", ["What it is: the switch from shooting to editing", "Photographer: marks it complete", "Client: gets an email that photos are being edited", "Camrhia: sends that email automatically"]),
    gy(40, 3786, 680, 96, "In editing", ["What it is: the stage while photos are being edited", "Photographer: uploads photos and edits", "Camrhia: moves the session to Editing, and attaching a gallery marks the shoot complete"]),
    hd(40, 3928, 680, 76, "9. Gallery delivery", ["Purpose: hand the photos to the client", "Camrhia responsibility: a gallery that is easy to deliver and easy to open"]),
    gy(40, 4050, 330, 136, "Camrhia gallery", ["What it is: Camrhia hosted photo gallery", "Photographer: photos, layout, PIN, expiry", "Photographer: publishes it", "Client: gets an email with the PIN", "Camrhia: hosts it, also on the client page"]),
    gy(390, 4050, 330, 116, "Own link in the app", ["What it is: your own gallery link", "Photographer: adds own link in the app", "Client: gets the link by text or email", "Camrhia: Shoot complete popup, Send gallery?"]),
    gy(40, 4232, 680, 96, "Delivered", ["What it is: the finished state, the client has their photos", "Client: opens the gallery from email or dashboard", "Camrhia: marks the session Delivered in the app and dashboard"]),
  ],
  arrows: [
    ar(205, 172, 205, 216),
    ar(555, 172, 555, 216),
    ar(205, 334, 205, 378),
    ar(555, 334, 555, 378),
    ar(245, 334, 515, 378),
    ar(515, 334, 245, 378),
    ar(205, 496, 205, 540),
    ar(555, 496, 555, 540),
    ar(380, 618, 380, 662),
    ar(380, 760, 380, 804),
    ar(380, 942, 380, 986),
    ar(205, 1064, 205, 1108),
    ar(555, 1064, 555, 1108),
    ar(555, 1226, 555, 1270),
    ar(470, 1388, 470, 1432),
    ar(640, 1388, 640, 1432),
    ar(640, 1530, 640, 1574),
    ar(205, 1226, 205, 1736),
    ar(470, 1530, 470, 1736),
    ar(380, 1814, 380, 1858),
    ar(380, 1976, 380, 2020),
    ar(380, 2098, 380, 2142),
    ar(380, 2280, 380, 2324, { dashed: true }),
    ar(380, 2442, 380, 2486),
    ar(380, 2564, 380, 2608),
    ar(380, 2726, 380, 2770),
    ar(380, 2868, 380, 2912),
    ar(380, 2990, 380, 3034),
    ar(380, 3132, 380, 3176),
    ar(380, 3294, 380, 3338),
    ar(380, 3416, 380, 3460),
    ar(380, 3578, 380, 3622),
    ar(380, 3740, 380, 3784),
    ar(380, 3882, 380, 3926),
    ar(205, 4004, 205, 4048),
    ar(555, 4004, 555, 4048),
    ar(205, 4186, 205, 4230),
    ar(555, 4166, 555, 4230),
  ],
}

function subFill(t: string, dflt: string) {
  if (t.startsWith('Photographer')) return '#534AB7'
  if (t.startsWith('Client')) return '#0F6E56'
  if (t.startsWith('Camrhia')) return '#8A6112'
  if (t.startsWith('Purpose') || t.startsWith('What it is')) return '#5E5E5E'
  return dflt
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
    w: Math.round((d.w ?? 680) * fx),
    h: Math.round(d.h * fy),
    boxes: nb,
    arrows: d.arrows.map((a) => {
      const p1 = pt(a.x1, a.y1)
      const p2 = pt(a.x2, a.y2)
      return { ...a, x1: p1.x, y1: p1.y, x2: p2.x, y2: p2.y }
    }),
  }
}

const FULL_WIDE = spreadDia(FULL, 1, 1)

const EXTRA = 1800
const PAD = 250

const GRAD: Record<Col, [string, string]> = {
  gray: ['#F8F8F8', '#E8E8E8'],
  purple: ['#F5F4FF', '#E3E0FB'],
  teal: ['#EEFBF6', '#CFEBE1'],
  amber: ['#FFF8E8', '#F7E4B8'],
}

function dotFill(t: string) {
  if (t.startsWith('Photographer')) return '#534AB7'
  if (t.startsWith('Client')) return '#0F6E56'
  if (t.startsWith('Camrhia')) return '#C08A1E'
  return '#A8A29A'
}

function curve(x1: number, y1: number, x2: number, y2: number) {
  const dx = x2 - x1
  const dy = y2 - y1
  if (Math.abs(dx) > Math.abs(dy)) {
    const k = Math.min(70, Math.abs(dx) / 2) * (dx >= 0 ? 1 : -1)
    return 'M' + x1 + ' ' + y1 + ' C' + (x1 + k) + ' ' + y1 + ' ' + (x2 - k) + ' ' + y2 + ' ' + x2 + ' ' + y2
  }
  const k = Math.min(70, Math.abs(dy) / 2) * (dy >= 0 ? 1 : -1)
  return 'M' + x1 + ' ' + y1 + ' C' + x1 + ' ' + (y1 + k) + ' ' + x2 + ' ' + (y2 - k) + ' ' + x2 + ' ' + y2
}

function Diagram({ d }: { d: Dia }) {
  const mk = 'arrow-' + d.id
  const key = 'flow-' + d.id
  const rich = d.id.startsWith('full')
  const W = d.w ?? 680
  const NW = 240
  const svgRef = useRef<SVGSVGElement>(null)
  const wrapRef = useRef<HTMLDivElement>(null)
  const [pos, setPos] = useState<Record<number, { dx: number; dy: number }>>({})
  const [notes, setNotes] = useState<Record<number, string>>({})
  const [edits, setEdits] = useState<Record<number, string>>({})
  const [editing, setEditing] = useState<number | null>(null)
  const [noteEd, setNoteEd] = useState<number | null>(null)
  const [hov, setHov] = useState<number | null>(null)
  const [zoom, setZoom] = useState(1)
  const [cw, setCw] = useState(0)
  const drag = useRef<{ i: number; px: number; py: number; ox: number; oy: number; moved: boolean } | null>(null)

  const sideOf = (i: number) => (d.boxes[i].x + d.boxes[i].w / 2 > W / 2 + 10 ? 'r' : 'l')
  const hasNote = (i: number) => !!(notes[i] ?? '').trim() || noteEd === i
  let padL = 24
  let padR = 24
  d.boxes.forEach((_b, i) => {
    if (hasNote(i)) {
      if (sideOf(i) === 'r') padR = PAD
      else padL = PAD
    }
  })
  const SC = (cw > 0 ? cw / (W + 48) : 1) * zoom

  useEffect(() => {
    try {
      const raw = localStorage.getItem(key)
      if (raw) {
        const j = JSON.parse(raw)
        setPos(j.pos ?? {})
        setNotes(j.notes ?? {})
        setEdits(j.edits ?? {})
      }
      const z = parseFloat(localStorage.getItem('flow-zoom2') || '')
      if (z >= 0.6 && z <= 2.4) setZoom(z)
    } catch {}
  }, [key])

  useEffect(() => {
    const el = wrapRef.current
    if (!el) return
    const f = () => setCw(el.clientWidth)
    f()
    window.addEventListener('resize', f)
    return () => window.removeEventListener('resize', f)
  }, [])

  useEffect(() => {
    const box = wrapRef.current
    if (!box) return
    box.scrollLeft = (padL - 24) * SC
  }, [cw, zoom])

  useEffect(() => {
    if (noteEd === null) return
    const box = wrapRef.current
    const bx = d.boxes[noteEd]
    if (!box || !bx) return
    const r = sideOf(noteEd) === 'r'
    const x1 = r ? bx.x : bx.x - 14 - NW
    const x2 = r ? bx.x + bx.w + 14 + NW : bx.x + bx.w
    const mid = ((x1 + x2) / 2 + padL) * SC
    box.scrollTo({ left: Math.max(0, mid - box.clientWidth / 2), behavior: 'smooth' })
  }, [noteEd])

  function setZ(z: number) {
    const v = Math.max(0.6, Math.min(2.4, Math.round(z * 100) / 100))
    setZoom(v)
    try { localStorage.setItem('flow-zoom2', String(v)) } catch {}
  }

  function save(p: Record<number, { dx: number; dy: number }>, n: Record<number, string>, e: Record<number, string>) {
    try { localStorage.setItem(key, JSON.stringify({ pos: p, notes: n, edits: e })) } catch {}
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

  const defSub = (i: number) => {
    const b = d.boxes[i]
    return b.s === undefined ? [] : Array.isArray(b.s) ? b.s : [b.s]
  }
  const defaultText = (i: number) => [d.boxes[i].t, ...defSub(i)].join('\n')
  const view = (i: number) => {
    const b = d.boxes[i]
    const raw = edits[i]
    if (raw === undefined) return { title: b.t, sub: defSub(i), h: b.h }
    const all = raw.split('\n')
    const ls = all.map((x) => x.trim()).filter(Boolean)
    const count = editing === i ? all.length : ls.length
    return { title: ls[0] ?? '', sub: ls.slice(1), h: Math.max(b.h, 16 + 20 * count) }
  }
  const gAdj = (i: number, y: number) => (i >= 0 && y > d.boxes[i].y + d.boxes[i].h / 2 ? view(i).h - d.boxes[i].h : 0)

  function toSvg(e: RPE) {
    const svg = svgRef.current
    const m = svg ? svg.getScreenCTM() : null
    if (!svg || !m) return { x: 0, y: 0 }
    const pt = svg.createSVGPoint()
    pt.x = e.clientX
    pt.y = e.clientY
    return pt.matrixTransform(m.inverse())
  }

  const totalW = W + padL + padR

  return (
    <div>
      <div className="mb-3 flex items-center gap-2 text-xs text-ink-soft">
        <span>Text size</span>
        <button type="button" onClick={() => setZ(zoom - 0.15)} className="rounded-full border border-line px-3 py-1 text-sm hover:text-ink">A-</button>
        <span>{Math.round(zoom * 100)}%</span>
        <button type="button" onClick={() => setZ(zoom + 0.15)} className="rounded-full border border-line px-3 py-1 text-sm hover:text-ink">A+</button>
      </div>
      <div ref={wrapRef} style={{ overflowX: 'auto' }}>
      <svg ref={svgRef} viewBox={'-' + padL + ' 0 ' + totalW + ' ' + (d.h + EXTRA)} role="img" aria-label={d.desc} style={{ display: 'block', width: Math.round(totalW * SC), maxWidth: 'none' }}>
        <defs>
          <marker id={mk} viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
            <path d="M2 1L8 5L2 9" fill="none" stroke="#5E5E5E" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
          </marker>
          <filter id={'sh-' + d.id} x="-10%" y="-10%" width="120%" height="150%">
            <feDropShadow dx="0" dy="2" stdDeviation="3" floodColor="#2A1F24" floodOpacity="0.14" />
          </filter>
          {(Object.keys(GRAD) as Col[]).map((c) => (
            <linearGradient key={c} id={'g-' + d.id + '-' + c} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor={GRAD[c][0]} />
              <stop offset="100%" stopColor={GRAD[c][1]} />
            </linearGradient>
          ))}
          <linearGradient id={'hg-' + d.id} x1="0" y1="0" x2="1" y2="0">
            <stop offset="0%" stopColor="#3B2A31" />
            <stop offset="100%" stopColor="#2A1F24" />
          </linearGradient>
          <pattern id={'dots-' + d.id} width="22" height="22" patternUnits="userSpaceOnUse">
            <circle cx="2" cy="2" r="1.2" fill="#E6DCCD" />
          </pattern>
        </defs>
        <rect x={-padL} y={0} width={totalW} height={d.h + EXTRA} fill={'url(#dots-' + d.id + ')'} />
        {d.arrows.map((a, i) => {
          const o1 = off(bind[i].a)
          const o2 = off(bind[i].b)
          return (
            <path key={i} d={curve(a.x1 + o1.dx, a.y1 + o1.dy + gAdj(bind[i].a, a.y1), a.x2 + o2.dx, a.y2 + o2.dy + gAdj(bind[i].b, a.y2))} fill="none" stroke="#5E5E5E" strokeWidth={1.6} strokeLinecap="round" strokeDasharray={a.dashed ? '3 4' : undefined} markerEnd={'url(#' + mk + ')'} markerStart={a.both ? 'url(#' + mk + ')' : undefined} />
          )
        })}
        {(d.labels ?? []).map((l, i) => (
          <text key={i} x={l.x} y={l.y} textAnchor="middle" dominantBaseline="central" fontSize={12} fill="#5E5E5E">{l.t}</text>
        ))}
        {d.boxes.map((b, i) => {
          const v = view(i)
          const sub = v.sub
          const bh = v.h
          const n = 1 + sub.length
          const y0 = b.y + bh / 2 - (n - 1) * 10
          const cx = b.x + b.w / 2
          const col = b.c ? PAL[b.c] : null
          const o = off(i)
          const isHead = !!b.head
          const isEd = editing === i
          const num = isHead ? v.title.match(/^(\d+)\.\s*(.*)$/) : null
          const title = num ? num[2] : v.title
          const left = rich && !isHead && sub.length > 0
          const rx = isHead ? Math.min(bh / 2, 30) : rich ? 20 : 14
          const showPill = (hov === i || isEd) && !hasNote(i)
          const pillX = sideOf(i) === 'r' ? b.x + b.w - 78 : b.x + 14
          return (
            <g
              key={i}
              transform={'translate(' + o.dx + ' ' + o.dy + ')'}
              style={{ cursor: 'grab', touchAction: 'none' }}
              onPointerEnter={() => setHov(i)}
              onPointerLeave={() => setHov((h) => (h === i ? null : h))}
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
                const nx = clamp(g.ox + mx, -b.x, W - b.w - b.x)
                const ny = clamp(g.oy + my, -b.y, d.h + EXTRA - b.h - b.y)
                setPos((p0) => ({ ...p0, [i]: { dx: nx, dy: ny } }))
              }}
              onPointerUp={() => {
                const g = drag.current
                drag.current = null
                if (!g) return
                if (g.moved) save(pos, notes, edits)
                else {
                  setEditing(i)
                  setNoteEd(null)
                }
              }}
            >
              {isHead ? (
                <rect x={b.x} y={b.y} width={b.w} height={bh} rx={rx} fill={'url(#hg-' + d.id + ')'} stroke="#C9A27A" strokeWidth={isEd ? 2 : 0} filter={'url(#sh-' + d.id + ')'} />
              ) : b.dashed ? (
                <rect x={b.x} y={b.y} width={b.w} height={bh} rx={rx} fill="#FDFBF7" stroke="#8A8178" strokeWidth={isEd ? 2 : 1} strokeDasharray="5 4" />
              ) : (
                <rect x={b.x} y={b.y} width={b.w} height={bh} rx={rx} fill={'url(#g-' + d.id + '-' + b.c + ')'} stroke={col!.s} strokeWidth={isEd ? 2 : 0.8} filter={'url(#sh-' + d.id + ')'} />
              )}
              {!isEd && num ? (
                <g style={{ pointerEvents: 'none' }}>
                  <circle cx={b.x + 34} cy={b.y + bh / 2} r={16} fill="#D9B98A" />
                  <text x={b.x + 34} y={b.y + bh / 2} textAnchor="middle" dominantBaseline="central" fontSize={15} fontWeight={700} fill="#2A1F24">{num[1]}</text>
                </g>
              ) : null}
              {!isEd ? (
                <text x={left ? b.x + 20 : cx} y={y0} textAnchor={left ? 'start' : 'middle'} dominantBaseline="central" fontSize={isHead ? 15 : b.plain ? 12 : 14} fontWeight={isHead ? 600 : b.plain ? 400 : 500} fill={isHead ? '#FFF6EA' : col ? col.t : b.plain ? '#5E5E5E' : '#444444'} style={{ pointerEvents: 'none' }}>{title}</text>
              ) : null}
              {!isEd ? sub.map((t, j) => {
                const yy = y0 + 20 * (j + 1)
                if (isHead) {
                  const hf = t.startsWith('Camrhia') ? '#F2C879' : t.startsWith('Purpose') ? '#D9C7B0' : '#E9D9C4'
                  return <text key={j} x={cx} y={yy} textAnchor="middle" dominantBaseline="central" fontSize={12} fill={hf} style={{ pointerEvents: 'none' }}>{t}</text>
                }
                if (left) {
                  return (
                    <g key={j} style={{ pointerEvents: 'none' }}>
                      <circle cx={b.x + 26} cy={yy} r={3.5} fill={dotFill(t)} />
                      <text x={b.x + 38} y={yy} textAnchor="start" dominantBaseline="central" fontSize={12} fill={subFill(t, col ? col.u : '#5E5E5E')}>{t}</text>
                    </g>
                  )
                }
                return <text key={j} x={cx} y={yy} textAnchor="middle" dominantBaseline="central" fontSize={12} fill={subFill(t, col ? col.u : '#5E5E5E')} style={{ pointerEvents: 'none' }}>{t}</text>
              }) : null}
              {showPill ? (
                <g
                  style={{ cursor: 'pointer' }}
                  onPointerDown={(e) => e.stopPropagation()}
                  onClick={(e) => {
                    e.stopPropagation()
                    setEditing(null)
                    setNoteEd(i)
                  }}
                >
                  <rect x={pillX} y={b.y - 13} width={64} height={24} rx={12} fill="#2A1F24" />
                  <text x={pillX + 32} y={b.y - 1} textAnchor="middle" dominantBaseline="central" fontSize={12} fill="#FFF6EA" style={{ pointerEvents: 'none' }}>+ note</text>
                </g>
              ) : null}
            </g>
          )
        })}
        {d.boxes.map((b, i) => {
          const txt = notes[i] ?? ''
          if (!txt.trim() && noteEd !== i) return null
          const o = off(i)
          const r = sideOf(i) === 'r'
          const nx = r ? b.x + b.w + 14 : b.x - 14 - NW
          const ny = b.y
          if (noteEd === i) {
            const nh = Math.max(84, txt.split('\n').length * 18 + 30)
            return (
              <g key={'n' + i} transform={'translate(' + o.dx + ' ' + o.dy + ')'}>
                <foreignObject x={nx} y={ny} width={NW} height={nh}>
                  <div style={{ height: '100%', boxSizing: 'border-box', background: 'linear-gradient(#FFF8E8, #F7E4B8)', border: '1px solid #E0C16A', borderRadius: 18, padding: 8, boxShadow: '0 2px 6px rgba(42,31,36,0.14)' }}>
                    <textarea
                      autoFocus
                      value={txt}
                      placeholder="Write a note, one bullet per line"
                      onChange={(e) => {
                        const nn = { ...notes, [i]: e.target.value }
                        setNotes(nn)
                        save(pos, nn, edits)
                      }}
                      onBlur={() => {
                        setNoteEd(null)
                        if (!(notes[i] ?? '').trim()) {
                          const nn = { ...notes }
                          delete nn[i]
                          setNotes(nn)
                          save(pos, nn, edits)
                        }
                      }}
                      onKeyDown={(e) => { if (e.key === 'Escape') setNoteEd(null) }}
                      style={{ width: '100%', height: '100%', border: 'none', outline: 'none', background: 'transparent', resize: 'none', fontSize: 13, lineHeight: '18px', color: '#5A4A1A', fontFamily: 'inherit', padding: '0 4px', boxSizing: 'border-box' }}
                    />
                  </div>
                </foreignObject>
              </g>
            )
          }
          const lines = wrapLines(txt, 30)
          const nh = lines.length * 18 + 20
          return (
            <g key={'n' + i} transform={'translate(' + o.dx + ' ' + o.dy + ')'} style={{ cursor: 'text' }} onClick={() => { setNoteEd(i); setEditing(null) }}>
              <rect x={nx} y={ny} width={NW} height={nh} rx={18} fill={'url(#g-' + d.id + '-amber)'} stroke="#E0C16A" strokeWidth={0.8} filter={'url(#sh-' + d.id + ')'} />
              {lines.map((ln, k) => (
                <g key={k} style={{ pointerEvents: 'none' }}>
                  {ln.first ? <circle cx={nx + 18} cy={ny + 19 + k * 18} r={3.2} fill="#C08A1E" /> : null}
                  <text x={nx + 30} y={ny + 19 + k * 18} fontSize={12.5} fill="#5A4A1A" dominantBaseline="central">{ln.t}</text>
                </g>
              ))}
            </g>
          )
        })}
        {editing !== null && d.boxes[editing] ? (() => {
          const i = editing
          const b = d.boxes[i]
          const o = off(i)
          const v = view(i)
          const head = !!b.head
          return (
            <g key="edit" transform={'translate(' + o.dx + ' ' + o.dy + ')'}>
              <foreignObject x={head ? b.x + 28 : b.x + 12} y={b.y + 8} width={head ? b.w - 56 : b.w - 24} height={v.h - 16}>
                <textarea
                  autoFocus
                  value={edits[i] ?? defaultText(i)}
                  onChange={(e) => {
                    const ne = { ...edits, [i]: e.target.value }
                    setEdits(ne)
                    save(pos, notes, ne)
                  }}
                  onBlur={() => {
                    setEditing(null)
                    if (edits[i] !== undefined && !edits[i].trim()) {
                      const ne = { ...edits }
                      delete ne[i]
                      setEdits(ne)
                      save(pos, notes, ne)
                    }
                  }}
                  onKeyDown={(e) => { if (e.key === 'Escape') setEditing(null) }}
                  style={{ width: '100%', height: '100%', border: 'none', outline: 'none', background: 'transparent', resize: 'none', overflow: 'hidden', fontSize: 13, lineHeight: '20px', color: head ? '#FFF6EA' : '#2A1F24', fontFamily: 'inherit', padding: '0 4px', boxSizing: 'border-box', textAlign: head ? 'center' : 'left' }}
                />
              </foreignObject>
            </g>
          )
        })() : null}
      </svg>
      </div>
      <div className="mt-3 flex items-center justify-between gap-3 text-xs text-ink-soft">
        <span>Drag a card to move it. Click a card to type in it. Hover a card and tap + note to add a note.</span>
        <button type="button" onClick={() => { setPos({}); save({}, notes, edits) }} className="rounded-full border border-line px-3 py-1 hover:text-ink">Reset layout</button>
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
