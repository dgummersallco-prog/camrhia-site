import Stripe from 'stripe'
import { createClient } from '@supabase/supabase-js'
import { productForPrice } from '../../../../lib/products'
import { AFFILIATE_RATE, MASTER_OVERRIDE_RATE, PRICE, round2 } from '../../../../lib/economics'
import { sendMetaCapiEvent } from '../../../../lib/metaCapi'

// Force dynamic — this route reads request body and must never be prerendered
export const dynamic = 'force-dynamic'

function adminClient() {
  return createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY!
  )
}

function getInvoiceSubscriptionId(invoice: Stripe.Invoice): string | null {
  const parentSub = invoice.parent?.subscription_details?.subscription
  if (typeof parentSub === 'string') return parentSub
  if (parentSub && typeof parentSub === 'object' && 'id' in parentSub && typeof parentSub.id === 'string') {
    return parentSub.id
  }
  const legacySub = (invoice as unknown as { subscription?: string | { id?: string } | null }).subscription
  if (typeof legacySub === 'string') return legacySub
  if (legacySub && typeof legacySub === 'object' && typeof legacySub.id === 'string') return legacySub.id
  return null
}

function isAddonOnlyInvoice(invoice: Stripe.Invoice): boolean {
  const lines = invoice.lines?.data ?? []
  if (lines.length === 0) return false
  let hasMain = false
  let hasAddon = false
  for (const line of lines) {
    const rawPrice = line.pricing?.price_details?.price
    const priceId =
      typeof rawPrice === 'string'
        ? rawPrice
        : rawPrice && typeof rawPrice === 'object' && 'id' in rawPrice
          ? rawPrice.id
          : (line as unknown as { price?: { id?: string } | null }).price?.id ?? null
    const p = productForPrice(priceId)
    if (p === 'cull' || p === 'retouch') {
      hasAddon = true
    } else {
      hasMain = true
    }
  }
  return hasAddon && !hasMain
}

async function insertCommissionRow(
  supabase: ReturnType<typeof adminClient>,
  row: {
    affiliate_id: string
    referral_id: string
    amount: number
    period: string
    paid_out: boolean
    stripe_invoice_id?: string | null
    kind?: 'direct' | 'override'
    source_affiliate_id?: string | null
  },
  label: string
) {
  const { error } = await supabase.from('commission_ledger').insert(row)
  if (!error) return true
  if (error.code === '23505') {
    // Duplicate invoice retry — already recorded, skip quietly.
    return false
  }
  // Graceful fallback if phase-admin-fixes.sql has not been run yet.
  if (row.stripe_invoice_id && /column|schema cache/i.test(error.message)) {
    const withoutInv = { ...row }
    delete withoutInv.stripe_invoice_id
    const { error: retryErr } = await supabase.from('commission_ledger').insert(withoutInv)
    if (retryErr) {
      if (retryErr.code === '23505') return false
      console.error(`[stripe webhook] ${label} fallback insert error:`, retryErr.message)
      return false
    }
    return true
  }
  console.error(`[stripe webhook] ${label} insert error:`, error.message)
  return false
}

export async function POST(request: Request) {
  // --- 1. Read raw body (required for Stripe signature verification) ---
  const rawBody = Buffer.from(await request.arrayBuffer())

  const sig = request.headers.get('stripe-signature')
  if (!sig) {
    return Response.json({ error: 'Missing stripe-signature header' }, { status: 400 })
  }

  // --- 2. Verify webhook signature ---
  const stripe = new Stripe(process.env.STRIPE_SECRET_KEY!)
  let event: Stripe.Event
  try {
    event = stripe.webhooks.constructEvent(rawBody, sig, process.env.STRIPE_WEBHOOK_SECRET!)
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : 'Signature verification failed'
    console.error('[stripe webhook] signature error:', msg)
    return Response.json({ error: msg }, { status: 400 })
  }

  const supabase = adminClient()

  // --- 3. Handle events ---
  try {
    switch (event.type) {

      // ── Subscription started ────────────────────────────────────────────────
      case 'checkout.session.completed': {
        const session = event.data.object as Stripe.Checkout.Session
        const userId = session.client_reference_id
        const customerId = typeof session.customer === 'string' ? session.customer : null
        const subscriptionId = typeof session.subscription === 'string' ? session.subscription : null

        if (!userId) {
          console.error('[stripe webhook] checkout.session.completed: missing client_reference_id')
          break
        }

        let billingInterval: 'monthly' | 'annual' = 'monthly'
        let planTier: 'solo' | 'studio' = 'solo'
        let planAmountCents: number | null = null
        let addon: 'showcase' | 'retouch' | 'cull' | null = null

        if (subscriptionId) {
          try {
            const sub = await stripe.subscriptions.retrieve(subscriptionId)
            const item = sub.items.data[0]
            const priceId = item?.price?.id
            const stripeInterval = item?.price?.recurring?.interval
            billingInterval = stripeInterval === 'year' ? 'annual' : 'monthly'
            if (typeof item?.price?.unit_amount === 'number') {
              planAmountCents = item.price.unit_amount
            }
            if (priceId === process.env.STRIPE_PRICE_ID_STUDIO || priceId === process.env.STRIPE_PRICE_ID_STUDIO_ANNUAL) {
              planTier = 'studio'
            }

            addon = productForPrice(priceId)
            if (addon) {
              const end = (item as unknown as { current_period_end?: number })?.current_period_end
              const { error: entError } = await supabase.from('entitlements').upsert({
                user_id: userId,
                product: addon,
                status: sub.status,
                stripe_customer_id: customerId,
                stripe_subscription_id: subscriptionId,
                current_period_end: end ? new Date(end * 1000).toISOString() : null,
                updated_at: new Date().toISOString(),
              }, { onConflict: 'user_id,product' })
              if (entError) console.error('[stripe webhook] entitlements upsert error:', entError.message)
            }
          } catch (err: unknown) {
            console.error('[stripe webhook] subscription retrieve error:', err instanceof Error ? err.message : err)
          }
        }

        // Retouch and Cull never touch the profile or the referral. Only Showcase / main plan unlocks the app.
        if (addon === 'retouch' || addon === 'cull') break
        if (addon === 'showcase') {
          const { data: cur } = await supabase.from('profiles').select('plan_tier').eq('id', userId).maybeSingle()
          if (cur?.plan_tier === 'studio') planTier = 'studio'
        }

        const baseProfilePatch = {
          subscription_status: 'active',
          stripe_customer_id: customerId,
          stripe_subscription_id: subscriptionId,
          billing_interval: billingInterval,
          plan_tier: planTier,
        }

        const { error: profileError } = await supabase
          .from('profiles')
          .update(planAmountCents !== null ? { ...baseProfilePatch, plan_amount_cents: planAmountCents } : baseProfilePatch)
          .eq('id', userId)

        if (profileError) {
          if (planAmountCents !== null && /column|schema cache/i.test(profileError.message)) {
            const { error: retryErr } = await supabase.from('profiles').update(baseProfilePatch).eq('id', userId)
            if (retryErr) console.error('[stripe webhook] profiles fallback update error:', retryErr.message)
          } else {
            console.error('[stripe webhook] profiles update error (checkout.session.completed):', profileError.message)
          }
        }

        // Activate pending referral with flat 30% from the first referral,
        // unless the affiliate has an explicit custom commission_rate override.
        const { data: pendingReferral } = await supabase
          .from('referrals')
          .select('id, affiliate_id')
          .eq('referred_user_id', userId)
          .eq('status', 'trial')
          .maybeSingle()

        if (pendingReferral) {
          const { data: affRow } = await supabase
            .from('affiliates')
            .select('commission_rate')
            .eq('id', pendingReferral.affiliate_id)
            .maybeSingle()
          const commissionRate = affRow?.commission_rate != null ? Number(affRow.commission_rate) : AFFILIATE_RATE

          const { error: referralActivateError } = await supabase
            .from('referrals')
            .update({ status: 'active', commission_rate: commissionRate })
            .eq('id', pendingReferral.id)

          if (referralActivateError) {
            console.error('[stripe webhook] referral activate error:', referralActivateError.message)
          }
        }
        break
      }

      // ── Every successful payment (first + all renewals) ─────────────────────
      case 'invoice.paid': {
        const invoice = event.data.object as Stripe.Invoice
        const customerId = typeof invoice.customer === 'string' ? invoice.customer : null

        if (!customerId) break
        if (!invoice.amount_paid || invoice.amount_paid <= 0) break

        // Only pay commissions on recurring subscription invoices, not one-off charges or add-on-only invoices.
        if (!getInvoiceSubscriptionId(invoice)) break
        if (isAddonOnlyInvoice(invoice)) break

        // Find the photographer by their Stripe customer ID
        const { data: profile } = await supabase
          .from('profiles')
          .select('id, email, first_name, last_name')
          .eq('stripe_customer_id', customerId)
          .maybeSingle()

        if (!profile) break

        // Fire server-side Meta Conversions API Subscribe event on the first paid invoice.
        if (invoice.billing_reason === 'subscription_create') {
          const paidUsd = round2(invoice.amount_paid / 100)
          void sendMetaCapiEvent({
            eventName: 'Subscribe',
            eventId: `sub_${invoice.id}`,
            eventSourceUrl: 'https://camrhia.com/billing',
            email: profile.email ?? invoice.customer_email ?? null,
            firstName: profile.first_name ?? null,
            lastName: profile.last_name ?? null,
            value: paidUsd > 0 ? paidUsd : PRICE,
            currency: 'USD',
          })
        }

        // Look for an active referral — if none, this photographer wasn't referred
        const { data: referral } = await supabase
          .from('referrals')
          .select('id, affiliate_id, commission_rate')
          .eq('referred_user_id', profile.id)
          .eq('status', 'active')
          .maybeSingle()

        if (!referral) break

        // Flat 30% default from the first referral; keep explicit custom rate if set.
        const rate = referral.commission_rate != null ? Number(referral.commission_rate) : AFFILIATE_RATE
        const commission = round2((invoice.amount_paid / 100) * rate)

        // Period in UTC: YYYY-MM-01 from the invoice billing period start (Unix timestamp)
        const periodDate = new Date((invoice.period_start ?? 0) * 1000)
        const period = `${periodDate.getUTCFullYear()}-${String(periodDate.getUTCMonth() + 1).padStart(2, '0')}-01`

        await insertCommissionRow(
          supabase,
          {
            affiliate_id: referral.affiliate_id,
            referral_id: referral.id,
            amount: commission,
            period,
            paid_out: false,
            stripe_invoice_id: invoice.id,
            kind: 'direct',
          },
          'commission_ledger'
        )

        // Master override: 15% of the gross sale ($8.25 on $55), honoring explicit custom override_rate.
        const { data: recruiter } = await supabase
          .from('affiliates')
          .select('parent_affiliate_id')
          .eq('id', referral.affiliate_id)
          .maybeSingle()

        if (recruiter?.parent_affiliate_id) {
          const { data: master } = await supabase
            .from('affiliates')
            .select('id, is_master, override_rate')
            .eq('id', recruiter.parent_affiliate_id)
            .maybeSingle()

          if (master?.is_master) {
            const overrideRate =
              master.override_rate != null && Number(master.override_rate) > 0
                ? Number(master.override_rate)
                : MASTER_OVERRIDE_RATE
            const overrideAmount = round2((invoice.amount_paid / 100) * overrideRate)
            await insertCommissionRow(
              supabase,
              {
                affiliate_id: master.id,
                referral_id: referral.id,
                amount: overrideAmount,
                period,
                paid_out: false,
                stripe_invoice_id: invoice.id,
                kind: 'override',
                source_affiliate_id: referral.affiliate_id,
              },
              'override'
            )
          }
        }
        break
      }

      // ── Payment went past-due or canceled ──────────────────────────────────
      case 'customer.subscription.updated': {
        const subscription = event.data.object as Stripe.Subscription
        const item = subscription.items.data[0]

        {
          const end = (item as unknown as { current_period_end?: number })?.current_period_end
          await supabase.from('entitlements').update({
            status: subscription.status,
            current_period_end: end ? new Date(end * 1000).toISOString() : null,
            updated_at: new Date().toISOString(),
          }).eq('stripe_subscription_id', subscription.id)
        }

        if (subscription.status === 'past_due' || subscription.status === 'canceled') {
          const { error } = await supabase
            .from('profiles')
            .update({ subscription_status: 'inactive' })
            .eq('stripe_subscription_id', subscription.id)

          if (error) {
            console.error('[stripe webhook] profiles update error (subscription.updated):', error.message)
          }
        }

        // Sync plan amount & legacy plan_tier if present.
        const currentPriceId = item?.price?.id
        const addon = productForPrice(currentPriceId)
        const newInterval = item?.price?.recurring?.interval === 'year' ? 'annual' : 'monthly'
        const unitAmount = typeof item?.price?.unit_amount === 'number' ? item.price.unit_amount : null
        let newPlanTier: 'solo' | 'studio' | null = null
        if (currentPriceId === process.env.STRIPE_PRICE_ID_STUDIO || currentPriceId === process.env.STRIPE_PRICE_ID_STUDIO_ANNUAL) {
          newPlanTier = 'studio'
        } else if (currentPriceId === process.env.STRIPE_PRICE_ID || currentPriceId === process.env.STRIPE_PRICE_ID_ANNUAL) {
          newPlanTier = 'solo'
        }

        if (addon !== 'cull' && addon !== 'retouch' && (newPlanTier || unitAmount !== null)) {
          const basePatch: Record<string, unknown> = { billing_interval: newInterval }
          if (newPlanTier) basePatch.plan_tier = newPlanTier
          const fullPatch = unitAmount !== null ? { ...basePatch, plan_amount_cents: unitAmount } : basePatch

          const { error: planError } = await supabase
            .from('profiles')
            .update(fullPatch)
            .eq('stripe_subscription_id', subscription.id)

          if (planError) {
            if (unitAmount !== null && /column|schema cache/i.test(planError.message)) {
              const { error: retryErr } = await supabase
                .from('profiles')
                .update(basePatch)
                .eq('stripe_subscription_id', subscription.id)
              if (retryErr) console.error('[stripe webhook] plan_tier fallback sync error:', retryErr.message)
            } else {
              console.error('[stripe webhook] plan_tier sync error (subscription.updated):', planError.message)
            }
          }
        }
        break
      }

      // ── Subscription fully canceled ─────────────────────────────────────────
      case 'customer.subscription.deleted': {
        const subscription = event.data.object as Stripe.Subscription

        await supabase.from('entitlements').update({
          status: 'canceled',
          updated_at: new Date().toISOString(),
        }).eq('stripe_subscription_id', subscription.id)

        // Fetch profile first — needed for churn log and referral churn
        const { data: profile } = await supabase
          .from('profiles')
          .select('id, email')
          .eq('stripe_subscription_id', subscription.id)
          .single()

        // Churn log — failure is non-blocking
        if (profile) {
          const { error: churnError } = await supabase
            .from('churn_log')
            .insert({
              user_id: profile.id,
              email: profile.email ?? null,
              reason: subscription.cancellation_details?.reason ?? null,
              feedback: subscription.cancellation_details?.feedback ?? null,
            })
          if (churnError) {
            console.error('[stripe webhook] churn_log insert error:', churnError.message)
          }

          // Mark the referral churned so future invoice.paid events stop generating commissions
          const { error: referralChurnError } = await supabase
            .from('referrals')
            .update({ status: 'churned' })
            .eq('referred_user_id', profile.id)
            .eq('status', 'active')
          if (referralChurnError) {
            console.error('[stripe webhook] referral churn update error:', referralChurnError.message)
          }
        }

        const { error } = await supabase
          .from('profiles')
          .update({ subscription_status: 'inactive' })
          .eq('stripe_subscription_id', subscription.id)

        if (error) {
          console.error('[stripe webhook] profiles update error (subscription.deleted):', error.message)
        }
        break
      }

      default:
        // Unhandled event type — ignore, return 200 so Stripe doesn't retry
        break
    }
  } catch (err: unknown) {
    console.error('[stripe webhook] handler error:', err)
    // Return 200 anyway — returning 5xx causes Stripe to retry, which we don't want
    // for errors that aren't transient (e.g. malformed data)
  }

  return Response.json({ received: true })
}
