export type PipelineStage = 'new' | 'proposal_sent' | 'viewed' | 'booked' | 'lost'

export const PIPELINE_STAGES: { key: PipelineStage; label: string; hint: string }[] = [
  { key: 'new', label: 'New', hint: 'Waiting for your reply or proposal' },
  { key: 'proposal_sent', label: 'Proposal sent', hint: 'Sent, not opened yet' },
  { key: 'viewed', label: 'Viewed', hint: 'Client opened the proposal' },
  { key: 'booked', label: 'Booked', hint: 'Accepted or confirmed' },
  { key: 'lost', label: 'Lost', hint: 'Declined or canceled' },
]

export type PipelineSettings = {
  auto_followup_enabled: boolean
  followup_days: number
  followup_subject: string
  followup_body: string
}

export const DEFAULT_PIPELINE_SETTINGS: PipelineSettings = {
  auto_followup_enabled: true,
  followup_days: 2,
  followup_subject: 'Checking in on your proposal, {client_first_name}',
  followup_body:
    'Hi {client_first_name},\n\nJust wanted to check in on the proposal I sent over from {studio_name}. Happy to answer any questions or adjust a package so it fits what you have in mind.\n\nYou can view it anytime using the button below.\n\nWarmly,\n{photographer_name}',
}

export function formatResponseTime(fromIso: string | null | undefined, toIso: string | null | undefined): string | null {
  if (!fromIso || !toIso) return null
  const ms = Date.parse(toIso) - Date.parse(fromIso)
  if (!Number.isFinite(ms) || ms < 0) return null
  const mins = Math.round(ms / 60000)
  if (mins < 1) return 'Under 1 min'
  if (mins < 60) return mins + ' min'
  const hrs = Math.round(mins / 60)
  if (hrs < 48) return hrs + (hrs === 1 ? ' hr' : ' hrs')
  const days = Math.round(hrs / 24)
  return days + (days === 1 ? ' day' : ' days')
}
