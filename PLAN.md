# Worksmith: coworking app plan

A Next.js website and management app on Supabase. It replaces the WordPress site at worksmith.in, keeps its look, and adds live availability, online booking and a lead pipeline.

## Decisions

| Topic | Decision |
|---|---|
| Seat selection | Hybrid. Rooms, cabins and dedicated desks are picked individually. Flexible desks are booked by count; the system assigns a free seat and reception can move it. |
| Payment | Day passes and hourly rooms are paid online and confirmed instantly. Cabins, dedicated desks, team plans and virtual office go through a quote. |
| Cancellation | The customer sends a request. Reception or Admin approves or declines it, and decides the refund. |
| Sign-in | Browse freely, then verify with an email code at checkout. No passwords for customers. |
| Notifications | Email and in-app at launch. WhatsApp follows once the business number and templates are approved. |
| Content | Blog, FAQs, plans and prices are edited in the Admin dashboard. WordPress is retired. |
| Locations | Gachibowli only at launch. Every space belongs to a location, so another branch needs no rebuild. |

## Who can do what

| Area | Admin | Reception | User |
|---|---|---|---|
| Spaces, prices, website content | Edit | View | Public view |
| Bookings | All | Create walk-ins, move, check in | Own only |
| Leads, tours, quotes | All, assign, reports | Work leads, schedule tours, send quotes | Own quotes and tours |
| Cancellation and refunds | Approve | Approve | Request |
| Invoices and payments | All, credit notes | Record payments, send invoices | Own, download |
| Memberships and contracts | Create, change, end | View, flag renewals | Own; company owner manages team |
| Visitors, support tickets | All | All | Pre-register guests, raise tickets |
| Staff accounts, revenue reports | Yes | No | No |

Permissions are enforced in the database with row-level security, not only in the screens. All three dashboards work on mobile; the User dashboard is designed for mobile first.

## Main flows

**Instant booking** (flexible desk, meeting, conference and board rooms, podcast studio)
1. Choose space, date, time and quantity, and see live availability.
2. Verify email with a code.
3. The space is held for 10 minutes while the customer pays.
4. Payment is confirmed by the gateway's server message, not by the browser. The booking, GST invoice and email follow.
5. An unpaid hold expires and the space is released.

**Quote** (MD cabin, dedicated desks, team plans, virtual office)
Request → lead → quote sent → accepted → contract → monthly invoices.

**Tour**
Pick a date and slot → lead and tour created → reception confirms → reminder → outcome recorded.

**Lead pipeline**
New → Contacted → Tour scheduled → Quote sent → Won or Lost. Every website form creates a lead with its source page, and repeat enquiries from one email are linked.

## Preventing double booking

Every bookable thing, including each flexible desk, is one row in `spaces`. The database itself refuses two active bookings that overlap on the same space, so two people paying at the same moment cannot both get it. Walk-ins use the same table, so the website count stays right.

## Data model

- **Places:** locations, space_types, spaces, rates, blackouts
- **People:** profiles (role), companies, company_members
- **Bookings:** bookings, booking_items, cancellation_requests, check_ins, visitors
- **Sales:** leads, lead_events, tours, quotes, quote_items
- **Money:** plans, memberships, contracts, invoices, invoice_items, payments, refunds
- **Service and content:** tickets, ticket_messages, announcements, events, posts, faqs, notifications

Money is stored in paise as whole numbers. Times are stored in UTC and shown in India time.

## Technology

Next.js (App Router, TypeScript), Tailwind CSS, Supabase (Postgres, Auth, Storage, Realtime), Razorpay for payments, and a transactional email service.

## Build phases

1. **Website and leads (built, not yet live):** all public pages in the current design; quote, tour, booking request and contact forms saving to the database. "Book Space" sends a request until phase 3 adds live availability.
2. **Sign-in, inventory and dashboards:** roles, spaces and prices, the lead pipeline, tours and quotes.
3. **Booking:** live availability, holds, walk-ins, Razorpay, cancellation requests.
4. **GST invoices and memberships:** invoices, dues, refunds, contracts, renewals, company accounts, included room hours.
5. **Front desk and community:** QR check-in, visitor log, tickets, announcements, events.
6. **Content and launch:** blog editor, post migration, redirects, sitemap, domain switch. WordPress stays live until this point.

WhatsApp is added after launch. The site can go live after phase 3 if phases 4 and 5 should follow later.

## Needed from Worksmith

| Item | Needed for |
|---|---|
| A new Supabase project for Worksmith | Phase 1 going live |
| Count of flexible and dedicated desks; list of rooms and cabins with capacity | Phase 2 |
| Hourly rates for each room and the podcast studio, and minimum duration | Phase 3 |
| Razorpay account (KYC approved) | Phase 3 |
| Weekend and holiday hours; the site only states 9 AM to 6 PM for day passes and 24/7 for monthly members | Phase 3 |
| GSTIN, legal name, invoice number format, and whether listed prices include GST | Phase 4 |
| Domain DNS access and an email sending address | Phase 1 emails, phase 6 switch |

## To settle

- The FAQ says hot desks need no advance booking. With online booking it should read: "Book online to guarantee a desk; walk-ins are welcome if desks are free."
- The current Terms say day passes are non-refundable unless Worksmith agrees otherwise. That fits the staff-decides rule; checkout should state it clearly before payment.
- The footer's social icons have no links on the current site, so they are left out until the addresses are provided.
- The Solo Creator Pass (₹500/day) and Creative Collective (₹3,500/week) both list "use of meeting rooms". The weekly plan says 4 hours; the daily pass gives no limit and needs one.
- The Team Synergy Pack says "free use of conference rooms" with no limit. It needs a monthly hour allowance.
