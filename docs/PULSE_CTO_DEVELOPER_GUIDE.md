# PULSE CTO Developer Guide and Delivery Register

**Document status:** Active engineering source of truth  
**Product owner:** PULSE owner  
**Engineering role:** Lead architecture / CTO support  
**Production project:** `pulse-app-a5cd3`  
**Production URL:** https://pulse-app-e4t.pages.dev  
**Repository:** https://github.com/imarishadigitalhub-spec/pulse-app  
**Integration PR:** https://github.com/imarishadigitalhub-spec/pulse-app/pull/24

This guide records the product direction, owner-approved constraints, architecture decisions, implementation sequence, security requirements, release gates and outstanding work. Update this document whenever a recommendation is accepted, changed or completed. A discussion is not considered implemented until its code, tests and release evidence are recorded here.

---

## 1. Product vision and non-negotiable standards

PULSE is to become a real, live, production social network for people, creators, community organisations, PBOs/NGOs, CBOs, businesses, institutions and news publishers. It is not a paper prototype, static demo, fake feed or UI-only exercise.

### Experience standard

- Edge-to-edge, content-first interface inspired by X, TikTok and Instagram.
- No legacy card/container/box-heavy visual language. Use full-bleed feed surfaces, clear separators only where useful, strong typography, media-first posts and responsive layouts.
- Mobile-first, with equally intentional desktop/tablet layouts.
- Explore, Profile and Chats will receive further polish after the current integration/reliability milestone; do not let cosmetic work displace core correctness.
- Interactions must be real: follows, likes, comments, replies, reposts, saves, messages, media uploads, notifications, organisation publishing and payments must persist and respect permissions.
- Never fabricate users, engagement, online presence, verification, trending scores, analytics, delivery or payment success.

### Data-preservation rules

- Preserve all existing production accounts (currently 14 reported), posts, media, comments, likes, follows, conversations, messages and other user-generated records.
- No destructive migration, production seeder, bulk account creation or bulk post publishing without a reviewed dry run and explicit owner approval for the exact target.
- Do not request or paste Firebase Admin private keys, service-account JSON, API secrets, FCM server credentials or payment credentials into chat, GitHub source or browser code.
- Preview deployments currently share production Firebase configuration. A preview write is therefore a production write unless an isolated staging Firebase project is deliberately configured and verified.
- Never merge an incomplete milestone just to close a PR. Never merge without explicit owner approval.

---

## 2. Pull-request and branch strategy

### PR #24 is the integration candidate

- PR #23: social Activity/Discover workstream.
- PR #24: organisation, business and publisher workstream, intended as the integrated milestone release candidate.
- Do not merge PR #23 separately while PR #24 is the chosen integration branch. First prove PR #24 contains the required PR #23 behaviour and has no missing commits or regressions. If PR #24 does not contain a change, port it deliberately and test it.
- PR #24 must be the single reviewed integration point for the social + organisation foundation. Its current state is open/unmerged; its latest commit and CI status must always be refreshed before making release claims.
- Keep NG1 on its own feature branch and integrate it only after the PR #24 baseline is accepted.

### Required review sequence

1. Refresh PR head SHA, base SHA, changed files, mergeability and latest workflow checks.
2. Inspect the full diff, not only the PR description.
3. Run TypeScript, production build, Firestore rules tests, Storage rules tests and any Realtime Database tests.
4. Verify Cloudflare Preview corresponds to the exact tested commit.
5. Review indexes, rules and migrations together with every new data access path.
6. Complete two-account and real-device checks.
7. Record failures and fixes in this guide.
8. Ask the owner for explicit merge approval. Do not infer approval from general trust or permission to act.

---

## 3. Delivery roadmap and completion gates

### Phase A — Integrate and harden the social foundation (PR #24)

**Activity and notifications**
- Recipient-scoped real-time inbox using the existing top-level `notifications` collection and `recipientUid` contract.
- Correct previews for likes, comments, replies, comment likes, reposts, follows and mentions.
- Deep links open the correct post and focus the exact comment/reply where available.
- All/Unread/type filters, exact unread count, cursor-based older pages and mark-all-read across the full unread set.
- Prevent duplicate or forged notifications; notification failure must not undo the underlying social action.
- Confirm read/write isolation between two accounts.

**Discover and social graph**
- Search and directory live on the Discover tab; no extra Explore People detour.
- Follow, Follow Back, Following, Message and Wave perform real actions.
- Bounded cursor pagination; do not download the whole directory.
- Search must disclose whether it covers loaded pages or the complete directory. Add backend search when scale requires it.
- Presence is shown only when real Realtime Database state and privacy rules permit it.
- Block/unblock must prevent new direct conversations and message writes in either direction.

**Responsive product shell**
- Mobile bottom navigation retained.
- Desktop/tablet navigation rail without duplicated or conflicting navigation state.
- Explore, Profile and Chats visual polish continues after reliability gates, retaining the edge-to-edge X/TikTok/Instagram-inspired direction.

**Exit criteria:** automated checks pass on the final SHA; preview verified; two-account notification, follow, block and messaging flows pass; no production records changed by tests.

### Phase B — Firestore / Storage / Realtime Database security release

The rules in the PR branch are source changes, not proof that production Firebase has been updated. Do not paste an entire replacement rules file into the Firebase Console based on an old copy. Review the final branch files and deploy the exact tested files only after approval.

**Existing Firestore areas to preserve and test**
- Personal profiles and public profiles; private user settings.
- Follow relationships and follower/following records.
- Posts, likes/reactions, comments/replies, reposts, quote posts, galleries, polls, events and saved posts.
- Top-level notifications with recipient-only reads and recipient-only `readAt` updates.
- Conversations, messages and message reactions; exactly two participants for direct conversations.
- Block records and bidirectional block enforcement.
- Organisations, organisation members, slug reservations, verification applications and platform administrator records.

**Organisation rules already introduced in the PR #24 branch**
- Public reads only for active public organisation profiles; members/admins can read permitted private data.
- Organisation creation must atomically create the owner membership and unique slug reservation.
- Membership roles: owner, admin, editor, analyst, moderator; invited/active/suspended status.
- Only authorised managers may invite/manage members; invitation acceptance cannot self-promote or alter assigned roles.
- Only owner may assign/remove administrators or transfer ownership through an explicitly validated process.
- Only owner/admin/editor may publish as the organisation; post must retain `organizationId` and `publishedByUid` attribution and match the organisation's public name/slug/logo.
- Verification status and reviewer decisions are not client-editable by ordinary organisation members.
- Verification evidence lives in the private `organizationVerification/{orgId}/{uid}/{fileName}` Storage path; only permitted managers/reviewers can access it. Editor uploads, public reads, overwrites and client deletes must be denied.
- `platformAdmins` is not client-writable. Bootstrap and revocation are owner-controlled using the documented trusted process.

**Rules additions required as later features are implemented**
- Referral attribution: validate referral code ownership, prevent self-referrals and replay/duplicate rewards; rewards must be server-calculated.
- Push tokens: owner-scoped create/read/delete, token rotation and cleanup; no client ability to send notifications.
- Organisation campaigns/ad orders: tenant-scoped reads; all budgets, spend, approvals, delivery metrics and status transitions written by trusted backend only.
- Subscriptions/billing/payment events/payouts: client may read only its own permitted invoices/status; client must never create a successful payment, alter balance, grant entitlements or mark a payout complete.
- Event registrations/ticketing/donations: enforce ownership, capacity and idempotency; payment confirmation only from verified provider callbacks.
- Reports/moderation/audit: private reporter identity, least-privilege reviewer access, immutable audit events where required.
- Analytics: do not permit clients to submit authoritative impressions, clicks, revenue or creator earnings without abuse-resistant server validation.
- NG1 voice replies and Pulse Drops: authenticated owner-scoped media access; validate duration, sender, parent post/comment and expiry metadata; prevent arbitrary path references and public bucket exposure.

**Required rules tests**
For every collection/path, write positive and negative tests: signed out, wrong user, wrong tenant, wrong role, suspended member, forged owner/actor, altered immutable fields, oversized/invalid payload, expired content and replayed event. Test atomic multi-document operations using `getAfter` where required. Test Storage rules separately. Test Realtime Database presence privacy and multi-connection cleanup.

**Deployment order**
1. Freeze the schema and enumerate every client/backend read and write.
2. Update Firestore rules, Storage rules, Realtime Database rules and indexes in the same reviewed branch.
3. Run emulator suites from a clean environment.
4. Review denied-case coverage and query/index requirements.
5. Deploy rules/indexes as a separately recorded production change with rollback copy and owner approval.
6. Verify production rules in Firebase Console and run safe read-only/controlled smoke tests.
7. Do not seed production data until this stage is verified.

### Phase C — Organisation platform completion

- Complete team management UI: invite, resend, revoke, accept, change permitted role, suspend/remove member and transfer ownership safely.
- Complete verification submission/review queue with private evidence, reviewer notes, audit history, rejection/needs-information workflow and re-verification.
- Ensure only authorised platform reviewers can access the review queue. Bootstrap the first platform administrator through the trusted owner process; never add an admin-creation client button.
- Organisation notifications/inbox and follower-aware engagement.
- Organisation page sections: mission, area served, programmes, projects, services, contacts and verified state.
- Newsroom: drafts, editorial review, publication scheduling, source attribution, correction history, author/editor attribution and moderation.
- Community events, opportunities, announcements and campaigns.
- Organisation analytics based on real server-verifiable events.

### Phase D — Growth, referrals, contacts and local discovery

- Referral URLs use stable Firebase UID/code attribution, server validation, anti-abuse controls and attribution expiry.
- Signup invitation may offer a follow; never silently follow a person without consent.
- WhatsApp sharing uses a normal shareable referral URL; do not scrape WhatsApp contacts.
- Contact matching uses explicit Contact Picker selection where supported, clear consent, data minimisation and privacy-preserving matching. Never upload a full address book by default.
- Nearby discovery requires explicit location permission and coarse location only. Do not infer or expose precise location.
- Persist dismissals and paginate recommendations. Mutual connections must be computed from real graph data.

### Phase E — NG1: Voice Replies + Pulse Drops

NG1 is a separate feature programme, not a replacement for PR #24.

**Branch:** `feature/ng1-voice-replies-pulse-drops`

- Voice replies: authenticated users can record and send audio replies up to 15 seconds, with playback, duration and ownership validation.
- Voice media must use authenticated, private Storage access. Do not expose permanent public download-token URLs as the security boundary.
- Pulse Drops: ephemeral posts with 1-hour or 24-hour duration, visible countdown and an authoritative `expiresAt` timestamp.
- Expired drops must be consistently excluded from Explore/feeds, profile timelines and detail surfaces. Client filtering alone is not sufficient as the only control.
- Add required Firestore indexes and Storage rules; use a trusted scheduled cleanup/retention path where appropriate. Expiry must not delete unrelated user content.
- Test upload cancellation, unsupported/oversized audio, access by non-participants, expiry boundaries, timezone/device differences, offline retry and deleted media.
- Build on the accepted PR #24 baseline. Keep NG1 separate until its own CI, preview, security and real-device tests pass.
- Do not run production seeding or change existing account/post data as part of NG1.

### Phase F — Push notifications

- Implement Firebase Cloud Messaging Web Push with service-worker integration, VAPID configuration, token registration/rotation/revocation and trusted server-side delivery.
- Add per-user opt-in, categories, quiet preferences and unsubscribe controls.
- Do not equate browser notification permission with successful push delivery.
- Test Android Chrome/PWA on real devices, background/closed-app delivery, token refresh, denied permission and logout cleanup before claiming lock-screen support.

### Phase G — Sustainable revenue and payments

- Define free/paid organisation plans and explicit entitlements before charging.
- Sponsored posts must be labelled; include approval, audience constraints, budget, schedule, spend cap, billing state, delivery reports and refund handling.
- Ads must not be disguised as organic posts or use sensitive-trait targeting.
- Ticketing, donations and fundraising require verified beneficiaries, clear fees, receipts, reconciliation, refund/dispute handling and audit trails.
- Kenya-first M-Pesa integration must run through a trusted backend (for example a secured Cloudflare Pages Function or a separately configured Firebase backend), with credentials stored only as server secrets.
- Verify provider callbacks server-side, query provider transaction status where appropriate, validate amount/reference/merchant, process idempotently and reconcile pending/failed/reversed payments.
- Client code may initiate checkout and display server-confirmed status; it must never mark payment successful or grant paid entitlements itself.
- Test provider sandbox callbacks and replay/fraud cases before enabling live payments.

### Phase H — Seeded launch content: 10 accounts and 40 posts

Agreed delivery target: prepare a controlled launch-content set of **10 accounts and 40 posts** so Explore has meaningful content. This is not permission to seed production immediately.

**Recommended implementation**
- Prepare exactly 10 approved showcase identities and 40 authored posts (four posts per account is the simplest balanced baseline).
- Use real organisations, publishers, businesses, community groups or creators that the owner controls or has permission to represent. Do not invent people, fake testimonials, fake followers, fake likes, fake comments or false verification.
- Include a representative mix of community awareness, local news with source links, events/opportunities, organisation updates, business/service updates and creator/community posts. Every item needs an approved owner, text/media rights, publication date and visibility.
- Keep account identity and post attribution consistent; organisation posts must use the organisation publishing model, not a fake personal profile.
- Use authentic licensed/owner-provided images and videos. No scraped or copyrighted material without permission.
- Build a dry-run seeder with an explicit allowlist of target UIDs/organisation IDs, deterministic document IDs, idempotent upserts, content manifest, count report and rollback/deactivation plan. It must refuse to run when the Firebase project ID is not the explicitly selected target.
- First run against an isolated staging Firebase project. Test Explore, media loading, pagination, mobile/desktop layouts, search, profile links and moderation.
- Production execution is a separate owner approval after the rules release. Preserve the existing 14 accounts and all their content. Never reset or overwrite the database.
- Seed only approved account/profile and post records. Do not seed engagement counts, fake social proof or artificial online presence.

### Phase I — Product polish and scale

After correctness and launch content are in place, continue the edge-to-edge redesign and performance work across Explore, Profile and Chats. Include responsive interaction tests, media loading, accessibility, keyboard/touch, feed performance, pagination, caching, observability, error reporting and abuse prevention. Avoid container/card-heavy redesign regressions.

---

## 4. Firestore data model: target additions

Do not create every collection in advance. Add a collection only when its owning workflow, trusted writer, read model, retention policy, indexes and emulator tests are ready.

| Domain | Collection/path | Client authority |
|---|---|---|
| Organisation identity | `organizations/{orgId}` | Public fields readable by visibility; writes limited by role and immutable-field validation |
| Membership | `organizations/{orgId}/members/{uid}` | Self acceptance under invite; managers administer permitted roles |
| Verification | `organizationApplications/{applicationId}` | Managers submit; trusted reviewer decides |
| Verification evidence | Storage `organizationVerification/{orgId}/{uid}/...` | Private manager/reviewer access |
| Referrals | `referralCodes/{code}`, `referralAttributions/{id}` | Server validates attribution and rewards |
| Push | `users/{uid}/pushTokens/{tokenId}` | User registers/removes own token; server sends |
| Campaigns | `organizationCampaigns/{campaignId}` | Tenant members read; trusted backend controls approval/spend/status |
| Ads/orders | `adOrders/{orderId}` | Owner reads; backend controls financial state |
| Billing | `billingAccounts/{uidOrOrgId}`, `subscriptions/{id}` | Server writes entitlements and balances |
| Payments | `paymentEvents/{providerEventId}` | Server-only create/update; idempotent callbacks |
| Payouts | `payouts/{id}` | Server-only |
| Moderation | `reports/{id}`, `moderationActions/{id}` | Private reporter/reviewer access; audited decisions |
| Analytics | Aggregated event/metric collections | Trusted ingestion/aggregation; clients cannot assert authoritative metrics |
| NG1 | Voice reply metadata + Drop metadata | Authenticated ownership/participant checks; server timestamps and expiry |

Keep the existing `notifications` collection and `recipientUid` contract. Do not migrate to a nested notification collection without a separately tested migration.

---

## 5. Release checklist (must be completed against one exact commit)

- [ ] PR #24 diff reviewed and confirmed to include all required PR #23 social functionality.
- [ ] Latest TypeScript check and production build pass.
- [ ] Firestore emulator tests pass, including positive and negative cases for every changed path.
- [ ] Storage rules tests pass, including private verification and NG1 media paths when introduced.
- [ ] Realtime Database rules/presence tests pass.
- [ ] Firestore indexes deployed and verified for all production queries.
- [ ] Cloudflare Preview URL maps to the exact tested commit.
- [ ] Two-account tests pass: sign-in, follow/unfollow, like/unlike, comment/reply/mention, Activity preview/deep link, unread/mark-all-read, block/unblock, DM/Wave.
- [ ] Organisation tests pass: create, slug collision, invite/accept/revoke, role denial, publishing attribution, private evidence, reviewer decisions and tenant isolation.
- [ ] Android Chrome/PWA tests pass for media, navigation and push where claimed.
- [ ] Production data integrity check confirms existing 14 accounts and their content are preserved.
- [ ] Seed dry run reports exactly 10 approved accounts and 40 approved posts; staging run is verified.
- [ ] M-Pesa/payment sandbox callback and replay tests pass before billing activation.
- [ ] Rollback and incident notes are recorded.
- [ ] Owner gives explicit merge approval.

---

## 6. Decision and delivery register

Append new entries here. Each entry records the date, decision, status and evidence. Do not silently discard an agreed requirement.

| Date | Decision / commitment | Status |
|---|---|---|
| 2026-12-02 | PULSE must be a real production social platform, not a fake demo; preserve existing production data. | Binding |
| 2026-12-02 | Edge-to-edge X/TikTok/Instagram-inspired experience; avoid old container/box-heavy styling. | Binding design direction |
| 2026-12-02 | PR #23 social work and PR #24 organisation work form one integration milestone; PR #24 is the integration candidate. | In progress; verify full inclusion |
| 2026-12-02 | Complete Activity/Discover, organisation/publisher foundations, security rules, testing and review before merge. | In progress |
| 2026-12-02 | Update Firestore/Storage/Realtime Database rules only after schema/workflow review; test before production deployment. | In progress |
| 2026-12-02 | NG1 means Voice Replies + Pulse Drops; keep on a separate branch and build after the PR #24 baseline. | Planned |
| 2026-12-02 | Prepare 10 approved accounts and 40 authentic posts for Explore; no production seeding without separate approval. | Planned |
| 2026-12-02 | Continue deeper Explore, Profile and Chats polish after the current reliability/integration milestone. | Planned |
| 2026-12-03 | PR #24 is five commits behind PR #23 by ancestry, but code review confirmed equivalent Activity history filtering, bounded Discover pagination, cursor continuation, and loaded-page search disclosure are present in PR #24. No blind cherry-pick required. | Functionally reconciled; final CI pending |
| 2026-12-03 | Storage emulator exposed an overwrite gap for private organization verification evidence; added `resource == null` to the create rule in commit `c4a4779` so existing evidence cannot be replaced through the create path. | Fix committed; rerun on exact SHA pending |
| 2026-12-03 | Integration commit `5457961` deployed successfully to Cloudflare Preview `https://fbb8cecf.pulse-app-e4t.pages.dev`; Cloudflare check passed. Latest recorded CI still reports the earlier Storage overwrite test failure on `f38da3e`; no CI run has yet reported against `5457961`. | Preview pass; Storage emulator re-run required before merge |

### Change-control rule

When the owner accepts a recommendation:
1. Add it to this register and the relevant workstream.
2. Convert it into an implementation task with acceptance criteria.
3. Implement it on the correct feature branch.
4. Add positive and negative tests.
5. Record the commit, CI run and preview evidence.
6. Mark it complete only after verification, not when code is merely committed.

When a requirement is superseded, record what changed and why rather than deleting the earlier decision.
