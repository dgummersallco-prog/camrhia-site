import { adminDb, stripeClient, cardPaymentsEnabled } from '@/lib/stripeServer'
import { defaultPrepGuide } from '@/lib/workflowDefaults'
import { isMissingSchemaError } from '@/lib/workflowEngine'
import { signMap } from '@/lib/galleryServer'

export const dynamic = 'force-dynamic'

const UUID = /^[0-9a-f-]{36}$/i
type Ctx = { params: Promise<{ token: string }> }

async function lookup(token: string) {
  const db = adminDb()
  if (!UUID.test(token)) return { db, w: null as any }
  const { data } = await db
    .from('weddings')
    .select('id, owner_id, names, wedding_date, session_start_time, city, state, session_type, package_name, status, client_email, ask_questions, ask_contract, ask_payment, gallery_url, gallery_password, gallery_expires_at, delivered')
    .eq('client_token', token)
    .maybeSingle()
  return { db, w: data as any }
}

const notFound = () => Response.json({ error: 'This link is not available.' }, { status: 404 })

export async function GET(_req: Request, ctx: Ctx) {
  const { token } = await ctx.params
  const { db, w } = await lookup(token)
  if (!w) return notFound()

  const [prof, con, qs, ans, pays, invR] = await Promise.all([
    db.from('profiles').select('studio_name, display_name, stripe_connect_id').eq('id', w.owner_id).maybeSingle(),
    db.from('contracts')
      .select('id, status, body, sent_at, signed_at, signer_name, signature_style, photographer_signature_name, photographer_signed_at, photographer_signature_style')
      .eq('wedding_id', w.id).maybeSingle(),
    db.from('questionnaire_questions')
      .select('id, section, prompt, hint, sort_order')
      .eq('owner_id', w.owner_id).eq('session_type', w.session_type)
      .order('sort_order', { ascending: true }),
    db.from('questionnaire_answers').select('question_id, answer').eq('wedding_id', w.id),
    db.from('payment_schedule')
      .select('id, label, amount, status, due_date, sort_order')
      .eq('wedding_id', w.id).order('sort_order', { ascending: true }),
    db.from('invoices')
      .select('id, number, title, total, status, due_date, token')
      .eq('wedding_id', w.id).neq('status', 'draft').neq('status', 'void')
      .order('number', { ascending: false }),
  ])

  // Optional prep guide (graceful before migration)
  let customPrepGuide: string | null = null
  try {
    const { data: pg, error: pgErr } = await db.from('weddings').select('prep_guide').eq('id', w.id).maybeSingle()
    if (!pgErr) customPrepGuide = (pg as any)?.prep_guide ?? null
  } catch { /* optional column */ }

  // Optional sneak peek photos (graceful before migration)
  let sneakPeek: { title: string; galleryUrl: string | null; sentAt: string; photos: { id: string; url: string }[] } | null = null
  try {
    const { data: gRow, error: gErr } = await db
      .from('galleries')
      .select('id, title, token, sneak_peek_photo_ids, sneak_peek_sent_at')
      .eq('session_id', w.id)
      .not('sneak_peek_sent_at', 'is', null)
      .order('sneak_peek_sent_at', { ascending: false })
      .limit(1)
      .maybeSingle()
    if (!gErr && gRow && Array.isArray((gRow as any).sneak_peek_photo_ids) && (gRow as any).sneak_peek_photo_ids.length > 0) {
      const ids = (gRow as any).sneak_peek_photo_ids.map(String).slice(0, 10)
      const { data: phRows } = await db
        .from('gallery_photos')
        .select('id, web_path, thumb_path')
        .eq('gallery_id', gRow.id)
        .in('id', ids)
      const paths = ((phRows ?? []) as any[]).map((x) => x.web_path || x.thumb_path).filter(Boolean)
      const urlMap = paths.length ? await signMap(db, paths, 6 * 3600) : {}
      const photos = ((phRows ?? []) as any[])
        .map((x) => ({ id: x.id, url: urlMap[x.web_path || x.thumb_path] || '' }))
        .filter((x) => !!x.url)
      if (photos.length) {
        sneakPeek = {
          title: gRow.title,
          galleryUrl: w.delivered && w.gallery_url ? w.gallery_url : null,
          sentAt: (gRow as any).sneak_peek_sent_at,
          photos,
        }
      }
    }
  } catch (e) {
    if (!isMissingSchemaError(e)) console.error('client sneak peek error', e)
  }

  const payments: any[] = (pays.data ?? []) as any[]
  if (w.status === 'pending' && payments.some((p) => p.sort_order === 0 && p.status === 'paid')) {
    await db.from('weddings').update({ status: 'booked' }).eq('id', w.id)
    w.status = 'booked'
  }

  const answers: Record<string, string> = {}
  ;((ans.data ?? []) as any[]).forEach((r) => { if (r.answer) answers[r.question_id] = r.answer })

  const p: any = prof.data
  const c: any = con.data
  const contract = c && w.ask_contract !== false && (c.status === 'sent' || c.status === 'signed') ? c : null
  const canPay = !!p?.stripe_connect_id && (await cardPaymentsEnabled())
  const location = [w.city, w.state].filter(Boolean).join(', ') || null

  return Response.json({
    studio: p?.studio_name || p?.display_name || 'Your photographer',
    clientName: w.names ?? '',
    sessionType: w.session_type ?? '',
    clientEmail: w.client_email ?? '',
    location,
    startTime: w.session_start_time ?? null,
    prepGuide: customPrepGuide || defaultPrepGuide(w.session_type),
    sneakPeek,
    gallery: w.delivered && w.gallery_url
      ? { url: w.gallery_url, password: w.gallery_password ?? null, expiresAt: w.gallery_expires_at ?? null }
      : null,
    date: w.wedding_date ?? null,
    packageName: w.package_name ?? null,
    contract,
    questions: w.ask_questions === false ? [] : (qs.data ?? []),
    answers,
    payments: w.ask_payment === false ? [] : payments,
    invoices: (invR.error ? [] : (invR.data ?? [])) as any[],
    canPay,
  })
}

export async function POST(req: Request, ctx: Ctx) {
  try {
    const { token } = await ctx.params
    const { db, w } = await lookup(token)
    if (!w) return notFound()
    const b = await req.json()
    const action = String(b.action ?? '')

    if (action === 'answer') {
      const qid = String(b.questionId ?? '')
      if (!UUID.test(qid)) return Response.json({ error: 'Bad question.' }, { status: 400 })
      const { data: q } = await db.from('questionnaire_questions').select('id').eq('id', qid).eq('owner_id', w.owner_id).maybeSingle()
      if (!q) return Response.json({ error: 'Question not found.' }, { status: 404 })
      const answer = String(b.answer ?? '').slice(0, 5000)
      const { error } = await db.from('questionnaire_answers').upsert(
        { wedding_id: w.id, question_id: qid, answer },
        { onConflict: 'wedding_id,question_id' },
      )
      if (error) return Response.json({ error: 'Could not save.' }, { status: 500 })
      return Response.json({ ok: true })
    }

    if (action === 'sign') {
      const name = String(b.name ?? '').trim().slice(0, 100)
      if (name.length < 2 || b.agree !== true) return Response.json({ error: 'Please type your full name and agree to the contract.' }, { status: 400 })
      const ip = (req.headers.get('x-forwarded-for') ?? '').split(',')[0].trim() || null
      const { data: done, error } = await db
        .from('contracts')
        .update({ status: 'signed', signed_at: new Date().toISOString(), signer_name: name, signature_style: 'DancingScript', signer_ip: ip })
        .eq('wedding_id', w.id).eq('status', 'sent')
        .select('owner_id')
      if (error) return Response.json({ error: 'Could not sign. Please try again.' }, { status: 500 })
      if (done && done.length) {
        await db.from('notifications').insert({
          user_id: w.owner_id,
          type: 'contract',
          title: 'Contract signed',
          body: name + ' signed the contract. The signed copy is in the session.',
          wedding_id: w.id,
        })
      }
      return Response.json({ ok: true })
    }

    if (action === 'pay') {
      if (!(await cardPaymentsEnabled())) return Response.json({ error: 'Card payments are not turned on yet.' }, { status: 403 })
      const { data: lines } = await db
        .from('payment_schedule')
        .select('id, label, amount, status, sort_order')
        .eq('wedding_id', w.id).order('sort_order', { ascending: true })
      const unpaid = ((lines ?? []) as any[]).filter((l) => l.status !== 'paid' && Number(l.amount) > 0)
      const pick = b.lineId ? unpaid.filter((l) => l.id === b.lineId) : unpaid.slice(0, 1)
      if (!pick.length) return Response.json({ error: 'Nothing is due right now.' }, { status: 400 })

      const { data: owner } = await db.from('profiles').select('stripe_connect_id, studio_name, display_name').eq('id', w.owner_id).single()
      const acct = (owner as any)?.stripe_connect_id as string | null
      if (!acct) return Response.json({ error: 'Your photographer has not turned on card payments yet.' }, { status: 400 })
      const stripe = stripeClient()
      const account = await stripe.accounts.retrieve(acct)
      if (!account.charges_enabled) return Response.json({ error: 'Your photographer has not finished setting up card payments yet.' }, { status: 400 })

      const studio = (owner as any)?.studio_name || (owner as any)?.display_name || 'Photography'
      const items = pick.map((l) => ({ l, cents: Math.round(Number(l.amount) * 100) }))
      const totalCents = items.reduce((s, x) => s + x.cents, 0)
      if (!(totalCents >= 50)) return Response.json({ error: 'That amount is too small to charge by card.' }, { status: 400 })
      const fee = Math.min(totalCents - 1, Math.round(totalCents * 0.029) + 30)
      const ids = pick.map((l) => l.id).join(',')
      const origin = 'https://camrhia.com'

      const session = await stripe.checkout.sessions.create({
        mode: 'payment',
        line_items: items.map((x) => ({
          quantity: 1,
          price_data: { currency: 'usd', unit_amount: x.cents, product_data: { name: x.l.label + ' - ' + studio } },
        })),
        payment_intent_data: {
          application_fee_amount: fee,
          transfer_data: { destination: acct },
          metadata: { payment_schedule_ids: ids },
        },
        metadata: { payment_schedule_ids: ids },
        customer_email: w.client_email || undefined,
        success_url: origin + '/c/' + token + '?paid=1',
        cancel_url: origin + '/c/' + token,
      })
      return Response.json({ url: session.url })
    }

    return Response.json({ error: 'Unknown action.' }, { status: 400 })
  } catch (e: any) {
    return Response.json({ error: 'Something went wrong. Please try again.', detail: String(e?.message ?? e) }, { status: 500 })
  }
}
