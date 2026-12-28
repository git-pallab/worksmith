export type Space = { slug: string; name: string; tag: string; text: string; checkout: 'instant' | 'quote' }

// Slugs and checkout must match public.space_types (checked by npm run test:db).
export const spaces: Space[] = [
  { slug: 'flexible-desks', name: 'Flexible Desks', tag: '1 - 20 People', text: 'A flexible and affordable option for individuals who want a productive place to work.', checkout: 'instant' },
  { slug: 'dedicated-desks', name: 'Dedicated Desks', tag: '4 - 40 People', text: 'Your own dedicated workspace in a shared, vibrant environment.', checkout: 'quote' },
  { slug: 'md-cabins', name: 'MD Cabins', tag: 'Director Lounge', text: 'Premium private office for executives, offering privacy, comfort and sophistication.', checkout: 'quote' },
  { slug: 'day-passes', name: 'Day Passes', tag: '1 - 20 People', text: 'Work for a day, on your terms. Ideal for short-term and flexible work needs.', checkout: 'instant' },
  { slug: 'virtual-office', name: 'Virtual Office', tag: 'Virtual', text: 'A professional business address with mailing address and GST registration support.', checkout: 'quote' },
  { slug: 'podcast-studio', name: 'Podcast Studio', tag: 'Studio', text: 'A dedicated studio for recording podcasts, interviews and audio content.', checkout: 'instant' },
  { slug: 'meeting-rooms', name: 'Meeting Rooms', tag: '4 - 6 People', text: 'Professional spaces for meetings, discussions, presentations and team collaboration.', checkout: 'instant' },
  { slug: 'conference-rooms', name: 'Conference Rooms', tag: '10 People', text: 'A professional space for meetings, presentations and business discussions.', checkout: 'instant' },
  { slug: 'board-rooms', name: 'Board Rooms', tag: '18 People', text: 'An executive setting for strategic planning and important business decisions.', checkout: 'instant' },
]

export const spaceHref = (s: Space) => `${s.checkout === 'instant' ? '/booking-space/' : '/get-quote/'}?space=${s.slug}`

export const pickSpace = (value: string | string[] | undefined) =>
  spaces.find(s => s.slug === value)?.slug
