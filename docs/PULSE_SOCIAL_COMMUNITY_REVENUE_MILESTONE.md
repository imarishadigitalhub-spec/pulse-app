# PULSE Social, Community and Revenue Platform Milestone

Status: In progress. This document defines the coordinated milestone; it is not a production-readiness declaration.

## Product objective

Evolve PULSE from a consumer social and messaging application into a multi-sided social platform for individuals, creators, community-based organisations, PBOs/NGOs, businesses and news publishers. The platform must support real community awareness and publishing workflows while establishing sustainable, transparent revenue streams.

## Release principles

- Preserve all existing production accounts, posts, media, comments, likes, follows, conversations and messages.
- Do not run the production seeder or perform destructive migrations as part of this milestone.
- Keep private account data separate from public discovery profiles.
- Never fabricate online presence, trending metrics, social proof, verification or campaign performance.
- Enforce permissions in trusted backend/rules, not only in React UI.
- Use explicit consent for contact matching, location discovery, push notifications and marketing.
- Do not expose payment credentials, FCM server credentials or administrative keys in browser code.
- Keep existing top-level `notifications` collection and `recipientUid` inbox contract unless a tested migration is justified.
- A successful build or emulator suite is not equivalent to real multi-account/device production verification.

## Workstream 1 — Social Activity and Discover

### Activity
- Reliable real-time notification stream for follows, likes, comments, replies, comment likes, reposts and comment/post mentions.
- Notification previews must show the actual interaction text, not only the parent post caption.
- Deep links must resolve the exact post and, where supported, the exact comment/reply.
- Add Reposts and Unread filters.
- Correct unread/time grouping, unread count semantics and mark-all-read behaviour beyond the current 100-record window.
- Add deterministic event identity/idempotency to prevent duplicate alerts.
- Preserve recipient-only reads and updates.

### Discover
- Put member search and directory directly on the Discover tab; remove the intermediate Explore People screen.
- Hide sections with zero results.
- Responsive visual profile cards with real cover/avatar data, follow state, follows-you state and computed mutual connections.
- Follow, Follow Back, Following and Message actions must use existing social and messaging services.
- Add dismissible suggestions with persisted dismissal state.
- Use bounded/paginated queries; do not download every public profile as the member base grows.
- Use existing Realtime Database presence only where visibility permits; do not show fake online status.
- Add trending topics only when backed by real, abuse-resistant post activity and working topic navigation.

### Responsive shell
- Preserve the mobile bottom navigation.
- Add a desktop/tablet left navigation rail without duplicating navigation state or breaking Chats, Explore, Create, Activity and Profile.
- Constrain wide-screen content and test keyboard, touch and narrow-screen behaviour.

## Workstream 2 — Messaging, privacy and growth

- Enforce block and messaging-preference checks in both conversation creation and message writes.
- Add a real Wave action using the existing direct-message schema, subject to those checks.
- Add referral links with server-validated attribution and a transparent follow invitation; never silently follow users.
- Add contact discovery only through explicit user-selected contact permission and privacy-preserving matching. Never upload an entire address book by default.
- Add opt-in local discovery with coarse location only; never expose precise location.
- Add real mutual-friend/connection suggestions with dismissal and pagination.

## Workstream 3 — Presence and push delivery

- Reuse the existing Realtime Database multi-connection presence model and its disconnect cleanup.
- Verify privacy rules and only surface presence to permitted viewers.
- Implement FCM Web Push with service-worker handling, token registration/rotation/removal and trusted server-side delivery.
- Keep browser Notification permission separate from proof that push delivery is configured.
- Do not claim lock-screen delivery until HTTPS/PWA/browser/device tests and a real sender path succeed.

## Workstream 4 — Organisations, businesses and publishers

Introduce a separate organisation identity and membership model; do not overload personal profiles.

- Organisation types: PBO/NGO, CBO/community group, business, publisher/media outlet, and other approved institution.
- Verification workflow with evidence, reviewer decisions, expiry/re-verification and audit history.
- Multiple team members with least-privilege roles (owner, administrator, editor/publisher, analyst, moderator).
- Public organisation pages: mission, description, area served, contacts, programmes, projects and verified status.
- Publishing tools for news, awareness campaigns, announcements, events and opportunities.
- Editorial attribution, source links, correction history and moderation/reporting workflows.
- Business profiles with services/products, enquiries and offers.
- Organisation data must be tenant-scoped; member roles and access must be enforced by Firestore rules and trusted backend operations.

## Workstream 5 — Revenue and analytics

Build revenue features only on top of verified identities, auditable campaign data and a trusted payment integration.

- Free and paid organisation/business plans with explicit entitlements.
- Sponsored posts and campaign promotion with clear labels, approval, budget, schedule, spend caps and delivery reporting.
- Advertising reporting based on real impressions/clicks, with abuse controls and privacy-safe targeting.
- Event registration and ticketing with provider-confirmed payments and transparent fees.
- Creator memberships/tips/revenue share only after eligibility, payout and fraud rules exist.
- Donations/fundraising only for verified beneficiaries with payment reconciliation and records.
- Billing, invoices, receipts, subscription lifecycle, refunds and audit trails.
- Kenya-first payment integration should support a provider such as M-Pesa through a server-verified callback; no client-side claim of successful payment.

## Technical architecture constraints and current baseline

- Existing frontend: React, TypeScript, Vite, Firebase Auth and Firestore.
- Existing media delivery: Cloudflare Pages Functions and R2.
- Existing PWA manifest/service-worker generation: `vite-plugin-pwa`.
- Existing presence foundation: Firebase Realtime Database in `src/lib/pulse-presence.ts`, with per-user connection records and disconnect cleanup.
- Existing notification inbox: top-level Firestore `notifications` collection queried by `recipientUid`.
- The live notification listener is limited to the newest 100 records; older Activity records are fetched in cursor-based pages, and mark-all-read queries the full unread inbox in safe write batches.
- Discover now fetches discoverable profiles in bounded 50-member pages instead of downloading the entire public directory. Search covers loaded pages and the UI makes that scope clear.
- The organisation/business/publisher identity foundation, memberships, invitations, verification applications, private evidence storage, organization directory/profile/workspace and publish-as-organization attribution are implemented on the current organization branch; they still require final emulator and multi-account verification.
- The current codebase still has no trusted FCM delivery backend or Firebase Cloud Functions deployment configuration. Browser Notification permission is not FCM delivery.
- Direct-message block enforcement is now present in Firestore rules and UI; messaging-preference controls and end-to-end two-account checks remain release gates.
- Existing `functions/api` directory is Cloudflare Pages Functions; Firebase Functions, if introduced, must use a distinct configured source directory to avoid colliding with Cloudflare Pages routing.

## Delivery sequence

1. **Social foundation:** complete Activity/Discover, notification correctness, deep links, pagination, real presence surfaces, block/privacy enforcement and responsive navigation.
2. **Growth foundation:** referrals, consent-based contact matching and Wave.
3. **Organisation foundation:** tenant model, verification, memberships, roles, organisation pages and publishing.
4. **Revenue foundation:** plans/entitlements, sponsored campaigns, billing and payment-provider integration.
5. **Push and analytics hardening:** trusted push delivery, campaign metrics, observability, abuse controls and operational runbooks.

These workstreams belong to one product milestone but may be delivered through dependent, reviewable pull requests. Do not merge an incomplete dependent PR merely to make the milestone appear finished.

## Release gates

- TypeScript check and production build pass.
- Firestore, Realtime Database and Storage rules tests cover both allowed and denied cases.
- CI and Cloudflare preview checks pass on the final commit.
- No production data migration without a reviewed migration plan, backup and explicit approval.
- Two-account end-to-end checks cover notifications, mentions, follow/unfollow, blocked messaging, referrals and organisation permissions.
- Android Chrome/PWA push is verified on a real device before being described as working.
- Payment flows are verified with provider sandbox callbacks before live payments are enabled.
- Final review records verified behaviour, remaining external configuration, limitations and rollback steps.
- Merge requires explicit owner approval.
