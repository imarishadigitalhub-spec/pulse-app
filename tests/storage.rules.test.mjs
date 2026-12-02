import { readFile } from 'node:fs/promises';
import { before, beforeEach, after, test } from 'node:test';
import assert from 'node:assert/strict';
import { initializeTestEnvironment, assertSucceeds, assertFails } from '@firebase/rules-unit-testing';
import { ref, uploadBytes, getBytes, deleteObject } from 'firebase/storage';

const projectId = 'demo-pulse-storage-rules';
const conversationId = 'conversation-test';
let env;
let aliceStorage;
let bobStorage;
let outsiderStorage;
let superAdminStorage;
const image = () => new Blob(['pulse-test-image'], { type: 'image/png' });
const pdf = () => new Blob(['pulse-test-pdf'], { type: 'application/pdf' });

before(async () => {
  const [storageRules, firestoreRules] = await Promise.all([
    readFile(new URL('../storage.rules', import.meta.url), 'utf8'),
    readFile(new URL('../firestore.rules', import.meta.url), 'utf8'),
  ]);
  env = await initializeTestEnvironment({
    projectId,
    firestore: { host: '127.0.0.1', port: 8080, rules: firestoreRules },
    storage: { host: '127.0.0.1', port: 9199, rules: storageRules },
  });
  aliceStorage = env.authenticatedContext('alice').storage();
  bobStorage = env.authenticatedContext('bob').storage();
  outsiderStorage = env.authenticatedContext('outsider').storage();
  superAdminStorage = env.authenticatedContext('superadmin', { platformSuperAdmin: true }).storage();
});

beforeEach(async () => {
  await env.clearStorage();
  await env.clearFirestore();
  await env.withSecurityRulesDisabled(async context => {
    await context.firestore().doc(`conversations/${conversationId}`).set({
      participants: ['alice', 'bob'], type: 'direct',
      createdAt: new Date(), updatedAt: new Date(),
    });
    await context.firestore().doc('organizations/org-storage').set({
      name: 'Storage Test Organization', ownerUid: 'alice', status: 'active',
      visibility: 'private', verificationStatus: 'unverified',
    });
    await context.firestore().doc('organizations/org-storage/members/alice').set({
      uid: 'alice', role: 'owner', status: 'active',
    });
    await context.firestore().doc('organizations/org-storage/members/bob').set({
      uid: 'bob', role: 'editor', status: 'active',
    });
  });
});

after(async () => { await env?.cleanup(); });

test('unauthenticated users cannot upload or read profile media', async () => {
  const file = ref(env.unauthenticatedContext().storage(), 'profilePhotos/alice/avatar.png');
  await assertFails(uploadBytes(file, image()));
  await assertFails(getBytes(file));
});

test('members can upload and read their own profile photo', async () => {
  const file = ref(aliceStorage, 'profilePhotos/alice/avatar.png');
  await assertSucceeds(uploadBytes(file, image()));
  await assertSucceeds(getBytes(file));
});

test('members cannot upload profile media under another UID', async () => {
  await assertFails(uploadBytes(ref(aliceStorage, 'profilePhotos/bob/avatar.png'), image()));
});

test('profile photo uploads reject unsupported MIME types', async () => {
  await assertFails(uploadBytes(
    ref(aliceStorage, 'profilePhotos/alice/avatar.svg'),
    new Blob(['<svg/>'], { type: 'image/svg+xml' }),
  ));
});

test('profile photo uploads reject files larger than 5 MB', async () => {
  const oversized = new Blob([new Uint8Array(5 * 1024 * 1024 + 1)], { type: 'image/png' });
  await assertFails(uploadBytes(ref(aliceStorage, 'profilePhotos/alice/large.png'), oversized));
});

test('post media is readable by signed-in members but writable only by its owner', async () => {
  await assertSucceeds(uploadBytes(ref(aliceStorage, 'postMedia/alice/post.png'), image()));
  await assertSucceeds(getBytes(ref(bobStorage, 'postMedia/alice/post.png')));
  await assertFails(uploadBytes(ref(bobStorage, 'postMedia/alice/foreign.png'), image()));
  await assertFails(getBytes(ref(env.unauthenticatedContext().storage(), 'postMedia/alice/post.png')));
});

test('conversation attachments can be uploaded and read by participants only', async () => {
  const path = `conversationAttachments/${conversationId}/alice/attachment.png`;
  await assertSucceeds(uploadBytes(ref(aliceStorage, path), image()));
  await assertSucceeds(getBytes(ref(bobStorage, path)));
  await assertFails(getBytes(ref(outsiderStorage, path)));
  await assertFails(getBytes(ref(env.unauthenticatedContext().storage(), path)));
});

test('conversation attachments cannot be uploaded into another member UID folder', async () => {
  const path = `conversationAttachments/${conversationId}/bob/forged.png`;
  await assertFails(uploadBytes(ref(aliceStorage, path), image()));
});

test('non-participants cannot upload conversation attachments', async () => {
  await assertFails(uploadBytes(
    ref(outsiderStorage, `conversationAttachments/${conversationId}/outsider/file.png`),
    image(),
  ));
});

test('conversation attachments reject unsupported file types', async () => {
  await assertFails(uploadBytes(
    ref(aliceStorage, `conversationAttachments/${conversationId}/alice/file.exe`),
    new Blob(['not allowed'], { type: 'application/x-msdownload' }),
  ));
});

test('conversation attachments reject files larger than the 20 MB image/document limit', async () => {
  const oversized = new Blob([new Uint8Array(20 * 1024 * 1024 + 1)], { type: 'image/png' });
  await assertFails(uploadBytes(
    ref(aliceStorage, `conversationAttachments/${conversationId}/alice/large.png`),
    oversized,
  ));
});

test('only the owner can delete their own post media', async () => {
  const ownerRef = ref(aliceStorage, 'postMedia/alice/post.png');
  await assertSucceeds(uploadBytes(ownerRef, image()));
  await assertFails(deleteObject(ref(bobStorage, 'postMedia/alice/post.png')));
  await assertSucceeds(deleteObject(ownerRef));
});

test('all unspecified storage paths remain denied', async () => {
  await assertFails(uploadBytes(ref(aliceStorage, 'unexpected/file.png'), image()));
});


test('organization verification evidence is private to organization managers and platform reviewers', async () => {
  const evidence = ref(aliceStorage, 'organizationVerification/org-storage/alice/registration.pdf');
  await assertSucceeds(uploadBytes(evidence, pdf()));
  await assertSucceeds(getBytes(evidence));
  await assertFails(getBytes(ref(bobStorage, 'organizationVerification/org-storage/alice/registration.pdf')));
  await assertFails(getBytes(ref(outsiderStorage, 'organizationVerification/org-storage/alice/registration.pdf')));
  await assertSucceeds(getBytes(ref(superAdminStorage, 'organizationVerification/org-storage/alice/registration.pdf')));
});

test('organization verification evidence rejects editor uploads, overwrites and deletion', async () => {
  await assertFails(uploadBytes(
    ref(bobStorage, 'organizationVerification/org-storage/bob/editor.pdf'),
    pdf(),
  ));
  const evidence = ref(aliceStorage, 'organizationVerification/org-storage/alice/locked.pdf');
  await assertSucceeds(uploadBytes(evidence, pdf()));
  await assertFails(uploadBytes(evidence, pdf()));
  await assertFails(deleteObject(evidence));
});
