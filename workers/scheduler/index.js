const FIRESTORE_SCOPE = 'https://www.googleapis.com/auth/datastore';
let cachedToken = null;
let cachedTokenExpiry = 0;

function base64Url(bytes) {
  const binary = Array.from(bytes, value => String.fromCharCode(value)).join('');
  return btoa(binary).replace(/=/g, '').replace(/\+/g, '-').replace(/\//g, '_');
}

function encodeJson(value) {
  return base64Url(new TextEncoder().encode(JSON.stringify(value)));
}

function pemToBytes(pem) {
  const body = pem.replace(/-----BEGIN PRIVATE KEY-----|-----END PRIVATE KEY-----|\s/g, '');
  const binary = atob(body);
  return Uint8Array.from(binary, char => char.charCodeAt(0));
}

async function getAccessToken(env) {
  if (cachedToken && Date.now() < cachedTokenExpiry - 60_000) return cachedToken;
  if (!env.GOOGLE_SERVICE_ACCOUNT_JSON || !env.PULSE_FIREBASE_PROJECT_ID) {
    throw new Error('Scheduler service account or Firebase project configuration is missing.');
  }
  const account = JSON.parse(env.GOOGLE_SERVICE_ACCOUNT_JSON);
  if (!account.client_email || !account.private_key) throw new Error('Scheduler service account JSON is invalid.');
  const now = Math.floor(Date.now() / 1000);
  const header = encodeJson({ alg: 'RS256', typ: 'JWT' });
  const claim = encodeJson({
    iss: account.client_email,
    scope: FIRESTORE_SCOPE,
    aud: 'https://oauth2.googleapis.com/token',
    iat: now,
    exp: now + 3600,
  });
  const unsigned = header + '.' + claim;
  const key = await crypto.subtle.importKey(
    'pkcs8',
    pemToBytes(account.private_key),
    { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' },
    false,
    ['sign'],
  );
  const signature = await crypto.subtle.sign('RSASSA-PKCS1-v1_5', key, new TextEncoder().encode(unsigned));
  const assertion = unsigned + '.' + base64Url(new Uint8Array(signature));
  const response = await fetch('https://oauth2.googleapis.com/token', {
    method: 'POST',
    headers: { 'content-type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer',
      assertion,
    }),
  });
  if (!response.ok) throw new Error('Google OAuth token exchange failed: ' + response.status);
  const token = await response.json();
  cachedToken = token.access_token;
  cachedTokenExpiry = Date.now() + Number(token.expires_in || 3600) * 1000;
  return cachedToken;
}

function firestoreBase(projectId) {
  return 'https://firestore.googleapis.com/v1/projects/' + encodeURIComponent(projectId) + '/databases/(default)/documents';
}

async function firestoreRequest(url, token, init = {}) {
  const response = await fetch(url, {
    ...init,
    headers: {
      authorization: 'Bearer ' + token,
      'content-type': 'application/json',
      ...(init.headers || {}),
    },
  });
  const body = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error('Firestore request failed: ' + response.status + ' ' + JSON.stringify(body).slice(0, 500));
  return body;
}

async function firestoreGetOptional(base, token, documentPath) {
  const response = await fetch(base + '/' + documentPath, {
    headers: { authorization: 'Bearer ' + token },
  });
  if (response.status === 404) return null;
  const body = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error('Firestore lookup failed: ' + response.status);
  return body;
}

function readArrayStrings(fields, key) {
  const values = fields[key]?.arrayValue?.values || [];
  return values.map(value => value.stringValue).filter(value => typeof value === 'string' && value.length > 0).slice(0, 10);
}

async function buildMentionWrites(base, token, ownerUid, postId, caption, taggedMemberUids, createdAt) {
  const writes = [];
  for (const recipientUid of taggedMemberUids) {
    if (!recipientUid || recipientUid === ownerUid) continue;
    const profilePath = 'publicProfiles/' + encodeURIComponent(recipientUid);
    const profile = await firestoreGetOptional(base, token, profilePath);
    const profileFields = profile?.fields || {};
    const username = profileFields.username?.stringValue || '';
    const displayName = profileFields.displayName?.stringValue || '';
    if (profileFields.discoverable?.booleanValue !== true || !username || !displayName) continue;

    const preferences = await firestoreGetOptional(base, token, 'users/' + encodeURIComponent(recipientUid) + '/settings/notifications');
    if (preferences?.fields?.mentions?.booleanValue === false) continue;
    const recipientBlockedOwner = await firestoreGetOptional(base, token, 'users/' + encodeURIComponent(recipientUid) + '/blockedUsers/' + encodeURIComponent(ownerUid));
    const ownerBlockedRecipient = await firestoreGetOptional(base, token, 'users/' + encodeURIComponent(ownerUid) + '/blockedUsers/' + encodeURIComponent(recipientUid));
    if (recipientBlockedOwner || ownerBlockedRecipient) continue;

    const notificationId = postId + '_' + recipientUid + '_mention';
    writes.push({
      update: {
        name: base + '/notifications/' + encodeURIComponent(notificationId),
        fields: {
          recipientUid: stringValue(recipientUid),
          actorUid: stringValue(ownerUid),
          type: stringValue('mention'),
          postId: stringValue(postId),
          mentionUsername: stringValue(username),
          previewText: stringValue(caption.slice(0, 180)),
          relationshipId: stringValue(notificationId),
          createdAt: timestampValue(createdAt),
          readAt: { nullValue: 'NULL_VALUE' },
        },
      },
      currentDocument: { exists: false },
    });
  }
  return writes;
}
function stringValue(value) { return { stringValue: String(value ?? '') }; }
function timestampValue(value) { return { timestampValue: value }; }

async function processDuePosts(env) {
  const projectId = env.PULSE_FIREBASE_PROJECT_ID;
  const token = await getAccessToken(env);
  const base = firestoreBase(projectId);
  const nowIso = new Date().toISOString();
  const queryResult = await firestoreRequest(base + ':runQuery', token, {
    method: 'POST',
    body: JSON.stringify({
      structuredQuery: {
        from: [{ collectionId: 'scheduledPosts' }],
        where: {
          compositeFilter: {
            op: 'AND',
            filters: [
              { fieldFilter: { field: { fieldPath: 'status' }, op: 'EQUAL', value: { stringValue: 'scheduled' } } },
              { fieldFilter: { field: { fieldPath: 'scheduleAt' }, op: 'LESS_THAN_OR_EQUAL', value: { timestampValue: nowIso } } },
            ],
          },
        },
        orderBy: [{ field: { fieldPath: 'scheduleAt' }, direction: 'ASCENDING' }],
        limit: 25,
      },
    }),
  });

  let published = 0;
  for (const row of queryResult) {
    const document = row.document;
    if (!document?.name || !document.updateTime) continue;
    const fields = document.fields || {};
    const readString = key => fields[key]?.stringValue || '';
    const jobId = document.name.split('/').pop();
    const ownerUid = readString('ownerUid');
    const caption = readString('caption');
    const postType = readString('postType') || 'text';
    const mediaURL = readString('mediaURL');
    const mediaPath = readString('mediaPath');
    const mediaType = readString('mediaType');
    const scheduleAt = fields.scheduleAt?.timestampValue;
    const taggedMemberUids = readArrayStrings(fields, 'taggedMemberUids');
    if (!jobId || !ownerUid || (!caption && !mediaURL) || !scheduleAt || !['text', 'image', 'video'].includes(postType) || fields.status?.stringValue !== 'scheduled') continue;

    const postName = base + '/posts/' + encodeURIComponent(jobId);
    const scheduledName = document.name;
    const publishedAt = new Date().toISOString();
    const postFields = {
      ownerUid: stringValue(ownerUid),
      authorName: stringValue(readString('authorName')),
      authorUsername: stringValue(readString('authorUsername')),
      authorPhotoURL: stringValue(readString('authorPhotoURL')),
      caption: stringValue(caption),
      postType: stringValue(postType),
      ...(mediaURL && mediaPath && mediaType ? {
        mediaURL: stringValue(mediaURL),
        mediaPath: stringValue(mediaPath),
        mediaType: stringValue(mediaType),
      } : {}),
      ...(taggedMemberUids.length ? { taggedMemberUids: { arrayValue: { values: taggedMemberUids.map(stringValue) } } } : {}),
      createdAt: timestampValue(publishedAt),
      expiresAt: { nullValue: 'NULL_VALUE' },
    };
    const jobFields = {
      status: stringValue('published'),
      updatedAt: timestampValue(publishedAt),
      publishedAt: timestampValue(publishedAt),
      postId: stringValue(jobId),
    };
    try {
      const mentionWrites = await buildMentionWrites(
        base, token, ownerUid, jobId, caption, taggedMemberUids, publishedAt,
      );
      await firestoreRequest(base + ':commit', token, {
        method: 'POST',
        body: JSON.stringify({
          writes: [
            {
              update: { name: postName, fields: postFields },
              currentDocument: { exists: false },
            },
            {
              update: { name: scheduledName, fields: jobFields },
              updateMask: { fieldPaths: ['status', 'updatedAt', 'publishedAt', 'postId'] },
              currentDocument: { updateTime: document.updateTime },
            },
            ...mentionWrites,
          ],
        }),
      });
      published += 1;
    } catch (error) {
      // A precondition conflict means another invocation changed this job.
      // Leave it untouched; the next scheduled tick will observe its new state.
      console.error('[PULSE scheduler] Job processing failed', { jobId, error: String(error) });
    }
  }
  return { due: queryResult.length, published };
}

export default {
  async scheduled(_controller, env, ctx) {
    ctx.waitUntil(processDuePosts(env).then(result => {
      console.log('[PULSE scheduler] Tick complete', result);
    }).catch(error => {
      console.error('[PULSE scheduler] Tick failed', String(error));
    }));
  },

  async fetch(request, env) {
    if (request.method !== 'GET') return new Response('Method not allowed', { status: 405 });
    const url = new URL(request.url);
    const expected = env.SCHEDULER_HEALTH_TOKEN;
    if (!expected || request.headers.get('authorization') !== 'Bearer ' + expected) {
      return new Response('Not found', { status: 404 });
    }
    return Response.json({
      service: 'pulse-scheduled-post-processor',
      status: 'ready',
      projectConfigured: Boolean(env.PULSE_FIREBASE_PROJECT_ID),
      serviceAccountConfigured: Boolean(env.GOOGLE_SERVICE_ACCOUNT_JSON),
    });
  },
};
