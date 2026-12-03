import { test } from 'node:test';
import assert from 'node:assert/strict';
import { onRequestPost, onRequestDelete } from '../functions/api/media.js';

const projectId = 'pulse-app-a5cd3';
const apiKey = 'test-api-key';
const apiSecret = 'test-api-secret';
const cloudName = 'test-cloud';
const uid = 'member-123';
const env = {
  CLOUDINARY_URL: `cloudinary://${apiKey}:${apiSecret}@${cloudName}`,
  VITE_FIREBASE_API_KEY: 'firebase-web-key',
  VITE_FIREBASE_PROJECT_ID: projectId,
};

function tokenFor(memberUid = uid) {
  const now = Math.floor(Date.now() / 1000);
  const claims = {
    aud: projectId,
    iss: `https://securetoken.google.com/${projectId}`,
    sub: memberUid,
    exp: now + 3600,
  };
  return `e30.${Buffer.from(JSON.stringify(claims)).toString('base64url')}.test-signature`;
}

function requestFor(method, body, memberUid = uid) {
  return new Request('https://pulse.example/api/media', {
    method,
    headers: {
      Authorization: `Bearer ${tokenFor(memberUid)}`,
      'content-type': 'application/json',
    },
    ...(body === undefined ? {} : { body: JSON.stringify(body) }),
  });
}

function authenticate(t, memberUid = uid) {
  return t.mock.method(globalThis, 'fetch', async url => {
    assert.match(String(url), /identitytoolkit\.googleapis\.com/);
    return Response.json({ users: [{ localId: memberUid }] });
  });
}

async function expectedSignature(parameters) {
  const source = Object.keys(parameters).sort()
    .map(key => `${key}=${String(parameters[key])}`).join('&') + apiSecret;
  const digest = await crypto.subtle.digest('SHA-1', new TextEncoder().encode(source));
  return Array.from(new Uint8Array(digest), byte => byte.toString(16).padStart(2, '0')).join('');
}

test('signed-in member receives a correctly signed image upload for their own folder', async t => {
  authenticate(t);
  const response = await onRequestPost({
    request: requestFor('POST', { category: 'postMedia', contentType: 'image/jpeg', size: 1024 }),
    env,
  });
  const payload = await response.json();
  assert.equal(response.status, 200);
  assert.equal(payload.cloudName, cloudName);
  assert.equal(payload.apiKey, apiKey);
  assert.equal(payload.resourceType, 'image');
  assert.equal(payload.overwrite, false);
  assert.match(payload.publicId, new RegExp(`^postMedia/${uid}/[0-9a-f-]{36}$`));
  assert.equal(payload.signature, await expectedSignature({
    overwrite: 'false',
    public_id: payload.publicId,
    timestamp: payload.timestamp,
  }));
});

test('video upload is signed for Cloudinary video resource type', async t => {
  authenticate(t);
  const response = await onRequestPost({
    request: requestFor('POST', { category: 'postMedia', contentType: 'video/mp4', size: 1024 }),
    env,
  });
  assert.equal(response.status, 200);
  assert.equal((await response.json()).resourceType, 'video');
});

test('upload signing rejects oversized files and image-specific limits', async t => {
  authenticate(t);
  const tooLargeVideo = await onRequestPost({
    request: requestFor('POST', { category: 'postMedia', contentType: 'video/mp4', size: 95 * 1024 * 1024 + 1 }),
    env,
  });
  assert.equal(tooLargeVideo.status, 413);

  const tooLargeImage = await onRequestPost({
    request: requestFor('POST', { category: 'postMedia', contentType: 'image/jpeg', size: 20 * 1024 * 1024 + 1 }),
    env,
  });
  assert.equal(tooLargeImage.status, 413);
});

test('upload signing rejects unsupported types and private destinations', async t => {
  authenticate(t);
  const unsupported = await onRequestPost({
    request: requestFor('POST', { category: 'postMedia', contentType: 'image/svg+xml', size: 1024 }),
    env,
  });
  assert.equal(unsupported.status, 415);

  const privateDestination = await onRequestPost({
    request: requestFor('POST', { category: 'conversationAttachments', contentType: 'image/jpeg', size: 1024 }),
    env,
  });
  assert.equal(privateDestination.status, 400);
});

test('upload signing rejects unauthenticated or unverifiable Firebase users', async t => {
  t.mock.method(globalThis, 'fetch', async () => Response.json({ error: { message: 'invalid token' } }, { status: 400 }));
  const response = await onRequestPost({
    request: requestFor('POST', { category: 'postMedia', contentType: 'image/jpeg', size: 1024 }),
    env,
  });
  assert.equal(response.status, 401);
});

test('member cannot delete another member media', async t => {
  authenticate(t);
  const response = await onRequestDelete({
    request: requestFor('DELETE', { path: 'postMedia/another-member/asset-id' }),
    env,
  });
  assert.equal(response.status, 403);
});

test('member can delete their own post image', async t => {
  const calls = [];
  t.mock.method(globalThis, 'fetch', async (url, options) => {
    if (String(url).includes('identitytoolkit.googleapis.com')) {
      return Response.json({ users: [{ localId: uid }] });
    }
    calls.push({ url: String(url), body: String(options.body) });
    return Response.json({ result: 'ok' });
  });
  const response = await onRequestDelete({
    request: requestFor('DELETE', { path: `postMedia/${uid}/image-id` }),
    env,
  });
  assert.equal(response.status, 200);
  assert.deepEqual(await response.json(), { deleted: true });
  assert.equal(calls.length, 1);
  assert.match(calls[0].url, /\/image\/destroy$/);
});

test('member can delete their own post video after image lookup returns not found', async t => {
  const calls = [];
  t.mock.method(globalThis, 'fetch', async (url, options) => {
    if (String(url).includes('identitytoolkit.googleapis.com')) {
      return Response.json({ users: [{ localId: uid }] });
    }
    calls.push(String(url));
    return Response.json({ result: calls.length === 1 ? 'not found' : 'ok' });
  });
  const response = await onRequestDelete({
    request: requestFor('DELETE', { path: `postMedia/${uid}/video-id` }),
    env,
  });
  assert.equal(response.status, 200);
  assert.deepEqual(await response.json(), { deleted: true });
  assert.equal(calls.length, 2);
  assert.match(calls[0], /\/image\/destroy$/);
  assert.match(calls[1], /\/video\/destroy$/);
});

test('profile media deletion does not attempt video resource type', async t => {
  const calls = [];
  t.mock.method(globalThis, 'fetch', async (url, options) => {
    if (String(url).includes('identitytoolkit.googleapis.com')) {
      return Response.json({ users: [{ localId: uid }] });
    }
    calls.push(String(url));
    return Response.json({ result: 'ok' });
  });
  const response = await onRequestDelete({
    request: requestFor('DELETE', { path: `profilePhotos/${uid}/avatar-id` }),
    env,
  });
  assert.equal(response.status, 200);
  assert.equal(calls.length, 1);
  assert.match(calls[0], /\/image\/destroy$/);
});


test('Cloudinary credentials accept raw, quoted, and env-assignment secret formats', async t => {
  authenticate(t);
  const values = [
    env.CLOUDINARY_URL,
    `  ${env.CLOUDINARY_URL}  `,
    `CLOUDINARY_URL=${env.CLOUDINARY_URL}`,
    `CLOUDINARY_URL="${env.CLOUDINARY_URL}"`,
    `CLOUDINARY_URL='${env.CLOUDINARY_URL}'`,
  ];

  for (const CLOUDINARY_URL of values) {
    const response = await onRequestPost({
      request: requestFor('POST', { category: 'postMedia', contentType: 'image/jpeg', size: 1024 }),
      env: { ...env, CLOUDINARY_URL },
    });
    assert.equal(response.status, 200);
    const payload = await response.json();
    assert.equal(payload.cloudName, cloudName);
    assert.equal(payload.apiKey, apiKey);
  }
});

test('malformed Cloudinary secret values fail safely without exposing credentials', async () => {
  for (const CLOUDINARY_URL of [
    'not-a-cloudinary-url',
    'cloudinary://key-only@test-cloud',
    'cloudinary://bad%ZZ:secret@test-cloud',
  ]) {
    const response = await onRequestPost({
      request: requestFor('POST', { category: 'postMedia', contentType: 'image/jpeg', size: 1024 }),
      env: { ...env, CLOUDINARY_URL },
    });
    assert.equal(response.status, 503);
    const payload = await response.json();
    assert.match(payload.error, /Cloudinary is not configured/);
    assert.equal(JSON.stringify(payload).includes(apiSecret), false);
  }
});
