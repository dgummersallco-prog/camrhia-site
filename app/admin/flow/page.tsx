'use client'

import { useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'
import { supabaseAdmin as supabase } from '@/lib/supabaseAdmin'
import FlowDiagrams from './FlowDiagrams'

type Stage = { title: string; photographer: string[]; client: string[]; system: string[] }

const STAGES: Stage[] = [
  {
    title: 'Getting a lead',
    photographer: [
      'Posts her work or runs an ad',
      'Her website or an ad landing page (Ad specials) collects the booking',
    ],
    client: [
      'Sees the post or ad',
      'Opens her website or the ad landing page',
      'Fills in the booking form: name, email, phone, date, time, place, package',
    ],
    system: [
      'A new session is created as pending, with its own private client link',
      'Payment schedule is set up from the package',
      'Contract is created and marked sent, if contracts are on',
      'Photographer gets a notification',
      'If the client already has a Camrhia account, the session is linked to it',
      'Limit of 3 bookings an hour from the same client',
    ],
  },
  {
    title: 'Booking request',
    photographer: [
      'Sees the request in Booking requests',
      'Presses Accept to send the booking email, Suggest another time, or Decline',
    ],
    client: [
      'Sees a thank-you screen',
      'Gets the booking email, or the declined email',
    ],
    system: [
      'Accept refreshes the payment schedule and sends the booking email',
      'Decline sends the declined email and the lead stops',
      "Emails come from the studio name, in the photographer's email design",
    ],
  },
  {
    title: 'Booking email and steps',
    photographer: [
      'Chooses what the email asks for in Booking emails: questionnaire, contract, payment',
      'Steps she left out show as Send buttons on the session (Not asked yet)',
      'Edits the wording and design of every client email',
    ],
    client: [
      'Opens the link, no login or app needed',
      'Answers the questionnaire (saved per session)',
      'Signs the contract',
      'Pays the deposit',
      'Is invited to create a free account, with their email filled in',
    ],
    system: [
      'Each session stores three flags: ask questions, ask contract, ask payment',
      'The client page only shows the ticked steps',
      'Deposit paid moves the session from pending to booked',
      'Nudge email after 2 days if steps are unfinished',
    ],
  },
  {
    title: 'Before the shoot',
    photographer: [
      'Tracks answers, signed contract and payments on the session',
      'Messages the client',
    ],
    client: [
      'Sees the same on their session link or in their account',
      'Pays the balance before the shoot',
      'Messages the photographer',
    ],
    system: [
      'Reminder email 7 days before the session (days are editable)',
      'Balance-due reminder email',
      'The scheduled job sends reminders, nudges and balance emails',
    ],
  },
  {
    title: 'Shoot complete and editing',
    photographer: [
      'Marks the shoot complete in the app, or it happens when a gallery is attached to the session',
      'Uploads photos',
      'Session shows in Editing',
    ],
    client: [
      'Gets the "Your photos are being edited" email, once',
    ],
    system: [
      'Editing means shoot complete and not yet delivered',
      'The scheduled job sends the email once, then records it',
    ],
  },
  {
    title: 'Gallery delivery',
    photographer: [
      'Path A, Camrhia gallery (website): create the gallery, attach the session, add photos, pick a layout, set a PIN and expiry, then Publish and send',
      'Path B, own link (app): paste the link, answer the Shoot complete popup, then text or email the link to the client',
    ],
    client: [
      'Path A: gets the gallery email with the PIN, sees a "Your gallery is ready" card on their session link, and finds it in their account',
      'Path B: gets the link by text or email from the photographer',
    ],
    system: [
      'Either path marks the session delivered',
      "Path A saves the gallery link, PIN and expiry on the session and notifies the client's account",
      'Delivered sessions leave Editing',
    ],
  },
]

const SYNC: { title: string; text: string }[] = [
  {
    title: 'One shared database',
    text: 'The website (camrhia.com) and the iPhone app both read and write the same Supabase tables. Nothing has to be copied between them.',
  },
  {
    title: 'One record per session',
    text: 'Every session is a single row in the sessions table, whether it came from a website booking or was added in the app.',
  },
  {
    title: 'Same status rules everywhere',
    text: 'Upcoming = not delivered and shoot not complete. Editing = shoot complete, not delivered. Delivered = delivered. The app and the dashboard use the same rule.',
  },
  {
    title: 'Example: link added in the app',
    text: "The photographer adds a gallery link in the app and confirms the popup. The session is marked delivered, so the client's website session link shows the gallery card.",
  },
  {
    title: 'Example: Publish and send on the website',
    text: "The gallery is saved on the session, the client is emailed and notified, and the app shows the session as Delivered.",
  },
  {
    title: 'Notifications, emails, payments',
    text: 'Notifications are rows in a notifications table that both sides show. Emails are sent from the website server and its scheduled job. Payments run through Stripe.',
  },
]

const TABLES = ['weddings (sessions)', 'contracts', 'payment_schedule', 'questionnaire_questions', 'questionnaire_answers', 'galleries', 'notifications', 'email_templates', 'profiles']

function Lane({ label, items }: { label: string; items: string[] }) {
  return (
    <div>
      <p className="mb-2 font-mono text-xs uppercase tracking-widest text-ink-soft/70">{label}</p>
      <ul className="space-y-2">
        {items.map((t) => (
          <li key={t} className="text-sm leading-snug text-ink">{t}</li>
        ))}
      </ul>
    </div>
  )
}

const P_SETUP: [string, string][] = [
  ["Adds their name and studio name", "Shows it on their site, emails and contracts."],
  ["Sets up their packages", "Shows them on the booking form and sets the payment schedule."],
  ["Connects payments", "Collects deposits and balances from clients."],
  ["Picks a contract", "Fills it in and sends it to each client."],
  ["Picks a questionnaire", "Sends it to each client and keeps the answers."],
  ["Checks the booking emails", "Sends them to clients with a button. Replies go to the photographer."],
  ["Blocks days they do not work", "Greys those days out on the booking form."],
  ["Builds a website or an ad special", "Hosts it and leads clients to the booking form."],
  ["Shares their link", "Gives them one link for their bio, posts and ads."],
  ["Gets the iPhone app", "Puts their sessions and pings in their pocket."],
]

const P_WEEK: [string, string][] = [
  ["Clears Booking requests: Accept, Suggest another time, or Decline.", "Pings them when a request comes in and sends the right email to the client."],
  ["Looks at the week ahead in Sessions and Calendar.", "Shows every session with its contract, questions and payment status."],
  ["Follows up on anything unsigned or unpaid.", "Sends the client reminders, including the balance reminder."],
  ["Blocks days off and editing days.", "Keeps those days off the booking form."],
  ["Marks shoots done.", "Sends the client the shoot done email."],
  ["Delivers galleries.", "Sends the client their gallery."],
]

const P_TODO: string[] = [
  "Weekly hours, notice needed and a daily limit for each photographer.",
  "Instant booking for mini sessions.",
  "Clients asking to reschedule.",
  "Two way sync with Google Calendar.",
  "The Walkthrough ticking itself off from real data.",
]

function PhotographerSystem() {
  const Rows = ({ rows, a, b }: { rows: [string, string][]; a: string; b: string }) => (
    <div className="space-y-2">
      <div className="grid grid-cols-2 gap-4 font-mono text-xs uppercase tracking-widest text-ink-soft/70"><span>{a}</span><span>{b}</span></div>
      {rows.map(([x, y]) => (
        <div key={x} className="grid grid-cols-2 gap-4 border-t border-line pt-2 text-sm leading-snug">
          <span className="text-ink">{x}</span><span className="text-ink-soft">{y}</span>
        </div>
      ))}
    </div>
  )
  return (
    <div className="mt-6 space-y-6">
      <section className="rounded-2xl border border-line bg-card p-6">
        <h2 className="mb-1 font-fraunces text-xl text-ink">Set up once</h2>
        <p className="mb-4 text-sm text-ink-soft">This is the Walkthrough tab in their account. About ten minutes.</p>
        <Rows rows={P_SETUP} a="The photographer" b="Camrhia" />
      </section>
      <section className="rounded-2xl border border-line bg-card p-6">
        <h2 className="mb-1 font-fraunces text-xl text-ink">Every week</h2>
        <p className="mb-4 text-sm text-ink-soft">A short check, about five minutes. The rest runs on its own.</p>
        <Rows rows={P_WEEK} a="The photographer" b="Camrhia" />
      </section>
      <section className="rounded-2xl border border-line bg-card p-6">
        <h2 className="mb-1 font-fraunces text-xl text-ink">Not built yet</h2>
        <ul className="mt-3 space-y-2">
          {P_TODO.map((t) => <li key={t} className="text-sm text-ink">{t}</li>)}
        </ul>
      </section>
    </div>
  )
}

export default function SystemFlowPage() {
  const router = useRouter()
  const [ok, setOk] = useState(false)
  const [view, setView] = useState<'diagram' | 'steps' | 'photographer'>('diagram')

  useEffect(() => {
    ;(async () => {
      if (!supabase) return
      const { data: { session } } = await supabase.auth.getSession()
      if (!session) { router.replace('/admin/login'); return }
      setOk(true)
    })()
  }, [router])

  if (!ok) return null

  return (
    <main className="mx-auto w-full max-w-6xl px-6 py-8">
      <h1 className="font-fraunces text-2xl font-semibold text-ink">System flow</h1>
      <p className="mt-1 text-sm text-ink-soft">How a lead becomes a delivered gallery, for the photographer, the client and the system behind them.</p>

      <div className="mt-5 inline-flex rounded-full border border-line bg-card p-1">
        {([['diagram', 'Diagram'], ['steps', 'Steps'], ['photographer', 'Understanding the photographer system using Camrhia']] as ['diagram' | 'steps' | 'photographer', string][]).map(([k, l]) => (
          <button key={k} type="button" onClick={() => setView(k)} className={'rounded-full px-5 py-1.5 text-sm font-medium transition ' + (view === k ? 'bg-twilight text-white' : 'text-ink-soft hover:text-ink')}>{l}</button>
        ))}
      </div>
      {view === 'diagram' && <FlowDiagrams />}
      {view === 'photographer' && <PhotographerSystem />}
      <div className={view === 'steps' ? 'block' : 'hidden'}>
        <section className="mb-10 rounded-2xl border border-line bg-card p-6">
          <h2 className="mb-4 font-fraunces text-xl text-ink">Booking to delivery, in plain words</h2>
          <ol className="space-y-3">
            {[
              'Find. A client finds the photographer\'s website or ad special.',
              'Ask. They pick a session, a day, a time and a place, then press send.',
              'Wait. The photographer gets a ping, and the request sits in Booking requests.',
              'Choose. The photographer picks one: Accept, Suggest another time, or Decline.',
              'Email. If they accept, the client gets an email with one button. No app or account needed.',
              'Three jobs. The client signs the contract, answers a few questions and pays the deposit.',
              'Booked. The photographer gets a ping for each job. Once the deposit is paid, the session is booked.',
              'Reminders. The client gets friendly emails before the shoot, including one about the balance.',
              'Shoot day. The photographer takes the photos. Weddings also get a day timeline.',
              'Thanks. When the photographer marks the shoot done, the client gets a thank-you email.',
              'Delivery. The photographer edits and adds the gallery. The client gets an email with a link and a PIN.',
              'Keep. The client can make a free account to keep everything in one place. It links to their session by email.',
            ].map((t, i) => (
              <li key={i} className="flex items-start gap-3 text-sm text-ink">
                <span className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-line text-xs font-semibold text-ink-soft">{i + 1}</span>
                <span>{t}</span>
              </li>
            ))}
          </ol>
        </section>
      <div className="mt-6 grid gap-3 sm:grid-cols-3">
        {[
          ['Review first or send right away', 'Photographer setting in Booking emails'],
          ['Questionnaire, contract, payment', 'Ticked per photographer, copied onto each session'],
          ['Camrhia gallery or own link', 'Two ways to deliver, both mark the session delivered'],
        ].map(([a, b]) => (
          <div key={a} className="rounded-2xl border border-line bg-card p-4">
            <p className="text-sm font-semibold text-ink">{a}</p>
            <p className="mt-1 text-xs text-ink-soft">{b}</p>
          </div>
        ))}
      </div>

      <div className="mt-8 space-y-3">
        {STAGES.map((s, i) => (
          <div key={s.title}>
            <div className="rounded-2xl border border-line bg-card p-5">
              <h2 className="mb-4 font-fraunces text-xl text-ink">{i + 1}. {s.title}</h2>
              <div className="grid gap-6 md:grid-cols-3">
                <Lane label="Photographer" items={s.photographer} />
                <Lane label="Client" items={s.client} />
                <Lane label="Behind the scenes" items={s.system} />
              </div>
            </div>
            {i < STAGES.length - 1 && <p className="py-1 text-center text-ink-soft">↓</p>}
          </div>
        ))}
      </div>

      <h2 className="mb-3 mt-10 font-fraunces text-xl text-ink">How the app and the website talk to each other</h2>
      <div className="grid gap-3 md:grid-cols-2">
        {SYNC.map((x) => (
          <div key={x.title} className="rounded-2xl border border-line bg-card p-5">
            <p className="text-sm font-semibold text-ink">{x.title}</p>
            <p className="mt-1 text-sm text-ink-soft">{x.text}</p>
          </div>
        ))}
      </div>
      <div className="mt-3 rounded-2xl border border-line bg-card p-5">
        <p className="mb-2 font-mono text-xs uppercase tracking-widest text-ink-soft/70">Shared tables</p>
        <div className="flex flex-wrap gap-2">
          {TABLES.map((t) => (
            <span key={t} className="rounded-full border border-line px-3 py-1 text-xs text-ink">{t}</span>
          ))}
        </div>
      </div>
      </div>
    </main>
  )
}
