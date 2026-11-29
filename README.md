# PULSE

**Your people. Your moments. Your world.**

PULSE is a mobile-first social and messaging application built with React, TypeScript, Vite and Firebase. It is designed to bring people, conversations and social experiences together.

## Current status

PULSE is under active development and is being prepared for beta testing.

Profile viewing and the current application foundation are available. Messaging capabilities including image, video, document and audio sharing, camera capture, video calling, and chat appearance customization are still being developed. Do not treat these features as complete.

## Technology

- React and TypeScript
- Vite
- Firebase Authentication
- Cloud Firestore
- Firebase Storage
- Progressive Web App support

## Local development

Requirements: Node.js and npm.

1. Install dependencies:

   `npm install`

2. Create your local environment file:

   `cp .env.example .env.local`

3. Add your Firebase project's configuration values to `.env.local`.

4. Start the development server:

   `npm run dev`

5. Create a production build:

   `npm run build`

## Firebase environment variables

The application expects these variables:

- `VITE_FIREBASE_API_KEY`
- `VITE_FIREBASE_AUTH_DOMAIN`
- `VITE_FIREBASE_PROJECT_ID`
- `VITE_FIREBASE_STORAGE_BUCKET`
- `VITE_FIREBASE_MESSAGING_SENDER_ID`
- `VITE_FIREBASE_APP_ID`

Never commit `.env.local` or other files containing real credentials.

## Cloudflare Pages

Recommended build settings:

- Framework preset: React (Vite)
- Root directory: `/`
- Production branch: `main`
- Build command: `npm run build`
- Build output directory: `dist`

Configure all six Firebase environment variables in Cloudflare Pages project settings before deploying.

## Firebase security

Firestore and Storage rules are maintained in this repository. Review and test security rules before deploying them to Firebase. A Cloudflare Pages deployment does not deploy Firebase rules.

## License

See [LICENSE](LICENSE).


## PULSE launch preview accounts

The optional launch seeder creates ten real Firebase Authentication users, public profile documents and twenty sample Explore posts. It is intentionally run locally with the Firebase Admin SDK; it is not part of the Cloudflare build and does not expose service credentials to the browser.

The ten proposed identities are:

- PULSE App — `pulseapp@gmail.com`
- Imarisha Jamii CBO — `imarishajamiicbo@gmail.com`
- PULSE Connect — `pulseconnect@gmail.com`
- PULSE Creator — `pulsecreator@gmail.com`
- Jamii Tech Solutions — `jamiitechsolutions@gmail.com`
- Powerhouse Church — `powerhousechurch@gmail.com`
- Bamburi Youth Network — `bamburiyouth@gmail.com`
- Mikoko Community Hub — `mikokohub@gmail.com`
- Coast Creatives — `coastcreatives@gmail.com`
- Mombasa Business Circle — `mombasabusiness@gmail.com`

These are launch-preview identities and sample posts, not verified claims of affiliation with third-party organizations. Confirm control of each identity before presenting it as an official organizational account.

### Run the seeder

1. Create or select the PULSE Firebase project and enable Email/Password sign-in.
2. In Firebase Console, open Project settings → Service accounts and generate a private key for a dedicated service account with the minimum required Auth and Firestore administrative permissions.
3. Save the JSON key outside the repository. Never upload it to GitHub or send it in chat.
4. From the repository root, install the Admin SDK locally without adding it to the browser bundle:

   `npm install --no-save firebase-admin`

5. Run the seeder, replacing the project ID and local key path:

   `PULSE_FIREBASE_PROJECT_ID=your-project-id GOOGLE_APPLICATION_CREDENTIALS=/absolute/path/to/service-account.json node scripts/seed-pulse-community.mjs`

The script is idempotent for existing Auth users and seeded post IDs. Newly created account passwords are written to the ignored local file `pulse-demo-accounts.csv` with restrictive file permissions. Keep it private, share credentials securely, and delete it after account owners have taken control. Accounts are created with email verification disabled; owners should create the mailboxes and then complete email verification/password setup before launch.

The seed posts use public sample image and video URLs to avoid Firebase Storage uploads and associated storage/bandwidth charges. Replace them with approved original media before public launch. The seeded content is explicitly marked as launch-preview content.

**Important:** The seeder uses privileged Admin SDK credentials and bypasses Firestore client rules. Run it only against the intended PULSE project after checking the project ID. It does not deploy Firestore or Storage rules.
