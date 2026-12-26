export type WorkflowTrigger = 'on_booking' | 'before_session' | 'after_session' | 'on_delivery' | 'after_delivery'

export type WorkflowStepKey =
  | 'questionnaire'
  | 'prep_guide'
  | 'reminder_7d'
  | 'reminder_1d'
  | 'thank_you'
  | 'gallery_ready'
  | 'review_request'

export type WorkflowStepDef = {
  key: WorkflowStepKey
  label: string
  description: string
  trigger: WorkflowTrigger
  defaultOffsetDays: number
  offsetLabel: string
  defaultEnabled: boolean
  defaultSubject: string
  defaultBody: string
}

export type WorkflowTemplateRow = {
  session_type: string
  step_key: WorkflowStepKey
  enabled: boolean
  offset_days: number
  subject: string
  body: string
}

export const COUPLE_SESSION_TYPES = new Set(['wedding', 'engagement', 'proposal', 'elopement'])

export function isCoupleSession(sessionType: string | null | undefined): boolean {
  const k = String(sessionType ?? '').toLowerCase().trim()
  return k === 'wedding' || k === 'engagement' || k === 'proposal'
}

export function clientWord(sessionType: string | null | undefined): 'couple' | 'client' {
  return isCoupleSession(sessionType) ? 'couple' : 'client'
}

export const WORKFLOW_FIELDS = [
  '{client_first_name}',
  '{studio_name}',
  '{photographer_name}',
  '{session_type}',
  '{session_date}',
  '{location}',
  '{portal_url}',
]

export const DEFAULT_SESSION_TYPES: { key: string; label: string }[] = [
  { key: 'wedding', label: 'Wedding' },
  { key: 'engagement', label: 'Engagement' },
  { key: 'proposal', label: 'Proposal' },
  { key: 'family', label: 'Family' },
  { key: 'senior', label: 'Senior' },
  { key: 'newborn', label: 'Newborn' },
  { key: 'maternity', label: 'Maternity' },
  { key: 'portrait', label: 'Portrait' },
  { key: 'mini', label: 'Mini-session' },
  { key: 'branding', label: 'Branding' },
]

export const WORKFLOW_STEPS: WorkflowStepDef[] = [
  {
    key: 'questionnaire',
    label: 'Questionnaire',
    description: 'Sent after booking so you have every detail before the shoot.',
    trigger: 'on_booking',
    defaultOffsetDays: 0,
    offsetLabel: 'days after booking',
    defaultEnabled: true,
    defaultSubject: 'A few quick questions for your {session_type} session',
    defaultBody:
      'Hi {client_first_name},\n\nI am so excited for your {session_type} session on {session_date}! Whenever you have two minutes, fill out your short questionnaire inside your session portal so I can plan around what matters most to you.\n\nEverything you need — your contract, invoices, prep guide, and gallery once ready — lives in that one link.\n\nWarmly,\n{photographer_name}',
  },
  {
    key: 'prep_guide',
    label: 'Prep guide',
    description: 'Helps your client feel relaxed, prepared, and confident on camera.',
    trigger: 'before_session',
    defaultOffsetDays: 14,
    offsetLabel: 'days before session',
    defaultEnabled: true,
    defaultSubject: 'How to get ready for your {session_type} session',
    defaultBody:
      'Hi {client_first_name},\n\nYour {session_type} session with {studio_name} is right around the corner on {session_date}. I put together a quick prep guide in your session portal with outfit tips, timing notes, and what to expect so you can show up feeling completely relaxed.\n\nTap below to open your prep guide and session details.\n\nTalk soon,\n{photographer_name}',
  },
  {
    key: 'reminder_7d',
    label: '7-day reminder',
    description: 'Confirms date, location, and any open items a week ahead.',
    trigger: 'before_session',
    defaultOffsetDays: 7,
    offsetLabel: 'days before session',
    defaultEnabled: true,
    defaultSubject: 'One week until your {session_type} session!',
    defaultBody:
      'Hi {client_first_name},\n\nWe are just one week away from your {session_type} session on {session_date}{location_clause}!\n\nYou can double-check your session details, prep guide, questionnaire, and any open balance anytime inside your session portal below.\n\nCan not wait to see you,\n{photographer_name}',
  },
  {
    key: 'reminder_1d',
    label: '1-day reminder',
    description: 'Short, warm check-in the day before the shoot.',
    trigger: 'before_session',
    defaultOffsetDays: 1,
    offsetLabel: 'days before session',
    defaultEnabled: true,
    defaultSubject: 'See you tomorrow, {client_first_name}!',
    defaultBody:
      'Hi {client_first_name},\n\nJust a quick note that we are on for tomorrow, {session_date}{location_clause}. Bring comfortable shoes, drink some water, and leave the rest to me.\n\nYour session details are linked below if you need them on the way.\n\nSee you soon,\n{photographer_name}',
  },
  {
    key: 'thank_you',
    label: 'Thank-you after shoot',
    description: 'Reassures your client right after the shoot while you edit.',
    trigger: 'after_session',
    defaultOffsetDays: 1,
    offsetLabel: 'days after session',
    defaultEnabled: true,
    defaultSubject: 'Thank you, {client_first_name} — you did amazing!',
    defaultBody:
      'Hi {client_first_name},\n\nThank you so much for spending time with me during your {session_type} session! I am already going through your photos and can not wait to share them with you.\n\nI will email you right away as soon as your sneak peek or full gallery is ready inside your portal.\n\nWith gratitude,\n{photographer_name}',
  },
  {
    key: 'gallery_ready',
    label: 'Gallery ready',
    description: 'Delivered automatically when you send the gallery.',
    trigger: 'on_delivery',
    defaultOffsetDays: 0,
    offsetLabel: 'days after delivery',
    defaultEnabled: true,
    defaultSubject: 'Your gallery is ready, {client_first_name}!',
    defaultBody:
      'Hi {client_first_name},\n\nYour {session_type} gallery from {studio_name} is ready! Open your portal below to view, favorite, and download your photos.\n\nI hope these bring back every feeling from the day.\n\nWarmly,\n{photographer_name}',
  },
  {
    key: 'review_request',
    label: 'Review request',
    description: 'Follows up a few days after delivery while excitement is highest.',
    trigger: 'after_delivery',
    defaultOffsetDays: 3,
    offsetLabel: 'days after delivery',
    defaultEnabled: true,
    defaultSubject: 'How are you loving your photos, {client_first_name}?',
    defaultBody:
      'Hi {client_first_name},\n\nI hope you have been enjoying your photos from {studio_name}! If you have a quick minute, leaving a short review helps future {audience_word_plural} find me and means so much.\n\nYou can leave your review right inside your gallery or session portal below.\n\nThank you again,\n{photographer_name}',
  },
]

export function defaultPrepGuide(sessionType: string | null | undefined): string {
  const who = isCoupleSession(sessionType) ? 'you two' : 'everyone'
  return [
    'What to wear: Pick 2–3 complementary tones rather than matching exactly. Soft neutrals, warm earth tones, and layers photograph beautifully.',
    'Arrival: Plan to arrive about 10 minutes early so ' + who + ' can settle in and not feel rushed.',
    'Comfort first: Bring comfortable walking shoes for between spots, water, and a small touch-up kit (lip balm, brush, tissues).',
    'Light & weather: We chase the softest light of the day. If weather shifts, I will reach out ahead of time with our backup plan.',
    'Just relax: You do not need to know how to pose — I will guide every moment so your photos feel natural and real.',
  ].join('\n\n')
}

export function resolveStepCopy(
  step: WorkflowStepDef,
  sessionType: string | null | undefined,
  saved?: Partial<WorkflowTemplateRow> | null,
): WorkflowTemplateRow {
  const audiencePlural = isCoupleSession(sessionType) ? 'couples' : 'clients'
  const rawBody = (saved?.body || step.defaultBody).replace(/\{audience_word_plural\}/g, audiencePlural)
  return {
    session_type: String(sessionType || 'family'),
    step_key: step.key,
    enabled: saved ? saved.enabled !== false : step.defaultEnabled,
    offset_days: saved && Number.isFinite(Number(saved.offset_days)) ? Number(saved.offset_days) : step.defaultOffsetDays,
    subject: saved?.subject || step.defaultSubject,
    body: rawBody,
  }
}

export function workflowStepMeta(key: string): WorkflowStepDef | undefined {
  return WORKFLOW_STEPS.find((s) => s.key === key)
}
