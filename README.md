# TeamsUp

A Telegram bot and Mini App with a university timetable. It imports lessons from a Microsoft Teams / Outlook calendar, shows them by day and week, and reminds students before each lesson. The interface is in Ukrainian.

![Today, lesson details, settings and calendar export](docs/mobile.png)

![Desktop layout](docs/desktop.png)

The screenshots use demo data from `npm run seed`.

## Features

- Timetable by day and week, with the current lesson, its progress and cancelled lessons
- Join button for online lessons
- Reminders 5, 10, 15 or 30 minutes before a lesson and when it starts, with quiet hours
- Reminders can be turned off for a single lesson
- Export of a lesson or selected days to any calendar app (`.ics`)
- Light and dark themes, phone and desktop layouts
- Bot commands: `/start`, `/today`, `/week`
- Automatic calendar sync, including recurring, moved and removed events

## How it works

| Part | Stack | Purpose |
| --- | --- | --- |
| `apps/web` | React, TypeScript, Vite, Tailwind CSS | Telegram Mini App |
| `apps/server` | Node.js, Express, Telegraf, MongoDB | API, bot, reminders and sync schedule |
| `apps/parser` | Python, icalendar | Turns calendar events into lessons |
| `packages/shared` | TypeScript | Shared types and default settings |

The server checks the signature of Telegram `initData` on every API request. Calendar files open in the system browser, outside Telegram, so they use signed links that expire after 10 minutes.

## Run locally

You need Node.js 20+, Python 3.10+ and Docker (or your own MongoDB).

1. Create a bot with [@BotFather](https://t.me/BotFather).
2. Copy `.env.example` to `.env` and set `TELEGRAM_BOT_TOKEN`.
3. Install the dependencies and start the app:

```bash
npm install
pip install -r apps/parser/requirements.txt
docker compose up -d
npm run dev
```

The web app runs on http://localhost:5173 and the API on http://localhost:3000. The API accepts only requests from Telegram, so open the app through the bot: put a public HTTPS address of port 5173 (for example, from a tunnel) in `MINI_APP_URL`.

`npm run seed` fills the database with demo lessons. It deletes all existing lessons first.

### Calendar import

In Outlook on the web, open **Settings → Calendar → Shared calendars**, publish the calendar with **Can view all details**, and put the ICS link in `TEAMS_ICS_URL`. Anyone with this link can read the calendar, so keep it secret.

The parser expects event titles in this format: `Subject, room (type), group, teacher`. To check a calendar without saving it:

```bash
python apps/parser/teams_parser.py --dry-run calendar.ics
```

## Tests

```bash
npm run typecheck
npm test
pip install pytest
pytest apps/parser
```

## Deployment

The `Dockerfile` builds one image with the web app, server and parser. `fly.toml` is an example for Fly.io: change the app name, then set `TELEGRAM_BOT_TOKEN`, `MONGODB_URI`, `MINI_APP_URL` and `TEAMS_ICS_URL` as secrets. Run only one instance, otherwise reminders are sent twice.
