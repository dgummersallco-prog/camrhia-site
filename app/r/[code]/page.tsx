import Link from "next/link"
import type { Metadata } from "next"
import { supabase } from "@/lib/supabase"
import { BRAND_NAME } from "@/lib/brand"
import Wordmark from "@/app/components/Wordmark"
import CopyRefOnClick from "./CopyRefOnClick"

const APP_STORE_URL = "https://apps.apple.com/app/id6800011162"
const PHONE =
  "rounded-[1.9rem] ring-1 ring-black/10 bg-card shadow-[0_30px_60px_-25px_rgba(30,40,70,0.55)]"

export async function generateMetadata(props: PageProps<"/r/[code]">): Promise<Metadata> {
  const { code } = await props.params
  return {
    title: `You've been invited to ${BRAND_NAME}`,
    robots: { index: false },
    other: {
      "apple-itunes-app": `app-id=6800011162, app-argument=https://camrhia.com/r/${encodeURIComponent(code)}`,
    },
  }
}

function Check() {
  return (
    <svg viewBox="0 0 20 20" className="w-4 h-4 mt-1 shrink-0 text-sage" fill="none" aria-hidden>
      <path d="M3 10.5l4.5 4.5L17 5.5" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  )
}

export default async function ReferralPage(props: PageProps<"/r/[code]">) {
  const { code } = await props.params

  let referred = false

  if (supabase) {
    try {
      const { data, error } = await supabase.rpc("check_referral_code", { p_code: code })
      if (!error && data === true) {
        referred = true
      }
    } catch {
      // treat as not found
    }
  }

  return (
    <div className="min-h-[100svh] bg-paper flex flex-col">
      <style>{`
        @keyframes phoneRise { from { opacity: 0; transform: translateY(36px); } to { opacity: 1; transform: none; } }
        .phone-rise { animation: phoneRise 0.9s cubic-bezier(0.2, 0.7, 0.2, 1) both; }
        @media (prefers-reduced-motion: reduce) { .phone-rise { animation: none; } }
      `}</style>

      <header className="border-b border-line bg-paper px-6 py-4">
        <div className="mx-auto max-w-6xl">
          <Link href="/" className="font-fraunces text-xl font-semibold text-ink hover:text-twilight transition-colors">
            <Wordmark className="text-3xl" />
          </Link>
        </div>
      </header>

      <main className="flex-1">
        {referred ? (
          <section className="mx-auto max-w-6xl px-6 py-14 sm:py-20 grid md:grid-cols-2 gap-14 md:gap-16 items-center">
            <div>
              <span className="inline-block bg-brass/10 text-brass text-sm font-medium rounded-full px-4 py-1.5 mb-6">
                You&apos;re invited
              </span>
              <h1 className="font-fraunces text-4xl sm:text-5xl font-semibold text-ink leading-[1.08] mb-5">
                Run your whole photography business in one place.
              </h1>
              <p className="text-lg text-ink-soft leading-relaxed mb-7 max-w-lg">
                Start your 14-day free trial with everything turned on. Your referral is saved automatically.
              </p>

              <ul className="space-y-3 mb-9">
                {[
                  "Your own website and specials pages included",
                  "Bookings, contracts, payments, timelines and messaging in one place",
                  "Client galleries and the Editing Room ready when you are",
                ].map((t) => (
                  <li key={t} className="flex gap-3 text-ink leading-snug">
                    <Check />
                    <span>{t}</span>
                  </li>
                ))}
              </ul>

              <div className="flex flex-wrap items-center gap-3 mb-4">
                <Link
                  href={`/try?ref=${encodeURIComponent(code)}`}
                  className="inline-flex items-center whitespace-nowrap rounded-full bg-twilight text-white px-7 py-3.5 text-sm font-semibold hover:opacity-90 transition-opacity"
                >
                  Start free 14-day trial
                </Link>
                <CopyRefOnClick code={code}>
                  <a
                    href={APP_STORE_URL}
                    className="inline-flex items-center gap-2 whitespace-nowrap rounded-full border border-line bg-card text-ink px-5 py-3 text-sm font-medium hover:border-twilight transition-colors"
                    aria-label="Get Camrhia on the App Store"
                  >
                    iPhone app
                  </a>
                </CopyRefOnClick>
              </div>

              <p className="text-xs text-ink-soft">
                Referral code:{" "}
                <span className="font-mono font-semibold text-ink bg-paper-deep px-2 py-0.5 rounded">{code}</span>
              </p>
            </div>

            <div className="relative overflow-hidden rounded-[2.5rem] aspect-[4/5] w-full max-w-md mx-auto bg-brass/15">
              <div className="absolute left-[6%] top-[9%] w-[54%] z-10 -rotate-[2deg]">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src="/screens/live-portfolio.png" alt="A photographer's live portfolio website on Camrhia" className={`${PHONE} phone-rise block w-full`} style={{ animationDelay: "0.15s" }} />
              </div>
              <div className="absolute right-[5%] top-[22%] w-[46%] rotate-[4deg]">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src="/screens/1-sessions.png" alt="The Camrhia session list" className={`${PHONE} phone-rise block w-full`} style={{ animationDelay: "0.35s" }} />
              </div>
            </div>
          </section>
        ) : (
          <div className="flex items-center justify-center px-6 py-24">
            <div className="max-w-md w-full text-center">
              <span className="inline-block bg-line text-ink-soft text-sm font-medium rounded-full px-4 py-1.5 mb-6">
                Link not found
              </span>
              <h1 className="font-fraunces text-3xl font-semibold text-ink mb-3">This link isn&apos;t valid.</h1>
              <p className="text-ink-soft leading-relaxed mb-8">
                Check with the person who sent it, or head to the home page to learn about {BRAND_NAME}.
              </p>
              <Link
                href="/"
                className="inline-flex items-center whitespace-nowrap rounded-full bg-ink text-white px-6 py-3 text-sm font-semibold hover:bg-ink/90 transition-colors"
              >
                Go to {BRAND_NAME}
              </Link>
            </div>
          </div>
        )}
      </main>
    </div>
  )
}
