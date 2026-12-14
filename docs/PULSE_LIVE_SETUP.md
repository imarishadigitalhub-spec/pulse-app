# PULSE Live — zero-budget YouTube integration

## Default provider: YouTube Live

PULSE uses YouTube as the hosted broadcast provider so the project does not need a paid Cloudflare Stream subscription, streaming API token, media server, or PULSE-owned video delivery bill.

### Creator workflow

1. The creator enables and starts a public or unlisted broadcast in YouTube Studio or the YouTube mobile app.
2. The creator copies the YouTube Live URL.
3. In PULSE, open Create → Live, enter a title and introduction, paste the YouTube link, and publish.
4. PULSE creates an authenticated feed post with a canonical YouTube privacy-enhanced embed URL.
5. Viewers watch the broadcast in the PULSE feed and use PULSE's existing comments, reactions, shares, and reporting tools.

PULSE accepts YouTube `youtube.com/live/<id>`, `youtube.com/watch?v=<id>`, and `youtu.be/<id>` URLs. The client extracts and validates the 11-character video ID. Firestore rules independently validate the ID and require the exact `https://www.youtube-nocookie.com/embed/<id>` playback URL. No YouTube API key is required for this embed-only flow.

### Honest product limitations

- Camera capture and broadcast start happen in YouTube, not inside PULSE.
- The creator must meet YouTube's channel eligibility and live-stream activation requirements.
- The creator must allow embedding for the video. A public stream can be discovered on YouTube; an unlisted stream can be watched by anyone who has its link. Do not treat unlisted as private.
- PULSE does not ingest, relay, record, archive, or moderate the underlying YouTube video. YouTube controls the stream and its availability.
- PULSE comments and reactions remain in PULSE; YouTube Live Chat is not mirrored.
- The PULSE "End Live post" action ends the PULSE feed listing only. The creator must separately stop the actual broadcast in YouTube Studio or the YouTube app.
- The video may show a waiting/offline player until YouTube starts the broadcast or if the creator ends it.
- YouTube does not charge PULSE a streaming API fee for this embed-only approach, but creators and viewers still use internet data and YouTube controls eligibility and limits.

## Security

- PULSE accepts only HTTPS YouTube URL forms and stores only the validated video ID plus a canonical privacy-enhanced embed URL.
- Firestore rules validate provider, video ID shape, and exact embed hostname/path; clients cannot publish arbitrary iframe URLs.
- Only the authenticated creator can create the Live post or change its live status to ended.
- YouTube embeds are third-party content. Viewers should understand that playback is provided by YouTube and subject to YouTube's privacy and terms.

## Deferred optional provider: Cloudflare Stream

The repository retains the earlier Cloudflare Stream WebRTC integration as an optional future provider. It is not required for the zero-budget YouTube flow and must remain disabled unless the project owner explicitly approves its usage-based costs, configures server-side secrets, and completes preview broadcast, playback, stop, abuse-control, and billing tests. Never add Cloudflare Stream secrets to client-side `VITE_*` variables.
