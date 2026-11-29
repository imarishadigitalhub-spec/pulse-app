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
  if (!match || !env.FIREBASE_WEB_API_KEY || !env.FIREBASE_PROJECT_ID) return null;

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
    claims.aud !== env.FIREBASE_PROJECT_ID
    || claims.iss !== 'https://securetoken.google.com/' + env.FIREBASE_PROJECT_ID
    || typeof claims.sub !== 'string'
    || claims.exp <= Math.floor(Date.now() / 1000)
  ) return null;

  const response = await fetch(
    'https://identitytoolkit.googleapis.com/v1/accounts:lookup?key=' + encodeURIComponent(env.FIREBASE_WEB_API_KEY),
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

function safeSegment(value) {
  return String(value || 'upload').replace(/[^a-zA-Z0-9._-]/g, '_').slice(-90) || 'upload';
}

export async function onRequestPost({ request, env }) {
  if (!env.PULSE_MEDIA || !env.PULSE_MEDIA_PUBLIC_BASE_URL || !env.FIREBASE_WEB_API_KEY || !env.FIREBASE_PROJECT_ID) {
    return json({ error: 'Cloudflare media storage is not configured. Add the PULSE_MEDIA R2 binding and Firebase verification variables.' }, 503);
  }

  const uid = await verifyFirebaseUser(request, env);
  if (!uid) return json({ error: 'Your PULSE session could not be verified. Sign in again.' }, 401);

  const form = await request.formData();
  const file = form.get('file');
  const category = form.get('category');
  if (!(file instanceof File)) return json({ error: 'Choose a file to upload.' }, 400);

  const limits = {
    postMedia: { max: MAX_POST_MEDIA, types: ['image/jpeg', 'image/png', 'image/webp', 'image/gif', 'video/mp4', 'video/webm', 'video/quicktime'] },
    profilePhotos: { max: MAX_PROFILE_PHOTO, types: ['image/jpeg', 'image/png', 'image/webp'] },
    profileCovers: { max: MAX_PROFILE_COVER, types: ['image/jpeg', 'image/png', 'image/webp'] },
  };
  const policy = limits[category];
  if (!policy) return json({ error: 'This media destination is not allowed.' }, 400);
  if (file.size < 1 || file.size > policy.max) return json({ error: 'This file exceeds the allowed upload size.' }, 413);
  const validType = policy.types.includes(file.type);
  if (!validType) return json({ error: 'Use a JPEG, PNG, WebP, GIF, MP4, WebM or MOV file.' }, 415);
  if (category === 'postMedia' && file.type.startsWith('image/') && file.size > 20 * 1024 * 1024) {
    return json({ error: 'Images must be 20 MB or smaller.' }, 413);
  }

  const path = category + '/' + uid + '/' + crypto.randomUUID() + '-' + safeSegment(file.name);
  await env.PULSE_MEDIA.put(path, file.stream(), {
    httpMetadata: {
      contentType: file.type,
      cacheControl: 'public, max-age=31536000, immutable',
    },
    customMetadata: { ownerUid: uid, category },
  });

  const base = String(env.PULSE_MEDIA_PUBLIC_BASE_URL).replace(/\/+$/, '');
  const url = base + '/' + path.split('/').map(encodeURIComponent).join('/');
  return json({ url, path, size: file.size, contentType: file.type }, 201);
}

export async function onRequestDelete({ request, env }) {
  if (!env.PULSE_MEDIA || !env.FIREBASE_WEB_API_KEY || !env.FIREBASE_PROJECT_ID) {
    return json({ error: 'Cloudflare media storage is not configured.' }, 503);
  }
  const uid = await verifyFirebaseUser(request, env);
  if (!uid) return json({ error: 'Your PULSE session could not be verified.' }, 401);

  let body;
  try { body = await request.json(); } catch { return json({ error: 'Invalid delete request.' }, 400); }
  const path = typeof body?.path === 'string' ? body.path : '';
  const allowed = ['postMedia/', 'profilePhotos/', 'profileCovers/'];
  if (!allowed.some(prefix => path.startsWith(prefix + uid + '/')) || path.includes('..')) {
    return json({ error: 'You can only remove your own PULSE media.' }, 403);
  }
  await env.PULSE_MEDIA.delete(path);
  return json({ deleted: true });
}
