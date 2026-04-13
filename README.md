# Tandem

A couples activity-planning app. Quickly agree on what to do together without the "what do you want to do?" loop.

## Stack

- **SvelteKit + TypeScript** — frontend and API in one project
- **PostgreSQL** — in Docker
- **Socket.io** — real-time sync between partners
- **Tailwind CSS** — dark stone/warm theme
- **Web Push (VAPID)** — push notifications

## Running

```bash
./tandem.sh start     # start DB + app (PM2)
./tandem.sh stop      # stop everything
./tandem.sh restart   # restart app only
./tandem.sh logs      # tail logs
./tandem.sh migrate   # run pending DB migrations
```

App runs at **http://localhost:3000**. Accessible via Tailscale at your node's hostname.

## Dev

```bash
npm run dev           # run without PM2 (logs to terminal)
npm test              # run tests
npm run db:migrate    # run pending migrations
npm run db:reset      # drop and rebuild DB (dev only)
npm run db:seed       # seed user accounts
npm run generate-vapid # generate VAPID keys for push notifications
```

## Environment

Copy `.env.example` to `.env` and fill in:

- `DATABASE_URL` — PostgreSQL connection string
- `JWT_SECRET` — random string, min 32 chars
- `PLEX_URL` / `PLEX_TOKEN` — for Watch Together mode
- `VAPID_*` — for push notifications (generate with `npm run generate-vapid`)
- `GOOGLE_CLIENT_ID` / `GOOGLE_CLIENT_SECRET` — for Google Calendar sync

## Features

### Working

- **Activities** — create, edit, delete. Fields: title, description, effort, location (Home/Out), duration, tags, photo URL
- **Scoring** — both partners score independently (1–10). Scores hidden until both submit. Activity moves to "ready" once scored
- **Requests** — scoring queue, incoming schedule proposals, deletion requests, outgoing sent requests
- **Right Now — Activities mode** — real-time swipe session to pick an activity. Partners vote simultaneously, bracket-style winner selection
- **Right Now — Watch Together** — browse Plex library, filter by type/genre/duration, swipe to pick something to watch
- **Scheduling** — propose a date/time for an activity. Partner accepts/declines from Requests tab
- **Google Calendar sync** — accepted schedules write to both partners' calendars
- **Settings** — push notification toggle, PIN change, Google Calendar connect/disconnect, data export/import, bug/suggestion submission
- **Push notifications** — via VAPID/Web Push (install as PWA for full support)
- **PWA** — installable via Safari → Share → Add to Home Screen

### Incomplete / Next Up

- **Activity form — status field** — the status dropdown is shown on the create form but shouldn't be; new activities should always start as `scoring`
- **Tag management** — tags can be created and used but there's no way to view, rename, or delete existing tags globally
- **Activity archive view** — activities can be marked archived but there's no history/archive page to browse them
- **Partner info in settings** — no visible UI showing who you're paired with
- **Scheduling timezone** — the datetime picker saves in local time but doesn't surface the timezone, which can cause confusion
- **FilterBar — multi-tag filter** — currently filters by one tag at a time; should support selecting multiple tags
- **Score editing** — once both partners have scored, there's no way to revise a score
- **Pending request editing** — can't edit or cancel a pending schedule proposal after sending
- **Watch Together — thumbnail proxy** — poster images are served directly from `PLEX_URL` (localhost), so they won't load on other devices (e.g. phone via Tailscale). Needs a server-side proxy route

### Known Bugs

- Activity creation errors (API validation failures) are swallowed — the user sees nothing if the form submits with bad data
- Schedule date/time picker can overflow off-screen on small phones in landscape
