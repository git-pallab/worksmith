export type Space = { slug: string; name: string; text: string; people: string; image: string; checkout: 'instant' | 'quote' }

// Slugs, order and checkout must match public.space_types (checked by npm run test:db).
export const spaces: Space[] = [
  { slug: 'flexible-desks', name: 'Flexible desks', text: 'Any desk in the open area, for a day or longer', people: '1 to 20 people', image: 'flexible-desks', checkout: 'instant' },
  { slug: 'dedicated-desks', name: 'Dedicated desks', text: 'The same desk every day, with 24/7 access', people: '4 to 40 people', image: 'workday', checkout: 'quote' },
  { slug: 'md-cabins', name: 'Private cabins', text: 'A lockable office with your own door', people: 'Up to 4 people', image: 'md-cabins', checkout: 'quote' },
  { slug: 'day-passes', name: 'Day passes', text: 'A desk in the open area for one day', people: '1 to 20 people', image: 'day-passes', checkout: 'instant' },
  { slug: 'virtual-office', name: 'Virtual office', text: 'A business address and mail handling', people: 'No desk needed', image: 'virtual-office', checkout: 'quote' },
  { slug: 'podcast-studio', name: 'Podcast studio', text: 'Four microphones and treated walls', people: 'Up to 4 people', image: 'podcast-studio', checkout: 'instant' },
  { slug: 'meeting-rooms', name: 'Meeting rooms', text: 'A screen and whiteboard for team talks', people: '4 to 6 people', image: 'meeting-rooms', checkout: 'instant' },
  { slug: 'conference-rooms', name: 'Conference rooms', text: 'For presentations and client meetings', people: '10 people', image: 'conference-rooms', checkout: 'instant' },
  { slug: 'board-rooms', name: 'Board room', text: 'For planning days and big decisions', people: '18 people', image: 'board-rooms', checkout: 'instant' },
]

/** Homepage cards. A day pass is a flexible desk for one day, so it has no card of its own. */
export const spaceCards = ['flexible-desks', 'dedicated-desks', 'md-cabins', 'meeting-rooms', 'conference-rooms', 'board-rooms', 'podcast-studio', 'virtual-office'].map(slug => spaces.find(s => s.slug === slug)!)

export const spaceHref = (s: Space) => `${s.checkout === 'instant' ? '/booking-space/' : '/get-quote/'}?space=${s.slug}`
export const spaceImage = (slug: string) => `/images/${spaces.find(s => s.slug === slug)?.image ?? 'collaborate'}.webp`

export const pickSpace = (value: string | string[] | undefined) =>
  spaces.find(s => s.slug === value)?.slug
