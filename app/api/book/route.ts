import { adminDb } from '@/lib/stripeServer'
import { sendClientEmail } from '@/lib/sendClientEmail'
import { notifyOwnerOfBooking } from '@/lib/sendOwnerEmail'
import {
  DEFAULT_CONTRACT_TEMPLATE,
  DEFAULT_CONTRACT_TEMPLATES,
  MASTER_KEY,
  applyTypeVars,
  fillContractTemplate,
} from '@/lib/contractDefaults'

export const dynamic = 'force-dynamic'

const clean = (v: unknown, n: number) => String(v ?? '').trim().slice(0, n)
const fail = (error: string, status = 400, detail?: string) => Response.json({ error, detail }, { status })

export async function POST(request: Request) {
  try {
    const b = await request.json()
    if (clean(b.website, 200)) return Response.json({ ok: true })

    const name = clean(b.name, 100)
    const email = clean(b.email, 200).toLowerCase()
    const phone = clean(b.phone, 40) || null
    const city = clean(b.city, 100) || null
    const note = clean(b.message, 2000) || null
    const photographerId = clean(b.photographerId, 60)
    const packageId = clean(b.packageId, 60) || null
    const dateRaw = clean(b.date, 10)
    const dateStr = /^\d{4}-\d{2}-\d{2}$/.test(dateRaw) ? dateRaw : null

    if (!name) return fail('Please enter your name.')
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) return fail('Please enter a valid email.')
    if (!photographerId) return fail('Photographer not found.', 404)

    const db = adminDb()
    const { data: prof } = await db
      .from('profiles')
      .select('id, account_type, studio_name, display_name, payout_business_name, contract_template, business_state, business_county, contracts_enabled, auto_send_contract, auto_send_booking_email, book_include_questions, book_include_contract, book_include_payment, avail_notice_days, avail_max_per_day')
      .eq('id', photographerId)
      .maybeSingle()
    const p: any = prof
    if (!p || p.account_type !== 'photographer') return fail('Photographer not found.', 404)

    if (dateStr) {
      if (p.avail_notice_days && Number(p.avail_notice_days) > 0) {
        const minDate = new Date()
        minDate.setUTCHours(0, 0, 0, 0)
        minDate.setUTCDate(minDate.getUTCDate() + Number(p.avail_notice_days))
        const reqDate = new Date(dateStr + 'T00:00:00Z')
        if (reqDate.getTime() < minDate.getTime()) {
          return fail('Please pick a date at least ' + p.avail_notice_days + ' days ahead.', 400)
        }
      }
      const { data: blk } = await db
        .from('availability_blocks')
        .select('id')
        .eq('owner_id', photographerId)
        .eq('block_date', dateStr)
        .limit(1)
      if ((blk ?? []).length > 0) {
        return fail('That date is not available. Please pick another day.', 409)
      }
      if (p.avail_max_per_day && Number(p.avail_max_per_day) > 0) {
        const { count: dayCount } = await db
          .from('weddings')
          .select('id', { count: 'exact', head: true })
          .eq('owner_id', photographerId)
          .eq('wedding_date', dateStr)
          .is('canceled_at', null)
        if ((dayCount ?? 0) >= Number(p.avail_max_per_day)) {
          return fail('That date is fully booked. Please pick another day.', 409)
        }
      }
    }

    const since = new Date(Date.now() - 3600 * 1000).toISOString()
    const sameClient = await db.from('weddings').select('id', { count: 'exact', head: true })
      .eq('owner_id', photographerId).eq('client_email', email).gte('created_at', since)
    if ((sameClient.count ?? 0) >= 3) return fail('You have booked several times recently. Please try again later.', 429)
    const anyClient = await db.from('weddings').select('id', { count: 'exact', head: true })
      .eq('owner_id', photographerId).gte('created_at', since)
    if ((anyClient.count ?? 0) >= 30) return fail('This photographer is receiving a lot of bookings. Please try again later.', 429)

    let pkg: any = null
    if (packageId) {
      const r = await db.from('packages')
        .select('id, name, covers, price, session_type, delivery_days')
        .eq('id', packageId).eq('owner_id', photographerId).maybeSingle()
      pkg = r.data
    }
    const rawType = clean(b.sessionType, 40).toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_+|_+$/g, '')
    let sessionType: string = pkg?.session_type || 'wedding'
    if (!pkg?.session_type && rawType) {
      const known = await db.from('session_types').select('key').eq('key', rawType).maybeSingle()
      if (known.data) sessionType = rawType
      else if (rawType.startsWith('sports')) sessionType = 'sports_team'
    }
    const priceMatch = pkg?.price ? String(pkg.price).replace(/,/g, '').match(/\d+(\.\d+)?/) : null
    const totalPrice = priceMatch ? Number(priceMatch[0]) : null

    const ins = await db.from('weddings').insert({
      owner_id: photographerId,
      names: name,
      wedding_date: dateStr,
      session_start_time: (() => { const m = /^(\d{1,2}):(\d{2})$/.exec(String(b.time ?? '').trim()); if (!m) return null; const h = Number(m[1]); if (h > 23) return null; return ((h % 12) || 12) + ':' + m[2] + ' ' + (h >= 12 ? 'PM' : 'AM') })(),
      session_type: sessionType,
      package_name: pkg?.name ?? null,
      coverage: pkg?.covers ?? null,
      total_price: totalPrice,
      delivery_days: pkg?.delivery_days ?? null,
      status: 'pending',
      client_email: email,
      client_phone: phone,
      city,
      ask_questions: (p as any).book_include_questions !== false,
      ask_contract: (p as any).book_include_contract !== false,
      ask_payment: (p as any).book_include_payment !== false,
    }).select('id, client_token').single()
    if (ins.error || !ins.data) return fail('Could not save your booking. Please try again.', 500, ins.error?.message)
    const w: any = ins.data

    await db.rpc('seed_payment_schedule', { p_wedding_id: w.id })

    const typeCfg = await db.from('session_types').select('has_contract').eq('key', sessionType).maybeSingle()
    const hasContract = (typeCfg.data as any)?.has_contract ?? true
    if (hasContract && p.contracts_enabled !== false) {
      const m = await db.from('contract_templates').select('template')
        .eq('owner_id', photographerId).eq('session_type', MASTER_KEY).maybeSingle()
      const base = (m.data as any)?.template || DEFAULT_CONTRACT_TEMPLATES[sessionType] || p.contract_template || DEFAULT_CONTRACT_TEMPLATE
      const body = fillContractTemplate(
        applyTypeVars(base, sessionType),
        {
          names: name,
          wedding_date: dateStr,
          venue: null,
          package_name: pkg?.name ?? null,
          coverage: pkg?.covers ?? null,
          deliverables: null,
          delivery_days: pkg?.delivery_days ?? null,
          total_price: totalPrice,
        },
        {
          studio_name: p.studio_name ?? null,
          display_name: p.display_name ?? null,
          payout_business_name: p.payout_business_name ?? null,
          contract_template: p.contract_template ?? null,
          business_state: p.business_state ?? null,
          business_county: p.business_county ?? null,
        },
      )
      await db.from('contracts').insert({
        wedding_id: w.id,
        owner_id: photographerId,
        body,
        status: 'sent',
        sent_at: new Date().toISOString(),
      })
    }

    const instant = false // the booking email goes out when the photographer accepts
    await db.from('notifications').insert({
      user_id: photographerId,
      type: 'booking',
      title: (instant ? 'New session from ' : 'New booking from ') + name,
      body: (pkg?.name ? pkg.name + ' · ' : '') + (note ? note.slice(0, 100) + ' · ' : '') + (instant ? 'Booking email sent. Waiting on their contract, questionnaire and deposit.' : 'Waiting on their contract, questionnaire and deposit.'),
      wedding_id: w.id,
    })

    if (instant) {
      try { await sendClientEmail({ weddingId: w.id, key: 'booking' }) } catch (e) { console.error('booking email failed', e) }
    }

    try { await db.rpc('claim_web_session', { p_wedding_id: w.id }) } catch (e) { console.error('claim failed', e) }
    try { await notifyOwnerOfBooking({ weddingId: w.id, instant }) } catch (e) { console.error('owner email failed', e) }
    return Response.json({ ok: true, token: w.client_token, instant })
  } catch (e: any) {
    return fail('Something went wrong. Please try again.', 500, String(e?.message ?? e))
  }
}
