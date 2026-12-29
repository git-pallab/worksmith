import type { IconName } from '@/components/icon'

export const siteUrl = 'https://worksmith.in'

// Only used if the contact details cannot be read. They are edited in the staff area (Website > Contact details).
export const site = {
  phone: '+91 96763 43237',
  email: 'info@worksmith.in',
  address: '9th Floor, B & C Block, Meenakshi Tech Park, Phase 2, Gachibowli, Hyderabad – 500032.',
}

/** Menu links, and the other pages that belong to each. */
export const nav: { label: string; href: string; also?: string[] }[] = [
  { label: 'Spaces', href: '/booking-space/', also: ['/checkout/'] }, { label: 'Pricing', href: '/pricing/' }, { label: 'Facilities', href: '/facilities/' },
  { label: 'About', href: '/about-us/' }, { label: 'Blog', href: '/blog/' }, { label: 'Contact', href: '/contact-us/', also: ['/get-quote/', '/book-a-tour/'] },
]

export const amenities: [IconName, string][] = [
  ['wifi', 'High-speed Wi-Fi'], ['coffee', 'Coffee bar'], ['printer', 'Printing and scanning'], ['phone', 'Phone booths'], ['lock', 'Secure lockers'],
  ['square-parking', 'Dedicated parking'], ['clock', '24/7 member access'], ['headset', 'Onsite support team'], ['sofa', 'Relaxation lounge'],
  ['heart-pulse', 'Wellness room'], ['gamepad-2', 'PlayStation zone'], ['circle-dot', 'Pool table'], ['presentation', 'Event space'], ['users-round', 'Private meetings'],
]

type Photo = { image: string; alt: string; icon: IconName; title: string; text: string }

/** Photo wall on the homepage. Every card has the same parts and one short line. */
export const amenityWall: (Photo & { wide?: boolean; position?: string })[] = [
  { image: 'hero-4.webp', alt: 'The café with long shared tables and a green wall', icon: 'handshake', title: 'Collaborative Space', text: 'Meet and share ideas.', wide: true },
  { image: 'gaming-1.webp', alt: 'The gaming room with neon signs, screens and bean bags', icon: 'gamepad-2', title: 'PlayStation Zone', text: 'Play a game and recharge.', wide: true },
  { image: 'wellness-1.webp', alt: 'The wellness room with a bed and soft light', icon: 'heart-pulse', title: 'Wellness Room', text: 'Rest in a quiet room.' },
  { image: 'phone-booths.webp', alt: 'A glass corridor with private phone booths', icon: 'phone', title: 'Phone Booths', text: 'Take calls in private.' },
  { image: 'hero-3.jpg', alt: 'The lounge with blue sofas and city views', icon: 'sofa', title: 'Relaxation Lounge', text: 'Unwind between tasks.' },
  { image: 'day-passes.webp', alt: 'A member working beside the coffee and snack machines', icon: 'coffee', title: 'Coffee Bar', text: 'Tea, coffee and snacks.' },
  { image: 'meeting-rooms.webp', alt: 'A meeting room with a screen and six chairs', icon: 'users-round', title: 'Private Meeting', text: 'Talk behind a closed door.', wide: true },
  { image: 'recreation-1.webp', alt: 'Members around the pool table and card tables', icon: 'circle-dot', title: 'Recreational Space', text: 'Enjoy a game of pool.', wide: true, position: 'center 78%' },
]

export const facilities: Photo[] = [
  { image: 'community.webp', alt: 'Members talking at the café tables', icon: 'handshake', title: 'Collaboration space', text: 'Shared tables for teamwork and ideas.' },
  { image: 'day-passes.webp', alt: 'A member working beside the coffee and snack machines', icon: 'coffee', title: 'Coffee bar', text: 'Tea, coffee and snacks through the day.' },
  { image: 'hero-3.jpg', alt: 'The lounge with blue sofas and city views', icon: 'sofa', title: 'Relaxation lounge', text: 'A comfortable seat between meetings.' },
  { image: 'meeting-rooms.webp', alt: 'A meeting room with a screen and six chairs', icon: 'users-round', title: 'Private meeting', text: 'Closed rooms with a screen and whiteboard.' },
  { image: 'flexible-desks.webp', alt: 'Rows of desks in the open area', icon: 'armchair', title: 'Dedicated desks', text: 'Your own desk in a shared space.' },
  { image: 'reception.webp', alt: 'Members talking beside the reception desk', icon: 'headset', title: 'Onsite support team', text: 'People at the front desk to help you.' },
]

export const experiences = [
  { title: 'Collaborative space', text: 'Meet, exchange ideas and work together in a welcoming space.', images: ['hero-4.webp', 'community.webp'] },
  { title: 'Wellness room', text: 'Step away from the busy workday and enjoy a quiet moment.', images: ['wellness-1.webp', 'wellness-2.png'] },
  { title: 'PlayStation gaming zone', text: 'Take a break and challenge your teammates to a friendly game.', images: ['gaming-1.webp', 'gaming-2.jpg'] },
  { title: 'Recreational space', text: 'Unwind between tasks and enjoy a game of pool.', images: ['recreation-1.webp', 'recreation-2.jpg'] },
  { title: 'Private phone booths', text: 'A quieter spot for calls, virtual meetings and focused conversations.', images: ['phone-booths.webp'] },
]

export const nearby = [['~800 m', 'Raidurg Metro'], ['~2 km', 'DLF Cyber City'], ['~5-10 mins', 'Outer Ring Road'], ['~10 mins', 'HITECH City'], ['~30-40 mins', 'Hyderabad Airport']]

// Names, texts and features are edited in the staff area (Website > Plans).
export const plans = [
  { priceKey: 'day-passes', per: 'Day', space: 'day-passes' },
  { priceKey: 'team-synergy', per: 'Month', space: 'dedicated-desks', best: true },
  { priceKey: 'creative-collective', per: 'Week', space: 'flexible-desks' },
]

/** Pricing page, in the order of the plans above. Keep in line with the features written in the staff area. */
export const planCompare = [
  ['People', '1', 'Up to 5', '1'], ['Access', 'Opening hours', '24/7', 'Opening hours'], ['Wi-Fi, coffee and tea', 'Included', 'Included', 'Included'],
  ['Meeting rooms', 'Booked by the hour', 'Conference rooms included', '4 hours a week'], ['Lockers', 'Not included', 'Included', 'Included for the week'],
  ['Mail and parcels', 'Not included', 'Included', 'Not included'], ['How to start', 'Book online', 'Ask for a quote', 'Ask for a quote'],
]
