# Happy Home on Raspberry Pi

Guide for 24/7 LAN deployment on a **Raspberry Pi 3 Model B+ (1GB)** and portable to Pi 4/5, mini PCs, and AMD64 servers.

This document does **not** claim the image was runtime-tested on a physical Pi unless you have done so yourself.

## Architecture

Three long-running processes (plus a backup daemon) share one SQLite database on local storage:

| Service | Role |
|---------|------|
| **web** | Next.js production server (`:3000`) |
| **worker** | Climate history, timers, schedules, automations |
| **backup** | Daily SQLite snapshots (Compose service / systemd timer) |
| **bot** (optional) | Discord slash commands + Sunday reminder |

Do **not** put the SQLite files on NFS/SMB. Mount the whole data directory so `-wal` / `-shm` stay beside the `.db`.

Suggested container path: `/app/data/happy-house.db`

## Requirements

- Raspberry Pi OS **Lite 64-bit** (Bookworm+) recommended
- Node.js **22 LTS** for native installs (see `.nvmrc`)
- For Docker: Docker Engine + Compose plugin
- LAN reachability to Smart M-Air modules on TCP **51443**
- Outbound HTTPS for weather + Discord (bot)

**Native build note:** `better-sqlite3` needs a C/C++ toolchain when prebuilds are missing (`python3`, `make`, `g++`). Images are built **per architecture** in CI — never copy `node_modules` from Windows/AMD64 onto ARM64.

### Memory (estimates, not measurements)

On a 1GB Pi 3B+, expect roughly:

- Linux + Docker overhead
- Next standalone web process
- Climate worker
- Backup daemon (idle most of the day)
- Optional Discord bot

Prefer **SSD/USB boot** over SD card for durability. Keep backups off the boot media.

Avoid: Redis, Postgres, local AI, `next dev`, TypeScript watchers, extra monitoring containers.

**Do not build Docker images on the Pi.** Use GitHub Actions → GHCR (`linux/amd64` + `linux/arm64`). On-device `docker compose build` often OOMs a 1GB Pi 3.

## Option A — Docker Compose (pull GHCR)

### 1. OS prep

```bash
sudo apt update && sudo apt upgrade -y
curl -fsSL https://get.docker.com | sh
sudo usermod -aG docker "$USER"
# log out/in
```

### 2. Configure

```bash
git clone <your-repo> happy-house && cd happy-house
cp .env.example .env
# Edit .env — AUTH_SECRET, AIRCON_*, ALLOWED_ORIGINS=<pi-lan-ip>,
# HAPPY_HOUSE_IMAGE=ghcr.io/<owner>/happy-house:<tag>
# DATABASE_URL=/app/data/happy-house.db

# Container runs as uid 1001 — host dirs must be writable by that user.
mkdir -p data backups
sudo chown -R 1001:1001 data backups
chmod 775 data backups
```

Set `ALLOWED_ORIGINS` to the Pi’s LAN IP (and any hostname you use), e.g. `192.168.1.50`.

Keep `AIRCON_OPERATOR_ID` stable when migrating an existing install.

### 3. Pull image (preferred)

```bash
echo "$GHCR_TOKEN" | docker login ghcr.io -u USERNAME --password-stdin
export HAPPY_HOUSE_IMAGE=ghcr.io/OWNER/happy-house:latest   # or sha-… / v…
docker pull "$HAPPY_HOUSE_IMAGE"

# Confirm ARM64 is in the index (required on Raspberry Pi):
docker buildx imagetools inspect "$HAPPY_HOUSE_IMAGE" | grep linux/arm64
```

If `linux/arm64` is missing, do **not** run that tag on the Pi — re-run the Publish image workflow.

Local `docker compose build` on the Pi is a last resort only (`FORCE_LOCAL_BUILD=1` in `./deploy/install.sh`).

### 4. Migrate + start

Always run migrations and password upgrades **inside the container** so they use `/app/data/happy-house.db` (not a host-relative path):

```bash
docker compose run --rm -e HH_SERVICE=migrate web
docker compose run --rm -e HH_SERVICE=migrate-passwords web
docker compose up -d web worker backup
# Optional Discord:
ENABLE_DISCORD=1 docker compose --profile discord up -d bot
```

Or: `./deploy/install.sh` (pulls GHCR, chowns dirs, migrate, migrate-passwords, starts web/worker/backup).

### 5. Health

```bash
curl -s http://PI_LAN_IP:3000/api/health
docker compose ps
docker compose logs -f --tail=100 web worker backup
```

Docker healthchecks mark status; they do **not** by themselves restart an unhealthy container unless you add external tooling. `restart: unless-stopped` covers process crashes.

### Update

```bash
export HAPPY_HOUSE_IMAGE=ghcr.io/OWNER/happy-house:sha-........
./deploy/update.sh
```

Update flow: pull → verify arm64 → stop → **backup (in container)** → migrate (in container) → start → health check.

Rollback: redeploy a previous image tag **and** restore a compatible DB backup from `./backups` if schema moved forward.

### Backups

**Automated:** Compose service `backup` runs `backup-daemon` daily at `BACKUP_HOUR` (default `3`, timezone `TZ`, default `Australia/Perth`). Retention: `BACKUP_KEEP_DAILY` (14) + `BACKUP_KEEP_WEEKLY` (4).

```bash
docker compose logs backup
ls -la backups/
```

**Manual:**

```bash
docker compose run --rm -e HH_SERVICE=backup web
```

Copy `./backups/*.db` to another physical device (not only the same SD card).

Restore (services stopped):

```bash
docker compose stop web worker backup bot
cp backups/happy-house-….db data/happy-house.db
rm -f data/happy-house.db-wal data/happy-house.db-shm
sudo chown -R 1001:1001 data backups
docker compose up -d web worker backup
```

## Option B — systemd + Node (lighter on 1GB RAM)

Prefer copying an **ARM64 CI/standalone build** onto the Pi. If you must compile on-device:

1. Install Node 22 (nodesource or nvm).
2. Create user `happyhouse` (uid **1001** if you also use Docker volumes), app dir `/opt/happy-house`.
3. On the Pi (or an ARM64 builder):

   ```bash
   npm ci                 # full install — need build tools for next build
   npm run build
   npm prune --omit=dev   # optional shrink after build
   ```

   Do **not** run `npm ci --omit=dev` *before* `npm run build` — Next/TypeScript build deps will be missing.

4. Place `.env` with `DATABASE_URL=/opt/happy-house/data/happy-house.db`.
5. As the service user (same DB path the services use):

   ```bash
   npm run db:migrate
   npm run db:migrate-passwords
   ```

6. Install units from `deploy/systemd/`:

```bash
sudo cp deploy/systemd/*.service deploy/systemd/*.timer /etc/systemd/system/
sudo systemctl daemon-reload
sudo systemctl enable --now happy-house-web happy-house-worker
sudo systemctl enable --now happy-house-backup.timer
# optional: happy-house-bot
systemctl list-timers | grep happy-house
```

For the web unit, point `ExecStart` at the standalone server (`node server.js` after copying `.next/standalone` layout) or `npm run start` if you keep a full install.

Logs: `journalctl -u happy-house-web -f`

## Security

- Passwords use **scrypt**. Upgrade legacy plaintext **inside the same environment that mounts the live DB** (`HH_SERVICE=migrate-passwords` or `npm run db:migrate-passwords` under systemd). Login also rehashes on successful plaintext match.
- LAN HTTP: leave `AUTH_COOKIE_SECURE=false`. Enable only behind HTTPS.
- Do **not** port-forward the app to the public internet. Use VPN / Tailscale later if needed.
- Never commit `.env` or database files.

## Networking

- DHCP reservations for the Pi and each AC module
- Pi must reach `AIRCON_*_HOST:51443`
- Phone/PC browsers use `http://PI_LAN_IP:3000`
- CSRF: set `ALLOWED_ORIGINS` to those hosts (no wildcards)

## Troubleshooting

| Symptom | Check |
|---------|--------|
| Login cookie missing on LAN | `AUTH_COOKIE_SECURE` must be false on HTTP |
| Server Actions blocked | `ALLOWED_ORIGINS` includes the browser host |
| Permission denied on DB/backups | `sudo chown -R 1001:1001 data backups` |
| Worker “offline” | `docker compose logs worker`; heartbeat table; `CLIMATE_*` intervals |
| Unit “offline” | LAN to `:51443`; not the same as worker offline |
| SQLITE_BUSY | Ensure one data dir; busy_timeout enabled; avoid network FS |
| Discord silent | compose profile `discord`; token/guild env; bot health in `/api/health` |
| No daily backups | `docker compose ps backup`; `BACKUP_HOUR` / `TZ`; or systemd `happy-house-backup.timer` |
| Image won’t run on Pi | `docker buildx imagetools inspect … \| grep linux/arm64` |

## SD card vs SSD

SQLite + Docker logs wear SD cards. Prefer USB SSD boot. Keep off-box copies of `./backups`.
