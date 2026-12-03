const MAX_POST_MEDIA = 95 * 1024 * 1024;
const MAX_PROFILE_PHOTO = 5 * 1024 * 1024;
const MAX_PROFILE_COVER = 10 * 1024 * 1024;

function json(body, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' },
  });
}

async function verifyFirebaseUser(request, env) {
  const authorization = request.headers.get('Authorization') || '';
  const match = authorization.match(/^Bearer\s+(.+)$/i);
  const firebaseApiKey = env.FIREBASE_WEB_API_KEY || env.VITE_FIREBASE_API_KEY;
  const firebaseProjectId = env.FIREBASE_PROJECT_ID || env.VITE_FIREBASE_PROJECT_ID;
  if (!match || !firebaseApiKey || !firebaseProjectId) return null;

  const tokenParts = match[1].split('.');
  if (tokenParts.length !== 3) return null;
  let claims;
  try {
    const encoded = tokenParts[1].replace(/-/g, '+').replace(/_/g, '/');
    claims = JSON.parse(atob(encoded));
  } catch {
    return null;
  }
  if (
    claims.aud !== firebaseProjectId
    || claims.iss !== 'https://securetoken.google.com/' + firebaseProjectId
    || typeof claims.sub !== 'string'
    || claims.exp <= Math.floor(Date.now() / 1000)
  ) return null;

  const response = await fetch(
    'https://identitytoolkit.googleapis.com/v1/accounts:lookup?key=' + encodeURIComponent(firebaseApiKey),
    {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ idToken: match[1] }),
    },
  );
  if (!response.ok) return null;
  const payload = await response.json();
  const user = payload.users?.[0];
  return typeof user?.localId === 'string' && user.localId === claims.sub ? user.localId : null;
}

function cloudinaryCredentials(env) {
  const configuredValue = env.CLOUDINARY_URL;
  if (typeof configuredValue !== 'string' || !configuredValue.trim()) return null;

  // Cloudflare secrets are normally stored as the raw URL, but accept common
  // copy/paste formats too (an env assignment, surrounding quotes, whitespace).
  let raw = configuredValue.trim().replace(/^CLOUDINARY_URL\\s*=\\s*/i, '').trim();
  if (
    (raw.startsWith('"') && raw.endsWith('"'))
    || (raw.startsWith("'") && raw.endsWith("'"))
  ) {
    raw = raw.slice(1, -1).trim();
  }

  try {
    const url = new URL(raw);
    if (url.protocol !== 'cloudinary:' || !url.hostname || !url.username || !url.password) return null;
    let apiKey;
    let apiSecret;
    try {
      apiKey = decodeURIComponent(url.username);
      apiSecret = decodeURIComponent(url.password);
    } catch {
      return null;
    }
    if (!apiKey || !apiSecret) return null;
    return { cloudName: url.hostname, apiKey, apiSecret };
  } catch {
    return null;
  }
}

async function signCloudinaryParameters(parameters, apiSecret) {
  const serialized = Object.keys(parameters)
    .sort()
    .map(key => key + '=' + String(parameters[key]))
    .join('&');
  const bytes = new TextEncoder().encode(serialized + apiSecret);
  const digest = await crypto.subtle.digest('SHA-1', bytes);
  return Array.from(new Uint8Array(digest), byte => byte.toString(16).padStart(2, '0')).join('');
}

const MEDIA_POLICIES = {
  postMedia: {
    max: MAX_POST_MEDIA,
    types: ['image/jpeg', 'image/png', 'image/webp', 'image/gif', 'video/mp4', 'video/webm', 'video/quicktime'],
  },
  profilePhotos: {
    max: MAX_PROFILE_PHOTO,
    types: ['image/jpeg', 'image/png', 'image/webp'],
  },
  profileCovers: {
    max: MAX_PROFILE_COVER,
    types: ['image/jpeg', 'image/png', 'image/webp'],
  },
};

function safeCloudinaryPath(value) {
  return typeof value === 'string'
    && value.length <= 240
    && !value.includes('..')
    && !value.startsWith('/')
    && !value.endsWith('/');
}

export async function onRequestPost({ request, env }) {
  const credentials = cloudinaryCredentials(env);
  if (!credentials) return json({ error: 'Cloudinary is not configured. Check the CLOUDINARY_URL secret in Cloudflare Pages.' }, 503);
  const uid = await verifyFirebaseUser(request, env);
  if (!uid) return json({ error: 'Your PULSE session could not be verified. Sign in again.' }, 401);

  let body;
  try { body = await request.json(); } catch { return json({ error: 'Invalid media signing request.' }, 400); }
  const category = body?.category;
  const contentType = typeof body?.contentType === 'string' ? body.contentType.toLowerCase() : '';
  const size = Number(body?.size);
  const policy = Object.prototype.hasOwnProperty.call(MEDIA_POLICIES, category)
    ? MEDIA_POLICIES[category]
    : null;
  if (!policy) return json({ error: 'This media destination is not allowed.' }, 400);
  if (!Number.isFinite(size) || size < 1 || size > policy.max) {
    return json({ error: 'This file exceeds the allowed upload size.' }, 413);
  }
  if (!policy.types.includes(contentType)) {
    return json({ error: 'This file type is not allowed for this PULSE destination.' }, 415);
  }
  if (category === 'postMedia' && contentType.startsWith('image/') && size > 20 * 1024 * 1024) {
    return json({ error: 'Images must be 20 MB or smaller.' }, 413);
  }

  const resourceType = contentType.startsWith('video/') ? 'video' : 'image';
  const timestamp = Math.floor(Date.now() / 1000);
  const publicId = category + '/' + uid + '/' + crypto.randomUUID();
  const parameters = { overwrite: 'false', public_id: publicId, timestamp };
  const signature = await signCloudinaryParameters(parameters, credentials.apiSecret);

  return json({
    cloudName: credentials.cloudName,
    apiKey: credentials.apiKey,
    timestamp,
    publicId,
    resourceType,
    overwrite: false,
    signature,
  });
}

export async function onRequestDelete({ request, env }) {
  const credentials = cloudinaryCredentials(env);
  if (!credentials) return json({ error: 'Cloudinary is not configured.' }, 503);
  const uid = await verifyFirebaseUser(request, env);
  if (!uid) return json({ error: 'Your PULSE session could not be verified.' }, 401);

  let body;
  try { body = await request.json(); } catch { return json({ error: 'Invalid delete request.' }, 400); }
  const publicId = typeof body?.path === 'string' ? body.path : '';
  const category = publicId.split('/')[0];
  if (
    !['postMedia', 'profilePhotos', 'profileCovers'].includes(category)
    || !safeCloudinaryPath(publicId)
    || !publicId.startsWith(category + '/' + uid + '/')
  ) {
    return json({ error: 'You can only remove your own PULSE media.' }, 403);
  }

  const resourceTypes = category === 'postMedia' ? ['image', 'video'] : ['image'];
  for (const resourceType of resourceTypes) {
    const timestamp = Math.floor(Date.now() / 1000);
    const parameters = { invalidate: 'true', public_id: publicId, timestamp };
    const signature = await signCloudinaryParameters(parameters, credentials.apiSecret);
    const form = new URLSearchParams({
      public_id: publicId,
      timestamp: String(timestamp),
      invalidate: 'true',
      api_key: credentials.apiKey,
      signature,
    });
    const response = await fetch(
      'https://api.cloudinary.com/v1_1/' + encodeURIComponent(credentials.cloudName) + '/' + resourceType + '/destroy',
      {
        method: 'POST',
        headers: {
            'content-type': 'application/x-www-form-urlencoded',
        },
        body: form,
      },
    );
    const result = await response.json().catch(() => ({}));
    if (!response.ok) return json({ error: 'Cloudinary could not remove this media file.' }, 502);
    if (result.result === 'ok') return json({ deleted: true });
    if (result.result !== 'not found') return json({ error: 'Cloudinary could not remove this media file.' }, 502);
  }
  return json({ deleted: true });
}
