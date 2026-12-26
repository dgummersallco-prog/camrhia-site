'use client'

import { HowItWorks } from '@/app/components/HowItWorks'

import { useEffect, useMemo, useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { supabase } from '@/lib/supabase'
import { DashboardHeader } from '@/app/components/DashboardHeader'
import { PageHeader } from '@/app/components/PageHeader'
import { DateInput } from '@/app/components/DateInput'
import { ClientTile, ClientTable, type CardClient, type PopState, type StatusKind } from './ClientCards'

type S = { id: string; names: string | null; wedding_date: string | null; session_type: string | null; status: string | null; couple_user_id?: string | null; client_email?: string | null; client_phone?: string | null; delivered?: boolean | null; shoot_completed_at?: string | null; gallery_sent_at?: string | null; paid_in_full?: boolean | null; balance?: string | null; created_at?: string | null }
type Gal = { id: string; session_id: string | null; cover_path: string | null; cover_photo_id: string | null; created_at: string | null }
type Pay = { wedding_id: string | null; amount: number | null; status: string | null }
type Inv = { wedding_id: string | null; total: number | null; status: string | null }
const COVER_BASE = `${process.env.NEXT_PUBLIC_SUPABASE_URL ?? ''}/storage/v1/object/public/gallery-covers/`
const AVATAR_BASE = `${process.env.NEXT_PUBLIC_SUPABASE_URL ?? ''}/storage/v1/object/public/portfolio/`
type Contact = { wedding_id: string; phone: string | null }
type Inquiry = { invited_wedding_id: string | null; email: string | null; phone: string | null }
type Client = { key: string; name: string; sessions: S[]; last: string | null; next: string | null; phone: string | null; email: string | null; fromWeb: boolean; avatar?: string | null }

type Fam = { id: string; client_key: string; name: string; kind: string; date: string | null }
type FamIn = { name: string; kind: string; date: string }
type Person = { id: string; name: string; role: string | null; phone: string | null; email: string | null }
type Ct = Person & { client_key: string }
type CtIn = { name: string; role: string; phone: string; email: string }
type Note = { id: string; client_key: string; body: string; remind_on: string | null; done: boolean }
type NoteIn = { body: string; remind_on: string }
type Api = {
  addFam: (k: string, f: FamIn) => void
  delFam: (id: string) => void
  addCt: (k: string, v: CtIn) => void
  delCt: (id: string) => void
  addNote: (k: string, v: NoteIn) => void
  toggleNote: (n: Note) => void
  delNote: (id: string) => void
}

const ROSE = 'rgb(var(--scene-b, 184 98 106))'
const fmt = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
const todayStr = () => fmt(new Date())
const addDays = (s: string, n: number) => { const [y, m, d] = s.split('-').map(Number); return fmt(new Date(y, m - 1, d + n)) }
const fmtDate = (d: string | null) => { if (!d) return 'No date'; const [y, m, day] = d.split('-').map(Number); return new Date(y, m - 1, day).toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' }) }
const typeLabel = (t: string | null) => (t ? t.replace(/_/g, ' ').replace(/^./, (c) => c.toUpperCase()) : 'Session')
const isDue = (n: Note, limit: string) => !n.done && !!n.remind_on && n.remind_on <= limit

const KINDS: [string, string][] = [['child', 'Child'], ['spouse', 'Spouse'], ['partner', 'Partner'], ['anniversary', 'Anniversary'], ['other', 'Other']]
const FIELD = 'w-full rounded-lg border border-line bg-white px-2.5 py-1.5 text-xs text-ink outline-none focus:border-twilight'
const LABEL = 'text-[11px] uppercase tracking-[0.12em] text-ink-soft'

const GLASS = {
  background: 'linear-gradient(160deg, rgba(255,255,255,0.62), rgba(255,255,255,0.34))',
  border: '1px solid rgba(255,255,255,0.75)',
  boxShadow: '0 18px 40px -22px rgba(90,50,60,0.45)',
} as const
const GLASS_BACK = {
  background: 'rgba(255,255,255,0.8)',
  border: '1px solid rgba(255,255,255,0.85)',
  boxShadow: '0 18px 40px -22px rgba(90,50,60,0.45)',
} as const

function FamilyBlock({ items, onAdd, onDelete }: { items: Fam[]; onAdd: (f: FamIn) => void; onDelete: (id: string) => void }) {
  const [adding, setAdding] = useState(false)
  const [name, setName] = useState('')
  const [kind, setKind] = useState('child')
  const [date, setDate] = useState('')
  const field = FIELD
  function save() {
    const n = name.trim() || (kind === 'anniversary' ? 'Anniversary' : '')
    if (!n) return
    onAdd({ name: n, kind, date })
    setName(''); setDate(''); setKind('child'); setAdding(false)
  }
  return (
    <div>
      <div className="flex items-center justify-between">
        <p className={LABEL}>Family</p>
        {!adding && <button type="button" onClick={() => setAdding(true)} className="text-xs font-medium text-twilight hover:underline">+ Add</button>}
      </div>
      {items.length === 0 && !adding && <p className="mt-1 text-xs text-ink-soft">Nothing added yet.</p>}
      {items.length > 0 && (
        <div className="mt-2 flex flex-wrap gap-1.5">
          {items.map((f) => (
            <span key={f.id} className="inline-flex items-center gap-1.5 rounded-full border border-line bg-white px-3 py-1 text-xs text-ink">
              <span>{f.name}{f.date ? ' · ' + (f.kind === 'anniversary' ? '' : 'Birthday ') + fmtDate(f.date) : ''}</span>
              <button type="button" aria-label={'Remove ' + f.name} onClick={() => { if (window.confirm('Remove ' + f.name + '?')) onDelete(f.id) }} className="text-ink-soft hover:text-red-600">×</button>
            </span>
          ))}
        </div>
      )}
      {adding && (
        <div className="mt-2 space-y-2">
          <input className={field} placeholder={kind === 'anniversary' ? 'Label (optional)' : 'Name'} value={name} onChange={(e) => setName(e.target.value)} />
          <select className={field} value={kind} onChange={(e) => setKind(e.target.value)}>
            {KINDS.map(([k, l]) => <option key={k} value={k}>{l}</option>)}
          </select>
          <div>
            <p className="mb-0.5 text-[11px] text-ink-soft">{kind === 'anniversary' ? 'Anniversary date' : 'Birthday'}</p>
            <DateInput className={field} value={date} onChange={(e) => setDate(e.target.value)} />
          </div>
          <div className="flex gap-2">
            <button type="button" onClick={save} className="rounded-lg bg-twilight px-3 py-1.5 text-xs font-medium text-white">Save</button>
            <button type="button" onClick={() => setAdding(false)} className="rounded-lg border border-line px-3 py-1.5 text-xs text-ink">Cancel</button>
          </div>
        </div>
      )}
    </div>
  )
}

function ContactsBlock({ items, onAdd, onDelete }: { items: Ct[]; onAdd: (v: CtIn) => void; onDelete: (id: string) => void }) {
  const empty: CtIn = { name: '', role: '', phone: '', email: '' }
  const [adding, setAdding] = useState(false)
  const [v, setV] = useState<CtIn>(empty)
  function save() {
    if (!v.name.trim()) return
    onAdd({ name: v.name.trim(), role: v.role.trim(), phone: v.phone.trim(), email: v.email.trim() })
    setV(empty); setAdding(false)
  }
  return (
    <div>
      <div className="flex items-center justify-between">
        <p className={LABEL}>Who we talk to</p>
        {!adding && <button type="button" onClick={() => setAdding(true)} className="text-xs font-medium text-twilight hover:underline">+ Add</button>}
      </div>
      {items.length === 0 && !adding && <p className="mt-1 text-xs text-ink-soft">Add the coach, team mom, parent, whoever you deal with.</p>}
      <div className="mt-2 space-y-1.5">
        {items.map((p) => (
          <div key={p.id} className="flex items-start justify-between gap-2 rounded-xl border border-white/80 bg-white/70 px-3 py-2">
            <div className="min-w-0 text-xs">
              <p className="font-medium text-ink">{p.name}{p.role ? ' · ' + p.role : ''}</p>
              {(p.phone || p.email) && <p className="break-words text-ink-soft">{[p.phone, p.email].filter(Boolean).join(' · ')}</p>}
            </div>
            <button type="button" aria-label={'Remove ' + p.name} onClick={() => { if (window.confirm('Remove ' + p.name + '?')) onDelete(p.id) }} className="text-ink-soft hover:text-red-600">×</button>
          </div>
        ))}
      </div>
      {adding && (
        <div className="mt-2 space-y-2">
          <input className={FIELD} placeholder="Name" value={v.name} onChange={(e) => setV({ ...v, name: e.target.value })} />
          <input className={FIELD} placeholder="Role (Coach, Team mom, Mom...)" value={v.role} onChange={(e) => setV({ ...v, role: e.target.value })} />
          <input className={FIELD} placeholder="Phone" inputMode="tel" value={v.phone} onChange={(e) => setV({ ...v, phone: e.target.value })} />
          <input className={FIELD} placeholder="Email" inputMode="email" value={v.email} onChange={(e) => setV({ ...v, email: e.target.value })} />
          <div className="flex gap-2">
            <button type="button" onClick={save} className="rounded-lg bg-twilight px-3 py-1.5 text-xs font-medium text-white">Save</button>
            <button type="button" onClick={() => { setV(empty); setAdding(false) }} className="rounded-lg border border-line px-3 py-1.5 text-xs text-ink">Cancel</button>
          </div>
        </div>
      )}
    </div>
  )
}

function NotesBlock({ items, onAdd, onToggle, onDelete }: { items: Note[]; onAdd: (v: NoteIn) => void; onToggle: (n: Note) => void; onDelete: (id: string) => void }) {
  const [body, setBody] = useState('')
  const [date, setDate] = useState('')
  const limit = addDays(todayStr(), 14)
  function save() {
    if (!body.trim()) return
    onAdd({ body: body.trim(), remind_on: date })
    setBody(''); setDate('')
  }
  return (
    <div>
      <p className={LABEL}>Notes for future shoots</p>
      <div className="mt-2 space-y-2">
        <textarea className={FIELD} rows={2} placeholder="e.g. Son is 17, will need seniors next year" value={body} onChange={(e) => setBody(e.target.value)} />
        <button type="button" onClick={save} className="rounded-lg bg-twilight px-3 py-1.5 text-xs font-medium text-white">Add note</button>
      </div>
      <div className="mt-3 space-y-1.5">
        {items.map((n) => (
          <div key={n.id} className="flex items-start gap-2 rounded-xl border border-white/80 bg-white/70 px-3 py-2">
            {n.remind_on && <input type="checkbox" checked={n.done} onChange={() => onToggle(n)} className="mt-0.5" aria-label="Done" />}
            <div className="min-w-0 flex-1 text-xs">
              <p className={'break-words text-ink ' + (n.done ? 'line-through opacity-60' : '')}>{n.body}</p>
              {n.remind_on && (
                <p className={isDue(n, limit) ? 'font-semibold' : 'text-ink-soft'} style={isDue(n, limit) ? { color: ROSE } : undefined}>
                  Remind {fmtDate(n.remind_on)}{isDue(n, limit) ? ' · due' : ''}
                </p>
              )}
            </div>
            <button type="button" aria-label="Delete note" onClick={() => { if (window.confirm('Delete this note?')) onDelete(n.id) }} className="text-ink-soft hover:text-red-600">×</button>
          </div>
        ))}
      </div>
    </div>
  )
}

function ClientDetails({ c, fam, cts, notes, api }: { c: Client; fam: Fam[]; cts: Ct[]; notes: Note[]; api: Api }) {
  return (
    <div className="space-y-5">
      <NotesBlock items={notes} onAdd={(v) => api.addNote(c.key, v)} onToggle={api.toggleNote} onDelete={api.delNote} />
      <div>
        <p className={LABEL}>Sessions</p>
        <div className="mt-2 space-y-2">
          {c.sessions.map((s) => (
            <Link key={s.id} href={`/sessions/${s.id}`} className="flex items-center justify-between gap-2 rounded-xl border border-white/80 bg-white/70 px-3 py-2 transition hover:border-ink">
              <span className="text-sm font-medium text-ink">{typeLabel(s.session_type)}</span>
              <span className="text-[11px] text-ink-soft">{fmtDate(s.wedding_date)}</span>
            </Link>
          ))}
        </div>
      </div>
    </div>
  )
}

function CopyField({ label, value, href }: { label: string; value: string; href: string }) {
  const [done, setDone] = useState(false)
  const copy = () => {
    try { navigator.clipboard.writeText(value) } catch {}
    setDone(true)
    setTimeout(() => setDone(false), 1500)
  }
  return (
    <div>
      <p className="text-[11px] font-semibold uppercase tracking-widest text-ink-soft">{label}</p>
      <div className="mt-0.5 flex items-center gap-2">
        <a href={href} className="min-w-0 flex-1 truncate text-sm text-ink hover:underline">{value}</a>
        <button type="button" onClick={copy} aria-label={'Copy ' + label.toLowerCase()} title={done ? 'Copied' : 'Copy'} className="shrink-0 rounded-lg p-1.5 text-ink-soft transition hover:bg-black/5 hover:text-ink">
          {done
            ? <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round"><path d="M5 12l5 5 9-10" /></svg>
            : <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round"><rect x="9" y="9" width="11" height="11" rx="2" /><path d="M5 15V6a2 2 0 0 1 2-2h9" /></svg>}
        </button>
      </div>
    </div>
  )
}

function ClientCard({ c, fam, cts, notes, api }: { c: Client; fam: Fam[]; cts: Ct[]; notes: Note[]; api: Api }) {
  const [flipped, setFlipped] = useState(false)
  const stop = (e: React.MouseEvent) => e.stopPropagation()
  const face = 'absolute inset-0 overflow-hidden rounded-2xl border border-line shadow-lg'
  const faceStyle = {
    background: '#FFFFFF',
    backfaceVisibility: 'hidden' as const,
    WebkitBackfaceVisibility: 'hidden' as const,
  }
  const pill = 'rounded-full border border-white/80 bg-white/70 px-3 py-1 text-xs font-medium text-ink transition hover:border-ink'
  const limit = addDays(todayStr(), 14)
  const due = notes.some((n) => isDue(n, limit))
  const phone = cts.find((p) => p.phone)?.phone ?? c.phone
  const email = cts.find((p) => p.email)?.email ?? c.email
  const box = 'rounded-2xl border border-white/80 bg-white/50 px-3 py-2 shadow-[inset_0_1px_0_rgba(255,255,255,0.8)]'
  const cta = 'block truncate rounded-full px-3 py-1.5 text-center text-[13px] font-medium transition'
  const ctaOut = cta + ' border border-white/80 bg-white/70 text-ink hover:border-ink'
  const ctaFill = cta + ' bg-[color-mix(in_srgb,rgb(var(--scene-a,201_133_136))_65%,#e6e6e6)] font-semibold text-white hover:opacity-90'

  return (
    <div className="mx-auto w-[90%]" style={{ perspective: '1200px', aspectRatio: '5 / 5.7' }}>
      <div
        role="button"
        tabIndex={0}
        onClick={() => setFlipped((f) => !f)}
        onKeyDown={(e) => { if (e.target !== e.currentTarget) return; if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); setFlipped((f) => !f) } }}
        className="relative h-full w-full cursor-pointer transition-transform duration-500"
        style={{ transformStyle: 'preserve-3d', transform: flipped ? 'rotateY(180deg)' : 'none' }}
      >
        {/* FRONT */}
        <div className={face} style={{ ...faceStyle, ...GLASS }}>
          {due && <span className="absolute right-3 top-3 rounded-full px-2.5 py-1 text-[11px] font-semibold text-white" style={{ background: ROSE }}>Reminder</span>}
          <div className="flex h-full flex-col items-center px-4 pb-3 pt-5 text-center">
            <p className="mt-3 line-clamp-2 shrink-0 break-words font-fraunces text-lg font-semibold leading-tight text-ink">{c.name}</p>
            <div className="my-3 h-px w-10 shrink-0 bg-black/10" />
            <div className="w-full min-w-0 space-y-3 text-left" onClick={stop}>
              {phone && <CopyField label="Phone" value={phone} href={`tel:${phone}`} />}
              {email && <CopyField label="Email" value={email} href={`mailto:${email}`} />}
            </div>
            <p className="mt-auto pt-2 text-xs font-medium text-ink-soft">Flip for notes ↻</p>
          </div>
        </div>

        {/* BACK */}
        <div className={face} style={{ ...faceStyle, ...GLASS_BACK, transform: 'rotateY(180deg)' }}>
          <div className="flex h-full flex-col p-4">
            <p className="truncate font-fraunces text-lg font-semibold text-ink">{c.name}</p>
            {c.fromWeb && <p className="mt-1 text-xs text-ink-soft">Came in through your website</p>}
            <div className="mt-3 min-h-0 flex-1 overflow-y-auto pr-1 [scrollbar-color:rgba(232,214,196,0.7)_transparent] [scrollbar-width:thin]" onClick={stop}>
              <ClientDetails c={c} fam={fam} cts={cts} notes={notes} api={api} />
            </div>
            <p className="mt-3 text-center text-[11px] text-ink-soft">Tap to flip back</p>
          </div>
        </div>
      </div>
    </div>
  )
}

type LeadRow = { id: string; funnel_id: string; name: string; email: string; phone: string | null; note: string | null; created_at: string; handled_at: string | null }

function LeadsView() {
  const [rows, setRows] = useState<LeadRow[] | null>(null)
  const [names, setNames] = useState<Record<string, string>>({})
  const [confirmId, setConfirmId] = useState<string | null>(null)
  const [delErr, setDelErr] = useState<string | null>(null)
  useEffect(() => {
    async function run() {
      const sb = supabase
      if (!sb) return
      const { data: sess } = await sb.auth.getSession()
      if (!sess.session) return
      const { data: fp } = await sb.from('funnel_pages').select('id, name').eq('owner_id', sess.session.user.id)
      const pages = (fp ?? []) as { id: string; name: string }[]
      const nm: Record<string, string> = {}
      pages.forEach((x) => { nm[x.id] = x.name })
      setNames(nm)
      if (!pages.length) { setRows([]); return }
      const { data } = await sb.from('funnel_leads').select('id, funnel_id, name, email, phone, note, created_at, handled_at').in('funnel_id', pages.map((x) => x.id)).order('created_at', { ascending: false })
      setRows((data ?? []) as LeadRow[])
    }
    run().catch(() => setRows([]))
  }, [])
  async function mark(l: LeadRow, handled: boolean) {
    const sb = supabase
    if (!sb) return
    const stamp = handled ? new Date().toISOString() : null
    const { error } = await sb.from('funnel_leads').update({ handled_at: stamp }).eq('id', l.id)
    if (error) return
    setRows((rs) => (rs ?? []).map((x) => (x.id === l.id ? { ...x, handled_at: stamp } : x)))
    window.dispatchEvent(new Event('camrhia-leads'))
  }
  async function removeLead(l: LeadRow) {
    const sb = supabase
    if (!sb) return
    setDelErr(null)
    const { data, error } = await sb.from('funnel_leads').delete().eq('id', l.id).select('id')
    if (error || !data || data.length === 0) { setDelErr('Could not delete that lead. Try again.'); setConfirmId(null); return }
    setRows((rs) => (rs ?? []).filter((x) => x.id !== l.id))
    setConfirmId(null)
    window.dispatchEvent(new Event('camrhia-leads'))
  }
  const pill = 'rounded-full border border-white/80 bg-white/70 px-3 py-1 text-xs font-medium text-ink transition hover:border-ink'
  if (rows === null) return <p className="mt-8 text-sm text-ink-soft">Loading...</p>
  if (rows.length === 0) return (
    <section className="mt-8 rounded-2xl border border-line bg-card p-8 text-center">
      <p className="font-fraunces text-lg font-semibold text-ink">No leads yet</p>
      <p className="mt-2 text-sm text-ink-soft">When someone signs up on one of your specials, they show up here.</p>
    </section>
  )
  return (
    <>
    {delErr && <p className="mt-4 text-sm text-red-700">{delErr}</p>}
    <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
      {rows.map((l) => (
        <div key={l.id} className="flex flex-col rounded-2xl border border-white/70 bg-white/60 p-4 shadow-lg backdrop-blur-xl">
          <div className="flex items-start justify-between gap-2">
            <p className="min-w-0 break-words font-fraunces text-xl font-bold leading-tight text-ink">{l.name}</p>
            {l.handled_at
              ? <span className="shrink-0 rounded-full bg-line px-2.5 py-1 text-[11px] font-semibold text-ink-soft">Handled</span>
              : <span className="shrink-0 rounded-full px-2.5 py-1 text-[11px] font-semibold text-white" style={{ background: ROSE }}>New</span>}
          </div>
          <p className="mt-2 inline-flex max-w-full items-center gap-1.5 self-start rounded-full bg-twilight/10 px-2.5 py-1 text-xs font-semibold text-twilight"><span aria-hidden>&#9733;</span><span className="truncate">{names[l.funnel_id] ?? 'Special'}</span></p>
          <p className="mt-1.5 text-xs text-ink-soft">Signed up {new Date(l.created_at).toLocaleDateString()}</p>
          {l.phone && (
            <div className="mt-3">
              <p className="break-all text-sm font-semibold text-ink">{l.phone}</p>
              <div className="mt-1.5 flex gap-1.5">
                <a href={'tel:' + l.phone} className={pill}>Call</a>
                <a href={'sms:' + l.phone} className={pill}>Text</a>
              </div>
            </div>
          )}
          <div className="mt-3">
            <p className="break-all text-sm font-semibold text-ink">{l.email}</p>
            <div className="mt-1.5 flex gap-1.5"><a href={'mailto:' + l.email} className={pill}>Email</a></div>
          </div>
          {l.note && <p className="mt-3 break-words text-xs text-ink">{l.note}</p>}
          <Link href={'/sessions/new?lead=' + l.id + '&name=' + encodeURIComponent(l.name) + '&phone=' + encodeURIComponent(l.phone ?? '') + '&email=' + encodeURIComponent(l.email)} className="mt-4 block rounded-2xl px-3 py-2 text-center text-sm font-semibold text-white transition hover:opacity-90" style={{ background: 'var(--color-twilight)' }}>Create session</Link>
          <button type="button" onClick={() => mark(l, !l.handled_at)} className="mt-2 text-center text-xs font-medium text-ink-soft transition hover:text-ink">{l.handled_at ? 'Mark as new' : 'Mark as handled'}</button>
          {confirmId === l.id ? (
            <div className="mt-1 flex items-center justify-center gap-3 text-xs">
              <button type="button" onClick={() => removeLead(l)} className="font-semibold text-red-700 transition hover:underline">Yes, delete</button>
              <button type="button" onClick={() => setConfirmId(null)} className="text-ink-soft transition hover:text-ink">Cancel</button>
            </div>
          ) : (
            <button type="button" onClick={() => setConfirmId(l.id)} className="mt-1 text-center text-xs font-medium text-ink-soft transition hover:text-red-700">Delete lead</button>
          )}
        </div>
      ))}
    </div>
    </>
  )
}

export default function ClientsPage() {
  const router = useRouter()
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [sessions, setSessions] = useState<S[]>([])
  const [contacts, setContacts] = useState<Contact[]>([])
  const [inquiries, setInquiries] = useState<Inquiry[]>([])
  const [q, setQ] = useState('')
  const [sort, setSort] = useState<'recent' | 'next' | 'name'>('recent')
  const [view, setView] = useState<'cards' | 'list'>('cards')
  const [mode, setMode] = useState<'clients' | 'leads'>('clients')
  const [leadsNew, setLeadsNew] = useState(0)
  useEffect(() => {
    if (new URLSearchParams(window.location.search).get('tab') === 'leads') window.location.replace('/requests')
  }, [])
  const [open, setOpen] = useState<string | null>(null)
  const [fams, setFams] = useState<Fam[]>([])
  const [cts, setCts] = useState<Ct[]>([])
  const [notes, setNotes] = useState<Note[]>([])
  const [uid, setUid] = useState<string | null>(null)
  const [avatarBy, setAvatarBy] = useState<Record<string, string>>({})
  const [manual, setManual] = useState<{ id: string; name: string; email: string | null; phone: string | null }[]>([])
  const [typeLabels, setTypeLabels] = useState<Record<string, string>>({})
  const [asksQ, setAsksQ] = useState<Record<string, boolean>>({})
  const [contractBy, setContractBy] = useState<Record<string, string>>({})
  const [qCount, setQCount] = useState<Record<string, number>>({})
  const [answeredBy, setAnsweredBy] = useState<Record<string, number>>({})
  const [pays, setPays] = useState<Pay[]>([])
  const [invs, setInvs] = useState<Inv[]>([])
  const [coverBySession, setCoverBySession] = useState<Record<string, string>>({})
  const [pop, setPop] = useState<PopState>(null)
  const [adding, setAdding] = useState(false)
  const [nc, setNc] = useState({ name: '', email: '', phone: '' })
  async function saveManual() {
    if (!supabase || !uid || !nc.name.trim()) return
    const { data, error: e } = await supabase.from('manual_clients').insert({ owner_id: uid, name: nc.name.trim(), email: nc.email.trim() || null, phone: nc.phone.trim() || null }).select('id, name, email, phone').single()
    if (e) { setError(e.message); return }
    setManual((m) => [...m, data as { id: string; name: string; email: string | null; phone: string | null }])
    setNc({ name: '', email: '', phone: '' })
    setAdding(false)
  }

  useEffect(() => {
    let off = false
    async function run() {
      const sb = supabase
      if (!sb) return
      const { data } = await sb.auth.getSession()
      if (!data.session) return
      const { data: fp } = await sb.from('funnel_pages').select('id').eq('owner_id', data.session.user.id)
      const ids = ((fp ?? []) as { id: string }[]).map((x) => x.id)
      if (!ids.length) { if (!off) setLeadsNew(0); return }
      const { data: ls } = await sb.from('funnel_leads').select('id').in('funnel_id', ids).is('handled_at', null)
      if (!off) setLeadsNew(((ls ?? []) as unknown[]).length)
    }
    run().catch(() => {})
    window.addEventListener('camrhia-leads', run)
    return () => { off = true; window.removeEventListener('camrhia-leads', run) }
  }, [])

  useEffect(() => {
    async function load() {
      if (!supabase) { router.push('/login'); return }
      const { data: sess } = await supabase.auth.getSession()
      if (!sess.session) { router.push('/login'); return }
      setUid(sess.session.user.id)
      const { data, error: e } = await supabase.from('weddings').select('id, names, wedding_date, session_type, status, couple_user_id, client_email, client_phone, delivered, shoot_completed_at, gallery_sent_at, paid_in_full, balance, created_at').order('wedding_date', { ascending: false, nullsFirst: false })
      if (e) { setError(e.message); setLoading(false); return }
      const rows = (data ?? []) as S[]
      setSessions(rows)
      const ids = rows.map((r) => r.id)
      const cs: Contact[] = []
      const inq: Inquiry[] = []
      for (let i = 0; i < ids.length; i += 100) {
        const chunk = ids.slice(i, i + 100)
        const { data: c } = await supabase.from('wedding_contacts').select('wedding_id, phone').in('wedding_id', chunk)
        cs.push(...((c ?? []) as Contact[]))
        const { data: w } = await supabase.from('web_inquiries').select('invited_wedding_id, email, phone').in('invited_wedding_id', chunk)
        inq.push(...((w ?? []) as Inquiry[]))
      }
      setContacts(cs)
      setInquiries(inq)
      try {
        const coupleOf: Record<string, string> = {}
        for (const r of rows) if (r.couple_user_id) coupleOf[r.id] = r.couple_user_id
        const { data: iq } = await supabase.from('inquiries').select('couple_id, converted_wedding_id').eq('photographer_id', sess.session.user.id)
        for (const q of (iq ?? []) as { couple_id: string | null; converted_wedding_id: string | null }[]) if (q.couple_id && q.converted_wedding_id && !coupleOf[q.converted_wedding_id]) coupleOf[q.converted_wedding_id] = q.couple_id
        const pids = Array.from(new Set(Object.values(coupleOf)))
        if (pids.length) {
          const { data: pr } = await supabase.from('profiles').select('id, avatar_path').in('id', pids)
          const pathOf: Record<string, string> = {}
          for (const p of (pr ?? []) as { id: string; avatar_path: string | null }[]) if (p.avatar_path) pathOf[p.id] = p.avatar_path
          const av: Record<string, string> = {}
          for (const wid of Object.keys(coupleOf)) if (pathOf[coupleOf[wid]]) av[wid] = pathOf[coupleOf[wid]]
          setAvatarBy(av)
        }
      } catch { /* photos are optional */ }
      const { data: fm } = await supabase.from('client_family').select('id, client_key, name, kind, date').order('date', { ascending: true })
      setFams((fm ?? []) as Fam[])
      const { data: ct } = await supabase.from('client_contacts').select('id, client_key, name, role, phone, email').order('created_at', { ascending: true })
      setCts((ct ?? []) as Ct[])
      const { data: nt } = await supabase.from('client_notes').select('id, client_key, body, remind_on, done').order('remind_on', { ascending: true, nullsFirst: false })
      setNotes((nt ?? []) as Note[])
      const { data: mc } = await supabase.from('manual_clients').select('id, name, email, phone').order('created_at', { ascending: true })
      setManual((mc ?? []) as { id: string; name: string; email: string | null; phone: string | null }[])
      try {
      const sb = supabase
      if (sb) {
          const chunks: string[][] = []
          for (let i = 0; i < ids.length; i += 100) chunks.push(ids.slice(i, i + 100))
          const [stR, ctR, qqR, payRs, invRs, galRs, ansRs] = await Promise.all([
            sb.from('session_types').select('key, label, has_questionnaire'),
            sb.from('contracts').select('wedding_id, status, created_at').eq('owner_id', sess.session.user.id).order('created_at', { ascending: false }),
            sb.from('questionnaire_questions').select('id, session_type').eq('owner_id', sess.session.user.id),
            Promise.all(chunks.map((ch) => sb.from('payment_schedule').select('wedding_id, amount, status').in('wedding_id', ch))),
            Promise.all(chunks.map((ch) => sb.from('invoices').select('wedding_id, total, status').in('wedding_id', ch))),
            Promise.all(chunks.map((ch) => sb.from('galleries').select('id, session_id, cover_path, cover_photo_id, created_at').in('session_id', ch).order('created_at', { ascending: false }))),
            Promise.all(chunks.map((ch) => sb.from('questionnaire_answers').select('wedding_id, answer').in('wedding_id', ch))),
          ])
          const labels: Record<string, string> = {}
          const asks: Record<string, boolean> = {}
          for (const t of (stR.data ?? []) as { key: string; label: string | null; has_questionnaire: boolean | null }[]) { if (t.label) labels[t.key] = t.label; asks[t.key] = t.has_questionnaire !== false }
          setTypeLabels(labels)
          setAsksQ(asks)
          const cst: Record<string, string> = {}
          for (const c of (ctR.data ?? []) as { wedding_id: string | null; status: string | null }[]) if (c.wedding_id && !(c.wedding_id in cst)) cst[c.wedding_id] = c.status ?? 'draft'
          setContractBy(cst)
          const qCount: Record<string, number> = {}
          for (const q of (qqR.data ?? []) as { id: string; session_type: string | null }[]) if (q.session_type) qCount[q.session_type] = (qCount[q.session_type] ?? 0) + 1
          setQCount(qCount)
          const answered: Record<string, number> = {}
          for (const r of ansRs) for (const a of (r.data ?? []) as { wedding_id: string | null; answer: string | null }[]) if (a.wedding_id && a.answer && a.answer.trim()) answered[a.wedding_id] = (answered[a.wedding_id] ?? 0) + 1
          setAnsweredBy(answered)
          const pays: Pay[] = []
          for (const r of payRs) pays.push(...((r.data ?? []) as Pay[]))
          setPays(pays)
          const invs: Inv[] = []
          for (const r of invRs) invs.push(...((r.data ?? []) as Inv[]))
          setInvs(invs)
          const gals: Gal[] = []
          for (const r of galRs) gals.push(...((r.data ?? []) as Gal[]))
          const covers: Record<string, string> = {}
          const needPhoto = gals.filter((g) => !g.cover_path)
          for (const g of gals) if (g.cover_path) covers[g.id] = COVER_BASE + g.cover_path
          if (needPhoto.length) {
            const { data: ph } = await sb.from('gallery_photos').select('id, gallery_id, thumb_path, sort_order').in('gallery_id', needPhoto.map((g) => g.id)).order('sort_order', { ascending: true })
            const photos = (ph ?? []) as { id: string; gallery_id: string; thumb_path: string | null }[]
            const pathFor: Record<string, string> = {}
            for (const g of needPhoto) {
              const mine = photos.filter((x) => x.gallery_id === g.id && x.thumb_path)
              const pick = (g.cover_photo_id && mine.find((x) => x.id === g.cover_photo_id)) || mine[0]
              if (pick?.thumb_path) pathFor[g.id] = pick.thumb_path
            }
            const paths = Array.from(new Set(Object.values(pathFor)))
            if (paths.length) {
              const { data: signed } = await sb.storage.from('galleries').createSignedUrls(paths, 3600)
              const urlByPath: Record<string, string> = {}
              signed?.forEach((x) => { if (x.path && x.signedUrl) urlByPath[x.path] = x.signedUrl })
              for (const [gid, path] of Object.entries(pathFor)) if (urlByPath[path]) covers[gid] = urlByPath[path]
            }
          }
          const bySession: Record<string, string> = {}
          for (const g of [...gals].sort((a, b) => ((a.created_at ?? '') < (b.created_at ?? '') ? 1 : -1))) {
            if (g.session_id && covers[g.id] && !bySession[g.session_id]) bySession[g.session_id] = covers[g.id]
          }
          setCoverBySession(bySession)
      }
      } catch { /* status details are optional */ }
      setLoading(false)
    }
    load()
  }, [router])

  const api: Api = {
    async addFam(key, f) {
      if (!supabase || !uid) return
      const { data, error: e } = await supabase.from('client_family').insert({ owner_id: uid, client_key: key, name: f.name, kind: f.kind, date: f.date || null }).select('id, client_key, name, kind, date').single()
      if (e) { setError(e.message); return }
      setFams((l) => [...l, data as Fam])
    },
    async delFam(id) {
      if (!supabase) return
      const { error: e } = await supabase.from('client_family').delete().eq('id', id)
      if (e) { setError(e.message); return }
      setFams((l) => l.filter((x) => x.id !== id))
    },
    async addCt(key, v) {
      if (!supabase || !uid) return
      const { data, error: e } = await supabase.from('client_contacts').insert({ owner_id: uid, client_key: key, name: v.name, role: v.role || null, phone: v.phone || null, email: v.email || null }).select('id, client_key, name, role, phone, email').single()
      if (e) { setError(e.message); return }
      setCts((l) => [...l, data as Ct])
    },
    async delCt(id) {
      if (!supabase) return
      const { error: e } = await supabase.from('client_contacts').delete().eq('id', id)
      if (e) { setError(e.message); return }
      setCts((l) => l.filter((x) => x.id !== id))
    },
    async addNote(key, v) {
      if (!supabase || !uid) return
      const { data, error: e } = await supabase.from('client_notes').insert({ owner_id: uid, client_key: key, body: v.body, remind_on: v.remind_on || null }).select('id, client_key, body, remind_on, done').single()
      if (e) { setError(e.message); return }
      setNotes((l) => [...l, data as Note])
    },
    async toggleNote(n) {
      if (!supabase) return
      const { error: e } = await supabase.from('client_notes').update({ done: !n.done }).eq('id', n.id)
      if (e) { setError(e.message); return }
      setNotes((l) => l.map((x) => (x.id === n.id ? { ...x, done: !x.done } : x)))
    },
    async delNote(id) {
      if (!supabase) return
      const { error: e } = await supabase.from('client_notes').delete().eq('id', id)
      if (e) { setError(e.message); return }
      setNotes((l) => l.filter((x) => x.id !== id))
    },
  }

  const famBy = useMemo(() => {
    const m: Record<string, Fam[]> = {}
    for (const f of fams) (m[f.client_key] ??= []).push(f)
    return m
  }, [fams])
  const ctBy = useMemo(() => {
    const m: Record<string, Ct[]> = {}
    for (const c of cts) (m[c.client_key] ??= []).push(c)
    return m
  }, [cts])
  const noteBy = useMemo(() => {
    const m: Record<string, Note[]> = {}
    for (const n of notes) (m[n.client_key] ??= []).push(n)
    return m
  }, [notes])

  const clients = useMemo(() => {
    const today = todayStr()
    const phoneBy: Record<string, string> = {}
    const emailBy: Record<string, string> = {}
    const webBy: Record<string, boolean> = {}
    for (const ct of contacts) { if (ct.phone && !phoneBy[ct.wedding_id]) phoneBy[ct.wedding_id] = ct.phone }
    for (const iq of inquiries) {
      const wid = iq.invited_wedding_id
      if (!wid) continue
      webBy[wid] = true
      if (iq.email && !emailBy[wid]) emailBy[wid] = iq.email
      if (iq.phone && !phoneBy[wid]) phoneBy[wid] = iq.phone
    }
    const map = new Map<string, Client>()
    for (const s of sessions) {
      const name = (s.names ?? '').trim()
      const key = name ? name.toLowerCase() : 'unnamed-' + s.id
      let c = map.get(key)
      if (!c) { c = { key, name: name || 'Unnamed client', sessions: [], last: null, next: null, phone: null, email: null, fromWeb: false }; map.set(key, c) }
      c.sessions.push(s)
      if (!c.phone && phoneBy[s.id]) c.phone = phoneBy[s.id]
      if (!c.email && emailBy[s.id]) c.email = emailBy[s.id]
      if (!c.phone && s.client_phone) c.phone = s.client_phone
      if (!c.email && s.client_email) c.email = s.client_email
      if (webBy[s.id]) c.fromWeb = true
      if (!c.avatar && avatarBy[s.id]) c.avatar = avatarBy[s.id]
      const d = s.wedding_date
      if (d) {
        if (d >= today) { if (!c.next || d < c.next) c.next = d }
        else if (!c.last || d > c.last) c.last = d
      }
    }
    for (const m of manual) {
      const name = m.name.trim()
      const key = name.toLowerCase()
      const c = map.get(key)
      if (c) { if (!c.phone && m.phone) c.phone = m.phone; if (!c.email && m.email) c.email = m.email }
      else map.set(key, { key, name, sessions: [], last: null, next: null, phone: m.phone, email: m.email, fromWeb: false })
    }
    return Array.from(map.values())
  }, [sessions, contacts, inquiries, manual, avatarBy])

  const shown = useMemo(() => {
    const term = q.trim().toLowerCase()
    const list = clients.filter((c) => !term || c.name.toLowerCase().includes(term))
    const recentKey = (c: Client) => c.next ?? c.last ?? ''
    if (sort === 'name') list.sort((a, b) => a.name.localeCompare(b.name))
    else if (sort === 'next') list.sort((a, b) => {
      if (a.next && b.next) return a.next < b.next ? -1 : a.next > b.next ? 1 : a.name.localeCompare(b.name)
      if (a.next) return -1
      if (b.next) return 1
      return recentKey(a) < recentKey(b) ? 1 : -1
    })
    else list.sort((a, b) => (recentKey(a) < recentKey(b) ? 1 : -1))
    return list
  }, [clients, q, sort])

  const cardBy = useMemo(() => {
    const today = todayStr()
    const unpaidBy: Record<string, number> = {}
    const linesBy: Record<string, number> = {}
    for (const l of pays) {
      if (!l.wedding_id) continue
      linesBy[l.wedding_id] = (linesBy[l.wedding_id] ?? 0) + 1
      if (l.status !== 'paid') unpaidBy[l.wedding_id] = (unpaidBy[l.wedding_id] ?? 0) + Number(l.amount || 0)
    }
    const invBy: Record<string, number> = {}
    for (const i of invs) {
      if (!i.wedding_id || linesBy[i.wedding_id]) continue
      if (i.status === 'paid' || i.status === 'void' || i.status === 'draft') continue
      invBy[i.wedding_id] = (invBy[i.wedding_id] ?? 0) + Number(i.total || 0)
    }
    const out: Record<string, CardClient> = {}
    for (const c of clients) {
      const ss = c.sessions
      const byDateDesc = [...ss].sort((a, b) => ((a.wedding_date ?? '') < (b.wedding_date ?? '') ? 1 : -1))
      const upcoming = ss.filter((x) => x.wedding_date && x.wedding_date >= today).sort((a, b) => (a.wedding_date! < b.wedding_date! ? -1 : 1))
      const focus = upcoming[0] ?? byDateDesc.find((x) => x.wedding_date) ?? byDateDesc[0] ?? null
      const typeKey = focus?.session_type ?? null
      const typeLabelText = typeKey ? (typeLabels[typeKey] ?? typeLabel(typeKey)) : (ss.length ? 'Session' : null)

      let balance = 0
      for (const x of ss) {
        if (x.paid_in_full) continue
        if (linesBy[x.id]) balance += unpaidBy[x.id] ?? 0
        else if (invBy[x.id]) balance += invBy[x.id]
        else if (x.balance) balance += Number(String(x.balance).replace(/[^\d.]/g, '')) || 0
      }

      const isDelivered = (x: S) => !!x.delivered || !!x.gallery_sent_at
      const contractUnsigned = ss.some((x) => contractBy[x.id] === 'sent')
      const questOpen = ss.some((x) => {
        const t = x.session_type
        if (!t || !qCount[t] || asksQ[t] === false) return false
        if (x.status === 'pending' || x.status === 'not_booked') return false
        return !(answeredBy[x.id] > 0)
      })
      const editing = ss.some((x) => !isDelivered(x) && (!!x.shoot_completed_at || (!!x.wedding_date && x.wedding_date < today && x.status !== 'pending' && x.status !== 'not_booked')))
      const delivered = ss.some(isDelivered)

      let status: { kind: StatusKind; text: string }
      if (!ss.length) status = { kind: 'none', text: 'No session booked yet' }
      else if (contractUnsigned) status = { kind: 'contract', text: 'Needs attention: contract unsigned' }
      else if (questOpen) status = { kind: 'questionnaire', text: 'Needs attention: questionnaire not done' }
      else if (balance > 0) status = { kind: 'balance', text: 'Balance due $' + Math.round(balance).toLocaleString() }
      else if (editing) status = { kind: 'editing', text: 'Gallery editing' }
      else if (delivered) status = { kind: 'delivered', text: 'Gallery delivered' }
      else status = { kind: 'set', text: 'All set' }

      let cover: string | null = null
      for (const x of byDateDesc) if (!cover && coverBySession[x.id]) cover = coverBySession[x.id]
      if (!cover && c.avatar) cover = AVATAR_BASE + c.avatar

      const ct = ctBy[c.key] ?? []
      const phone = c.phone ?? ct.find((x) => x.phone)?.phone ?? null
      const email = c.email ?? ct.find((x) => x.email)?.email ?? null

      out[c.key] = {
        key: c.key,
        name: c.name,
        phone,
        email,
        next: c.next,
        last: c.last,
        typeLabel: typeLabelText,
        cover,
        href: focus ? '/sessions/' + focus.id : null,
        status,
        balance,
      }
    }
    return out
  }, [clients, pays, invs, contractBy, qCount, asksQ, answeredBy, coverBySession, typeLabels, ctBy])

  const cardApi = {
    addNote: (k: string, body: string) => api.addNote(k, { body, remind_on: '' }),
    toggleNote: (n: Note) => api.toggleNote(n),
    delNote: (id: string) => api.delNote(id),
    addContact: (k: string, name: string, v: { phone: string; email: string }) => api.addCt(k, { name, role: 'Client', phone: v.phone, email: v.email }),
  }

  const limit = addDays(todayStr(), 14)
  const reminders = useMemo(() => {
    const nameBy: Record<string, string> = {}
    for (const c of clients) nameBy[c.key] = c.name
    return notes
      .filter((n) => isDue(n, limit) && nameBy[n.client_key])
      .sort((a, b) => ((a.remind_on ?? '') < (b.remind_on ?? '') ? -1 : 1))
      .map((n) => ({ ...n, name: nameBy[n.client_key] }))
  }, [notes, clients, limit])

  const input = 'rounded-xl border border-white/70 bg-white/60 px-4 py-2.5 text-sm text-ink outline-none focus:border-twilight'

  return (
    <div className="min-h-screen bg-paper xl:pl-60">
      <DashboardHeader active="clients" />
      <main className="relative mx-auto w-full max-w-6xl px-6 py-8">
        <div className="mb-8 flex flex-wrap items-start justify-between gap-4">
          <div>
            <p className="mb-2 font-mono text-xs uppercase tracking-widest text-brass">Clients</p>
            <h1 className="font-fraunces text-3xl font-semibold text-ink md:text-4xl">{mode === 'leads' ? 'Leads' : 'Clients'}</h1>
            <p className="mt-1 h-5 text-sm text-ink-soft">{mode === 'leads' ? leadsNew + ' new ' + (leadsNew === 1 ? 'lead' : 'leads') : !loading ? clients.length + ' ' + (clients.length === 1 ? 'client' : 'clients') : ''}</p>
            <div className="mt-3 hidden w-fit overflow-hidden rounded-xl border border-white/70 bg-white/60 text-sm">
              {(['clients', 'leads'] as const).map((m) => (
                <button key={m} type="button" onClick={() => setMode(m)} className={'px-4 py-2 font-medium transition ' + (mode === m ? 'bg-[color-mix(in_srgb,rgb(var(--scene-a,201_133_136))_65%,#e6e6e6)] text-white' : 'text-ink-soft hover:text-ink')}>
                  {m === 'clients' ? 'Clients' : 'Leads'}{m === 'leads' && leadsNew > 0 ? ' (' + leadsNew + ')' : ''}
                </button>
              ))}
            </div>
          </div>
          <div className="flex flex-row-reverse items-center gap-3 self-start">
            <HowItWorks page="clients" />
            {mode === 'clients' && !loading && clients.length === 0 && <button type="button" onClick={() => setAdding((v) => !v)} className="rounded-xl bg-[color-mix(in_srgb,rgb(var(--scene-a,201_133_136))_65%,#e6e6e6)] px-4 py-2.5 text-sm font-medium text-white transition hover:opacity-90">+ Add client</button>}
          </div>
        </div>

        {adding && mode === 'clients' && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#2A1F24]/40 p-4 backdrop-blur-sm" onClick={() => setAdding(false)}>
            <div className="w-full max-w-md rounded-3xl border border-white/80 bg-[#FBF8F4] p-7 shadow-[0_30px_70px_-30px_rgba(90,50,60,0.55)]" onClick={(e) => e.stopPropagation()}>
              <h2 className="font-fraunces text-2xl text-ink">Add a client</h2>
              <p className="mt-1 text-sm text-ink-soft">Someone who is not on Camrhia yet.</p>
              <div className="mt-5 space-y-4">
                <div><p className={LABEL}>Name</p><input autoFocus className={input + ' mt-1 w-full'} value={nc.name} onChange={(e) => setNc({ ...nc, name: e.target.value })} placeholder="Emma and Jake" /></div>
                <div><p className={LABEL}>Phone</p><input className={input + ' mt-1 w-full'} value={nc.phone} onChange={(e) => setNc({ ...nc, phone: e.target.value })} /></div>
                <div><p className={LABEL}>Email</p><input className={input + ' mt-1 w-full'} value={nc.email} onChange={(e) => setNc({ ...nc, email: e.target.value })} /></div>
              </div>
              <div className="mt-6 flex justify-end gap-2">
                <button type="button" onClick={() => setAdding(false)} className="rounded-xl border border-black/10 bg-white px-5 py-2.5 text-sm text-ink transition hover:bg-black/5">Cancel</button>
                <button type="button" onClick={saveManual} disabled={!nc.name.trim()} className="rounded-xl bg-[color-mix(in_srgb,rgb(var(--scene-a,201_133_136))_65%,#e6e6e6)] px-5 py-2.5 text-sm font-medium text-white transition hover:opacity-90 disabled:opacity-40">Save client</button>
              </div>
            </div>
          </div>
        )}

        {error && <p className="mt-6 rounded-xl bg-red-50 px-4 py-3 text-sm text-red-700">{error}</p>}

        {mode === 'clients' && reminders.length > 0 && (
          <section className="mt-6 rounded-2xl border border-white/70 bg-white/60 p-4 backdrop-blur-xl">
            <p className={LABEL}>Reminders</p>
            <div className="mt-2 space-y-1.5">
              {reminders.map((n) => (
                <div key={n.id} className="flex flex-wrap items-baseline justify-between gap-2 text-sm">
                  <span className="text-ink"><span className="font-semibold">{n.name}</span> · {n.body}</span>
                  <span className={'text-xs ' + ((n.remind_on ?? '') < todayStr() ? 'font-semibold' : 'text-ink-soft')} style={(n.remind_on ?? '') < todayStr() ? { color: ROSE } : undefined}>{fmtDate(n.remind_on)}</span>
                </div>
              ))}
            </div>
          </section>
        )}

        {mode === 'leads' ? <LeadsView /> : loading ? (
          <p className="mt-8 text-sm text-ink-soft">Loading…</p>
        ) : clients.length === 0 ? (
          <section className="mt-8 rounded-2xl border border-white/75 px-6 py-12 text-center backdrop-blur-xl" style={GLASS}>
            <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-twilight/10 text-twilight">
              <svg viewBox="0 0 24 24" className="h-7 w-7" fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2" /><circle cx="9" cy="7" r="4" /><path d="M22 21v-2a4 4 0 0 0-3-3.87M16 3.13a4 4 0 0 1 0 7.75" /></svg>
            </div>
            <p className="mt-4 font-fraunces text-xl font-semibold text-ink">No clients yet</p>
            <p className="mx-auto mt-2 max-w-md text-sm text-ink-soft">Add a client yourself, or they show up here as soon as you book a session. Each one gets a card with their next shoot, what still needs doing, and one-tap call, text, and email.</p>
            <button type="button" onClick={() => setAdding(true)} className="mt-5 whitespace-nowrap rounded-xl bg-twilight px-5 py-2.5 text-sm font-medium text-white transition hover:opacity-90">+ Add client</button>
          </section>
        ) : (
          <>
            <div className="mt-6 flex flex-wrap gap-3">
              <input className={input + ' min-w-[14rem] flex-1'} placeholder="Search clients" aria-label="Search clients" value={q} onChange={(e) => setQ(e.target.value)} />
              <select className={input} aria-label="Sort clients" value={sort} onChange={(e) => setSort(e.target.value as 'recent' | 'next' | 'name')}>
                <option value="recent">Most recent</option>
                <option value="next">Next shoot</option>
                <option value="name">Name A–Z</option>
              </select>
              <div className="flex overflow-hidden rounded-xl border border-white/70 bg-white/60 text-sm">
                {(['cards', 'list'] as const).map((v) => (
                  <button key={v} type="button" onClick={() => setView(v)} className={'px-4 py-2.5 font-medium transition ' + (view === v ? 'bg-[color-mix(in_srgb,rgb(var(--scene-a,201_133_136))_65%,#e6e6e6)] text-white' : 'text-ink-soft hover:text-ink')}>
                    {v === 'cards' ? 'Cards' : 'List'}
                  </button>
                ))}
              </div>
              <button type="button" onClick={() => setAdding((v) => !v)} className="rounded-xl bg-[color-mix(in_srgb,rgb(var(--scene-a,201_133_136))_65%,#e6e6e6)] px-4 py-2.5 text-sm font-medium text-white transition hover:opacity-90">+ Add client</button>
            </div>

            {shown.length === 0 && <p className="mt-5 text-sm text-ink-soft">No clients match that search.</p>}

            {view === 'cards' ? (
              <div className="mt-6 grid auto-rows-fr grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
                {shown.map((c) => cardBy[c.key] && <ClientTile key={c.key} c={cardBy[c.key]} notes={noteBy[c.key] ?? []} cts={ctBy[c.key] ?? []} pop={pop} setPop={setPop} api={cardApi} />)}
              </div>
            ) : shown.length > 0 ? (
              <ClientTable rows={shown.map((c) => cardBy[c.key]).filter((x): x is CardClient => !!x)} notesBy={noteBy} ctsBy={ctBy} pop={pop} setPop={setPop} api={cardApi} />
            ) : null}
          </>
        )}
      </main>
    </div>
  )
}
