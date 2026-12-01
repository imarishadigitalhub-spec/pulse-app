import { randomBytes } from 'node:crypto';
import { writeFile } from 'node:fs/promises';
import { applicationDefault, initializeApp } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';
import { FieldValue, Timestamp, getFirestore } from 'firebase-admin/firestore';

const projectId = process.env.PULSE_FIREBASE_PROJECT_ID || process.env.GCLOUD_PROJECT;
if (!projectId) {
  throw new Error('Set PULSE_FIREBASE_PROJECT_ID to the Firebase project ID before running this script.');
}
// Use Google Cloud Application Default Credentials (ADC). In Cloud Shell, run
// "gcloud auth application-default login". Never create, commit, or share a key.
const executeSeed = process.argv.includes('--execute');
if (projectId !== 'pulse-app-a5cd3') {
  throw new Error('Refusing to seed an unexpected Firebase project. Expected pulse-app-a5cd3.');
}
if (executeSeed && process.env.PULSE_ALLOW_PRODUCTION_SEED !== 'YES') {
  throw new Error('Execution is disabled. Set PULSE_ALLOW_PRODUCTION_SEED=YES and pass --execute only after production approval.');
}

initializeApp({ credential: applicationDefault(), projectId });
const auth = getAuth();
const db = getFirestore();

const profiles = [
  { name: 'PULSE App', username: 'pulseapp', email: 'pulseapp@gmail.com', location: 'Mombasa, Kenya', bio: 'Your people. Your moments. Your world. Follow the PULSE launch preview for product updates, community stories and new features.', avatar: 'photo-1521737604893-d14cc237f11d', cover: 'photo-1497366754035-f200968a6e72', category: 'platform' },
  { name: 'Imarisha Jamii CBO', username: 'imarishajamii', email: 'imarishajamiicbo@gmail.com', location: 'Mombasa, Kenya', bio: 'A community-focused preview profile sharing youth empowerment, digital inclusion and local development stories.', avatar: 'photo-1529156069898-49953e39b3ac', cover: 'photo-1511632765486-a01980e01a18', category: 'community' },
  { name: 'PULSE Connect', username: 'pulseconnect', email: 'pulseconnect@gmail.com', location: 'Mombasa, Kenya', bio: 'Bringing people, groups and opportunities closer. Community connection and collaboration on PULSE.', avatar: 'photo-1528605248644-14dd04022da1', cover: 'photo-1529156069898-49953e39b3ac', category: 'community' },
  { name: 'PULSE Creator', username: 'pulsecreator', email: 'pulsecreator@gmail.com', location: 'Mombasa, Kenya', bio: 'A creator preview space for original videos, ideas, behind-the-scenes moments and local talent.', avatar: 'photo-1534528741775-53994a69daeb', cover: 'photo-1492684223066-81342ee5ff30', category: 'creator' },
  { name: 'Jamii Tech Solutions', username: 'jamiitechsolutions', email: 'jamiitechsolutions@gmail.com', location: 'Mombasa, Kenya', bio: 'Building digital products, websites and community technology. Product updates from the team behind PULSE.', avatar: 'photo-1519389950473-47ba0277781c', cover: 'photo-1497366216548-37526070297c', category: 'business' },
  { name: 'Powerhouse Church', username: 'powerhousechurch', email: 'powerhousechurch@gmail.com', location: 'Mombasa, Kenya', bio: 'A sample faith-community profile for the PULSE launch preview, sharing encouragement, service and community moments.', avatar: 'photo-1507692049790-de58290a4334', cover: 'photo-1511632765486-a01980e01a18', category: 'community' },
  { name: 'Bamburi Youth Network', username: 'bamburiyouth', email: 'bamburiyouth@gmail.com', location: 'Bamburi, Mombasa', bio: 'A youth-network preview profile highlighting skills, volunteering, sports and opportunities around Bamburi.', avatar: 'photo-1529156069898-49953e39b3ac', cover: 'photo-1528605248644-14dd04022da1', category: 'community' },
  { name: 'Mikoko Community Hub', username: 'mikokohub', email: 'mikokohub@gmail.com', location: 'Coastal Kenya', bio: 'Sharing coastal conservation stories, mangrove restoration, seagrass awareness and community action.', avatar: 'photo-1511497584788-876760111969', cover: 'photo-1470252649378-9c29740c9fa8', category: 'community' },
  { name: 'Coast Creatives', username: 'coastcreatives', email: 'coastcreatives@gmail.com', location: 'Mombasa, Kenya', bio: 'A creative community preview celebrating photography, design, music, storytelling and coastal culture.', avatar: 'photo-1531058020387-3be344556be6', cover: 'photo-1492684223066-81342ee5ff30', category: 'creator' },
  { name: 'Mombasa Business Circle', username: 'mombasabusiness', email: 'mombasabusiness@gmail.com', location: 'Mombasa, Kenya', bio: 'A business-network preview profile for local enterprise stories, collaboration and opportunities.', avatar: 'photo-1524758631624-e2822e304c36', cover: 'photo-1497366754035-f200968a6e72', category: 'business' },
];

const image = id => `https://images.unsplash.com/${id}?auto=format&fit=crop&w=1400&q=82`;
const video = 'https://storage.googleapis.com/gtv-videos-bucket/sample/ForBiggerJoyrides.mp4';
const postImages = [
  'photo-1507525428034-b723cf961d3e',
  'photo-1518837695005-2083093ee35b',
  'photo-1529156069898-49953e39b3ac',
  'photo-1492684223066-81342ee5ff30',
  'photo-1519389950473-47ba0277781c',
  'photo-1470252649378-9c29740c9fa8',
  'photo-1511497584788-876760111969',
  'photo-1524758631624-e2822e304c36',
  'photo-1500530855697-b586d89ba3ee',
  'photo-1531058020387-3be344556be6',
  'photo-1521737604893-d14cc237f11d',
  'photo-1500534623283-312aade485b7',
  'photo-1517248135467-4c7edcad34c4',
  'photo-1497366216548-37526070297c',
  'photo-1500534314209-a25ddb2bd429',
  'photo-1528605248644-14dd04022da1',
  'photo-1507692049790-de58290a4334',
  'photo-1534528741775-53994a69daeb',
  'photo-1497366754035-f200968a6e72',
  'photo-1511632765486-a01980e01a18',
];
const posts = [
  ['pulseapp', 'Welcome to PULSE. A new space for your people, your moments and your world. We are building a more connected community experience.'],
  ['pulseapp', 'A first look at the PULSE experience: share a moment, discover a new community and keep the conversation going.'],
  ['imarishajamii', 'Strong communities grow when young people have access to skills, information and opportunities. This is the kind of local story we want to make visible.'],
  ['imarishajamii', 'Community action starts with people coming together. Share the work happening in your neighbourhood and celebrate the people making a difference.'],
  ['pulseconnect', 'Meet, connect and collaborate. PULSE Connect is a place to discover people and communities with shared interests.'],
  ['pulseconnect', 'A community is more than a list of names. It is the ideas, support and opportunities people create together.'],
  ['pulsecreator', 'Creators: your ideas deserve a place to be seen. This preview celebrates original stories and creative work from the coast.'],
  ['pulsecreator', 'Behind every finished post is a process. Share the experiments, learning and little moments that make your creative journey yours.'],
  ['jamiitechsolutions', 'Building PULSE means bringing product design, reliable technology and community needs together. Follow this profile for development updates.'],
  ['jamiitechsolutions', 'A good digital product should feel simple to use and dependable behind the scenes. We are shaping the next stages of PULSE.'],
  ['powerhousechurch', 'Community is built through care, encouragement and showing up for one another. This is a sample launch-preview post.'],
  ['powerhousechurch', 'A moment to pause, connect and encourage someone in your community. Share a message that brings people together.'],
  ['bamburiyouth', 'Young people have ideas, skills and energy that can shape the future of their communities. Let us make those stories visible.'],
  ['bamburiyouth', 'From sports and volunteering to digital skills and creative projects, local youth initiatives deserve a platform.'],
  ['mikokohub', 'Mangroves protect coastlines, support biodiversity and sustain livelihoods. Small community actions can help protect these important ecosystems.'],
  ['mikokohub', 'Coastal conservation is a shared responsibility. Learn, share and take part in protecting the places we call home.'],
  ['coastcreatives', 'The coast is full of stories worth capturing. This preview celebrates local creativity, visual storytelling and fresh perspectives.'],
  ['coastcreatives', 'Create with intention, share your process and support another creator. A stronger creative community starts with collaboration.'],
  ['mombasabusiness', 'Local businesses grow through relationships, visibility and collaboration. Use this space to discover and support enterprise around Mombasa.'],
  ['mombasabusiness', 'Every business has a story behind the service. Meet local founders, share useful ideas and build new connections.'],
  ['pulseapp', 'PULSE is built around real people and real communities. Follow the stories, join the conversation and help shape what comes next.'],
  ['pulseapp', 'We are opening the doors to a new kind of community feed: follow the people you care about, discover new voices and keep the conversation moving.'],
  ['imarishajamii', 'A practical skill, a supportive mentor and access to opportunity can change a young person’s direction. What skills should local hubs prioritise next?'],
  ['imarishajamii', 'Today’s community spotlight: the people who organise, volunteer, teach and quietly make neighbourhoods stronger. Give a local changemaker their flowers.'],
  ['pulseconnect', 'What makes a great community? Shared interests, genuine conversations and people willing to show up. Tell us what brings your circle together.'],
  ['pulseconnect', 'A quick reminder to check in on your people. A message, a useful introduction or a little encouragement can make someone’s day.'],
  ['pulsecreator', 'Creator prompt: show us one detail from your creative process that most people never get to see. Keep it original and make it yours.'],
  ['pulsecreator', 'A good idea can start with a phone, natural light and curiosity. Keep creating, keep learning and share the work in progress.'],
  ['jamiitechsolutions', 'Product note: we are focused on making PULSE feel fast, clear and comfortable on mobile, while keeping the underlying experience dependable.'],
  ['jamiitechsolutions', 'Behind the interface is a lot of careful work: accessible controls, responsive layouts and reliable conversations. More build notes coming soon.'],
  ['powerhousechurch', 'A welcoming community makes room for people to connect, serve and grow together. Share a word of encouragement with someone today.'],
  ['powerhousechurch', 'Small acts of kindness matter: listen well, lend a hand and make space for someone who needs support.'],
  ['bamburiyouth', 'Bamburi has talent in every direction. What would help more young people take part in sports, creative work, volunteering or digital skills?'],
  ['bamburiyouth', 'Opportunity grows when people share information. If you know of a genuine training, mentorship or volunteering opportunity, help spread the word.'],
  ['mikokohub', 'A healthy mangrove ecosystem is a nursery for marine life and a natural shield for the shoreline. Protecting it starts with understanding its value.'],
  ['mikokohub', 'Coastal action idea: learn which native trees belong in your area before joining a restoration activity. The right species and site matter.'],
  ['coastcreatives', 'Photo walk idea: look for patterns, colour and everyday coastal life. The best stories are often hiding in ordinary moments.'],
  ['coastcreatives', 'Creative collaboration works best when credit is clear and everyone’s contribution is respected. Tag the people who helped bring your idea to life.'],
  ['mombasabusiness', 'Local business check-in: what is one lesson you learned from serving customers in Mombasa? Share practical knowledge with another entrepreneur.'],
  ['mombasabusiness', 'A useful business connection can begin with a conversation. Introduce your service clearly, support other local founders and build trust over time.'],
];

// Safety preflight: inspect every target account and every deterministic post ID
// before creating accounts or writing any Firestore data. Any collision aborts.
const existingAccounts = await Promise.all(profiles.map(async profile => {
  try {
    const user = await auth.getUserByEmail(profile.email);
    return { email: profile.email, uid: user.uid };
  } catch (error) {
    if (error.code === 'auth/user-not-found') return null;
    throw error;
  }
}));
const accountConflicts = existingAccounts.filter(Boolean);
if (accountConflicts.length) {
  throw new Error(
    'Seed aborted before writes. These target emails already exist; no existing accounts or profiles were changed: '
    + accountConflicts.map(item => item.email).join(', '),
  );
}

const postIds = posts.map(([username], index) =>
  `launch-${username}-${String(index + 1).padStart(2, '0')}`,
);
const existingPosts = await Promise.all(postIds.map(async id => {
  const snapshot = await db.collection('posts').doc(id).get();
  return snapshot.exists ? id : null;
}));
const postConflicts = existingPosts.filter(Boolean);
if (postConflicts.length) {
  throw new Error(
    'Seed aborted before writes. Deterministic post IDs already exist: ' + postConflicts.join(', '),
  );
}

if (!executeSeed) {
  console.log('PREFLIGHT PASSED — DRY RUN ONLY. No Auth accounts or Firestore documents were created or changed.');
  console.log(`Would create ${profiles.length} preview accounts and ${posts.length} labelled launch-preview posts in ${projectId}.`);
  console.log('To execute after explicit production approval, set PULSE_ALLOW_PRODUCTION_SEED=YES and pass --execute.');
  process.exit(0);
}

const accountRows = [];
const uidByUsername = new Map();
const createdAuthUids = [];
try {
  // Create all Auth users first. If a race creates an email after preflight,
  // remove only users created by this run and stop before Firestore writes.
  for (const profile of profiles) {
    const password = randomBytes(24).toString('base64url') + 'aA1!';
    const user = await auth.createUser({
      email: profile.email,
      password,
      displayName: profile.name,
      emailVerified: false,
      disabled: false,
    });
    createdAuthUids.push(user.uid);
    uidByUsername.set(profile.username, user.uid);
    accountRows.push(`${profile.name},${profile.email},${user.uid},${password},created-unverified`);
  }
} catch (error) {
  await Promise.allSettled(createdAuthUids.map(uid => auth.deleteUser(uid)));
  throw new Error(
    'Account creation stopped before Firestore writes. Newly created Auth users from this run were rolled back. '
    + (error instanceof Error ? error.message : String(error)),
  );
}

// Only newly created preview accounts reach this point. Never merge into an
// existing Auth user or overwrite an existing user/public profile document.
for (const profile of profiles) {
  const userUid = uidByUsername.get(profile.username);
  const avatarURL = image(profile.avatar);
  const coverPhotoURL = image(profile.cover);
  await db.collection('publicProfiles').doc(userUid).create({
    uid: userUid,
    displayName: profile.name,
    username: profile.username,
    photoURL: avatarURL,
    coverPhotoURL,
    bio: profile.bio,
    discoverable: true,
    location: profile.location,
    createdAt: FieldValue.serverTimestamp(),
    updatedAt: FieldValue.serverTimestamp(),
  });
  await db.collection('users').doc(userUid).create({
    displayName: profile.name,
    username: profile.username,
    email: profile.email,
    launchPreviewAccount: true,
    updatedAt: FieldValue.serverTimestamp(),
  });
  console.log(`Profile ready: @${profile.username} (${userUid})`);
}

// Build a small, reciprocal demo community so Following, Friends and Discover
// have meaningful sample relationships immediately after the seed is run.
for (let index = 0; index < profiles.length; index += 1) {
  const current = profiles[index];
  const currentUid = uidByUsername.get(current.username);
  const neighbourUids = [
    uidByUsername.get(profiles[(index + 1) % profiles.length].username),
    uidByUsername.get(profiles[(index + profiles.length - 1) % profiles.length].username),
  ];
  for (const targetUid of neighbourUids) {
    if (!currentUid || !targetUid || currentUid === targetUid) continue;
    await db.collection('followRelationships').doc(`${currentUid}_${targetUid}`).set({
      followerUid: currentUid,
      followingUid: targetUid,
      createdAt: FieldValue.serverTimestamp(),
      launchPreview: true,
    }, { merge: true });
  }
}

for (let index = 0; index < posts.length; index += 1) {
  const [username, caption] = posts[index];
  const ownerUid = uidByUsername.get(username);
  const profile = profiles.find(item => item.username === username);
  const postId = `launch-${username}-${String(index + 1).padStart(2, '0')}`;
  const ref = db.collection('posts').doc(postId);
  const existing = await ref.get();

  const isMediaPost = index % 3 !== 1;
  const isVideo = index % 6 === 2;
  const mediaURL = isVideo ? video : image(postImages[index % postImages.length]);
  const createdAt = Timestamp.fromDate(new Date(Date.now() - (posts.length - index) * 7 * 60 * 1000));
  if (!existing.exists() || existing.data()?.launchPreview === true) await ref.set({
    ownerUid,
    authorName: profile.name,
    authorUsername: profile.username,
    authorPhotoURL: image(profile.avatar),
    caption: caption + ' (PULSE launch preview)',
    postType: isMediaPost ? (isVideo ? 'video' : 'image') : 'text',
    ...(isMediaPost ? {
      mediaURL,
      mediaType: isVideo ? 'video/mp4' : 'image/jpeg',
    } : {}),
    createdAt,
    expiresAt: index % 5 === 0
      ? Timestamp.fromDate(new Date(Date.now() + 24 * 60 * 60 * 1000))
      : null,
    launchPreview: true,
  }, { merge: true });
  // Deterministic demo engagement is deliberately limited to the labelled
  // launch-preview accounts; rerunning the script does not duplicate records.
  const communityUids = profiles
    .map(item => uidByUsername.get(item.username))
    .filter(uid => uid && uid !== ownerUid);
  const firstLikers = communityUids.slice(index % communityUids.length, (index % communityUids.length) + 2);
  for (const likerUid of firstLikers) {
    await ref.collection('likes').doc(likerUid).set({
      uid: likerUid,
      createdAt: Timestamp.fromDate(new Date(Date.now() - (index + 2) * 60000)),
      launchPreview: true,
    }, { merge: true });
  }
  const commenters = Array.from(
    { length: 2 },
    (_, offset) => communityUids[(index + 2 + offset) % communityUids.length],
  );
  const commentTexts = [
    'Love seeing this on PULSE.',
    'This is worth sharing with the community.',
  ];
  for (let commentIndex = 0; commentIndex < Math.min(2, commenters.length); commentIndex += 1) {
    const commenterUid = commenters[commentIndex];
    const commenter = profiles.find(item => uidByUsername.get(item.username) === commenterUid);
    if (!commenter) continue;
    await ref.collection('comments').doc(`launch-comment-${index + 1}-${commentIndex + 1}`).set({
      authorUid: commenterUid,
      authorName: commenter.name,
      authorUsername: commenter.username,
      text: commentTexts[commentIndex],
      createdAt: Timestamp.fromDate(new Date(Date.now() - (index + commentIndex + 3) * 45000)),
      launchPreview: true,
    }, { merge: true });
  }
  console.log(`Post ready: @${username} / ${postId}`);
}

if (accountRows.length) {
  const csv = ['displayName,email,uid,temporaryPassword,status', ...accountRows].join('\n') + '\n';
  await writeFile('pulse-demo-accounts.csv', csv, { mode: 0o600 });
  console.log('New account credentials saved to pulse-demo-accounts.csv. Keep it private and delete it after securely sharing the credentials.');
} else {
  console.log('All ten Auth accounts already existed; no new passwords were generated.');
}
console.log('PULSE launch profiles and posts are ready. Accounts are unverified until their owners verify their mailboxes.');
