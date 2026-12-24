import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  query,
  runTransaction,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
} from 'firebase/firestore';

import { getCurrentUser } from '@/services/authService';
import {
  buildBlockId,
  buildFollowId,
  buildPublicPetsList,
  buildReportId,
  parseBlockDoc,
  parseCommunityProfileDoc,
  parseFollowDoc,
  sanitizeUserText,
  suggestUsername,
  validateProfileInput,
} from '@/services/communityCore';
import { createCommunityNotification } from '@/services/communityNotificationService';
import {
  FIRESTORE_COLLECTIONS,
  requireFirestore,
} from '@/services/firestoreService';
import { mapFirestoreErrorToMessage } from '@/services/migrationCore';
import type {
  CommunityProfile,
  ReportReason,
  ReportTargetType,
  UserBlockRecord,
  UserFollowRelation,
} from '@/types/community';
import type { Pet } from '@/types/pet';

export async function ensureMyCommunityProfile(
  pets: Pet[] = []
): Promise<CommunityProfile> {
  const user = getCurrentUser();
  if (!user?.uid) {
    throw new Error('Please sign in with Google to access the community.');
  }

  const db = requireFirestore();
  const ref = doc(db, FIRESTORE_COLLECTIONS.COMMUNITY_PROFILES, user.uid);

  try {
    const existingSnap = await getDoc(ref);
    if (existingSnap.exists()) {
      const parsed = parseCommunityProfileDoc(
        existingSnap.id,
        existingSnap.data() as Record<string, unknown>
      );
      if (parsed) return parsed;
    }

    const fallbackName = sanitizeUserText(user.displayName ?? '') || 'Pet Parent';
    const username = suggestUsername(fallbackName, user.uid);

    await setDoc(ref, {
      uid: user.uid,
      displayName: fallbackName,
      username,
      usernameLower: username.toLowerCase(),
      bio: '',
      photoURL: user.photoURL ?? null,
      postCount: 0,
      followerCount: 0,
      followingCount: 0,
      sharePetsConsent: false,
      publicPets: buildPublicPetsList(pets, false),
      accountStatus: 'active',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    const createdSnap = await getDoc(ref);
    if (createdSnap.exists()) {
      const parsed = parseCommunityProfileDoc(
        createdSnap.id,
        createdSnap.data() as Record<string, unknown>
      );
      if (parsed) return parsed;
    }

    return {
      uid: user.uid,
      displayName: fallbackName,
      username,
      usernameLower: username.toLowerCase(),
      bio: '',
      photoURL: user.photoURL ?? null,
      postCount: 0,
      followerCount: 0,
      followingCount: 0,
      sharePetsConsent: false,
      publicPets: [],
      accountStatus: 'active',
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };
  } catch (error) {
    throw new Error(mapFirestoreErrorToMessage(error));
  }
}

export async function getCommunityProfile(
  uid: string
): Promise<CommunityProfile | null> {
  const cleanUid = uid.trim();
  if (!cleanUid) return null;

  const db = requireFirestore();
  try {
    const snap = await getDoc(
      doc(db, FIRESTORE_COLLECTIONS.COMMUNITY_PROFILES, cleanUid)
    );
    if (!snap.exists()) return null;
    return parseCommunityProfileDoc(
      snap.id,
      snap.data() as Record<string, unknown>
    );
  } catch (error) {
    throw new Error(mapFirestoreErrorToMessage(error));
  }
}

export async function updateMyCommunityProfile(input: {
  displayName: string;
  username: string;
  bio: string;
  sharePetsConsent: boolean;
  pets: Pet[];
}): Promise<CommunityProfile> {
  const user = getCurrentUser();
  if (!user?.uid) {
    throw new Error('Please sign in to edit your profile.');
  }

  const validation = validateProfileInput({
    displayName: input.displayName,
    username: input.username,
    bio: input.bio,
  });
  if (!validation.valid) {
    throw new Error(validation.message);
  }

  const db = requireFirestore();
  const ref = doc(db, FIRESTORE_COLLECTIONS.COMMUNITY_PROFILES, user.uid);
  const publicPets = buildPublicPetsList(input.pets, input.sharePetsConsent);

  try {
    await updateDoc(ref, {
      displayName: validation.sanitizedDisplayName,
      username: validation.sanitizedUsername,
      usernameLower: validation.sanitizedUsername.toLowerCase(),
      bio: validation.sanitizedBio,
      photoURL: user.photoURL ?? null,
      sharePetsConsent: input.sharePetsConsent,
      publicPets,
      updatedAt: serverTimestamp(),
    });

    const updated = await getCommunityProfile(user.uid);
    if (!updated) {
      throw new Error('Profile could not be reloaded after saving.');
    }
    return updated;
  } catch (error) {
    throw new Error(mapFirestoreErrorToMessage(error));
  }
}

export async function isFollowingUser(
  targetUid: string
): Promise<boolean> {
  const user = getCurrentUser();
  if (!user?.uid || !targetUid || user.uid === targetUid) return false;

  const db = requireFirestore();
  try {
    const snap = await getDoc(
      doc(
        db,
        FIRESTORE_COLLECTIONS.USER_FOLLOWS,
        buildFollowId(user.uid, targetUid)
      )
    );
    return snap.exists();
  } catch {
    return false;
  }
}

export async function listMyFollowingUids(): Promise<Set<string>> {
  const user = getCurrentUser();
  if (!user?.uid) return new Set();

  const db = requireFirestore();
  try {
    const q = query(
      collection(db, FIRESTORE_COLLECTIONS.USER_FOLLOWS),
      where('followerUid', '==', user.uid),
      limit(200)
    );
    const snapshot = await getDocs(q);
    const uids = new Set<string>();
    snapshot.forEach((docSnap) => {
      const followingUid = docSnap.data()?.followingUid;
      if (typeof followingUid === 'string' && followingUid.trim()) {
        uids.add(followingUid.trim());
      }
    });
    return uids;
  } catch {
    return new Set();
  }
}

export async function followUser(targetProfile: CommunityProfile): Promise<void> {
  const user = getCurrentUser();
  if (!user?.uid) {
    throw new Error('Please sign in to follow community members.');
  }
  if (user.uid === targetProfile.uid) {
    throw new Error('You cannot follow your own profile.');
  }

  const db = requireFirestore();
  const followId = buildFollowId(user.uid, targetProfile.uid);
  const followRef = doc(db, FIRESTORE_COLLECTIONS.USER_FOLLOWS, followId);
  const myProfileRef = doc(db, FIRESTORE_COLLECTIONS.COMMUNITY_PROFILES, user.uid);
  const targetProfileRef = doc(
    db,
    FIRESTORE_COLLECTIONS.COMMUNITY_PROFILES,
    targetProfile.uid
  );

  const actorName = sanitizeUserText(user.displayName ?? '') || 'Pet Parent';

  try {
    await ensureMyCommunityProfile();
    await runTransaction(db, async (tx) => {
      const followSnap = await tx.get(followRef);
      if (followSnap.exists()) {
        return;
      }
      const [mySnap, targetSnap] = await Promise.all([
        tx.get(myProfileRef),
        tx.get(targetProfileRef),
      ]);

      tx.set(followRef, {
        id: followId,
        followerUid: user.uid,
        followingUid: targetProfile.uid,
        followerName: actorName,
        followerPhotoURL: user.photoURL ?? null,
        followingName: targetProfile.displayName,
        followingPhotoURL: targetProfile.photoURL ?? null,
        createdAt: serverTimestamp(),
      });

      if (mySnap.exists()) {
        const currentFollowing = Number(mySnap.data().followingCount ?? 0);
        tx.update(myProfileRef, {
          followingCount: currentFollowing + 1,
          updatedAt: serverTimestamp(),
        });
      }

      if (targetSnap.exists()) {
        const currentFollowers = Number(targetSnap.data().followerCount ?? 0);
        tx.update(targetProfileRef, {
          followerCount: currentFollowers + 1,
          updatedAt: serverTimestamp(),
        });
      }
    });

    await createCommunityNotification({
      recipientUid: targetProfile.uid,
      actorName,
      type: 'follow',
      targetId: user.uid,
      title: 'New follower',
      body: `${actorName} started following you on PlayWithPet.`,
      dedupeKey: `follow_${followId}`,
    });
  } catch (error) {
    throw new Error(mapFirestoreErrorToMessage(error));
  }
}

export async function unfollowUser(targetUid: string): Promise<void> {
  const user = getCurrentUser();
  if (!user?.uid) {
    throw new Error('Please sign in to manage following.');
  }
  if (user.uid === targetUid) return;

  const db = requireFirestore();
  const followId = buildFollowId(user.uid, targetUid);
  const followRef = doc(db, FIRESTORE_COLLECTIONS.USER_FOLLOWS, followId);
  const myProfileRef = doc(db, FIRESTORE_COLLECTIONS.COMMUNITY_PROFILES, user.uid);
  const targetProfileRef = doc(
    db,
    FIRESTORE_COLLECTIONS.COMMUNITY_PROFILES,
    targetUid
  );

  try {
    await runTransaction(db, async (tx) => {
      const followSnap = await tx.get(followRef);
      if (!followSnap.exists()) return;

      const [mySnap, targetSnap] = await Promise.all([
        tx.get(myProfileRef),
        tx.get(targetProfileRef),
      ]);

      tx.delete(followRef);

      if (mySnap.exists()) {
        const currentFollowing = Number(mySnap.data().followingCount ?? 0);
        tx.update(myProfileRef, {
          followingCount: Math.max(0, currentFollowing - 1),
          updatedAt: serverTimestamp(),
        });
      }

      if (targetSnap.exists()) {
        const currentFollowers = Number(targetSnap.data().followerCount ?? 0);
        tx.update(targetProfileRef, {
          followerCount: Math.max(0, currentFollowers - 1),
          updatedAt: serverTimestamp(),
        });
      }
    });
  } catch (error) {
    throw new Error(mapFirestoreErrorToMessage(error));
  }
}

export async function listFollowers(
  uid: string
): Promise<UserFollowRelation[]> {
  const db = requireFirestore();
  try {
    const q = query(
      collection(db, FIRESTORE_COLLECTIONS.USER_FOLLOWS),
      where('followingUid', '==', uid.trim()),
      limit(100)
    );
    const snapshot = await getDocs(q);
    const items: UserFollowRelation[] = [];
    snapshot.forEach((docSnap) => {
      const parsed = parseFollowDoc(
        docSnap.id,
        docSnap.data() as Record<string, unknown>
      );
      if (parsed) items.push(parsed);
    });
    items.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
    return items;
  } catch (error) {
    throw new Error(mapFirestoreErrorToMessage(error));
  }
}

export async function listFollowing(
  uid: string
): Promise<UserFollowRelation[]> {
  const db = requireFirestore();
  try {
    const q = query(
      collection(db, FIRESTORE_COLLECTIONS.USER_FOLLOWS),
      where('followerUid', '==', uid.trim()),
      limit(100)
    );
    const snapshot = await getDocs(q);
    const items: UserFollowRelation[] = [];
    snapshot.forEach((docSnap) => {
      const parsed = parseFollowDoc(
        docSnap.id,
        docSnap.data() as Record<string, unknown>
      );
      if (parsed) items.push(parsed);
    });
    items.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
    return items;
  } catch (error) {
    throw new Error(mapFirestoreErrorToMessage(error));
  }
}

export async function listBlockedUsers(): Promise<UserBlockRecord[]> {
  const user = getCurrentUser();
  if (!user?.uid) return [];

  const db = requireFirestore();
  try {
    const q = query(
      collection(db, FIRESTORE_COLLECTIONS.USER_BLOCKS),
      where('blockerUid', '==', user.uid),
      limit(100)
    );
    const snapshot = await getDocs(q);
    const items: UserBlockRecord[] = [];
    snapshot.forEach((docSnap) => {
      const parsed = parseBlockDoc(
        docSnap.id,
        docSnap.data() as Record<string, unknown>
      );
      if (parsed) items.push(parsed);
    });
    return items;
  } catch {
    return [];
  }
}

export async function listBlockedUids(): Promise<Set<string>> {
  const blocks = await listBlockedUsers();
  return new Set(blocks.map((b) => b.blockedUid));
}

export async function blockUser(input: {
  blockedUid: string;
  blockedDisplayName: string;
}): Promise<void> {
  const user = getCurrentUser();
  if (!user?.uid) {
    throw new Error('Please sign in to block a member.');
  }
  if (user.uid === input.blockedUid) {
    throw new Error('You cannot block yourself.');
  }

  const db = requireFirestore();
  const blockId = buildBlockId(user.uid, input.blockedUid);
  try {
    await setDoc(doc(db, FIRESTORE_COLLECTIONS.USER_BLOCKS, blockId), {
      id: blockId,
      blockerUid: user.uid,
      blockedUid: input.blockedUid.trim(),
      blockedDisplayName:
        sanitizeUserText(input.blockedDisplayName) || 'Member',
      createdAt: serverTimestamp(),
    });
  } catch (error) {
    throw new Error(mapFirestoreErrorToMessage(error));
  }
}

export async function unblockUser(blockedUid: string): Promise<void> {
  const user = getCurrentUser();
  if (!user?.uid) return;

  const db = requireFirestore();
  const blockId = buildBlockId(user.uid, blockedUid);
  try {
    await deleteDoc(doc(db, FIRESTORE_COLLECTIONS.USER_BLOCKS, blockId));
  } catch (error) {
    throw new Error(mapFirestoreErrorToMessage(error));
  }
}

export async function reportContent(input: {
  targetType: ReportTargetType;
  targetId: string;
  targetAuthorUid: string | null;
  reason: ReportReason;
  details: string;
}): Promise<void> {
  const user = getCurrentUser();
  if (!user?.uid) {
    throw new Error('Please sign in to report content.');
  }

  const db = requireFirestore();
  const reportId = buildReportId(input.targetType, input.targetId, user.uid);
  const cleanDetails = sanitizeUserText(input.details).slice(0, 500);

  try {
    await setDoc(doc(db, FIRESTORE_COLLECTIONS.CONTENT_REPORTS, reportId), {
      id: reportId,
      targetType: input.targetType,
      targetId: input.targetId.trim(),
      targetAuthorUid: input.targetAuthorUid?.trim() || null,
      reason: input.reason,
      details: cleanDetails || null,
      reporterUid: user.uid,
      status: 'pending',
      createdAt: serverTimestamp(),
    });
  } catch (error) {
    throw new Error(mapFirestoreErrorToMessage(error));
  }
}
