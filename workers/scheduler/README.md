# PULSE scheduled publishing Worker

This Cloudflare Worker processes due PULSE text-post jobs once per minute. It is intentionally separate from the Pages app and does not rely on a creator's browser remaining open.

## Required one-time setup

1. Create a dedicated Google Cloud service account for the PULSE Firebase project.
2. Grant only the Firestore data access role required for the scheduler (start with **Cloud Datastore User**; review actual API permission needs before production).
3. Create a JSON key for that service account and store the complete JSON as a Cloudflare Worker secret named `GOOGLE_SERVICE_ACCOUNT_JSON`. Never commit the key to Git.
4. Set `PULSE_FIREBASE_PROJECT_ID` to the exact Firebase project ID (already set in `wrangler.toml` for the current PULSE project).
5. Set `SCHEDULER_HEALTH_TOKEN` as a separate random secret if the health endpoint is used.
6. From this directory, deploy with Wrangler after reviewing the service account permissions and Cloudflare account target.

Example commands (run locally in the repository; do not paste secret values into chat or commit them):

```sh
npx wrangler secret put GOOGLE_SERVICE_ACCOUNT_JSON
npx wrangler secret put SCHEDULER_HEALTH_TOKEN
npx wrangler deploy
```

## Processing contract

- Only `scheduledPosts` with `status == scheduled` and `scheduleAt <= now` are selected.
- A scheduled job's ID is reused as the resulting `posts/{postId}` ID.
- Tagged member UIDs are copied into the post. The Worker resolves each profile at publication time and creates a stable Activity mention only when the profile is discoverable, mentions are enabled, and neither account has blocked the other.
- Firestore commit creates the post and marks the job published atomically.
- Firestore update-time preconditions prevent two overlapping invocations from publishing the same job.
- Jobs are never marked published before the post document is created.
- This first implementation processes **text-only personal-account posts**, including up to 10 UID-only member tags. Media, organization posting, rescheduling/editing, retries/dead-letter visibility and operational alerts are separate acceptance items.

## Production safety

The Worker uses a dedicated service-account secret and Firestore REST API. The browser never receives privileged credentials. Keep the worker health endpoint private, rotate credentials if exposed, and test with a non-production Firebase project before enabling the Cron trigger for production.
