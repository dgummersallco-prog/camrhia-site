// Single source of truth for Camrhia pricing, fees, commissions, and ad thresholds.

export const PRICE = 55
export const ANNUAL_PRICE = 590
export const STRIPE_FEE_RATE = 0.029
export const STRIPE_FEE_FIXED = 0.3
export const AFFILIATE_RATE = 0.3
export const MASTER_OVERRIDE_RATE = 0.15 // 15% of gross sale ($8.25 on $55)
export const CAC_TARGET = 100
export const CAC_CEILING = 150
export const LIFETIME_CAP_MONTHS = 24
export const PAYOUT_HOLD_DAYS = 30

export const round2 = (n: number): number => Math.round(n * 100) / 100

export function stripeFee(price: number = PRICE): number {
  return round2(price * STRIPE_FEE_RATE + STRIPE_FEE_FIXED)
}

export function affiliateCommission(price: number = PRICE, rate: number = AFFILIATE_RATE): number {
  return round2(price * rate)
}

export function masterOverride(price: number = PRICE, overrideRate: number = MASTER_OVERRIDE_RATE): number {
  return round2(price * overrideRate)
}

/** Net kept per subscriber after Stripe fees (direct signup). */
export function netDirect(price: number = PRICE): number {
  return round2(price - stripeFee(price))
}

/** Net kept per subscriber after Stripe fees and flat 30% affiliate commission. */
export function netAffiliate(price: number = PRICE, affRate: number = AFFILIATE_RATE): number {
  return round2(price - stripeFee(price) - affiliateCommission(price, affRate))
}

/** Net kept per subscriber after Stripe fees, 30% affiliate commission, and 15%-of-gross master override. */
export function netMasterTeam(
  price: number = PRICE,
  affRate: number = AFFILIATE_RATE,
  overrideRate: number = MASTER_OVERRIDE_RATE
): number {
  return round2(price - stripeFee(price) - affiliateCommission(price, affRate) - masterOverride(price, overrideRate))
}

/** Monthly MRR value for a single active subscriber row, falling back to $55/mo or $590/12. */
export function monthlyAmountFromProfile(p: {
  plan_amount_cents?: number | null
  billing_interval?: string | null
}): number {
  const cents = Number(p.plan_amount_cents)
  if (Number.isFinite(cents) && cents > 0) {
    const raw = cents / 100
    return p.billing_interval === 'annual' ? raw / 12 : raw
  }
  return p.billing_interval === 'annual' ? ANNUAL_PRICE / 12 : PRICE
}

export type CacZone = 'green' | 'amber' | 'red'

export function cacZone(cac: number): CacZone {
  if (cac <= CAC_TARGET) return 'green'
  if (cac <= CAC_CEILING) return 'amber'
  return 'red'
}

export function cacToneClass(cac: number): string {
  const z = cacZone(cac)
  if (z === 'green') return 'text-sage'
  if (z === 'amber') return 'text-amber-700'
  return 'text-red-700'
}

export function cacBgClass(cac: number): string {
  const z = cacZone(cac)
  if (z === 'green') return 'bg-sage text-white'
  if (z === 'amber') return 'bg-amber-600 text-white'
  return 'bg-red-700 text-white'
}

export function formatUsd(n: number, decimals?: number): string {
  const abs = Math.abs(n)
  const useDec = decimals !== undefined ? decimals : Number.isInteger(round2(abs)) ? 0 : 2
  const r = useDec === 0 ? Math.round(abs) : round2(abs)
  const sign = n < 0 && r > 0 ? '-' : ''
  return sign + '$' + r.toLocaleString('en-US', {
    minimumFractionDigits: useDec,
    maximumFractionDigits: useDec,
  })
}
