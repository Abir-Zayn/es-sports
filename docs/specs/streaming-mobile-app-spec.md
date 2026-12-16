# Spec 1: Tournament Live Streaming — Mobile App & Supabase Backend

> **Status:** Ready for implementation  
> **Companion Spec:** [streaming-overlay-web-spec.md](./streaming-overlay-web-spec.md) (Cloudflare `essportsbd.com/overlay/<token>` web page & PRISM Web Widget integration)  
> **Target App:** `es-sports` (Expo SDK 58 / React Native 0.88 / Expo Router / Supabase)

---

## 1. Product Decisions (Locked)

| Decision | Confirmed Requirement |
|---|---|
| **Streaming tool** | **PRISM Live Studio** (by NAVER) — mobile (Android/iOS) and PC. Our app does **not** encode or ingest video. |
| **Allowed destinations** | Owner's personal **YouTube Channel**, **Facebook Page**, and **Facebook Personal Profile** only. |
| **Facebook Groups** | **Totally disabled / unsupported.** Reject Facebook Group URLs (`/groups/...`) at both UI and database levels with a clear user-facing error. |
| **Stream scope** | **Tournament-level** (one stream config per tournament). Viewers see the live stream from the tournament screen and from any match in that tournament without hunting for per-match links. |
| **Management permissions** | **Tournament owner only** (`tournament_staff.role = 'owner'`). Moderators and regular users have read-only access. Closed tournaments (`tournaments.closed_at is not null`) become read-only. |
| **Playback UX** | **In-app first, external app fallback:** YouTube plays inside our app via `react-native-webview` with an "Open in YouTube" action. Facebook attempts in-app embed for public Page videos and always provides a prominent one-tap "Open in Facebook" fallback (opens Facebook / Facebook Lite / browser via `expo-linking`). |
| **Public overlay host** | Existing Cloudflare website at `https://essportsbd.com/overlay/<token>` (details in Spec 2). |

---

## 2. Existing Codebase Touchpoints

Before writing new code, inspect and build on these existing files:

- **Tournament schema & RPC pattern:** `supabase/migrations/20261102010000_tournaments.sql`
  - Uses `public.tournament_staff (tournament_id, user_id, role in ('owner', 'moderator'))`.
  - Direct table writes are revoked; all writes go through `security definer` RPCs with `set search_path = ''`, calling `public.begin_tournament_change(p_tournament)` and checking `v_role = 'owner'`.
  - Standard SQLSTATEs: `42501` (not signed in / not owner), `22023` (invalid input), `P0002` (not found).
- **Tournament screens:**
  - `src/features/tournament/real/real-tournament-screen.tsx` (already computes `staffRole` and `role`, passes `isOwner={staffRole === 'owner'}` to `RealTournamentOverview`).
  - `src/features/tournament/real/real-tournament-overview.tsx` (entry point for owner "Manage Streaming" button + viewer "Watch Live" banner).
  - `src/app/tournament/` (add route `stream.tsx` for owner stream manager and `watch.tsx` or modal route for in-app stream player).
- **Match Watch Live component:**
  - `src/features/match/components/watch-live-section.tsx` — currently calls `comingSoon(stream.label)` on line 28. Wire this to open the tournament's live stream (in-app player / fallback).
- **Scorer Overlay screen:**
  - `src/features/scoring/stream-overlay-screen.tsx` — UI already exists (`OverlayPreview`, `linkSection` with disabled `Copy` button, `showOnStream` graphics `Lineup` / `Player card` / `Over summary` / `Points table`, `flashes` & `milestones` toggles, `blue` / `yellow` color swatches).
- **Installed packages:** `expo-clipboard` and `expo-linking` are already installed.
- **New package to install:**
  ```bash
  npx expo install react-native-webview
  ```
  > Note: `react-native-webview` includes native code. After installing, a fresh development build (`npx expo run:android` / EAS `development` profile) is required for device testing. Do **not** edit `ios/` or `android/` by hand.

---

## 3. Feature Folder Architecture

Follow the repository's feature layout (`AGENTS.md`): create `src/features/streaming/`:

```
src/features/streaming/
├── index.ts                          # Public exports only
├── types/
│   └── index.ts                      # TournamentStream, OverlayState, StreamPlatform, etc.
├── utils/
│   ├── stream-urls.ts                # URL validation, platform detection, YouTube videoId extraction, FB Group rejection, embed URL builders
│   ├── prism-links.ts                # PRISM Live Studio deep link + Play Store / App Store fallback
│   └── overlay-url.ts                # Builds https://essportsbd.com/overlay/<token>
├── server/
│   ├── stream-repository.ts          # Fetch tournament_streams, RPC calls (upsert, set live, rotate token, update overlay state)
│   └── use-tournament-stream.ts      # React Query hook + Supabase Realtime subscription for live badge updates
├── components/
│   ├── live-stream-banner.tsx        # "🔴 LIVE" banner for tournament overview & match screens
│   ├── stream-player-modal.tsx       # In-app WebView player (YouTube + Facebook) with external app fallback
│   └── prism-setup-guide.tsx         # Concise 3-step PRISM setup card (YouTube / FB Page & Profile, Mobile Web Widget tip)
├── screens/
│   └── manage-stream-screen.tsx      # Owner-only stream management screen
└── __tests__/
    ├── stream-urls.test.ts           # Unit tests for URL parsing, FB group blocking, embed URL generation
    ├── manage-stream-screen.test.tsx # Permission & form validation tests
    └── live-stream-banner.test.tsx   # Viewer rendering & playback trigger tests
```

Routes in `src/app/` (thin wrappers only):
- `src/app/tournament/stream.tsx` → renders `ManageStreamScreen` (passes `tournamentId`).

---

## 4. Database & Supabase Backend Spec

Create a new migration: `supabase/migrations/<timestamp>_tournament_streaming.sql`.

### 4.1 Table: `public.tournament_streams`

```sql
create table public.tournament_streams (
  tournament_id uuid primary key references public.tournaments (id) on delete cascade,
  youtube_url text,
  facebook_url text,
  is_live boolean not null default false,
  active_match_id uuid references public.matches (id) on delete set null,
  overlay_token text not null unique default encode(extensions.gen_random_bytes(24), 'hex'),
  overlay_state jsonb not null default jsonb_build_object(
    'color', 'blue',
    'flashes', true,
    'milestones', true,
    'active_graphic', null,
    'graphic_expires_at', null
  ),
  updated_by uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),

  -- Basic URL format & Facebook Group hard block
  constraint youtube_url_valid check (
    youtube_url is null or (
      youtube_url ~* '^https://(www\.|m\.)?(youtube\.com|youtu\.be)/'
      and char_length(youtube_url) <= 500
    )
  ),
  constraint facebook_url_valid check (
    facebook_url is null or (
      facebook_url ~* '^https://(www\.|m\.|web\.)?(facebook\.com|fb\.watch)/'
      and facebook_url !~* 'facebook\.com/groups(/|$|\?)'
      and char_length(facebook_url) <= 500
    )
  ),
  -- Cannot be live without at least one stream URL
  constraint live_requires_url check (
    not is_live or youtube_url is not null or facebook_url is not null
  )
);

create index tournament_streams_active_match_idx
  on public.tournament_streams (active_match_id)
  where active_match_id is not null;
```

### 4.2 RLS & Grants

- Enable RLS on `public.tournament_streams`.
- **Direct table writes revoked** from `anon` and `authenticated` (matches existing tournament pattern).
- **SELECT policy (`authenticated`):** Any signed-in user can read `tournament_id, youtube_url, facebook_url, is_live, active_match_id, updated_at`.
  - **Security note on `overlay_token`:** Do **not** expose `overlay_token` to non-owners if avoidable. Either:
    - Option 1 (cleanest): Keep `overlay_token` in a separate owner-only column/view or return it only from an owner/scorer RPC `get_tournament_stream_admin(p_tournament uuid)`, while public viewers read from a `public_tournament_streams` view or select policy without `overlay_token`.
    - Option 2: Allow `overlay_token` read only for tournament `owner` (and active match scorer).
- Add `public.tournament_streams` to `supabase_realtime` publication (idempotent block matching `20261101020000_realtime_match_tables.sql`) so viewers see `is_live` flip in real time.

### 4.3 Security Definer RPCs

All RPCs must use `language plpgsql security definer set search_path = ''`, check `auth.uid()`, and call `public.begin_tournament_change(p_tournament)`.

1. **`public.upsert_tournament_stream(p_tournament uuid, p_youtube_url text, p_facebook_url text, p_is_live boolean)`**
   - Requires `v_role = 'owner'` (else raise `42501`: `'Only the tournament owner can manage streaming'`).
   - Rejects closed tournaments (`tournaments.closed_at is not null` → `42501`).
   - Trims and normalizes empty strings to `null`.
   - Explicitly rejects Facebook Group URLs (`22023`: `'Facebook Group streaming is not supported. Use a Facebook Page or Profile link.'`).
   - Upserts into `public.tournament_streams`, returns the updated row.

2. **`public.rotate_tournament_overlay_token(p_tournament uuid)`**
   - Requires `v_role = 'owner'`.
   - Generates a new 48-char hex `overlay_token` (in case a streamer accidentally leaked their overlay URL). Returns the new token.

3. **`public.set_tournament_overlay_state(p_tournament uuid, p_active_match_id uuid, p_overlay_state jsonb)`**
   - Allowed for tournament `owner` **or** the active scorer of `p_active_match_id` (if that match belongs to `p_tournament`).
   - Validates `p_overlay_state` keys (`color` in `('blue','yellow')`, `flashes` boolean, `milestones` boolean, `active_graphic` in `('Lineup','Player card','Over summary','Points table')` or null, `graphic_expires_at` ISO timestamp or null).
   - Updates `active_match_id` and `overlay_state` + `updated_at`.

4. **`public.get_public_overlay_snapshot(p_token text)`** (Consumed by Spec 2 — Cloudflare `essportsbd.com/overlay/<token>`)
   - Granted to `anon` and `authenticated`.
   - Looks up `tournament_streams` by `overlay_token = p_token`. If not found, returns `null` (do not leak existence details).
   - Returns a JSONB payload containing ONLY public broadcast data:
     - Tournament name, city, format
     - `overlay_state`
     - Active match summary: team names, short names, tones, logos, current score (runs, wickets, overs, innings, target, required run rate), current batters (striker/non-striker runs & balls), current bowler (overs, runs, wickets), recent balls in current over
     - Data for `active_graphic` when set (`Lineup`, `Player card`, `Over summary`, `Points table`)
   - Never returns user emails, phone numbers, private profiles, or internal auth data.

> After adding the migration, run `npm run gen:types:offline` (or `npm run gen:types`) so `src/lib/database.types.ts` stays in sync.

---

## 5. URL Validation & Playback Behavior (`src/features/streaming/utils/stream-urls.ts`)

### 5.1 Supported URL Formats

- **YouTube (`youtube_url`):**
  - `https://www.youtube.com/watch?v=<VIDEO_ID>`
  - `https://youtu.be/<VIDEO_ID>`
  - `https://www.youtube.com/live/<VIDEO_ID>`
  - `https://m.youtube.com/watch?v=<VIDEO_ID>`
  - `https://www.youtube.com/@<handle>/live` (channel live URL — valid for external open; note in UI that a direct video/live URL gives the best in-app embed experience)
  - Extract 11-char `<VIDEO_ID>` → build embed URL: `https://www.youtube.com/embed/<VIDEO_ID>?autoplay=1&playsinline=1&rel=0`
- **Facebook (`facebook_url`):**
  - Allowed:
    - `https://www.facebook.com/<page-or-profile>/videos/<id>`
    - `https://www.facebook.com/watch/?v=<id>`
    - `https://www.facebook.com/share/v/<id>/`
    - `https://fb.watch/<id>/`
    - `https://www.facebook.com/<page>/live`
  - **Explicitly blocked:**
    - Any URL matching `/groups/` (case-insensitive) → return validation error: `"Facebook Group links are not supported. Please use a Facebook Page or Personal Profile live link."`
  - Embed URL for WebView attempt:
    - `https://www.facebook.com/plugins/video.php?href=${encodeURIComponent(url)}&show_text=false&autoplay=true`

### 5.2 In-App Player + Fallback (`stream-player-modal.tsx`)

- Accepts `{ platform: 'youtube' | 'facebook', url: string, title: string }`.
- Renders a 16:9 responsive `WebView` (`allowsFullscreenVideo`, `allowsInlineMediaPlayback`, `mediaPlaybackRequiresUserAction={false}`, `javaScriptEnabled`).
- **YouTube:**
  - If `<VIDEO_ID>` is extracted → load YouTube embed URL in `WebView`.
  - If channel URL without `<VIDEO_ID>` → show quick fallback card + auto/one-tap `Linking.openURL(url)`.
  - Footer always includes **"Open in YouTube"** button (`Linking.openURL(url)`).
- **Facebook:**
  - Load Facebook video plugin embed URL in `WebView`.
  - Handle WebView error / blank / login-wall gracefully: show a clean helper banner below the player: **"Video not loading or asking to log in?"** with a primary **"Open in Facebook"** button (`Linking.openURL(url)` — Android/iOS OS will route to Facebook, Facebook Lite, or browser automatically).
  - Never crash if `Linking.canOpenURL` returns false; fall back to `https://` browser open.

### 5.3 PRISM Live Studio Deep Link (`prism-links.ts`)

- Provide an **"Open PRISM Live Studio"** button in `ManageStreamScreen`:
  - Android: try launching PRISM package (`com.prism.live`) / store fallback `https://play.google.com/store/apps/details?id=com.prism.live`
  - iOS: try PRISM URL scheme / store fallback `https://apps.apple.com/app/prism-live-studio/id1319056339`

---

## 6. UI Integration Points

1. **Tournament Overview (`src/features/tournament/real/real-tournament-overview.tsx`):**
   - **Owner only (`isOwner && !tournament.closedAt`):** Add a **"Manage Streaming"** button/card that navigates to `/tournament/stream?tournamentId=<id>`. Shows current status pill (`Live` / `Configured` / `Not set up`).
   - **All viewers (when `stream.isLive` is true):** Show `LiveStreamBanner` near the top of Overview with platform buttons (YouTube and/or Facebook, only showing platforms that have a URL saved).
2. **Match Info (`src/features/match/components/watch-live-section.tsx`):**
   - Replace `comingSoon(stream.label)` with opening `StreamPlayerModal` (or navigating to the player) using the match's parent tournament stream.
   - If the match is a friendly match (no tournament) or the tournament has no active stream, hide `WatchLiveSection` instead of showing dead "coming soon" buttons.
3. **Scorer Stream Overlay (`src/features/scoring/stream-overlay-screen.tsx`):**
   - If the match belongs to a tournament with a `tournament_streams` row:
     - Show `https://essportsbd.com/overlay/<token>` in `linkRow` (masked or truncated) and **enable the `Copy` button** using `expo-clipboard` (`Clipboard.setStringAsync`) with a toast/copied feedback state.
     - When the scorer taps a graphic (`Lineup`, `Player card`, `Over summary`, `Points table`), toggles `flashes`/`milestones`, or switches `color`, call `set_tournament_overlay_state` (debounced/optimistic) so the Cloudflare overlay page updates in real time.
     - Auto-clear `active_graphic` after 10 seconds (matching the existing local `setTimeout` behavior).
   - If the match is a friendly match (no tournament), keep the current local-preview notice.
4. **i18n:** Add all new user-facing strings to the app's translation files (do not hardcode strings in components where `useTranslation` is used).

---

## 7. Testing Plan (Required Before Marking Done)

### 7.1 Automated Unit & Component Tests (`npm test`)

1. **`src/features/streaming/__tests__/stream-urls.test.ts`**
   - Accepts valid YouTube URLs (`watch?v=`, `youtu.be/`, `/live/`, `m.youtube.com`) and extracts correct 11-char video ID & embed URL.
   - Accepts valid Facebook Page & Profile video URLs (`facebook.com/.../videos/...`, `fb.watch/...`, `facebook.com/watch/?v=...`).
   - **Rejects** Facebook Group URLs (`https://www.facebook.com/groups/12345/permalink/...`, `https://m.facebook.com/groups/mycricketgroup`).
   - Rejects non-HTTPS, random domains, and empty-when-live combinations.
2. **`src/features/streaming/__tests__/manage-stream-screen.test.tsx`**
   - Non-owner user cannot edit/submit (shows read-only / access-denied state).
   - Form blocks enabling `Go Live` when both YouTube and Facebook URLs are empty.
   - Form shows inline error when a Facebook Group URL is pasted.
   - Copy overlay URL button calls `expo-clipboard` and shows copied confirmation.
3. **`src/features/streaming/__tests__/live-stream-banner.test.tsx`**
   - Renders nothing when `is_live = false`.
   - Renders only YouTube button when only `youtube_url` is set; renders both when both are set.
   - Clicking a platform button opens `StreamPlayerModal` with the right platform & URL.

### 7.2 Database & RLS Verification (Supabase Local / SQL Tests)

Test these cases against Supabase (`supabase db reset` + SQL assertions):
1. **Owner write allowed:** Tournament owner calls `upsert_tournament_stream` → succeeds.
2. **Moderator write blocked:** Tournament moderator calls `upsert_tournament_stream` → fails with `42501`.
3. **Random user write blocked:** Unrelated signed-in user calls `upsert_tournament_stream` → fails with `42501`.
4. **Closed tournament write blocked:** Owner calls `upsert_tournament_stream` on a closed tournament → fails with `42501`.
5. **Facebook Group constraint:** Calling `upsert_tournament_stream` with `https://www.facebook.com/groups/123` → fails with `22023`.
6. **Live without URL constraint:** Calling `upsert_tournament_stream(id, null, null, true)` → fails with `22023`.
7. **Token rotation:** `rotate_tournament_overlay_token` changes token for owner; old token returns `null` from `get_public_overlay_snapshot`.
8. **Anon safety:** `anon` cannot `SELECT` from `tournaments`, `matches`, `ball_events`, or `tournament_streams` directly; `anon` can only call `get_public_overlay_snapshot(valid_token)`.

### 7.3 Static Checks

Run before declaring done:
```bash
npx expo lint
npx tsc --noEmit
npm test
```

### 7.4 Real-Device QA Checklist (Android & iOS Dev Build)

- [ ] Owner creates/opens a tournament → sees "Manage Streaming" button; moderator/other user does **not**.
- [ ] Owner pastes a live YouTube URL + turns `Go Live` ON → viewer's tournament screen shows "🔴 LIVE" banner within 2–3 seconds without manual refresh.
- [ ] Viewer taps YouTube Live → video plays **inside the app** with audio & fullscreen support; tapping "Open in YouTube" launches the YouTube app.
- [ ] Viewer taps Facebook Page Live → plays in-app or opens Facebook / Facebook Lite cleanly on tapping "Open in Facebook".
- [ ] Viewer taps Facebook Personal Profile Live → "Open in Facebook" launches Facebook / Facebook Lite cleanly.
- [ ] Owner pastes a Facebook Group URL → blocked with clear message.
- [ ] Tapping "Open PRISM Live Studio" opens PRISM if installed, or Play Store / App Store if not installed.
- [ ] Scorer opens `StreamOverlayScreen` → sees real `essportsbd.com/overlay/<token>` link, `Copy` works, tapping `Lineup` / `Player card` updates `tournament_streams.overlay_state` in Supabase.
