import Link from 'next/link'
import { Nav } from '@/app/components/NavBar'
import { withSeo } from '@/lib/seo'

export const metadata = withSeo(
  {
    title: 'Affiliate Program Terms | Camrhia',
    description: 'Plain-English terms for the Camrhia Founding Affiliate and Master Partner program.',
  },
  '/affiliate/terms'
)

const SECTIONS: { title: string; body: string }[] = [
  {
    title: '1. Program overview',
    body: 'Approved Camrhia affiliates earn recurring commissions by referring photographers who become paying Camrhia subscribers through their unique referral link. Founding affiliate seats are capped at 15.',
  },
  {
    title: '2. Commissions',
    body: 'Affiliates earn a flat 30% recurring commission on referred paid subscriptions for as long as the referred photographer stays subscribed and your affiliate account remains active. Master Partners earn 30% on their own direct referrals plus a 15% override on paid subscriptions referred by affiliates they recruit.',
  },
  {
    title: '3. Free Camrhia access',
    body: 'Approved affiliates receive Camrhia free while actively participating in the program in good standing.',
  },
  {
    title: '4. Payouts and taxes',
    body: 'Payouts are sent via Stripe Connect after a 30-day clearing window to account for refunds or chargebacks. U.S. affiliates must submit a completed W-9 before payouts are issued. You are responsible for reporting and paying your own taxes as an independent contractor.',
  },
  {
    title: '5. FTC disclosure and honest promotion',
    body: 'Whenever you share your referral link on Instagram, TikTok, YouTube, email, or your website, you must clearly disclose your affiliate relationship (for example, "Camrhia affiliate link" or "#ad"). Do not make false income claims, impersonate Camrhia, bid on Camrhia brand keywords in paid search, or disparage other photography software brands by name.',
  },
  {
    title: '6. Self-referrals and fraud',
    body: 'Self-referrals, duplicate accounts, coupon stuffing, and fraudulent signups do not earn commissions and will result in removal from the program.',
  },
  {
    title: '7. Ending participation',
    body: 'Either you or Camrhia may end participation at any time with written notice. Earned, cleared commissions from valid referrals prior to termination will still be paid out unless removed for fraud or a breach of these terms.',
  },
]

export default function AffiliateTermsPage() {
  return (
    <div className="min-h-[100svh] bg-paper text-ink">
      <Nav />
      <main className="mx-auto max-w-3xl px-6 py-16 md:py-24">
        <p className="text-xs font-medium uppercase tracking-[0.2em] text-ink-soft">Camrhia Affiliate Program</p>
        <h1 className="mt-3 font-fraunces text-4xl font-semibold tracking-tight md:text-5xl">Affiliate Program Terms</h1>
        <p className="mt-4 text-sm text-ink-soft">Plain-English terms for Camrhia affiliates and Master Partners.</p>

        <div className="mt-10 space-y-6">
          {SECTIONS.map((s) => (
            <section key={s.title} className="rounded-2xl border border-line bg-card p-6">
              <h2 className="font-fraunces text-xl font-semibold text-ink">{s.title}</h2>
              <p className="mt-2 text-sm leading-relaxed text-ink-soft">{s.body}</p>
            </section>
          ))}
        </div>

        <div className="mt-10 flex flex-wrap items-center gap-4">
          <Link href="/affiliate/signup" className="rounded-full bg-[#9CC4E4] px-6 py-3 text-sm font-semibold text-[#3B2418] transition hover:opacity-90">
            Apply to become an affiliate
          </Link>
          <Link href="/support" className="text-sm text-ink-soft underline hover:text-ink">
            Questions? Contact support
          </Link>
        </div>
      </main>
      <footer className="border-t border-line py-8 text-center text-xs text-ink-soft">© {new Date().getFullYear()} Camrhia. <Link href="/terms" className="underline hover:text-ink">Terms</Link> · <Link href="/privacy" className="underline hover:text-ink">Privacy</Link></footer>
    </div>
  )
}
