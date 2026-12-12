import { adminDb } from '@/lib/stripeServer'
import { authUser, cleanDesign, FROM_ADDRESS, ownerContext, renderCampaign, unsubUrl } from '@/lib/campaigns'

export async function POST(req: Request) {
  const user = await authUser(req)
  if (!user) return Response.json({ error: 'Not signed in' }, { status: 401 })
  const apiKey = process.env.RESEND_API_KEY
  if (!apiKey) return Response.json({ error: 'Email is not set up yet.' }, { status: 500 })
  const b: any = await req.json().catch(() => ({}))
  const db: any = adminDb()
  const ctx = await ownerContext(db, user.id)
  if (!ctx.email) return Response.json({ error: 'No email on your account.' }, { status: 400 })
  const m = renderCampaign({
    studio: ctx.studio,
    design: { ...(ctx.design || {}), ...cleanDesign(b.design) },
    subject: String(b.subject || ''),
    body: String(b.body || ''),
    buttonLabel: String(b.buttonLabel || ''),
    buttonLink: String(b.buttonLink || ''),
    vars: { client_first_name: 'Alex', studio_name: ctx.studio, photographer_name: ctx.photographer },
    unsub: unsubUrl(user.id, ctx.email),
  })
  const res = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: { Authorization: 'Bearer ' + apiKey, 'Content-Type': 'application/json' },
    body: JSON.stringify({
      from: '"' + ctx.studio.replace(/["<>]/g, '') + '" <' + FROM_ADDRESS + '>',
      to: [ctx.email],
      subject: '[Test] ' + m.subject,
      html: m.html,
      text: m.text,
    }),
  })
  if (!res.ok) return Response.json({ error: 'Could not send the test.' }, { status: 500 })
  return Response.json({ ok: true })
}
