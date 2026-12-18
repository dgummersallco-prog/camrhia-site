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
  contract: 'Contract to sign',
  contract_reminder: 'Contract reminder',
  booking: 'Booking confirmation',
  reminder: 'Session reminder',
  declined: 'Decline email',
  suggest_time: 'Suggest another time email',
  nudge: 'Finish your booking reminder',
  balance: 'Balance due reminder',
  gallery: 'Gallery ready email',
  shoot_done: 'Shoot complete email',
}

export const EMAIL_FIELDS = ['{client_first_name}', '{studio_name}', '{photographer_name}', '{session_type}', '{session_date}', '{balance_amount}', '{balance_due}', '{suggested_time}']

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
  {
    key: 'declined',
    trigger: 'on_booking',
    days: null,
    enabled: true,
    subject: 'Thank you for reaching out, {client_first_name}',
    body:
      'Hi {client_first_name},\n\n' +
      'Thank you so much for thinking of {studio_name} for your {session_type} session. Unfortunately I am not able to take on your {session_date} date.\n\n' +
      'I wish you all the best and hope our paths cross again.\n\n' +
      'Warmly,\n{photographer_name}',
  },
  {
    key: 'suggest_time',
    trigger: 'on_booking',
    days: null,
    enabled: true,
    subject: 'Another time for your session, {client_first_name}?',
    body:
      'Hi {client_first_name},\n\n' +
      'Thank you for reaching out to {studio_name}! I am not able to do your {session_type} session at the time you asked for. Would {suggested_time} work instead?\n\n' +
      "Just reply to this email to let me know, and I'll get everything set up.\n\n" +
      'Warmly,\n{photographer_name}',
  },
  {
    key: 'nudge',
    trigger: 'on_booking',
    days: null,
    enabled: true,
    subject: 'Quick reminder to finish your booking, {client_first_name}',
    body:
      'Hi {client_first_name},\n\n' +
      'Just a friendly nudge from {studio_name}. To lock in your {session_type} session on {session_date}, there are still a couple of things left to finish: your contract, your questionnaire, or your deposit.\n\n' +
      'It only takes a couple of minutes using the button below.\n\n' +
      'Talk soon,\n{photographer_name}',
  },
  {
    key: 'contract',
    trigger: 'on_booking',
    days: null,
    enabled: true,
    subject: 'Your contract is ready to sign, {client_first_name}',
    body:
      'Hi {client_first_name},\n\n' +
      'Your contract for your {session_type} session with {studio_name} on {session_date} is ready for you to review and sign.\n\n' +
      'It only takes a minute using the button below.\n\n' +
      'Warmly,\n{photographer_name}',
  },
  {
    key: 'contract_reminder',
    trigger: 'on_booking',
    days: null,
    enabled: true,
    subject: 'A quick reminder to sign your contract, {client_first_name}',
    body:
      'Hi {client_first_name},\n\n' +
      'Just a friendly reminder that your contract for your {session_type} session with {studio_name} on {session_date} is still waiting for your signature.\n\n' +
      'You can sign it any time using the button below.\n\n' +
      'Thank you,\n{photographer_name}',
  },
  {
    key: 'balance',
    trigger: 'on_booking',
    days: null,
    enabled: true,
    subject: 'Your remaining balance is due soon, {client_first_name}',
    body:
      'Hi {client_first_name},\n\n' +
      'A friendly reminder that your remaining balance of {balance_amount} for your {session_type} session with {studio_name} is due on {balance_due}.\n\n' +
      'You can pay securely any time using the button below.\n\n' +
      'Thank you,\n{photographer_name}',
  },
  {
    key: 'shoot_done',
    trigger: 'after_session',
    days: null,
    enabled: true,
    subject: 'Thank you, {client_first_name}! Your photos are being edited',
    body:
      'Hi {client_first_name},\n\n' +
      'Thank you for such a great {session_type} session! I am editing your photos now and will email you as soon as your gallery is ready.\n\n' +
      'You can see your session any time with the button below.\n\n' +
      'Talk soon,\n{photographer_name}',
  },
  {
    key: 'gallery',
    trigger: 'after_gallery',
    days: null,
    enabled: true,
    subject: 'Your gallery is ready, {client_first_name}!',
    body:
      'Hi {client_first_name},\n\n' +
      'Your {session_type} gallery from {studio_name} is ready! I cannot wait for you to see it.\n\n' +
      'Use the button below to view, favorite and download your photos.\n\n' +
      'With gratitude,\n{photographer_name}',
  },
]

export function fillEmail(text: string, vars: Record<string, string>): string {
  return text.replace(/\{(\w+)\}/g, (m, k) => (k in vars ? vars[k] : m))
}
