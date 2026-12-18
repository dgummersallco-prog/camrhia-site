export const PAGE_HELP: Record<string, { title: string; steps: string[] }> = {
  calendar: {
    title: 'Calendar, explained',
    steps: [
      'Every session you accept lands here automatically.',
      'Click a day to block it or put a hold on it. Those days are greyed out on your booking form.',
      'Set your days off, hours, notice and a daily limit in Calendar settings below.',
      'Use Sync to my calendar app to see your sessions in Google Calendar, Apple Calendar or Outlook.',
    ],
  },
  campaigns: {
    title: 'Email campaigns, explained',
    steps: [
      'Write one email and send it to your past clients.',
      'It starts from your Booking emails design. Change anything you like for this campaign.',
      'Everyone gets an unsubscribe link, and anyone who unsubscribed is left out automatically.',
      'When a client taps the button, they book through your site and the request lands in Booking requests.',
    ],
  },
  specials: {
    title: 'Ad specials, explained',
    steps: [
      'Build a simple page for an offer, like holiday minis.',
      'Share the link in your ads and posts.',
      'When someone signs up, they land in Booking requests for your approval.',
      'Accept, and your calendar fills in and they get an automatic email with a questionnaire, contract and payment.',
    ],
  },
  clients: {
    title: 'Clients, explained',
    steps: [
      'Everyone who books with you is saved here automatically, with their name, email and number.',
      'Keep them here for future business and communication.',
      'Flip a card over to add a note.',
    ],
  },
  requests: {
    title: 'Booking requests, explained',
    steps: [
      'A client fills out the booking form on your website or ad special.',
      'Their request lands here for your approval.',
      'You choose: Accept, Suggest another time, or Decline.',
      'When you accept, your calendar fills in and your client gets an automatic email with a questionnaire, contract and payment.',
    ],
  },
}
