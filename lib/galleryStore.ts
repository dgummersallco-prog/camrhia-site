export type StoreItem = {
  id: string
  name: string
  kind: 'print' | 'digital'
  size?: string
  price: number // whole dollars
  description?: string
  enabled: boolean
}

export const DEFAULT_STORE_ITEMS: StoreItem[] = [
  { id: 'print-5x7', name: '5×7 Print', kind: 'print', size: '5×7 in', price: 15, description: 'Museum-quality matte print', enabled: true },
  { id: 'print-8x10', name: '8×10 Print', kind: 'print', size: '8×10 in', price: 28, description: 'Classic frame-ready matte print', enabled: true },
  { id: 'print-11x14', name: '11×14 Print', kind: 'print', size: '11×14 in', price: 48, description: 'Statement wall print', enabled: true },
  { id: 'print-16x20', name: '16×20 Print', kind: 'print', size: '16×20 in', price: 85, description: 'Large heirloom wall print', enabled: true },
  { id: 'digital-single', name: 'Single digital download', kind: 'digital', price: 25, description: 'Full-resolution photo download', enabled: true },
  { id: 'digital-full', name: 'Full gallery download', kind: 'digital', price: 195, description: 'Every photo in full resolution', enabled: true },
]

export function wholeDollars(n: unknown, fallback = 0): number {
  const num = Number(n)
  if (!Number.isFinite(num) || num < 0) return fallback
  return Math.max(0, Math.round(num))
}

export function normalizeStoreItems(raw: unknown): StoreItem[] {
  if (!Array.isArray(raw) || raw.length === 0) return DEFAULT_STORE_ITEMS
  const clean = raw
    .map((x: any, idx): StoreItem | null => {
      if (!x || typeof x !== 'object') return null
      const name = String(x.name ?? '').trim().slice(0, 80)
      if (!name) return null
      return {
        id: String(x.id || 'item-' + idx).replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 40) || 'item-' + idx,
        name,
        kind: x.kind === 'digital' ? 'digital' : 'print',
        size: x.size ? String(x.size).trim().slice(0, 40) : undefined,
        price: wholeDollars(x.price, 0),
        description: x.description ? String(x.description).trim().slice(0, 140) : undefined,
        enabled: x.enabled !== false,
      }
    })
    .filter((x): x is StoreItem => x !== null)
  return clean.length > 0 ? clean : DEFAULT_STORE_ITEMS
}

export function fmtWholeDollars(amount: number): string {
  return '$' + wholeDollars(amount, 0).toLocaleString('en-US')
}

export function expiryUrgencyText(expiresAt: string | null | undefined): { label: string; urgent: boolean; daysLeft: number } | null {
  if (!expiresAt) return null
  const ms = Date.parse(expiresAt) - Date.now()
  if (!Number.isFinite(ms)) return null
  const daysLeft = Math.ceil(ms / 86400000)
  if (daysLeft <= 0) return { label: 'This gallery has closed', urgent: true, daysLeft: 0 }
  if (daysLeft === 1) return { label: 'Final day — gallery closes tomorrow. Save your favorites now.', urgent: true, daysLeft }
  if (daysLeft <= 7) return { label: `Closing in ${daysLeft} days — download your photos before this gallery expires.`, urgent: true, daysLeft }
  if (daysLeft <= 14) return { label: `Available for ${daysLeft} more days — save your favorites soon.`, urgent: true, daysLeft }
  const dateLabel = new Date(expiresAt).toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' })
  return { label: `Gallery open through ${dateLabel}`, urgent: false, daysLeft }
}
