import {
  addDoc,
  collection,
  collectionGroup,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  onSnapshot,
  orderBy,
  query,
  startAfter,
  runTransaction,
  serverTimestamp,
  Timestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
  type Unsubscribe,
} from 'firebase/firestore';
import type { User } from 'firebase/auth';
import { auth, db, storage } from './firebase';
import {
  deleteObject,
  getBlob,
  getDownloadURL,
  ref,
  uploadBytesResumable,
} from 'firebase/storage';


export type PulseOrganizationType =
  | 'pbo_ngo'
  | 'cbo'
  | 'business'
  | 'publisher'
  | 'community_group'
  | 'institution';

export type PulseOrganizationRole = 'owner' | 'admin' | 'editor' | 'analyst' | 'moderator';
export type PulseOrganizationStatus = 'draft' | 'active' | 'suspended';
export type PulseOrganizationVerificationStatus = 'unverified' | 'pending' | 'verified' | 'rejected' | 'suspended';

export type PulseOrganization = {
  id: string;
  name: string;
  slug: string;
  type: PulseOrganizationType;
  description?: string;
  mission?: string;
  website?: string;
  county?: string;
  town?: string;
  area?: string;
  logoURL?: string;
  coverURL?: string;
  ownerUid: string;
  visibility: 'public' | 'private';
  status: PulseOrganizationStatus;
  verificationStatus: PulseOrganizationVerificationStatus;
  membershipRole?: PulseOrganizationRole;
  createdAt?: unknown;
  updatedAt?: unknown;
};

export type PulseOrganizationMember = {
  uid: string;
  role: PulseOrganizationRole;
  status: 'invited' | 'active' | 'suspended';
  invitedByUid?: string;
  createdAt?: unknown;
  acceptedAt?: unknown;
  updatedAt?: unknown;
  displayName?: string;
  username?: string;
  photoURL?: string;
};

export type PulseOrganizationApplication = {
  id: string;
  organizationId: string;
  organizationName: string;
  organizationType: PulseOrganizationType;
  submittedByUid: string;
  status: 'pending' | 'approved' | 'rejected' | 'needs_information';
  evidencePaths: string[];
  reviewNotes?: string;
  createdAt?: unknown;
};

export type PulseOrganizationInvitation = PulseOrganizationMember & {
  organizationId: string;
  organizationName: string;
  organizationType: PulseOrganizationType;
};

export type PulseOrganizationMembership = {
  organizationId: string;
  uid: string;
  role: PulseOrganizationRole;
  status: 'invited' | 'active' | 'suspended';
  createdAt?: unknown;
};

export type PublicProfile = {
  uid: string;
  displayName: string;
  username: string;
  photoURL: string | null;
  coverPhotoURL?: string | null;
  bannerURL?: string | null;
  isVerified?: boolean;
  postsCount?: number;
  followersCount?: number;
  followingCount?: number;
  photoPath?: string | null;
  coverPhotoPath?: string | null;
  location?: string;
  bio: string;
  discoverable: boolean;
  verificationTier?: 'individual' | 'business' | 'pbo' | 'government';
  createdAt?: unknown;
  updatedAt?: unknown;
};


/**
 * Watches the authenticated member's real following relationships.
 * Following records are stored under users/{uid}/following/{targetUid}.
 */

export type FollowRelationship = {
  id: string;
  followerUid: string;
  followingUid: string;
  createdAt?: unknown;
};

export type PulseTaggedMember = {
  uid: string;
  username: string;
  displayName: string;
};

export type PulseNotification = {
  id: string;
  recipientUid: string;
  actorUid: string;
  type: 'follow' | 'like' | 'comment' | 'reply' | 'comment_like' | 'mention' | 'repost';
  relationshipId?: string;
  postId?: string;
  commentId?: string;
  parentCommentId?: string;
  mentionUsername?: string;
  previewText?: string;
  createdAt?: unknown;
  readAt?: unknown | null;
};

export function watchNotifications(
  uid: string,
  callback: (notifications: PulseNotification[]) => void,
  onError?: (error: Error) => void,
): Unsubscribe {
  const q = query(
    collection(database(), 'notifications'),
    where('recipientUid', '==', uid),
    orderBy('createdAt', 'desc'),
    limit(100),
  );

  return onSnapshot(
    q,
    snapshot => {
      const notifications = snapshot.docs.map(item => ({
        id: item.id,
        ...item.data(),
      })) as PulseNotification[];

      callback(notifications);
    },
    error => onError?.(error),
  );
}

export async function fetchOlderNotifications(
  uid: string,
  cursorId: string,
  pageSize = 50,
): Promise<{ items: PulseNotification[]; hasMore: boolean }> {
  if (!uid || !cursorId) return { items: [], hasMore: false };

  const dbRef = database();
  const cursorSnapshot = await getDoc(doc(dbRef, 'notifications', cursorId));
  if (!cursorSnapshot.exists() || cursorSnapshot.data().recipientUid !== uid) {
    return { items: [], hasMore: false };
  }

  const safePageSize = Math.max(1, Math.min(100, Math.floor(pageSize)));
  const pageQuery = query(
    collection(dbRef, 'notifications'),
    where('recipientUid', '==', uid),
    orderBy('createdAt', 'desc'),
    startAfter(cursorSnapshot),
    limit(safePageSize + 1),
  );
  const page = await getDocs(pageQuery);
  const pageDocs = page.docs.slice(0, safePageSize);
  return {
    items: pageDocs.map(item => ({ id: item.id, ...item.data() })) as PulseNotification[],
    hasMore: page.docs.length > safePageSize,
  };
}

export async function markNotificationRead(
  uid: string,
  notificationId: string,
): Promise<void> {
  if (!uid || !notificationId) {
    throw new Error('The notification could not be identified.');
  }

  await updateDoc(
    doc(database(), 'notifications', notificationId),
    { readAt: serverTimestamp() },
  );
}

export function watchUnreadNotificationCount(
  uid: string,
  callback: (count: number) => void,
  onError?: (error: Error) => void,
): Unsubscribe {
  const unreadQuery = query(
    collection(database(), 'notifications'),
    where('recipientUid', '==', uid),
    where('readAt', '==', null),
  );
  return onSnapshot(
    unreadQuery,
    snapshot => callback(snapshot.size),
    error => onError?.(error),
  );
}

export async function markAllNotificationsRead(uid: string): Promise<void> {
  if (!uid) throw new Error('Sign in to update notifications.');

  const unreadQuery = query(
    collection(database(), 'notifications'),
    where('recipientUid', '==', uid),
    where('readAt', '==', null),
  );
  const unreadSnapshot = await getDocs(unreadQuery);

  // Firestore batches are limited to 500 writes. Process 450 at a time so
  // every unread alert is marked, not just the latest 100 loaded in the UI.
  for (let offset = 0; offset < unreadSnapshot.docs.length; offset += 450) {
    const batch = writeBatch(database());
    unreadSnapshot.docs.slice(offset, offset + 450).forEach(item => {
      batch.update(item.ref, { readAt: serverTimestamp() });
    });
    await batch.commit();
  }
}


export function watchPublicOrganizations(
  callback: (organizations: PulseOrganization[]) => void,
  onError?: (error: Error) => void,
): Unsubscribe {
  const organizationsQuery = query(
    collection(database(), 'organizations'),
    where('status', '==', 'active'),
    where('visibility', '==', 'public'),
    orderBy('updatedAt', 'desc'),
    limit(50),
  );
  return onSnapshot(
    organizationsQuery,
    snapshot => callback(snapshot.docs.map(item => ({
      id: item.id,
      ...item.data(),
    }) as PulseOrganization)),
    error => onError?.(error),
  );
}

export async function fetchOrganizationById(organizationId: string): Promise<PulseOrganization | null> {
  if (!organizationId) return null;
  const snapshot = await getDoc(doc(database(), 'organizations', organizationId));
  return snapshot.exists()
    ? ({ id: snapshot.id, ...snapshot.data() } as PulseOrganization)
    : null;
}

export function watchOrganization(
  organizationId: string,
  callback: (organization: PulseOrganization | null) => void,
  onError?: (error: Error) => void,
): Unsubscribe {
  return onSnapshot(
    doc(database(), 'organizations', organizationId),
    snapshot => callback(snapshot.exists()
      ? ({ id: snapshot.id, ...snapshot.data() } as PulseOrganization)
      : null),
    error => onError?.(error),
  );
}

export function watchMyOrganizations(
  uid: string,
  callback: (organizations: PulseOrganization[]) => void,
  onError?: (error: Error) => void,
): Unsubscribe {
  const membershipsQuery = query(
    collectionGroup(database(), 'members'),
    where('uid', '==', uid),
    where('status', '==', 'active'),
  );
  return onSnapshot(
    membershipsQuery,
    snapshot => {
      // collectionGroup('members') searches every subcollection named "members",
      // not only organizations/{organizationId}/members/{uid}. Ignore unrelated
      // group/chat membership records before attempting to read an organization.
      void Promise.all(snapshot.docs.map(async membership => {
        const segments = membership.ref.path.split('/');
        if (
          segments.length !== 4
          || segments[0] !== 'organizations'
          || segments[2] !== 'members'
          || segments[3] !== uid
        ) return null;
        const organizationId = segments[1];
        const organizationSnapshot = await getDoc(doc(database(), 'organizations', organizationId));
        return organizationSnapshot.exists()
          ? ({
              id: organizationSnapshot.id,
              ...organizationSnapshot.data(),
              membershipRole: membership.data().role,
            } as PulseOrganization)
          : null;
      })).then(values => callback(values.filter((item): item is PulseOrganization => Boolean(item))))
        .catch(error => onError?.(error instanceof Error ? error : new Error('Could not load organization workspaces.')));
    },
    error => onError?.(error),
  );
}

export function watchOrganizationMembers(
  organizationId: string,
  callback: (members: PulseOrganizationMember[]) => void,
  onError?: (error: Error) => void,
): Unsubscribe {
  const membersQuery = query(
    collection(database(), 'organizations', organizationId, 'members'),
    orderBy('createdAt', 'asc'),
  );
  return onSnapshot(
    membersQuery,
    snapshot => {
      void Promise.all(snapshot.docs.map(async item => {
        const member = item.data() as PulseOrganizationMember;
        const profile = await getDoc(doc(database(), 'publicProfiles', member.uid));
        const profileData = profile.exists() ? profile.data() : {};
        return {
          ...member,
          displayName: profileData.displayName || 'PULSE member',
          username: profileData.username || '',
          photoURL: profileData.photoURL || '',
        };
      })).then(callback)
        .catch(error => onError?.(error instanceof Error ? error : new Error('Could not load organization team members.')));
    },
    error => onError?.(error),
  );
}

export function watchMyOrganizationInvitations(
  uid: string,
  callback: (invitations: PulseOrganizationInvitation[]) => void,
  onError?: (error: Error) => void,
): Unsubscribe {
  const invitationsQuery = query(
    collectionGroup(database(), 'members'),
    where('uid', '==', uid),
    where('status', '==', 'invited'),
  );
  return onSnapshot(
    invitationsQuery,
    snapshot => {
      // Invitations use the same collection-group query and therefore need
      // the same exact-path guard as active organization memberships.
      void Promise.all(snapshot.docs.map(async item => {
        const segments = item.ref.path.split('/');
        if (
          segments.length !== 4
          || segments[0] !== 'organizations'
          || segments[2] !== 'members'
          || segments[3] !== uid
        ) return null;
        const organizationId = segments[1];
        const organization = await getDoc(doc(database(), 'organizations', organizationId));
        if (!organization.exists()) return null;
        return {
          organizationId,
          organizationName: organization.data().name || 'PULSE organization',
          organizationType: organization.data().type || 'institution',
          ...item.data(),
        } as PulseOrganizationInvitation;
      })).then(items => callback(items.filter((item): item is PulseOrganizationInvitation => Boolean(item))))
        .catch(error => onError?.(error instanceof Error ? error : new Error('Could not load organization invitations.')));
    },
    error => onError?.(error),
  );
}

async function notifyTaggedMembers(
  actorUid: string,
  postId: string,
  taggedMembers: PulseTaggedMember[],
  caption: string,
): Promise<void> {
  if (!taggedMembers.length) return;
  const previewText = caption.trim().slice(0, 180);
  await Promise.all(taggedMembers.map(async member => {
    const notificationId = postId + '_' + member.uid + '_mention';
    try {
      await setDoc(doc(database(), 'notifications', notificationId), {
        recipientUid: member.uid,
        actorUid,
        type: 'mention',
        postId,
        mentionUsername: member.username,
        previewText,
        relationshipId: notificationId,
        createdAt: serverTimestamp(),
        readAt: null,
      });
    } catch {
      // Notification preferences, blocks or a temporary Activity write failure
      // must not roll back a post that has already been published.
    }
  }));
}

function normalizeTaggedMembers(
  actorUid: string,
  taggedMembers: PulseTaggedMember[] = [],
): PulseTaggedMember[] {
  if (!Array.isArray(taggedMembers) || taggedMembers.length > 10) {
    throw new Error('Tag up to 10 PULSE members in one post.');
  }
  const seen = new Set<string>();
  return taggedMembers.map(member => {
    const uid = typeof member?.uid === 'string' ? member.uid.trim() : '';
    const username = typeof member?.username === 'string' ? member.username.trim().toLowerCase() : '';
    const displayName = typeof member?.displayName === 'string' ? member.displayName.trim() : '';
    if (!uid || uid === actorUid || !/^[a-z0-9._]{3,30}$/.test(username) || !displayName || displayName.length > 80 || seen.has(uid)) {
      throw new Error('One of the selected PULSE member tags is invalid.');
    }
    seen.add(uid);
    return { uid, username, displayName };
  });
}

export async function fetchPublicProfilesByUid(uids: string[]): Promise<PulseTaggedMember[]> {
  const uniqueUids = Array.from(new Set((Array.isArray(uids) ? uids : []).filter(uid => typeof uid === 'string' && uid.length > 0))).slice(0, 10);
  const snapshots = await Promise.all(uniqueUids.map(uid => getDoc(doc(database(), 'publicProfiles', uid))));
  return snapshots.flatMap(snapshot => {
    if (!snapshot.exists()) return [];
    const data = snapshot.data();
    if (data.discoverable !== true || typeof data.username !== 'string' || typeof data.displayName !== 'string') return [];
    return [{ uid: snapshot.id, username: data.username, displayName: data.displayName }];
  });
}

export async function findPublicProfileByUsername(username: string): Promise<PublicProfile | null> {
  const normalized = username.trim().replace(/^@/, '').toLowerCase();
  if (!normalized) return null;
  const profileQuery = query(
    collection(database(), 'publicProfiles'),
    where('username', '==', normalized),
    where('discoverable', '==', true),
    limit(1),
  );
  const result = await getDocs(profileQuery);
  return result.empty ? null : (result.docs[0].data() as PublicProfile);
}

export async function inviteOrganizationMember(
  uid: string,
  organizationId: string,
  targetUid: string,
  role: Exclude<PulseOrganizationRole, 'owner'>,
): Promise<void> {
  if (!uid || !auth?.currentUser || auth.currentUser.uid !== uid) {
    throw new Error('Sign in again before inviting a team member.');
  }
  if (!targetUid || targetUid === uid) throw new Error('Choose another PULSE member.');
  const memberRef = doc(database(), 'organizations', organizationId, 'members', targetUid);
  const existing = await getDoc(memberRef);
  if (existing.exists()) throw new Error('This member already has an organization membership or invitation.');
  await setDoc(memberRef, {
    uid: targetUid,
    role,
    status: 'invited',
    invitedByUid: uid,
    createdAt: serverTimestamp(),
  });
}

export async function acceptOrganizationInvitation(uid: string, organizationId: string): Promise<void> {
  if (!uid || !auth?.currentUser || auth.currentUser.uid !== uid) {
    throw new Error('Sign in again before accepting this invitation.');
  }
  await updateDoc(doc(database(), 'organizations', organizationId, 'members', uid), {
    status: 'active',
    acceptedAt: serverTimestamp(),
  });
}

export async function updateOrganizationMemberRole(
  uid: string,
  organizationId: string,
  memberUid: string,
  role: Exclude<PulseOrganizationRole, 'owner'>,
): Promise<void> {
  if (!uid || !auth?.currentUser || auth.currentUser.uid !== uid) {
    throw new Error('Sign in again before changing team access.');
  }
  await updateDoc(doc(database(), 'organizations', organizationId, 'members', memberUid), {
    role,
    updatedAt: serverTimestamp(),
  });
}

export async function removeOrganizationMember(
  uid: string,
  organizationId: string,
  memberUid: string,
): Promise<void> {
  if (!uid || !auth?.currentUser || auth.currentUser.uid !== uid) {
    throw new Error('Sign in again before removing a team member.');
  }
  await deleteDoc(doc(database(), 'organizations', organizationId, 'members', memberUid));
}

export function watchPlatformAdminStatus(
  uid: string,
  callback: (isAdmin: boolean) => void,
  onError?: (error: Error) => void,
): Unsubscribe {
  return onSnapshot(
    doc(database(), 'platformAdmins', uid),
    snapshot => callback(snapshot.exists() && snapshot.data().active === true),
    error => onError?.(error),
  );
}

export async function uploadOrganizationVerificationDocument(
  uid: string,
  organizationId: string,
  file: File,
  onProgress?: (percentage: number) => void,
): Promise<string> {
  if (!uid || !auth?.currentUser || auth.currentUser.uid !== uid) {
    throw new Error('Sign in again before uploading verification evidence.');
  }
  if (!['application/pdf', 'image/jpeg', 'image/png'].includes(file.type)) {
    throw new Error('Choose a PDF, JPG or PNG verification document.');
  }
  if (file.size <= 0 || file.size > 10 * 1024 * 1024) {
    throw new Error('Verification documents must be smaller than 10 MB.');
  }
  const safeName = file.name.replace(/[^a-zA-Z0-9._-]/g, '-').slice(-90) || 'evidence';
  const path = `organizationVerification/${organizationId}/${uid}/${crypto.randomUUID()}-${safeName}`;
  const storageInstance = storage;
  if (!storageInstance) throw new Error('Firebase Storage is not configured for private verification uploads.');
  const task = uploadBytesResumable(ref(storageInstance, path), file, { contentType: file.type });
  await new Promise<void>((resolve, reject) => {
    task.on(
      'state_changed',
      snapshot => onProgress?.(Math.round(snapshot.bytesTransferred / snapshot.totalBytes * 100)),
      reject,
      () => resolve(),
    );
  });
  return task.snapshot.ref.fullPath;
}

export async function submitOrganizationVerification(
  uid: string,
  organizationId: string,
  evidencePaths: string[],
): Promise<string> {
  if (!uid || !auth?.currentUser || auth.currentUser.uid !== uid) {
    throw new Error('Sign in again before submitting verification.');
  }
  const safePaths = [...new Set(evidencePaths)].filter(path =>
    path.startsWith(`organizationVerification/${organizationId}/${uid}/`),
  );
  if (safePaths.length < 1 || safePaths.length > 10) {
    throw new Error('Upload between one and ten verification documents.');
  }
  const result = await addDoc(collection(database(), 'organizationApplications'), {
    organizationId,
    submittedByUid: uid,
    status: 'pending',
    evidencePaths: safePaths,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });
  return result.id;
}

export function watchOrganizationApplications(
  organizationId: string,
  callback: (applications: PulseOrganizationApplication[]) => void,
  onError?: (error: Error) => void,
): Unsubscribe {
  const applicationsQuery = query(
    collection(database(), 'organizationApplications'),
    where('organizationId', '==', organizationId),
    orderBy('createdAt', 'desc'),
    limit(5),
  );
  return onSnapshot(
    applicationsQuery,
    snapshot => callback(snapshot.docs.map(item => ({
      id: item.id,
      organizationName: '',
      organizationType: 'institution',
      ...item.data(),
    }) as PulseOrganizationApplication)),
    error => onError?.(error),
  );
}

export function watchPendingOrganizationApplications(
  callback: (applications: PulseOrganizationApplication[]) => void,
  onError?: (error: Error) => void,
): Unsubscribe {
  const applicationsQuery = query(
    collection(database(), 'organizationApplications'),
    where('status', '==', 'pending'),
    orderBy('createdAt', 'asc'),
    limit(50),
  );
  return onSnapshot(
    applicationsQuery,
    snapshot => {
      void Promise.all(snapshot.docs.map(async item => {
        const application = item.data();
        const organizationId = application.organizationId as string;
        const organization = await getDoc(doc(database(), 'organizations', organizationId));
        const organizationData = organization.exists() ? organization.data() : {};
        return {
          id: item.id,
          organizationId,
          organizationName: organizationData.name || 'Unknown organization',
          organizationType: organizationData.type || 'institution',
          ...application,
        } as PulseOrganizationApplication;
      })).then(callback)
        .catch(error => onError?.(error instanceof Error ? error : new Error('Could not load verification applications.')));
    },
    error => onError?.(error),
  );
}

export async function reviewOrganizationApplication(
  uid: string,
  application: Pick<PulseOrganizationApplication, 'id' | 'organizationId'>,
  decision: 'approved' | 'rejected' | 'needs_information',
  reviewNotes: string,
): Promise<void> {
  if (!uid || !auth?.currentUser || auth.currentUser.uid !== uid) {
    throw new Error('Sign in again before reviewing applications.');
  }
  const dbRef = database();
  const batch = writeBatch(dbRef);
  batch.update(doc(dbRef, 'organizationApplications', application.id), {
    status: decision,
    reviewerUid: uid,
    reviewNotes: reviewNotes.trim().slice(0, 2000),
    reviewedAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });
  batch.update(doc(dbRef, 'organizations', application.organizationId), {
    verificationStatus: decision === 'approved'
      ? 'verified'
      : decision === 'rejected'
        ? 'rejected'
        : 'pending',
    updatedAt: serverTimestamp(),
  });
  await batch.commit();
}

export async function fetchPrivateVerificationDocument(path: string): Promise<Blob> {
  if (!path.startsWith('organizationVerification/')) {
    throw new Error('Invalid verification document path.');
  }
  const storageInstance = storage;
  if (!storageInstance) throw new Error('Firebase Storage is not configured for private verification review.');
  return getBlob(ref(storageInstance, path));
}

export async function createOrganization(
  uid: string,
  input: {
    name: string;
    slug: string;
    type: PulseOrganizationType;
    description?: string;
    mission?: string;
    website?: string;
    county?: string;
    town?: string;
    area?: string;
  },
): Promise<string> {
  if (!uid || !auth?.currentUser || auth.currentUser.uid !== uid) {
    throw new Error('Sign in again before creating an organization.');
  }
  const name = input.name.trim();
  const slug = input.slug.trim().toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
  if (name.length < 2 || name.length > 100) throw new Error('Organization names must be 2–100 characters.');
  if (!/^[a-z0-9][a-z0-9-]{2,39}$/.test(slug)) throw new Error('Choose a unique handle with 3–40 lowercase letters, numbers or hyphens.');

  const dbRef = database();
  const organizationRef = doc(collection(dbRef, 'organizations'));
  const slugRef = doc(dbRef, 'organizationSlugs', slug);
  await runTransaction(dbRef, async transaction => {
    const existingSlug = await transaction.get(slugRef);
    if (existingSlug.exists()) throw new Error('That organization handle is already in use.');
    transaction.set(organizationRef, {
      name,
      slug,
      type: input.type,
      description: input.description?.trim() || '',
      mission: input.mission?.trim() || '',
      website: input.website?.trim() || '',
      county: input.county?.trim() || '',
      town: input.town?.trim() || '',
      area: input.area?.trim() || '',
      ownerUid: uid,
      visibility: 'private',
      status: 'draft',
      verificationStatus: 'unverified',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    transaction.set(doc(organizationRef, 'members', uid), {
      uid,
      role: 'owner',
      status: 'active',
      createdAt: serverTimestamp(),
    });
    transaction.set(slugRef, {
      organizationId: organizationRef.id,
      createdAt: serverTimestamp(),
    });
  });
  await updateDoc(organizationRef, {
    status: 'active',
    visibility: 'public',
    updatedAt: serverTimestamp(),
  });
  return organizationRef.id;
}

export async function updateOrganizationProfile(
  uid: string,
  organizationId: string,
  updates: Partial<Pick<PulseOrganization, 'name' | 'description' | 'mission' | 'website' | 'county' | 'town' | 'area' | 'logoURL' | 'coverURL' | 'visibility'>>,
): Promise<void> {
  if (!uid || !auth?.currentUser || auth.currentUser.uid !== uid) {
    throw new Error('Sign in again before updating this organization.');
  }
  await updateDoc(doc(database(), 'organizations', organizationId), {
    ...updates,
    updatedAt: serverTimestamp(),
  });
}

export async function followOrganization(uid: string, organizationId: string): Promise<void> {
  if (!uid || !auth?.currentUser || auth.currentUser.uid !== uid) {
    throw new Error('Sign in again before following an organization.');
  }
  await setDoc(doc(database(), 'organizations', organizationId, 'followers', uid), {
    uid,
    createdAt: serverTimestamp(),
  });
}

export async function unfollowOrganization(uid: string, organizationId: string): Promise<void> {
  if (!uid || !auth?.currentUser || auth.currentUser.uid !== uid) {
    throw new Error('Sign in again before unfollowing an organization.');
  }
  await deleteDoc(doc(database(), 'organizations', organizationId, 'followers', uid));
}

export function watchOrganizationFollowState(
  uid: string,
  organizationId: string,
  callback: (following: boolean) => void,
  onError?: (error: Error) => void,
): Unsubscribe {
  return onSnapshot(
    doc(database(), 'organizations', organizationId, 'followers', uid),
    snapshot => callback(snapshot.exists()),
    error => onError?.(error),
  );
}

export function watchFollowing(
  uid: string,
  callback: (uids: string[]) => void,
  onError?: (error: Error) => void,
): Unsubscribe {
  const q = query(
    collection(database(), 'followRelationships'),
    where('followerUid', '==', uid),
  );

  return onSnapshot(
    q,
    snapshot => callback(snapshot.docs.map(item => String(item.data().followingUid))),
    error => onError?.(error),
  );
}

export function watchFollowers(
  uid: string,
  callback: (uids: string[]) => void,
  onError?: (error: Error) => void,
): Unsubscribe {
  const q = query(
    collection(database(), 'followRelationships'),
    where('followingUid', '==', uid),
  );

  return onSnapshot(
    q,
    snapshot => callback(snapshot.docs.map(item => String(item.data().followerUid))),
    error => onError?.(error),
  );
}

export function watchBlockedMembers(
  uid: string,
  callback: (blockedUids: string[]) => void,
  onError?: (error: Error) => void,
): Unsubscribe {
  return onSnapshot(
    collection(database(), 'users', uid, 'blockedUsers'),
    snapshot => callback(snapshot.docs.map(item => item.id)),
    error => onError?.(error),
  );
}

export async function blockMember(uid: string, targetUid: string): Promise<void> {
  if (!uid || !targetUid || uid === targetUid) {
    throw new Error('Choose another member to block.');
  }
  await setDoc(doc(database(), 'users', uid, 'blockedUsers', targetUid), {
    blockedUid: targetUid,
    createdAt: serverTimestamp(),
  });
}

export async function unblockMember(uid: string, targetUid: string): Promise<void> {
  if (!uid || !targetUid || uid === targetUid) return;
  await deleteDoc(doc(database(), 'users', uid, 'blockedUsers', targetUid));
}

export async function followMember(
  currentUid: string,
  targetUid: string,
): Promise<void> {
  if (!currentUid || !targetUid || currentUid === targetUid) {
    throw new Error('Choose another PULSE member to follow.');
  }

  const dbRef = database();
  const relationshipRef = doc(
    dbRef,
    'followRelationships',
    `${currentUid}_${targetUid}`,
  );

  // A repeated follow is a no-op: it must not generate duplicate activity.
  const existingRelationship = await getDoc(relationshipRef);
  if (existingRelationship.exists()) return;

  const target = await getDoc(doc(dbRef, 'publicProfiles', targetUid));
  if (!target.exists() || target.data().discoverable !== true) {
    throw new Error('This member is not currently available to follow.');
  }

  // Persist the social action independently: a recipient's notification
  // preference must never prevent another member from following them.
  await setDoc(relationshipRef, {
    followerUid: currentUid,
    followingUid: targetUid,
    createdAt: serverTimestamp(),
  });

  // One stable notification ID prevents duplicate follow alerts. Rules also
  // check the recipient's private notification preferences before accepting it.
  const relationshipId = `${currentUid}_${targetUid}`;
  const notificationRef = doc(dbRef, 'notifications', `${relationshipId}_follow`);
  try {
    await setDoc(notificationRef, {
      recipientUid: targetUid,
      actorUid: currentUid,
      type: 'follow',
      relationshipId,
      createdAt: serverTimestamp(),
      readAt: null,
    });
  } catch {
    // A disabled notification or temporary Activity write failure does not
    // roll back the already-saved follow relationship.
  }
}

export async function unfollowMember(
  currentUid: string,
  targetUid: string,
): Promise<void> {
  if (!currentUid || !targetUid || currentUid === targetUid) {
    throw new Error('This following relationship could not be verified.');
  }

  await deleteDoc(
    doc(database(), 'followRelationships', `${currentUid}_${targetUid}`),
  );
}

export async function updateOwnProfile(
  uid: string,
  values: {
    displayName: string;
    username: string;
    bio: string;
    location?: string;
  },
): Promise<void> {
  const displayName = values.displayName.trim();
  const username = values.username.trim().replace(/^@/, '').toLowerCase();
  const bio = values.bio.trim();
  const location = (values.location ?? '').trim();

  if (location.length > 80) {
    throw new Error('Location cannot exceed 80 characters.');
  }

  if (displayName.length < 2 || displayName.length > 60) {
    throw new Error('Display name must contain 2–60 characters.');
  }

  if (!/^[a-z0-9._]{3,30}$/.test(username)) {
    throw new Error('Username must be 3–30 characters using letters, numbers, dots or underscores.');
  }

  if (bio.length > 160) {
    throw new Error('Your bio cannot exceed 160 characters.');
  }

  const dbRef = database();

  await updateDoc(doc(dbRef, 'publicProfiles', uid), {
    displayName,
    username,
    bio,
    location,
    updatedAt: serverTimestamp(),
  });

  await setDoc(
    doc(dbRef, 'users', uid),
    { displayName, username, updatedAt: serverTimestamp() },
    { merge: true },
  );
}

export type PulseConversation = {
  id: string;
  participants: string[];
  type: 'direct';
  createdAt?: unknown;
  updatedAt?: unknown;
};

export type PulseMessageReply = {
  messageId: string;
  senderId: string;
  senderName: string;
  text: string;
  type: 'text' | 'image' | 'video' | 'document';
  attachmentName?: string;
};

export type PulseMessage = {
  id: string;
  senderId: string;
  text: string;
  type: 'text' | 'image' | 'video' | 'document';
  attachmentURL?: string;
  attachmentName?: string;
  attachmentPath?: string;
  attachmentContentType?: string;
  attachmentSize?: number;
  replyTo?: PulseMessageReply;
  createdAt?: unknown;
};

export type PulseReaction = {
  uid: string;
  emoji: string;
  updatedAt?: unknown;
};

export type PulseReadReceipt = {
  uid: string;
  lastReadAt?: unknown;
  updatedAt?: unknown;
};

export type PulsePost = {
  id: string;
  ownerUid: string;
  authorName: string;
  authorUsername: string;
  authorPhotoURL?: string;
  caption: string;
  postType: 'text' | 'image' | 'video' | 'poll' | 'event' | 'live';
  pollOptions?: string[];
  pollEndsAt?: unknown;
  eventDate?: unknown;
  eventLocation?: string;
  mediaURL?: string;
  mediaPath?: string;
  mediaType?: string;
  mediaItems?: Array<{ url: string; path: string; type: string }>;
  quotedPostId?: string;
  quotedOwnerUid?: string;
  quotedAuthorName?: string;
  quotedAuthorUsername?: string;
  quotedCaption?: string;
  createdAt?: unknown;
  repostedAt?: unknown;
  expiresAt?: unknown;
  cardStyle?: 'default' | 'gradient-blue' | 'community-alert' | 'emerald-glow';
  locationTag?: string;
  taggedMemberUids?: string[];
  liveProvider?: 'cloudflare' | 'youtube';
  liveInputUid?: string;
  liveVideoId?: string;
  liveEmbedUrl?: string;
  liveStatus?: 'live' | 'ended';
  endedAt?: unknown;
  organizationId?: string;
  publisherType?: 'organization';
  publishedByUid?: string;
};




export type PulseScheduledPost = {
  id: string;
  ownerUid: string;
  authorName: string;
  authorUsername: string;
  authorPhotoURL: string;
  caption: string;
  postType: 'text' | 'image' | 'video';
  mediaURL?: string;
  mediaPath?: string;
  mediaType?: string;
  scheduleAt: Timestamp;
  status: 'scheduled' | 'publishing' | 'published' | 'failed' | 'cancelled';
  taggedMemberUids?: string[];
  createdAt?: unknown;
  updatedAt?: unknown;
  publishedAt?: unknown;
  postId?: string;
  failureCode?: string;
};

export async function scheduleTextPost(
  uid: string,
  author: { displayName: string; username: string; photoURL?: string },
  caption: string,
  scheduleAt: Date,
  taggedMembers: PulseTaggedMember[] = [],
): Promise<string> {
  if (!uid || !auth?.currentUser || auth.currentUser.uid !== uid) {
    throw new Error('Sign in again before scheduling a post.');
  }
  const text = caption.trim();
  const normalizedTags = normalizeTaggedMembers(uid, taggedMembers);
  if (!text || text.length > 2200) throw new Error('Scheduled text posts must contain 1–2,200 characters.');
  if (!(scheduleAt instanceof Date) || !Number.isFinite(scheduleAt.getTime())) {
    throw new Error('Choose a valid publication date and time.');
  }
  const now = Date.now();
  if (scheduleAt.getTime() < now + 5 * 60 * 1000) {
    throw new Error('Schedule a post at least five minutes in the future.');
  }
  if (scheduleAt.getTime() > now + 90 * 24 * 60 * 60 * 1000) {
    throw new Error('Posts can be scheduled up to 90 days ahead.');
  }
  const created = await addDoc(collection(database(), 'scheduledPosts'), {
    ownerUid: uid,
    authorName: (author.displayName || 'PULSE member').slice(0, 80),
    authorUsername: (author.username || '').slice(0, 30),
    authorPhotoURL: (author.photoURL || '').slice(0, 2048),
    caption: text,
    postType: 'text',
    ...(normalizedTags.length ? { taggedMemberUids: normalizedTags.map(member => member.uid) } : {}),
    scheduleAt: Timestamp.fromDate(scheduleAt),
    status: 'scheduled',
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });
  return created.id;
}

export async function scheduleMediaPost(
  uid: string,
  author: { displayName: string; username: string; photoURL?: string },
  caption: string,
  file: File,
  scheduleAt: Date,
  taggedMembers: PulseTaggedMember[] = [],
  onProgress?: (percentage: number) => void,
): Promise<string> {
  if (!uid || !auth?.currentUser || auth.currentUser.uid !== uid) {
    throw new Error('Sign in again before scheduling a post.');
  }
  const text = caption.trim();
  const normalizedTags = normalizeTaggedMembers(uid, taggedMembers);
  if (text.length > 2200) throw new Error('Captions must be 2,200 characters or fewer.');
  if (!(scheduleAt instanceof Date) || !Number.isFinite(scheduleAt.getTime())) throw new Error('Choose a valid publication date and time.');
  const now = Date.now();
  if (scheduleAt.getTime() < now + 5 * 60 * 1000) throw new Error('Schedule a post at least five minutes in the future.');
  if (scheduleAt.getTime() > now + 90 * 24 * 60 * 60 * 1000) throw new Error('Posts can be scheduled up to 90 days ahead.');
  const contentType = publicMediaContentType(file);
  const postType = contentType.startsWith('image/') ? 'image' : contentType.startsWith('video/') ? 'video' : null;
  if (!postType) throw new Error('Scheduled media posts support JPG, PNG, WebP, GIF, MP4, MOV and WebM files.');
  if (postType === 'image' && file.size > 20 * 1024 * 1024) throw new Error('Images must be 20 MB or smaller.');
  if (postType === 'video' && file.size > 95 * 1024 * 1024) throw new Error('Videos must be 95 MB or smaller.');
  const uploaded = await uploadPublicMedia(uid, file, 'postMedia', onProgress);
  if (!uploaded.path.startsWith('postMedia/' + uid + '/')) {
    await deletePublicMedia(uploaded.path).catch(() => undefined);
    throw new Error('The uploaded media path did not belong to your account.');
  }
  try {
    const created = await addDoc(collection(database(), 'scheduledPosts'), {
      ownerUid: uid,
      authorName: (author.displayName || 'PULSE member').slice(0, 80),
      authorUsername: (author.username || '').slice(0, 30),
      authorPhotoURL: (author.photoURL || '').slice(0, 2048),
      caption: text,
      postType,
      mediaURL: uploaded.url,
      mediaPath: uploaded.path,
      mediaType: contentType,
      ...(normalizedTags.length ? { taggedMemberUids: normalizedTags.map(member => member.uid) } : {}),
      scheduleAt: Timestamp.fromDate(scheduleAt),
      status: 'scheduled',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return created.id;
  } catch (error) {
    await deletePublicMedia(uploaded.path).catch(() => undefined);
    throw error;
  }
}
export function watchScheduledPosts(
  uid: string,
  callback: (items: PulseScheduledPost[]) => void,
  onError?: (error: Error) => void,
): Unsubscribe {
  if (!uid) return () => undefined;
  const q = query(
    collection(database(), 'scheduledPosts'),
    where('ownerUid', '==', uid),
    where('status', 'in', ['scheduled', 'failed', 'published', 'cancelled']),
    orderBy('scheduleAt', 'asc'),
    limit(50),
  );
  return onSnapshot(q, snapshot => {
    callback(snapshot.docs.map(item => ({ id: item.id, ...item.data() }) as unknown as PulseScheduledPost));
  }, error => onError?.(error));
}

export async function cancelScheduledPost(uid: string, scheduledPostId: string): Promise<void> {
  if (!uid || !auth?.currentUser || auth.currentUser.uid !== uid) {
    throw new Error('Sign in again before cancelling a scheduled post.');
  }
  const reference = doc(database(), 'scheduledPosts', scheduledPostId);
  const mediaPath = await runTransaction(database(), async transaction => {
    const snapshot = await transaction.get(reference);
    if (!snapshot.exists() || snapshot.data().ownerUid !== uid) {
      throw new Error('This scheduled post is not available in your account.');
    }
    if (snapshot.data().status !== 'scheduled') {
      throw new Error('Only posts that are still scheduled can be cancelled.');
    }
    transaction.update(reference, { status: 'cancelled', updatedAt: serverTimestamp() });
    return typeof snapshot.data().mediaPath === 'string' ? snapshot.data().mediaPath : null;
  });
  if (mediaPath) await deletePublicMedia(mediaPath).catch(error => {
    console.warn('[PULSE scheduler] Cancelled media cleanup failed.', error);
  });
}

export type PulseCreateDraft = {
  caption: string;
  mode: 'post' | 'story' | 'video' | 'poll' | 'event' | 'live';
  temporary: boolean;
  pollOptions: string[];
  pollDurationHours: number;
  eventDate: string;
  eventLocation: string;
  cardStyle: 'default' | 'gradient-blue' | 'community-alert' | 'emerald-glow';
  locationTag: string;
  taggedMembers: PulseTaggedMember[];
};

const CREATE_DRAFT_MODES = ['post', 'story', 'video', 'poll', 'event', 'live'] as const;
const CREATE_DRAFT_CARD_STYLES = ['default', 'gradient-blue', 'community-alert', 'emerald-glow'] as const;

function assertCreateDraftOwner(uid: string): void {
  if (!uid || !auth?.currentUser || auth.currentUser.uid !== uid) {
    throw new Error('Sign in again before accessing your cloud draft.');
  }
}

function normalizeCreateDraft(value: Partial<PulseCreateDraft>): PulseCreateDraft {
  const caption = typeof value.caption === 'string' ? value.caption.slice(0, 2200) : '';
  const mode = CREATE_DRAFT_MODES.includes(value.mode as typeof CREATE_DRAFT_MODES[number])
    ? value.mode as PulseCreateDraft['mode'] : 'post';
  const pollOptions = Array.isArray(value.pollOptions)
    ? value.pollOptions.slice(0, 4).map(option => typeof option === 'string' ? option.slice(0, 80) : '')
    : ['', '', '', ''];
  const cardStyle = CREATE_DRAFT_CARD_STYLES.includes(value.cardStyle as typeof CREATE_DRAFT_CARD_STYLES[number])
    ? value.cardStyle as PulseCreateDraft['cardStyle'] : 'default';
  return {
    caption,
    mode,
    temporary: value.temporary === true,
    pollOptions,
    pollDurationHours: [1, 24, 72, 168].includes(Number(value.pollDurationHours))
      ? Number(value.pollDurationHours) : 24,
    eventDate: typeof value.eventDate === 'string' ? value.eventDate.slice(0, 32) : '',
    eventLocation: typeof value.eventLocation === 'string' ? value.eventLocation.slice(0, 120) : '',
    cardStyle,
    locationTag: typeof value.locationTag === 'string' ? value.locationTag.slice(0, 120) : '',
    taggedMembers: Array.isArray(value.taggedMembers) ? value.taggedMembers.slice(0, 10).filter(item => item && typeof item.uid === 'string' && typeof item.username === 'string' && typeof item.displayName === 'string').map(item => ({ uid: item.uid.slice(0, 128), username: item.username.slice(0, 30), displayName: item.displayName.slice(0, 80) })) : [],
  };
}

/** Cloud-backed Create metadata. Browser File objects are deliberately never serialized. */
export async function loadCreateDraft(uid: string): Promise<PulseCreateDraft | null> {
  assertCreateDraftOwner(uid);
  const snapshot = await getDoc(doc(database(), 'users', uid, 'createDrafts', 'current'));
  if (!snapshot.exists()) return null;
  const data = snapshot.data();
  if (data.ownerUid !== uid) throw new Error('This draft does not belong to your account.');
  return normalizeCreateDraft(data as Partial<PulseCreateDraft>);
}

export async function saveCreateDraft(uid: string, value: Partial<PulseCreateDraft>): Promise<void> {
  assertCreateDraftOwner(uid);
  const draft = normalizeCreateDraft(value);
  await setDoc(doc(database(), 'users', uid, 'createDrafts', 'current'), {
    ...draft,
    ownerUid: uid,
    updatedAt: serverTimestamp(),
  }, { merge: true });
}

export async function deleteCreateDraft(uid: string): Promise<void> {
  assertCreateDraftOwner(uid);
  await deleteDoc(doc(database(), 'users', uid, 'createDrafts', 'current'));
}

export type PulseNote = {
  uid: string;
  text: string;
  createdAt?: unknown;
  expiresAt?: unknown;
};

export function watchPulseNote(
  uid: string,
  callback: (note: PulseNote | null) => void,
  onError?: (error: Error) => void,
): Unsubscribe {
  return onSnapshot(
    doc(database(), 'publicProfiles', uid, 'pulseNotes', 'current'),
    snapshot => callback(snapshot.exists() ? snapshot.data() as PulseNote : null),
    error => onError?.(error),
  );
}

export async function savePulseNote(uid: string, text: string): Promise<void> {
  if (!uid || !auth?.currentUser || auth.currentUser.uid !== uid) {
    throw new Error('Sign in again before updating your Note.');
  }
  const value = text.trim();
  if (!value || value.length > 60) {
    throw new Error('A Pulse Note must contain between 1 and 60 characters.');
  }
  await setDoc(doc(database(), 'publicProfiles', uid, 'pulseNotes', 'current'), {
    uid,
    text: value,
    createdAt: serverTimestamp(),
    expiresAt: Timestamp.fromDate(new Date(Date.now() + 24 * 60 * 60 * 1000)),
  });
}

export async function deletePulseNote(uid: string): Promise<void> {
  if (!uid || !auth?.currentUser || auth.currentUser.uid !== uid) {
    throw new Error('Sign in again before removing your Note.');
  }
  await deleteDoc(doc(database(), 'publicProfiles', uid, 'pulseNotes', 'current'));
}

export async function fetchViewedStoryIds(uid: string): Promise<string[]> {
  if (!uid || !auth?.currentUser || auth.currentUser.uid !== uid) return [];
  const snapshot = await getDocs(collection(database(), 'users', uid, 'storyViews'));
  return snapshot.docs.map(item => item.id);
}

export async function markStoryViewed(uid: string, storyId: string): Promise<void> {
  if (!uid || !storyId || !auth?.currentUser || auth.currentUser.uid !== uid) return;
  await setDoc(doc(database(), 'users', uid, 'storyViews', storyId), {
    storyId,
    viewedAt: serverTimestamp(),
  });
}

function database() {
  if (!db) {
    throw new Error('PULSE database is not configured. Check your Firebase environment variables.');
  }
  return db;
}

/**
 * Public social media is uploaded directly to Cloudinary using a short-lived
 * server-generated signature. The Pages Function validates Firebase ID
 * tokens and never exposes the Cloudinary API secret to the browser.
 */
function publicMediaContentType(file: File): string {
  const reported = file.type.trim().toLowerCase();
  if (reported && reported !== 'application/octet-stream') return reported;
  const extension = file.name.split('.').pop()?.toLowerCase() ?? '';
  const byExtension: Record<string, string> = {
    jpg: 'image/jpeg',
    jpeg: 'image/jpeg',
    png: 'image/png',
    webp: 'image/webp',
    gif: 'image/gif',
    mp4: 'video/mp4',
    m4v: 'video/mp4',
    mov: 'video/quicktime',
    webm: 'video/webm',
  };
  return byExtension[extension] ?? reported;
}

async function uploadPublicMedia(
  uid: string,
  file: File,
  category: 'postMedia' | 'profilePhotos' | 'profileCovers',
  onProgress?: (percentage: number) => void,
): Promise<{ url: string; path: string }> {
  const currentUser = auth?.currentUser;
  if (!currentUser || currentUser.uid !== uid) {
    throw new Error('Sign in again before uploading media.');
  }

  const contentType = publicMediaContentType(file);
  if (!contentType) {
    throw new Error('PULSE could not identify this file type. Choose a JPG, PNG, WebP, GIF, MP4, MOV or WebM file.');
  }

  const uploadFile = file.type === contentType
    ? file
    : new File([file], file.name, { type: contentType });

  const token = await currentUser.getIdToken();
  const signingResponse = await fetch('/api/media', {
    method: 'POST',
    headers: {
      Authorization: 'Bearer ' + token,
      'content-type': 'application/json',
    },
    body: JSON.stringify({ category, contentType, size: file.size }),
  });
  const signingPayload = await signingResponse.json().catch(() => ({})) as {
    cloudName?: string;
    apiKey?: string;
    timestamp?: number;
    publicId?: string;
    resourceType?: 'image' | 'video';
    signature?: string;
    overwrite?: boolean;
    error?: string;
  };
  if (
    !signingResponse.ok
    || !signingPayload.cloudName
    || !signingPayload.apiKey
    || !signingPayload.timestamp
    || !signingPayload.publicId
    || !signingPayload.signature
    || !signingPayload.resourceType
  ) {
    throw new Error(signingPayload.error || 'PULSE could not prepare a secure media upload.');
  }

  const cloudName = signingPayload.cloudName;
  const apiKey = signingPayload.apiKey;
  const timestamp = signingPayload.timestamp;
  const publicId = signingPayload.publicId;
  const resourceType = signingPayload.resourceType;
  const signature = signingPayload.signature;
  const overwrite = signingPayload.overwrite ?? false;

  const form = new FormData();
  form.append('file', uploadFile);
  form.append('api_key', apiKey);
  form.append('timestamp', String(timestamp));
  form.append('public_id', publicId);
  form.append('overwrite', String(overwrite));
  form.append('signature', signature);

  const uploaded = await new Promise<{ url: string; path: string }>((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    const endpoint = 'https://api.cloudinary.com/v1_1/'
      + encodeURIComponent(cloudName)
      + '/' + resourceType + '/upload';
    xhr.open('POST', endpoint);
    xhr.upload.onprogress = event => {
      if (event.lengthComputable) onProgress?.(Math.round(event.loaded / event.total * 100));
    };
    xhr.onerror = () => reject(new Error('Cloudinary upload failed. Check your connection and try again.'));
    xhr.onload = () => {
      let payload: {
        secure_url?: string;
        public_id?: string;
        resource_type?: string;
        error?: { message?: string };
      } = {};
      try { payload = JSON.parse(xhr.responseText); } catch { /* Use the fallback below. */ }
      const secureUrl = payload.secure_url;
      const uploadedPublicId = payload.public_id;
      if (
        xhr.status < 200
        || xhr.status >= 300
        || typeof secureUrl !== 'string'
        || typeof uploadedPublicId !== 'string'
        || uploadedPublicId !== publicId
        || payload.resource_type !== resourceType
      ) {
        reject(new Error(payload.error?.message || 'Cloudinary could not complete the media upload.'));
        return;
      }
      resolve({
        url: secureUrl,
        path: uploadedPublicId,
      });
    };
    xhr.send(form);
  });

  onProgress?.(100);
  return uploaded;
}

async function deletePublicMedia(path: string | null | undefined): Promise<void> {
  if (!path) return;
  const currentUser = auth?.currentUser;
  if (!currentUser) throw new Error('Sign in again before removing media.');
  const token = await currentUser.getIdToken();
  const response = await fetch('/api/media', {
    method: 'DELETE',
    headers: {
      Authorization: 'Bearer ' + token,
      'content-type': 'application/json',
    },
    body: JSON.stringify({ path }),
  });
  if (!response.ok) {
    const payload = await response.json().catch(() => ({})) as { error?: string };
    throw new Error(payload.error || 'Cloudinary could not remove this media file.');
  }
}

/**
 * Publishes a real Firebase user's profile.
 * Existing privacy settings and profile information are preserved.
 */
export async function publishUserProfile(user: User): Promise<void> {
  const profileRef = doc(database(), 'publicProfiles', user.uid);
  const existing = await getDoc(profileRef);
  const previous = existing.data();

  const displayName = (
    user.displayName ||
    previous?.displayName ||
    'PULSE member'
  ).trim();

  const username = (
    previous?.username ||
    user.email?.split('@')[0] ||
    user.uid.slice(0, 10)
  ).trim().replace(/^@/, '').toLowerCase();

  await setDoc(profileRef, {
    uid: user.uid,
    displayName,
    username,
    photoURL: user.photoURL ?? previous?.photoURL ?? null,
    bio: previous?.bio ?? '',
    discoverable:
      typeof previous?.discoverable === 'boolean'
        ? previous.discoverable
        : true,
    ...(existing.exists()
      ? {}
      : { createdAt: serverTimestamp() }),
    updatedAt: serverTimestamp(),
  }, { merge: true });

  await setDoc(doc(database(), 'users', user.uid), {
    displayName,
    username,
    email: user.email ?? null,
    updatedAt: serverTimestamp(),
  }, { merge: true });
}

export function watchOwnProfile(
  uid: string,
  onProfile: (profile: PublicProfile | null) => void,
  onError?: (error: Error) => void,
): Unsubscribe {
  return onSnapshot(
    doc(database(), 'publicProfiles', uid),
    snapshot => {
      onProfile(
        snapshot.exists()
          ? snapshot.data() as PublicProfile
          : null,
      );
    },
    error => onError?.(error),
  );
}

export function watchProfile(
  uid: string,
  onProfile: (profile: PublicProfile | null) => void,
  onError?: (error: Error) => void,
): Unsubscribe {
  return onSnapshot(
    doc(database(), 'publicProfiles', uid),
    snapshot => {
      onProfile(
        snapshot.exists()
          ? snapshot.data() as PublicProfile
          : null,
      );
    },
    error => onError?.(error),
  );
}

export type PulsePrivacyPreferences = {
  allowDirectMessages: boolean;
  readReceipts: boolean;
};

export type PulseNotificationPreferences = {
  likes: boolean;
  comments: boolean;
  follows: boolean;
  mentions: boolean;
  reposts: boolean;
};

export const DEFAULT_PRIVACY_PREFERENCES: PulsePrivacyPreferences = {
  allowDirectMessages: true,
  readReceipts: true,
};

export const DEFAULT_NOTIFICATION_PREFERENCES: PulseNotificationPreferences = {
  likes: true,
  comments: true,
  follows: true,
  mentions: true,
  reposts: true,
};

export function watchPrivacyPreferences(
  uid: string,
  onPreferences: (preferences: PulsePrivacyPreferences) => void,
  onError?: (error: Error) => void,
): Unsubscribe {
  return onSnapshot(
    doc(database(), 'users', uid, 'settings', 'privacy'),
    snapshot => onPreferences({
      ...DEFAULT_PRIVACY_PREFERENCES,
      ...(snapshot.exists() ? snapshot.data() : {}),
    } as PulsePrivacyPreferences),
    error => onError?.(error),
  );
}

export function watchNotificationPreferences(
  uid: string,
  onPreferences: (preferences: PulseNotificationPreferences) => void,
  onError?: (error: Error) => void,
): Unsubscribe {
  return onSnapshot(
    doc(database(), 'users', uid, 'settings', 'notifications'),
    snapshot => onPreferences({
      ...DEFAULT_NOTIFICATION_PREFERENCES,
      ...(snapshot.exists() ? snapshot.data() : {}),
    } as PulseNotificationPreferences),
    error => onError?.(error),
  );
}

export async function updatePrivacyPreferences(
  uid: string,
  preferences: Partial<PulsePrivacyPreferences>,
): Promise<void> {
  if (!uid) throw new Error('Sign in before changing privacy settings.');
  const dbRef = database();
  await setDoc(doc(dbRef, 'users', uid, 'settings', 'privacy'), {
    ...preferences,
    updatedAt: serverTimestamp(),
  }, { merge: true });

  // Turning read receipts off also removes previously shared read positions.
  if (preferences.readReceipts === false) {
    const conversations = await getDocs(query(
      collection(dbRef, 'conversations'),
      where('participants', 'array-contains', uid),
    ));
    for (let offset = 0; offset < conversations.docs.length; offset += 450) {
      const batch = writeBatch(dbRef);
      conversations.docs.slice(offset, offset + 450).forEach(conversation => {
        batch.delete(doc(dbRef, 'conversations', conversation.id, 'readReceipts', uid));
      });
      await batch.commit();
    }
  }
}

export async function updateNotificationPreferences(
  uid: string,
  preferences: Partial<PulseNotificationPreferences>,
): Promise<void> {
  if (!uid) throw new Error('Sign in before changing notification settings.');
  await setDoc(doc(database(), 'users', uid, 'settings', 'notifications'), {
    ...preferences,
    updatedAt: serverTimestamp(),
  }, { merge: true });
}

export async function setDiscoverability(
  uid: string,
  discoverable: boolean,
): Promise<void> {
  await updateDoc(doc(database(), 'publicProfiles', uid), {
    discoverable,
    updatedAt: serverTimestamp(),
  });
}

export async function fetchDiscoverablePeoplePage(
  currentUid: string,
  cursorId?: string | null,
  pageSize = 50,
): Promise<{ items: PublicProfile[]; nextCursorId: string | null; hasMore: boolean }> {
  if (!currentUid) return { items: [], nextCursorId: null, hasMore: false };

  const dbRef = database();
  const safePageSize = Math.max(1, Math.min(100, Math.floor(pageSize)));
  const cursorSnapshot = cursorId
    ? await getDoc(doc(dbRef, 'publicProfiles', cursorId))
    : null;

  if (cursorId && !cursorSnapshot?.exists()) {
    return { items: [], nextCursorId: null, hasMore: false };
  }

  const peopleQuery = cursorSnapshot
    ? query(
        collection(dbRef, 'publicProfiles'),
        where('discoverable', '==', true),
        startAfter(cursorSnapshot),
        limit(safePageSize + 1),
      )
    : query(
        collection(dbRef, 'publicProfiles'),
        where('discoverable', '==', true),
        limit(safePageSize + 1),
      );

  const snapshot = await getDocs(peopleQuery);
  const pageDocs = snapshot.docs.slice(0, safePageSize);
  return {
    items: pageDocs
      .map(item => item.data() as PublicProfile)
      .filter(person => person.uid !== currentUid),
    nextCursorId: pageDocs.length ? pageDocs[pageDocs.length - 1].id : null,
    hasMore: snapshot.docs.length > safePageSize,
  };
}

export function watchDiscoverablePeople(
  currentUid: string,
  onPeople: (people: PublicProfile[]) => void,
  onError?: (error: Error) => void,
): Unsubscribe {
  const peopleQuery = query(
    collection(database(), 'publicProfiles'),
    where('discoverable', '==', true),
  );

  return onSnapshot(
    peopleQuery,
    snapshot => {
      const people = snapshot.docs
        .map(item => item.data() as PublicProfile)
        .filter(person => person.uid !== currentUid)
        .sort((a, b) => a.displayName.localeCompare(b.displayName));

      onPeople(people);
    },
    error => onError?.(error),
  );
}

export function watchConversations(
  uid: string,
  onConversations: (items: PulseConversation[]) => void,
  onError?: (error: Error) => void,
): Unsubscribe {
  const conversationsQuery = query(
    collection(database(), 'conversations'),
    where('participants', 'array-contains', uid),
  );

  return onSnapshot(
    conversationsQuery,
    snapshot => {
      const items = snapshot.docs.map(item => ({
        id: item.id,
        ...item.data(),
      }) as PulseConversation);

      items.sort((a, b) => {
        const time = (value: unknown) => {
          if (value && typeof value === 'object' && 'toMillis' in value) {
            const timestamp = value as { toMillis?: () => number };
            return typeof timestamp.toMillis === 'function'
              ? timestamp.toMillis()
              : 0;
          }
          return 0;
        };

        return time(b.updatedAt) - time(a.updatedAt);
      });

      onConversations(items);
    },
    error => onError?.(error),
  );
}

export function watchMessages(
  conversationId: string,
  onMessages: (items: PulseMessage[]) => void,
  onError?: (error: Error) => void,
): Unsubscribe {
  const messagesQuery = query(
    collection(database(), 'conversations', conversationId, 'messages'),
    orderBy('createdAt', 'asc'),
  );

  return onSnapshot(
    messagesQuery,
    snapshot => {
      onMessages(snapshot.docs.map(item => ({
        id: item.id,
        ...item.data(),
      }) as PulseMessage));
    },
    error => onError?.(error),
  );
}

/**
 * Watches real reactions for one message.
 * Each participant has one document, keyed by their authenticated UID.
 */
export function watchMessageReactions(
  conversationId: string,
  messageId: string,
  onReactions: (items: PulseReaction[]) => void,
  onError?: (error: Error) => void,
): Unsubscribe {
  const reactionsRef = collection(
    database(),
    'conversations',
    conversationId,
    'messages',
    messageId,
    'reactions',
  );

  return onSnapshot(
    reactionsRef,
    snapshot => {
      onReactions(snapshot.docs.map(item => ({
        uid: item.id,
        ...item.data(),
      }) as PulseReaction));
    },
    error => onError?.(error),
  );
}

/**
 * Adds, changes or removes the signed-in member's reaction.
 * Passing null removes that member's reaction.
 */
export async function setMessageReaction(
  uid: string,
  conversationId: string,
  messageId: string,
  emoji: string | null,
): Promise<void> {
  const allowed = ['👍', '❤️', '😂', '😮', '😢', '🙏'];

  if (!uid || !conversationId || !messageId) {
    throw new Error('A conversation and message are required.');
  }

  if (emoji !== null && !allowed.includes(emoji)) {
    throw new Error('That reaction is not supported.');
  }

  const reactionRef = doc(
    database(),
    'conversations',
    conversationId,
    'messages',
    messageId,
    'reactions',
    uid,
  );

  if (emoji === null) {
    await deleteDoc(reactionRef);
    return;
  }

  await setDoc(reactionRef, {
    uid,
    emoji,
    updatedAt: serverTimestamp(),
  });
}

/**
 * Reuses an existing direct conversation.
 * It creates a document only when one does not already exist.
 */

/**
 * Watches the latest real message in a conversation.
 * Firestore rules restrict this read to conversation participants.
 */
export function watchLatestMessage(
  conversationId: string,
  onMessage: (message: PulseMessage | null) => void,
  onError?: (error: Error) => void,
): Unsubscribe {
  const latestQuery = query(
    collection(database(), 'conversations', conversationId, 'messages'),
    orderBy('createdAt', 'desc'),
    limit(1),
  );

  return onSnapshot(
    latestQuery,
    snapshot => {
      const latest = snapshot.docs[0];
      onMessage(
        latest
          ? ({ id: latest.id, ...latest.data() } as PulseMessage)
          : null,
      );
    },
    error => onError?.(error),
  );
}


export type PulseConversationAppearance = {
  theme: 'midnight' | 'ocean' | 'light' | 'pulse-blue' | 'amoled';
  background: 'plain' | 'gradient' | 'dots';
  fontSize: 'small' | 'medium' | 'large';
  bubbleStyle: 'rounded' | 'soft' | 'square' | 'compact' | 'whatsapp' | 'messenger' | 'pill' | 'minimal';
  wallpaperURL?: string | null;
  wallpaperPath?: string | null;
  wallpaperId?: 'none' | 'minimal' | 'doodle' | 'nature-ocean' | 'nature-forest' | 'nature-mountains' | 'nature-sunset' | 'aurora';
  wallpaperMotion?: 'none' | 'aurora' | 'flow';
  sentBubbleColor?: string;
  receivedBubbleColor?: string;
  brightness?: number;
  bubbleOpacity?: number;
};

export type PulseConversationPreference = {
  id: string;
  pinned?: boolean;
  pinnedMessageIds?: string[];
  lastReadAt?: unknown;
  appearance?: PulseConversationAppearance;
  updatedAt?: unknown;
};

/**
 * Private, per-member inbox preferences.
 * These records never modify shared conversation metadata.
 */
export function watchConversationPreferences(
  uid: string,
  onPreferences: (items: Record<string, PulseConversationPreference>) => void,
  onError?: (error: Error) => void,
): Unsubscribe {
  return onSnapshot(
    collection(database(), 'users', uid, 'conversationPreferences'),
    snapshot => {
      const items: Record<string, PulseConversationPreference> = {};
      snapshot.docs.forEach(item => {
        items[item.id] = {
          id: item.id,
          ...item.data(),
        } as PulseConversationPreference;
      });
      onPreferences(items);
    },
    error => onError?.(error),
  );
}

export async function setConversationPinned(
  uid: string,
  conversationId: string,
  pinned: boolean,
): Promise<void> {
  await setDoc(
    doc(database(), 'users', uid, 'conversationPreferences', conversationId),
    { pinned, updatedAt: serverTimestamp() },
    { merge: true },
  );
}

/**
 * Updates the current member's private pinned-message list.
 */
export async function setConversationPinnedMessage(
  uid: string,
  conversationId: string,
  messageId: string,
  pinned: boolean,
): Promise<void> {
  if (!uid || !conversationId || !messageId) {
    throw new Error('A conversation and message are required.');
  }

  const preferenceRef = doc(
    database(),
    'users',
    uid,
    'conversationPreferences',
    conversationId,
  );

  await runTransaction(database(), async transaction => {
    const snapshot = await transaction.get(preferenceRef);
    const stored = snapshot.data()?.pinnedMessageIds;
    const current = Array.isArray(stored)
      ? stored.filter((value): value is string => typeof value === 'string')
      : [];

    const next = pinned
      ? [...new Set([...current, messageId])]
      : current.filter(id => id !== messageId);

    if (next.length > 100) {
      throw new Error('You can pin up to 100 messages in this conversation.');
    }

    transaction.set(
      preferenceRef,
      { pinnedMessageIds: next, updatedAt: serverTimestamp() },
      { merge: true },
    );
  });
}

export async function setConversationAppearance(
  uid: string,
  conversationId: string,
  appearance: PulseConversationAppearance,
): Promise<void> {
  await setDoc(
    doc(database(), 'users', uid, 'conversationPreferences', conversationId),
    { appearance, updatedAt: serverTimestamp() },
    { merge: true },
  );
}

export async function uploadConversationWallpaper(
  uid: string,
  conversationId: string,
  file: File,
): Promise<{ url: string; path: string }> {
  if (!storage) throw new Error('Firebase Storage is not configured.');
  if (!uid || !conversationId) throw new Error('Open a conversation first.');
  if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) {
    throw new Error('Use a JPEG, PNG or WebP image for your wallpaper.');
  }
  if (file.size > 8 * 1024 * 1024) {
    throw new Error('Wallpaper must be smaller than 8 MB.');
  }

  const safeName = file.name.replace(/[^a-zA-Z0-9._-]/g, '_');
  const path = `conversationWallpapers/${uid}/${conversationId}/${Date.now()}-${safeName}`;
  const task = uploadBytesResumable(ref(storage, path), file, { contentType: file.type });

  await new Promise<void>((resolve, reject) => {
    task.on('state_changed', undefined, reject, () => resolve());
  });

  return { url: await getDownloadURL(task.snapshot.ref), path };
}

export async function removeConversationWallpaper(path: string): Promise<void> {
  if (!storage || !path) return;

  try {
    await deleteObject(ref(storage, path));
  } catch (error) {
    if (
      error &&
      typeof error === 'object' &&
      'code' in error &&
      error.code === 'storage/object-not-found'
    ) {
      return;
    }
    throw error;
  }
}

export function watchConversationReadReceipts(
  conversationId: string,
  onReceipts: (items: Record<string, PulseReadReceipt>) => void,
  onError?: (error: Error) => void,
): Unsubscribe {
  return onSnapshot(
    collection(database(), 'conversations', conversationId, 'readReceipts'),
    snapshot => {
      const receipts: Record<string, PulseReadReceipt> = {};
      snapshot.docs.forEach(item => {
        receipts[item.id] = {
          uid: item.id,
          ...item.data(),
        } as PulseReadReceipt;
      });
      onReceipts(receipts);
    },
    error => onError?.(error),
  );
}

export async function markConversationRead(
  uid: string,
  conversationId: string,
): Promise<void> {
  if (!uid || !conversationId) return;

  const privacySnapshot = await getDoc(doc(database(), 'users', uid, 'settings', 'privacy'));
  const readReceiptsEnabled = privacySnapshot.exists()
    ? privacySnapshot.data().readReceipts !== false
    : true;

  const writes: Promise<unknown>[] = [
    setDoc(
      doc(database(), 'users', uid, 'conversationPreferences', conversationId),
      { lastReadAt: serverTimestamp(), updatedAt: serverTimestamp() },
      { merge: true },
    ),
  ];
  if (readReceiptsEnabled) {
    writes.push(setDoc(
      doc(database(), 'conversations', conversationId, 'readReceipts', uid),
      { uid, lastReadAt: serverTimestamp(), updatedAt: serverTimestamp() },
      { merge: true },
    ));
  }
  await Promise.all(writes);
}

export async function startDirectConversation(
  currentUid: string,
  otherUid: string,
): Promise<string> {
  if (!currentUid || !otherUid || currentUid === otherUid) {
    throw new Error('Choose another PULSE member to start a conversation.');
  }

  const participants = [currentUid, otherUid].sort();
  const conversationId = `direct_${participants.join('_')}`;
  const conversationRef = doc(database(), 'conversations', conversationId);

  await runTransaction(database(), async transaction => {
    const existing = await transaction.get(conversationRef);

    if (existing.exists()) {
      const data = existing.data();

      if (
        data.type !== 'direct' ||
        !Array.isArray(data.participants) ||
        !participants.every(uid => data.participants.includes(uid))
      ) {
        throw new Error('This conversation could not be verified.');
      }

      return;
    }

    transaction.set(conversationRef, {
      participants,
      type: 'direct',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  });

  return conversationId;
}

export async function sendTextMessage(
  conversationId: string,
  senderId: string,
  text: string,
  replyTo?: PulseMessageReply,
): Promise<void> {
  const value = text.trim();

  if (!value) return;

  if (value.length > 5000) {
    throw new Error('Messages must be 5,000 characters or fewer.');
  }

  await addDoc(
    collection(database(), 'conversations', conversationId, 'messages'),
    {
      senderId,
      text: value,
      type: 'text',
      ...(replyTo ? { replyTo } : {}),
      createdAt: serverTimestamp(),
    },
  );
}


/**
 * Upload a real conversation attachment and create its message record.
 * Cleans up the Storage object if its message record cannot be created.
 */
export async function uploadConversationAttachment(
  conversationId: string,
  senderId: string,
  file: File,
  onProgress?: (percentage: number) => void,
): Promise<void> {
  if (!conversationId || !senderId) {
    throw new Error('Open a conversation before attaching a file.');
  }
  if (!storage) throw new Error('Firebase Storage is not configured.');

  const extension = file.name.split('.').pop()?.toLowerCase() ?? '';
  const mimeByExtension: Record<string, string> = {
    jpg: 'image/jpeg',
    jpeg: 'image/jpeg',
    png: 'image/png',
    gif: 'image/gif',
    webp: 'image/webp',
    heic: 'image/heic',
    heif: 'image/heif',
    mp4: 'video/mp4',
    mov: 'video/quicktime',
    webm: 'video/webm',
    pdf: 'application/pdf',
    doc: 'application/msword',
    docx: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    xls: 'application/vnd.ms-excel',
    xlsx: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    txt: 'text/plain',
  };

  const reportedType = file.type.trim().toLowerCase();
  const contentType =
    !reportedType || reportedType === 'application/octet-stream'
      ? mimeByExtension[extension] ?? reportedType
      : reportedType;

  const isImage = contentType.startsWith('image/');
  const isVideo = contentType.startsWith('video/');
  const isDocument = [
    'application/pdf',
    'application/msword',
    'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    'application/vnd.ms-excel',
    'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    'text/plain',
  ].includes(contentType);

  if (!isImage && !isVideo && !isDocument) {
    throw new Error('Choose an image, video, PDF, Word, Excel or text document.');
  }

  const maxSize = isVideo ? 50 : 20;
  if (file.size > maxSize * 1024 * 1024) {
    throw new Error(`This file is too large. The limit is ${maxSize} MB.`);
  }
  if (file.size === 0) {
    throw new Error('This file is empty. Choose another file.');
  }

  const safeName =
    file.name.replace(/[^a-zA-Z0-9._-]/g, '_').slice(-100) || 'attachment';
  const path = `conversationAttachments/${conversationId}/${senderId}/${Date.now()}_${safeName}`;
  const fileRef = ref(storage, path);
  const task = uploadBytesResumable(fileRef, file, { contentType });

  await new Promise<void>((resolve, reject) => {
    task.on(
      'state_changed',
      snapshot => {
        const percentage = snapshot.totalBytes
          ? Math.round((snapshot.bytesTransferred / snapshot.totalBytes) * 100)
          : 0;
        onProgress?.(percentage);
      },
      reject,
      resolve,
    );
  });

  try {
    const url = await getDownloadURL(task.snapshot.ref);
    const messageType = isImage ? 'image' : isVideo ? 'video' : 'document';

    await addDoc(
      collection(database(), 'conversations', conversationId, 'messages'),
      {
        senderId,
        text: file.name,
        type: messageType,
        attachmentURL: url,
        attachmentName: file.name,
        attachmentPath: path,
        attachmentContentType: contentType,
        attachmentSize: file.size,
        createdAt: serverTimestamp(),
      },
    );
  } catch (error) {
    // Preserve the original message-creation error if cleanup also fails.
    try {
      await deleteObject(task.snapshot.ref);
    } catch {
      // The upload may already have been removed or Storage may be unavailable.
    }
    throw error;
  }
}

/** Publish a swipeable gallery of 2–10 images as one post. */
export async function publishImageGallery(
  uid: string,
  author: { displayName: string; username: string; photoURL?: string },
  caption: string,
  files: File[],
  expiresAfter24Hours: boolean,
  onProgress?: (percentage: number) => void,
  organization?: Pick<PulseOrganization, 'id' | 'name' | 'slug' | 'logoURL'>,
  taggedMembers: PulseTaggedMember[] = [],
): Promise<void> {
  if (!uid || !auth?.currentUser || auth.currentUser.uid !== uid) throw new Error('Your sign-in session is not ready. Sign in again before publishing.');
  const value = caption.trim();
  const normalizedTags = normalizeTaggedMembers(uid, taggedMembers);
  if (!files || files.length < 2 || files.length > 10) {
    throw new Error('Choose between 2 and 10 photos for a carousel.');
  }
  if (value.length > 2200) throw new Error('Captions must be 2,200 characters or fewer.');
  for (const file of files) {
    if (!publicMediaContentType(file).startsWith('image/')) throw new Error('Carousels support image files only.');
    if (file.size > 20 * 1024 * 1024) throw new Error('Each photo must be 20 MB or smaller.');
  }
  const uploadedItems: Array<{ url: string; path: string; type: string }> = [];
  for (let index = 0; index < files.length; index += 1) {
    const file = files[index];
    const type = publicMediaContentType(file);
    const uploaded = await uploadPublicMedia(uid, file, 'postMedia', percentage => {
      const overall = Math.round(((index + percentage / 100) / files.length) * 100);
      onProgress?.(overall);
    });
    uploadedItems.push({ url: uploaded.url, path: uploaded.path, type });
  }
  const postDocument = {
    ownerUid: uid,
    authorName: organization?.name || author.displayName,
    authorUsername: organization?.slug || author.username,
    authorPhotoURL: organization ? (organization.logoURL || '') : (author.photoURL || ''),
    ...(organization ? {
      organizationId: organization.id,
      publisherType: 'organization' as const,
      publishedByUid: uid,
    } : {}),
    caption: value,
    postType: 'image',
    ...(normalizedTags.length ? { taggedMemberUids: normalizedTags.map(member => member.uid) } : {}),
    mediaItems: uploadedItems,
    createdAt: serverTimestamp(),
    expiresAt: expiresAfter24Hours
      ? Timestamp.fromDate(new Date(Date.now() + 24 * 60 * 60 * 1000))
      : null,
  };
  try {
    const createdPost = await addDoc(collection(database(), 'posts'), postDocument);
    await notifyTaggedMembers(uid, createdPost.id, normalizedTags, value);
  } catch (error) {
    const firebaseError = error as { code?: string };
    const code = typeof firebaseError?.code === 'string' ? firebaseError.code : 'unknown';
    const projectId = database().app.options.projectId || 'unknown';
    const mediaOwnershipMatches = uploadedItems.every(item => item.path.startsWith(`postMedia/${uid}/`));
    console.error('[PULSE gallery publish] Firestore post creation failed', {
      code,
      projectId,
      postType: 'image',
      mediaCount: uploadedItems.length,
      authenticatedUidMatches: auth?.currentUser?.uid === uid,
      mediaOwnershipMatches,
      mediaTypes: [...new Set(uploadedItems.map(item => item.type))],
      fieldNames: Object.keys(postDocument),
    });
    throw new Error(
      `PULSE uploaded all ${uploadedItems.length} photos, but Firestore could not save the gallery (${code}). `
      + `Project: ${projectId}. Media path ownership check: ${mediaOwnershipMatches ? 'passed' : 'failed'}. `
      + 'No gallery post was created. Please send this diagnostic message to support.',
    );
  }
}

/** Publish a real post owned by the signed-in member. */
export async function publishPost(
  uid: string,
  author: { displayName: string; username: string; photoURL?: string },
  caption: string,
  file: File | null,
  expiresAfter24Hours: boolean,
  onProgress?: (percentage: number) => void,
  presentation: { cardStyle?: 'default' | 'gradient-blue' | 'community-alert' | 'emerald-glow'; locationTag?: string; taggedMembers?: PulseTaggedMember[] } = {},
  organization?: Pick<PulseOrganization, 'id' | 'name' | 'slug' | 'logoURL'>,
): Promise<void> {
  if (!uid || !auth?.currentUser || auth.currentUser.uid !== uid) throw new Error('Your sign-in session is not ready. Sign in again before publishing.');
  const value = caption.trim();
  const taggedMembers = normalizeTaggedMembers(uid, presentation.taggedMembers || []);
  if (!value && !file) throw new Error('Write something or choose a photo or video.');
  if (value.length > 2200) throw new Error('Captions must be 2,200 characters or fewer.');

  let mediaURL: string | undefined;
  let mediaPath: string | undefined;
  let mediaType: string | undefined;
  let postType: 'text' | 'image' | 'video' = 'text';

  if (file) {
    const contentType = publicMediaContentType(file);
    if (contentType.startsWith('image/')) {
      postType = 'image';
      if (file.size > 20 * 1024 * 1024) throw new Error('Images must be 20 MB or smaller.');
    } else if (contentType.startsWith('video/')) {
      postType = 'video';
      if (file.size > 95 * 1024 * 1024) throw new Error('Videos must be 95 MB or smaller.');
    } else {
      throw new Error('Create posts support JPG, PNG, WebP, GIF, MP4, MOV and WebM files.');
    }

    const uploaded = await uploadPublicMedia(uid, file, 'postMedia', onProgress);
    mediaURL = uploaded.url;
    mediaPath = uploaded.path;
    mediaType = contentType;
  }

  // Validate the exact media metadata before asking Firestore to create the post.
  // This catches a mismatched Cloudinary path/type separately from a Firestore denial.
  if (file && (!mediaURL || !mediaPath || !mediaType)) {
    throw new Error('PULSE uploaded the media but did not receive complete media details. Please try again.');
  }
  if (mediaPath && !mediaPath.startsWith(`postMedia/${uid}/`)) {
    throw new Error('PULSE uploaded the image to an unexpected media path. The post was not published.');
  }

  const postDocument = {
    ownerUid: uid,
    authorName: organization?.name || author.displayName,
    authorUsername: organization?.slug || author.username,
    authorPhotoURL: organization ? (organization.logoURL || '') : (author.photoURL || ''),
    ...(organization ? {
      organizationId: organization.id,
      publisherType: 'organization' as const,
      publishedByUid: uid,
    } : {}),
    caption: value,
    postType,
    ...(taggedMembers.length ? { taggedMemberUids: taggedMembers.map(member => member.uid) } : {}),
    ...(mediaURL ? { mediaURL, mediaPath, mediaType } : {}),
    createdAt: serverTimestamp(),
    expiresAt: expiresAfter24Hours
      ? Timestamp.fromDate(new Date(Date.now() + 24 * 60 * 60 * 1000))
      : null,
    ...(postType === 'text' && presentation.cardStyle && presentation.cardStyle !== 'default' ? { cardStyle: presentation.cardStyle } : {}),
    ...(postType === 'text' && presentation.locationTag ? { locationTag: presentation.locationTag.slice(0, 120) } : {}),
  };

  try {
    const createdPost = await addDoc(collection(database(), 'posts'), postDocument);
    await notifyTaggedMembers(uid, createdPost.id, taggedMembers, value);
  } catch (error) {
    const firebaseError = error as { code?: string; message?: string };
    const code = typeof firebaseError?.code === 'string' ? firebaseError.code : 'unknown';
    const projectId = database().app.options.projectId || 'unknown';
    const mediaOwnerMatches = Boolean(mediaPath && mediaPath.startsWith(`postMedia/${uid}/`));
    const authUidMatches = auth?.currentUser?.uid === uid;
    const mediaTypeMatches = postType === 'image'
      ? Boolean(mediaType?.startsWith('image/'))
      : postType === 'video'
        ? Boolean(mediaType?.startsWith('video/'))
        : true;
    const authorFieldsValid = typeof postDocument.authorName === 'string'
      && typeof postDocument.authorUsername === 'string'
      && typeof postDocument.authorPhotoURL === 'string'
      && typeof postDocument.caption === 'string';
    const organizationFieldsAbsent = !['organizationId', 'publisherType', 'publishedByUid']
      .some(field => Object.prototype.hasOwnProperty.call(postDocument, field));
    const allowedFields = new Set([
      'ownerUid', 'authorName', 'authorUsername', 'authorPhotoURL', 'caption',
      'postType', 'mediaURL', 'mediaPath', 'mediaType', 'createdAt', 'expiresAt',
    ]);
    const onlyAllowedFields = Object.keys(postDocument).every(field => allowedFields.has(field));
    // Keep diagnostics useful without exposing media URLs, tokens, or private profile data.
    const checks = {
      authUidMatches,
      mediaOwnerMatches,
      mediaTypeMatches,
      authorFieldsValid,
      organizationFieldsAbsent,
      onlyAllowedFields,
      hasMediaURL: Boolean(mediaURL),
    };
    const checkSummary = Object.entries(checks)
      .map(([name, passed]) => `${name}=${passed ? 'pass' : 'FAIL'}`)
      .join(', ');
    console.error('[PULSE publish] Firestore post creation failed', {
      code,
      projectId,
      postType,
      ...checks,
      mediaType,
      fieldNames: Object.keys(postDocument),
    });
    throw new Error(
      `PULSE uploaded your media, but Firestore could not save the post (${code}). `
      + `Project: ${projectId}. Checks: ${checkSummary}. `
      + 'No post was created. Please send this diagnostic message to support.',
    );
  }
}



export async function publishInteractivePost(
  uid: string,
  author: { displayName: string; username: string; photoURL?: string },
  caption: string,
  kind: 'poll' | 'event',
  details: { pollOptions?: string[]; pollDurationHours?: number; eventDate?: string; eventLocation?: string },
  organization?: Pick<PulseOrganization, 'id' | 'name' | 'slug' | 'logoURL'>,
  taggedMembers: PulseTaggedMember[] = [],
): Promise<void> {
  if (!uid || !auth?.currentUser || auth.currentUser.uid !== uid) throw new Error('Your sign-in session is not ready. Sign in again before publishing.');
  const value = caption.trim();
  const normalizedTags = normalizeTaggedMembers(uid, taggedMembers);
  if (!value || value.length > 2200) throw new Error('Add a description of up to 2,200 characters.');
  const base = {
    ownerUid: uid,
    authorName: organization?.name || author.displayName,
    authorUsername: organization?.slug || author.username,
    authorPhotoURL: organization ? (organization.logoURL || '') : (author.photoURL || ''),
    ...(organization ? {
      organizationId: organization.id,
      publisherType: 'organization' as const,
      publishedByUid: uid,
    } : {}),
    caption: value,
    postType: kind,
    ...(normalizedTags.length ? { taggedMemberUids: normalizedTags.map(member => member.uid) } : {}),
    createdAt: serverTimestamp(),
    expiresAt: null,
  };

  if (kind === 'poll') {
    const options = (details.pollOptions || []).map(item => item.trim()).filter(Boolean);
    if (options.length < 2 || options.length > 4) {
      throw new Error('A poll needs between two and four answer options.');
    }
    if (new Set(options.map(item => item.toLowerCase())).size !== options.length) {
      throw new Error('Poll options must be different.');
    }
    const duration = details.pollDurationHours ?? 24;
    if (![1, 24, 72, 168].includes(duration)) throw new Error('Choose a supported poll duration.');
    const createdPost = await addDoc(collection(database(), 'posts'), {
      ...base, pollOptions: options,
      pollEndsAt: Timestamp.fromDate(new Date(Date.now() + duration * 60 * 60 * 1000)),
    });
    await notifyTaggedMembers(uid, createdPost.id, normalizedTags, value);
    return;
  }

  if (!details.eventDate || !details.eventLocation?.trim()) {
    throw new Error('Add the event date and location.');
  }
  const eventDate = new Date(details.eventDate);
  if (Number.isNaN(eventDate.getTime()) || eventDate.getTime() <= Date.now()) {
    throw new Error('Choose a future event date and time.');
  }
  const createdPost = await addDoc(collection(database(), 'posts'), {
    ...base,
    eventDate: Timestamp.fromDate(eventDate),
    eventLocation: details.eventLocation.trim().slice(0, 120),
  });
  await notifyTaggedMembers(uid, createdPost.id, normalizedTags, value);
}

/** Publish a text quote post linked to an existing post. */
export async function publishQuotePost(
  uid: string,
  author: { displayName: string; username: string; photoURL?: string },
  quoteText: string,
  original: { id: string; ownerUid: string; authorName: string; authorUsername: string; caption: string },
): Promise<void> {
  if (!uid) throw new Error('Sign in before quoting a post.');
  if (!original.id || !original.ownerUid || !original.authorName || !original.authorUsername) {
    throw new Error('The original post could not be verified.');
  }
  const value = quoteText.trim();
  if (value.length > 2200) throw new Error('Your quote must be 2,200 characters or fewer.');
  await addDoc(collection(database(), 'posts'), {
    ownerUid: uid,
    authorName: author.displayName,
    authorUsername: author.username,
    authorPhotoURL: author.photoURL || '',
    caption: value,
    postType: 'text',
    quotedPostId: original.id,
    quotedOwnerUid: original.ownerUid,
    quotedAuthorName: original.authorName,
    quotedAuthorUsername: original.authorUsername,
    quotedCaption: original.caption || '',
    createdAt: serverTimestamp(),
    expiresAt: null,
  });
}

/** Live Explore feed. Expired temporary posts are filtered by the client. */
export function watchExplorePosts(
  onPosts: (items: PulsePost[]) => void,
  onError?: (error: Error) => void,
): Unsubscribe {
  const postsQuery = query(
    collection(database(), 'posts'),
    orderBy('createdAt', 'desc'),
    limit(50),
  );

  return onSnapshot(
    postsQuery,
    snapshot => {
      onPosts(snapshot.docs.map(item => ({
        id: item.id,
        ...item.data(),
      }) as PulsePost));
    },
    error => onError?.(error),
  );
}


/** Fetch one post for a notification deep link even when it is outside the current Explore page. */
export async function fetchPostById(postId: string): Promise<PulsePost | null> {
  if (!postId) return null;
  const snapshot = await getDoc(doc(database(), 'posts', postId));
  return snapshot.exists()
    ? ({ id: snapshot.id, ...snapshot.data() } as PulsePost)
    : null;
}

/** Fetches the newest Explore posts directly from the server for pull-to-refresh. */
export async function fetchLatestExplorePosts(): Promise<PulsePost[]> {
  const postsQuery = query(
    collection(database(), 'posts'),
    orderBy('createdAt', 'desc'),
    limit(50),
  );
  const snapshot = await getDocs(postsQuery);
  return snapshot.docs.map(item => ({
    id: item.id,
    ...item.data(),
  }) as PulsePost);
}

/** Watches every post belonging to one member, independently of the Explore feed limit. */
export function watchMemberPosts(
  uid: string,
  onPosts: (items: PulsePost[]) => void,
  onError?: (error: Error) => void,
): Unsubscribe {
  const memberPostsQuery = query(
    collection(database(), 'posts'),
    where('ownerUid', '==', uid),
  );

  return onSnapshot(
    memberPostsQuery,
    snapshot => {
      const items = snapshot.docs.map(item => ({
        id: item.id,
        ...item.data(),
      }) as PulsePost);

      const millis = (value: unknown): number => {
        if (value instanceof Timestamp) return value.toMillis();
        if (value instanceof Date) return value.getTime();
        if (typeof value === 'number') return value < 1e12 ? value * 1000 : value;
        if (typeof value === 'string') {
          const parsed = Date.parse(value);
          return Number.isNaN(parsed) ? 0 : parsed;
        }
        if (value && typeof value === 'object') {
          const candidate = value as { toMillis?: () => number; toDate?: () => Date };
          if (typeof candidate.toMillis === 'function') return candidate.toMillis();
          if (typeof candidate.toDate === 'function') return candidate.toDate().getTime();
        }
        return 0;
      };

      items.sort((a, b) => millis(b.createdAt) - millis(a.createdAt));
      onPosts(items);
    },
    error => onError?.(error),
  );
}

/**
 * Watches the real repost subcollections for one member and resolves each
 * repost back to its original post. The repost record remains the source of
 * truth; this does not create duplicate post documents.
 */
export function watchMemberReposts(
  uid: string,
  onPosts: (items: PulsePost[]) => void,
  onError?: (error: Error) => void,
): Unsubscribe {
  if (!uid) {
    onPosts([]);
    return () => undefined;
  }

  let active = true;
  let latestRequest = 0;
  const repostsQuery = query(
    collectionGroup(database(), 'reposts'),
    where('uid', '==', uid),
    limit(100),
  );

  return onSnapshot(
    repostsQuery,
    snapshot => {
      const requestId = ++latestRequest;
      void Promise.all(snapshot.docs.map(async repost => {
        const postRef = repost.ref.parent.parent;
        if (!postRef) return null;
        const postSnapshot = await getDoc(postRef);
        if (!postSnapshot.exists()) return null;
        return {
          id: postSnapshot.id,
          ...postSnapshot.data(),
          repostedAt: repost.data().createdAt,
        } as PulsePost;
      })).then(items => {
        if (!active || requestId !== latestRequest) return;
        const millis = (value: unknown): number => {
          if (value instanceof Timestamp) return value.toMillis();
          if (value && typeof value === 'object' && 'toMillis' in value) {
            const candidate = value as { toMillis?: () => number };
            return candidate.toMillis?.() ?? 0;
          }
          return 0;
        };
        onPosts(items.filter((item): item is PulsePost => Boolean(item))
          .sort((a, b) => millis(b.repostedAt ?? b.createdAt) - millis(a.repostedAt ?? a.createdAt)));
      }).catch(error => {
        if (active && requestId === latestRequest) {
          onError?.(error instanceof Error ? error : new Error('Could not load repost history.'));
        }
      });
    },
    error => onError?.(error),
  );
}

/**
 * Upload or replace the signed-in member's profile photo.
 * The returned URL is saved in the public profile and private user record.
 */
export async function uploadProfilePhoto(
  uid: string,
  file: File,
  onProgress?: (percentage: number) => void,
): Promise<string> {
  if (!uid) throw new Error('Sign in before uploading a profile photo.');
  if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) {
    throw new Error('Choose a JPG, PNG or WebP image.');
  }
  if (file.size > 5 * 1024 * 1024) throw new Error('Profile photos must be 5 MB or smaller.');

  const uploaded = await uploadPublicMedia(uid, file, 'profilePhotos', onProgress);
  const profileRef = doc(database(), 'publicProfiles', uid);
  const existing = await getDoc(profileRef);
  const oldPath = existing.data()?.photoPath as string | undefined;
  await updateDoc(profileRef, {
    photoURL: uploaded.url,
    photoPath: uploaded.path,
    updatedAt: serverTimestamp(),
  });
  await setDoc(doc(database(), 'users', uid), {
    photoURL: uploaded.url,
    updatedAt: serverTimestamp(),
  }, { merge: true });
  if (oldPath && oldPath !== uploaded.path) await deletePublicMedia(oldPath);
  return uploaded.url;
}

export async function removeProfilePhoto(uid: string): Promise<void> {
  if (!uid) throw new Error('Sign in before changing your profile photo.');
  const profileRef = doc(database(), 'publicProfiles', uid);
  const existing = await getDoc(profileRef);
  const oldPath = existing.data()?.photoPath as string | undefined;
  await updateDoc(profileRef, {
    photoURL: null,
    photoPath: null,
    updatedAt: serverTimestamp(),
  });
  await setDoc(doc(database(), 'users', uid), {
    photoURL: null,
    updatedAt: serverTimestamp(),
  }, { merge: true });
  if (oldPath) await deletePublicMedia(oldPath);
}

/**
 * Upload or replace the signed-in member's independent profile cover.
 * The cover URL is public profile presentation data, not private account data.
 */
export async function uploadProfileCover(
  uid: string,
  file: File,
  onProgress?: (percentage: number) => void,
): Promise<string> {
  if (!uid) throw new Error('Sign in before uploading a profile cover.');
  if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) {
    throw new Error('Choose a JPG, PNG or WebP cover image.');
  }
  if (file.size > 10 * 1024 * 1024) throw new Error('Profile covers must be 10 MB or smaller.');

  const uploaded = await uploadPublicMedia(uid, file, 'profileCovers', onProgress);
  const profileRef = doc(database(), 'publicProfiles', uid);
  const existing = await getDoc(profileRef);
  const oldPath = existing.data()?.coverPhotoPath as string | undefined;
  await updateDoc(profileRef, {
    coverPhotoURL: uploaded.url,
    coverPhotoPath: uploaded.path,
    updatedAt: serverTimestamp(),
  });
  if (oldPath && oldPath !== uploaded.path) await deletePublicMedia(oldPath);
  return uploaded.url;
}

export async function removeProfileCover(uid: string): Promise<void> {
  if (!uid) throw new Error('Sign in before changing your profile cover.');
  const profileRef = doc(database(), 'publicProfiles', uid);
  const existing = await getDoc(profileRef);
  const oldPath = existing.data()?.coverPhotoPath as string | undefined;
  await updateDoc(profileRef, {
    coverPhotoURL: null,
    coverPhotoPath: null,
    updatedAt: serverTimestamp(),
  });
  if (oldPath) await deletePublicMedia(oldPath);
}

export async function publishLivePost(
  uid: string,
  author: { displayName: string; username: string; photoURL?: string },
  caption: string,
  liveInputUid: string,
  liveEmbedUrl: string,
  taggedMembers: PulseTaggedMember[] = [],
): Promise<string> {
  if (!uid || !auth?.currentUser || auth.currentUser.uid !== uid) throw new Error('Sign in again before starting a live post.');
  const value = caption.trim();
  const normalizedTags = normalizeTaggedMembers(uid, taggedMembers);
  if (!value || value.length > 2200) throw new Error('Add a title or description of up to 2,200 characters.');
  if (!/^[a-f0-9]{32}$/i.test(liveInputUid)) throw new Error('The Live session ID is invalid.');
  let embed: URL;
  try { embed = new URL(liveEmbedUrl); } catch { throw new Error('The Live playback address is invalid.'); }
  if (embed.protocol !== 'https:' || !/^customer-[a-z0-9]+\.cloudflarestream\.com$/i.test(embed.hostname) || embed.pathname !== '/' + liveInputUid + '/iframe') {
    throw new Error('The Live playback address did not come from the configured streaming provider.');
  }
  const created = await addDoc(collection(database(), 'posts'), {
    ownerUid: uid,
    authorName: (author.displayName || 'PULSE member').slice(0, 80),
    authorUsername: (author.username || '').slice(0, 30),
    authorPhotoURL: (author.photoURL || '').slice(0, 2048),
    caption: value,
    postType: 'live',
    liveProvider: 'cloudflare',
    liveInputUid,
    liveEmbedUrl: embed.toString(),
    liveStatus: 'live',
    ...(normalizedTags.length ? { taggedMemberUids: normalizedTags.map(member => member.uid) } : {}),
    createdAt: serverTimestamp(),
  });
  await notifyTaggedMembers(uid, created.id, normalizedTags, value);
  return created.id;
}

export function parseYouTubeLiveVideoId(value: string): string | null {
  const raw = value.trim();
  if (!raw || raw.length > 300) return null;
  try {
    const url = new URL(raw);
    if (url.protocol !== 'https:') return null;
    let videoId = '';
    if (url.hostname === 'youtu.be') videoId = url.pathname.split('/').filter(Boolean)[0] || '';
    else if (['youtube.com', 'www.youtube.com', 'm.youtube.com', 'youtube-nocookie.com', 'www.youtube-nocookie.com'].includes(url.hostname)) {
      if (url.pathname === '/watch') videoId = url.searchParams.get('v') || '';
      else {
        const parts = url.pathname.split('/').filter(Boolean);
        if (parts[0] === 'live' || parts[0] === 'embed' || parts[0] === 'shorts') videoId = parts[1] || '';
      }
    }
    return /^[A-Za-z0-9_-]{11}$/.test(videoId) ? videoId : null;
  } catch {
    return null;
  }
}

export async function publishYouTubeLivePost(
  uid: string,
  author: { displayName: string; username: string; photoURL?: string },
  caption: string,
  youtubeUrl: string,
  taggedMembers: PulseTaggedMember[] = [],
): Promise<string> {
  if (!uid || !auth?.currentUser || auth.currentUser.uid !== uid) throw new Error('Sign in again before publishing a Live post.');
  const value = caption.trim();
  const videoId = parseYouTubeLiveVideoId(youtubeUrl);
  const normalizedTags = normalizeTaggedMembers(uid, taggedMembers);
  if (!value || value.length > 2200) throw new Error('Add a title or description of up to 2,200 characters.');
  if (!videoId) throw new Error('Enter a valid YouTube Live link (youtube.com/live, youtube.com/watch, or youtu.be).');
  const created = await addDoc(collection(database(), 'posts'), {
    ownerUid: uid,
    authorName: (author.displayName || 'PULSE member').slice(0, 80),
    authorUsername: (author.username || '').slice(0, 30),
    authorPhotoURL: (author.photoURL || '').slice(0, 2048),
    caption: value,
    postType: 'live',
    liveProvider: 'youtube',
    liveVideoId: videoId,
    liveEmbedUrl: 'https://www.youtube-nocookie.com/embed/' + videoId,
    liveStatus: 'live',
    ...(normalizedTags.length ? { taggedMemberUids: normalizedTags.map(member => member.uid) } : {}),
    createdAt: serverTimestamp(),
  });
  await notifyTaggedMembers(uid, created.id, normalizedTags, value);
  return created.id;
}

export async function endLivePost(uid: string, postId: string): Promise<void> {
  if (!uid || !auth?.currentUser || auth.currentUser.uid !== uid) throw new Error('Sign in again before ending your live post.');
  await updateDoc(doc(database(), 'posts', postId), { liveStatus: 'ended', endedAt: serverTimestamp() });
}
