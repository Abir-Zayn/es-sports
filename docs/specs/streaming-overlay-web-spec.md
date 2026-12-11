# Spec 2: Public Live Scoreboard Overlay Web Page (`essportsbd.com/overlay/<token>`) & PRISM Live Studio Integration

> **Status:** Ready for implementation  
> **Companion Spec:** [streaming-mobile-app-spec.md](./streaming-mobile-app-spec.md) (Mobile App & Supabase Backend)  
> **Host:** Existing Cloudflare website (`https://essportsbd.com`)  
> **Consumer:** PRISM Live Studio (Mobile Web Widget & PC Browser Source)

---

## 1. Purpose & Constraints

When a tournament owner streams a cricket match to YouTube or Facebook using **PRISM Live Studio**, they add a single URL from our app as a **Web Widget / Browser Source**:

```
https://essportsbd.com/overlay/<overlay_token>
```

PRISM renders that web page on top of the live camera feed with a **transparent background**, showing a broadcast-style live cricket scoreboard and on-demand graphics (`Lineup`, `Player card`, `Over summary`, `Points table`) controlled directly by the scorer from the mobile app.

### Hard Constraints

1. **Zero authentication inside PRISM:** PRISM's embedded browser cannot log in to Supabase. Access is authorized strictly via the unguessable 48-character hex `overlay_token` in the URL.
2. **Transparent canvas:** `html, body` must have `background: transparent` so the camera video shows through cleanly on both PRISM Mobile (Android/iOS WebView) and PRISM PC (Chromium CEF).
3. **16:9 broadcast safe area:** Design for `1920x1080` logical layout that scales cleanly down to mobile preview sizes (`1280x720` / `640x360`) without overlapping text or scrollbars (`overflow: hidden`).
4. **Low battery & bandwidth overhead:** The overlay runs on a phone while the phone is encoding live video. Keep JS bundle tiny, avoid heavy animations/re-renders, and minimize network chatter.
5. **No private data exposure:** The overlay only calls `get_public_overlay_snapshot(p_token)` (defined in Spec 1). It never reads private user data or requires `authenticated` RLS policies.

---

## 2. Hosting & Routing on Cloudflare (`essportsbd.com`)

Deploy under the existing `essportsbd.com` Cloudflare Pages / Workers project:

- **Route:** `/overlay/:token` (dynamic route or Cloudflare Pages Function / SPA rewrite to `overlay.html`).
- **Response headers:**
  - `Cache-Control: no-store` (never cache stale tokens or live scores at CDN edge).
  - `X-Robots-Tag: noindex, nofollow` (keep overlay URLs out of search engines).
  - **Do NOT set `X-Frame-Options: DENY`** (PRISM / OBS browser sources may embed or render in WebView contexts).
- **Environment variables (Cloudflare):**
  - `PUBLIC_SUPABASE_URL` — Supabase project URL
  - `PUBLIC_SUPABASE_ANON_KEY` — Supabase publishable `anon` key (safe for browser; `get_public_overlay_snapshot` is the only callable RPC for `anon`).

---

## 3. Data Flow & Live Sync Architecture

### 3.1 Initial Load

1. Parse `:token` from `window.location.pathname`.
2. Call Supabase REST RPC:
   ```http
   POST {SUPABASE_URL}/rest/v1/rpc/get_public_overlay_snapshot
   apikey: {SUPABASE_ANON_KEY}
   Authorization: Bearer {SUPABASE_ANON_KEY}
   Content-Type: application/json

   { "p_token": "<token>" }
   ```
3. Handle states cleanly:
   - **Invalid / rotated token (`null` response):** Render nothing (or a tiny subtle corner badge in preview mode only — never show ugly error boxes on a live broadcast!).
   - **Valid token, no active match yet:** Render a compact minimal tournament title bug in the top-left corner (`<Tournament Name> · Waiting for match...`) or stay invisible until a match goes live.
   - **Valid token, active match:** Render the full bottom score bug + any active graphic card.

### 3.2 Real-Time Updates (Hybrid Push + Polling Fallback)

Because `matches` and `ball_events` tables are intentionally restricted to `authenticated` users (Spec 1 §4.2), do **not** open `postgres_changes` on those tables as `anon`. Instead:

1. **Primary (Instant <500ms): Supabase Realtime Broadcast**
   - Subscribe to Broadcast channel `overlay:<token>` using the `anon` client.
   - Whenever the scorer commits a ball event or triggers an overlay graphic (`Lineup`, `Player card`, `Over summary`, `Points table`, `color`, `flashes`, `milestones`) in the mobile app, the app (or a lightweight DB/Edge trigger) broadcasts `{ event: 'refresh' }` on `overlay:<token>`.
   - On receiving `refresh`, the overlay re-fetches `get_public_overlay_snapshot(p_token)`.
2. **Fallback (Resilience): Smart Polling**
   - Poll `get_public_overlay_snapshot(p_token)` every **3 seconds** (or 5 seconds when Realtime Broadcast is connected).
   - If a network blip occurs on mobile data, keep displaying the **last known good score** (never flash a blank screen or error modal mid-broadcast) and silently recover on the next successful poll.

---

## 4. Broadcast UI Specification

Match the visual design of `src/features/scoring/components/overlay-preview.tsx` in the mobile app so what the scorer sees in preview matches what viewers see on YouTube/Facebook.

### 4.1 Accent Theme (`overlay_state.color`)

- `'blue'` → Primary brand blue accent bar & highlights.
- `'yellow'` → `#FFC83D` gold/yellow accent bar & highlights.

### 4.2 Persistent Bottom Score Bug (Lower-Third Bar)

Always pinned to the bottom safe area (`bottom: 4%`, `left: 4%`, `right: 4%`):

- **Left block:** Batting team short name + tone badge + **Runs/Wickets** (e.g., `DHK 142/4`) + **Overs** (e.g., `16.3`).
- **Center block:**
  - Striker name (`*`) + `runs (balls)`
  - Non-striker name + `runs (balls)`
- **Right block:**
  - Current bowler name + `wickets-runs (overs)`
  - Current over ball pills (e.g., `1`, `4`, `W`, `•`, `6`)
- **Top-right mini tag (optional):** Target / Chase line in 2nd innings (e.g., `Need 24 off 21 balls`).

### 4.3 On-Demand Overlay Graphics (`overlay_state.active_graphic`)

Displayed in the center/upper-third with smooth CSS fade/slide transitions while `now < overlay_state.graphic_expires_at` (10 seconds default):

1. **`Lineup`** — Playing XI for both teams (2-column compact card).
2. **`Player card`** — Striker or featured player's match stats (runs, balls, 4s, 6s, strike rate).
3. **`Over summary`** — Current/last over breakdown + runs scored in the over.
4. **`Points table`** — Top teams in the tournament standings (`Pos`, `Team`, `P`, `W`, `L`, `NRR`, `Pts`).

### 4.4 Event Flashes & Milestones

- When `overlay_state.flashes === true`: detect new `4`, `6`, or `W` (wicket) compared to the previous snapshot's last ball ID → trigger a crisp 2.5-second animated banner (`FOUR!`, `SIX!`, `WICKET!`).
- When `overlay_state.milestones === true`: detect batter crossing `50` or `100` runs → trigger a 3-second milestone banner (`HALF CENTURY · <Player Name>` / `CENTURY · <Player Name>`).
- Deduplicate flashes using the ball/event ID so polling never replays the same animation twice.

---

## 5. PRISM Live Studio Setup Flow (Mobile & PC)

Document this flow concisely inside the mobile app's `PrismSetupGuide` component so tournament owners can go live in under 2 minutes:

### PRISM Mobile (Android & iOS)
1. Open **PRISM Live Studio** and sign in to your **YouTube Channel** and/or **Facebook** (Page or Personal Profile — *Facebook Groups are not supported*).
2. On the Live Ready screen, swipe to **My Studio → Widget → Web**.
3. Paste the Overlay URL copied from ES Sports (`https://essportsbd.com/overlay/<token>`), give it a title (e.g., `ES Sports Score`), and save.
4. Tap the widget to activate it, resize/position it cleanly on screen, and enable **Lock layer**.
5. Tap **Go Live**, copy your YouTube / Facebook Live video link, and paste it into ES Sports → **Manage Streaming** → turn **Go Live** ON.

### PRISM PC (Windows / macOS)
1. Add a **Web** source (`1920 x 1080`), paste `https://essportsbd.com/overlay/<token>`, and confirm transparent background.
2. Connect YouTube / Facebook Page or Profile in PRISM and go live.
3. Paste the live URL into ES Sports → **Manage Streaming** → turn **Go Live** ON.

> **Important platform prerequisites to show in the setup guide:**
> - **YouTube:** Channel must be phone-verified with Live Streaming enabled (first-time activation takes up to 24 hours).
> - **Facebook Page / Personal Profile:** Account/Page must be at least 60 days old with at least 100 followers (Personal Profiles require Professional Mode enabled).

---

## 6. Testing Plan (Required Before Launch)

### 6.1 Automated Web Tests (Unit / Snapshot)

1. **Snapshot parser & diffing:**
   - Detects new `4`, `6`, `W` ball event and fires flash **once** (does not re-fire on repeated identical polls).
   - Detects batter reaching `50` and `100` when `milestones: true`; suppresses when `milestones: false`.
   - Respects `graphic_expires_at`: hides graphic automatically once expired even if no new poll arrives.
2. **Error resilience:**
   - Invalid/null snapshot renders empty transparent canvas (no uncaught exceptions, no error popup).
   - Network timeout preserves previous score state without blanking the overlay.

### 6.2 Browser & Responsive Verification

Test `https://essportsbd.com/overlay/<test-token>` in Chrome DevTools over a checkerboard/colored background:
- [ ] Background is 100% transparent (`rgba(0,0,0,0)`).
- [ ] No horizontal or vertical scrollbars at `1920x1080`, `1280x720`, and `854x480`.
- [ ] Accent color switches cleanly between `blue` and `yellow`.
- [ ] All 4 graphics (`Lineup`, `Player card`, `Over summary`, `Points table`) render cleanly and auto-dismiss after 10s.
- [ ] `Cache-Control: no-store` and `X-Robots-Tag: noindex, nofollow` headers are present.

### 6.3 Real-Device End-to-End Test (PRISM Live Studio + Live Broadcast)

Run one full dress rehearsal on real phones before client handoff:
1. **Device A (Scorer + Owner):** Opens tournament → Manage Streaming → copies `https://essportsbd.com/overlay/<token>`.
2. **Device B (Streamer with PRISM Mobile):** Adds Web Widget with that URL → verifies transparent scoreboard appears over camera feed → starts **Unlisted YouTube Live** (and/or test Facebook Page Live).
3. **Device A (Owner):** Pastes the YouTube Live URL into ES Sports → turns `Go Live` ON.
4. **Device C (Viewer):** Opens tournament in ES Sports → sees "🔴 LIVE" banner → taps YouTube → watches stream **inside the app** with live scoreboard visible on the video.
5. **Device A (Scorer):** Scores a `4`, a `6`, a `W`, and taps `Lineup` + `Points table` → verify overlay on the live stream updates within 1–3 seconds (plus normal YouTube/FB broadcast latency).
6. **Device A (Owner):** Rotates overlay token → verify old URL stops showing data immediately.
