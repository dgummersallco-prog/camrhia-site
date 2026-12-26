'use client'

import { useCallback, useEffect, useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { supabase } from '@/lib/supabase'
import { DashboardHeader } from '@/app/components/DashboardHeader'
import { PageHeader } from '@/app/components/PageHeader'
import { GallerySectionTabs } from '@/app/components/GallerySectionTabs'
import { DEFAULT_STORE_ITEMS, fmtWholeDollars, type StoreItem } from '@/lib/galleryStore'

type Order = {
  id: string
  gallery_id: string
  buyer_name: string
  buyer_email: string
  items: { name: string; kind: string; size?: string; qty: number; priceDollars: number; photoId?: string }[]
  total_cents: number
  status: 'pending' | 'paid' | 'fulfilled' | 'canceled'
  shipping_address?: { line1?: string; city?: string; state?: string; postal?: string } | null
  note?: string | null
  downloads_sent_at?: string | null
  download_expires_at?: string | null
  created_at: string
  galleries?: { title: string } | null
}

const btnPrimary = 'whitespace-nowrap rounded-full bg-[#8C6B3F] px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-[#7A5C34] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#8C6B3F] disabled:opacity-50'
const btnGhost = 'whitespace-nowrap rounded-full border border-[#EADFD6] bg-[#FFFCF8] px-4 py-2 text-xs font-medium text-[#2A1F24] transition hover:border-[#8C6B3F] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#8C6B3F] disabled:opacity-50'
const inputCls = 'w-full rounded-xl border border-[#EADFD6] bg-[#FBF6F0] px-3 py-2 text-sm text-[#2A1F24] focus:border-[#8C6B3F] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#8C6B3F]'

export default function GalleryOrdersPage() {
  const router = useRouter()
  const [orders, setOrders] = useState<Order[]>([])
  const [items, setItems] = useState<StoreItem[]>(DEFAULT_STORE_ITEMS)
  const [payments, setPayments] = useState({ platformEnabled: false, connected: false, ready: false })
  const [needsMigration, setNeedsMigration] = useState(false)
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [resendingId, setResendingId] = useState<string | null>(null)
  const [msg, setMsg] = useState<string | null>(null)
  const [err, setErr] = useState<string | null>(null)

  const load = useCallback(async () => {
    const sb = supabase
    if (!sb) return
    const { data: sess } = await sb.auth.getSession()
    if (!sess.session) { router.replace('/login?next=/galleries/orders'); return }
    const res = await fetch('/api/gallery/store', {
      headers: { Authorization: 'Bearer ' + sess.session.access_token },
      cache: 'no-store',
    })
    const j = await res.json().catch(() => ({}))
    if (!res.ok) { setErr(j.error || 'Could not load store.'); setLoading(false); return }
    setNeedsMigration(!!j.needsMigration)
    setOrders(j.orders ?? [])
    setItems(j.defaultItems ?? DEFAULT_STORE_ITEMS)
    if (j.payments) setPayments(j.payments)
    setLoading(false)
  }, [router])

  useEffect(() => { load() }, [load])

  async function savePrices() {
    setSaving(true); setMsg(null); setErr(null)
    const { data: sess } = await supabase!.auth.getSession()
    const res = await fetch('/api/gallery/store', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + (sess.session?.access_token ?? '') },
      body: JSON.stringify({ action: 'save_default_prices', items }),
    })
    const j = await res.json().catch(() => ({}))
    setSaving(false)
    if (!res.ok) { setErr(j.error || 'Could not save prices.'); return }
    setMsg('Default price list saved.')
  }

  async function setStatus(orderId: string, status: 'fulfilled' | 'canceled' | 'paid') {
    const { data: sess } = await supabase!.auth.getSession()
    const res = await fetch('/api/gallery/store', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + (sess.session?.access_token ?? '') },
      body: JSON.stringify({ action: 'update_order', orderId, status }),
    })
    if (res.ok) setOrders((prev) => prev.map((o) => (o.id === orderId ? { ...o, status } : o)))
  }

  async function resendDownloads(order: Order) {
    setResendingId(order.id); setMsg(null); setErr(null)
    const { data: sess } = await supabase!.auth.getSession()
    const res = await fetch('/api/gallery/store', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + (sess.session?.access_token ?? '') },
      body: JSON.stringify({ action: 'resend_downloads', orderId: order.id }),
    })
    const j = await res.json().catch(() => ({}))
    setResendingId(null)
    if (!res.ok) {
      setErr(j.error || 'Could not resend download links.')
      return
    }
    setOrders((prev) =>
      prev.map((o) =>
        o.id === order.id
          ? {
              ...o,
              status: (j.status as Order['status']) || o.status,
              downloads_sent_at: j.sentAt || new Date().toISOString(),
              download_expires_at: j.expiresAt || o.download_expires_at,
            }
          : o,
      ),
    )
    setMsg('Download links sent to ' + order.buyer_email + '.')
  }

  function addItem() {
    setItems((prev) => [
      ...prev,
      { id: 'custom-' + Date.now(), name: 'New print size', kind: 'print', size: '', price: 35, description: '', enabled: true },
    ])
  }

  return (
    <div className="min-h-[100svh] overflow-x-clip bg-[#FBF6F0]">
      <DashboardHeader active="galleries" />
      <main className="mx-auto w-full max-w-6xl px-6 py-8">
        <GallerySectionTabs />
        <PageHeader eyebrow="Galleries" title="Gallery orders &amp; pricing" sub="Turn every delivered gallery into extra income with prints and digital downloads. You fulfill print orders your way — no lab lock-in." />

        {needsMigration && (
          <div className="mb-6 rounded-2xl border border-[#8C6B3F]/40 bg-[#FFFCF8] p-4 text-sm text-[#2A1F24]">
            Run <code className="rounded bg-[#FBF6F0] px-1.5 py-0.5 font-mono text-xs [font-variant-numeric:slashed-zero]">phase-workflows.sql</code> in the Supabase SQL Editor to turn on gallery orders and custom price lists.
          </div>
        )}

        {!payments.ready && (
          <div className="mb-6 rounded-2xl border border-[#8C6B3F]/40 bg-[#FFFCF8] p-5">
            <h2 className="font-fraunces text-lg font-semibold text-[#2A1F24]">Turn on card payments to accept gallery orders</h2>
            <p className="mt-1 text-sm text-[#6F5E64]">
              {!payments.platformEnabled
                ? 'Online card payments are currently turned off on your Camrhia platform settings. Once enabled, clients can pay directly from any gallery with sales turned on.'
                : 'Connect your payout account in Money → Overview to accept print and digital download payments right inside your galleries.'}
            </p>
            <Link href="/payments" className="mt-3 inline-flex whitespace-nowrap rounded-full bg-[#8C6B3F] px-5 py-2 text-sm font-semibold text-white transition hover:bg-[#7A5C34]">
              Set up payments
            </Link>
          </div>
        )}

        {err && <div className="mb-4 rounded-xl border border-[#8C6B3F]/40 bg-[#FFFCF8] px-4 py-3 text-sm text-[#2A1F24]">{err}</div>}
        {msg && <div className="mb-4 rounded-xl border border-[#5E7F5A]/40 bg-[#FFFCF8] px-4 py-3 text-sm text-[#2A1F24]">{msg}</div>}

        <section className="mb-8 rounded-2xl border border-[#EADFD6] bg-[#FFFCF8] p-5">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="font-fraunces text-xl font-semibold text-[#2A1F24]">Client orders</h2>
              <p className="text-sm text-[#6F5E64]">Digital downloads email automatically when paid. Print orders stay here so you can fulfill them manually and mark them complete.</p>
            </div>
          </div>

          {loading ? (
            <p className="py-6 text-center text-sm text-[#6F5E64]">Loading orders…</p>
          ) : orders.length === 0 ? (
            <p className="rounded-xl border border-dashed border-[#EADFD6] py-8 text-center text-sm text-[#6F5E64]">
              No gallery orders yet. Open any gallery’s Settings → Store to turn on prints &amp; downloads.
            </p>
          ) : (
            <div className="space-y-3">
              {orders.map((o) => {
                const hasDigital = (o.items ?? []).some((it) => it.kind === 'digital')
                const hasPrint = (o.items ?? []).some((it) => it.kind !== 'digital')
                const canResend = hasDigital && (o.status === 'paid' || o.status === 'fulfilled')
                return (
                <article key={o.id} className="rounded-xl border border-[#EADFD6] bg-[#FBF6F0] p-4">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div>
                      <p className="font-medium text-[#2A1F24]">{o.buyer_name} <span className="font-normal text-[#6F5E64]">({o.buyer_email})</span></p>
                      <p className="text-xs text-[#6F5E64]">
                        {o.galleries?.title || 'Gallery'} · {new Date(o.created_at).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })}
                      </p>
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="font-fraunces text-lg font-semibold text-[#2A1F24]">{fmtWholeDollars(o.total_cents / 100)}</span>
                      <span className="rounded-full bg-[#EADFD6] px-2.5 py-0.5 text-xs font-medium capitalize text-[#2A1F24]">{o.status}</span>
                    </div>
                  </div>
                  <ul className="mt-3 space-y-1 text-sm text-[#2A1F24]">
                    {(o.items ?? []).map((it, idx) => (
                      <li key={idx}>
                        {it.qty}× {it.name}{it.size ? ' (' + it.size + ')' : ''} — {fmtWholeDollars(it.priceDollars * it.qty)}
                      </li>
                    ))}
                  </ul>
                  {o.shipping_address?.line1 && (
                    <p className="mt-2 text-xs text-[#6F5E64]">
                      Ship to: {o.shipping_address.line1}, {o.shipping_address.city}, {o.shipping_address.state} {o.shipping_address.postal}
                    </p>
                  )}
                  {o.note && <p className="mt-1 text-xs text-[#6F5E64]">Note: {o.note}</p>}
                  {hasDigital && (o.status === 'paid' || o.status === 'fulfilled') && (
                    <p className="mt-2 text-xs text-[#6F5E64]">
                      {o.downloads_sent_at
                        ? `Digital downloads sent ${new Date(o.downloads_sent_at).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })}${o.download_expires_at ? ' · links expire ' + new Date(o.download_expires_at).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' }) : ''}`
                        : 'Digital downloads have not been sent yet.'}
                      {hasPrint ? ' · Print items need manual fulfillment.' : ''}
                    </p>
                  )}
                  <div className="mt-3 flex flex-wrap gap-2">
                    {canResend && (
                      <button
                        type="button"
                        disabled={resendingId === o.id}
                        onClick={() => resendDownloads(o)}
                        className={btnGhost}
                      >
                        {resendingId === o.id ? 'Sending…' : 'Resend download links'}
                      </button>
                    )}
                    {o.status !== 'fulfilled' && o.status !== 'canceled' && (
                      <button type="button" onClick={() => setStatus(o.id, 'fulfilled')} className={btnGhost}>Mark fulfilled</button>
                    )}
                    {o.status !== 'canceled' && o.status !== 'fulfilled' && (
                      <button type="button" onClick={() => setStatus(o.id, 'canceled')} className={btnGhost}>Cancel</button>
                    )}
                  </div>
                </article>
                )
              })}
            </div>
          )}
        </section>

        <section className="rounded-2xl border border-[#EADFD6] bg-[#FFFCF8] p-5">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="font-fraunces text-xl font-semibold text-[#2A1F24]">Default price list</h2>
              <p className="text-sm text-[#6F5E64]">Whole-dollar prices used automatically on every gallery with sales enabled.</p>
            </div>
            <div className="flex flex-wrap gap-2">
              <button type="button" onClick={addItem} className={btnGhost}>Add item</button>
              <button type="button" onClick={savePrices} disabled={saving} className={btnPrimary}>{saving ? 'Saving…' : 'Save prices'}</button>
            </div>
          </div>

          <div className="space-y-3">
            {items.map((it, idx) => (
              <div key={it.id} className="grid grid-cols-1 items-center gap-3 rounded-xl border border-[#EADFD6] bg-[#FBF6F0] p-3 sm:grid-cols-12">
                <div className="sm:col-span-4">
                  <input
                    value={it.name}
                    onChange={(e) => setItems((prev) => prev.map((x, i) => (i === idx ? { ...x, name: e.target.value } : x)))}
                    placeholder="Item name"
                    className={inputCls}
                  />
                </div>
                <div className="sm:col-span-2">
                  <select
                    value={it.kind}
                    onChange={(e) => setItems((prev) => prev.map((x, i) => (i === idx ? { ...x, kind: e.target.value === 'digital' ? 'digital' : 'print' } : x)))}
                    className={inputCls}
                  >
                    <option value="print">Print</option>
                    <option value="digital">Digital</option>
                  </select>
                </div>
                <div className="sm:col-span-2">
                  <input
                    value={it.size ?? ''}
                    onChange={(e) => setItems((prev) => prev.map((x, i) => (i === idx ? { ...x, size: e.target.value } : x)))}
                    placeholder="Size"
                    className={inputCls}
                  />
                </div>
                <div className="sm:col-span-2">
                  <input
                    type="number"
                    min={1}
                    step={1}
                    value={it.price}
                    onChange={(e) => setItems((prev) => prev.map((x, i) => (i === idx ? { ...x, price: Math.max(0, Math.round(Number(e.target.value) || 0)) } : x)))}
                    aria-label="Price in whole dollars"
                    className={inputCls}
                  />
                </div>
                <div className="flex items-center justify-end gap-2 sm:col-span-2">
                  <button
                    type="button"
                    onClick={() => setItems((prev) => prev.map((x, i) => (i === idx ? { ...x, enabled: !x.enabled } : x)))}
                    className={'whitespace-nowrap rounded-full px-3 py-1.5 text-xs font-semibold ' + (it.enabled ? 'bg-[#8C6B3F] text-white' : 'border border-[#EADFD6] bg-white text-[#6F5E64]')}
                  >
                    {it.enabled ? 'On' : 'Off'}
                  </button>
                  <button
                    type="button"
                    onClick={() => setItems((prev) => prev.filter((_, i) => i !== idx))}
                    className="whitespace-nowrap rounded-full px-2 py-1 text-xs text-[#6F5E64] hover:text-[#2A1F24]"
                  >
                    Remove
                  </button>
                </div>
              </div>
            ))}
          </div>
        </section>
      </main>
    </div>
  )
}
