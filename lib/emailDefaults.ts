export type EmailTrigger = 'on_booking' | 'before_session' | 'after_session' | 'after_gallery'

export type EmailTemplate = {
  key: string
  trigger: EmailTrigger
  days: number | null
  subject: string
  body: string
  enabled: boolean
}

export const EMAIL_TITLES: Record<string, string> = {
  booking: 'Booking confirmation',
  reminder: 'Session reminder',
}

export const EMAIL_FIELDS = ['{client_first_name}', '{studio_name}', '{photographer_name}', '{session_type}', '{session_date}']

export const DEFAULT_EMAIL_TEMPLATES: EmailTemplate[] = [
  {
    key: 'booking',
    trigger: 'on_booking',
    days: null,
    enabled: true,
    subject: "You're booked, {client_first_name}! Three quick things to finish",
    body:
      'Hi {client_first_name},\n\n' +
      "Thank you for booking with {studio_name}! I'm so excited to work with you.\n\n" +
      'To lock in your {session_type} session on {session_date}, please take two minutes to sign your contract, answer a short questionnaire, and pay your deposit using the button below.\n\n' +
      'Talk soon,\n{photographer_name}',
  },
  {
    key: 'reminder',
    trigger: 'before_session',
    days: 7,
    enabled: true,
    subject: 'Your session is coming up, {client_first_name}!',
    body:
      'Hi {client_first_name},\n\n' +
      'Your {session_type} session with {studio_name} is coming up on {session_date}.\n\n' +
      "If you haven't finished your questionnaire, contract or payment yet, you can do it any time with the button below.\n\n" +
      'See you soon,\n{photographer_name}',
  },
]

export function fillEmail(text: string, vars: Record<string, string>): string {
  return text.replace(/\{(\w+)\}/g, (m, k) => (k in vars ? vars[k] : m))
}
