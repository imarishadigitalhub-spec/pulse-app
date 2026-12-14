# PULSE Live — Cloudflare Stream setup

PULSE Live uses Cloudflare Stream Live WebRTC (WHIP ingest and the Stream Player's WHEP playback). The app-side integration is committed, but Live stays unavailable until the account secrets below are configured and a paid Stream subscription is active.

## Required Cloudflare setup

1. Enable a Cloudflare Stream subscription for the account. Cloudflare's browser-based WebRTC Live flow requires Stream to be enabled.
2. Create an API token scoped to the PULSE Cloudflare account with **Stream Read** and **Stream Write** permissions.
3. In the Cloudflare Pages project for PULSE, add these server-side variables/secrets for both Production and Preview as appropriate:
   - `CLOUDFLARE_STREAM_ACCOUNT_ID` — account ID.
   - `CLOUDFLARE_STREAM_API_TOKEN` — API token (secret; never prefix with `VITE_`).
   - `PULSE_LIVE_ALLOWED_ORIGINS` — optional comma-separated HTTPS origins for PULSE deployments. The request origin is automatically included.
4. Ensure the existing Firebase Pages Function variables are present:
   - `FIREBASE_PROJECT_ID` (or the existing `VITE_FIREBASE_PROJECT_ID` fallback).
   - `FIREBASE_WEB_API_KEY` (or the existing `VITE_FIREBASE_API_KEY` fallback).
5. Redeploy the Pages project so the new Function receives its secrets. Test first on a preview deployment with a small private group.

## Security and product behaviour

- Firebase ID tokens are verified before create, status, or end operations.
- The Cloudflare Stream API token remains server-side.
- The WHIP publish URL is returned only to the signed-in creator and kept in component memory. It is not written to Firestore or browser storage.
- Feed posts store only the non-secret input ID and embed URL. Firestore rules validate the provider hostname, input ID shape, and creator-only end transition.
- The first release disables recording. It does not create replay videos or archive broadcasts.
- The creator's current HTTPS origin is allowed for playback; configure additional PULSE HTTPS origins in `PULSE_LIVE_ALLOWED_ORIGINS` if production and custom domains differ.

## Cost to approve before activation

Cloudflare's published Stream pricing currently lists delivery at **US$1 per 1,000 delivered minutes**. WebRTC broadcasts are currently not recorded, so they do not consume Stream recording storage. For example, 100 viewers watching for 30 minutes equals 3,000 delivered minutes, or about US$3 before taxes/other account-specific charges. Ingress and encoding are listed as free. Confirm current billing and limits in the Cloudflare dashboard before enabling Live.

The Live UI must not be considered production-enabled until the Stream subscription, scoped API token, Pages secrets, preview broadcast, viewer playback, stop flow, and billing controls have all been verified.
