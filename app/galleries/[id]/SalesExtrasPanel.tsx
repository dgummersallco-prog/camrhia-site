'use client'

import { useCallback, useEffect, useState } from 'react'
import Link from 'next/link'
import { supabase } from '@/lib/supabase'
import { DEFAULT_STORE_ITEMS, fmtWholeDollars, type StoreItem } from '@/lib/galleryStore'

type Props = {
  galleryId: string
  expiresAt: string | null
  photos: { id: string; thumb_path: string | null; filename: string | null }[]
  thumbs: Record<string, string>
}

const btnPrimary = 'whitespace-nowrap rounded-full bg-[#8C6B3F] px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-[#7A5C34] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#8C6B3F] disabled:opacity-50'
const btnGhost = 'whitespace-nowrap rounded-full border border-[#EADFD6] bg-white px-4 py-2 text-sm font-medium text-[#2A1F24] transition hover:border-[#8C6B3F] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#8C6B3F] disabled:opacity-50'
const inputCls = 'w-full rounded-xl border border-[#EADFD6] bg-paper px-3 py-2 text-sm text-[#2A1F24] focus:border-[#8C6B3F] focus-visible:outline-2 focus-visible:outline-[#8C6B3F]'

export function SalesExtrasPanel({ galleryId, expiresAt, photos, thumbs }: Props) {
  const [storeEnabled, setStoreEnabled] = useState(false)
  const [reminderDays, setReminderDays] = useState(7)
  const [reminderSentAt, setReminderSentAt] = useState<string | null>(null)
  const [sneakIds, setSneakIds] = useState<string[]>([])
  const [sneakSentAt, setSneakSentAt] = useState<string | null>(null)
  const [sneakMsg, setSneakMsg] = useState('')
  const [items, setItems] = useState<StoreItem[]>(DEFAULT_STORE_ITEMS)
  const [paymentsReady, setPaymentsReady] = useState(false)
  const [platformEnabled, setPlatformEnabled] = useState(false)
  const [ordersCount, setOrdersCount] = useState(0)
  const [needsMigration, setNeedsMigration] = useState(false)
  const [busy, setBusy] = useState<string | null>(null)
  const [msg, setMsg] = useState<string | null>(null)
  const [err, setErr] = useState<string | null>(null)

  const load = useCallback(async () => {
    const sb = supabase
    if (!sb) return
    const { data: sess } = await sb.auth.getSession()
    if (!sess.session) return
    const res = await fetch('/api/gallery/store?galleryId=' + encodeURIComponent(galleryId), {
      headers: { Authorization: 'Bearer ' + sess.session.access_token },
      cache: 'no-store',
    })
    const j = await res.json().catch(() => ({}))
    if (!res.ok) return
    setNeedsMigration(!!j.needsMigration)
    setItems(j.galleryConfig?.store_prices ?? j.defaultItems ?? DEFAULT_STORE_ITEMS)
    setStoreEnabled(!!j.galleryConfig?.store_enabled)
    setReminderDays(Number(j.galleryConfig?.expiry_reminder_days) || 7)
    setReminderSentAt(j.galleryConfig?.expiry_reminder_sent_at ?? null)
    setSneakIds(Array.isArray(j.galleryConfig?.sneak_peek_photo_ids) ? j.galleryConfig.sneak_peek_photo_ids.map(String) : [])
    setSneakSentAt(j.galleryConfig?.sneak_peek_sent_at ?? null)
    setOrdersCount((j.orders ?? []).length)
    setPaymentsReady(!!j.payments?.ready)
    setPlatformEnabled(!!j.payments?.platformEnabled)
  }, [galleryId])

  useEffect(() => { load() }, [load])

  async function saveStore(enabledVal: boolean, daysVal: number) {
    setBusy('store'); setMsg(null); setErr(null)
    const { data: sess } = await supabase!.auth.getSession()
    const res = await fetch('/api/gallery/store', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + (sess.session?.access_token ?? '') },
      body: JSON.stringify({
        action: 'save_gallery_store',
        galleryId,
        store_enabled: enabledVal,
        expiry_reminder_days: daysVal,
      }),
    })
    const j = await res.json().catch(() => ({}))
    setBusy(null)
    if (!res.ok) { setErr(j.error || 'Could not save settings.'); return }
    setStoreEnabled(enabledVal)
    setReminderDays(daysVal)
    setMsg('Gallery store & expiry reminder settings saved.')
  }

  async function sendExpiryReminder() {
    setBusy('expiry'); setMsg(null); setErr(null)
    const { data: sess } = await supabase!.auth.getSession()
    const res = await fetch('/api/gallery/expiry-reminder', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + (sess.session?.access_token ?? '') },
      body: JSON.stringify({ galleryId }),
    })
    const j = await res.json().catch(() => ({}))
    setBusy(null)
    if (!res.ok) { setErr(j.error || 'Could not send reminder.'); return }
    setMsg('Expiry reminder sent to your client.')
    load()
  }

  async function sendSneakPeek(sendNow: boolean) {
    setBusy('sneak'); setMsg(null); setErr(null)
    const { data: sess } = await supabase!.auth.getSession()
    const res = await fetch('/api/gallery/sneak-peek', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + (sess.session?.access_token ?? '') },
      body: JSON.stringify({ galleryId, photoIds: sneakIds, sendNow, message: sneakMsg }),
    })
    const j = await res.json().catch(() => ({}))
    setBusy(null)
    if (!res.ok) { setErr(j.error || 'Could not update sneak peek.'); return }
    setMsg(
      sendNow
        ? j.emailed
          ? `Sneak peek (${sneakIds.length} photos) sent to your client!`
          : `Sneak peek saved (${j.reason || 'email skipped'}).`
        : 'Sneak peek selection saved.'
    )
    load()
  }

  function toggleSneak(id: string) {
    setSneakIds((prev) => {
      if (prev.includes(id)) return prev.filter((x) => x !== id)
      if (prev.length >= 10) return prev
      return [...prev, id]
    })
  }

  return (
    <div className="space-y-8">
      <div>
        <h2 className="font-fraunces text-3xl font-semibold text-ink">Sneak peek &amp; store</h2>
        <p className="mt-1 text-sm text-ink-soft">Delight your client fast, remind them before the gallery closes, and offer prints or downloads.</p>
      </div>

      {needsMigration && (
        <div className="rounded-xl border border-[#8C6B3F]/40 bg-[#FFFCF8] p-4 text-sm text-[#2A1F24]">
          Run <code className="font-mono text-xs [font-variant-numeric:slashed-zero]">phase-workflows.sql</code> in the Supabase SQL Editor to enable sneak peeks, expiry reminders, and gallery sales.
        </div>
      )}
      {err && <p className="rounded-xl border border-[#8C6B3F]/40 bg-[#FFFCF8] px-4 py-3 text-sm text-[#2A1F24]">{err}</p>}
      {msg && <p className="rounded-xl border border-[#5E7F5A]/40 bg-[#FFFCF8] px-4 py-3 text-sm text-[#2A1F24]">{msg}</p>}

      {/* Sneak Peek */}
      <section className="rounded-2xl border border-line bg-white/80 p-5">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h3 className="font-fraunces text-xl font-semibold text-ink">Sneak peek (5–10 photos)</h3>
            <p className="text-sm text-ink-soft">
              {sneakIds.length} of 10 selected{sneakSentAt ? ' · Last sent ' + new Date(sneakSentAt).toLocaleDateString('en-US', { month: 'short', day: 'numeric' }) : ''}
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <button type="button" disabled={busy === 'sneak'} onClick={() => sendSneakPeek(false)} className={btnGhost}>Save selection</button>
            <button type="button" disabled={busy === 'sneak' || sneakIds.length < 5 || sneakIds.length > 10} onClick={() => sendSneakPeek(true)} className={btnPrimary}>
              {busy === 'sneak' ? 'Sending…' : 'Send sneak peek'}
            </button>
          </div>
        </div>

        <textarea
          rows={2}
          value={sneakMsg}
          onChange={(e) => setSneakMsg(e.target.value)}
          placeholder="Optional personal note to include with the sneak peek email…"
          className={inputCls + ' mt-3'}
        />

        {photos.length === 0 ? (
          <p className="mt-4 text-sm text-ink-soft">Upload photos first to pick a sneak peek.</p>
        ) : (
          <div className="mt-4 grid max-h-72 grid-cols-4 gap-2 overflow-y-auto sm:grid-cols-6">
            {photos.slice(0, 60).map((ph) => {
              const on = sneakIds.includes(ph.id)
              const url = ph.thumb_path ? thumbs[ph.thumb_path] : ''
              return (
                <button
                  key={ph.id}
                  type="button"
                  onClick={() => toggleSneak(ph.id)}
                  className={'relative overflow-hidden rounded-xl border-2 transition focus-visible:outline-2 focus-visible:outline-[#8C6B3F] ' + (on ? 'border-[#8C6B3F]' : 'border-transparent')}
                >
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  {url ? <img src={url} alt="" className="aspect-square w-full object-cover" /> : <div className="aspect-square bg-paper" />}
                  {on && <span className="absolute right-1 top-1 flex h-5 w-5 items-center justify-center rounded-full bg-[#8C6B3F] text-[11px] font-bold text-white">✓</span>}
                </button>
              )
            })}
          </div>
        )}
      </section>

      {/* Expiry Reminder */}
      <section className="rounded-2xl border border-line bg-white/80 p-5">
        <h3 className="font-fraunces text-xl font-semibold text-ink">Closing reminder</h3>
        <p className="mt-1 text-sm text-ink-soft">
          {expiresAt
            ? 'Automatically emails your client before this gallery closes on ' + new Date(expiresAt).toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' }) + '.'
            : 'Set an auto expiry date under General settings to send an automatic closing reminder.'}
        </p>
        {reminderSentAt && (
          <p className="mt-2 text-xs font-medium text-[#8C6B3F]">
            Reminder sent {new Date(reminderSentAt).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })}
          </p>
        )}
        <div className="mt-4 flex flex-wrap items-center gap-3">
          <label className="flex items-center gap-2 text-sm text-ink">
            <span>Remind</span>
            <input
              type="number"
              min={1}
              max={30}
              value={reminderDays}
              onChange={(e) => setReminderDays(Math.max(1, Number(e.target.value) || 7))}
              className="w-16 rounded-xl border border-line bg-paper px-2 py-1.5 text-center text-sm"
            />
            <span>days before closing</span>
          </label>
          <button type="button" disabled={busy === 'store'} onClick={() => saveStore(storeEnabled, reminderDays)} className={btnGhost}>Save timing</button>
          {expiresAt && (
            <button type="button" disabled={busy === 'expiry'} onClick={sendExpiryReminder} className={btnPrimary}>
              {busy === 'expiry' ? 'Sending…' : 'Send reminder now'}
            </button>
          )}
        </div>
      </section>

      {/* Store */}
      <section className="rounded-2xl border border-line bg-white/80 p-5">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h3 className="font-fraunces text-xl font-semibold text-ink">Print &amp; download store</h3>
            <p className="text-sm text-ink-soft">Clients order right from this gallery. You fulfill prints manually — keep 100% of your workflow.</p>
          </div>
          <button
            type="button"
            disabled={busy === 'store'}
            onClick={() => saveStore(!storeEnabled, reminderDays)}
            className={'whitespace-nowrap rounded-full px-4 py-1.5 text-xs font-semibold ' + (storeEnabled ? 'bg-[#8C6B3F] text-white' : 'border border-line bg-paper text-ink-soft')}
          >
            {storeEnabled ? 'Store On' : 'Store Off'}
          </button>
        </div>

        {!paymentsReady && (
          <div className="mt-4 rounded-xl border border-[#8C6B3F]/40 bg-[#FBF6F0] p-4 text-sm text-[#2A1F24]">
            <p className="font-medium">Card payments aren&apos;t set up yet</p>
            <p className="mt-1 text-xs text-[#6F5E64]">
              {!platformEnabled
                ? 'Enable card payments for your Camrhia platform, then connect your payout account to accept print and download orders online.'
                : 'Connect your Stripe payout account in Money → Overview so buyers can check out right from this gallery.'}
            </p>
            <Link href="/payments" className="mt-2 inline-block text-xs font-semibold text-[#8C6B3F] underline">Go to Payments setup →</Link>
          </div>
        )}

        <div className="mt-4 space-y-2">
          {items.filter((i) => i.enabled).slice(0, 6).map((i) => (
            <div key={i.id} className="flex items-center justify-between rounded-xl bg-paper px-3 py-2 text-sm">
              <span className="text-ink">{i.name}{i.size ? ' · ' + i.size : ''}</span>
              <span className="font-medium text-ink">{fmtWholeDollars(i.price)}</span>
            </div>
          ))}
        </div>

        <div className="mt-4 flex flex-wrap items-center justify-between gap-2">
          <Link href="/galleries/orders" className="text-sm font-medium text-[#8C6B3F] underline">
            Edit prices &amp; view orders ({ordersCount}) →
          </Link>
        </div>
      </section>
    </div>
  )
}
