# Mileage

Mileage tracking for the Button Up Media team. People log the drives they make for work in their own cars, the app works out the miles and what they're owed, and admins see it all, adjust it, and mark it paid on payday.

Built like Back of House (Next.js App Router, Auth.js, Postgres on Neon, Vercel), with the same Spotify-style dark design, in yellow.

## What it does

**Everyone**
- Sign up with email and password, or with Google. Accounts on `@buttonupmedia.com` are in right away; anyone else waits for an admin's OK (changeable in Settings).
- A first-run setup: home base (where trips start), Google Calendar, Add to Home Screen, notifications.
- **Log a trip**: pick the day, start (home by default, or anywhere), then stops: a client and which of its locations, another location of the same client, another client, or any other place with a note on what it was for. Round trip is on by default. Miles come from Google's driving routes and are shown per leg as you build it.
- Shoots on your Google Calendar (any event with "shoot" in the title, like "Brewing Buddha shoot") show up on Home, matched to the client by name. Once the shoot is over you get a push: "Log the drive". Tapping it opens the trip with the client filled in.
- Trips list, trip details, what's owed for the next check, totals for the year.

**Admins** (Juan, plus anyone in `ADMIN_EMAILS` or made admin on the Team tab)
- **Payroll**: what's owed, by person, for the next payday. "Paid" per person or "Mark all paid" moves those trips to Paid as one payout (undoable).
- **Trips**: everyone's trips, filtered by person, client, owed or paid. Edit any trip's miles, day, status, with a note the employee sees.
- **Clients**: add clients (name, color) with at least one location each; add, change or remove locations; archive clients.
- **Team**: approve or decline sign-ups, make admins, turn accounts off.
- **Settings**: the rate per mile (starts at $0.50; choose whether it applies to owed trips too), the payday schedule (every other Thursday from Dec 24, 2026, 9 AM Eastern), sign-up rules, your own notifications, and the status of each connection.
- Email and push when someone logs a trip. Email and push on payday morning with who's owed what.

## Setup

### 1. Database (Neon)
In Vercel: Storage → Create → Neon Postgres, connected to this project. That sets `DATABASE_URL`. Then redeploy.

You don't have to run anything by hand: every Vercel build runs the migration first (the `vercel-build` script), so connecting the database and redeploying creates the tables. `npm run db:migrate` does the same from your own computer. It's safe to run again (everything is `create ... if not exists`).

The same build also loads the client list in `db/clients.json` (Button Up's clients and their locations), once per client. Each address gets its map pin from Google when `GOOGLE_MAPS_API_KEY` is set, otherwise from the US Census geocoder or OpenStreetMap, and the build log shows where every pin landed. A client whose addresses can't all be found is tried again on the next build. Clients already loaded, or added in the app under the same name, are left alone, so edit clients in the app (Admin → Clients) rather than in the file. To add a new client from the file, give it a new `key`.

### 2. Environment variables
In Vercel → Settings → Environment Variables. Never put them in the repo. `.env.example` lists every one with notes.

| Variable | Needed | What it is |
| --- | --- | --- |
| `DATABASE_URL` | yes | Set by the Neon integration |
| `AUTH_SECRET` | yes | `openssl rand -base64 33`. It also encrypts calendar tokens, so don't change it later |
| `ADMIN_EMAILS` | yes | Comma-separated. Defaults to `juan.h@buttonupmedia.com`. Add the other owner's email here |
| `APP_URL` | yes | The site address, like `https://mileage.buttonupmedia.com` (links in emails) |
| `CRON_SECRET` | yes | Any long random string. Vercel sends it with scheduled jobs |
| `AUTH_GOOGLE_ID`, `AUTH_GOOGLE_SECRET` | for Google sign-in and Calendar | See step 3 |
| `GOOGLE_MAPS_API_KEY` | recommended | See step 4 |
| `RESEND_API_KEY` or `SMTP_HOST`/`SMTP_PORT`/`SMTP_USER`/`SMTP_PASS` | for email | See step 5 |
| `MAIL_FROM` | with email | Like `Mileage <mileage@buttonupmedia.com>` |
| `VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY` | no | Push keys. Made and stored automatically if empty |

### 3. Google sign-in and Calendar
In Google Cloud Console, in a project for this app:
1. APIs & Services → Library → enable **Google Calendar API**.
2. OAuth consent screen: **External** (so people with Gmail accounts can sign in), app name "Mileage", add the scope `.../auth/calendar.events.readonly`. Publish it when you're ready for everyone; while it's in Testing only listed test users can sign in.
3. Credentials → Create OAuth client ID → Web application. Authorized redirect URIs:
   - `https://YOUR-DOMAIN/api/auth/callback/google`
   - `https://YOUR-DOMAIN/api/calendar/callback`
4. Put the client ID and secret in `AUTH_GOOGLE_ID` and `AUTH_GOOGLE_SECRET`.

The calendar connection only reads events, and only events whose title has "shoot" in it are stored. To use a separate OAuth client for calendars (say, an Internal one in the Button Up Workspace), set `GOOGLE_CALENDAR_CLIENT_ID`/`GOOGLE_CALENDAR_CLIENT_SECRET`.

### 4. Maps
Without a key, address search uses OpenStreetMap and miles come from the public OSRM router. That works but is rougher. A street number OpenStreetMap doesn't have (common on rural roads) is looked up in the US Census address ranges, which place it along the right block rather than on the exact rooftop. With `GOOGLE_MAPS_API_KEY` (enable **Places API (New)** and **Routes API**, and restrict the key to those two APIs), addresses and miles come from Google. Leg distances are cached, so repeat routes don't cost anything. If maps can't be reached at all, the app falls back to a straight-line estimate and marks the trip so an admin can check it.

If the search still can't find someone's home, set it directly: add `HOME_BASE_SET` in Vercel (Production) with `{"email":"name@example.com","address":"123 Farm Rd, Homestead, FL 33030","lat":25.5,"lng":-80.4}` and redeploy. It is applied once, the person can change it afterwards, and the setting can be deleted once the build log says "Home base: saved". Keep home addresses out of this repository.

### 5. Email
Either [Resend](https://resend.com) with `buttonupmedia.com` verified (`RESEND_API_KEY`), or SMTP: for Google Workspace, `SMTP_HOST=smtp.gmail.com`, `SMTP_PORT=465`, the sending account as `SMTP_USER` and an app password as `SMTP_PASS`. Without email the app still works; sign-up confirmation links are printed in the Vercel logs instead.

Use **Send me a test email** in Settings to check it.

### 6. Scheduled jobs
`vercel.json` runs two jobs:
- `/api/cron/calendar` every 15 minutes: syncs calendars and sends "log your drive" reminders. This needs the Vercel **Pro** plan (Hobby only runs jobs once a day).
- `/api/cron/payroll` hourly on Thursdays: on payday at 9 AM Eastern, emails and pushes admins what's owed. It only sends once per payday.

### 7. Phones
On iPhone, notifications only work from the Home Screen app (Safari → Share → Add to Home Screen, then open it from there). The setup walks people through it, and **Me** has a test button.

## Working on it

```bash
npm run dev
```

Needs a `.env.local` with at least `DATABASE_URL` and `AUTH_SECRET` (a local Postgres works). Without Google keys, only email sign-in shows. Without email, confirmation links are printed in the terminal.

`npm run icons` redraws the app icons in `public/icons` from `src/lib/mark.js`.

## Notes
- Times and paydays are Eastern time.
- A trip's rate is saved with it. Changing the rate only changes owed trips if you tick that box.
- Owners can delete their own trips until they're paid. Admins can edit or delete any trip; edits keep the original calculated miles and show the employee who changed it and why.
- The app doesn't poll or track location: it refreshes when you come back to it, animations stay short, and the service worker only handles notifications, so it's easy on batteries.
