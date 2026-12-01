# PULSE production launch seeder runbook

## Safety model

The launch seeder is restricted to Firebase project `pulse-app-a5cd3`. It performs a live preflight before writing:
- It aborts if any of the ten target Auth email addresses already exists.
- It aborts if any deterministic launch post ID already exists.
- Without `--execute`, it is **dry-run only** and exits without creating Auth accounts or Firestore documents.
- Actual execution requires both `--execute` and `PULSE_ALLOW_PRODUCTION_SEED=YES`.

The seeder creates ten clearly labelled launch-preview accounts and forty labelled sample posts, plus their profiles, follow relationships and demo engagement. Do not run it until the owner has approved the production sample content and confirmed the target project.

## Authentication

Do not use or share a service-account private key. Use Google Cloud Application Default Credentials (ADC) in an authorized Google Cloud Shell session:
1. Open Google Cloud Shell while signed into an account with the minimum required Firebase Authentication and Firestore permissions for project `pulse-app-a5cd3`.
2. Install the seeder-only dependency without changing the app lockfile: `npm install --no-save firebase-admin`.
3. Authenticate ADC: `gcloud auth application-default login`.
4. Set the project: `export PULSE_FIREBASE_PROJECT_ID=pulse-app-a5cd3`.

## Dry run

Run `node scripts/seed-pulse-community.mjs`. Review the preflight output. This must report that no target account email or deterministic post ID conflicts exist. A dry run performs no writes.

## Explicit production execution

Only after reviewing the dry-run output and receiving explicit production approval:
```bash
export PULSE_ALLOW_PRODUCTION_SEED=YES
node scripts/seed-pulse-community.mjs --execute
```

The script creates temporary passwords and writes them to `pulse-demo-accounts.csv` with restrictive local file permissions. Treat that file as highly sensitive, transfer credentials through a secure channel, and securely delete the file after the accounts have been handed over. Never upload it to GitHub, attach it to chat, or commit it.

## Important limitations

- This script is a one-time launch seed, not a general-purpose idempotent migration. A second run will abort when its Auth accounts already exist.
- The preflight protects existing accounts and deterministic post IDs from being overwritten. If a write fails part-way through the Firestore phase, inspect the newly created launch-preview records before any retry; do not manually rerun blindly.
- The seeder has not been executed as part of CI or this engineering review.
