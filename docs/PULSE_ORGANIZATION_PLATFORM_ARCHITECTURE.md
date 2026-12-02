# PULSE Organisation, Business and Publisher Platform

This is a dependent workstream in the PULSE Social, Community and Revenue Platform milestone. It builds on the social foundation in PR #23.

## Product model

Use one organisation entity with a controlled `type` discriminator:
- `pbo_ngo`
- `cbo`
- `business`
- `publisher`
- `community_group`
- `institution`

An organisation is not a personal account. People authenticate as themselves and receive access through organisation membership records.

## Firestore model

### `organizations/{organizationId}` — public profile
- `name`, normalized unique `slug`, `type`
- `description`, `mission`, `website`
- coarse `county` / `town` / `area` labels only
- `logoURL`, `coverURL`
- `ownerUid`
- `visibility` and operational `status`
- server-controlled `verificationStatus`
- `createdAt`, `updatedAt`

### `organizations/{organizationId}/members/{uid}` — private membership
- `uid`, `role` (`owner`, `admin`, `editor`, `analyst`, `moderator`)
- `status` (`invited`, `active`, `suspended`)
- `createdAt`, `acceptedAt`

### `organizationApplications/{applicationId}` — private verification workflow
- `organizationId`, `submittedByUid`
- document references to private verification evidence
- `status` (`pending`, `approved`, `rejected`, `needs_information`)
- reviewer identity, decision notes and timestamps

### Later dependent collections
- organisation publishing should integrate with the existing social post/feed contract while retaining `organizationId` and `publishedByUid` attribution.
- `organizationCampaigns`, `adOrders`, `billingAccounts`, `subscriptions`, `paymentEvents` and `payouts` are server-controlled financial records, not client-authoritative documents.

## Security rules

- Public users may read only active, public organisation profiles.
- Only active organisation members may read private membership and application data.
- Organisation owner/admin/editor capabilities are distinct.
- Only the owner may assign or remove administrators; admins cannot promote themselves or create another owner.
- Invited members accept their own invitations; they cannot alter the assigned role.
- Client users cannot set verification state, reviewer decisions, billing state, paid status, campaign spend, payment success or payout state.
- Verification evidence must be stored privately, not in the public media bucket.
- Membership and organisation creation must be atomic and covered by emulator tests for allowed and denied cases.

## Publishing and monetisation

- Posts must clearly distinguish personal authorship from organisation publication.
- The publishing member is always recorded separately from the organisation identity.
- Verified status is displayed only when approved by a trusted reviewer.
- Sponsored content must be clearly labelled and governed by campaign budget, schedule, approval and spend limits.
- Payment completion must be based on provider-verified callbacks, never a client-side success flag.
- Kenya-first payments can support M-Pesa through a trusted backend integration and sandbox verification before live activation.

## Privacy and compliance

- Use coarse location labels, not precise coordinates, for organisation discovery.
- Collect only the verification evidence needed for the relevant organisation type.
- Define retention, access, correction and deletion procedures for evidence and member data.
- Separate advertising consent from ordinary service usage and never infer sensitive traits for targeting.

## Delivery gates

1. Secure organisation creation and membership model.
2. Public directory and organisation profile pages.
3. Team invitations, role controls and verification workflow.
4. Organisation publishing with correct attribution and feed integration.
5. Campaigns and analytics.
6. Subscription billing, ads and payment provider integration.

Do not describe an organisation as verified, a campaign as paid, or a payment as complete until the trusted backend has confirmed it.


## Initial platform administrator bootstrap

The client cannot grant platform administrator access. The Firestore `platformAdmins` collection is read-only to clients; its records must be created by a trusted project owner through Firebase Console or a trusted administrative backend.

For the initial release, the project owner can create:

- Collection: `platformAdmins`
- Document ID: the platform administrator's Firebase Authentication UID
- Fields: `active: true`, `createdAt: <server timestamp>`, `role: "platform_super_admin"`

The signed-in application reads only the current user's own administrator record. Firestore and Storage rules use that record (or the equivalent `platformSuperAdmin` custom claim) to authorize private evidence review. Never expose an admin-creation button or permit client writes to this collection.

The UID must be copied from the intended administrator's Firebase Authentication user record. Remove or set `active: false` to revoke access. This bootstrap step must be completed before the in-app verification queue can be used.
