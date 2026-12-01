# Isolated Cloudflare Preview Firebase project

PULSE Preview must never point at the production Firebase project `pulse-app-a5cd3` when running authenticated or write-enabled QA.

## One-time Firebase setup

1. In Firebase Console, create a separate project named for the PULSE Preview environment (for example, `pulse-app-preview`). Do not import production users or data.
2. Enable the same sign-in providers needed for QA (Email/Password and Google).
3. Create a Firestore database and Firebase Storage bucket in the Preview project.
4. Deploy the repository's current `firestore.rules` and `storage.rules` to the Preview project.
5. Register a Web App in the Preview Firebase project and copy its web configuration into the Cloudflare Pages **Preview** environment only.

## Cloudflare Pages variables

In Cloudflare Pages project `pulse-app-e4t`, set these variables for **Preview** deployments only:

- `VITE_FIREBASE_API_KEY`
- `VITE_FIREBASE_AUTH_DOMAIN`
- `VITE_FIREBASE_PROJECT_ID`
- `VITE_FIREBASE_STORAGE_BUCKET`
- `VITE_FIREBASE_MESSAGING_SENDER_ID`
- `VITE_FIREBASE_APP_ID`
- `VITE_FIREBASE_DATABASE_URL` (only if Realtime Database is enabled)

All values must come from the Preview Firebase Web App. In particular, `VITE_FIREBASE_PROJECT_ID` must not equal `pulse-app-a5cd3`. Keep the existing Production-scoped variables pointed at the production Firebase project. Never paste API configuration or private credentials into GitHub source code or chat.

## Firebase Authentication domains

Add the stable Cloudflare branch-preview hostname to **Preview Firebase Authentication > Settings > Authorized domains**:

`feature-explore-launch-miles.pulse-app-e4t.pages.dev`

If testing a unique deployment hash hostname instead, add that exact hostname too. Do not add a wildcard; Firebase Authorized Domains requires explicit hostnames.

## Verification before testing

1. In Cloudflare Pages, confirm the Preview and Production variable scopes separately.
2. Open the branch Preview URL and inspect Firebase Auth configuration in the browser's Network requests or Firebase console usage. Confirm Preview sign-ins/users appear only in the Preview Firebase project.
3. Create one disposable Preview test account and one test post. Confirm both exist only in the Preview project.
4. Only then run write-enabled QA on Preview.

## Existing direct-message attachment URLs

The code change to authenticated Storage reads prevents new message records from storing Firebase download-token URLs. It does not invalidate bearer tokens already issued to older attachments. Existing token URLs must be treated as potentially shareable until an authorized migration removes/revokes the old object download-token metadata and legacy message URL fields. Do not assume this source change revokes old links.
