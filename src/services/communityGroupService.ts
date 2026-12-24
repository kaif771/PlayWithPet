import {
  collection,
  doc,
  getDoc,
  getDocs,
  limit,
  orderBy,
  query,
  runTransaction,
  serverTimestamp,
  where,
  writeBatch,
} from 'firebase/firestore';

import { getCurrentUser } from '@/services/authService';
import {
  buildGroupMemberId,
  parseCommunityGroupDoc,
  parseGroupPostDoc,
  sanitizeUserText,
  validateGroupInput,
} from '@/services/communityCore';
import { createCommunityNotification } from '@/services/communityNotificationService';
import {
  FIRESTORE_COLLECTIONS,
  requireFirestore,
} from '@/services/firestoreService';
import { mapFirestoreErrorToMessage } from '@/services/migrationCore';
import type {
  CommunityGroup,
  CommunityPetTag,
  GroupPost,
} from '@/types/community';
import type { Pet } from '@/types/pet';

export async function listMyGroupMemberships(): Promise<Set<string>> {
  const user = getCurrentUser();
  if (!user?.uid) return new Set();

  const db = requireFirestore();
  try {
    const q = query(
      collection(db, FIRESTORE_COLLECTIONS.GROUP_MEMBERS),
      where('userId', '==', user.uid),
      limit(100)
    );
    const snapshot = await getDocs(q);
    const ids = new Set<string>();
    snapshot.forEach((docSnap) => {
      const groupId = docSnap.data()?.groupId;
      if (typeof groupId === 'string' && groupId.trim()) {
        ids.add(groupId.trim());
      }
    });
    return ids;
  } catch {
    return new Set();
  }
}

export async function listCommunityGroups(): Promise<CommunityGroup[]> {
  const db = requireFirestore();
  try {
    const [groupsSnap, myMemberships] = await Promise.all([
      getDocs(
        query(
          collection(db, FIRESTORE_COLLECTIONS.COMMUNITY_GROUPS),
          orderBy('createdAt', 'desc'),
          limit(60)
        )
      ),
      listMyGroupMemberships(),
    ]);

    const groups: CommunityGroup[] = [];
    groupsSnap.forEach((docSnap) => {
      const parsed = parseCommunityGroupDoc(
        docSnap.id,
        docSnap.data() as Record<string, unknown>
      );
      if (parsed) {
        groups.push({
          ...parsed,
          isMember: myMemberships.has(parsed.id),
        });
      }
    });
    return groups;
  } catch (error) {
    throw new Error(mapFirestoreErrorToMessage(error));
  }
}

export async function getCommunityGroupById(
  groupId: string
): Promise<CommunityGroup | null> {
  const cleanId = groupId.trim();
  if (!cleanId) return null;

  const user = getCurrentUser();
  const db = requireFirestore();
  try {
    const groupSnap = await getDoc(
      doc(db, FIRESTORE_COLLECTIONS.COMMUNITY_GROUPS, cleanId)
    );
    if (!groupSnap.exists()) return null;
    const parsed = parseCommunityGroupDoc(
      groupSnap.id,
      groupSnap.data() as Record<string, unknown>
    );
    if (!parsed) return null;

    let isMember = false;
    if (user?.uid) {
      const memSnap = await getDoc(
        doc(
          db,
          FIRESTORE_COLLECTIONS.GROUP_MEMBERS,
          buildGroupMemberId(cleanId, user.uid)
        )
      );
      isMember = memSnap.exists();
    }

    return { ...parsed, isMember };
  } catch (error) {
    throw new Error(mapFirestoreErrorToMessage(error));
  }
}

export async function createCommunityGroup(input: {
  name: string;
  description: string;
  category: string;
}): Promise<CommunityGroup> {
  const user = getCurrentUser();
  if (!user?.uid) {
    throw new Error('Please sign in to create a group.');
  }

  const validation = validateGroupInput(input);
  if (!validation.valid) {
    throw new Error(validation.message);
  }

  const db = requireFirestore();
  const groupId = `grp-${user.uid.slice(0, 6)}-${Date.now()}-${Math.random()
    .toString(36)
    .slice(2, 6)}`;
  const membershipId = buildGroupMemberId(groupId, user.uid);
  const creatorName = sanitizeUserText(user.displayName ?? '') || 'Pet Parent';

  try {
    const batch = writeBatch(db);
    batch.set(doc(db, FIRESTORE_COLLECTIONS.COMMUNITY_GROUPS, groupId), {
      id: groupId,
      name: validation.sanitizedName,
      description: validation.sanitizedDescription,
      category: validation.sanitizedCategory,
      creatorUid: user.uid,
      creatorName,
      memberCount: 1,
      postCount: 0,
      isPublic: true,
      moderationStatus: 'active',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    batch.set(doc(db, FIRESTORE_COLLECTIONS.GROUP_MEMBERS, membershipId), {
      id: membershipId,
      groupId,
      userId: user.uid,
      userName: creatorName,
      role: 'owner',
      joinedAt: serverTimestamp(),
    });
    await batch.commit();

    const created = await getCommunityGroupById(groupId);
    return (
      created ?? {
        id: groupId,
        name: validation.sanitizedName,
        description: validation.sanitizedDescription,
        category: validation.sanitizedCategory,
        creatorUid: user.uid,
        creatorName,
        memberCount: 1,
        postCount: 0,
        isPublic: true,
        moderationStatus: 'active',
        isMember: true,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      }
    );
  } catch (error) {
    throw new Error(mapFirestoreErrorToMessage(error));
  }
}

export async function joinCommunityGroup(groupId: string): Promise<void> {
  const user = getCurrentUser();
  if (!user?.uid) {
    throw new Error('Please sign in to join a group.');
  }

  const db = requireFirestore();
  const membershipId = buildGroupMemberId(groupId, user.uid);
  const memberRef = doc(db, FIRESTORE_COLLECTIONS.GROUP_MEMBERS, membershipId);
  const groupRef = doc(db, FIRESTORE_COLLECTIONS.COMMUNITY_GROUPS, groupId);
  const userName = sanitizeUserText(user.displayName ?? '') || 'Pet Parent';

  try {
    await runTransaction(db, async (tx) => {
      const [memberSnap, groupSnap] = await Promise.all([
        tx.get(memberRef),
        tx.get(groupRef),
      ]);
      if (!groupSnap.exists()) {
        throw new Error('This group no longer exists.');
      }
      if (memberSnap.exists()) return;

      tx.set(memberRef, {
        id: membershipId,
        groupId: groupId.trim(),
        userId: user.uid,
        userName,
        role:
          groupSnap.data().creatorUid === user.uid ? 'owner' : 'member',
        joinedAt: serverTimestamp(),
      });

      const currentMembers = Number(groupSnap.data().memberCount ?? 0);
      tx.update(groupRef, {
        memberCount: currentMembers + 1,
        updatedAt: serverTimestamp(),
      });
    });
  } catch (error) {
    throw new Error(mapFirestoreErrorToMessage(error));
  }
}

export async function leaveCommunityGroup(groupId: string): Promise<void> {
  const user = getCurrentUser();
  if (!user?.uid) return;

  const db = requireFirestore();
  const membershipId = buildGroupMemberId(groupId, user.uid);
  const memberRef = doc(db, FIRESTORE_COLLECTIONS.GROUP_MEMBERS, membershipId);
  const groupRef = doc(db, FIRESTORE_COLLECTIONS.COMMUNITY_GROUPS, groupId);

  try {
    await runTransaction(db, async (tx) => {
      const [memberSnap, groupSnap] = await Promise.all([
        tx.get(memberRef),
        tx.get(groupRef),
      ]);
      if (!memberSnap.exists()) return;
      tx.delete(memberRef);

      if (groupSnap.exists()) {
        const currentMembers = Number(groupSnap.data().memberCount ?? 0);
        tx.update(groupRef, {
          memberCount: Math.max(0, currentMembers - 1),
          updatedAt: serverTimestamp(),
        });
      }
    });
  } catch (error) {
    throw new Error(mapFirestoreErrorToMessage(error));
  }
}

export async function listGroupPosts(groupId: string): Promise<GroupPost[]> {
  const cleanId = groupId.trim();
  if (!cleanId) return [];

  const user = getCurrentUser();
  const db = requireFirestore();
  try {
    const q = query(
      collection(db, FIRESTORE_COLLECTIONS.GROUP_POSTS),
      where('groupId', '==', cleanId),
      limit(50)
    );
    const snapshot = await getDocs(q);
    const rawPosts: GroupPost[] = [];
    snapshot.forEach((docSnap) => {
      const parsed = parseGroupPostDoc(
        docSnap.id,
        docSnap.data() as Record<string, unknown>
      );
      if (parsed) rawPosts.push(parsed);
    });
    rawPosts.sort((a, b) => b.createdAt.localeCompare(a.createdAt));

    if (!user?.uid || rawPosts.length === 0) return rawPosts;

    const likedFlags = await Promise.all(
      rawPosts.map(async (p) => {
        try {
          const snap = await getDoc(
            doc(
              db,
              FIRESTORE_COLLECTIONS.POST_LIKES,
              `gpost_${p.id}_${user.uid}`
            )
          );
          return snap.exists();
        } catch {
          return false;
        }
      })
    );

    return rawPosts.map((p, idx) => ({ ...p, likedByMe: likedFlags[idx] }));
  } catch (error) {
    throw new Error(mapFirestoreErrorToMessage(error));
  }
}

export async function createGroupPost(input: {
  group: CommunityGroup;
  content: string;
  selectedPet?: Pet | null;
}): Promise<GroupPost> {
  const user = getCurrentUser();
  if (!user?.uid) {
    throw new Error('Please sign in to post in this group.');
  }

  const sanitized = sanitizeUserText(input.content);
  if (sanitized.length < 3 || sanitized.length > 2000) {
    throw new Error('Group post must be between 3 and 2,000 characters.');
  }

  const db = requireFirestore();
  const postId = `gpost-${user.uid.slice(0, 6)}-${Date.now()}-${Math.random()
    .toString(36)
    .slice(2, 6)}`;
  const authorName = sanitizeUserText(user.displayName ?? '') || 'Pet Parent';
  const petSummary: CommunityPetTag | null = input.selectedPet
    ? {
        petId: input.selectedPet.id,
        petName: input.selectedPet.name,
        species: input.selectedPet.species,
        breed: input.selectedPet.breed,
      }
    : null;

  const postRef = doc(db, FIRESTORE_COLLECTIONS.GROUP_POSTS, postId);
  const groupRef = doc(
    db,
    FIRESTORE_COLLECTIONS.COMMUNITY_GROUPS,
    input.group.id
  );

  try {
    await runTransaction(db, async (tx) => {
      const groupSnap = await tx.get(groupRef);
      if (!groupSnap.exists()) {
        throw new Error('Group no longer exists.');
      }

      tx.set(postRef, {
        id: postId,
        groupId: input.group.id,
        groupName: input.group.name,
        authorUid: user.uid,
        authorName,
        authorPhotoURL: user.photoURL ?? null,
        content: sanitized,
        petSummary,
        likeCount: 0,
        commentCount: 0,
        moderationStatus: 'active',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });

      const currentPosts = Number(groupSnap.data().postCount ?? 0);
      tx.update(groupRef, {
        postCount: currentPosts + 1,
        updatedAt: serverTimestamp(),
      });
    });

    if (input.group.creatorUid !== user.uid) {
      await createCommunityNotification({
        recipientUid: input.group.creatorUid,
        actorName: authorName,
        type: 'group_post',
        targetId: input.group.id,
        title: `New post in ${input.group.name}`,
        body: `${authorName}: "${sanitized.slice(0, 75)}"`,
      });
    }

    return {
      id: postId,
      groupId: input.group.id,
      groupName: input.group.name,
      authorUid: user.uid,
      authorName,
      authorPhotoURL: user.photoURL ?? null,
      content: sanitized,
      petSummary,
      likeCount: 0,
      commentCount: 0,
      moderationStatus: 'active',
      likedByMe: false,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };
  } catch (error) {
    throw new Error(mapFirestoreErrorToMessage(error));
  }
}

export async function toggleGroupPostLike(postId: string): Promise<{
  liked: boolean;
  likeCount: number;
}> {
  const user = getCurrentUser();
  if (!user?.uid) {
    throw new Error('Please sign in to like group posts.');
  }

  const db = requireFirestore();
  const likeId = `gpost_${postId}_${user.uid}`;
  const likeRef = doc(db, FIRESTORE_COLLECTIONS.POST_LIKES, likeId);
  const postRef = doc(db, FIRESTORE_COLLECTIONS.GROUP_POSTS, postId);

  try {
    return await runTransaction(db, async (tx) => {
      const [likeSnap, postSnap] = await Promise.all([
        tx.get(likeRef),
        tx.get(postRef),
      ]);
      if (!postSnap.exists()) {
        throw new Error('Group post no longer exists.');
      }

      const currentCount = Number(postSnap.data().likeCount ?? 0);
      if (likeSnap.exists()) {
        const nextCount = Math.max(0, currentCount - 1);
        tx.delete(likeRef);
        tx.update(postRef, {
          likeCount: nextCount,
          updatedAt: serverTimestamp(),
        });
        return { liked: false, likeCount: nextCount };
      } else {
        const nextCount = currentCount + 1;
        tx.set(likeRef, {
          id: likeId,
          targetType: 'groupPost',
          targetId: postId,
          userId: user.uid,
          createdAt: serverTimestamp(),
        });
        tx.update(postRef, {
          likeCount: nextCount,
          updatedAt: serverTimestamp(),
        });
        return { liked: true, likeCount: nextCount };
      }
    });
  } catch (error) {
    throw new Error(mapFirestoreErrorToMessage(error));
  }
}
