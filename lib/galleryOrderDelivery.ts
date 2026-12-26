import { randomBytes } from 'crypto'
import { sendDirectEmail } from '@/lib/sendClientEmail'
import { isMissingSchemaError } from '@/lib/workflowEngine'

export const DOWNLOAD_EXPIRY_DAYS = 30
const DAY_MS = 86400000
const ORIGIN = 'https://camrhia.com'

export type GalleryOrderItem = {
  itemId?: string
  name?: string
  kind?: string
  size?: string
  photoId?: string
  qty?: number
  priceDollars?: number
}

export function isDigitalItem(item: GalleryOrderItem | null | undefined): boolean {
  return !!item && item.kind === 'digital'
}

export function isPrintItem(item: GalleryOrderItem | null | undefined): boolean {
  return !!item && item.kind !== 'digital'
}

export function isFullGalleryItem(item: GalleryOrderItem | null | undefined): boolean {
  if (!isDigitalItem(item)) return false
  const id = String(item?.itemId ?? '').toLowerCase()
  const name = String(item?.name ?? '').toLowerCase()
  if (id === 'digital-full') return true
  if (/\b(full|entire|all|whole|complete)\b/.test(name) || /\b(full|entire|all)\b/.test(id)) return true
  if (!item?.photoId) return true
  return false
}

export function orderHasDigitalItems(items: unknown): boolean {
  return Array.isArray(items) && items.some((it) => isDigitalItem(it as GalleryOrderItem))
}

export function orderHasPrintItems(items: unknown): boolean {
  return Array.isArray(items) && items.some((it) => isPrintItem(it as GalleryOrderItem))
}

export function resolveDigitalScope(items: unknown): {
  hasDigital: boolean
  isFullGallery: boolean
  photoIds: string[]
  digitalItems: GalleryOrderItem[]
  printItems: GalleryOrderItem[]
} {
  const list = (Array.isArray(items) ? items : []) as GalleryOrderItem[]
  const digitalItems = list.filter(isDigitalItem)
  const printItems = list.filter(isPrintItem)
  const isFullGallery = digitalItems.some(isFullGalleryItem)
  const photoIds = Array.from(
    new Set(
      digitalItems
        .filter((it) => !isFullGalleryItem(it) && !!it.photoId)
        .map((it) => String(it.photoId).trim())
        .filter(Boolean),
    ),
  )
  return {
    hasDigital: digitalItems.length > 0,
    isFullGallery,
    photoIds,
    digitalItems,
    printItems,
  }
}

export function summarizeDigitalItems(items: GalleryOrderItem[]): string {
  if (!items.length) return 'digital downloads'
  return items
    .map((it) => {
      const q = Math.max(1, Number(it.qty) || 1)
      const label = String(it.name || 'Digital download').trim()
      return q > 1 ? `${q}× ${label}` : label
    })
    .join(', ')
}

export async function deliverGalleryOrderDownloads(
  db: any,
  opts: { orderId: string; isResend?: boolean; ownerId?: string },
): Promise<{
  ok: boolean
  sent: boolean
  reason?: string
  downloadUrl?: string
  expiresAt?: string
  digitalSummary?: string
  hasPrint?: boolean
  status?: string
  notified?: boolean
}> {
  const { data: order, error: ordErr } = await db
    .from('gallery_orders')
    .select('id, owner_id, gallery_id, wedding_id, buyer_name, buyer_email, items, total_cents, status')
    .eq('id', opts.orderId)
    .maybeSingle()

  if (ordErr || !order) {
    return { ok: false, sent: false, reason: 'Order not found.' }
  }
  if (opts.ownerId && order.owner_id !== opts.ownerId) {
    return { ok: false, sent: false, reason: 'Not allowed.' }
  }
  if (order.status !== 'paid' && order.status !== 'fulfilled') {
    return { ok: false, sent: false, reason: 'Downloads can only be sent for paid orders.' }
  }

  const scope = resolveDigitalScope(order.items)
  if (!scope.hasDigital) {
    return { ok: false, sent: false, reason: 'This order does not include digital items.' }
  }

  // Reuse existing token when still valid, otherwise issue a fresh one.
  let token = ''
  let expiresAt = new Date(Date.now() + DOWNLOAD_EXPIRY_DAYS * DAY_MS).toISOString()
  let schemaMissing = false

  try {
    const { data: tokRow, error: tokErr } = await db
      .from('gallery_orders')
      .select('download_token, download_expires_at')
      .eq('id', order.id)
      .maybeSingle()
    if (tokErr && isMissingSchemaError(tokErr)) {
      schemaMissing = true
    } else if (tokRow?.download_token && tokRow?.download_expires_at && Date.parse(tokRow.download_expires_at) > Date.now() + DAY_MS) {
      token = String(tokRow.download_token)
      expiresAt = new Date(Date.now() + DOWNLOAD_EXPIRY_DAYS * DAY_MS).toISOString()
    }
  } catch (e) {
    if (isMissingSchemaError(e)) schemaMissing = true
  }

  if (schemaMissing) {
    return {
      ok: false,
      sent: false,
      reason: 'Run the updated phase-workflows.sql in the Supabase SQL Editor to enable automatic digital download links.',
    }
  }

  if (!token) token = randomBytes(24).toString('hex')

  const { error: saveTokErr } = await db
    .from('gallery_orders')
    .update({ download_token: token, download_expires_at: expiresAt })
    .eq('id', order.id)
  if (saveTokErr) {
    if (isMissingSchemaError(saveTokErr)) {
      return {
        ok: false,
        sent: false,
        reason: 'Run the updated phase-workflows.sql in the Supabase SQL Editor to enable automatic digital download links.',
      }
    }
    return { ok: false, sent: false, reason: 'Could not save download link.' }
  }

  const [profR, galR] = await Promise.all([
    db.from('profiles').select('studio_name, display_name, email_design').eq('id', order.owner_id).maybeSingle(),
    db.from('galleries').select('title').eq('id', order.gallery_id).maybeSingle(),
  ])
  const prof: any = profR.data
  const galTitle = String(galR.data?.title || 'your gallery')
  const studio = String(prof?.studio_name || prof?.display_name || 'Your photographer')
  const photographer = String(prof?.display_name || studio)
  const first = String(order.buyer_name || '').trim().split(/\s+/)[0] || 'there'
  const expDateStr = new Date(expiresAt).toLocaleDateString('en-US', {
    month: 'long',
    day: 'numeric',
    year: 'numeric',
  })

  const pageUrl = `${ORIGIN}/g/order/${token}`
  const singleDirect = !scope.isFullGallery && scope.photoIds.length === 1
    ? `${ORIGIN}/api/gallery/order-download/${token}?photo=${encodeURIComponent(scope.photoIds[0])}`
    : null
  const primaryLink = singleDirect || pageUrl
  const digitalSummary = summarizeDigitalItems(scope.digitalItems)
  const hasPrint = scope.printItems.length > 0

  const lines: string[] = [
    opts.isResend
      ? `Hi ${first},\n\nHere is a fresh copy of your digital download link from "${galTitle}" by ${studio}.`
      : `Hi ${first},\n\nThank you for your order from "${galTitle}" by ${studio}! Your full-resolution digital download is ready right now.`,
    `Included: ${digitalSummary}.`,
  ]
  if (!scope.isFullGallery && scope.photoIds.length > 1) {
    const extraLinks = scope.photoIds.map(
      (pid, idx) => `Photo ${idx + 1}: ${ORIGIN}/api/gallery/order-download/${token}?photo=${encodeURIComponent(pid)}`,
    )
    lines.push('Direct photo links:\n' + extraLinks.join('\n'))
  }
  lines.push(`Save your photos before ${expDateStr} — your link expires after ${DOWNLOAD_EXPIRY_DAYS} days.`)
  if (hasPrint) {
    lines.push('Your print items are being prepared separately by your photographer and will be fulfilled soon.')
  }
  lines.push(`Warmly,\n${photographer}`)

  const subject = opts.isResend
    ? `Your download link for "${galTitle}"`
    : `Your digital download from "${galTitle}" is ready!`
  const buttonLabel = singleDirect ? 'Download my photo' : scope.isFullGallery ? 'Download my gallery' : 'Open my downloads'

  const emailRes = await sendDirectEmail({
    to: order.buyer_email,
    studio,
    subject,
    bodyText: lines.join('\n\n'),
    buttonLabel,
    link: primaryLink,
    design: prof?.email_design ?? null,
    replyTo: order.wedding_id ? 's-' + order.wedding_id + '@reply.camrhia.com' : undefined,
  })

  if (!emailRes.sent) {
    let notified = false
    if (!opts.isResend) {
      try {
        const amt = '$' + Math.round(Number(order.total_cents) / 100).toLocaleString('en-US')
        await db.from('notifications').insert({
          user_id: order.owner_id,
          type: 'payment',
          title: 'Gallery order paid — resend downloads',
          body: `${order.buyer_name} paid ${amt} for ${digitalSummary}, but the download email could not be sent (${emailRes.reason || 'email error'}). Open Gallery orders to resend links.`,
          wedding_id: order.wedding_id ?? null,
        })
        notified = true
      } catch { /* ignore */ }
    }
    return {
      ok: false,
      notified,
      sent: false,
      reason: emailRes.reason || 'Could not send download email.',
      downloadUrl: pageUrl,
      expiresAt,
      digitalSummary,
      hasPrint,
      status: order.status,
    }
  }

  const nowIso = new Date().toISOString()
  // Digital-only orders auto-mark fulfilled; mixed orders (with prints) stay paid for manual print fulfillment.
  const nextStatus = !hasPrint ? 'fulfilled' : order.status
  await db
    .from('gallery_orders')
    .update({
      downloads_sent_at: nowIso,
      ...(nextStatus === 'fulfilled' && order.status !== 'fulfilled'
        ? { status: 'fulfilled', fulfilled_at: nowIso }
        : {}),
    })
    .eq('id', order.id)

  try {
    const amt = '$' + Math.round(Number(order.total_cents) / 100).toLocaleString('en-US')
    const printNote = hasPrint ? ' Print items still need manual fulfillment.' : ' Order marked fulfilled.'
    await db.from('notifications').insert({
      user_id: order.owner_id,
      type: 'gallery',
      title: opts.isResend ? 'Download links resent' : 'Digital downloads delivered',
      body: opts.isResend
        ? `Resent ${digitalSummary} for "${galTitle}" to ${order.buyer_name} (${order.buyer_email}).`
        : `${order.buyer_name} paid ${amt}. Automatically emailed ${digitalSummary} for "${galTitle}".${printNote}`,
      wedding_id: order.wedding_id ?? null,
    })
  } catch { /* never block */ }

  return {
    ok: true,
    sent: true,
    downloadUrl: pageUrl,
    expiresAt,
    digitalSummary,
    hasPrint,
    status: nextStatus,
  }
}
