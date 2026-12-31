# VolleyScore Arena

A complete, responsive **Live Volleyball Scoring & Tournament Management** web application built with **Next.js App Router**, **TypeScript**, **Tailwind CSS**, **Supabase**, and **Vercel** deployment support.

---

## Features

- **Live Volleyball Scoreboard**
  - Editable team names, colors, and short codes
  - Giant touch-friendly scores (`+1` / `−1`), hard cap at **60 points per set**
  - Best of 5 (25/25/25/25/15) or Best of 3, customizable target points (1–60) & win-by-2 toggle
  - Automatic set & match winner detection with **no auto-start of next set** until scorer confirms
  - Pause/Resume match, Undo stack, Score Correction modal, Reopen completed match, Reset with confirmation
  - Courtside keyboard shortcuts: `A`/`Q` (Team A +1/−1), `L`/`P` (Team B +1/−1), `Z` (Undo), `S` (Switch Serve)
- **Coin Toss & Pre-Match Setup**
  - Records toss winner, choice (`Serve`, `Receive`, `Court Side`), first server, Left/Right court sides, and optional starting lineups
- **Timeout Tracking**
  - Maximum 2 timeouts per team per set with remaining pips & disabled state at limit
  - Optional configurable 30-second countdown timer banner
  - Resets automatically at the start of every new set; supports Undo & manual correction
- **Interactive FIVB 6-Position Rotation Diagram**
  - Positions 1 (RB Server), 2 (RF), 3 (MF), 4 (LF), 5 (LB), 6 (MB)
  - Separate Team A / Team B court diagrams, jersey numbers + roster auto-labeling
  - Clockwise rotation button + auto-rotate on side-out + counter-clockwise/manual correction + reset per set
- **Tournament Management & Standings**
  - Create tournaments with any number of pools, add/edit/move/delete teams & player rosters
  - Balanced round-robin fixture generator (circle method)
  - Quick result entry modal or launch full Live Scoring Console
  - Configurable ranking points (FIVB `3-2-1-0` or Simple `2-1`) and customizable tie-breaker order
- **Knockout Bracket & Podium**
  - Default 4-pool bracket: **SF1 (`A1 vs C1`)**, **SF2 (`B1 vs D1`)**, **Final**, and **Third-Place Match**
  - Additional presets: 4-pool QF (Top 2), 2-pool SF/Final, 1-pool Top 4, 3-pool + wildcard, and manual/custom
  - Automatic advancement of winners to Final and semifinal losers to Third-Place match
  - Manual matchup override + Champion / Runner-Up / Third-Place podium display
- **Public Spectator Scoreboards & QR Sharing**
  - Read-only `/live` directory, `/live/[matchId]` broadcast view, and `/tournaments/[id]/live` hub
  - Instant QR code modal for phone scanning (no login required)
  - Multi-tab live sync via `BroadcastChannel` (local mode) or **Supabase Realtime** (cloud mode)
  - Iframe-ready (`?embed=1`) with CSP `frame-ancestors *` headers on public live routes
- **Archive, Exports & Admin Settings**
  - Match History with toss summary, timeout log, and event audit timeline
  - JSON full backup/restore & CSV results export
  - Optional Arena Scorer PIN lock UX (plus Supabase Auth `user_roles` RLS schema for strict server enforcement)

---

## Pages & Routes

| Route | Purpose |
| --- | --- |
| `/` | Arena Home Dashboard & live spotlight |
| `/tournaments/new` | Create Tournament wizard |
| `/tournaments/[id]` | Tournament Overview, share links & iframe embed snippet |
| `/tournaments/[id]/pools` | Pool Management & team assignments |
| `/tournaments/[id]/teams` | Team Management & player rosters |
| `/tournaments/[id]/fixtures` | Round-robin Fixtures & quick result entry |
| `/tournaments/[id]/standings` | Pool Standings & configurable tie-breakers |
| `/tournaments/[id]/bracket` | Knockout Bracket (SF1/SF2/Final/3rd) & manual override |
| `/tournaments/[id]/results` | Podium honours, rankings & CSV export |
| `/tournaments/[id]/live` | Public read-only tournament live hub (iframe-ready) |
| `/scoring` | Live Scoring Hub & quick exhibition match launcher |
| `/scoring/[matchId]` | Toss Setup & full Live Scoring Console |
| `/live` | Public live scoreboard directory |
| `/live/[matchId]` | Read-only spectator scoreboard with QR code (`?embed=1`) |
| `/history` | Searchable match history & event audit log |
| `/settings` | Admin Settings, PIN lock, Supabase status & backups |

---

## Local Development

```bash
npm install
npm run dev
```

Open [http://localhost:3000](http://localhost:3000). On first load, a realistic 16-team demo tournament (**Championship Cup 2026**) with one active live match is loaded into local storage so you can explore every workflow immediately.

### Verification Commands

```bash
npm run test:engine   # Scoring, cap-60, rotation, timeout, standings & bracket unit tests
npm run typecheck     # TypeScript strict check
npm run build         # Production Next.js build
```

---

## Persistence & Supabase Setup

Out of the box, the app runs in **Local Persistence Mode** (`localStorage` + `BroadcastChannel` for instant multi-tab live sync between the scoring console and public scoreboard).

To enable cross-device cloud persistence & real-time updates for spectators on phones:

1. Create a new project at [supabase.com](https://supabase.com).
2. Run [`supabase/migrations/001_initial_schema.sql`](./supabase/migrations/001_initial_schema.sql) in the **Supabase SQL Editor**. This creates all tables (`tournaments`, `pools`, `teams`, `pool_memberships`, `player_rosters`, `matches`, `set_scores`, `player_rotations`, `timeout_records`, `match_events`, `tournament_standings`, `user_roles`, and `app_state_snapshots`), RLS policies, and Realtime replication.
3. Copy `.env.example` to `.env.local` and set:
   ```env
   NEXT_PUBLIC_SUPABASE_URL=https://YOUR_PROJECT.supabase.co
   NEXT_PUBLIC_SUPABASE_ANON_KEY=YOUR_PUBLIC_ANON_KEY
   NEXT_PUBLIC_SITE_URL=https://your-app.vercel.app
   ```
4. For strict production authorization, configure **Supabase Auth** and assign roles in `public.user_roles`. Never expose a `service_role` key to the browser.

---

## Embedding Into Your Main Website

Public live routes allow iframe embedding cleanly:

```html
<iframe
  src="https://your-app.vercel.app/live/MATCH_ID?embed=1"
  width="100%"
  height="680"
  style="border: 0; border-radius: 16px;"
  allow="fullscreen"
  title="Live Volleyball Scoreboard"
></iframe>
```

---

## GitHub & Vercel Deployment

### 1. Push to GitHub
```bash
git init
git add .
git commit -m "Initial commit: VolleyScore Arena"
git branch -M main
git remote add origin https://github.com/YOUR_USERNAME/volleyscore-arena.git
git push -u origin main
```

### 2. Deploy to Vercel
1. Go to [vercel.com/new](https://vercel.com/new) and import your GitHub repository.
2. Framework preset is auto-detected as **Next.js**.
3. Add optional environment variables (`NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `NEXT_PUBLIC_SITE_URL`, `NEXT_PUBLIC_SCORER_PIN`).
4. Click **Deploy** to get your standalone production URL.

---

## Design Note

The visual identity (**VolleyScore Arena** — deep navy arena surfaces, chalk-white contrast KPI cards, volt-lime & flame-orange accents, bold condensed varsity display typography, floating pill navigation, and original **Ace** geometric volleyball emblem) takes high-level stylistic inspiration from modern collegiate volleyball club websites while keeping all code, layouts, branding, and vector artwork 100% original.
