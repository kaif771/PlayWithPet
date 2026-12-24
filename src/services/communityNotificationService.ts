import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Notifications from 'expo-notifications';
import {
  collection,
  deleteDoc,
  doc,
  getDocs,
  limit,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import { Platform } from 'react-native';

import { getCurrentUser } from '@/services/authService';
import {
  parseNotificationDoc,
  sanitizeUserText,
} from '@/services/communityCore';
import {
  FIRESTORE_COLLECTIONS,
  requireFirestore,
} from '@/services/firestoreService';
import { mapFirestoreErrorToMessage } from '@/services/migrationCore';
import {
  getNotificationPermissionStatus,
  configureNotifications,
} from '@/services/notificationService';
import type {
  CommunityNotificationItem,
  CommunityNotificationType,
} from '@/types/community';

const DELIVERED_ALERTS_KEY = '@playwithpet_comm_notifs_v1';

async function getDeliveredAlertIds(): Promise<Set<string>> {
  try {
    const raw = await AsyncStorage.getItem(DELIVERED_ALERTS_KEY);
    if (!raw) return new Set();
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? new Set(parsed.map(String)) : new Set();
  } catch {
    return new Set();
  }
}

async function recordDeliveredAlertIds(ids: Set<string>): Promise<void> {
  try {
    const list = Array.from(ids).slice(-150);
    await AsyncStorage.setItem(DELIVERED_ALERTS_KEY, JSON.stringify(list));
  } catch {
    // Non-blocking
  }
}

export async function createCommunityNotification(input: {
  recipientUid: string;
  actorName: string;
  type: CommunityNotificationType;
  targetId: string;
  title: string;
  body: string;
  dedupeKey?: string;
}): Promise<void> {
  const actor = getCurrentUser();
  if (!actor?.uid || !input.recipientUid || actor.uid === input.recipientUid) {
    return;
  }

  const db = requireFirestore();
  const docId = input.dedupeKey
    ? input.dedupeKey.replace(/[^a-zA-Z0-9_-]/g, '_')
    : `notif-${actor.uid}-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;

  try {
    await setDoc(
      doc(db, FIRESTORE_COLLECTIONS.COMMUNITY_NOTIFICATIONS, docId),
      {
        id: docId,
        recipientUid: input.recipientUid.trim(),
        actorUid: actor.uid,
        actorName: sanitizeUserText(input.actorName) || 'Pet Parent',
        type: input.type,
        targetId: input.targetId.trim(),
        title: sanitizeUserText(input.title).slice(0, 120),
        body: sanitizeUserText(input.body).slice(0, 220),
        read: false,
        createdAt: serverTimestamp(),
      }
    );
  } catch {
    // Notifications must not break primary social actions if network hiccups
  }
}

export async function listCommunityNotifications(): Promise<
  CommunityNotificationItem[]
> {
  const user = getCurrentUser();
  if (!user?.uid) return [];

  const db = requireFirestore();
  try {
    const q = query(
      collection(db, FIRESTORE_COLLECTIONS.COMMUNITY_NOTIFICATIONS),
      where('recipientUid', '==', user.uid),
      limit(40)
    );
    const snapshot = await getDocs(q);
    const items: CommunityNotificationItem[] = [];
    snapshot.forEach((docSnap) => {
      const parsed = parseNotificationDoc(
        docSnap.id,
        docSnap.data() as Record<string, unknown>
      );
      if (parsed) {
        items.push(parsed);
      }
    });
    items.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
    return items;
  } catch (error) {
    throw new Error(mapFirestoreErrorToMessage(error));
  }
}

export async function markCommunityNotificationRead(
  notificationId: string
): Promise<void> {
  const db = requireFirestore();
  try {
    await updateDoc(
      doc(db, FIRESTORE_COLLECTIONS.COMMUNITY_NOTIFICATIONS, notificationId),
      { read: true }
    );
  } catch (error) {
    throw new Error(mapFirestoreErrorToMessage(error));
  }
}

export async function markAllCommunityNotificationsRead(
  items: CommunityNotificationItem[]
): Promise<void> {
  const unread = items.filter((item) => !item.read);
  if (unread.length === 0) return;

  const db = requireFirestore();
  try {
    const batch = writeBatch(db);
    unread.slice(0, 45).forEach((item) => {
      batch.update(
        doc(db, FIRESTORE_COLLECTIONS.COMMUNITY_NOTIFICATIONS, item.id),
        { read: true }
      );
    });
    await batch.commit();
  } catch (error) {
    throw new Error(mapFirestoreErrorToMessage(error));
  }
}

export async function deleteCommunityNotification(
  notificationId: string
): Promise<void> {
  const db = requireFirestore();
  try {
    await deleteDoc(
      doc(db, FIRESTORE_COLLECTIONS.COMMUNITY_NOTIFICATIONS, notificationId)
    );
  } catch (error) {
    throw new Error(mapFirestoreErrorToMessage(error));
  }
}

/**
 * Triggers non-duplicate local device notifications for new unread Firestore
 * community notifications when the user has local alerts enabled.
 * Note: Cross-device background push notifications require a trusted backend (FCM).
 */
export async function syncLocalCommunityAlerts(
  items: CommunityNotificationItem[],
  notificationsEnabled: boolean
): Promise<void> {
  if (!notificationsEnabled || Platform.OS === 'web') return;
  const unread = items.filter((item) => !item.read);
  if (unread.length === 0) return;

  const perm = await getNotificationPermissionStatus();
  if (!perm.granted) return;

  configureNotifications();
  const delivered = await getDeliveredAlertIds();
  let changed = false;

  for (const item of unread.slice(0, 3)) {
    if (delivered.has(item.id)) continue;
    try {
      await Notifications.scheduleNotificationAsync({
        content: {
          title: item.title,
          body: item.body,
          sound: true,
          data: { type: item.type, targetId: item.targetId },
        },
        trigger: null,
      });
      delivered.add(item.id);
      changed = true;
    } catch {
      // Ignore scheduling failures in background/test runtimes
    }
  }

  if (changed) {
    await recordDeliveredAlertIds(delivered);
  }
}
