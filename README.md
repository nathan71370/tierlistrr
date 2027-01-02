<div align="center">

<img src="public/icons/icon-192.png" width="96" alt="" />

# Tierlistrr

**Rank anything as a tier list, together.**

Cheeses, hot sauces, movies: the creator adds the items, every signed-in participant drags them into tiers, and everyone can compare the rankings and the average leaderboard.

[![CI](https://github.com/nathan71370/tierlistrr/actions/workflows/ci.yml/badge.svg)](https://github.com/nathan71370/tierlistrr/actions/workflows/ci.yml)
[![Docker image](https://github.com/nathan71370/tierlistrr/actions/workflows/docker-publish.yml/badge.svg)](https://github.com/nathan71370/tierlistrr/actions/workflows/docker-publish.yml)
[![MIT license](https://img.shields.io/badge/license-MIT-black)](LICENSE)

<a href="https://buymeacoffee.com/AzRoDoRzA"><img src="https://cdn.buymeacoffee.com/buttons/v2/default-yellow.png" alt="Buy Me a Coffee" height="40"></a>

</div>

![A shared tier list: items dragged into coloured tiers, and those still waiting to be ranked](docs/screenshots/board.png)

Self-hostable, no third-party account required, a single SQLite file for storage. PRs welcome.

## What it does

- **Tier lists** with custom tiers (label + color) and a drag-and-drop board
- **Multi-user** — one shared list, one ranking per participant
- **Average leaderboard** — aggregated consensus ranking across participants,
  with tiers you can opt out of the average (e.g. a “never watched” row)
- **Public & shareable** — anyone can view via a link; sign in to participate
- **Passwordless auth** — email one-time code, and/or single sign-on with any OpenID Connect provider
- **Images** — upload your own, or **generate them with AI**
  (item names via an LLM, pictures via Pollinations), processed in the background
- **i18n** — fully translated via message files; switch language with the
  header button (English & French included, easy to add more)
- **Self-hosted** — Docker / Docker Compose, single data volume

| | |
| --- | --- |
| ![The home page: every tier list with a preview of its items](docs/screenshots/home.png) | ![The average leaderboard across all participants](docs/screenshots/average.png) |
| ![A board in the dark theme](docs/screenshots/board-dark.png) | <img src="docs/screenshots/phone.png" width="320" alt="A board on a phone" /> |

See the [**walkthrough**](docs/walkthrough.md) for how it all fits together.

> 🌍 **Speak another language?** Adding one is the easiest way to contribute — no
> code required, just a JSON file. See [_Add a language_](#internationalization)
> below or open a [🌍 language issue](https://github.com/nathan71370/tierlistrr/issues/new?template=add_a_language.yml).

## Install

Run the prebuilt image — no clone, no build:

```bash
docker run -d --name tierlistrr -p 3000:3000 \
  -v tierlistrr-data:/data \
  ghcr.io/nathan71370/tierlistrr:latest
```

Open <http://localhost:3000>. Sign-in codes are printed to the container logs
until you configure SMTP, so you can log in right away. For a production setup
(reverse proxy, email, AI), use the provided [`compose.yaml`](compose.yaml) —
see [With Docker Compose](#with-docker-compose) below.

### With Docker Compose

The repo ships a multi-stage `Dockerfile` (Next.js standalone, non-root) and a
`compose.yaml`. Persist the named volume `tierlistrr-data` (mounted at `/data`) —
it holds the SQLite database and uploaded images.

#### Prebuilt image (recommended)

A multi-stage image is published to the GitHub Container Registry on every push
to `main` and every `v*` tag:

```bash
docker pull ghcr.io/nathan71370/tierlistrr:latest
```

The provided `compose.yaml` already references it, so you can start without a
local build:

```bash
docker compose up -d
```

Tags: `latest` (main), `sha-<short>` (per commit), and `x.y` / `x.y.z` for
version tags.

#### Build it yourself

Prefer building from source? Flip the `image`/`build` lines in `compose.yaml`
(see the comment there) and run:

```bash
docker compose up -d --build
```

The provided `compose.yaml` is ready for [Komodo](https://komo.do) and includes
[Traefik](https://traefik.io) labels. **Nothing domain-specific is hardcoded** —
the router host comes from `TIERLISTRR_HOST` and all secrets from the
environment, so you can deploy straight from a git-linked stack without editing
the file. Set at least `TIERLISTRR_HOST` (and `APP_URL` if the public address is
not `https://$TIERLISTRR_HOST`) in your platform's environment. Not using Traefik? Comment out
the `networks`/`labels` and uncomment the `ports` mapping.

## Configuration

All configuration is via environment variables. Copy `.env.example` and fill in
what you need — everything is optional; set `APP_URL` as soon as the app is
reached through a domain.

| Variable | Purpose | Default |
| --- | --- | --- |
| `APP_URL` | **Public app URL** — must match the browser origin (cookies / CSRF); required for single sign-on. In `compose.yaml` it is auto-derived from `TIERLISTRR_HOST` | inferred from request |
| `APP_TRUSTED_ORIGINS` | Extra trusted origins, comma-separated (e.g. apex + `www`) | — |
| `WHITELIST_PATH` | Path to the sign-in allowlist file (one email or `@domain` per line). Unset = open | — |
| `WHITELIST_HOST_FILE` | `compose.yaml` only — **absolute host path** of that file; it is mounted at `/config/whitelist.txt` and sets `WHITELIST_PATH` | — |
| `OIDC_ISSUER` | Enables [single sign-on](#single-sign-on-openid-connect) — your provider's issuer URL | — |
| `OIDC_CLIENT_ID` / `OIDC_CLIENT_SECRET` | The client registered at the provider (required with `OIDC_ISSUER`) | — |
| `OIDC_PROVIDER_NAME` | Name shown on the sign-in button ("Continue with …") | `SSO` |
| `OIDC_SCOPES` | Scopes to request, space-separated | `openid profile email` |
| `OIDC_ONLY` | `true` = the provider is the only way in (no emailed code) | `false` |
| `OIDC_AUTO_SIGN_IN` | `true` = visitors already signed in at the provider are signed in here without a click | `false` |
| `HOME_URL` | Address of a start page listing your apps: signed-in people get a home button in the header that leads there. No button without it | — |
| `DATA_DIR` | Directory for the SQLite database **and** uploaded images | `./data` |
| `DATABASE_URL` | Explicit libSQL URL (e.g. `file:/var/lib/tierlistrr/app.db`) | derived from `DATA_DIR` |
| `PORT` | HTTP port | `3000` |
| `SMTP_HOST` / `SMTP_PORT` | SMTP server for OTP emails (Gmail: `smtp.gmail.com` / `587`) | — |
| `SMTP_USER` / `SMTP_PASS` | SMTP credentials (Gmail: address + **app password**) | — |
| `SMTP_FROM` | From address for emails | `SMTP_USER` |
| `GROQ_API_KEY` | Enables AI item generation (free key at [console.groq.com](https://console.groq.com)) | — |
| `GROQ_MODEL` | LLM model | `llama-3.3-70b-versatile` |
| `GROQ_BASE_URL` | OpenAI-compatible endpoint | `https://api.groq.com/openai/v1` |
| `POLLINATIONS_TOKEN` | Pollinations secret key `sk_…` (higher image rate limits, server-side) | — |
| `POLLINATIONS_BASE_URL` | Image service base URL | `https://image.pollinations.ai` |
| `IMAGE_CONCURRENCY` | Parallel background image downloads | `2` |
| `TIERLISTRR_HOST` | Public hostname used by the Traefik router rule in `compose.yaml` | `tierlistrr.example.com` |

### Authentication & email

Auth is passwordless: users enter their email and receive a 6-digit code. To send
real emails, configure SMTP. With Gmail / Google Workspace, use
`smtp.gmail.com:587`, your address as `SMTP_USER`, and an
[App Password](https://myaccount.google.com/apppasswords) as `SMTP_PASS`
(the regular account password won't work). Without SMTP, codes are logged to the
container output.

> **Behind a reverse proxy?** Set `APP_URL` to your public URL (e.g.
> `https://tierlistrr.example.com`) — it must match the browser origin, otherwise
> sign-in and sign-out are refused with a `403`. With the provided
> `compose.yaml` this is handled automatically as long as `TIERLISTRR_HOST` is set.

> **Upgrading from a version that used better-auth?** The database is kept as is. `BETTER_AUTH_URL`
> and `BETTER_AUTH_TRUSTED_ORIGINS` are still read under their old names;
> `BETTER_AUTH_SECRET` is no longer used. Everyone signs in once more, and with
> single sign-on the redirect URI registered at your provider becomes
> `<APP_URL>/auth/callback`.

To make the app **invite-only**, point `WHITELIST_PATH` at a text file listing
who may sign in — one entry per line, exact addresses and/or domains, `#` for
comments:

```
alice@example.com
@yourteam.com     # anyone at yourteam.com
```

Anyone not on the list can't request a code or create an account. The file is
re-read on every attempt, so adding someone needs no restart. Leave
`WHITELIST_PATH` unset for an open instance; if it *is* set but the file can't
be read (or lists nothing), every sign-in is refused rather than silently
letting everyone in.

With `compose.yaml`, set `WHITELIST_HOST_FILE` to the file's **absolute path on
the host** instead — it is mounted read-only at `/config/whitelist.txt`. Create
it before the first `up`, otherwise Docker creates a directory in its place:

```bash
install -Dm644 /dev/null /srv/tierlistrr/whitelist.txt
echo 'you@example.com' >> /srv/tierlistrr/whitelist.txt
```

### Single sign-on (OpenID Connect)

Tierlistrr can delegate sign-in to any OpenID Connect provider — Authentik,
Keycloak, Authelia, Pocket ID, Zitadel… — next to the emailed code or instead
of it. It uses the authorization code flow with PKCE, as a confidential client.

1. **Register a client** at your provider (type: web / confidential) with:
   - redirect URI: `https://tierlistrr.example.com/auth/callback`
   - post-logout redirect URI: `https://tierlistrr.example.com/`
   - scopes: `openid profile email`
2. **Set the variables** and restart:

   ```bash
   OIDC_ISSUER=https://id.example.com          # exactly as the provider publishes it (Authentik's ends with a slash)
   OIDC_CLIENT_ID=tierlistrr
   OIDC_CLIENT_SECRET=…
   OIDC_PROVIDER_NAME=Authentik                # optional: label of the button
   ```

The sign-in dialog now offers **Continue with Authentik** above the emailed
code. Two optional switches:

- `OIDC_ONLY=true` — the emailed code disappears: the "Sign in" button goes
  straight to the provider, and names are managed there (no in-app rename).
  SMTP is no longer needed, and sessions opened earlier with an emailed code
  end.
- `OIDC_AUTO_SIGN_IN=true` — when a visitor arrives, the app asks the provider
  once, without showing anything (`prompt=none`), whether it already knows
  them; if so they are signed in without a click, otherwise they simply stay
  anonymous. Lists remain readable by everyone either way.

How it behaves:

- **Who may sign in** is decided by your provider (restrict the client to a
  group there). The `WHITELIST_PATH` allowlist, if set, still applies on top
  when an account is created.
- **Existing accounts are kept.** A person who already signed in with an emailed
  code is recognised by their email address the first time they come through
  the provider (it must present the address as verified, `email_verified`), and
  keeps their lists and rankings. After that they are matched by the provider's
  stable identifier (`sub`), so a later change of address doesn't matter.
- **The provider stays in charge.** Once its access token has expired, the app
  renews it with the refresh token before trusting the session again; if the
  provider refuses (account disabled, access removed, signed out there), the
  person is signed out here on their next request. With short-lived access
  tokens this takes minutes. Some providers only issue refresh tokens when
  asked: add `offline_access` to `OIDC_SCOPES` if sessions end when the access
  token expires. The session lives in an encrypted cookie, one per device.
- **Sign-out** also signs out at the provider when it advertises an
  `end_session_endpoint`, then comes back to the app.
- **My account**: when the provider announces its own account page
  (`account_endpoint` in its discovery document, on the issuer's origin), the
  header shows a "My account" link for people signed in through it. It goes
  through `/auth/account`, which redirects to that page and lets it link back.
  With any other provider, and for emailed-code sessions, there is no link.
- The name, picture and email come from the provider at each sign-in.
- An account is only created for an address the provider presents as verified
  (`email_verified`).

### AI images (optional)

With `GROQ_API_KEY` set, a **Generate** button appears: the LLM proposes items
for the list's topic, and each gets an image from Pollinations. Items appear
instantly and are usable right away; images are downloaded to disk in the
background. No key → the feature is simply hidden and the app works normally.

## Development

```bash
git clone https://github.com/nathan71370/tierlistrr.git
cd tierlistrr
npm install
cp .env.example .env.local   # then edit (see Configuration)
npm run dev                  # http://localhost:3000
```

The database and uploads directory are created automatically on first run under
`./data` (git-ignored). There is **no migration step** — the schema is applied
idempotently at startup.

> Without SMTP configured, sign-in OTP codes are printed to the server logs, so
> you can test authentication locally without an email provider.

### Tech stack

- [Next.js](https://nextjs.org) (App Router) + React + TypeScript
- [Tailwind CSS](https://tailwindcss.com) v4
- [Drizzle ORM](https://orm.drizzle.team) on **libSQL / SQLite** (single local file)
- [@hello-pangea/dnd](https://github.com/hello-pangea/dnd) for drag-and-drop
- Sign-in by emailed code (built in) or OpenID Connect ([oidc-app-auth](https://github.com/nathan71370/oidc-app-auth)) · [next-intl](https://next-intl.dev) (i18n)
- AI (optional): [Groq](https://groq.com) (OpenAI-compatible LLM) + [Pollinations](https://pollinations.ai) (images)

### Project structure

```
src/
  app/                 # routes (home, /t/[slug], API routes)
  components/          # UI + board + auth components
  db/                  # Drizzle schema + libSQL client (idempotent schema init)
  lib/                 # data access, server actions, AI, image queue
  i18n/                # next-intl config, request, locale switch action
messages/              # translation catalogs (one JSON per locale)
```

## Internationalization

UI strings live in `messages/<locale>.json` (`en` and `fr` included). The active
language is chosen with the flag switcher in the header and stored in a cookie.

**Add a language:**

1. Copy `messages/en.json` to `messages/<code>.json` and translate the values.
2. Add the locale to `src/i18n/config.ts` (`locales` + `localeMeta` with a label
   and a flag emoji).

That's it — PRs adding languages are welcome.

## Contributing

Issues and pull requests are welcome — new languages, features, or fixes. If you
find this useful, a ⭐ on the repo helps a lot.

## Support

Tierlistrr is free and stays that way. If it is useful to you, you can buy me a coffee.

<a href="https://buymeacoffee.com/AzRoDoRzA"><img src="https://cdn.buymeacoffee.com/buttons/v2/default-yellow.png" alt="Buy Me a Coffee" height="48"></a>

## License

[MIT](LICENSE), nathan71370 and Tierlistrr contributors.
