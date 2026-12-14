import { readFile } from 'node:fs/promises';
import { before, beforeEach, after, test } from 'node:test';
import assert from 'node:assert/strict';
import { collectionGroup, doc, getDocs, query, where, writeBatch } from 'firebase/firestore';

import {
  initializeTestEnvironment,
  assertSucceeds,
  assertFails,
} from '@firebase/rules-unit-testing';

const projectId = 'demo-pulse-rules';
const conversationId = 'conversation-test';
const originalMessageId = 'original-message';

let env;
let aliceDb;
let bobDb;
let outsiderDb;
let superAdminDb;

const originalMessage = {
  senderId: 'alice',
  text: 'Original message for reply testing',
  type: 'text',
  createdAt: new Date(),
};

function replyMessage(overrides = {}) {
  return {
    senderId: 'bob',
    text: 'This is a reply',
    type: 'text',
    createdAt: new Date(),
    replyTo: {
      messageId: originalMessageId,
      senderId: 'alice',
      senderName: 'Alice',
      text: originalMessage.text,
      type: 'text',
    },
    ...overrides,
  };
}

async function seedOrganizationForTest(orgId = 'org-harbor', slug = 'harbor-community') {
  await env.withSecurityRulesDisabled(async context => {
    const firestore = context.firestore();
    await firestore.doc(`organizations/${orgId}`).set({
      name: 'Harbor Community Foundation',
      slug,
      type: 'pbo_ngo',
      description: 'Community development and awareness.',
      ownerUid: 'alice',
      visibility: 'public',
      status: 'active',
      verificationStatus: 'unverified',
      createdAt: new Date(),
      updatedAt: new Date(),
    });
    await firestore.doc(`organizations/${orgId}/members/alice`).set({
      uid: 'alice', role: 'owner', status: 'active', createdAt: new Date(),
    });
    await firestore.doc(`organizationSlugs/${slug}`).set({
      organizationId: orgId, createdAt: new Date(),
    });
  });
}

before(async () => {
  const rules = await readFile(
    new URL('../firestore.rules', import.meta.url),
    'utf8',
  );

  env = await initializeTestEnvironment({
    projectId,
    firestore: {
      host: '127.0.0.1',
      port: 8080,
      rules,
    },
  });

  aliceDb = env.authenticatedContext('alice').firestore();
  bobDb = env.authenticatedContext('bob').firestore();
  outsiderDb = env.authenticatedContext('outsider').firestore();
  superAdminDb = env.authenticatedContext('superadmin', { platformSuperAdmin: true }).firestore();
});

beforeEach(async () => {
  await env.clearFirestore();

  await env.withSecurityRulesDisabled(async (context) => {
    const firestore = context.firestore();

    await firestore.doc('publicProfiles/alice').set({
      uid: 'alice',
      displayName: 'Alice',
      username: 'alice',
      discoverable: true,
    });
    await firestore.doc('publicProfiles/bob').set({
      uid: 'bob',
      displayName: 'Bob',
      username: 'bob',
      discoverable: true,
    });

    await firestore.doc(`conversations/${conversationId}`).set({
      participants: ['alice', 'bob'],
      type: 'direct',
      createdAt: new Date(),
      updatedAt: new Date(),
    });

    await firestore
      .doc(`conversations/${conversationId}/messages/${originalMessageId}`)
      .set(originalMessage);
  });
});

after(async () => {
  await env?.cleanup();
});


async function createFollowNotificationAsAlice() {
  const relationshipRef = aliceDb.doc('followRelationships/alice_bob');
  const notificationRef = aliceDb.doc('notifications/alice_bob_follow');

  await relationshipRef.set({
    followerUid: 'alice',
    followingUid: 'bob',
    createdAt: new Date(),
  });

  await notificationRef.set({
    recipientUid: 'bob',
    actorUid: 'alice',
    type: 'follow',
    relationshipId: 'alice_bob',
    createdAt: new Date(),
    readAt: null,
  });
  return notificationRef;
}


test('signed-in members can read public follow lists for other profiles', async () => {
  await env.withSecurityRulesDisabled(async (context) => {
    await context.firestore().doc('followRelationships/alice_bob').set({
      followerUid: 'alice',
      followingUid: 'bob',
      createdAt: new Date(),
    });
  });

  await assertSucceeds(bobDb.collection('followRelationships')
    .where('followerUid', '==', 'alice').get());
  await assertSucceeds(outsiderDb.collection('followRelationships')
    .where('followingUid', '==', 'bob').get());
});

test('signed-out visitors cannot read the follow graph', async () => {
  await env.withSecurityRulesDisabled(async (context) => {
    await context.firestore().doc('followRelationships/alice_bob').set({
      followerUid: 'alice',
      followingUid: 'bob',
      createdAt: new Date(),
    });
  });

  const anonymousDb = env.unauthenticatedContext().firestore();
  await assertFails(anonymousDb.collection('followRelationships')
    .where('followerUid', '==', 'alice').get());
});

test('only the follower can create or remove their relationship', async () => {
  await assertSucceeds(aliceDb.doc('followRelationships/alice_bob').set({
    followerUid: 'alice',
    followingUid: 'bob',
    createdAt: new Date(),
  }));
  await assertFails(bobDb.doc('followRelationships/bob_alice').set({
    followerUid: 'alice',
    followingUid: 'alice',
    createdAt: new Date(),
  }));
  await assertSucceeds(aliceDb.doc('followRelationships/alice_bob').delete());
  await assertFails(bobDb.doc('followRelationships/alice_bob').delete());
});

test('a follow notification can be created after its relationship is saved', async () => {
  const notificationRef = await createFollowNotificationAsAlice();
  await assertFails(notificationRef.get());
  await assertSucceeds(bobDb.doc(notificationRef.path).get());
});

test('a notification cannot be created without its new follow relationship', async () => {
  const notificationRef = aliceDb.doc('notifications/notification-alone');

  await assertFails(notificationRef.set({
    recipientUid: 'bob',
    actorUid: 'alice',
    type: 'follow',
    relationshipId: 'alice_bob',
    createdAt: new Date(),
    readAt: null,
  }));
});

test('a notification cannot claim a different recipient from its relationship', async () => {
  await assertSucceeds(aliceDb.doc('followRelationships/alice_bob').set({
    followerUid: 'alice',
    followingUid: 'bob',
    createdAt: new Date(),
  }));

  await assertFails(aliceDb.doc('notifications/alice_bob_follow').set({
    recipientUid: 'outsider',
    actorUid: 'alice',
    type: 'follow',
    relationshipId: 'alice_bob',
    createdAt: new Date(),
    readAt: null,
  }));
});

test('only the notification recipient can read the notification', async () => {
  const notificationRef = await createFollowNotificationAsAlice();

  await assertSucceeds(bobDb.doc(notificationRef.path).get());
  await assertFails(aliceDb.doc(notificationRef.path).get());
  await assertFails(outsiderDb.doc(notificationRef.path).get());
});

test('recipient can mark their notification as read', async () => {
  const notificationRef = await createFollowNotificationAsAlice();

  await assertSucceeds(
    bobDb.doc(notificationRef.path).update({ readAt: new Date() }),
  );
});

test('the actor cannot mark the recipient notification as read', async () => {
  const notificationRef = await createFollowNotificationAsAlice();

  await assertFails(
    aliceDb.doc(notificationRef.path).update({ readAt: new Date() }),
  );
});

test('recipient cannot alter the actor or event type', async () => {
  const notificationRef = await createFollowNotificationAsAlice();

  await assertFails(
    bobDb.doc(notificationRef.path).update({ type: 'like' }),
  );

  await assertFails(
    bobDb.doc(notificationRef.path).update({ actorUid: 'outsider' }),
  );
});

test('participant can create and update their own reaction', async () => {
  const reactionRef = aliceDb.doc(
    `conversations/${conversationId}/messages/${originalMessageId}/reactions/alice`,
  );

  await assertSucceeds(reactionRef.set({
    uid: 'alice',
    emoji: '👍',
    updatedAt: new Date(),
  }));

  await assertSucceeds(reactionRef.set({
    uid: 'alice',
    emoji: '❤️',
    updatedAt: new Date(),
  }));
});

test('participant can delete their own reaction', async () => {
  const reactionRef = aliceDb.doc(
    `conversations/${conversationId}/messages/${originalMessageId}/reactions/alice`,
  );

  await assertSucceeds(reactionRef.set({
    uid: 'alice',
    emoji: '👍',
    updatedAt: new Date(),
  }));

  await assertSucceeds(reactionRef.delete());
});

test('participant cannot create a reaction owned by another user', async () => {
  const reactionRef = aliceDb.doc(
    `conversations/${conversationId}/messages/${originalMessageId}/reactions/bob`,
  );

  await assertFails(reactionRef.set({
    uid: 'bob',
    emoji: '👍',
    updatedAt: new Date(),
  }));
});

test('invalid reaction emoji is rejected', async () => {
  const reactionRef = aliceDb.doc(
    `conversations/${conversationId}/messages/${originalMessageId}/reactions/alice`,
  );

  await assertFails(reactionRef.set({
    uid: 'alice',
    emoji: '🔥',
    updatedAt: new Date(),
  }));
});

test('non-participant cannot read message reactions', async () => {
  await env.withSecurityRulesDisabled(async (context) => {
    await context.firestore()
      .doc(`conversations/${conversationId}/messages/${originalMessageId}/reactions/alice`)
      .set({
        uid: 'alice',
        emoji: '👍',
        updatedAt: new Date(),
      });
  });

  const reactionRef = outsiderDb.doc(
    `conversations/${conversationId}/messages/${originalMessageId}/reactions/alice`,
  );

  await assertFails(reactionRef.get());
});

test('non-participant cannot create a reaction', async () => {
  const reactionRef = outsiderDb.doc(
    `conversations/${conversationId}/messages/${originalMessageId}/reactions/outsider`,
  );

  await assertFails(reactionRef.set({
    uid: 'outsider',
    emoji: '👍',
    updatedAt: new Date(),
  }));
});

test('participant can reply using an exact original-message snapshot', async () => {
  const replyRef = bobDb.doc(
    `conversations/${conversationId}/messages/valid-reply`,
  );

  await assertSucceeds(replyRef.set(replyMessage()));
});

test('fabricated quoted text is rejected', async () => {
  const replyRef = bobDb.doc(
    `conversations/${conversationId}/messages/fabricated-reply`,
  );

  await assertFails(replyRef.set(replyMessage({
    replyTo: {
      messageId: originalMessageId,
      senderId: 'alice',
      senderName: 'Alice',
      text: 'This text was never sent',
      type: 'text',
    },
  })));
});

test('reply to a nonexistent original message is rejected', async () => {
  const replyRef = bobDb.doc(
    `conversations/${conversationId}/messages/missing-original-reply`,
  );

  await assertFails(replyRef.set(replyMessage({
    replyTo: {
      messageId: 'does-not-exist',
      senderId: 'alice',
      senderName: 'Alice',
      text: originalMessage.text,
      type: 'text',
    },
  })));
});



test('a member can like and remove their own post like', async () => {
  await env.withSecurityRulesDisabled(async (context) => {
    await context.firestore().doc('posts/post-one').set({
      ownerUid: 'bob', postType: 'text', caption: 'Hello',
    });
  });
  const like = aliceDb.doc('posts/post-one/likes/alice');
  await assertSucceeds(like.set({ uid: 'alice', createdAt: new Date() }));
  await assertSucceeds(like.delete());
  await assertFails(aliceDb.doc('posts/post-one/likes/bob').set({
    uid: 'bob', createdAt: new Date(),
  }));
});

test('a signed-in member can comment when public profile metadata is missing or stale', async () => {
  await env.withSecurityRulesDisabled(async context => {
    await context.firestore().doc('posts/post-one').set({
      ownerUid: 'bob', postType: 'text', caption: 'Hello',
    });
    await context.firestore().doc('publicProfiles/alice').update({
      displayName: 'Old Display Name',
      username: 'old_username',
    });
  });
  await assertSucceeds(aliceDb.doc('posts/post-one/comments/comment-stale-profile').set({
    authorUid: 'alice', authorName: 'Alice M.', authorUsername: 'alice_new',
    text: 'Great update', createdAt: new Date(),
  }));
  await env.withSecurityRulesDisabled(async context => {
    await context.firestore().doc('publicProfiles/alice').delete();
  });
  await assertSucceeds(aliceDb.doc('posts/post-one/comments/comment-missing-profile').set({
    authorUid: 'alice', authorName: 'Alice M.', authorUsername: 'alice_new',
    text: 'Another comment', createdAt: new Date(),
  }));
  await assertFails(aliceDb.doc('posts/post-one/comments/comment-forged').set({
    authorUid: 'bob', authorName: 'Bob', authorUsername: 'bob',
    text: 'Impersonating Bob', createdAt: new Date(),
  }));
});


test('members can publish quote posts with an exact original-post snapshot', async () => {
  await env.withSecurityRulesDisabled(async (context) => {
    await context.firestore().doc('posts/source-post').set({
      ownerUid: 'bob',
      authorName: 'Bob',
      authorUsername: 'bob',
      caption: 'Original source text',
      postType: 'text',
      createdAt: new Date(),
      expiresAt: null,
    });
  });

  await assertSucceeds(aliceDb.doc('posts/valid-quote').set({
    ownerUid: 'alice',
    authorName: 'Alice',
    authorUsername: 'alice',
    authorPhotoURL: '',
    caption: 'My thoughts',
    postType: 'text',
    quotedPostId: 'source-post',
    quotedOwnerUid: 'bob',
    quotedAuthorName: 'Bob',
    quotedAuthorUsername: 'bob',
    quotedCaption: 'Original source text',
    createdAt: new Date(),
    expiresAt: null,
  }));
});

test('quote posts cannot fabricate the original author or caption', async () => {
  await env.withSecurityRulesDisabled(async (context) => {
    await context.firestore().doc('posts/source-post').set({
      ownerUid: 'bob',
      authorName: 'Bob',
      authorUsername: 'bob',
      caption: 'Original source text',
      postType: 'text',
      createdAt: new Date(),
      expiresAt: null,
    });
  });

  await assertFails(aliceDb.doc('posts/fake-quote').set({
    ownerUid: 'alice',
    authorName: 'Alice',
    authorUsername: 'alice',
    authorPhotoURL: '',
    caption: 'My thoughts',
    postType: 'text',
    quotedPostId: 'source-post',
    quotedOwnerUid: 'bob',
    quotedAuthorName: 'Someone else',
    quotedAuthorUsername: 'bob',
    quotedCaption: 'Fabricated text',
    createdAt: new Date(),
    expiresAt: null,
  }));
});



test('members can reply to an existing top-level comment on the same post', async () => {
  await env.withSecurityRulesDisabled(async context => {
    await context.firestore().doc('posts/post-one/comments/root-comment').set({
      authorUid: 'alice', authorName: 'Alice', authorUsername: 'alice',
      text: 'Original comment', createdAt: new Date(),
    });
  });
  await assertSucceeds(bobDb.doc('posts/post-one/comments/reply-one').set({
    authorUid: 'bob', authorName: 'Bob', authorUsername: 'bob',
    text: 'A useful reply', replyToCommentId: 'root-comment',
    replyToAuthorUid: 'alice', replyToAuthorUsername: 'alice',
    createdAt: new Date(),
  }));
});

test('comment replies cannot forge the parent author', async () => {
  await env.withSecurityRulesDisabled(async context => {
    await context.firestore().doc('posts/post-one/comments/root-comment').set({
      authorUid: 'alice', authorName: 'Alice', authorUsername: 'alice',
      text: 'Original comment', createdAt: new Date(),
    });
  });
  await assertFails(bobDb.doc('posts/post-one/comments/fake-reply').set({
    authorUid: 'bob', authorName: 'Bob', authorUsername: 'bob',
    text: 'Forged reply', replyToCommentId: 'root-comment',
    replyToAuthorUid: 'outsider', replyToAuthorUsername: 'outsider',
    createdAt: new Date(),
  }));
});


test('members can query only their own organization membership documents', async () => {
  await env.withSecurityRulesDisabled(async context => {
    const firestore = context.firestore();
    await firestore.doc('organizations/org-one').set({
      name: 'Organization One', slug: 'organization-one', status: 'active', visibility: 'private',
    });
    await firestore.doc('organizations/org-one/members/alice').set({
      uid: 'alice', role: 'owner', status: 'active', createdAt: new Date(),
    });
    await firestore.doc('organizations/org-one/members/bob').set({
      uid: 'bob', role: 'editor', status: 'active', createdAt: new Date(),
    });
    await firestore.doc('organizations/org-one/members/outsider').set({
      uid: 'outsider', role: 'editor', status: 'invited', createdAt: new Date(),
    });
  });

  const ownMemberships = query(
    collectionGroup(outsiderDb, 'members'),
    where('uid', '==', 'outsider'),
    where('status', '==', 'invited'),
  );
  const ownSnapshot = await assertSucceeds(getDocs(ownMemberships));
  assert.equal(ownSnapshot.size, 1);
  assert.equal(ownSnapshot.docs[0].id, 'outsider');

  await assertFails(outsiderDb.doc('organizations/org-one/members/alice').get());
  await assertFails(outsiderDb.doc('organizations/org-one/members/bob').get());
});

test('personal members can publish single-image and video posts with their own media paths', async () => {
  await assertSucceeds(aliceDb.doc('posts/personal-image').set({
    ownerUid: 'alice', authorName: 'Alice', authorUsername: 'alice', authorPhotoURL: '',
    caption: 'A photo from the community', postType: 'image',
    mediaURL: 'https://res.cloudinary.com/demo/image/upload/postMedia/alice/photo.jpg',
    mediaPath: 'postMedia/alice/photo.jpg', mediaType: 'image/jpeg',
    createdAt: new Date(), expiresAt: null,
  }));

  await assertSucceeds(aliceDb.doc('posts/personal-video').set({
    ownerUid: 'alice', authorName: 'Alice', authorUsername: 'alice', authorPhotoURL: '',
    caption: 'A short community video', postType: 'video',
    mediaURL: 'https://res.cloudinary.com/demo/video/upload/postMedia/alice/clip.mp4',
    mediaPath: 'postMedia/alice/clip.mp4', mediaType: 'video/mp4',
    createdAt: new Date(), expiresAt: null,
  }));

  await assertFails(aliceDb.doc('posts/foreign-image').set({
    ownerUid: 'alice', authorName: 'Alice', authorUsername: 'alice', authorPhotoURL: '',
    caption: 'Not my media', postType: 'image',
    mediaURL: 'https://res.cloudinary.com/demo/image/upload/postMedia/bob/photo.jpg',
    mediaPath: 'postMedia/bob/photo.jpg', mediaType: 'image/jpeg',
    createdAt: new Date(), expiresAt: null,
  }));
});

test('members can publish a multi-image gallery with 2 to 10 owned image items', async () => {
  const mediaItems = [0, 1, 2].map(index => ({
    url: `https://media.example.test/photo-${index}.jpg`,
    path: `postMedia/alice/gallery-${index}.jpg`,
    type: 'image/jpeg',
  }));
  await assertSucceeds(aliceDb.doc('posts/gallery-one').set({
    ownerUid: 'alice', authorName: 'Alice', authorUsername: 'alice',
    authorPhotoURL: '', caption: 'Photo story', postType: 'image',
    mediaItems, createdAt: new Date(), expiresAt: null,
  }));
});

test('gallery posts cannot reference another member media path, including later slides', async () => {
  const foreignItems = Array.from({ length: 5 }, (_, index) => ({
    url: `https://media.example.test/photo-${index}.jpg`,
    path: `postMedia/${index === 4 ? 'bob' : 'alice'}/photo-${index}.jpg`,
    type: 'image/jpeg',
  }));
  await assertFails(aliceDb.doc('posts/foreign-gallery').set({
    ownerUid: 'alice', authorName: 'Alice', authorUsername: 'alice',
    authorPhotoURL: '', caption: 'Not mine', postType: 'image',
    mediaItems: foreignItems, createdAt: new Date(), expiresAt: null,
  }));
});

test('poll owners can accept member votes and reject out-of-range options', async () => {
  await assertSucceeds(aliceDb.doc('posts/poll-one').set({
    ownerUid: 'alice', authorName: 'Alice', authorUsername: 'alice',
    authorPhotoURL: '', caption: 'Which feature next?', postType: 'poll',
    pollOptions: ['Stories', 'Polls'], pollEndsAt: new Date(Date.now() + 86400000), createdAt: new Date(), expiresAt: null,
  }));
  await assertSucceeds(bobDb.doc('posts/poll-one/votes/bob').set({
    uid: 'bob', optionIndex: 1, createdAt: new Date(),
  }));
  await assertFails(aliceDb.doc('posts/poll-one/votes/outsider').set({
    uid: 'outsider', optionIndex: 4, createdAt: new Date(),
  }));
});


test('members cannot vote after a poll has closed', async () => {
  await env.withSecurityRulesDisabled(async context => {
    await context.firestore().doc('posts/closed-poll').set({
      ownerUid: 'alice', authorName: 'Alice', authorUsername: 'alice',
      authorPhotoURL: '', caption: 'Closed?', postType: 'poll',
      pollOptions: ['Yes', 'No'], pollEndsAt: new Date(Date.now() - 1000),
      createdAt: new Date(), expiresAt: null,
    });
  });
  await assertFails(bobDb.doc('posts/closed-poll/votes/bob').set({
    uid: 'bob', optionIndex: 0, createdAt: new Date(),
  }));
});

test('members can RSVP to events with a valid response', async () => {
  await assertSucceeds(aliceDb.doc('posts/event-one').set({
    ownerUid: 'alice', authorName: 'Alice', authorUsername: 'alice',
    authorPhotoURL: '', caption: 'Community meetup', postType: 'event',
    eventDate: new Date(Date.now() + 86400000), eventLocation: 'Mombasa',
    createdAt: new Date(), expiresAt: null,
  }));
  await assertSucceeds(bobDb.doc('posts/event-one/rsvps/bob').set({
    uid: 'bob', status: 'going', updatedAt: new Date(),
  }));
  await assertFails(bobDb.doc('posts/event-one/rsvps/bob').set({
    uid: 'bob', status: 'maybe', updatedAt: new Date(),
  }));
});


test('a member can save and remove a post in their private saved-posts collection', async () => {
  await env.withSecurityRulesDisabled(async (context) => {
    await context.firestore().doc('posts/post-saved').set({
      ownerUid: 'bob', postType: 'text', caption: 'Save this post',
    });
  });

  const saved = aliceDb.doc('users/alice/savedPosts/post-saved');
  await assertSucceeds(saved.set({ postId: 'post-saved', savedAt: new Date() }));
  await assertSucceeds(saved.get());
  await assertSucceeds(saved.delete());
  await assertFails(bobDb.doc('users/alice/savedPosts/post-saved').get());
  await assertFails(bobDb.doc('users/alice/savedPosts/post-saved').delete());
});

test('saved posts must reference an existing post and cannot be forged', async () => {
  await env.withSecurityRulesDisabled(async (context) => {
    await context.firestore().doc('posts/post-real').set({
      ownerUid: 'bob', postType: 'text', caption: 'Real post',
    });
  });

  await assertFails(aliceDb.doc('users/alice/savedPosts/missing-post').set({
    postId: 'missing-post', savedAt: new Date(),
  }));
  await assertFails(aliceDb.doc('users/alice/savedPosts/post-real').set({
    postId: 'different-post', savedAt: new Date(),
  }));
  await assertFails(aliceDb.doc('users/alice/savedPosts/post-real').set({
    postId: 'post-real', savedAt: new Date(), extra: 'not allowed',
  }));
});

test('a like commits independently and its Activity notification can follow', async () => {
  await env.withSecurityRulesDisabled(async context => {
    await context.firestore().doc('posts/post-liked').set({
      ownerUid: 'bob', postType: 'text', caption: 'Like this post',
    });
  });
  await assertSucceeds(aliceDb.doc('posts/post-liked/likes/alice').set({
    uid: 'alice', createdAt: new Date(),
  }));
  await assertSucceeds(aliceDb.doc('notifications/like-notification').set({
    recipientUid: 'bob', actorUid: 'alice', type: 'like',
    postId: 'post-liked', relationshipId: 'post-liked_alice_like',
    createdAt: new Date(), readAt: null,
  }));
});

test('a like notification cannot be created without its matching like', async () => {
  await env.withSecurityRulesDisabled(async (context) => {
    await context.firestore().doc('posts/post-liked').set({
      ownerUid: 'bob', postType: 'text', caption: 'Like this post',
    });
  });

  await assertFails(aliceDb.doc('notifications/like-without-like').set({
    recipientUid: 'bob', actorUid: 'alice', type: 'like',
    postId: 'post-liked', relationshipId: 'post-liked_alice_like',
    createdAt: new Date(), readAt: null,
  }));
});


test('members can query their own repost history through a collection-group query', async () => {
  await env.withSecurityRulesDisabled(async context => {
    const firestore = context.firestore();
    await firestore.doc('posts/alice-repost/reposts/alice').set({
      uid: 'alice', createdAt: new Date(),
    });
    await firestore.doc('posts/bob-repost/reposts/bob').set({
      uid: 'bob', createdAt: new Date(),
    });
  });

  const ownReposts = query(
    collectionGroup(aliceDb, 'reposts'),
    where('uid', '==', 'alice'),
  );
  const snapshot = await assertSucceeds(getDocs(ownReposts));
  assert.equal(snapshot.size, 1);
  assert.equal(snapshot.docs[0].ref.path, 'posts/alice-repost/reposts/alice');

  await assertFails(getDocs(collectionGroup(aliceDb, 'reposts')));
  await assertFails(getDocs(query(
    collectionGroup(aliceDb, 'reposts'),
    where('uid', '==', 'bob'),
  )));
});

test('a repost commits independently and its Activity notification can follow', async () => {
  await env.withSecurityRulesDisabled(async context => {
    await context.firestore().doc('posts/post-reposted').set({
      ownerUid: 'bob', postType: 'text', caption: 'Repost this post',
    });
  });
  await assertSucceeds(aliceDb.doc('posts/post-reposted/reposts/alice').set({
    uid: 'alice', createdAt: new Date(),
  }));
  await assertSucceeds(aliceDb.doc('notifications/repost-notification').set({
    recipientUid: 'bob', actorUid: 'alice', type: 'repost',
    postId: 'post-reposted', relationshipId: 'post-reposted_alice_repost',
    createdAt: new Date(), readAt: null,
  }));
});

test('a comment commits independently and its Activity notification can follow', async () => {
  await env.withSecurityRulesDisabled(async context => {
    await context.firestore().doc('posts/post-commented').set({
      ownerUid: 'bob', postType: 'text', caption: 'Comment on this post',
    });
  });
  await assertSucceeds(aliceDb.doc('posts/post-commented/comments/comment-atomic').set({
    authorUid: 'alice', authorName: 'Alice', authorUsername: 'alice',
    text: 'A real comment', createdAt: new Date(),
  }));
  await assertSucceeds(aliceDb.doc('notifications/comment-notification').set({
    recipientUid: 'bob', actorUid: 'alice', type: 'comment',
    postId: 'post-commented', relationshipId: 'comment-atomic',
    createdAt: new Date(), readAt: null,
  }));
});

test('a reply notifies the parent comment author, not an arbitrary member', async () => {
  await env.withSecurityRulesDisabled(async context => {
    await context.firestore().doc('posts/post-reply').set({
      ownerUid: 'outsider', postType: 'text', caption: 'Reply test',
    });
    await context.firestore().doc('posts/post-reply/comments/root').set({
      authorUid: 'bob', authorName: 'Bob', authorUsername: 'bob',
      text: 'Root comment', createdAt: new Date(),
    });
  });
  await assertSucceeds(aliceDb.doc('posts/post-reply/comments/reply').set({
    authorUid: 'alice', authorName: 'Alice', authorUsername: 'alice',
    text: 'Replying here', replyToCommentId: 'root',
    replyToAuthorUid: 'bob', replyToAuthorUsername: 'bob', createdAt: new Date(),
  }));
  await assertSucceeds(aliceDb.doc('notifications/reply-notification').set({
    recipientUid: 'bob', actorUid: 'alice', type: 'reply',
    postId: 'post-reply', parentCommentId: 'root', relationshipId: 'reply',
    createdAt: new Date(), readAt: null,
  }));
  await assertFails(aliceDb.doc('notifications/reply-forged').set({
    recipientUid: 'outsider', actorUid: 'alice', type: 'reply',
    postId: 'post-reply', parentCommentId: 'root', relationshipId: 'reply',
    createdAt: new Date(), readAt: null,
  }));
});

test('a comment mention notifies only the public profile whose handle is mentioned', async () => {
  await env.withSecurityRulesDisabled(async context => {
    await context.firestore().doc('posts/post-mention').set({
      ownerUid: 'outsider', postType: 'text', caption: 'Mention test',
    });
    await context.firestore().doc('posts/post-mention/comments/comment').set({
      authorUid: 'alice', authorName: 'Alice', authorUsername: 'alice',
      text: 'Hello @bob_2, see you soon', createdAt: new Date(),
    });
    await context.firestore().doc('publicProfiles/bob').set({
      uid: 'bob', displayName: 'Bob', username: 'bob_2', discoverable: true,
    });
  });
  await assertSucceeds(aliceDb.doc('notifications/valid-mention').set({
    recipientUid: 'bob', actorUid: 'alice', type: 'mention',
    postId: 'post-mention', commentId: 'comment', mentionUsername: 'bob_2',
    previewText: 'Hello @bob_2, see you soon',
    relationshipId: 'comment', createdAt: new Date(), readAt: null,
  }));
  await assertFails(aliceDb.doc('notifications/forged-mention').set({
    recipientUid: 'outsider', actorUid: 'alice', type: 'mention',
    postId: 'post-mention', commentId: 'comment', mentionUsername: 'bob_2',
    relationshipId: 'comment', createdAt: new Date(), readAt: null,
  }));
  await assertFails(aliceDb.doc('notifications/unmentioned-member').set({
    recipientUid: 'bob', actorUid: 'alice', type: 'mention',
    postId: 'post-mention', commentId: 'comment', mentionUsername: 'bob_3',
    relationshipId: 'comment', createdAt: new Date(), readAt: null,
  }));
  await assertFails(aliceDb.doc('notifications/forged-preview').set({
    recipientUid: 'bob', actorUid: 'alice', type: 'mention',
    postId: 'post-mention', commentId: 'comment', mentionUsername: 'bob_2',
    previewText: 'This is not the comment text',
    relationshipId: 'comment', createdAt: new Date(), readAt: null,
  }));
});

test('a comment like notifies only the author of the liked comment', async () => {
  await env.withSecurityRulesDisabled(async context => {
    await context.firestore().doc('posts/post-comment-like').set({
      ownerUid: 'outsider', postType: 'text', caption: 'Comment-like test',
    });
    await context.firestore().doc('posts/post-comment-like/comments/comment').set({
      authorUid: 'bob', authorName: 'Bob', authorUsername: 'bob',
      text: 'A comment', createdAt: new Date(),
    });
  });
  await assertSucceeds(aliceDb.doc('posts/post-comment-like/comments/comment/likes/alice').set({
    uid: 'alice', createdAt: new Date(),
  }));
  await assertSucceeds(aliceDb.doc('notifications/comment-like-notification').set({
    recipientUid: 'bob', actorUid: 'alice', type: 'comment_like',
    postId: 'post-comment-like', commentId: 'comment',
    relationshipId: 'comment_alice_comment_like',
    createdAt: new Date(), readAt: null,
  }));
  await assertFails(aliceDb.doc('notifications/comment-like-forged').set({
    recipientUid: 'outsider', actorUid: 'alice', type: 'comment_like',
    postId: 'post-comment-like', commentId: 'comment',
    relationshipId: 'comment_alice_comment_like',
    createdAt: new Date(), readAt: null,
  }));
});

test('members can create, read and remove only their own block records', async () => {
  const ownBlock = aliceDb.doc('users/alice/blockedUsers/bob');
  await assertSucceeds(ownBlock.set({ blockedUid: 'bob', createdAt: new Date() }));
  await assertSucceeds(ownBlock.get());
  await assertFails(bobDb.doc('users/alice/blockedUsers/bob').get());
  await assertFails(bobDb.doc('users/alice/blockedUsers/outsider').set({
    blockedUid: 'outsider', createdAt: new Date(),
  }));
  await assertFails(aliceDb.doc('users/alice/blockedUsers/alice').set({
    blockedUid: 'alice', createdAt: new Date(),
  }));
  await assertSucceeds(ownBlock.delete());
});

test('a block in either direction prevents new direct conversations and messages', async () => {
  const aliceBlocksBob = aliceDb.doc('users/alice/blockedUsers/bob');
  await assertSucceeds(aliceBlocksBob.set({ blockedUid: 'bob', createdAt: new Date() }));

  await assertFails(aliceDb.doc('conversations/blocked-new-direct').set({
    participants: ['alice', 'bob'],
    type: 'direct',
    createdAt: new Date(),
    updatedAt: new Date(),
  }));
  await assertFails(aliceDb.doc(
    `conversations/${conversationId}/messages/blocked-by-alice`,
  ).set({
    senderId: 'alice', text: 'This must not be delivered', type: 'text', createdAt: new Date(),
  }));
  await assertSucceeds(aliceBlocksBob.delete());

  const bobBlocksAlice = bobDb.doc('users/bob/blockedUsers/alice');
  await assertSucceeds(bobBlocksAlice.set({ blockedUid: 'alice', createdAt: new Date() }));
  await assertFails(aliceDb.doc(
    `conversations/${conversationId}/messages/blocked-by-bob`,
  ).set({
    senderId: 'alice', text: 'This must also be rejected', type: 'text', createdAt: new Date(),
  }));
  await assertSucceeds(bobBlocksAlice.delete());
});

test('direct conversations require two distinct string participants and timestamps', async () => {
  await assertSucceeds(aliceDb.doc('conversations/new-direct').set({
    participants: ['alice', 'outsider'],
    type: 'direct',
    createdAt: new Date(),
    updatedAt: new Date(),
  }));

  await assertFails(aliceDb.doc('conversations/duplicate-participant').set({
    participants: ['alice', 'alice'],
    type: 'direct',
    createdAt: new Date(),
    updatedAt: new Date(),
  }));

  await assertFails(aliceDb.doc('conversations/missing-created-at').set({
    participants: ['alice', 'outsider'],
    type: 'direct',
    updatedAt: new Date(),
  }));
});

test('messages must include a server-compatible creation timestamp', async () => {
  await assertFails(bobDb.doc(
    `conversations/${conversationId}/messages/missing-created-at`,
  ).set({
    senderId: 'bob',
    text: 'No timestamp',
    type: 'text',
  }));
});

test('text messages cannot smuggle attachment metadata', async () => {
  await assertFails(aliceDb.doc(
    `conversations/${conversationId}/messages/text-with-attachment`,
  ).set({
    senderId: 'alice',
    text: 'Not a text-only message',
    type: 'text',
    attachmentURL: 'https://example.com/file.png',
    createdAt: new Date(),
  }));
});

test('attachment messages require a Firebase Storage URL scoped to the sender and conversation', async () => {
  const validMessage = {
    senderId: 'alice',
    text: 'photo.png',
    type: 'image',
    attachmentURL: 'https://firebasestorage.googleapis.com/v0/b/pulse-app-a5cd3.appspot.com/o/conversationAttachments%2Fconversation-test%2Falice%2F1730000000000_photo.png?alt=media&token=test-token',
    attachmentName: 'photo.png',
    attachmentPath: 'conversationAttachments/conversation-test/alice/1730000000000_photo.png',
    attachmentContentType: 'image/png',
    attachmentSize: 123,
    createdAt: new Date(),
  };

  await assertSucceeds(aliceDb.doc(
    `conversations/${conversationId}/messages/valid-attachment`,
  ).set(validMessage));

  await assertFails(aliceDb.doc(
    `conversations/${conversationId}/messages/foreign-attachment-url`,
  ).set({
    ...validMessage,
    attachmentURL: 'https://example.com/conversationAttachments/file.png',
  }));
});


test('organization creation is atomic, public profiles are readable, and verification is server-controlled', async () => {
  const organization = {
    name: 'Harbor Community Foundation',
    slug: 'harbor-community',
    type: 'pbo_ngo',
    description: 'Community development and awareness.',
    ownerUid: 'alice',
    visibility: 'private',
    status: 'draft',
    verificationStatus: 'unverified',
    createdAt: new Date(),
    updatedAt: new Date(),
  };
  const batch = writeBatch(aliceDb);
  batch.set(doc(aliceDb, 'organizations', 'org-harbor'), organization);
  batch.set(doc(aliceDb, 'organizations', 'org-harbor', 'members', 'alice'), {
    uid: 'alice', role: 'owner', status: 'active', createdAt: new Date(),
  });
  batch.set(doc(aliceDb, 'organizationSlugs', 'harbor-community'), {
    organizationId: 'org-harbor', createdAt: new Date(),
  });
  await assertSucceeds(batch.commit());
  await assertFails(bobDb.doc('organizations/org-harbor').get());
  await assertSucceeds(aliceDb.doc('organizations/org-harbor').update({
    status: 'active', visibility: 'public', updatedAt: new Date(),
  }));

  await assertSucceeds(bobDb.doc('organizations/org-harbor').get());
  await assertFails(outsiderDb.doc('organizations/org-harbor').update({
    description: 'Unauthorized edit', updatedAt: new Date(),
  }));
  await assertFails(aliceDb.doc('organizations/org-harbor').update({
    verificationStatus: 'verified', updatedAt: new Date(),
  }));
  await assertSucceeds(aliceDb.doc('organizations/org-harbor').update({
    description: 'Updated community development information.',
    updatedAt: new Date(),
  }));
});

test('organization invitations require manager authority and cannot self-promote', async () => {
  await env.withSecurityRulesDisabled(async context => {
    const firestore = context.firestore();
    await firestore.doc('organizations/org-invites').set({
      name: 'Invitation Test Organization', slug: 'invitation-test', type: 'cbo',
      ownerUid: 'alice', visibility: 'public', status: 'active',
      verificationStatus: 'unverified', createdAt: new Date(), updatedAt: new Date(),
    });
    await firestore.doc('organizations/org-invites/members/alice').set({
      uid: 'alice', role: 'owner', status: 'active', createdAt: new Date(),
    });
  });
  await assertFails(bobDb.doc('organizations/org-invites/members/bob').set({
    uid: 'bob', role: 'admin', status: 'active', createdAt: new Date(),
  }));

  await assertSucceeds(aliceDb.doc('organizations/org-invites/members/bob').set({
    uid: 'bob', role: 'editor', status: 'invited',
    invitedByUid: 'alice', createdAt: new Date(),
  }));
  await assertSucceeds(bobDb.doc('organizations/org-invites/members/bob').update({
    status: 'active', acceptedAt: new Date(),
  }));
  await assertFails(bobDb.doc('organizations/org-invites/members/bob').update({
    role: 'owner', updatedAt: new Date(),
  }));
});

test('organization publishing requires an active publisher membership and exact organization attribution', async () => {
  await seedOrganizationForTest('org-publishing', 'publishing-test');
  await assertSucceeds(aliceDb.doc('organizations/org-publishing/members/bob').set({
    uid: 'bob', role: 'editor', status: 'invited',
    invitedByUid: 'alice', createdAt: new Date(),
  }));
  await assertSucceeds(bobDb.doc('organizations/org-publishing/members/bob').update({
    status: 'active', acceptedAt: new Date(),
  }));

  const organizationPost = {
    ownerUid: 'bob',
    publishedByUid: 'bob',
    organizationId: 'org-publishing',
    publisherType: 'organization',
    authorName: 'Harbor Community Foundation',
    authorUsername: 'publishing-test',
    authorPhotoURL: '',
    caption: 'Community awareness update.',
    postType: 'text',
    createdAt: new Date(),
  };
  await assertSucceeds(bobDb.doc('posts/org-publishing-update').set(organizationPost));
  await assertFails(outsiderDb.doc('posts/forged-org-publishing-update').set({
    ...organizationPost,
    ownerUid: 'outsider',
    publishedByUid: 'outsider',
  }));
  await assertFails(bobDb.doc('posts/forged-organization-name').set({
    ...organizationPost,
    authorName: 'Impersonated Organization',
  }));
});


test('organization verification applications are private and only platform administrators can decide them', async () => {
  await seedOrganizationForTest('org-verification', 'verification-pbo');
  const applicationRef = aliceDb.doc('organizationApplications/application-verification');
  await assertSucceeds(applicationRef.set({
    organizationId: 'org-verification',
    submittedByUid: 'alice',
    status: 'pending',
    evidencePaths: ['organizationVerification/org-verification/alice/certificate.pdf'],
    createdAt: new Date(),
    updatedAt: new Date(),
  }));
  await assertSucceeds(applicationRef.get());
  await assertFails(outsiderDb.doc('organizationApplications/application-verification').get());
  await assertFails(applicationRef.update({ status: 'approved', updatedAt: new Date() }));

  const batch = writeBatch(superAdminDb);
  batch.update(doc(superAdminDb, 'organizationApplications', 'application-verification'), {
    status: 'approved',
    reviewerUid: 'superadmin',
    reviewNotes: 'Registration evidence checked.',
    reviewedAt: new Date(),
    updatedAt: new Date(),
  });
  batch.update(doc(superAdminDb, 'organizations', 'org-verification'), {
    verificationStatus: 'verified',
    updatedAt: new Date(),
  });
  await assertSucceeds(batch.commit());
  await assertSucceeds(aliceDb.doc('organizations/org-verification').get());
});

test('clients cannot grant themselves platform administrator access', async () => {
  await assertFails(aliceDb.doc('platformAdmins/alice').set({
    active: true,
    createdAt: new Date(),
  }));
});


test('members can read and update only their own validated privacy and notification preferences', async () => {
  const ownPrivacy = aliceDb.doc('users/alice/settings/privacy');
  const ownNotifications = aliceDb.doc('users/alice/settings/notifications');

  await assertSucceeds(ownPrivacy.set({
    allowDirectMessages: false,
    readReceipts: false,
    updatedAt: new Date(),
  }));
  await assertSucceeds(ownPrivacy.get());
  await assertFails(bobDb.doc('users/alice/settings/privacy').get());
  await assertFails(bobDb.doc('users/alice/settings/privacy').set({
    allowDirectMessages: true,
    updatedAt: new Date(),
  }));
  await assertFails(ownPrivacy.set({ allowDirectMessages: 'no', updatedAt: new Date() }));

  await assertSucceeds(ownNotifications.set({
    likes: false,
    comments: true,
    follows: false,
    mentions: true,
    reposts: false,
    updatedAt: new Date(),
  }));
  await assertFails(bobDb.doc('users/alice/settings/notifications').get());
  await assertFails(ownNotifications.set({ likes: 'off', updatedAt: new Date() }));
});

test('direct-message privacy blocks new conversations and messages sent to a member who opted out', async () => {
  await assertSucceeds(bobDb.doc('users/bob/settings/privacy').set({
    allowDirectMessages: false,
    readReceipts: true,
    updatedAt: new Date(),
  }));

  await assertFails(aliceDb.doc('conversations/dm-opt-out-new').set({
    participants: ['alice', 'bob'],
    type: 'direct',
    createdAt: new Date(),
    updatedAt: new Date(),
  }));

  await assertFails(aliceDb.doc(
    `conversations/${conversationId}/messages/dm-opt-out-existing`,
  ).set({
    senderId: 'alice',
    text: 'This message must be rejected',
    type: 'text',
    createdAt: new Date(),
  }));
});

test('read-receipt privacy prevents publishing a member read receipt when disabled', async () => {
  await assertSucceeds(aliceDb.doc('users/alice/settings/privacy').set({
    allowDirectMessages: true,
    readReceipts: false,
    updatedAt: new Date(),
  }));

  await assertFails(aliceDb.doc(
    `conversations/${conversationId}/readReceipts/alice`,
  ).set({
    uid: 'alice',
    lastReadAt: new Date(),
    updatedAt: new Date(),
  }));

  await assertSucceeds(bobDb.doc(
    `conversations/${conversationId}/readReceipts/bob`,
  ).set({
    uid: 'bob',
    lastReadAt: new Date(),
    updatedAt: new Date(),
  }));
});

test('notification preferences prevent creating opted-out in-app activity records', async () => {
  await assertSucceeds(bobDb.doc('users/bob/settings/notifications').set({
    likes: true,
    comments: true,
    follows: false,
    mentions: true,
    reposts: true,
    updatedAt: new Date(),
  }));

  await assertFails(createFollowNotificationAsAlice());
  // The social relationship remains valid even though its Activity record is suppressed.
  await assertSucceeds(aliceDb.doc('followRelationships/alice_bob').get());
});

test('members can remove only their own previously shared read receipts', async () => {
  await env.withSecurityRulesDisabled(async (context) => {
    await context.firestore().doc(
      `conversations/${conversationId}/readReceipts/alice`,
    ).set({
      uid: 'alice',
      lastReadAt: new Date(),
      updatedAt: new Date(),
    });
  });

  await assertSucceeds(aliceDb.doc(
    `conversations/${conversationId}/readReceipts/alice`,
  ).delete());
  await assertFails(bobDb.doc(
    `conversations/${conversationId}/readReceipts/alice`,
  ).delete());
});

test('unspecified preference fields retain the secure default behavior', async () => {
  await assertSucceeds(bobDb.doc('users/bob/settings/privacy').set({
    readReceipts: false,
    updatedAt: new Date(),
  }));
  await assertSucceeds(aliceDb.doc('conversations/dm-default-allowed').set({
    participants: ['alice', 'bob'],
    type: 'direct',
    createdAt: new Date(),
    updatedAt: new Date(),
  }));

  await assertSucceeds(bobDb.doc('users/bob/settings/notifications').set({
    likes: false,
    updatedAt: new Date(),
  }));
  await assertSucceeds(createFollowNotificationAsAlice());
});


test('members can save validated global preferences across devices', async () => {
  const preferences = aliceDb.doc('users/alice/settings/preferences');
  await assertSucceeds(preferences.set({
    theme: 'system',
    accent: '#3B82F6',
    locale: 'sw',
    fontScale: 1.1,
    fontFamily: 'inter',
    highContrast: true,
    reducedMotion: false,
    autoplayMedia: true,
    dataSaver: false,
    chatEnterToSend: true,
    updatedAt: new Date(),
  }));
  await assertSucceeds(preferences.get());
  await assertSucceeds(preferences.update({ locale: 'en', updatedAt: new Date() }));
  await assertSucceeds(preferences.update({ chatEnterToSend: false, updatedAt: new Date() }));
  const afterChatUpdate = await assertSucceeds(preferences.get());
  assert.equal(afterChatUpdate.data().chatEnterToSend, false);
  assert.equal(afterChatUpdate.data().highContrast, true);
  assert.equal(afterChatUpdate.data().fontScale, 1.1);
  await assertFails(bobDb.doc('users/alice/settings/preferences').get());
  await assertFails(bobDb.doc('users/alice/settings/preferences').update({
    locale: 'sw', updatedAt: new Date(),
  }));
});

test('global preferences reject invalid values and client-injected premium claims', async () => {
  const preferences = aliceDb.doc('users/alice/settings/preferences');
  const valid = {
    theme: 'pulse', accent: '#3B82F6', locale: 'en', fontScale: 1, fontFamily: 'inter',
    highContrast: false, reducedMotion: false, autoplayMedia: true,
    dataSaver: false,
    chatEnterToSend: true, updatedAt: new Date(),
  };
  await assertFails(preferences.set({ ...valid, locale: 'fr' }));
  await assertFails(preferences.set({ ...valid, fontScale: 4 }));
  await assertFails(preferences.set({ ...valid, fontFamily: 'comic-sans' }));
  await assertSucceeds(preferences.set({ ...valid, accent: '#8B5CF6' }));
  await assertFails(preferences.set({ ...valid, isPulsePlus: true }));
  await assertFails(preferences.set({ ...valid, accent: '#F59E0B' }));
  await assertFails(preferences.set({ ...valid, chatEnterToSend: 'yes' }));
  await assertFails(aliceDb.doc('users/alice/entitlements/pulsePlus').set({
    active: true, updatedAt: new Date(),
  }));
});

test('premium appearance values require a server-issued active PULSE+ entitlement', async () => {
  await env.withSecurityRulesDisabled(async context => {
    await context.firestore().doc('users/alice/entitlements/pulsePlus').set({
      active: true, plan: 'monthly', updatedAt: new Date(),
    });
  });
  await assertSucceeds(aliceDb.doc('users/alice/settings/preferences').set({
    theme: 'dark',
    accent: '#F59E0B',
    locale: 'en',
    fontScale: 1,
    fontFamily: 'inter',
    highContrast: false,
    reducedMotion: false,
    autoplayMedia: true,
    dataSaver: false,
    chatEnterToSend: true,
    updatedAt: new Date(),
  }));
  await assertSucceeds(aliceDb.doc('users/alice/entitlements/pulsePlus').get());
  await assertFails(bobDb.doc('users/alice/entitlements/pulsePlus').get());
  await assertFails(aliceDb.doc('users/alice/entitlements/pulsePlus').update({
    active: false,
  }));
});


test('members can safely check for a missing Note without reading another member\'s content', async () => {
  await assertSucceeds(outsiderDb.doc('publicProfiles/alice/pulseNotes/current').get());
});

test('members can publish a 60-character Pulse Note that expires within 24 hours', async () => {
  const note = aliceDb.doc('publicProfiles/alice/pulseNotes/current');
  await assertSucceeds(note.set({
    uid: 'alice',
    text: 'Heading to Nyali 🌴',
    createdAt: new Date(),
    expiresAt: new Date(Date.now() + 24 * 60 * 60 * 1000),
  }));
});

test('members cannot publish oversized or overlong Pulse Notes', async () => {
  const note = aliceDb.doc('publicProfiles/alice/pulseNotes/current');
  await assertFails(note.set({
    uid: 'alice',
    text: 'x'.repeat(61),
    createdAt: new Date(),
    expiresAt: new Date(Date.now() + 24 * 60 * 60 * 1000),
  }));
  await assertFails(note.set({
    uid: 'alice',
    text: 'Too far in the future',
    createdAt: new Date(),
    expiresAt: new Date(Date.now() + 25 * 60 * 60 * 1000),
  }));
});

test('only followers or followed members can read an active Pulse Note, and blocks override access', async () => {
  await env.withSecurityRulesDisabled(async context => {
    const firestore = context.firestore();
    await firestore.doc('publicProfiles/alice/pulseNotes/current').set({
      uid: 'alice',
      text: 'Listening to Sauti Sol 🎶',
      createdAt: new Date(),
      expiresAt: new Date(Date.now() + 12 * 60 * 60 * 1000),
    });
    await firestore.doc('followRelationships/bob_alice').set({
      followerUid: 'bob', followingUid: 'alice', createdAt: new Date(),
    });
  });

  await assertSucceeds(bobDb.doc('publicProfiles/alice/pulseNotes/current').get());
  await assertFails(outsiderDb.doc('publicProfiles/alice/pulseNotes/current').get());

  await env.withSecurityRulesDisabled(async context => {
    await context.firestore().doc('users/bob/blockedUsers/alice').set({
      blockedUid: 'alice', createdAt: new Date(),
    });
  });
  await assertFails(bobDb.doc('publicProfiles/alice/pulseNotes/current').get());
});

test('members can only mark active stories as viewed in their own story-view collection', async () => {
  await env.withSecurityRulesDisabled(async context => {
    await context.firestore().doc('posts/story-active').set({
      ownerUid: 'alice',
      caption: 'A temporary story',
      postType: 'text',
      createdAt: new Date(),
      expiresAt: new Date(Date.now() + 60 * 60 * 1000),
    });
  });

  await assertSucceeds(aliceDb.doc('users/alice/storyViews/story-active').set({
    storyId: 'story-active',
    viewedAt: new Date(),
  }));
  await assertFails(bobDb.doc('users/alice/storyViews/story-active').set({
    storyId: 'story-active',
    viewedAt: new Date(),
  }));
});


test('Create cloud drafts are private, validated, and owned by one member', async () => {
  const draft = {
    ownerUid: 'alice',
    caption: 'Draft caption',
    mode: 'post',
    temporary: false,
    pollOptions: ['', '', '', ''],
    pollDurationHours: 24,
    eventDate: '',
    eventLocation: '',
    cardStyle: 'default',
    locationTag: '',
    taggedMembers: [],
    updatedAt: new Date(),
  };

  const aliceDraft = aliceDb.doc('users/alice/createDrafts/current');
  await assertSucceeds(aliceDraft.set(draft));
  await assertSucceeds(aliceDraft.get());
  await assertFails(bobDb.doc('users/alice/createDrafts/current').get());
  await assertFails(bobDb.doc('users/alice/createDrafts/current').set({
    ...draft,
    caption: 'Attempted overwrite',
  }));
  await assertFails(aliceDb.doc('users/alice/createDrafts/current').set({
    ...draft,
    ownerUid: 'bob',
  }));
  await assertFails(aliceDb.doc('users/alice/createDrafts/another').set(draft));
  await assertSucceeds(aliceDraft.delete());
});


test('scheduled text posts are private, time-bounded, and owner-cancellable only', async () => {
  const scheduled = {
    ownerUid: 'alice',
    authorName: 'Alice',
    authorUsername: 'alice',
    authorPhotoURL: '',
    caption: 'A scheduled PULSE update',
    postType: 'text',
    scheduleAt: new Date(Date.now() + 10 * 60 * 1000),
    status: 'scheduled',
    taggedMemberUids: ['bob'],
    createdAt: new Date(),
    updatedAt: new Date(),
  };
  const aliceJob = aliceDb.doc('scheduledPosts/scheduled-alice');
  await assertSucceeds(aliceJob.set(scheduled));
  await assertFails(aliceDb.doc('scheduledPosts/scheduled-tag-self').set({
    ...scheduled, taggedMemberUids: ['alice'],
  }));
  await assertFails(aliceDb.doc('scheduledPosts/scheduled-tag-overflow').set({
    ...scheduled, taggedMemberUids: ['u1','u2','u3','u4','u5','u6','u7','u8','u9','u10','u11'],
  }));
  await assertSucceeds(aliceJob.get());
  await assertFails(bobDb.doc('scheduledPosts/scheduled-alice').get());
  await assertFails(bobDb.doc('scheduledPosts/scheduled-alice').update({
    status: 'cancelled', updatedAt: new Date(),
  }));
  await assertFails(aliceJob.update({ status: 'published', updatedAt: new Date() }));
  await assertFails(aliceDb.doc('scheduledPosts/scheduled-too-soon').set({
    ...scheduled,
    scheduleAt: new Date(Date.now() + 60 * 1000),
  }));
  await assertSucceeds(aliceJob.update({ status: 'cancelled', updatedAt: new Date() }));
  await assertFails(aliceJob.update({ status: 'scheduled', updatedAt: new Date() }));
});


test('tagged posts validate UID bounds and authorize mention notifications', async () => {
  await env.withSecurityRulesDisabled(async context => {
    await context.firestore().doc('publicProfiles/bob').set({
      uid: 'bob', displayName: 'Bob Member', username: 'bob.member', discoverable: true, bio: '',
    });
  });
  const post = {
    ownerUid: 'alice', authorName: 'Alice Member', authorUsername: 'alice.member',
    authorPhotoURL: '', caption: 'Community update', postType: 'text',
    createdAt: new Date(), expiresAt: null, taggedMemberUids: ['bob'],
  };
  await assertSucceeds(aliceDb.doc('posts/tagged-post').set(post));
  await assertFails(aliceDb.doc('posts/self-tag').set({ ...post, taggedMemberUids: ['alice'] }));
  await assertFails(aliceDb.doc('posts/too-many-tags').set({
    ...post, taggedMemberUids: ['u1','u2','u3','u4','u5','u6','u7','u8','u9','u10','u11'],
  }));
  await assertSucceeds(aliceDb.doc('posts/unknown-tag').set({ ...post, taggedMemberUids: ['outsider'] }));

  const mention = {
    recipientUid: 'bob', actorUid: 'alice', type: 'mention', postId: 'tagged-post',
    mentionUsername: 'bob.member', previewText: 'Community update',
    relationshipId: 'tagged-post_bob_mention', createdAt: new Date(), readAt: null,
  };
  await env.withSecurityRulesDisabled(async context => {
    await context.firestore().doc('users/bob/settings/notifications').set({ mentions: false });
  });
  await assertFails(aliceDb.doc('notifications/tagged-post_bob_mention').set(mention));
  await env.withSecurityRulesDisabled(async context => {
    await context.firestore().doc('users/bob/settings/notifications').delete();
  });
  await assertSucceeds(aliceDb.doc('notifications/tagged-post_bob_mention').set(mention));
  await assertFails(outsiderDb.doc('notifications/tagged-post_bob_mention').get());
  await assertFails(aliceDb.doc('notifications/outsider-mention').set({
    ...mention, recipientUid: 'outsider', mentionUsername: 'outsider', relationshipId: 'outsider-mention',
  }));
  await assertFails(aliceDb.doc('notifications/forged-mention').set({
    ...mention, relationshipId: 'forged-mention',
  }));

  await env.withSecurityRulesDisabled(async context => {
    await context.firestore().doc('users/bob/blockedUsers/alice').set({ blockedUid: 'alice', createdAt: new Date() });
  });
  await assertSucceeds(aliceDb.doc('posts/blocked-tag').set(post));
  await assertFails(aliceDb.doc('notifications/blocked-tag_bob_mention').set({
    ...mention, postId: 'blocked-tag', relationshipId: 'blocked-tag_bob_mention',
  }));
});

test('Live posts validate provider playback addresses and only the creator can end them', async () => {
  const livePost = {
    ownerUid: 'alice',
    authorName: 'Alice Member',
    authorUsername: 'alice.member',
    authorPhotoURL: '',
    caption: 'Community town hall',
    postType: 'live',
    liveProvider: 'cloudflare',
    liveInputUid: '0123456789abcdef0123456789abcdef',
    liveEmbedUrl: 'https://customer-test.cloudflarestream.com/0123456789abcdef0123456789abcdef/iframe',
    liveStatus: 'live',
    createdAt: new Date(),
  };
  const youtubePost = {
    ownerUid: 'alice',
    authorName: 'Alice Member',
    authorUsername: 'alice.member',
    authorPhotoURL: '',
    caption: 'Community town hall on YouTube',
    postType: 'live',
    liveProvider: 'youtube',
    liveVideoId: 'Abcdefghijk',
    liveEmbedUrl: 'https://www.youtube-nocookie.com/embed/Abcdefghijk',
    liveStatus: 'live',
    createdAt: new Date(),
  };
  await assertSucceeds(aliceDb.doc('posts/youtube-live').set(youtubePost));
  await assertFails(aliceDb.doc('posts/youtube-forged').set({
    ...youtubePost,
    liveEmbedUrl: 'https://attacker.example/embed/Abcdefghijk',
  }));
  await assertFails(aliceDb.doc('posts/youtube-id-forged').set({
    ...youtubePost,
    liveVideoId: 'not-a-valid-id',
    liveEmbedUrl: 'https://www.youtube-nocookie.com/embed/not-a-valid-id',
  }));
  const liveRef = aliceDb.doc('posts/live-townhall');
  await assertSucceeds(liveRef.set(livePost));
  await assertFails(aliceDb.doc('posts/forged-live').set({
    ...livePost,
    liveEmbedUrl: 'https://attacker.example/stream/iframe',
  }));
  await assertFails(bobDb.doc('posts/live-townhall').update({
    liveStatus: 'ended',
    endedAt: new Date(),
  }));
  await assertSucceeds(liveRef.update({
    liveStatus: 'ended',
    endedAt: new Date(),
  }));
  await assertFails(liveRef.update({ caption: 'Attempted edit' }));
});
