import { withSeo } from '@/lib/seo'
import type { Metadata } from "next"
import { Nav, Footer } from "@/app/components/SiteChrome"

const baseMeta = {
  title: "Camrhia Pricing | All-in photography software — $55/mo",
  description: "Stop paying for five tools. Get booking, contracts, galleries, website, ad pages, and the Editing Room all in for $55/mo — or start from $8.99/mo. Free 14-day trial, no card needed.",
}
export const metadata: Metadata = withSeo(baseMeta, '/pricing')

const BTN =
  "inline-flex items-center justify-center rounded-full bg-[#9CC4E4] px-8 py-4 text-base font-semibold text-[#3B2418] shadow-lg shadow-[#9CC4E4]/60 transition hover:bg-[#9CC4E4]/90"

function Check() {
  return (
    <svg viewBox="0 0 20 20" className="mt-0.5 h-5 w-5 shrink-0 text-twilight" fill="none" stroke="currentColor" strokeWidth={2.2} strokeLinecap="round" strokeLinejoin="round">
      <path d="M4 10.5l4 4 8-9" />
    </svg>
  )
}

type PlanProps = {
  name: string
  blurb: string
  price: string
  yearly?: string
  features: string[]
  strong?: boolean
  tag?: string
}

function Plan({ name, blurb, price, yearly, features, strong, tag }: PlanProps) {
  return (
    <div className={`flex flex-col rounded-3xl bg-card p-7 ${strong ? "border-2 border-twilight" : "border border-line"}`}>
      <div className="flex items-center justify-between gap-3">
        <p className="font-fraunces text-2xl font-semibold text-ink">{name}</p>
        {tag && (
          <span className="rounded-full bg-[#9CC4E4]/40 px-3 py-1 text-xs font-semibold uppercase tracking-wide text-ink">{tag}</span>
        )}
      </div>
      <p className="mt-1 text-sm text-ink-soft">{blurb}</p>
      <p className="mt-5 font-fraunces text-4xl text-ink">{price}<span className="text-base text-ink-soft"> /month</span></p>
      <p className="mt-1 min-h-[1.25rem] text-sm text-ink-soft">{yearly ?? ""}</p>
      <ul className="mt-5 space-y-2.5 border-t border-line pt-5 text-sm text-ink">
        {features.map((t) => (
          <li key={t} className="flex gap-3"><Check />{t}</li>
        ))}
      </ul>
    </div>
  )
}

const FAQ: { q: string; a: string }[] = [
  { q: "Do I need a card to try it?", a: "No. Your first 14 days are free with everything turned on, and you don't need a card to start." },
  { q: "Can I cancel anytime?", a: "Yes. Cancel whenever you want." },
  { q: "Can I add a website or editing later?", a: "Yes. Start with Solo, then add the website or the Editing Room whenever you are ready." },
  { q: "Do the add-ons work on their own?", a: "Yes. Culling and Full editing each work on their own, so you only pay for the part you use." },
  { q: "What is the difference between Solo and Studio?", a: "Solo is for one photographer. Studio is the same tool for a team, with your assistants and your photographers managed in one place." },
]

export default function Pricing() {
  return (
    <>
      <Nav />
      <main>
        <section className="bg-paper-deep">
          <div className="mx-auto max-w-6xl px-6 pb-16 pt-12 md:pt-14">
            <h1 className="font-fraunces text-4xl md:text-5xl font-medium text-ink text-center">
              Simple pricing. Try it free first.
            </h1>
            <p className="mt-3 text-center text-ink-soft">
              Everything turned on for 14 days. No card needed. Cancel anytime.
            </p>

            <div className="mt-10 grid gap-5 md:grid-cols-2 lg:grid-cols-3">
              <Plan
                name="All-in"
                blurb="Stop paying for five tools. Everything in one plan."
                price="$55"
                tag="Best value"
                strong
                features={["The app and gallery delivery", "Your website and ad pages", "The Editing Room"]}
              />
              <Plan
                name="Solo"
                blurb="Your shared space with every client."
                price="$8.99"
                yearly="or $89.99 /year"
                features={["Clients and sessions in one place", "Booking", "Contracts", "Payments", "Gallery delivery"]}
              />
              <Plan
                name="Studio"
                blurb="The same tool, for a team."
                price="$15.99"
                yearly="or $159.99 /year"
                features={["Everything in Solo", "Your assistants and photographers in one place", "One team, one set of clients"]}
              />
            </div>

            <p className="mt-12 text-center font-fraunces text-2xl text-ink">Or add only what you need.</p>
            <div className="mt-6 grid gap-5 md:grid-cols-2 lg:grid-cols-3">
              <Plan
                name="Website and ad pages"
                blurb="Everything in Solo, plus your website and ad pages for your specials."
                price="$33"
                features={["Everything in Solo", "Your own photography website", "Ad pages for your specials"]}
              />
              <Plan
                name="Culling"
                blurb="You make the final call."
                price="$11"
                features={["Catches closed eyes and soft focus", "Groups near-identical shots", "Picks the best from each group"]}
              />
              <Plan
                name="Full editing"
                blurb="Cull, edit and get your photos ready to send."
                price="$22"
                features={["Culling", "Editing", "Photos ready to send to your client"]}
              />
            </div>
            <p className="mt-6 text-center text-sm text-ink-soft">Not sure? Start with Solo. Each add-on works on its own.</p>

            <div className="mt-10 text-center">
              <a href="/try" className={BTN}>Start free for 14 days</a>
              <p className="mt-3 text-sm text-ink-soft">Everything turned on. No card needed.</p>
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
