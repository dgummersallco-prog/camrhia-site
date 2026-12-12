import { adminDb } from '@/lib/stripeServer'
import { unsubOk } from '@/lib/campaigns'
import { esc } from '@/lib/emailRender'

const page = (inner: string) =>
  new Response(
    '<!DOCTYPE html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Unsubscribe</title></head><body style="margin:0;background:#FAF7F2;font-family:Georgia,serif;color:#2A1F24;"><div style="max-width:420px;margin:0 auto;padding:72px 24px;text-align:center;">' + inner + '</div></body></html>',
    { headers: { 'content-type': 'text/html; charset=utf-8' } },
  )

function parts(req: Request) {
  const u = new URL(req.url)
  return { o: u.searchParams.get('o') || '', e: (u.searchParams.get('e') || '').toLowerCase(), s: u.searchParams.get('s') || '', search: u.search }
}

export async function GET(req: Request) {
  const { o, e, s, search } = parts(req)
  if (!o || !e || !unsubOk(o, e, s)) return page('<h1 style="font-size:24px;">This link is not valid.</h1>')
  let studio = 'this studio'
  try {
    const db: any = adminDb()
    const { data } = await db.from('profiles').select('studio_name, display_name').eq('id', o).maybeSingle()
    studio = data?.studio_name || data?.display_name || studio
  } catch {}
  return page(
    '<h1 style="font-size:24px;margin:0 0 12px;">Unsubscribe</h1><p style="margin:0 0 24px;line-height:1.6;">Stop getting marketing emails from ' + esc(studio) + ' at ' + esc(e) + '?</p>' +
      '<form method="POST" action="/unsubscribe' + esc(search) + '"><button type="submit" style="background:#2A1F24;color:#fff;border:0;border-radius:8px;padding:14px 28px;font-size:16px;font-family:Georgia,serif;cursor:pointer;">Unsubscribe</button></form>',
  )
}

export async function POST(req: Request) {
  const { o, e, s } = parts(req)
  if (!o || !e || !unsubOk(o, e, s)) return page('<h1 style="font-size:24px;">This link is not valid.</h1>')
  const db: any = adminDb()
  await db.from('email_unsubscribes').upsert({ owner_id: o, email: e }, { onConflict: 'owner_id,email' })
  return page('<h1 style="font-size:24px;margin:0 0 12px;">You are unsubscribed</h1><p style="margin:0;line-height:1.6;">You will not get marketing emails from this studio anymore.</p>')
}
