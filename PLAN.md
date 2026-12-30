# Worksmith: coworking app plan

A Next.js website and management app on Supabase. It replaces the WordPress site at worksmith.in, keeps its look, and adds live availability, online booking and a lead pipeline.

## Decisions

| Topic | Decision |
|---|---|
| Seat selection | Hybrid. Rooms, cabins and dedicated desks are picked individually. Flexible desks are booked by count; the system assigns a free seat and reception can move it. |
| Payment | Day passes and hourly rooms are paid online and confirmed instantly. Cabins, dedicated desks, team plans and virtual office go through a quote. |
| Cancellation | The customer sends a request. Reception or Admin approves or declines it, and decides the refund. A request for another day or time works the same way. |
| Sign-in | Browse freely, then verify with an email code at checkout. No passwords for customers. |
| Notifications | Email and in-app at launch. WhatsApp follows once the business number and templates are approved. |
| Content | Blog, FAQs, plans and prices are edited in the Admin dashboard. WordPress is retired. |
| Locations | Gachibowli only at launch. Every space belongs to a location, so another branch needs no rebuild. |

## Who can do what

| Area | Admin | Reception | User |
|---|---|---|---|
| Spaces, prices, website content | Edit | View | Public view |
| Bookings | All | Create walk-ins, change, move, check in, mark no-shows | Own only; ask for a change |
| Rooms and desks out of use | Set, lift | Set, lift | No |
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
- **Bookings:** bookings, booking_items, booking_events (history and team notes), change_requests, space_blocks (out of use), cancellation_requests, check_ins, visitors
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
6. **Content (built) and launch (waiting for Worksmith):** blog editor, the three WordPress posts, questions, plan texts, contact details and legal pages are edited in Admin > Website; old addresses, sitemap and search engine tags are done. Launch follows the steps in "Launch day". WordPress stays live until then.

**Redesign (approved 29 December 2026), in three steps:**
1. **Website (built, in the online demo):** new homepage, booking page with a week of days and an hour grid for each room, checkout, pricing, enquiry forms, facilities, about and blog.
2. **Customer, reception and admin screens (built, in the online demo):** side menu and search for staff, bottom menu on phones, breadcrumbs, tables that become blocks on phones, a board for leads, and a Home screen for customers.
3. **New features (built, not yet in the online demo):** room calendar, floor plan, changing a booking, no-shows, rooms and desks out of use, reports, and grey loading shapes on every page that has to fetch something.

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

- The current site's social icons have no links. Enter the addresses in Website > Contact details and they appear in the footer.
- The Solo Creator Pass (₹500/day) and Creative Collective (₹3,500/week) both list "use of meeting rooms". The weekly plan says 4 hours; the daily pass gives no limit and needs one.
- How long to keep visitors' names and phone numbers. Nothing is deleted automatically yet.
- The Team Synergy Pack says "free use of conference rooms" with no limit. It needs a monthly hour allowance.

## How billing works

- A booking gets its invoice when it is paid, and a credit note when it is refunded. A membership is invoiced when the contract is accepted, then every month on the same day; a scheduled job in Supabase does this every night.
- Invoice numbers run without gaps for each financial year (April to March). Issued invoices can never be edited. Admin corrects mistakes with a credit note or a corrected invoice.
- GST is always split into CGST and SGST, because the service is supplied at the building in Telangana. **Worksmith's accountant should confirm** this (especially for virtual offices), the SAC code 997212, and that invoicing on payment suits them.
- Included room hours work for meeting and conference rooms; Admin chooses which in Spaces & prices. A booking is covered in full or not at all.
- The deposit is written in the contract only. The app does not track whether it was received or returned.

## How the website shows availability

- Visitors and customers never see how many desks or rooms are free. The booking page greys out taken hours and says when a day is full. Only staff see counts.
- MD cabins are called "Private cabins" on the website. The name in Spaces & prices is unchanged.
- Quote requests also ask how long the space is needed and whether WhatsApp is fine. Both show on the lead.

## How the front desk works

- Customers show a QR code: one on each booking, and a personal pass under Pass. The code is only the address of a staff page, so it shows nothing to anyone who is not signed in as staff. Reception scans it with a phone camera, or with a USB scanner into the search box at the top of every page (Ctrl K). On a phone or tablet it is under Find. Without a code, Find also takes a name, phone, email or booking number.
- Members are checked in once a day from their pass, and the pass then shows them the time. Bookings are checked in separately, one by one.
- Customers can invite visitors for days when they have a confirmed booking or an active membership, up to 20 a day. Reception marks arrivals and departures, and logs people who come without an invitation.
- Leads move between stages on the board under **Leads and tours**, by dragging or with the menu on the card. Lost leads, and leads won more than 30 days ago, are only in the list.
- Support requests are called tickets in the code. A request is "to answer" after the customer writes and "waiting for customer" after staff reply. Staff notes are never sent to the customer. Staff can also add requests of their own, which customers do not see.
- Announcements and events can be for all signed-in customers or for members only. Event seats cannot be overbooked.

## How changing bookings works

- **Calendar** shows the rooms booked by the hour, by day, week or month. On a computer a booking can be dragged to another time or room. Nothing changes until **Save change** is pressed, and the price difference is shown first. On a phone, open the booking and choose the new time.
- If a paid booking becomes longer or dearer, the difference is due at reception. When it is paid, the old invoice gets a credit note and a new invoice is issued. If it becomes shorter or cheaper, the difference is shown as a refund to give back. Staff can also keep the old price.
- A new time of the same length at the same rate keeps its price and its invoice, even if prices have changed since.
- Customers ask for another day or time from their booking. Staff approve or decline it under **Booking requests**, together with cancellations. The old time stays reserved until then.
- A booking can be marked as a no-show, and checking the customer in later undoes that. Every change is kept in the history of the booking, where staff can also add notes. Customers see neither.
- **Floor plan** shows who is where now, or at any day and time. It is a simple drawing made from the list of spaces, not a drawing of the real floor.
- A room or desk can be marked as out of use for some hours or days. It cannot be booked then. Bookings that were already there stay, and staff are told to move them.
- **Reports** are for Admin only. Income is all invoices before GST, less credit notes. A running month is compared with the same days of the month before.

## How the website content works

- Admin edits it under **Website**. Changes show on the site at once. Homepage wording, page photos, the descriptions of the space types and the plan comparison table are still part of the code (`src/lib/site.ts` and `src/lib/spaces.ts`). The questions show on the homepage.
- A blog post is a draft, scheduled, or on the website. Scheduled posts appear by themselves within about 10 minutes. If the address of a published post changes, the old one forwards to it.
- Pictures are made smaller in the browser before upload, which also removes hidden data such as the location. They are kept in the Supabase bucket `content`.
- If two people edit the same page, the second save is refused instead of overwriting the first.
- Posts are stored as structured text, not HTML, so nothing typed or pasted can run as code on the site.

## Running it

- `npm run dev` starts the app. Settings go in `.env.local`; `.env.example` lists them.
- `npm run db:migrate` applies new files from `supabase/migrations`. Never edit a file that has already been applied; add a new one.
- `npm run test:db` tests the booking and permission rules in a temporary database.
- `npm run demo:load` creates or resets the demo accounts and activity. Logins are written to `DEMO-LOGINS.local.md`, which is not committed.
- **Online demo:** hosted on Vercel, in Mumbai like the database. It uses the same database as your computer, so changes made in one show in the other, and `demo:load` resets both and changes the passwords. With `DEMO_PASSCODE` set, people must enter the passcode before they see any page; hosted on Vercel in demo mode without one, the site refuses to open. The address and passcode are in `DEMO-ONLINE.local.md`, which is not committed. Vercel builds from the private GitHub repository, so pushing to `main` puts new changes online. Its settings are in `.env.vercel.local`, which is not committed. To lock everyone out, change `DEMO_PASSCODE` on Vercel and redeploy.

**Changing the dummy data:** sign in as Admin. Spaces & prices holds prices, desks, rooms and capacity. Settings holds opening hours, open days, holidays, GST and hold time.

**Before real customers use it:**
1. Create a real Admin account (People > Add staff), and set real prices and spaces.
2. Run `npm run demo:clear`. It also removes the demo Admin, so do step 1 first. Announcements, events, visitors and tickets written with the demo logins are removed too, so write the real ones with real accounts.
3. In Settings, enter the legal name, GSTIN and address, and replace the sample contract terms. Do this after step 2, which removes the sample GSTIN.
4. Connect Razorpay.
5. Set up an email sending service in Supabase (Authentication > Emails) and include `{{ .Token }}` in the Magic Link template, so customers receive the code.
6. Set `DEMO_MODE=false` and remove `DEMO_PASSCODE`, then **build again**. The build also decides whether Google may list the site; in demo mode it may not. While it is true, login codes are shown on screen, so anyone can sign in as any customer, and bookings are confirmed without money.

## Launch day

1. Finish "Before real customers use it" above.
2. Put the app on a host that runs Next.js (for example Vercel) with every setting from `.env.example` except `SUPABASE_DB_URL`. Test it on the host's temporary address, including scanning a QR code with a phone.
3. In Supabase, set the site address (Authentication > URL Configuration) to https://worksmith.in.
4. Save a full backup of the WordPress site and its files.
5. Point worksmith.in to the new host, and make www.worksmith.in forward to it. Leave the domain's email (MX) records as they are, or info@worksmith.in stops working.
6. Check the homepage, one blog post, a booking, a login code and a payment on the real domain.
7. In Google Search Console, submit https://worksmith.in/sitemap.xml.
8. Keep WordPress available, but not public, for a month in case something is missing.
