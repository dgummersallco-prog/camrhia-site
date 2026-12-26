'use client'

import { useState } from 'react'
import { fmtWholeDollars, type StoreItem } from '@/lib/galleryStore'

type Props = {
  open: boolean
  onClose: () => void
  access: string
  items: StoreItem[]
  canPay: boolean
  selectedPhotoId?: string | null
  studio?: string | null
}

export function ShopDrawer({ open, onClose, access, items, canPay, selectedPhotoId, studio }: Props) {
  const [cart, setCart] = useState<Record<string, number>>({})
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [line1, setLine1] = useState('')
  const [city, setCity] = useState('')
  const [stateVal, setStateVal] = useState('')
  const [postal, setPostal] = useState('')
  const [note, setNote] = useState('')
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState<string | null>(null)

  if (!open) return null

  const cartItems = items
    .filter((i) => (cart[i.id] || 0) > 0)
    .map((i) => ({ item: i, qty: cart[i.id] }))
  const total = cartItems.reduce((s, c) => s + c.item.price * c.qty, 0)
  const hasPrint = cartItems.some((c) => c.item.kind === 'print')

  async function checkout() {
    setBusy(true); setErr(null)
    try {
      const res = await fetch('/api/gallery/checkout', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          access,
          buyerName: name,
          buyerEmail: email,
          note,
          shippingAddress: hasPrint ? { line1, city, state: stateVal, postal } : null,
          items: cartItems.map((c) => { const isFull = c.item.id === 'digital-full' || /\b(full|entire|all|whole|complete)\b/i.test(c.item.name || ''); return { itemId: c.item.id, qty: c.qty, photoId: isFull ? undefined : (selectedPhotoId || undefined) } }),
        }),
      })
      const j = await res.json().catch(() => ({}))
      if (!res.ok || !j.url) {
        setErr(j.error || 'Could not start checkout.')
        setBusy(false)
        return
      }
      window.location.href = j.url
    } catch {
      setErr('Could not start checkout. Please try again.')
      setBusy(false)
    }
  }

  const field = 'w-full rounded-xl border border-[#EADFD6] bg-[#FBF6F0] px-3 py-2 text-sm text-[#2A1F24] focus:border-[#8C6B3F] focus-visible:outline-2 focus-visible:outline-[#8C6B3F]'

  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-black/50" onClick={onClose}>
      <div
        role="dialog"
        aria-label="Prints and downloads"
        onClick={(e) => e.stopPropagation()}
        className="flex h-full w-full max-w-md flex-col overflow-y-auto bg-[#FFFCF8] p-6 text-[#2A1F24] shadow-2xl"
      >
        <div className="flex items-start justify-between gap-3">
          <div>
            <h2 className="font-fraunces text-2xl font-semibold">Order prints &amp; downloads</h2>
            <p className="mt-1 text-sm text-[#6F5E64]">
              {studio ? 'Fulfilled directly by ' + studio + '.' : 'Order keepsake prints or full-resolution downloads.'}
            </p>
          </div>
          <button type="button" onClick={onClose} aria-label="Close shop" className="rounded-full px-3 py-1 text-2xl leading-none text-[#6F5E64] hover:text-[#2A1F24]">×</button>
        </div>

        {!canPay && (
          <div className="mt-4 rounded-xl border border-[#8C6B3F]/40 bg-[#FBF6F0] p-3 text-sm text-[#2A1F24]">
            Online checkout isn&apos;t turned on for this gallery yet. Reach out to {studio || 'your photographer'} to place an order.
          </div>
        )}

        <div className="mt-5 space-y-2.5">
          {items.map((it) => {
            const q = cart[it.id] || 0
            return (
              <div key={it.id} className="flex items-center justify-between gap-3 rounded-xl border border-[#EADFD6] bg-[#FBF6F0] p-3">
                <div className="min-w-0">
                  <p className="font-medium text-[#2A1F24]">{it.name}</p>
                  <p className="text-xs text-[#6F5E64]">{it.kind === 'print' ? (it.size || 'Print') : 'Digital download'} · {fmtWholeDollars(it.price)}</p>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setCart((c) => ({ ...c, [it.id]: Math.max(0, (c[it.id] || 0) - 1) }))}
                    className="h-8 w-8 rounded-full border border-[#EADFD6] bg-white text-sm font-semibold"
                  >
                    −
                  </button>
                  <span className="w-5 text-center text-sm font-medium">{q}</span>
                  <button
                    type="button"
                    onClick={() => setCart((c) => ({ ...c, [it.id]: (c[it.id] || 0) + 1 }))}
                    className="h-8 w-8 rounded-full border border-[#EADFD6] bg-white text-sm font-semibold"
                  >
                    +
                  </button>
                </div>
              </div>
            )
          })}
        </div>

        {cartItems.length > 0 && canPay && (
          <div className="mt-5 space-y-3 border-t border-[#EADFD6] pt-4">
            <div className="flex items-center justify-between font-medium">
              <span>Total</span>
              <span className="font-fraunces text-xl">{fmtWholeDollars(total)}</span>
            </div>
            <input value={name} onChange={(e) => setName(e.target.value)} placeholder="Your full name" className={field} />
            <input value={email} onChange={(e) => setEmail(e.target.value)} placeholder="Email address" type="email" className={field} />
            {hasPrint && (
              <>
                <input value={line1} onChange={(e) => setLine1(e.target.value)} placeholder="Shipping street address" className={field} />
                <div className="grid grid-cols-3 gap-2">
                  <input value={city} onChange={(e) => setCity(e.target.value)} placeholder="City" className={field} />
                  <input value={stateVal} onChange={(e) => setStateVal(e.target.value)} placeholder="State" className={field} />
                  <input value={postal} onChange={(e) => setPostal(e.target.value)} placeholder="ZIP" className={field} />
                </div>
              </>
            )}
            <textarea rows={2} value={note} onChange={(e) => setNote(e.target.value)} placeholder="Optional note (e.g. which photos to print)" className={field} />
            {err && <p className="text-sm font-medium text-[#2A1F24] underline">{err}</p>}
            <button
              type="button"
              disabled={busy || !name.trim() || !email.trim()}
              onClick={checkout}
              className="w-full whitespace-nowrap rounded-full bg-[#8C6B3F] px-6 py-3 text-sm font-semibold text-white transition hover:bg-[#7A5C34] disabled:opacity-50"
            >
              {busy ? 'Opening secure checkout…' : 'Checkout ' + fmtWholeDollars(total)}
            </button>
          </div>
        )}
      </div>
    </div>
  )
}
