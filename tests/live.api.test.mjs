import { test } from 'node:test';
import assert from 'node:assert/strict';
import { onRequestPost, onRequestGet, onRequestDelete } from '../functions/api/live.js';

const projectId = 'pulse-app-a5cd3';
const uid = 'member-123';
const liveUid = '0123456789abcdef0123456789abcdef';
const env = {
  FIREBASE_WEB_API_KEY: 'firebase-web-key',
  FIREBASE_PROJECT_ID: projectId,
  CLOUDFLARE_STREAM_ACCOUNT_ID: 'cloudflare-account',
  CLOUDFLARE_STREAM_API_TOKEN: 'cloudflare-stream-token',
};

function tokenFor(memberUid = uid) {
  const now = Math.floor(Date.now() / 1000);
  const claims = {
    aud: projectId,
    iss: 'https://securetoken.google.com/' + projectId,
    sub: memberUid,
    exp: now + 3600,
  };
  return 'e30.' + Buffer.from(JSON.stringify(claims)).toString('base64url') + '.test-signature';
}

function requestFor(method, path = '/api/live', body, memberUid = uid) {
  return new Request('https://pulse.example' + path, {
    method,
    headers: {
      Authorization: 'Bearer ' + tokenFor(memberUid),
      'content-type': 'application/json',
    },
    ...(body === undefined ? {} : { body: JSON.stringify(body) }),
  });
}

function mockFirebaseAndStream(t, streamHandler = async () => Response.json({ success: true, result: {} }), memberUid = uid) {
  return t.mock.method(globalThis, 'fetch', async (input, init = {}) => {
    const url = String(input);
    if (url.includes('identitytoolkit.googleapis.com')) {
      return Response.json({ users: [{ localId: memberUid }] });
    }
    return streamHandler(url, init);
  });
}

test('Live creation returns one-time WHIP credentials only to an authenticated creator', async t => {
  let receivedBody;
  mockFirebaseAndStream(t, async (url, init) => {
    assert.match(url, /accounts\/cloudflare-account\/stream\/live_inputs$/);
    assert.equal(init.method, 'POST');
    receivedBody = JSON.parse(init.body);
    return Response.json({
      success: true,
      result: {
        uid: liveUid,
        status: 'connected',
        webRTC: { url: 'https://customer-test.cloudflarestream.com/' + liveUid + '/webRTC/publish' },
        webRTCPlayback: { url: 'https://customer-test.cloudflarestream.com/' + liveUid + '/webRTC/play' },
      },
    });
  });
  const response = await onRequestPost({
    request: requestFor('POST', '/api/live', { action: 'create', title: 'Community town hall' }),
    env,
  });
  const payload = await response.json();
  assert.equal(response.status, 201);
  assert.equal(payload.liveInputUid, liveUid);
  assert.match(payload.publishUrl, /webRTC\/publish$/);
  assert.equal(payload.embedUrl, 'https://customer-test.cloudflarestream.com/' + liveUid + '/iframe');
  assert.equal(payload.recording, 'off');
  assert.equal(receivedBody.recording.mode, 'off');
  assert.equal(receivedBody.preferLowLatency, true);
  assert.deepEqual(receivedBody.recording.allowedOrigins, ['https://pulse.example']);
  assert.equal(JSON.stringify(payload).includes(env.CLOUDFLARE_STREAM_API_TOKEN), false);
});

test('Live creation rejects missing credentials and missing titles', async t => {
  mockFirebaseAndStream(t);
  const missingTitle = await onRequestPost({
    request: requestFor('POST', '/api/live', { action: 'create', title: '   ' }),
    env,
  });
  assert.equal(missingTitle.status, 400);

  const notConfigured = await onRequestPost({
    request: requestFor('POST', '/api/live', { action: 'create', title: 'Town hall' }),
    env: { FIREBASE_WEB_API_KEY: env.FIREBASE_WEB_API_KEY, FIREBASE_PROJECT_ID: projectId },
  });
  assert.equal(notConfigured.status, 503);
});

test('Live status is available to authenticated PULSE members only', async t => {
  mockFirebaseAndStream(t, async url => {
    assert.match(url, new RegExp('/live_inputs/' + liveUid + '$'));
    return Response.json({
      success: true,
      result: { status: 'connected', meta: { app: 'PULSE', name: 'Town hall' } },
    });
  });
  const response = await onRequestGet({
    request: requestFor('GET', '/api/live?uid=' + liveUid),
    env,
  });
  const payload = await response.json();
  assert.equal(response.status, 200);
  assert.equal(payload.live, true);
  assert.equal(payload.title, 'Town hall');
});

test('only the owner can delete a PULSE live input', async t => {
  let deleted = false;
  mockFirebaseAndStream(t, async (url, init) => {
    if (init.method === 'DELETE') {
      deleted = true;
      return Response.json({ success: true, result: {} });
    }
    return Response.json({
      success: true,
      result: { meta: { app: 'PULSE', ownerUid: 'another-member' } },
    });
  });
  const denied = await onRequestDelete({
    request: requestFor('DELETE', '/api/live', { liveInputUid: liveUid }),
    env,
  });
  assert.equal(denied.status, 403);
  assert.equal(deleted, false);
});

test('owner can end and delete their PULSE live input', async t => {
  let deleted = false;
  mockFirebaseAndStream(t, async (_url, init) => {
    if (init.method === 'DELETE') {
      deleted = true;
      return Response.json({ success: true, result: {} });
    }
    return Response.json({
      success: true,
      result: { meta: { app: 'PULSE', ownerUid: uid } },
    });
  });
  const response = await onRequestDelete({
    request: requestFor('DELETE', '/api/live', { liveInputUid: liveUid }),
    env,
  });
  assert.equal(response.status, 200);
  assert.equal((await response.json()).ended, true);
  assert.equal(deleted, true);
});

test('invalid or unauthenticated Live requests are rejected', async t => {
  t.mock.method(globalThis, 'fetch', async () => Response.json({ error: 'invalid token' }, { status: 400 }));
  const unauthenticated = await onRequestPost({
    request: new Request('https://pulse.example/api/live', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ action: 'create', title: 'Town hall' }),
    }),
    env,
  });
  assert.equal(unauthenticated.status, 401);

  const invalidUid = await onRequestGet({
    request: requestFor('GET', '/api/live?uid=not-a-stream-id'),
    env,
  });
  assert.equal(invalidUid.status, 400);
});
