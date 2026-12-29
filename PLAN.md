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

1. **Website and leads (built, not yet live):** all public pages in the current design; quote, tour and contact forms saving to the database.
2. **Sign-in, inventory and dashboards (built, demo data):** roles, spaces and prices, the lead pipeline, tours and quotes.
3. **Booking (built, demo payment):** live availability, holds, walk-ins, cancellation requests. Razorpay replaces the demo payment once Worksmith has an account.
4. **GST invoices and memberships (built, sample GST details):** invoices, dues, refunds, contracts, renewals, company accounts, included room hours. Invoices are printed or saved as PDF from the browser; emailing them follows with the email service.
5. **Front desk and community (built, demo data):** QR check-in, visitor log, tickets, announcements, events. Everything is shown inside the app; emailing replies and invitations follows with the email service.
6. **Content and launch:** blog editor, post migration, redirects, sitemap, domain switch. WordPress stays live until this point.

WhatsApp is added after launch. The site can go live after phase 3 if phases 4 and 5 should follow later.

## Needed from Worksmith

| Item | Needed for |
|---|---|
| Real desk, room and cabin counts, with capacity (dummy values now) | Going live |
| Real prices, hourly rates and minimum duration (dummy values now) | Going live |
| Razorpay account (KYC approved) | Going live with online payment |
| Weekend and holiday hours; the site only states 9 AM to 6 PM for day passes and 24/7 for monthly members | Going live |
| GSTIN, legal name, invoice number format, and whether listed prices include GST | Issuing real invoices |
| The membership agreement, checked by a lawyer (sample terms now) | First real membership |
| Domain DNS access and an email sending address | Login codes and emails, phase 6 switch |

## To settle

- The footer's social icons have no links on the current site, so they are left out until the addresses are provided.
- The Solo Creator Pass (₹500/day) and Creative Collective (₹3,500/week) both list "use of meeting rooms". The weekly plan says 4 hours; the daily pass gives no limit and needs one.
- How long to keep visitors' names and phone numbers. Nothing is deleted automatically yet.
- The Team Synergy Pack says "free use of conference rooms" with no limit. It needs a monthly hour allowance.

## How billing works

- A booking gets its invoice when it is paid, and a credit note when it is refunded. A membership is invoiced when the contract is accepted, then every month on the same day; a scheduled job in Supabase does this every night.
- Invoice numbers run without gaps for each financial year (April to March). Issued invoices can never be edited. Admin corrects mistakes with a credit note or a corrected invoice.
- GST is always split into CGST and SGST, because the service is supplied at the building in Telangana. **Worksmith's accountant should confirm** this (especially for virtual offices), the SAC code 997212, and that invoicing on payment suits them.
- Included room hours work for meeting and conference rooms; Admin chooses which in Spaces & prices. A booking is covered in full or not at all.
- The deposit is written in the contract only. The app does not track whether it was received or returned.

## How the front desk works

- Customers show a QR code: one on each booking, and a personal pass under More > My pass. The code is only the address of a staff page, so it shows nothing to anyone who is not signed in as staff. Reception scans it with a phone camera, or with a USB scanner into the Find box on Today. Without a code, Find also takes a name, phone, email or booking number.
- Members are checked in once a day from their pass. Bookings are checked in separately, one by one.
- Customers can invite visitors for days when they have a confirmed booking or an active membership, up to 20 a day. Reception marks arrivals and departures, and logs people who come without an invitation.
- A ticket is "to answer" after the customer writes and "waiting for customer" after staff reply. Staff notes are never sent to the customer. Staff can also raise tickets of their own, which customers do not see.
- Announcements and events can be for all signed-in customers or for members only. Event seats cannot be overbooked.

## Running it

- `npm run dev` starts the app. Settings go in `.env.local`; `.env.example` lists them.
- `npm run db:migrate` applies new files from `supabase/migrations`. Never edit a file that has already been applied; add a new one.
- `npm run test:db` tests the booking and permission rules in a temporary database.
- `npm run demo:load` creates or resets the demo accounts and activity. Logins are written to `DEMO-LOGINS.local.md`, which is not committed.

**Changing the dummy data:** sign in as Admin. Spaces & prices holds prices, desks, rooms and capacity. Settings holds opening hours, open days, holidays, GST and hold time.

**Before real customers use it:**
1. Create a real Admin account (People > Add staff), and set real prices and spaces.
2. Run `npm run demo:clear`. It also removes the demo Admin, so do step 1 first. Announcements, events, visitors and tickets written with the demo logins are removed too, so write the real ones with real accounts.
3. In Settings, enter the legal name, GSTIN and address, and replace the sample contract terms. Do this after step 2, which removes the sample GSTIN.
4. Connect Razorpay.
5. Set up an email sending service in Supabase (Authentication > Emails) and include `{{ .Token }}` in the Magic Link template, so customers receive the code.
6. Set `DEMO_MODE=false`. While it is true, login codes are shown on screen, so anyone can sign in as any customer, and bookings are confirmed without money.
