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

import {
  parseAdoptionNotificationDoc,
  sanitizeAdoptionText,
} from '@/services/adoptionCore';
import { getCurrentUser } from '@/services/authService';
import {
  FIRESTORE_COLLECTIONS,
  requireFirestore,
} from '@/services/firestoreService';
import { mapFirestoreErrorToMessage } from '@/services/migrationCore';
import {
  configureNotifications,
  getNotificationPermissionStatus,
} from '@/services/notificationService';
import type {
  AdoptionNotificationItem,
  AdoptionNotificationType,
} from '@/types/adoption';

const DELIVERED_ADOPTION_ALERTS_KEY = '@playwithpet_adoption_notifs_v1';

async function getDeliveredIds(): Promise<Set<string>> {
  try {
    const raw = await AsyncStorage.getItem(DELIVERED_ADOPTION_ALERTS_KEY);
    if (!raw) return new Set();
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? new Set(parsed.map(String)) : new Set();
  } catch {
    return new Set();
  }
}

async function saveDeliveredIds(ids: Set<string>): Promise<void> {
  try {
    await AsyncStorage.setItem(
      DELIVERED_ADOPTION_ALERTS_KEY,
      JSON.stringify(Array.from(ids).slice(-150))
    );
  } catch {
    // Non-blocking
  }
}

export async function createAdoptionNotification(input: {
  recipientUid: string;
  actorName: string;
  type: AdoptionNotificationType;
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
    : `adopt-notif-${actor.uid}-${Date.now()}-${Math.random()
        .toString(36)
        .slice(2, 6)}`;

  try {
    await setDoc(
      doc(db, FIRESTORE_COLLECTIONS.ADOPTION_NOTIFICATIONS, docId),
      {
        id: docId,
        recipientUid: input.recipientUid.trim(),
        actorUid: actor.uid,
        actorName: sanitizeAdoptionText(input.actorName) || 'Member',
        type: input.type,
        targetId: input.targetId.trim(),
        title: sanitizeAdoptionText(input.title).slice(0, 120),
        body: sanitizeAdoptionText(input.body).slice(0, 220),
        read: false,
        createdAt: serverTimestamp(),
      }
    );
  } catch {
    // Non-blocking
  }
}

export async function listAdoptionNotifications(): Promise<
  AdoptionNotificationItem[]
> {
  const user = getCurrentUser();
  if (!user?.uid) return [];

  const db = requireFirestore();
  try {
    const q = query(
      collection(db, FIRESTORE_COLLECTIONS.ADOPTION_NOTIFICATIONS),
      where('recipientUid', '==', user.uid),
      limit(40)
    );
    const snapshot = await getDocs(q);
    const items: AdoptionNotificationItem[] = [];
    snapshot.forEach((docSnap) => {
      const parsed = parseAdoptionNotificationDoc(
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

export async function markAdoptionNotificationRead(
  notificationId: string
): Promise<void> {
  const db = requireFirestore();
  try {
    await updateDoc(
      doc(db, FIRESTORE_COLLECTIONS.ADOPTION_NOTIFICATIONS, notificationId),
      { read: true }
    );
  } catch (error) {
    throw new Error(mapFirestoreErrorToMessage(error));
  }
}

export async function markAllAdoptionNotificationsRead(
  items: AdoptionNotificationItem[]
): Promise<void> {
  const unread = items.filter((item) => !item.read);
  if (unread.length === 0) return;

  const db = requireFirestore();
  try {
    const batch = writeBatch(db);
    unread.slice(0, 45).forEach((item) => {
      batch.update(
        doc(db, FIRESTORE_COLLECTIONS.ADOPTION_NOTIFICATIONS, item.id),
        { read: true }
      );
    });
    await batch.commit();
  } catch (error) {
    throw new Error(mapFirestoreErrorToMessage(error));
  }
}

export async function deleteAdoptionNotification(
  notificationId: string
): Promise<void> {
  const db = requireFirestore();
  try {
    await deleteDoc(
      doc(db, FIRESTORE_COLLECTIONS.ADOPTION_NOTIFICATIONS, notificationId)
    );
  } catch (error) {
    throw new Error(mapFirestoreErrorToMessage(error));
  }
}

/**
 * Fires deduplicated local Expo notifications for unread adoption/lost-found events
 * when notificationsEnabled is active. Cross-device background push requires a server backend.
 */
export async function syncLocalAdoptionAlerts(
  items: AdoptionNotificationItem[],
  notificationsEnabled: boolean
): Promise<void> {
  if (!notificationsEnabled || Platform.OS === 'web') return;
  const unread = items.filter((item) => !item.read);
  if (unread.length === 0) return;

  const perm = await getNotificationPermissionStatus();
  if (!perm.granted) return;

  configureNotifications();
  const delivered = await getDeliveredIds();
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
      // Ignore in unsupported runtime
    }
  }

  if (changed) {
    await saveDeliveredIds(delivered);
  }
}
