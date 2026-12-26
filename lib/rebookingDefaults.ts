export type RebookingSettings = {
  review_referral_enabled: boolean
  review_referral_days: number
  review_referral_subject: string
  review_referral_body: string
  referral_reward_text: string
  anniversary_enabled: boolean
  anniversary_days_before: number
  anniversary_subject: string
  anniversary_body: string
  mini_invite_enabled: boolean
  mini_invite_subject: string
  mini_invite_body: string
  holiday_invite_enabled: boolean
  holiday_invite_subject: string
  holiday_invite_body: string
}

export const DEFAULT_REBOOKING_SETTINGS: RebookingSettings = {
  review_referral_enabled: true,
  review_referral_days: 3,
  review_referral_subject: 'How did we do, {client_first_name}?',
  review_referral_body:
    'Hi {client_first_name},\n\nI hope you are loving your photos from {studio_name}! If you have 60 seconds, a quick review means the world to a small studio like mine.\n\nAnd if you know anyone looking for photos this year, feel free to pass my link along — I would love to take care of them the same way.\n\nWith gratitude,\n{photographer_name}',
  referral_reward_text: '',
  anniversary_enabled: true,
  anniversary_days_before: 30,
  anniversary_subject: 'Almost a year since your session, {client_first_name}!',
  anniversary_body:
    'Hi {client_first_name},\n\nIt is hard to believe it has almost been a year since your {session_type} session with {studio_name}! If you would love updated photos this season, I would be thrilled to save a spot for you.\n\nJust reply or tap below to grab a date before my calendar fills up.\n\nWarmly,\n{photographer_name}',
  mini_invite_enabled: true,
  mini_invite_subject: 'Early access: new mini-sessions are open',
  mini_invite_body:
    'Hi {client_first_name},\n\nAs a past client of {studio_name}, you get first pick of my new mini-session dates before I post them publicly. Spots are limited and usually go fast.\n\nTap below to claim your time.\n\nSee you soon,\n{photographer_name}',
  holiday_invite_enabled: false,
  holiday_invite_subject: 'Holiday photo spots are open, {client_first_name}',
  holiday_invite_body:
    'Hi {client_first_name},\n\nHoliday sessions with {studio_name} are officially open for booking, and I wanted past clients to get the first look. Grab a cozy spot now so your cards and gifts are ready without the rush.\n\nWarmly,\n{photographer_name}',
}
