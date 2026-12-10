# Happy Home

**YOUR HOME. ORGANISED.**

Private family dashboard for chores, calendar, activities, meals, and climate — built for our Perth household. Next.js + SQLite on a home server; Smart M-Air over the local LAN (no Home Assistant).

## What you get

| Area | What it does |
|------|----------------|
| **Home** | Weather, today’s chores + XP, tonight’s plan, climate widget, smart updates, weekend idea teaser |
| **Calendar** | Multi-week view of chores, events, and activities |
| **Activities** | Activities jar with filters (home, outdoor, budget, tonight, weekend, food) |
| **Quick add (+)** | Add chore, activity, event, or note |
| **Climate** | Live AC control, presets, schedules, automations, history, diagnostics |
| **Recipes & shopping** | Recipes with effort scores; shopping list synced from upcoming dinners |
| **Profile** | Level/XP, weekly chore chart, Discord ID for bot tags |
| **Wall display** | `/wallpage` — rotating today / week / house status for a tablet or TV |
| **Admin** | `/admin` — manage users, chores, activities, events, notes, recipes, templates |
| **Discord bot** | Slash commands + Sunday evening chore reminder (optional) |

## Getting started

### 1. Env

```bash
cp .env.example .env.local
```

Set at least:

| Variable | Purpose |
|----------|---------|
| `DATABASE_URL` | SQLite path (default `./data/happy-house.db`) |
| `AUTH_SECRET` | Long random string for sessions |
| `AIRCON_OPERATOR_ID` | Stable UUID (max 36 chars) for WF-RAC |
| `AIRCON_1_HOST` / `AIRCON_2_HOST` | LAN IPs of the Wi‑Fi modules |
| `AIRCON_1_NAME` / `AIRCON_2_NAME` | Display names (e.g. Living, Bedroom) |
| `AIRCON_TIMEZONE` | Default `Australia/Perth` |

Optional Discord (`npm run bot`): `DISCORD_TOKEN`, `DISCORD_CLIENT_ID`, `DISCORD_GUILD_ID`, `DISCORD_REMINDER_CHANNEL_ID`, `DISCORD_SUNDAY_REMINDER_HOUR`.

### 2. Database + first user

```bash
npm install
npm run db:push
npm run db:create-user -- <username> <password>
```

### 3. Run locally

```bash
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

For climate history, timers, schedules, and automations, also run the worker (second terminal):

```bash
npm run climate:worker
```

## Features

### Chores & XP

- Recurring and one-off chores with assignees and effort values (EV)
- Check off on Home or Calendar; XP and level progress on Profile
- Templates for common chores; archive weekly points with `npm run points:archive-week`

### Calendar & events

- Day strip across multiple weeks
- Chores, family events, and scheduled activities in one place

### Activities jar

- Seeded ideas plus your own activities
- Filter by setting, budget, timing; “pick” UX for deciding what to do
- Home and wall surfaces surface weekend / tonight suggestions

### Recipes & shopping

- Recipes with ingredients, instructions, and EV (effort) scores
- Link “Make dinner” chores to a recipe
- Shopping list: add manually, tick off, or sync ingredients from upcoming dinner chores

### Smart updates

- Rain-aware chore nudges (e.g. outdoor work when wet)
- Climate heads-up from upcoming schedules and automations on the home dashboard

### Wall display (`/wallpage`)

Rotating screens for a kitchen tablet or TV: today’s chores, week overview, house status (weather, climate, XP, garden reminders, weekend idea).

### Discord bot (optional)

```bash
npm run bot
```

Slash commands include `today`, `chores`, `shopping`, `meals`, `recipes`, `activities`, `temp`, `cooldown`, `heatup`, `usage`. Sunday evening `@everyone` chore reminder uses Perth time (channel + hour configurable).

---

## Climate (Smart M-Air)

Happy House talks to Mitsubishi Heavy **Smart M-Air** units over the local LAN (WF-RAC API on port `51443`). No Home Assistant required.

1. Give each Wi‑Fi module a DHCP reservation.
2. Fill `AIRCON_*` in `.env.local` (see above).
3. Confirm the machine running Next.js (including WSL) can reach those IPs on port 51443.
4. Open **More → Climate**.

### Overview

- Per-room power, mode, fan, setpoint
- Auto-off timers and quick actions
- Suggestions from schedules / automations
- Advanced controls (airflow / 3D auto / self-clean cancel where supported)
- Diagnostics: worker heartbeat, last history / timer / schedule / automation ticks, per-unit connectivity

### Presets

- Multi-room presets with icons/colors
- Apply, duplicate, delete; pin and reorder on the home climate widget
- Restore defaults

### Schedules

- Recurring days, start/end times
- Apply a preset or custom per-room settings
- Enable/disable, run now, conflict list, execution activity log

### Automations (Auto tab)

Rules are **saved disabled** until you turn them on. Use **Dry-run** to see `would_run` / `skip` / `blocked` / `notify` without sending commands.

| Trigger | Behaviour |
|---------|-----------|
| **Threshold** | Cool/heat when indoor temp is above/below a setpoint (day/time window, hysteresis, cooldown) |
| **Adaptive bedtime** | Plans start from cooling history so the room is ready by a target time (earliest / latest / fallback) |
| **Weather suggest** | Hot-forecast suggestion only (no automatic write) |
| **Weather auto** | Opt-in automatic action on hot forecast |
| **Natural cooling** | Notify when outdoor is cooler than indoor by a delta |
| **Long running** | Notify when a unit has been on for many hours |

Templates cover common cases (bedroom comfort, workday cooling, adaptive bedtime, heatwave, natural cooling, long-running alert). Build custom rules with the step wizard.

### History

- Charts and insights over selectable ranges
- Overlay markers for schedule and automation events
- Requires the climate worker for ongoing collection

### Conflict precedence

Higher authority always wins:

1. **Manual** commands and applied **presets**
2. Active **overrides** / schedule ownership (`until_next` — manual wins until the next scheduled start)
3. **Schedules** (overlapping schedules warn but are allowed; end actions skip when a later start owns the unit)
4. **Automations** — blocked during recent manual/preset grace and when a schedule owns the unit; among automations, priority is adaptive → threshold → weather auto → suggest → natural cooling → long running

### Climate worker

History, persistent auto-off timers, schedules, and automations need the background service. Live LAN controls still work without it.

**Development (two terminals):**

```bash
npm run dev
npm run climate:worker
```

**Production:**

```bash
npm run build
npm run start
npm run climate:worker
```

Keep `climate:worker` under a process manager (systemd, pm2, etc.). The climate page warns when the worker heartbeat is stale.

| Variable | Default | Purpose |
|----------|---------|---------|
| `CLIMATE_POLL_MS` | `300000` (5 min) | History collection interval |
| `CLIMATE_TIMER_MS` | `15000` (15 s) | Timers + schedule execution |
| `CLIMATE_AUTOMATION_MS` | `60000` (1 min) | Automation evaluation |
| `CLIMATE_HEARTBEAT_MS` | `30000` (30 s) | Heartbeat freshness for diagnostics |

---

## Production (Raspberry Pi / Docker)

Phase 7 adds multi-arch Docker images, Compose, systemd units, scheduled backups, password hashing, and cross-process climate locks.

See **[docs/raspberry-pi.md](docs/raspberry-pi.md)** for install, update, backup, and troubleshooting.

Prefer **GHCR multi-arch images** (GitHub Actions) — do not build on a 1GB Pi.

```bash
cp .env.example .env
# AUTH_SECRET, AIRCON_*, ALLOWED_ORIGINS, HAPPY_HOUSE_IMAGE=ghcr.io/…/happy-house:tag
mkdir -p data backups && sudo chown -R 1001:1001 data backups
docker pull "$HAPPY_HOUSE_IMAGE"
docker buildx imagetools inspect "$HAPPY_HOUSE_IMAGE" | grep linux/arm64
docker compose run --rm -e HH_SERVICE=migrate web
docker compose run --rm -e HH_SERVICE=migrate-passwords web   # against container DB
docker compose up -d web worker backup
```

## Scripts

| Script | Purpose |
|--------|---------|
| `npm run dev` / `build` / `start` | Next.js app |
| `npm run climate:worker` | Climate history, timers, schedules, automations |
| `npm run bot` | Discord bot |
| `npm run db:migrate` | Idempotent schema patches (run before services) |
| `npm run db:push` / `db:generate` | Dev schema tooling (avoid destructive push in prod) |
| `npm run db:create-user -- <user> <pass>` | Create a login (scrypt hash) |
| `npm run db:migrate-passwords` | Upgrade plaintext passwords → scrypt |
| `npm run db:backup` | Consistent SQLite backup + retention prune |
| `npm run points:archive-week` | Archive weekly XP |
| `npm test` / `test:watch` | Vitest |

```bash
npm test
```

**Node:** 22 LTS (see `.nvmrc`, `package.json` engines).
