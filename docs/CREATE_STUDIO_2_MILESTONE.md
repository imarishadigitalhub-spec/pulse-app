# PULSE Create Studio 2.0 — Consolidated Milestone

**Branch:** `feature/create-studio-2-consolidated-milestone`  
**Target:** `main` (only after review and acceptance)  
**Release policy:** no production deployment until the full milestone passes security, rules, typecheck, and end-to-end checks.

## Product direction

Replace the boxed Create experience with an edge-to-edge, immersive creative studio. Keep the existing PULSE five-tab shell (Chats, Explore, Create, Activity, Profile), existing publishing identity model, and established feed publishing engine. Do not introduce fake controls or pretend a provider-backed capability is live.

## Workstreams

### 1. Create Studio visual foundation
- [x] Replace the six boxed format tiles with a horizontally scrollable, icon-led, underline-selected format rail.
- [x] Remove heavy card framing from the editor and preview surfaces; use an open canvas and responsive layout.
- [x] Make YouTube Live the zero-budget embedded broadcast path; keep paid Cloudflare Stream optional and disabled.
- [ ] Refactor legacy Create CSS into one canonical section and remove conflicting historical overrides.
- [ ] Validate light/dark themes, keyboard focus, reduced motion, touch targets, and narrow mobile layouts.

### 2. Secure cloud drafts
- [x] Move draft metadata from device-only localStorage to authenticated per-user Firestore documents, with one-time migration from existing device drafts.
- [ ] Support autosave, draft listing, restore, rename, delete, and cross-device continuity.
- [ ] Extend the cloud draft contract with audience settings, structured tags, and private draft-media references as those workstreams land.
- [ ] Store media only through a private draft-media workflow; never serialize browser File objects or expose unsigned upload credentials.
- [x] Add owner-only Firestore rules and positive/negative emulator test coverage for draft ownership.

### 3. Scheduled publishing
- [x] Add a validated scheduled text-post contract with scheduled/published/cancelled states; failure visibility and expanded lifecycle remain pending.
- [x] Add a Cloudflare Cron Worker that queries due jobs and atomically creates the feed post while marking the queue record published (deployment and credential setup remain pending).
- [x] Use deterministic post IDs and Firestore update-time/create preconditions to prevent duplicate publication under concurrent processing; add operational retries/alerts as a remaining production task.
- [ ] Add edit/reschedule and failure recovery; cancellation and local-time display are implemented for the text-only flow.
- [ ] Never rely on a browser tab or client timer to publish scheduled content.

### 4. Structured tagging
- [x] Add structured tagged-member references to posts, bounded to 10 canonical public-profile IDs.
- [x] Add discoverable-member lookup, selection/removal controls, block checks, and notification-preference-aware Activity alerts.
- [x] Validate each tag against the discoverable public profile in Firestore rules; use stable notification IDs and enforce recipient mention preferences.
- [x] Render tagged members on posts, route tag clicks through the existing profile lookup, and add rules tests for forged/hidden tags, blocks, notification preferences, and cross-user reads.

### 5. Live broadcasting — zero-budget provider
- [x] Select YouTube Live as the default hosted broadcast provider; no PULSE streaming API key or Cloudflare Stream subscription is required for embedded playback.
- [x] Add strict YouTube URL parsing and canonical privacy-enhanced embed URLs; store only the video ID and embed URL.
- [x] Add Firestore validation for provider, video ID shape, exact embed hostname/path, and creator-owned Live post lifecycle.
- [x] Render YouTube Live embeds in the shared feed post card.
- [x] Add Create → Live publishing flow for an existing YouTube Live link and explain that camera broadcasting starts in YouTube.
- [ ] Test real public and unlisted broadcasts, mobile playback, browser restrictions, ended/offline states, and moderation/reporting.
- [ ] Decide whether PULSE should support YouTube Live chat integration; default is PULSE-native comments and reactions only.
- [ ] Keep Cloudflare Stream as a disabled optional provider unless usage costs are explicitly approved.

### 6. Release certification
- [ ] Run Firestore and Storage emulator tests for ownership, role access, malformed data, cross-user reads/writes, and abuse cases.
- [ ] Typecheck/build, browser E2E, mobile/desktop responsive tests, accessibility and reduced-motion checks.
- [ ] Regression test Chats, Explore, Stories, Activity, Profile, organizations, and existing post publishing.
- [ ] Review deployment configuration and secrets; no production release from this feature branch.

## Acceptance gate

The milestone is complete only when each workstream is implemented (not merely represented in the UI), rules and tests pass, existing PULSE areas remain intact, and a reviewer can verify the feature branch in a preview deployment. The Live feature must remain disabled if provider credentials or production playback are not ready.
