![Sakinah — a quiet room for your Quran](docs/screenshots/banner.jpg)

# Sakinah

**A quiet room for your Quran.**

Sakinah is an idea for small, private, bookable rooms in Singapore where you can read the Quran aloud without being watched or heard. This repository is the landing site, the booking mock-up, and a working waitlist that collects real answers in a small database.

**There are no rooms yet.** No payments are taken. The site says this plainly, and the waitlist exists to find out if people want this, where they are, and what they would pay.

## What is here

- **A landing page** with a clear pitch, a short "you are not alone" section, the room idea, three steps for how it will work, and an honest "how this becomes real" section.
- **A booking mock-up** where a visitor chooses an area, a day, a time, and 30 or 60 minutes, then sees the planned price for that slot.
- **A waitlist form** that joins them to the chosen slot and asks the two things we do not know yet: where in Singapore they are, and what they would pay per hour. Price ranges and an optional open amount are both stored.
- **A thank-you page** that shows the slot they joined for.
- **A partner page** for mosques and space owners who might rent a spare room by the hour, with its own short form.
- **A small API** that stores waitlist answers and partner notes in a Cloudflare D1 database.

## Screenshots

All screenshots below are from the running site, at 1440 px desktop and 390 px phone widths.

| Desktop | Phone |
| --- | --- |
| ![Home page on desktop](docs/screenshots/desktop-home.jpg) | ![Home page on a phone](docs/screenshots/phone-home.jpg) |
| ![Booking mock-up on desktop](docs/screenshots/desktop-booking.jpg) | ![Booking mock-up on a phone](docs/screenshots/phone-booking.jpg) |
| ![How this becomes real, on desktop](docs/screenshots/desktop-honest.jpg) | ![Planned slot ticket on a phone](docs/screenshots/phone-ticket.jpg) |
| ![Partner page on desktop](docs/screenshots/desktop-partner.jpg) | ![Partner page on a phone](docs/screenshots/phone-partner.jpg) |
| ![Thank-you page on desktop](docs/screenshots/desktop-thankyou.jpg) | ![Thank-you page on a phone](docs/screenshots/phone-thankyou.jpg) |

The two room pictures are illustrations made for this concept. They are not photographs of an open Sakinah room. There are no people in them, and the site captions them as illustrations.

## The assumptions being tested

The location and price are deliberately not decided. The site tests them.

**Location**

- The area choices are **Central, East, West, North, South, and Not sure yet**.
- The waitlist then asks for a free-text answer: nearest MRT, estate, or landmark. Visitors are asked not to write a full home address.
- No area is described as having a room. Every area is a question, not an offer.

**Price**

- The planned test price is **S$12 per hour**, or **S$6 for 30 minutes**, the same in every area.
- The waitlist asks what a visitor would pay per hour, using these ranges: **Under S$8, S$8–S$11, S$12–S$15, S$16–S$20, More than S$20**, plus an optional open amount in Singapore dollars.
- Every price on the site is labelled as a test or planned price. Nothing is charged.

**Slots**

- Visitors can pick one of the next seven days and a sample start time: 8:00 am, 10:00 am, 12:00 pm, 3:00 pm, 5:00 pm, or 8:00 pm.
- These are mock-up options for collecting interest, not real availability.

If you change the test price, update it in both places:

- `src/worker.js` → `PRICE_BY_DURATION` (the amount stored with a signup)
- `public/assets/js/booking.js` → `PRICE_PER_HOUR_SGD` (the amount shown in the ticket)

The duration labels in `public/index.html` and the price text in `thank-you.js` also show S$6 and S$12.

## Stack

- Hand-written HTML, CSS, and plain JavaScript. No frontend framework, no build step.
- **Cloudflare Workers Static Assets** for the site, plus one small Worker for the API.
- **Cloudflare D1** (SQLite) for waitlist answers and partner notes.
- Self-hosted fonts: Newsreader, Instrument Sans, and Amiri (all under the SIL Open Font License).
- No API keys, analytics, cookies, or third-party scripts.

This setup fits on Cloudflare's free plan for a small waitlist. Check Cloudflare's current limits before a large launch.

## Run it locally

You need Node.js 20 or newer (tested on Node 24).

```bash
npm install
npm run dev
```

Open <http://localhost:3000>.

`npm run dev` applies the database migration to a local D1 database and starts Wrangler on port 3000. Local data lives in `.wrangler/`, which is ignored by git. Waitlist and partner signups work locally without any account or API key.

To look at stored rows directly:

```bash
npx wrangler d1 execute sakinah-db --local \
  --command "SELECT created_at, name, email, area, location, day, start_time, duration_minutes, quoted_price_sgd, price_range, price_other_sgd FROM waitlist ORDER BY created_at DESC"
```

## How the waitlist works

1. The booking mock-up keeps the chosen area, day, start time, and length in the page. The ticket shows the planned price.
2. On submit, the browser sends a JSON request to `POST /api/waitlist`.
3. `src/worker.js` checks every field, computes the quoted price on the server, and writes to the `waitlist` table in D1.
4. One email can hold one place per area, day, time, and length. Joining again for the same slot updates the existing answers instead of making a duplicate.
5. On success, the browser goes to `/thank-you?area=…&day=…&start=…&duration=…`. Only the slot details are in that URL. Name, email, and text answers stay in the database.
6. The partner form sends a JSON request to `POST /api/partner` and writes to the `partners` table.

Spam protection is light: a hidden honeypot field, strict validation, and a 16 KB request limit. No email is sent yet, and there is no admin page. Read your data with the export commands below or in the Cloudflare D1 dashboard.

### API

| Method | Path | What it does |
| --- | --- | --- |
| `GET` | `/api/health` | Returns `{ "ok": true }`. |
| `POST` | `/api/waitlist` | Stores or updates a waitlist answer. |
| `POST` | `/api/partner` | Stores a partner note. |

Example waitlist request:

```json
{
  "name": "Aisyah",
  "email": "aisyah@example.com",
  "area": "east",
  "location": "Paya Lebar, near the MRT",
  "day": "2026-12-27",
  "start_time": "15:00",
  "duration_minutes": 30,
  "price_range": "12_15",
  "price_other": 10
}
```

- `area`: `central`, `east`, `west`, `north`, `south`, or `unsure`
- `day`: `YYYY-MM-DD`, from today through the next 30 days (Singapore time)
- `start_time`: `08:00`, `10:00`, `12:00`, `15:00`, `17:00`, or `20:00`
- `duration_minutes`: `30` or `60`
- `price_range`: `under_8`, `8_11`, `12_15`, `16_20`, or `over_20`
- `price_other`: optional number from 0 to 500, or `null`

### Database tables

`migrations/0001_init.sql` creates:

- `waitlist`: name, email, area, free-text location, day, start time, duration, quoted price, price range, optional own amount, timestamps. A unique index on email + area + day + start time + duration prevents duplicate places for the same slot.
- `partners`: name, email, role (`mosque`, `space_owner`, or `other`), area, space details, timestamp.

## Deploy it

The site and API deploy together as one Worker. GitHub Pages on its own cannot store signups, because it has no server or database.

1. Install dependencies and sign in to Cloudflare:

   ```bash
   npm install
   npx wrangler login
   ```

2. Create the production database:

   ```bash
   npx wrangler d1 create sakinah-db
   ```

3. Copy the `database_id` printed by that command into `wrangler.toml`, replacing `00000000-0000-0000-0000-000000000000`.

4. Apply the migration to the remote database:

   ```bash
   npm run db:migrate:remote
   ```

5. Deploy:

   ```bash
   npm run deploy
   ```

   Wrangler prints the public `workers.dev` URL. Open it, try the waitlist once, and check `https://YOUR-URL/api/health`.

6. **Later: add a real domain.** In the Cloudflare dashboard, open **Workers & Pages → sakinah → Settings → Domains & Routes** and add your custom domain. Then update the `og:image` URLs in the HTML to full `https://` addresses so social previews work everywhere.

7. **Read your signups.** From the project folder:

   ```bash
   npm run db:export:waitlist
   npm run db:export:partners
   ```

   Both return JSON. You can also open the D1 database in the Cloudflare dashboard and run SQL there.

To check that everything is wired up after deploying, a quick test from the terminal:

```bash
curl https://YOUR-URL/api/health
```

## Refresh the screenshots

With the local site running (`npm run dev`):

```bash
npx playwright install chromium   # once
npm run screenshots
```

This refreshes the gallery images in `docs/screenshots/` from <http://localhost:3000>. Set `SAKINAH_URL` to use a different address. The README banner at `docs/screenshots/banner.jpg` was composed from those desktop and phone home screenshots and is not rebuilt by the script.

## Project layout

```text
public/
  index.html              landing page, room idea, booking mock-up, waitlist
  partner.html            page and form for mosques and space owners
  thank-you.html          confirmation page after joining
  404.html
  favicon.svg
  robots.txt
  assets/
    css/styles.css        all styles, phone-first
    js/site.js            header, year, gentle reveal
    js/booking.js         booking ticket, day chips, waitlist submit
    js/thank-you.js       slot summary on the thank-you page
    js/partner.js         partner form submit
    fonts/                self-hosted woff2 subsets
    images/               room illustrations, patterns, social image
src/
  worker.js               API, validation, D1 queries, static asset fallback
migrations/
  0001_init.sql           D1 schema
scripts/
  screenshots.mjs         refreshes the README gallery
docs/screenshots/         banner and gallery images
wrangler.toml             Worker, assets, and D1 binding
```

## What is intentionally not here yet

- Real rooms, real availability, and real bookings
- Payments
- Email sending or a contact inbox
- User accounts
- An admin dashboard
- Analytics

These can wait until the answers show where the first room should be, and whether people would pay enough for it to exist.

## License

[MIT](LICENSE)

The fonts are licensed under the SIL Open Font License by their respective authors.
