'use client'

import { useEffect, useRef, useState } from 'react'
import Link from 'next/link'

export type CardNote = { id: string; client_key: string; body: string; remind_on: string | null; done: boolean }
export type StatusKind = 'contract' | 'questionnaire' | 'balance' | 'editing' | 'delivered' | 'set' | 'none'
export type CardClient = {
  key: string
  name: string
  phone: string | null
  email: string | null
  next: string | null
  last: string | null
  typeLabel: string | null
  cover: string | null
  href: string | null
  status: { kind: StatusKind; text: string }
  balance: number
}

const todayStr = () => { const d = new Date(); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0') }
const toDate = (s: string) => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d) }
const shortDate = (s: string) => toDate(s).toLocaleDateString(undefined, { month: 'short', day: 'numeric' })
const longDate = (s: string | null) => (s ? toDate(s).toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' }) : '')
const daysBetween = (a: string, b: string) => Math.round((toDate(b).getTime() - toDate(a).getTime()) / 86400000)

export function shootLine(c: { next: string | null; last: string | null }): string {
  const today = todayStr()
  if (c.next) {
    const n = daysBetween(today, c.next)
    const when = n <= 0 ? 'today' : n === 1 ? 'tomorrow' : 'in ' + n + ' days'
    return shortDate(c.next) + ' · ' + when
  }
  if (c.last) return 'Last shoot ' + shortDate(c.last)
  return 'No shoot scheduled'
}

export function initialsOf(name: string): string {
  const words = name.replace(/&/g, ' ').split(/\s+/).filter((w) => /[a-z0-9]/i.test(w) && !/^(and|the)$/i.test(w))
  if (!words.length) return '?'
  const first = words[0][0]
  const last = words.length > 1 ? words[words.length - 1][0] : ''
  return (first + last).toUpperCase()
}

export const money = (n: number) => '$' + Math.round(n).toLocaleString()

const GLASS = {
  background: 'linear-gradient(160deg, rgba(255,255,255,0.66), rgba(255,255,255,0.38))',
  border: '1px solid rgba(255,255,255,0.75)',
  boxShadow: '0 18px 40px -22px rgba(90,50,60,0.45)',
} as const

const COVER_FALLBACK = 'linear-gradient(150deg, color-mix(in srgb, var(--color-twilight) 22%, #ffffff) 0%, color-mix(in srgb, var(--color-twilight) 12%, #ffffff) 55%, color-mix(in srgb, var(--color-twilight) 28%, #ffffff) 100%)'

const ICON_BTN = 'inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-white/80 bg-white/70 text-ink transition hover:border-twilight hover:text-twilight'

function PhoneIcon() { return <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d="M22 16.9v3a2 2 0 0 1-2.2 2 19.8 19.8 0 0 1-8.6-3.1 19.5 19.5 0 0 1-6-6A19.8 19.8 0 0 1 2.1 4.2 2 2 0 0 1 4.1 2h3a2 2 0 0 1 2 1.7c.1.9.4 1.8.7 2.7a2 2 0 0 1-.5 2.1L8 9.8a16 16 0 0 0 6 6l1.3-1.3a2 2 0 0 1 2.1-.5c.9.3 1.8.6 2.7.7a2 2 0 0 1 1.7 2z" /></svg> }
function TextIcon() { return <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z" /></svg> }
function MailIcon() { return <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" aria-hidden><rect x="2" y="4" width="20" height="16" rx="2" /><path d="m22 7-10 6L2 7" /></svg> }
function NoteIcon() { return <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d="M14 3H6a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V9z" /><path d="M14 3v6h6" /><path d="M8 13h8M8 17h5" /></svg> }

function StatusIcon({ kind }: { kind: StatusKind }) {
  const cls = 'h-4 w-4 shrink-0'
  if (kind === 'delivered' || kind === 'set') return <svg viewBox="0 0 24 24" className={cls} fill="none" stroke="currentColor" strokeWidth={2.2} strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d="M20 6 9 17l-5-5" /></svg>
  if (kind === 'editing') return <svg viewBox="0 0 24 24" className={cls} fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d="M12 20h9" /><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4z" /></svg>
  if (kind === 'balance') return <svg viewBox="0 0 24 24" className={cls} fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" aria-hidden><circle cx="12" cy="12" r="9" /><path d="M12 7v10M15 9.5c0-1-1.3-1.5-3-1.5s-3 .6-3 1.7c0 2.6 6 1.3 6 3.8 0 1.1-1.3 1.7-3 1.7s-3-.5-3-1.5" /></svg>
  if (kind === 'none') return <svg viewBox="0 0 24 24" className={cls} fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" aria-hidden><circle cx="12" cy="12" r="9" /><path d="M12 8v4M12 16h.01" /></svg>
  return <svg viewBox="0 0 24 24" className={cls} fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" aria-hidden><circle cx="12" cy="12" r="9" /><path d="M12 7v5l3 2" /></svg>
}

export function StatusLine({ status, className = '' }: { status: CardClient['status']; className?: string }) {
  const urgent = status.kind === 'contract' || status.kind === 'questionnaire' || status.kind === 'balance'
  return (
    <span className={'inline-flex min-w-0 items-center gap-1.5 text-sm font-medium ' + (urgent ? 'text-twilight' : 'text-ink') + ' ' + className}>
      <StatusIcon kind={status.kind} />
      <span className="min-w-0 break-words">{status.text}</span>
    </span>
  )
}

export function TypePill({ label }: { label: string | null }) {
  if (!label) return null
  return <span className="inline-flex max-w-full shrink-0 items-center truncate rounded-full border border-white/80 bg-white/90 px-2.5 py-0.5 text-xs font-semibold text-twilight shadow-[0_4px_12px_-6px_rgba(90,50,60,0.45)]">{label}</span>
}

function Cover({ c, className, initialsClass }: { c: CardClient; className: string; initialsClass: string }) {
  const [bad, setBad] = useState(false)
  if (c.cover && !bad) {
    // eslint-disable-next-line @next/next/no-img-element
    return <img src={c.cover} alt="" loading="lazy" onError={() => setBad(true)} className={className + ' object-cover'} />
  }
  return (
    <div className={className + ' flex items-center justify-center'} style={{ background: COVER_FALLBACK }}>
      <span className={'font-fraunces font-semibold text-twilight ' + initialsClass}>{initialsOf(c.name)}</span>
    </div>
  )
}

export function Avatar({ c, size = 'h-10 w-10' }: { c: CardClient; size?: string }) {
  return <Cover c={c} className={size + ' shrink-0 overflow-hidden rounded-full'} initialsClass="text-sm" />
}

export function ContactButtons({ c, onAddContact, compact = false }: { c: CardClient; onAddContact: () => void; compact?: boolean }) {
  const tel = c.phone ? c.phone.replace(/[^+\d]/g, '') : ''
  if (!c.phone && !c.email) {
    return (
      <button type="button" onClick={onAddContact} className="whitespace-nowrap rounded-full px-2 py-1 text-sm font-semibold text-twilight underline-offset-2 transition hover:underline">
        Add phone or email
      </button>
    )
  }
  return (
    <div className={'flex items-center ' + (compact ? 'gap-1' : 'gap-1.5')}>
      {c.phone && (
        <>
          <a href={'tel:' + tel} aria-label={'Call ' + c.name} title={'Call ' + c.phone} className={ICON_BTN}><PhoneIcon /></a>
          <a href={'sms:' + tel} aria-label={'Text ' + c.name} title={'Text ' + c.phone} className={ICON_BTN}><TextIcon /></a>
        </>
      )}
      {c.email && <a href={'mailto:' + c.email} aria-label={'Email ' + c.name} title={'Email ' + c.email} className={ICON_BTN}><MailIcon /></a>}
    </div>
  )
}

const POP_FIELD = 'w-full rounded-lg border border-line bg-white px-2.5 py-2 text-sm text-ink outline-none focus:border-twilight'

export function NotesPopover({ c, notes, cts, focus, onClose, onAddNote, onToggleNote, onDeleteNote, onAddContact }: {
  c: CardClient
  notes: CardNote[]
  cts: { id: string; name: string; role: string | null; phone: string | null; email: string | null }[]
  focus: 'notes' | 'contact'
  onClose: () => void
  onAddNote: (body: string) => void
  onToggleNote: (n: CardNote) => void
  onDeleteNote: (id: string) => void
  onAddContact: (v: { phone: string; email: string }) => void
}) {
  const ref = useRef<HTMLDivElement>(null)
  const [body, setBody] = useState('')
  const [phone, setPhone] = useState('')
  const [email, setEmail] = useState('')
  const limit = (() => { const d = new Date(); d.setDate(d.getDate() + 14); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0') })()

  useEffect(() => {
    const onDown = (e: MouseEvent) => { if (ref.current && !ref.current.contains(e.target as Node)) onClose() }
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose() }
    document.addEventListener('mousedown', onDown)
    document.addEventListener('keydown', onKey)
    const t = window.setTimeout(() => { ref.current?.querySelector<HTMLElement>(focus === 'contact' ? '[data-contact-first]' : 'textarea')?.focus() }, 0)
    return () => { document.removeEventListener('mousedown', onDown); document.removeEventListener('keydown', onKey); window.clearTimeout(t) }
  }, [onClose, focus])

  function saveNote() { if (!body.trim()) return; onAddNote(body.trim()); setBody('') }
  function saveContact() { if (!phone.trim() && !email.trim()) return; onAddContact({ phone: phone.trim(), email: email.trim() }); setPhone(''); setEmail('') }

  return (
    <div
      ref={ref}
      role="dialog"
      aria-label={'Notes for ' + c.name}
      className="absolute right-3 top-[calc(100%-3.25rem)] z-30 w-[min(20rem,calc(100vw-3rem))] rounded-2xl border border-white/85 bg-[#FBF8F4] p-4 text-left shadow-[0_24px_50px_-20px_rgba(90,50,60,0.55)]"
      onClick={(e) => e.stopPropagation()}
    >
      <div className="flex items-center justify-between gap-2">
        <p className="min-w-0 truncate font-fraunces text-base font-semibold text-ink">{c.name}</p>
        <button type="button" onClick={onClose} aria-label="Close" title="Close" className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-ink-soft transition hover:bg-black/5 hover:text-ink">
          <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" aria-hidden><path d="M18 6 6 18M6 6l12 12" /></svg>
        </button>
      </div>

      {(focus === 'contact' || (!c.phone && !c.email)) && (
        <div className="mt-3 rounded-xl border border-white/80 bg-white/70 p-3">
          <p className="text-xs font-semibold uppercase tracking-[0.12em] text-ink-soft">Contact</p>
          {cts.filter((p) => p.phone || p.email).map((p) => (
            <p key={p.id} className="mt-1 break-words text-sm text-ink">{p.name}{p.role ? ' · ' + p.role : ''}: {[p.phone, p.email].filter(Boolean).join(' · ')}</p>
          ))}
          <div className="mt-2 space-y-2">
            <input data-contact-first className={POP_FIELD} placeholder="Phone" inputMode="tel" aria-label="Phone" value={phone} onChange={(e) => setPhone(e.target.value)} />
            <input className={POP_FIELD} placeholder="Email" inputMode="email" aria-label="Email" value={email} onChange={(e) => setEmail(e.target.value)} />
            <button type="button" onClick={saveContact} disabled={!phone.trim() && !email.trim()} className="whitespace-nowrap rounded-lg bg-twilight px-3 py-1.5 text-sm font-medium text-white transition hover:opacity-90 disabled:opacity-40">Save contact</button>
          </div>
        </div>
      )}

      <p className="mt-3 text-xs font-semibold uppercase tracking-[0.12em] text-ink-soft">Notes for future shoots</p>
      <div className="mt-2 max-h-48 space-y-1.5 overflow-y-auto pr-1">
        {notes.length === 0 && <p className="text-sm text-ink-soft">No notes yet.</p>}
        {notes.map((n) => {
          const due = !n.done && !!n.remind_on && n.remind_on <= limit
          return (
            <div key={n.id} className="flex items-start gap-2 rounded-xl border border-white/80 bg-white/70 px-3 py-2">
              {n.remind_on && <input type="checkbox" checked={n.done} onChange={() => onToggleNote(n)} className="mt-1" aria-label="Done" />}
              <div className="min-w-0 flex-1 text-sm">
                <p className={'break-words text-ink ' + (n.done ? 'line-through opacity-60' : '')}>{n.body}</p>
                {n.remind_on && <p className={'text-xs font-medium ' + (due ? 'text-twilight' : 'text-ink-soft')}>Remind {longDate(n.remind_on)}{due ? ' · due' : ''}</p>}
              </div>
              <button type="button" aria-label="Delete note" title="Delete note" onClick={() => { if (window.confirm('Delete this note?')) onDeleteNote(n.id) }} className="text-ink-soft transition hover:text-ink">×</button>
            </div>
          )
        })}
      </div>
      <div className="mt-2 space-y-2">
        <textarea className={POP_FIELD} rows={2} placeholder="e.g. Son is 17, will need seniors next year" aria-label="New note" value={body} onChange={(e) => setBody(e.target.value)} />
        <button type="button" onClick={saveNote} disabled={!body.trim()} className="whitespace-nowrap rounded-lg bg-twilight px-3 py-1.5 text-sm font-medium text-white transition hover:opacity-90 disabled:opacity-40">Add note</button>
      </div>
    </div>
  )
}

export type PopState = { key: string; focus: 'notes' | 'contact' } | null

export function ClientTile({ c, notes, cts, pop, setPop, api }: {
  c: CardClient
  notes: CardNote[]
  cts: { id: string; name: string; role: string | null; phone: string | null; email: string | null }[]
  pop: PopState
  setPop: (p: PopState) => void
  api: {
    addNote: (k: string, body: string) => void
    toggleNote: (n: CardNote) => void
    delNote: (id: string) => void
    addContact: (k: string, name: string, v: { phone: string; email: string }) => void
  }
}) {
  const open = pop?.key === c.key
  const limit = (() => { const d = new Date(); d.setDate(d.getDate() + 14); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0') })()
  const due = notes.some((n) => !n.done && !!n.remind_on && n.remind_on <= limit)
  const shoot = shootLine(c)
  const overlay = 'absolute inset-0 z-0 rounded-2xl'

  return (
    <article className={'group relative flex h-full flex-col rounded-2xl backdrop-blur-xl transition ' + (open ? 'z-40' : '')} style={GLASS}>
      {c.href
        ? <Link href={c.href} aria-label={'Open ' + c.name} className={overlay} />
        : <button type="button" aria-label={'Open notes for ' + c.name} onClick={() => setPop({ key: c.key, focus: 'notes' })} className={overlay} />}

      <div className="pointer-events-none relative overflow-hidden rounded-t-2xl">
        <Cover c={c} className="aspect-[16/9] w-full" initialsClass="text-4xl" />
        {c.typeLabel && <span className="absolute left-3 top-3"><TypePill label={c.typeLabel} /></span>}
      </div>

      <div className="pointer-events-none relative flex flex-1 flex-col px-4 pb-3 pt-3">
        <h2 className="line-clamp-2 break-words font-fraunces text-lg font-semibold leading-snug text-ink">{c.name}</h2>
        <p className={'mt-1 text-sm font-medium ' + (c.next ? 'text-ink' : 'text-ink-soft')}>{shoot}</p>
        <div className="mt-2"><StatusLine status={c.status} /></div>

        <div className="mt-auto flex items-center justify-between gap-2 pt-3">
          <div className="pointer-events-auto relative z-10 min-w-0">
            <ContactButtons c={c} onAddContact={() => setPop(open && pop?.focus === 'contact' ? null : { key: c.key, focus: 'contact' })} />
          </div>
          <button
            type="button"
            onClick={() => setPop(open && pop?.focus === 'notes' ? null : { key: c.key, focus: 'notes' })}
            aria-label={'Notes for ' + c.name + (notes.length ? ' (' + notes.length + ')' : '')}
            aria-expanded={open}
            title="Notes"
            className={'pointer-events-auto relative z-10 ' + ICON_BTN}
          >
            <NoteIcon />
            {(notes.length > 0 || due) && (
              <span className={'absolute -right-0.5 -top-0.5 h-2.5 w-2.5 rounded-full ring-2 ring-white ' + (due ? 'bg-twilight' : 'bg-ink-soft')} aria-hidden />
            )}
          </button>
        </div>
        {due && <p className="mt-1.5 text-right text-xs font-semibold text-twilight">Reminder due</p>}
      </div>

      {open && pop && (
        <NotesPopover
          c={c}
          notes={notes}
          cts={cts}
          focus={pop.focus}
          onClose={() => setPop(null)}
          onAddNote={(b) => api.addNote(c.key, b)}
          onToggleNote={api.toggleNote}
          onDeleteNote={api.delNote}
          onAddContact={(v) => api.addContact(c.key, c.name, v)}
        />
      )}
    </article>
  )
}

const COLS = 'md:grid-cols-[minmax(0,2.2fr)_minmax(0,1.2fr)_minmax(0,1.6fr)_minmax(0,0.8fr)_minmax(0,1fr)]'

export function ClientTable({ rows, notesBy, ctsBy, pop, setPop, api }: {
  rows: CardClient[]
  notesBy: Record<string, CardNote[]>
  ctsBy: Record<string, { id: string; name: string; role: string | null; phone: string | null; email: string | null }[]>
  pop: PopState
  setPop: (p: PopState) => void
  api: Parameters<typeof ClientTile>[0]['api']
}) {
  const head = 'text-xs font-semibold uppercase tracking-[0.12em] text-ink-soft'
  return (
    <div className="mt-5 overflow-visible rounded-2xl backdrop-blur-xl" style={GLASS}>
      <div className={'hidden gap-4 border-b border-white/70 px-5 py-3 md:grid ' + COLS} aria-hidden>
        <span className={head}>Client</span>
        <span className={head}>Next shoot</span>
        <span className={head}>Status</span>
        <span className={head}>Balance</span>
        <span className={head + ' text-right'}>Contact</span>
      </div>
      <ul className="divide-y divide-white/70">
        {rows.map((c) => {
          const open = pop?.key === c.key
          const nn = notesBy[c.key] ?? []
          return (
            <li key={c.key} className={'relative ' + (open ? 'z-40' : '')}>
              <div className={'grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-3 gap-y-2 px-4 py-3.5 transition hover:bg-white/40 md:gap-4 md:px-5 ' + COLS}>
                <div className="flex min-w-0 items-center gap-3">
                  <Avatar c={c} />
                  <div className="min-w-0">
                    {c.href
                      ? <Link href={c.href} className="block truncate font-fraunces text-base font-semibold text-ink hover:underline">{c.name}</Link>
                      : <button type="button" onClick={() => setPop({ key: c.key, focus: 'notes' })} className="block max-w-full truncate font-fraunces text-base font-semibold text-ink hover:underline">{c.name}</button>}
                    <div className="mt-0.5 flex flex-wrap items-center gap-1.5">
                      <TypePill label={c.typeLabel} />
                      <span className="text-xs font-medium text-ink-soft md:hidden">{shootLine(c)}</span>
                    </div>
                  </div>
                </div>
                <div className="hidden min-w-0 text-sm font-medium text-ink md:block">
                  {c.next ? shootLine(c) : c.last ? <span className="text-ink-soft">{'Last shoot ' + shortDate(c.last)}</span> : <span className="text-ink-soft">Not scheduled</span>}
                </div>
                <div className="col-span-2 min-w-0 md:col-span-1"><StatusLine status={c.status} /></div>
                <div className="min-w-0 text-sm font-medium text-ink">
                  <span className="mr-1 text-xs font-semibold uppercase tracking-[0.12em] text-ink-soft md:hidden">Balance</span>
                  {c.balance > 0 ? money(c.balance) + ' due' : <span className="text-ink-soft">None due</span>}
                </div>
                <div className="flex items-center justify-end gap-1">
                  <ContactButtons c={c} compact onAddContact={() => setPop(open && pop?.focus === 'contact' ? null : { key: c.key, focus: 'contact' })} />
                  <button
                    type="button"
                    onClick={() => setPop(open && pop?.focus === 'notes' ? null : { key: c.key, focus: 'notes' })}
                    aria-label={'Notes for ' + c.name}
                    aria-expanded={open}
                    title="Notes"
                    className={"relative " + ICON_BTN}
                  >
                    <NoteIcon />
                    {nn.length > 0 && <span className="absolute -right-0.5 -top-0.5 h-2.5 w-2.5 rounded-full bg-ink-soft ring-2 ring-white" aria-hidden />}
                  </button>
                </div>
              </div>
              {open && pop && (
                <NotesPopover
                  c={c}
                  notes={nn}
                  cts={ctsBy[c.key] ?? []}
                  focus={pop.focus}
                  onClose={() => setPop(null)}
                  onAddNote={(b) => api.addNote(c.key, b)}
                  onToggleNote={api.toggleNote}
                  onDeleteNote={api.delNote}
                  onAddContact={(v) => api.addContact(c.key, c.name, v)}
                />
              )}
            </li>
          )
        })}
      </ul>
    </div>
  )
}

