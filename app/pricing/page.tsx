import { withSeo } from '@/lib/seo'
import type { Metadata } from "next"
import { Nav, Footer } from "@/app/components/SiteChrome"
import { PRICE } from "@/lib/economics"

const baseMeta = {
  title: `Camrhia Pricing | All-in photography software — $${PRICE}/mo`,
  description: `Stop paying for five tools. Get booking, contracts, galleries, website, specials pages, and the Editing Room all in for $${PRICE}/mo. Free 14-day trial, no card needed.`,
}
export const metadata: Metadata = withSeo(baseMeta, '/pricing')

const BTN =
  "inline-flex items-center justify-center whitespace-nowrap rounded-full bg-twilight px-8 py-4 text-base font-semibold text-white transition hover:opacity-90"

function Check() {
  return (
    <svg viewBox="0 0 20 20" className="mt-0.5 h-5 w-5 shrink-0 text-twilight" fill="none" stroke="currentColor" strokeWidth={2.2} strokeLinecap="round" strokeLinejoin="round">
      <path d="M4 10.5l4 4 8-9" />
    </svg>
  )
}

const FEATURES = [
  "Clients, sessions, booking, and calendars in one place",
  "Contracts, invoices, payment tracking, and automated workflows",
  "Your own photography website with live preview and custom domain",
  "Specials and ad pages to fill your calendar",
  "Client gallery delivery with favorites, sneak peeks, and sales",
  "The full Editing Room: culling and retouching",
]

const FAQ: { q: string; a: string }[] = [
  { q: "Do I need a card to try it?", a: "No. Your first 14 days are free with everything turned on, and you don't need a card to start." },
  { q: "Is everything really included?", a: `Yes. One All-in plan at $${PRICE}/month gives you the business tools, website, specials pages, gallery delivery, and the Editing Room.` },
  { q: "Can I cancel anytime?", a: "Yes. Cancel whenever you want with no lock-in." },
  { q: "What about my clients?", a: "Camrhia is free for your clients." },
]

export default function Pricing() {
  return (
    <>
      <Nav />
      <main>
        <section className="bg-paper-deep">
          <div className="mx-auto max-w-4xl px-6 pb-16 pt-12 md:pt-16">
            <h1 className="font-fraunces text-4xl md:text-5xl font-medium text-ink text-center">
              Simple pricing. Try it free first.
            </h1>
            <p className="mt-3 text-center text-ink-soft">
              Everything turned on for 14 days. No card needed. Cancel anytime.
            </p>

            <div className="mx-auto mt-10 max-w-xl rounded-3xl border-2 border-twilight bg-card p-8 md:p-10">
              <div className="flex items-center justify-between gap-3">
                <p className="font-fraunces text-3xl font-semibold text-ink">All-in</p>
                <span className="whitespace-nowrap rounded-full bg-twilight px-3 py-1 text-xs font-semibold uppercase tracking-wide text-white">
                  One plan
                </span>
              </div>
              <p className="mt-2 text-sm text-ink-soft">
                Stop paying for five tools. Everything you need to run and grow your photography business.
              </p>
              <p className="mt-6 font-fraunces text-5xl font-semibold text-ink">
                ${PRICE}<span className="text-lg font-normal text-ink-soft"> /month</span>
              </p>
              <p className="mt-1 text-sm text-ink-soft">Free for 14 days. No card required.</p>
              <ul className="mt-6 space-y-3 border-t border-line pt-6 text-sm text-ink">
                {FEATURES.map((t) => (
                  <li key={t} className="flex gap-3"><Check />{t}</li>
                ))}
              </ul>
              <div className="mt-8 text-center">
                <a href="/try" className={BTN}>Start free for 14 days</a>
                <p className="mt-3 text-xs text-ink-soft">Cancel anytime. Free for clients.</p>
              </div>
            </div>
          </div>
        </section>

        <section>
          <div className="mx-auto max-w-3xl px-6 py-24">
            <h2 className="font-fraunces text-3xl md:text-5xl font-medium text-ink text-center">
              Questions, answered.
            </h2>
            <div className="mt-12 space-y-4">
              {FAQ.map((f) => (
                <div key={f.q} className="rounded-2xl border border-line bg-card p-6">
                  <p className="font-fraunces text-xl font-semibold text-ink">{f.q}</p>
                  <p className="mt-2 text-ink-soft">{f.a}</p>
                </div>
              ))}
            </div>
            <div className="mt-14 text-center">
              <a href="/try" className={BTN}>Take the admin off my plate</a>
              <p className="mt-3 text-sm text-ink-soft">Free for 14 days. No card needed.</p>
            </div>
          </div>
        </section>
      </main>
      <Footer />
    </>
  )
}
