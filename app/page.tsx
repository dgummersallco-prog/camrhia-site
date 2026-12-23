import type { Metadata } from "next"
import { Nav, Footer } from "@/app/components/SiteChrome"
import Wordmark from "@/app/components/Wordmark"

export const metadata: Metadata = {
  alternates: { canonical: "https://camrhia.com" },
  title: "Camrhia | Everything a photographer needs, in one place.",
  description:
    "Run your business, put up a website and specials, and cull and edit in the Editing Room. Start with everything free for 14 days, then keep what you need.",
  openGraph: {
    title: "Camrhia | Everything a photographer needs, in one place.",
    description:
      "Sessions, contracts, payments, a website, specials, gallery delivery and AI editing. Start with everything free for 14 days.",
    type: "website",
    images: [{ url: "/shots/home.jpg", width: 1200, height: 630, alt: "Camrhia photographer dashboard" }],
  },
  twitter: {
    card: "summary_large_image",
    title: "Camrhia | Everything a photographer needs, in one place.",
    description:
      "Sessions, contracts, payments, a website, specials, gallery delivery and AI editing. Start with everything free for 14 days.",
    images: ["/shots/home.jpg"],
  },
}

const PHONE =
  "rounded-[1.6rem] ring-1 ring-black/10 bg-card shadow-[0_24px_50px_-22px_rgba(42,31,36,0.38)]"
const SHOT =
  "w-full rounded-2xl ring-1 ring-black/10 shadow-[0_24px_50px_-22px_rgba(42,31,36,0.32)]"
const BTN =
  "inline-flex items-center justify-center whitespace-nowrap rounded-full bg-[#9CC4E4] px-7 py-3.5 text-sm font-semibold text-[#3B2418] transition hover:opacity-90"

const FAQ = [
  ["Do I need a credit card to try it?", "No. Create your account in 30 seconds with no card required. Everything is turned on for 14 days, then you choose what to keep."],
  ["What happens when the 14 days are up?", "You choose what to keep: Camrhia Shared with gallery delivery, the website and specials, the editing, or all of it. Keep everything and it is $55 a month."],
  ["I already have a website. Why Camrhia?", "Keep it. Specials are their own live pages, so you never have to change the website you worked hard on. Camrhia runs the business behind it."],
  ["I love Lightroom. Can I still use Camrhia?", "Yes. Use Cull to find your best shots, then edit wherever you like."],
  ["Is it hard to set up?", "If you can post to Instagram, you can set this up. Most are live in an afternoon."],
  ["Can I cancel anytime?", "Yes. Website and editing plans cancel in Settings. App plans cancel in your Apple ID subscriptions."],
  ["Is it only for weddings?", "No. Weddings, portraits, newborns, families and events."],
]

function Check() {
  return (
    <svg viewBox="0 0 20 20" className="w-4 h-4 mt-1 shrink-0 text-sage" fill="none" aria-hidden>
      <path d="M3 10.5l4.5 4.5L17 5.5" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  )
}

function Dot() {
  return <span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-brass" aria-hidden />
}

function SectionHead({ eyebrow, title }: { eyebrow: string; title: string; body?: string }) {
  return (
    <div className="mx-auto max-w-3xl text-center">
      <p className="text-sm font-medium uppercase tracking-wider text-brass">{eyebrow}</p>
      <h2 className="mt-3 font-fraunces text-4xl md:text-5xl font-medium text-ink leading-[1.08]">{title}</h2>
    </div>
  )
}

function Split({
  flip, title, body, items, media, tone,
}: {
  flip?: boolean
  title: string
  body: string
  items?: string[]
  media: React.ReactNode
  tone?: string
}) {
  return (
    <div className="grid items-center gap-8 md:grid-cols-2 md:gap-14">
      <div className={flip ? "md:order-2" : ""}>
        <div className={`rounded-[2rem] p-4 sm:p-6 ${tone ?? "bg-brass/10"}`}>{media}</div>
      </div>
      <div className={flip ? "md:order-1" : ""}>
        <h3 className="font-fraunces text-2xl sm:text-3xl font-semibold text-ink leading-tight">{title}</h3>
        <p className="mt-3 max-w-md text-base sm:text-lg text-ink-soft leading-relaxed">{body}</p>
        {items && items.length > 0 && (
          <ul className="mt-6 grid gap-3 sm:grid-cols-2">
            {items.map((p) => (
              <li key={p} className="flex items-center gap-3 rounded-2xl border border-line bg-card px-4 py-3.5 text-[0.95rem] font-medium leading-snug text-ink shadow-[0_8px_24px_-18px_rgba(42,31,36,0.35)]">
                <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-twilight/20 text-twilight" aria-hidden>
                  <svg viewBox="0 0 20 20" className="h-3.5 w-3.5" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><path d="M4 10.5l4 4 8-9" /></svg>
                </span>
                <span>{p}</span>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  )
}

export default function Home() {
  return (
    <>
      <style>{`
        html { scroll-behavior: smooth; }
        @keyframes rise { from { opacity: 0; transform: translateY(28px); } to { opacity: 1; transform: none; } }
        .rise { animation: rise 0.8s cubic-bezier(0.2, 0.7, 0.2, 1) both; }
        @media (prefers-reduced-motion: reduce) {
          html { scroll-behavior: auto; }
          .rise { animation: none; }
        }
      `}</style>
      <Nav />
      <main>
        {/* HERO */}
        <section className="mx-auto max-w-6xl px-6 pt-10 pb-12 sm:pt-14 sm:pb-16">
          <div className="grid items-center gap-10 md:grid-cols-2 md:gap-14">
            <div>
              <h1 className="font-fraunces text-[3.2rem] md:text-7xl font-medium text-ink leading-[1.02]">
                Less admin.
                <span className="block italic text-twilight">More shooting.</span>
              </h1>
              <p className="mt-6 text-lg sm:text-xl text-ink-soft leading-relaxed max-w-xl">
                You got into photography to shoot, not to chase signatures and invoices at 11pm. Camrhia runs your clients, contracts, payments, galleries, website and editing, so you can get back to the part you love.
              </p>
              <div className="mt-8">
                <a href="/try" className={`${BTN} !px-9 !py-4 !text-base shadow-lg shadow-[#9CC4E4]/60`}>Take the admin off my plate</a>
              </div>
              <p className="mt-3 text-sm text-ink-soft">Free for 14 days. Everything turned on. No card needed.</p>
            </div>
            <div className="rise relative isolate">
              <div className="absolute -inset-6 -z-10 rounded-[3rem] bg-gradient-to-br from-twilight/40 via-paper-deep to-[#9CC4E4]/50 blur-2xl" aria-hidden />
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src="/shots/home.jpg" alt="The Camrhia home screen" className={SHOT} />
            </div>
          </div>
        </section>

        {/* PROOF + LAUNCH */}
        <section className="mx-auto max-w-6xl px-6 pb-14 sm:pb-20">
          <div className="relative overflow-hidden rounded-[2.5rem] bg-gradient-to-br from-twilight/20 via-paper-deep to-[#9CC4E4]/25 px-6 py-8 sm:px-10 sm:py-10">
            <div className="grid gap-6 md:grid-cols-2 md:gap-12">
              {[
                ["It will be so nice to have everything in one space and not have to pay for multiple subscriptions for different things.", "Olivia"],
                ["Right now I have 3-4 systems I have to use for my workflow so it would be great to have it all in one spot.", "Mariah"],
              ].map(([q, n], i) => (
                <figure key={n}>
                  <span className="block h-7 font-fraunces text-5xl leading-none text-twilight/60" aria-hidden>&ldquo;</span>
                  <blockquote className="mt-1 font-fraunces text-lg sm:text-xl leading-snug text-ink">{q}</blockquote>
                  <figcaption className="mt-5 flex items-center gap-3">
                    <span className="flex h-10 w-10 items-center justify-center rounded-full bg-twilight font-fraunces text-lg text-white" aria-hidden>{n[0]}</span>
                    <span className="text-sm text-ink-soft">{n}, photographer</span>
                  </figcaption>
                </figure>
              ))}
            </div>
            <div className="mt-8 grid grid-cols-3 divide-x divide-twilight/30 border-t border-twilight/30 pt-7 text-center">
              {[["5 tools", "Replaced by one"], ["$55/mo", "All in — editing included"], ["14 days", "Free to try, no card"]].map(([n, l]) => (
                <div key={n} className="px-2">
                  <p className="font-fraunces text-3xl sm:text-4xl font-medium text-ink">{n}</p>
                  <p className="mt-1 text-[0.65rem] sm:text-xs uppercase tracking-wider text-ink-soft">{l}</p>
                </div>
              ))}
            </div>
          </div>
          <div className="mt-10 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {[
              ["Another system to learn? Ugh.", "Not this one. Camrhia is simple to set up, easy to learn and fast to use. You can be up and running in an afternoon.", "bg-twilight text-white", "text-white/90"],
              ["Another subscription?", "Stop paying for five tools. Everything—clients, contracts, galleries, website, specials and editing—is $55/mo all in, or keep only what you need from $8.99. Cancel anytime.", "bg-[#2A1F24] text-white", "text-white/80"],
              ["AI touching my photos? Hard pass.", "You stay in charge. You make every final call, and it learns your style instead of slapping on a preset.", "bg-[#9CC4E4] text-[#2A1F24]", "text-[#2A1F24]/80"],
              ["Is this overkill for one person?", "Nope. There's a Solo plan, and you only turn on what you need. It stays simple and fast.", "border border-line bg-card text-ink", "text-ink-soft"],
            ].map(([q, a, tone, sub]) => (
              <div key={q} className={`rounded-3xl p-7 ${tone}`}>
                <p className="font-fraunces text-2xl font-semibold leading-snug">{q}</p>
                <p className={`mt-3 text-[0.95rem] leading-relaxed ${sub}`}>{a}</p>
              </div>
            ))}
          </div>
        </section>

        {/* 1. EDITING ROOM */}
        <section id="editing" className="border-y border-line bg-paper-deep">
          <div className="mx-auto max-w-6xl px-6 py-12 sm:py-16">
            <SectionHead
              eyebrow="The Editing Room"
              title="Get your evenings back."
              body="It picks your keepers, then edits beside you in your own style, and you make every final call."
            />
            <div className="mt-10">
              <Split
                tone="bg-transparent !p-0 sm:!p-0"
                title="Use one part, or all of it."
                body="Just want your keepers picked? Cull only. Want the whole thing? Add Retouch for the full Editing Room."
                items={["Cull only", "Cull and Retouch, the full Editing Room"]}
                media={
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src="/shots/edit-room.jpg" alt="The Camrhia Editing Room" loading="lazy" className={SHOT} />
                }
              />
            </div>
            <div className="mt-10 sm:mt-14">
              <Split
                tone="bg-transparent !p-0 sm:!p-0"
                flip
                title="Stop scrolling through duplicates."
                body="Finds your sharpest, best-exposed keepers in minutes. Love Lightroom? Cull here, edit there."
                items={["Sharpness and exposure", "Closed eyes and smiles", "Duplicates grouped", "Nothing removed until you say so"]}
                media={
                  <div className="space-y-4">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src="/shots/edit-cull.jpg" alt="Ready to cull a shoot" loading="lazy" className={SHOT} />
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src="/shots/edit-cull2.jpg" alt="Culling through the photos" loading="lazy" className={SHOT} />
                  </div>
                }
              />
            </div>
          </div>
        </section>

        {/* 2. GALLERY DELIVERY */}
        <section id="galleries" className="mx-auto max-w-6xl px-6 py-12 sm:py-16">
          <SectionHead
            eyebrow="Gallery delivery"
            title="Deliver galleries your clients brag about."
            body="Every shoot opens as its own beautiful cover, with your style on it. Design it in minutes, send it with a PIN, and clients heart their favorites and download everything."
          />
          <div className="mt-10">
            <Split
              tone="bg-transparent !p-0 sm:!p-0"
              title="What your clients see."
              body="A cover made for their shoot, not a plain folder of files. They open it, heart their favorites and download it all in one tap."
              items={["A custom cover for every shoot", "Heart favorites", "One-tap download", "PIN-protected"]}
              media={
                // eslint-disable-next-line @next/next/no-img-element
                <img src="/shots/gallery-clients.jpg" alt="Client galleries, each with its own cover" loading="lazy" className={SHOT} />
              }
            />
          </div>
          <div className="mt-10 sm:mt-14">
            <Split
              tone="bg-transparent !p-0 sm:!p-0"
              flip
              title="Design every cover in minutes."
              body="Pick a cover layout, choose your photo and colors, and see it on desktop and phone before you send."
              items={["Cover layouts to choose from", "Photo layouts for the gallery", "Your colors and text", "Desktop and phone preview"]}
              media={
                // eslint-disable-next-line @next/next/no-img-element
                <img src="/shots/gallery-designer.jpg" alt="Styling a gallery in the Camrhia gallery designer" loading="lazy" className={SHOT} />
              }
            />
          </div>
        </section>

        {/* 3. BUSINESS */}
        <section id="business" className="border-y border-line bg-paper-deep">
          <div className="mx-auto max-w-6xl px-6 py-12 sm:py-16">
            <SectionHead
              eyebrow="Your business"
              title="You became a photographer to shoot, not to chase."
              body="Lost emails. Unsigned contracts. A client who still has not paid. Camrhia puts every session, contract, payment and message in one place, so nothing slips and you stop feeling behind."
            />
            <div className="mt-10">
              <Split
                title="Every shoot, in one place."
                body="The Camrhia app and your desktop dashboard keep everything about every client together, from first inquiry to final gallery."
                items={[
                  "All your sessions",
                  "Packages and pricing",
                  "Questionnaires",
                  "Contracts",
                  "Payments",
                  "Gallery delivery to your clients",
                  "Apple and Google calendar sync",
                ]}
                media={
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src="/shots/sessions-web.jpg" alt="Sessions in Camrhia, with every step tracked" loading="lazy" className={SHOT} />
                }
              />
            </div>
            <div className="mt-10 sm:mt-14">
              <Split
                flip
                tone="bg-sage/15"
                title="No more lost emails and dead-end DMs."
                body="Your clients are tired of the back and forth too. They see their session, sign, pay and message you in one calm shared space, and work texts stop mixing in with your real life."
                items={["Contracts and questionnaires", "Payments and reminders", "Messages in one thread", "Photos delivered in the same place"]}
                media={
                  <div className="relative mx-auto aspect-square w-full max-w-md">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src="/shots/session.jpg" alt="A session in the Camrhia app" loading="lazy" className={`${PHONE} absolute left-[1%] top-[12%] w-[42%] -rotate-[9deg]`} />
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src="/shots/messages.jpg" alt="Client messages in the Camrhia app" loading="lazy" className={`${PHONE} absolute left-[29%] top-[3%] z-10 w-[42%]`} />
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src="/shots/payments.jpg" alt="Payments in the Camrhia app" loading="lazy" className={`${PHONE} absolute left-[57%] top-[12%] w-[42%] rotate-[9deg]`} />
                  </div>
                }
              />
            </div>
          </div>
        </section>

        {/* 4. MARKETING */}
        <section id="website" className="mx-auto max-w-6xl px-6 py-12 sm:py-16">
          <SectionHead
            eyebrow="Marketing"
            title="Marketing for photographers has never been easier."
            body="Posting and hoping is exhausting. Build a website that books clients for you, and run specials without ever touching it."
          />
          <div className="mt-10">
            <Split
              tone="bg-transparent !p-0 sm:!p-0"
              title="A website that books clients for you."
              body="Build it in an afternoon, and it goes live at your own web address."
              items={["Pick a look and your fonts", "Arrange your sections", "Add your photos", "Your own web address"]}
              media={
                // eslint-disable-next-line @next/next/no-img-element
                <img src="/shots/explore.jpg" alt="Building a website in Camrhia" loading="lazy" className={SHOT} />
              }
            />
          </div>
          <div className="mt-10 sm:mt-14">
            <Split
              flip
              tone="bg-transparent !p-0 sm:!p-0"
              title="Need to fill your calendar this month?"
              body="Run a mini session or a holiday offer on its own quick sign-up page. Your beautiful website stays exactly as it is, and clients book in a tap."
              items={["Its own sign-up page and link", "Quick Specials made in minutes", "Share anywhere", "Your website stays untouched"]}
              media={
                <div className="mx-auto flex max-w-xl flex-col gap-6">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src="/shots/quickspecials.jpg" alt="Ready-made Quick Specials designs in Camrhia" loading="lazy" className={`${SHOT} w-[82%] self-start`} />
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src="/shots/specials.jpg" alt="Designing your own special in Camrhia" loading="lazy" className={`${SHOT} w-[82%] self-end`} />
                </div>
              }
            />
          </div>
        </section>

        {/* OFFER STACK */}
        <section id="pricing" className="bg-gradient-to-br from-twilight to-twilight/80 text-white">
          <div className="mx-auto max-w-5xl px-6 py-12 sm:py-16">
            <div className="text-center">
              <h2 className="font-fraunces text-4xl md:text-6xl font-medium leading-[1.1]">Go all in, or keep what you want.</h2>
              <p className="mx-auto mt-5 max-w-xl text-lg text-white/80 leading-relaxed">
                Start free for 14 days, no card, and feel the difference. Then choose what to keep.
              </p>
            </div>

            <div className="mt-10 grid gap-6 md:grid-cols-2">
              <div className="rounded-3xl bg-card p-7 text-ink ring-4 ring-white/30">
                <p className="text-sm font-medium uppercase tracking-wider text-brass">Everything included</p>
                <p className="mt-2 font-fraunces text-3xl font-semibold">All in</p>
                <p className="mt-3 font-fraunces text-6xl">$55<span className="text-base text-ink-soft"> /month</span></p>
                <p className="mt-1 text-sm text-ink-soft">One subscription instead of paying for several.</p>
                <ul className="mt-6 space-y-3">
                  {[
                    "Camrhia Shared: app, dashboard and gallery delivery",
                    "Website and specials",
                    "The full Editing Room: Cull and Retouch",
                  ].map((p) => (
                    <li key={p} className="flex gap-3 leading-snug"><Dot /><span>{p}</span></li>
                  ))}
                </ul>
              </div>

              <div className="rounded-3xl bg-card p-7 text-ink">
                <p className="text-sm font-medium uppercase tracking-wider text-brass">Pick only what you need</p>
                <p className="mt-2 font-fraunces text-3xl font-semibold">Keep what you want</p>
                <div className="mt-5 divide-y divide-line">
                  <div className="flex items-start justify-between gap-4 py-4">
                    <div>
                      <p className="font-semibold">Camrhia Shared</p>
                      <p className="text-sm text-ink-soft">Your shared space with every client. App, dashboard and gallery delivery.</p>
                    </div>
                    <p className="shrink-0 font-fraunces text-2xl">$8.99<span className="text-sm text-ink-soft"> /mo</span></p>
                  </div>
                  <div className="flex items-start justify-between gap-4 py-4">
                    <div>
                      <p className="font-semibold">Website and specials</p>
                      <p className="text-sm text-ink-soft">Get found and fill your calendar.</p>
                    </div>
                    <p className="shrink-0 font-fraunces text-2xl">$33<span className="text-sm text-ink-soft"> /mo</span></p>
                  </div>
                  <div className="py-4">
                    <p className="font-semibold">The Editing Room</p>
                    <div className="mt-2 space-y-2">
                      <div className="flex items-start justify-between gap-4">
                        <p className="text-sm text-ink-soft">Just cull and find your keepers fast.</p>
                        <p className="shrink-0 font-fraunces text-2xl">$11<span className="text-sm text-ink-soft"> /mo</span></p>
                      </div>
                      <div className="flex items-start justify-between gap-4">
                        <p className="text-sm text-ink-soft">Cull and Retouch. The full Editing Room.</p>
                        <p className="shrink-0 font-fraunces text-2xl">$22<span className="text-sm text-ink-soft"> /mo</span></p>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </div>

            <div className="mt-8 flex flex-col items-center gap-3">
              <a href="/try" className="inline-flex items-center justify-center rounded-full bg-white px-9 py-4 text-base font-semibold text-twilight transition hover:bg-white/90">Try free for 14 days</a>
              <p className="text-sm text-white/70">No card needed. Cancel anytime.</p>
            </div>
          </div>
        </section>

        {/* AFFILIATE */}
        <section className="bg-paper-deep border-b border-line">
          <div className="mx-auto flex max-w-5xl flex-col items-start justify-between gap-8 px-6 py-12 md:flex-row md:items-center">
            <div className="max-w-xl">
              <p className="text-sm font-medium text-brass">Camrhia affiliate program</p>
              <h2 className="mt-2 font-fraunces text-3xl font-semibold leading-[1.1] text-ink md:text-4xl">
                Know photographers who would love this? Get paid to share it.
              </h2>
            </div>
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center md:flex-col md:items-stretch">
              <a href="/affiliate/signup" className={BTN}>Become an affiliate</a>
              <a href="/affiliate/login" className="text-center text-sm text-ink-soft hover:text-ink">
                Already an affiliate? Log in
              </a>
            </div>
          </div>
        </section>

        {/* FAQ */}
        <section className="mx-auto max-w-3xl px-6 py-12">
          <h2 className="font-fraunces text-3xl md:text-4xl font-semibold text-ink text-center">Questions, answered</h2>
          <div className="mt-10 divide-y divide-line border-y border-line">
            {FAQ.map(([q, a]) => (
              <details key={q} className="py-5">
                <summary className="faq-summary cursor-pointer flex items-center justify-between gap-4">
                  <span className="faq-question-text font-fraunces text-lg font-semibold text-ink">{q}</span>
                  <span className="faq-chevron text-ink-soft">&#9662;</span>
                </summary>
                <p className="mt-3 text-ink-soft leading-relaxed">{a}</p>
              </details>
            ))}
          </div>
        </section>

        {/* FOUNDER NOTE + FINAL CTA */}
        <section className="bg-paper-deep border-t border-line">
          <div className="mx-auto max-w-2xl px-6 py-12 text-center">
            <Wordmark className="text-5xl" />
            <p className="mt-8 text-lg text-ink leading-relaxed">
              I built Camrhia so photographers can run their business with less stress. Try it for 14 days. If it
              gives you even one evening back, it was worth it.
            </p>
            <div className="mt-10">
              <a href="/try" className={BTN}>Start free for 14 days</a>
            </div>
          </div>
        </section>
      </main>
      <Footer />
    </>
  )
}
