export const site = {
  phone: '+91 96763 43237',
  phoneHref: 'tel:+919676343237',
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

export const plans = [
  { name: 'Team Synergy Pack', price: '15,999', per: 'Month', space: 'dedicated-desks', text: 'Ideal for small teams and medium size teams.', items: ['Desks for up to 5 team members', '24/7 access to the coworking space', 'High-speed Wi-Fi with private team network', 'Free use of conference rooms', 'Locker storage for personal items', 'Complimentary coffee and tea', 'Discounted rates for events', 'Mailing address and package handling', 'Access to networking events', 'Priority customer support'] },
  { name: 'Solo Creator Pass', price: '500', per: 'Day', space: 'day-passes', text: 'Perfect for freelancers or one-day projects.', items: ['Access to hot desks for one day', 'Complimentary high-speed Wi-Fi', 'Unlimited coffee and tea', 'Access to printing services', 'Use of meeting rooms', 'Networking opportunities'] },
  { name: 'Creative Collective', price: '3,500', per: 'Week', space: 'flexible-desks', text: 'Best for mid-term creative projects.', items: ['Access to hot desks for 7 consecutive days', 'Complimentary Wi-Fi and beverages', 'Use of meeting rooms (4 hours/week)', 'Printing services included', 'Locker storage during the week', 'Invitations to exclusive workshops'] },
]

export const faqs = [
  ['Can I bring guests to the coworking space?', 'Guests are welcome for meetings in our reserved rooms. For general workspace access, additional day passes may need to be purchased.'],
  ['Do I need to book a desk in advance?', 'No advance booking is required for hot desks, as they are available on a first-come, first-served basis. However, meeting rooms and dedicated desks should be reserved in advance.'],
  ['Is there high-speed Wi-Fi available?', 'Yes, all our plans include access to high-speed Wi-Fi, ensuring seamless connectivity for all your work needs.'],
  ['What are your operating hours?', 'Our coworking space is open 24/7 for members with monthly plans. Day pass users can access the space during business hours, from 9:00 AM to 6:00 PM.'],
] as const
