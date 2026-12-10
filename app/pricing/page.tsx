import { withSeo } from '@/lib/seo'
import type { Metadata } from "next"
import { Nav, Footer } from "@/app/components/SiteChrome"

const baseMeta = {
  title: "Camrhia Pricing | Photography software from $8.99/mo",
  description: "Start with the booking, payments and gallery delivery app. Add a website, ad pages and the Editing Room when you are ready.",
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

function Features({ items }: { items: string[] }) {
  return (
    <ul className="mt-6 space-y-3 border-t border-line pt-6 text-sm text-ink">
      {items.map((t) => (
        <li key={t} className="flex gap-3"><Check />{t}</li>
      ))}
    </ul>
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
          <div className="mx-auto max-w-4xl px-6 py-24">
            <h1 className="font-fraunces text-4xl md:text-6xl font-medium text-ink text-center">
              Simple pricing. Try it free first.
            </h1>
            <p className="mt-4 text-center text-ink-soft">
              Start with the app. Add a website or editing only when you want them.
            </p>
            <div className="mt-8 text-center">
              <a href="/try" className={BTN}>Start free for 14 days</a>
              <p className="mt-3 text-sm text-ink-soft">Everything turned on. No card needed. Cancel anytime.</p>
            </div>
            <div className="mt-14 grid md:grid-cols-2 gap-6">
              <div className="rounded-3xl bg-card border-2 border-twilight p-8">
                <p className="font-fraunces text-2xl font-semibold text-ink">Solo</p>
                <p className="mt-1 text-sm text-ink-soft">Your shared space with every client: booking, payments, management and gallery delivery.</p>
                <p className="mt-6 font-fraunces text-5xl text-ink">$8.99<span className="text-base text-ink-soft"> /month</span></p>
                <p className="mt-1 text-sm text-ink-soft">or $89.99 /year</p>
                <Features items={[
                  "Clients and sessions in one place",
                  "Booking",
                  "Contracts",
                  "Payments",
                  "Gallery delivery",
                ]} />
              </div>
              <div className="rounded-3xl bg-card border border-line p-8">
                <p className="font-fraunces text-2xl font-semibold text-ink">Studio</p>
                <p className="mt-1 text-sm text-ink-soft">The same tool, for a team. Manage your assistants and your photographers.</p>
                <p className="mt-6 font-fraunces text-5xl text-ink">$15.99<span className="text-base text-ink-soft"> /month</span></p>
                <p className="mt-1 text-sm text-ink-soft">or $159.99 /year</p>
                <Features items={[
                  "Everything in Solo",
                  "Your assistants and photographers in one place",
                  "One team, one set of clients",
                ]} />
              </div>
            </div>
            <p className="mt-8 text-center text-sm text-ink-soft">
              Not sure? Start with Solo. You can add the website or editing any time.
            </p>
          </div>
        </section>

        <section>
          <div className="mx-auto max-w-4xl px-6 py-24">
            <h2 className="font-fraunces text-3xl md:text-5xl font-medium text-ink text-center">
              Then grow with a website.
            </h2>
            <div className="mx-auto mt-12 max-w-xl rounded-3xl bg-card border border-line p-8">
              <p className="font-fraunces text-2xl font-semibold text-ink">Website and ad pages</p>
              <p className="mt-1 text-sm text-ink-soft">Everything in Solo, plus your website and ad pages for your specials.</p>
              <p className="mt-6 font-fraunces text-5xl text-ink">$33<span className="text-base text-ink-soft"> /month</span></p>
              <Features items={[
                "Everything in Solo",
                "Your own photography website",
                "Ad pages for your specials",
              ]} />
            </div>
          </div>
        </section>

        <section className="bg-paper-deep border-y border-line">
          <div className="mx-auto max-w-4xl px-6 py-24">
            <h2 className="font-fraunces text-3xl md:text-5xl font-medium text-ink text-center">
              The Editing Room.
            </h2>
            <p className="mt-4 text-center text-ink-soft">Pick the part you need.</p>
            <div className="mt-12 grid md:grid-cols-2 gap-6">
              <div className="rounded-3xl bg-card border border-line p-8">
                <p className="font-fraunces text-2xl font-semibold text-ink">Culling</p>
                <p className="mt-1 text-sm text-ink-soft">Catches closed eyes and soft focus, groups near-identical shots and picks the best from each. You make the final call.</p>
                <p className="mt-6 font-fraunces text-5xl text-ink">$11<span className="text-base text-ink-soft"> /month</span></p>
                <Features items={[
                  "Catches closed eyes and soft focus",
                  "Groups near-identical shots",
                  "Picks the best from each group",
                  "You make the final call",
                ]} />
              </div>
              <div className="rounded-3xl bg-card border border-line p-8">
                <p className="font-fraunces text-2xl font-semibold text-ink">Full editing</p>
                <p className="mt-1 text-sm text-ink-soft">Cull, edit and get your photos ready to send.</p>
                <p className="mt-6 font-fraunces text-5xl text-ink">$22<span className="text-base text-ink-soft"> /month</span></p>
                <Features items={[
                  "Culling",
                  "Editing",
                  "Photos ready to send to your client",
                ]} />
              </div>
            </div>
            <p className="mt-10 text-center text-ink-soft">Pick what you need. Each one works on its own.</p>
          </div>
        </section>

        <section>
          <div className="mx-auto max-w-4xl px-6 py-24">
            <div className="mx-auto max-w-xl rounded-3xl border-2 border-twilight bg-card p-8 text-center">
              <p className="inline-block rounded-full bg-[#9CC4E4]/40 px-3 py-1 text-xs font-semibold uppercase tracking-wide text-ink">Everything</p>
              <p className="mt-3 font-fraunces text-2xl font-semibold text-ink">All-in</p>
              <p className="mt-1 text-sm text-ink-soft">Everything in one plan. The app, your website, ad pages, gallery delivery and the Editing Room.</p>
              <p className="mt-6 font-fraunces text-5xl text-ink">$55<span className="text-base text-ink-soft"> /month</span></p>
              <div className="mt-8">
                <a href="/try" className={BTN}>Start free for 14 days</a>
              </div>
            </div>
          </div>
        </section>

        <section className="bg-paper-deep border-t border-line">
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
