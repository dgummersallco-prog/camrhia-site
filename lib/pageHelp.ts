export const PAGE_HELP: Record<string, { title: string; steps: string[] }> = {
  emails: {
    title: 'Booking emails, explained',
    steps: [
      'When you accept a booking request, your client gets this email.',
      'Tick what you want them to do: questionnaire, contract and payment. Uncheck any you would rather handle yourself.',
      'If you uncheck all three, the email simply confirms their session with a button to view it.',
      'Anything you unchecked can be sent later from that session.',
    ],
  },
  sessions: {
    title: 'Sessions, explained',
    steps: [
      'Every shoot lives here, from the first booking to delivered photos.',
      'The steps under each session show what is left: the client, the questionnaire, the contract and payments.',
      'Needs attention counts sessions that still have something to do. Tap a session to open it.',
      'Use the tabs to see upcoming, editing and delivered work, and search to find a client, venue or city.',
    ],
  },
  search: {
    title: 'Search, explained',
    steps: [
      'Google reads the titles, descriptions and photo descriptions on your site. Camrhia fills these in for you.',
      'The first list shows what Google can see right now. Nothing here is a grade.',
      'Visitors counts people who open your site, where they came from, and which pages they looked at. It counts from the day this was turned on.',
      'The things that help most are adding your city, writing your about text, and connecting your own domain.',
    ],
  },
  website: {
    title: 'Your website, explained',
    steps: [
      'Pick the layouts you love and we build the first version of your site around them.',
      'Then choose a look for each part, like your hero, galleries and about page.',
      'Arrange everything, then publish. Your site works at a free camrhia address right away.',
      'You can leave any time. Your picks are saved.',
    ],
  },
  goals: {
    title: 'Goal Setter, explained',
    steps: [
      'Type what you want to make this month, and how many editing days you keep after each shoot.',
      'The goal shows what is booked, what you have planned, and what is left to book.',
      'Tap the open days on the calendar to plan shoots or minis. Editing days are held after each one.',
      'Planned days are a plan for you. They do not book anyone.',
    ],
  },
  domains: {
    title: 'Domains and links, explained',
    steps: [
      'Your website already works at your free camrhia.com address. You do not need to buy anything.',
      'Want an address with no Camrhia in it? Buy a domain from a seller like GoDaddy or Namecheap, then connect it here. We walk you through each step.',
      'Your special links are the pages for your offers, like holiday minis. Copy one to share it.',
    ],
  },
  contracts: {
    title: 'Contracts, explained',
    steps: [
      'Every contract for every client lives here: drafts, waiting for a signature, and signed.',
      'Review and send opens the contract right here. Sending emails your client a link to sign, even if they do not use the app.',
      'Send reminder emails them again if they have not signed yet.',
      'Signed copies include both signatures and the date. Use Master contract to edit the wording every new contract starts from.',
    ],
  },
  packages: {
    title: 'Packages, explained',
    steps: [
      'Packages are what you offer, grouped by session type. They show on your website and booking page.',
      'Use the switch to show or hide a package on your site. Drag the dots to change the order.',
      'When a client picks a package, its price and details carry into their session and contract.',
      'Edit to change a package, or add a new one for any session type. Changes also appear in the Camrhia app.',
    ],
  },
  messages: {
    title: 'Messages, explained',
    steps: [
      'Every message from a client lands here, so you never miss one.',
      'If a client replies to one of your emails, their reply shows up here and a copy is sent to your inbox too.',
      'If a client messages you through the Camrhia app, it lands here as well, along with inquiries from your website.',
      'Reply here. Clients with the app see it in the app, and everyone else gets it as an email from you. Needs reply marks anyone waiting on you.',
    ],
  },
  questionnaires: {
    title: 'Questionnaires, explained',
    steps: [
      'These are the questions your clients answer about their session, like the people, places and timing.',
      'Tick Questionnaire in Booking emails and it goes out when you accept a request. Uncheck it and you can send it later from the session.',
      'Drag to reorder, Edit to reword, Remove to drop one. Tap Save questionnaire to publish your changes.',
      'Their answers show up on each session in the Camrhia app.',
    ],
  },
  payments: {
    title: 'Payments, explained',
    steps: [
      'Everything your clients owe you and everything you have collected is here.',
      'Use the button at the top to turn on card payments and add ways like Venmo or Zelle.',
      'Clients pay by card from the link in their email.',
      'Outstanding is what is still owed, and Overdue is what is past its due date.',
    ],
  },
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
