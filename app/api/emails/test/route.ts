import { adminDb, userFromRequest } from '@/lib/stripeServer'
import { DEFAULT_EMAIL_TEMPLATES, fillEmail } from '@/lib/emailDefaults'
import { renderEmail } from '@/lib/emailRender'

const FROM_ADDRESS = process.env.EMAIL_FROM_ADDRESS || 'bookings@camrhia.com'

export async function POST(req: Request) {
  const apiKey = process.env.RESEND_API_KEY
  if (!apiKey) return Response.json({ error: 'Email sending is not set up.' }, { status: 500 })
  const auth: any = await (userFromRequest as any)(req)
  const user = auth?.user ?? auth
  if (!user?.id) return Response.json({ error: 'Not signed in' }, { status: 401 })
  const b: any = await req.json().catch(() => ({}))
  const key = typeof b.key === 'string' ? b.key : ''
  const def = DEFAULT_EMAIL_TEMPLATES.find((d) => d.key === key)
  if (!def) return Response.json({ error: 'Unknown email' }, { status: 400 })
  const subjectT = typeof b.subject === 'string' && b.subject.trim() ? b.subject : def.subject
  const bodyT = typeof b.body === 'string' && b.body.trim() ? b.body : def.body
  const design = b.design && typeof b.design === 'object' ? b.design : null

  const db = adminDb()
  const [profR, userR] = await Promise.all([
    db.from('profiles').select('studio_name, display_name').eq('id', user.id).maybeSingle(),
    db.auth.admin.getUserById(user.id),
  ])
  const p: any = profR.data
  const to: string | undefined = (userR as any)?.data?.user?.email || undefined
  if (!to) return Response.json({ error: 'No email on your account' }, { status: 400 })
  const studio: string = p?.studio_name || p?.display_name || 'Your Studio'
  const vars: Record<string, string> = {
    client_first_name: 'Alex',
    studio_name: studio,
    photographer_name: p?.display_name || studio,
    session_type: 'wedding',
    session_date: 'June 14, 2027',
    balance_amount: '$1,200.00',
    balance_due: 'May 15, 2027',
  }
  const { html, text } = renderEmail({
    studio,
    bodyText: fillEmail(bodyT, vars),
    buttonLabel: design?.button_labels?.[key] || (key === 'booking' ? 'Sign, answer & pay' : key === 'nudge' ? 'Finish my booking' : key === 'balance' ? 'Pay my balance' : key === 'gallery' ? 'View my gallery' : 'Open my session'),
    link: key === 'declined' || key === 'suggest_time' ? '' : 'https://camrhia.com',
    design,
  })
  const res = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: { Authorization: 'Bearer ' + apiKey, 'Content-Type': 'application/json' },
    body: JSON.stringify({
      from: '"' + studio.replace(/["<>]/g, '') + '" <' + FROM_ADDRESS + '>',
      to: [to],
      reply_to: to,
      subject: '[Test] ' + fillEmail(subjectT, vars),
      html,
      text,
    }),
  })
  if (!res.ok) return Response.json({ error: 'Could not send the test (' + res.status + ').' }, { status: 500 })
  return Response.json({ ok: true, to })
}
