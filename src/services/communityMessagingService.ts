import {
  collection,
  doc,
  DocumentSnapshot,
  getDoc,
  getDocs,
  limit,
  orderBy,
  query,
  runTransaction,
  serverTimestamp,
  setDoc,
  startAfter,
  updateDoc,
  where,
} from 'firebase/firestore';

import { getCurrentUser } from '@/services/authService';
import {
  buildBlockId,
  buildConversationId,
  parseConversationDoc,
  parseMessageDoc,
  sanitizeUserText,
  validateMessageInput,
} from '@/services/communityCore';
import { createCommunityNotification } from '@/services/communityNotificationService';
import {
  FIRESTORE_COLLECTIONS,
  requireFirestore,
} from '@/services/firestoreService';
import { mapFirestoreErrorToMessage } from '@/services/migrationCore';
import type {
  CommunityProfile,
  DirectConversation,
  DirectMessage,
} from '@/types/community';

export interface MessagesPage {
  items: DirectMessage[];
  nextCursor: DocumentSnapshot | null;
  hasMore: boolean;
}

export async function listMyConversations(): Promise<DirectConversation[]> {
  const user = getCurrentUser();
  if (!user?.uid) return [];

  const db = requireFirestore();
  try {
    const q = query(
      collection(db, FIRESTORE_COLLECTIONS.CONVERSATIONS),
      where('participantUids', 'array-contains', user.uid),
      limit(50)
    );
    const snapshot = await getDocs(q);
    const items: DirectConversation[] = [];
    snapshot.forEach((docSnap) => {
      const parsed = parseConversationDoc(
        docSnap.id,
        docSnap.data() as Record<string, unknown>
      );
      if (parsed) items.push(parsed);
    });
    items.sort((a, b) => b.lastMessageAt.localeCompare(a.lastMessageAt));
    return items;
  } catch (error) {
    throw new Error(mapFirestoreErrorToMessage(error));
  }
}

export async function getConversationById(
  conversationId: string
): Promise<DirectConversation | null> {
  const cleanId = conversationId.trim();
  if (!cleanId) return null;

  const db = requireFirestore();
  try {
    const snap = await getDoc(
      doc(db, FIRESTORE_COLLECTIONS.CONVERSATIONS, cleanId)
    );
    if (!snap.exists()) return null;
    return parseConversationDoc(
      snap.id,
      snap.data() as Record<string, unknown>
    );
  } catch (error) {
    throw new Error(mapFirestoreErrorToMessage(error));
  }
}

export async function getOrCreateConversation(
  recipient: CommunityProfile
): Promise<DirectConversation> {
  const user = getCurrentUser();
  if (!user?.uid) {
    throw new Error('Please sign in to message community members.');
  }
  if (user.uid === recipient.uid) {
    throw new Error('You cannot start a direct chat with yourself.');
  }

  const db = requireFirestore();
  const blockSnap = await getDoc(
    doc(
      db,
      FIRESTORE_COLLECTIONS.USER_BLOCKS,
      buildBlockId(user.uid, recipient.uid)
    )
  ).catch(() => null);

  if (blockSnap?.exists()) {
    throw new Error('Unblock this member before sending them a message.');
  }

  const conversationId = buildConversationId(user.uid, recipient.uid);
  const convRef = doc(db, FIRESTORE_COLLECTIONS.CONVERSATIONS, conversationId);

  try {
    const existing = await getDoc(convRef);
    if (existing.exists()) {
      const parsed = parseConversationDoc(
        existing.id,
        existing.data() as Record<string, unknown>
      );
      if (parsed) return parsed;
    }

    const myName = sanitizeUserText(user.displayName ?? '') || 'Pet Parent';
    const participantUids = [user.uid, recipient.uid].sort();
    const participantProfiles = {
      [user.uid]: {
        displayName: myName,
        photoURL: user.photoURL ?? null,
      },
      [recipient.uid]: {
        displayName: recipient.displayName,
        photoURL: recipient.photoURL ?? null,
      },
    };
    const unreadCounts = {
      [user.uid]: 0,
      [recipient.uid]: 0,
    };

    await setDoc(convRef, {
      id: conversationId,
      participantUids,
      participantProfiles,
      lastMessageText: '',
      lastMessageSenderUid: '',
      lastMessageAt: serverTimestamp(),
      unreadCounts,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    const created = await getConversationById(conversationId);
    return (
      created ?? {
        id: conversationId,
        participantUids,
        participantProfiles,
        lastMessageText: '',
        lastMessageSenderUid: '',
        lastMessageAt: new Date().toISOString(),
        unreadCounts,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      }
    );
  } catch (error) {
    throw new Error(mapFirestoreErrorToMessage(error));
  }
}

export async function listConversationMessagesPage(
  conversationId: string,
  options?: { pageSize?: number; cursor?: DocumentSnapshot | null }
): Promise<MessagesPage> {
  const pageSize = options?.pageSize ?? 30;
  const db = requireFirestore();
  const messagesCol = collection(
    db,
    FIRESTORE_COLLECTIONS.CONVERSATIONS,
    conversationId.trim(),
    FIRESTORE_COLLECTIONS.MESSAGES
  );

  try {
    const q = options?.cursor
      ? query(
          messagesCol,
          orderBy('createdAt', 'desc'),
          startAfter(options.cursor),
          limit(pageSize + 1)
        )
      : query(
          messagesCol,
          orderBy('createdAt', 'desc'),
          limit(pageSize + 1)
        );

    const snapshot = await getDocs(q);
    const docs = snapshot.docs;
    const hasMore = docs.length > pageSize;
    const slice = hasMore ? docs.slice(0, pageSize) : docs;

    const parsedItems: DirectMessage[] = [];
    for (const docSnap of slice) {
      const parsed = parseMessageDoc(
        docSnap.id,
        conversationId,
        docSnap.data() as Record<string, unknown>
      );
      if (parsed) parsedItems.push(parsed);
    }

    parsedItems.reverse();
    return {
      items: parsedItems,
      nextCursor: slice.length > 0 ? slice[slice.length - 1] : null,
      hasMore,
    };
  } catch (error) {
    throw new Error(mapFirestoreErrorToMessage(error));
  }
}

export async function sendDirectMessage(input: {
  conversationId: string;
  text: string;
}): Promise<DirectMessage> {
  const user = getCurrentUser();
  if (!user?.uid) {
    throw new Error('Please sign in to send messages.');
  }

  const validation = validateMessageInput(input.text);
  if (!validation.valid) {
    throw new Error(validation.message);
  }

  const db = requireFirestore();
  const convRef = doc(
    db,
    FIRESTORE_COLLECTIONS.CONVERSATIONS,
    input.conversationId.trim()
  );
  const messageId = `msg-${user.uid.slice(0, 6)}-${Date.now()}-${Math.random()
    .toString(36)
    .slice(2, 6)}`;
  const msgRef = doc(
    db,
    FIRESTORE_COLLECTIONS.CONVERSATIONS,
    input.conversationId.trim(),
    FIRESTORE_COLLECTIONS.MESSAGES,
    messageId
  );
  const senderName = sanitizeUserText(user.displayName ?? '') || 'Pet Parent';

  let recipientUid: string | null = null;

  try {
    await runTransaction(db, async (tx) => {
      const convSnap = await tx.get(convRef);
      if (!convSnap.exists()) {
        throw new Error('Conversation not found.');
      }

      const data = convSnap.data() as Record<string, unknown>;
      const participants = Array.isArray(data.participantUids)
        ? data.participantUids.map(String)
        : [];
      if (!participants.includes(user.uid)) {
        throw new Error('You do not have permission to send messages here.');
      }

      recipientUid = participants.find((id) => id !== user.uid) ?? null;
      const existingUnread =
        data.unreadCounts && typeof data.unreadCounts === 'object'
          ? { ...(data.unreadCounts as Record<string, number>) }
          : {};
      existingUnread[user.uid] = 0;
      if (recipientUid) {
        existingUnread[recipientUid] = Number(existingUnread[recipientUid] ?? 0) + 1;
      }

      tx.set(msgRef, {
        id: messageId,
        conversationId: input.conversationId.trim(),
        senderUid: user.uid,
        senderName,
        text: validation.sanitizedText,
        createdAt: serverTimestamp(),
      });

      tx.update(convRef, {
        lastMessageText: validation.sanitizedText.slice(0, 120),
        lastMessageSenderUid: user.uid,
        lastMessageAt: serverTimestamp(),
        unreadCounts: existingUnread,
        updatedAt: serverTimestamp(),
      });
    });

    if (recipientUid) {
      await createCommunityNotification({
        recipientUid,
        actorName: senderName,
        type: 'message',
        targetId: input.conversationId.trim(),
        title: `Message from ${senderName}`,
        body: validation.sanitizedText.slice(0, 90),
      });
    }

    return {
      id: messageId,
      conversationId: input.conversationId.trim(),
      senderUid: user.uid,
      senderName,
      text: validation.sanitizedText,
      createdAt: new Date().toISOString(),
    };
  } catch (error) {
    throw new Error(mapFirestoreErrorToMessage(error));
  }
}

export async function markConversationRead(
  conversationId: string
): Promise<void> {
  const user = getCurrentUser();
  if (!user?.uid) return;

  const db = requireFirestore();
  try {
    await updateDoc(
      doc(db, FIRESTORE_COLLECTIONS.CONVERSATIONS, conversationId.trim()),
      {
        [`unreadCounts.${user.uid}`]: 0,
        updatedAt: serverTimestamp(),
      }
    );
  } catch {
    // Non-blocking
  }
}
