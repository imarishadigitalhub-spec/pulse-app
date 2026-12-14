const API_ROOT = 'https://api.cloudflare.com/client/v4';

function json(body, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      'content-type': 'application/json; charset=utf-8',
      'cache-control': 'no-store',
      'x-content-type-options': 'nosniff',
    },
  });
}

async function verifyFirebaseUser(request, env) {
  const authorization = request.headers.get('Authorization') || '';
  const match = authorization.match(/^Bearer\s+(.+)$/i);
  const firebaseApiKey = env.FIREBASE_WEB_API_KEY || env.VITE_FIREBASE_API_KEY;
  const firebaseProjectId = env.FIREBASE_PROJECT_ID || env.VITE_FIREBASE_PROJECT_ID;
  if (!match || !firebaseApiKey || !firebaseProjectId) return null;

  const parts = match[1].split('.');
  if (parts.length !== 3) return null;
  let claims;
  try {
    const encoded = parts[1].replace(/-/g, '+').replace(/_/g, '/');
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
  return typeof user?.localId === 'string' && user.localId === claims.sub
    ? { uid: user.localId, token: match[1] }
    : null;
}

function streamConfig(env) {
  const accountId = env.CLOUDFLARE_STREAM_ACCOUNT_ID;
  const apiToken = env.CLOUDFLARE_STREAM_API_TOKEN;
  return accountId && apiToken ? { accountId, apiToken } : null;
}

async function streamRequest(config, path, init = {}) {
  const response = await fetch(API_ROOT + '/accounts/' + encodeURIComponent(config.accountId) + '/stream' + path, {
    ...init,
    headers: {
      authorization: 'Bearer ' + config.apiToken,
      'content-type': 'application/json',
      ...(init.headers || {}),
    },
  });
  const payload = await response.json().catch(() => ({}));
  if (!response.ok || payload.success === false) {
    const message = payload.errors?.[0]?.message || 'Cloudflare Stream request failed.';
    const error = new Error(message);
    error.status = response.status || 502;
    throw error;
  }
  return payload.result;
}

function validInputUid(value) {
  return typeof value === 'string' && /^[a-f0-9]{32}$/i.test(value);
}

export async function onRequestPost({ request, env }) {
  const user = await verifyFirebaseUser(request, env);
  if (!user) return json({ error: 'Your PULSE session could not be verified. Sign in again.' }, 401);
  const config = streamConfig(env);
  if (!config) return json({
    error: 'PULSE Live is not configured yet. Add the Cloudflare Stream account ID and Stream API token to the Pages secrets.',
    code: 'LIVE_NOT_CONFIGURED',
  }, 503);

  let body;
  try { body = await request.json(); } catch { return json({ error: 'Invalid Live setup request.' }, 400); }
  if (body?.action !== 'create') return json({ error: 'Unsupported Live action.' }, 400);
  const title = typeof body.title === 'string' ? body.title.trim().slice(0, 100) : '';
  if (!title) return json({ error: 'Add a title before starting your live broadcast.' }, 400);

  const requestOrigin = new URL(request.url).origin;
  const configuredOrigins = String(env.PULSE_LIVE_ALLOWED_ORIGINS || '')
    .split(',')
    .map(value => value.trim())
    .filter(Boolean);
  const allowedOrigins = Array.from(new Set([...configuredOrigins, requestOrigin])).filter(value => {
    try {
      const origin = new URL(value);
      return origin.protocol === 'https:' && origin.origin === value;
    } catch {
      return false;
    }
  });

  try {
    const input = await streamRequest(config, '/live_inputs', {
      method: 'POST',
      body: JSON.stringify({
        enabled: true,
        preferLowLatency: true,
        meta: { name: title, ownerUid: user.uid, app: 'PULSE' },
        recording: {
          mode: 'off',
          requireSignedURLs: false,
          hideLiveViewerCount: false,
          allowedOrigins,
        },
      }),
    });
    if (!validInputUid(input?.uid) || !input?.webRTC?.url || !input?.webRTCPlayback?.url) {
      throw new Error('Cloudflare did not return the required WebRTC broadcast credentials.');
    }
    const playbackOrigin = new URL(input.webRTCPlayback.url).origin;
    return json({
      liveInputUid: input.uid,
      publishUrl: input.webRTC.url,
      embedUrl: playbackOrigin + '/' + input.uid + '/iframe',
      status: input.status || 'not_started',
      recording: 'off',
    }, 201);
  } catch (error) {
    return json({ error: error instanceof Error ? error.message : 'PULSE Live could not be started.' }, error.status || 502);
  }
}

export async function onRequestGet({ request, env }) {
  const user = await verifyFirebaseUser(request, env);
  if (!user) return json({ error: 'Your PULSE session could not be verified. Sign in again.' }, 401);
  const config = streamConfig(env);
  if (!config) return json({ error: 'PULSE Live is not configured yet.', code: 'LIVE_NOT_CONFIGURED' }, 503);
  const uid = new URL(request.url).searchParams.get('uid');
  if (!validInputUid(uid)) return json({ error: 'A valid Live session ID is required.' }, 400);
  try {
    const input = await streamRequest(config, '/live_inputs/' + encodeURIComponent(uid));
    if (input?.meta?.app !== 'PULSE') return json({ error: 'This Live session is not available.' }, 404);
    const status = typeof input.status === 'string' ? input.status : 'not_started';
    return json({
      liveInputUid: uid,
      title: typeof input.meta?.name === 'string' ? input.meta.name : 'PULSE Live',
      status,
      live: status === 'connected' || status === 'reconnected',
    });
  } catch (error) {
    return json({ error: error instanceof Error ? error.message : 'Live status is unavailable.' }, error.status || 502);
  }
}

export async function onRequestDelete({ request, env }) {
  const user = await verifyFirebaseUser(request, env);
  if (!user) return json({ error: 'Your PULSE session could not be verified. Sign in again.' }, 401);
  const config = streamConfig(env);
  if (!config) return json({ error: 'PULSE Live is not configured yet.', code: 'LIVE_NOT_CONFIGURED' }, 503);
  let body;
  try { body = await request.json(); } catch { return json({ error: 'Invalid Live end request.' }, 400); }
  const uid = body?.liveInputUid;
  if (!validInputUid(uid)) return json({ error: 'A valid Live session ID is required.' }, 400);
  try {
    const input = await streamRequest(config, '/live_inputs/' + encodeURIComponent(uid));
    if (input?.meta?.app !== 'PULSE' || input?.meta?.ownerUid !== user.uid) {
      return json({ error: 'Only the creator can end this PULSE Live broadcast.' }, 403);
    }
    await streamRequest(config, '/live_inputs/' + encodeURIComponent(uid), { method: 'DELETE' });
    return json({ ended: true, liveInputUid: uid });
  } catch (error) {
    return json({ error: error instanceof Error ? error.message : 'PULSE Live could not be ended.' }, error.status || 502);
  }
}
