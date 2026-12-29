export const siteUrl = 'https://worksmith.in'

// Only used if the contact details cannot be read. They are edited in the staff area (Website > Contact details).
export const site = {
  phone: '+91 96763 43237',
  email: 'info@worksmith.in',
  address: '9th Floor, B & C Block, Meenakshi Tech Park, Phase 2, Gachibowli, Hyderabad – 500032.',
}

export const nav = [
  ['Home', '/'], ['About Us', '/about-us/'], ['Facilities', '/facilities/'],
  ['Pricing', '/pricing/'], ['Contact Us', '/contact-us/'],
] as const

export const amenities = [
  ['wifi', 'High-Speed Wi-Fi'], ['desks', 'Dedicated Desks'], ['meeting', 'Private Meeting'], ['event', 'Event Space'],
  ['coffee', 'Coffee Bar'], ['printer', 'Printing & Scanning'], ['lounge', 'Relaxation Lounge'], ['access', '24/7 Access'],
  ['booth', 'Phone Booths'], ['lockers', 'Secure Lockers'], ['support', 'Onsite Support Team'], ['parking', 'Dedicated Parking'],
  ['wellness', 'Wellness Room'], ['pool', 'Recreational Area'], ['gaming', 'PlayStation Gaming Zone'], ['collaboration', 'Collaboration Space'],
] as const

export const experiences = [
  { title: 'Collaborative Space', text: 'Meet, exchange ideas and work together in a welcoming space designed to encourage teamwork and creativity.', images: ['hero-4.webp', 'community.webp'] },
  { title: 'Wellness Room', text: 'Step away from the busy workday and enjoy a quiet moment to relax, reset and recharge.', images: ['wellness-1.webp', 'wellness-2.png'] },
  { title: 'PlayStation Gaming Zone', text: 'Take a break from your tasks, challenge your teammates and recharge with a little friendly gaming.', images: ['gaming-1.webp', 'gaming-2.jpg'] },
  { title: 'Recreational Space', text: 'Unwind between tasks, enjoy a game of pool and connect with colleagues beyond the workspace.', images: ['recreation-1.webp', 'recreation-2.jpg'] },
  { title: 'Private Phone Booths', text: 'Find a quieter spot for calls, virtual meetings and focused conversations without disrupting others.', images: ['phone-booths.webp'] },
]

// Names, texts and features are edited in the staff area (Website > Plans).
export const plans = [
  { priceKey: 'team-synergy', per: 'Month', space: 'dedicated-desks' },
  { priceKey: 'day-passes', per: 'Day', space: 'day-passes' },
  { priceKey: 'creative-collective', per: 'Week', space: 'flexible-desks' },
]
