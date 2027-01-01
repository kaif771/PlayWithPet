import {
  collection,
  deleteDoc,
  doc,
  DocumentSnapshot,
  getDoc,
  getDocs,
  limit,
  orderBy,
  query,
  runTransaction,
  serverTimestamp,
  startAfter,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';

import { getCurrentUser } from '@/services/authService';
import {
  buildCommentLikeId,
  buildPostLikeId,
  parseCommunityPostDoc,
  parsePostCommentDoc,
  sanitizeUserText,
  validateCommentInput,
  validatePostInput,
} from '@/services/communityCore';
import { createCommunityNotification } from '@/services/communityNotificationService';
import { ensureMyCommunityProfile } from '@/services/communityProfileService';
import {
  FIRESTORE_COLLECTIONS,
  requireFirestore,
} from '@/services/firestoreService';
import { mapFirestoreErrorToMessage } from '@/services/migrationCore';
import type {
  CommunityPetTag,
  CommunityPostCategory,
  FirestoreCommunityPost,
  FirestorePostComment,
} from '@/types/community';
import type { Pet } from '@/types/pet';

export interface CommunityPostsPage {
  items: FirestoreCommunityPost[];
  nextCursor: DocumentSnapshot | null;
  hasMore: boolean;
}

const DEFAULT_PAGE_SIZE = 20;

async function hydrateLikedPostFlags(
  posts: FirestoreCommunityPost[]
): Promise<FirestoreCommunityPost[]> {
  const user = getCurrentUser();
  if (!user?.uid || posts.length === 0) return posts;

  const db = requireFirestore();
  const checks = await Promise.all(
    posts.map(async (post) => {
      try {
        const snap = await getDoc(
          doc(
            db,
            FIRESTORE_COLLECTIONS.POST_LIKES,
            buildPostLikeId(post.id, user.uid)
          )
        );
        return snap.exists();
      } catch {
        return false;
      }
    })
  );

  return posts.map((post, idx) => ({
    ...post,
    likedByMe: checks[idx],
  }));
}

async function hydrateLikedCommentFlags(
  comments: FirestorePostComment[]
): Promise<FirestorePostComment[]> {
  const user = getCurrentUser();
  if (!user?.uid || comments.length === 0) return comments;

  const db = requireFirestore();
  const checks = await Promise.all(
    comments.map(async (comment) => {
      try {
        const snap = await getDoc(
          doc(
            db,
            FIRESTORE_COLLECTIONS.POST_LIKES,
            buildCommentLikeId(comment.id, user.uid)
          )
        );
        return snap.exists();
      } catch {
        return false;
      }
    })
  );

  return comments.map((comment, idx) => ({
    ...comment,
    likedByMe: checks[idx],
  }));
}

export async function listCommunityPostsPage(options?: {
  pageSize?: number;
  cursor?: DocumentSnapshot | null;
}): Promise<CommunityPostsPage> {
  const pageSize = options?.pageSize ?? DEFAULT_PAGE_SIZE;
  const db = requireFirestore();

  try {
    const q = options?.cursor
      ? query(
          collection(db, FIRESTORE_COLLECTIONS.COMMUNITY_POSTS),
          orderBy('createdAt', 'desc'),
          startAfter(options.cursor),
          limit(pageSize + 1)
        )
      : query(
          collection(db, FIRESTORE_COLLECTIONS.COMMUNITY_POSTS),
          orderBy('createdAt', 'desc'),
          limit(pageSize + 1)
        );

    const snapshot = await getDocs(q);
    const docs = snapshot.docs;
    const hasMore = docs.length > pageSize;
    const slice = hasMore ? docs.slice(0, pageSize) : docs;

    const rawPosts: FirestoreCommunityPost[] = [];
    for (const docSnap of slice) {
      const parsed = parseCommunityPostDoc(
        docSnap.id,
        docSnap.data() as Record<string, unknown>
      );
      if (parsed) rawPosts.push(parsed);
    }

    const items = await hydrateLikedPostFlags(rawPosts);
    return {
      items,
      nextCursor: slice.length > 0 ? slice[slice.length - 1] : null,
      hasMore,
    };
  } catch (error) {
    throw new Error(mapFirestoreErrorToMessage(error));
  }
}

export async function listUserPublicPosts(
  authorUid: string
): Promise<FirestoreCommunityPost[]> {
  const cleanUid = authorUid.trim();
  if (!cleanUid) return [];

  const db = requireFirestore();
  try {
    const q = query(
      collection(db, FIRESTORE_COLLECTIONS.COMMUNITY_POSTS),
      where('authorUid', '==', cleanUid),
      limit(30)
    );
    const snapshot = await getDocs(q);
    const posts: FirestoreCommunityPost[] = [];
    snapshot.forEach((docSnap) => {
      const parsed = parseCommunityPostDoc(
        docSnap.id,
        docSnap.data() as Record<string, unknown>
      );
      if (parsed) posts.push(parsed);
    });
    posts.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
    return hydrateLikedPostFlags(posts);
  } catch (error) {
    throw new Error(mapFirestoreErrorToMessage(error));
  }
}

export async function getCommunityPostById(
  postId: string
): Promise<FirestoreCommunityPost | null> {
  const cleanId = postId.trim();
  if (!cleanId) return null;

  const db = requireFirestore();
  try {
    const snap = await getDoc(
      doc(db, FIRESTORE_COLLECTIONS.COMMUNITY_POSTS, cleanId)
    );
    if (!snap.exists()) return null;
    const parsed = parseCommunityPostDoc(
      snap.id,
      snap.data() as Record<string, unknown>
    );
    if (!parsed) return null;
    const [hydrated] = await hydrateLikedPostFlags([parsed]);
    return hydrated;
  } catch (error) {
    throw new Error(mapFirestoreErrorToMessage(error));
  }
}

export async function createCommunityPost(input: {
  category: CommunityPostCategory;
  content: string;
  selectedPet?: Pet | null;
}): Promise<FirestoreCommunityPost> {
  const user = getCurrentUser();
  if (!user?.uid) {
    throw new Error('Please sign in with Google to publish a post.');
  }

  const validation = validatePostInput({
    category: input.category,
    content: input.content,
  });
  if (!validation.valid) {
    throw new Error(validation.message);
  }

  const db = requireFirestore();
  const profile = await ensureMyCommunityProfile();
  const postId = `post-${user.uid.slice(0, 6)}-${Date.now()}-${Math.random()
    .toString(36)
    .slice(2, 6)}`;

  const petSummary: CommunityPetTag | null = input.selectedPet
    ? {
        petId: input.selectedPet.id,
        petName: input.selectedPet.name,
        species: input.selectedPet.species,
        breed: input.selectedPet.breed,
      }
    : null;

  const postRef = doc(db, FIRESTORE_COLLECTIONS.COMMUNITY_POSTS, postId);
  const profileRef = doc(
    db,
    FIRESTORE_COLLECTIONS.COMMUNITY_PROFILES,
    user.uid
  );

  try {
    const batch = writeBatch(db);
    batch.set(postRef, {
      id: postId,
      authorUid: user.uid,
      authorName: profile.displayName,
      authorUsername: profile.username,
      authorPhotoURL: profile.photoURL,
      category: input.category,
      content: validation.sanitizedContent,
      petSummary,
      likeCount: 0,
      commentCount: 0,
      moderationStatus: 'active',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    batch.update(profileRef, {
      postCount: profile.postCount + 1,
      updatedAt: serverTimestamp(),
    });
    await batch.commit();

    const created = await getCommunityPostById(postId);
    return (
      created ?? {
        id: postId,
        authorUid: user.uid,
        authorName: profile.displayName,
        authorUsername: profile.username,
        authorPhotoURL: profile.photoURL,
        category: input.category,
        content: validation.sanitizedContent,
        petSummary,
        likeCount: 0,
        commentCount: 0,
        moderationStatus: 'active',
        likedByMe: false,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      }
    );
  } catch (error) {
    throw new Error(mapFirestoreErrorToMessage(error));
  }
}

export async function updateCommunityPost(
  postId: string,
  updates: {
    category: CommunityPostCategory;
    content: string;
    selectedPet?: Pet | null;
  }
): Promise<void> {
  const user = getCurrentUser();
  if (!user?.uid) {
    throw new Error('Please sign in to edit your post.');
  }

  const validation = validatePostInput({
    category: updates.category,
    content: updates.content,
  });
  if (!validation.valid) {
    throw new Error(validation.message);
  }

  const petSummary: CommunityPetTag | null = updates.selectedPet
    ? {
        petId: updates.selectedPet.id,
        petName: updates.selectedPet.name,
        species: updates.selectedPet.species,
        breed: updates.selectedPet.breed,
      }
    : null;

  const db = requireFirestore();
  try {
    await updateDoc(doc(db, FIRESTORE_COLLECTIONS.COMMUNITY_POSTS, postId), {
      category: updates.category,
      content: validation.sanitizedContent,
      petSummary,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    throw new Error(mapFirestoreErrorToMessage(error));
  }
}

export async function deleteCommunityPost(postId: string): Promise<void> {
  const user = getCurrentUser();
  if (!user?.uid) {
    throw new Error('Please sign in to delete your post.');
  }

  const db = requireFirestore();
  const postRef = doc(db, FIRESTORE_COLLECTIONS.COMMUNITY_POSTS, postId);
  const profileRef = doc(
    db,
    FIRESTORE_COLLECTIONS.COMMUNITY_PROFILES,
    user.uid
  );

  try {
    const postSnap = await getDoc(postRef);
    if (!postSnap.exists()) return;
    if (String(postSnap.data().authorUid ?? '') !== user.uid) {
      throw new Error('You can only delete your own posts.');
    }

    await deleteDoc(postRef);

    // Best-effort counter update so a profile rule edge case never blocks deletion.
    try {
      const profileSnap = await getDoc(profileRef);
      if (profileSnap.exists()) {
        const count = Number(profileSnap.data().postCount ?? 0);
        await updateDoc(profileRef, {
          postCount: Math.max(0, count - 1),
          updatedAt: serverTimestamp(),
        });
      }
    } catch {
      // Non-blocking counter decrement
    }
  } catch (error) {
    throw new Error(mapFirestoreErrorToMessage(error));
  }
}

export async function togglePostLike(postId: string): Promise<{
  liked: boolean;
  likeCount: number;
}> {
  const user = getCurrentUser();
  if (!user?.uid) {
    throw new Error('Please sign in to like posts.');
  }

  const db = requireFirestore();
  const likeId = buildPostLikeId(postId, user.uid);
  const likeRef = doc(db, FIRESTORE_COLLECTIONS.POST_LIKES, likeId);
  const postRef = doc(db, FIRESTORE_COLLECTIONS.COMMUNITY_POSTS, postId);

  try {
    return await runTransaction(db, async (tx) => {
      const [likeSnap, postSnap] = await Promise.all([
        tx.get(likeRef),
        tx.get(postRef),
      ]);
      if (!postSnap.exists()) {
        throw new Error('This post is no longer available.');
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
          targetType: 'post',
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

export async function listPostComments(
  postId: string
): Promise<FirestorePostComment[]> {
  const db = requireFirestore();
  try {
    const q = query(
      collection(db, FIRESTORE_COLLECTIONS.POST_COMMENTS),
      where('postId', '==', postId.trim()),
      limit(120)
    );
    const snapshot = await getDocs(q);
    const comments: FirestorePostComment[] = [];
    snapshot.forEach((docSnap) => {
      const parsed = parsePostCommentDoc(
        docSnap.id,
        docSnap.data() as Record<string, unknown>
      );
      if (parsed) comments.push(parsed);
    });
    comments.sort((a, b) => a.createdAt.localeCompare(b.createdAt));
    return hydrateLikedCommentFlags(comments);
  } catch (error) {
    throw new Error(mapFirestoreErrorToMessage(error));
  }
}

export async function addPostComment(input: {
  post: FirestoreCommunityPost;
  text: string;
  parentComment?: FirestorePostComment | null;
}): Promise<FirestorePostComment> {
  const user = getCurrentUser();
  if (!user?.uid) {
    throw new Error('Please sign in to comment.');
  }

  const validation = validateCommentInput({ text: input.text });
  if (!validation.valid) {
    throw new Error(validation.message);
  }

  const db = requireFirestore();
  const commentId = `cmt-${user.uid.slice(0, 6)}-${Date.now()}-${Math.random()
    .toString(36)
    .slice(2, 6)}`;
  const actorName = sanitizeUserText(user.displayName ?? '') || 'Pet Parent';

  const commentRef = doc(db, FIRESTORE_COLLECTIONS.POST_COMMENTS, commentId);
  const postRef = doc(
    db,
    FIRESTORE_COLLECTIONS.COMMUNITY_POSTS,
    input.post.id
  );
  const parentRef = input.parentComment
    ? doc(db, FIRESTORE_COLLECTIONS.POST_COMMENTS, input.parentComment.id)
    : null;

  try {
    await runTransaction(db, async (tx) => {
      const postSnap = await tx.get(postRef);
      if (!postSnap.exists()) {
        throw new Error('This post is no longer available.');
      }

      const parentSnap = parentRef ? await tx.get(parentRef) : null;

      tx.set(commentRef, {
        id: commentId,
        postId: input.post.id,
        parentCommentId: input.parentComment?.id ?? null,
        authorUid: user.uid,
        authorName: actorName,
        authorPhotoURL: user.photoURL ?? null,
        text: validation.sanitizedText,
        likeCount: 0,
        replyCount: 0,
        moderationStatus: 'active',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });

      const currentCommentCount = Number(postSnap.data().commentCount ?? 0);
      tx.update(postRef, {
        commentCount: currentCommentCount + 1,
        updatedAt: serverTimestamp(),
      });

      if (parentRef && parentSnap?.exists()) {
        const currentReplies = Number(parentSnap.data().replyCount ?? 0);
        tx.update(parentRef, {
          replyCount: currentReplies + 1,
          updatedAt: serverTimestamp(),
        });
      }
    });

    if (input.parentComment) {
      await createCommunityNotification({
        recipientUid: input.parentComment.authorUid,
        actorName,
        type: 'reply',
        targetId: input.post.id,
        title: 'New reply to your comment',
        body: `${actorName} replied: "${validation.sanitizedText.slice(0, 70)}"`,
      });
    } else {
      await createCommunityNotification({
        recipientUid: input.post.authorUid,
        actorName,
        type: 'comment',
        targetId: input.post.id,
        title: 'New comment on your post',
        body: `${actorName} commented: "${validation.sanitizedText.slice(0, 70)}"`,
      });
    }

    return {
      id: commentId,
      postId: input.post.id,
      parentCommentId: input.parentComment?.id ?? null,
      authorUid: user.uid,
      authorName: actorName,
      authorPhotoURL: user.photoURL ?? null,
      text: validation.sanitizedText,
      likeCount: 0,
      replyCount: 0,
      moderationStatus: 'active',
      likedByMe: false,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };
  } catch (error) {
    throw new Error(mapFirestoreErrorToMessage(error));
  }
}

export async function updatePostComment(
  commentId: string,
  text: string
): Promise<void> {
  const user = getCurrentUser();
  if (!user?.uid) {
    throw new Error('Please sign in to edit your comment.');
  }

  const validation = validateCommentInput({ text });
  if (!validation.valid) {
    throw new Error(validation.message);
  }

  const db = requireFirestore();
  try {
    await updateDoc(doc(db, FIRESTORE_COLLECTIONS.POST_COMMENTS, commentId), {
      text: validation.sanitizedText,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    throw new Error(mapFirestoreErrorToMessage(error));
  }
}

export async function deletePostComment(
  comment: FirestorePostComment
): Promise<void> {
  const user = getCurrentUser();
  if (!user?.uid) {
    throw new Error('Please sign in to delete your comment.');
  }

  const db = requireFirestore();
  const commentRef = doc(db, FIRESTORE_COLLECTIONS.POST_COMMENTS, comment.id);
  const postRef = doc(db, FIRESTORE_COLLECTIONS.COMMUNITY_POSTS, comment.postId);

  try {
    await runTransaction(db, async (tx) => {
      const [commentSnap, postSnap] = await Promise.all([
        tx.get(commentRef),
        tx.get(postRef),
      ]);
      if (!commentSnap.exists()) return;
      tx.delete(commentRef);
      if (postSnap.exists()) {
        const count = Number(postSnap.data().commentCount ?? 0);
        tx.update(postRef, {
          commentCount: Math.max(0, count - 1),
          updatedAt: serverTimestamp(),
        });
      }
    });
  } catch (error) {
    throw new Error(mapFirestoreErrorToMessage(error));
  }
}

export async function toggleCommentLike(commentId: string): Promise<{
  liked: boolean;
  likeCount: number;
}> {
  const user = getCurrentUser();
  if (!user?.uid) {
    throw new Error('Please sign in to like comments.');
  }

  const db = requireFirestore();
  const likeId = buildCommentLikeId(commentId, user.uid);
  const likeRef = doc(db, FIRESTORE_COLLECTIONS.POST_LIKES, likeId);
  const commentRef = doc(db, FIRESTORE_COLLECTIONS.POST_COMMENTS, commentId);

  try {
    return await runTransaction(db, async (tx) => {
      const [likeSnap, commentSnap] = await Promise.all([
        tx.get(likeRef),
        tx.get(commentRef),
      ]);
      if (!commentSnap.exists()) {
        throw new Error('This comment is no longer available.');
      }

      const currentCount = Number(commentSnap.data().likeCount ?? 0);
      if (likeSnap.exists()) {
        const nextCount = Math.max(0, currentCount - 1);
        tx.delete(likeRef);
        tx.update(commentRef, {
          likeCount: nextCount,
          updatedAt: serverTimestamp(),
        });
        return { liked: false, likeCount: nextCount };
      } else {
        const nextCount = currentCount + 1;
        tx.set(likeRef, {
          id: likeId,
          targetType: 'comment',
          targetId: commentId,
          userId: user.uid,
          createdAt: serverTimestamp(),
        });
        tx.update(commentRef, {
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
