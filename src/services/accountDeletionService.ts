import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Notifications from 'expo-notifications';
import {
  collection,
  doc,
  DocumentReference,
  getDocs,
  query,
  where,
  writeBatch,
} from 'firebase/firestore';
import { Platform } from 'react-native';

import { getFirebaseAuth } from '@/config/firebase';
import { getDatabase } from '@/database/database';
import * as petRepo from '@/database/repositories/petRepository';
import {
  ACCOUNT_DELETION_CONFIRMATION_WORD,
  isAccountDeletionPhraseValid,
  requiresProactiveReauth,
} from '@/services/accountDeletionCore';
import {
  deleteFirebaseAuthUser,
  reauthenticateCurrentUserWithGoogle,
} from '@/services/authService';
import { FIRESTORE_COLLECTIONS, requireFirestore } from '@/services/firestoreService';
import { deleteManagedMediaFile } from '@/services/imageService';
import { mapFirestoreErrorToMessage } from '@/services/migrationCore';

export {
  ACCOUNT_DELETION_CONFIRMATION_WORD,
  isAccountDeletionPhraseValid,
  requiresProactiveReauth,
};

const MAX_BATCH_OPS = 400;

export type AccountDeletionStage =
  | 'verifying'
  | 'reauthenticating'
  | 'deleting_cloud_data'
  | 'clearing_local_data'
  | 'deleting_auth_account'
  | 'completed';

export interface AccountDeletionResult {
  uid: string;
  deletedCloudDocuments: number;
  erasedLocalSqlite: boolean;
  retainedCategories: string[];
}

async function commitDeleteBatch(refs: DocumentReference[]): Promise<number> {
  if (refs.length === 0) return 0;
  const db = requireFirestore();
  let deleted = 0;

  for (let i = 0; i < refs.length; i += MAX_BATCH_OPS) {
    const chunk = refs.slice(i, i + MAX_BATCH_OPS);
    const batch = writeBatch(db);
    chunk.forEach((ref) => batch.delete(ref));
    await batch.commit();
    deleted += chunk.length;
  }

  return deleted;
}

async function collectQueryDocRefs(
  collectionName: string,
  field: string,
  op: '==' | 'array-contains',
  value: string
): Promise<DocumentReference[]> {
  try {
    const db = requireFirestore();
    const snap = await getDocs(
      query(collection(db, collectionName), where(field, op, value))
    );
    return snap.docs.map((item) => item.ref);
  } catch {
    return [];
  }
}

async function deleteAllOwnedCloudData(uid: string): Promise<number> {
  const db = requireFirestore();
  let deletedCount = 0;

  // 1. Private pet subcollections & pets under users/{uid}/pets
  try {
    const petsSnap = await getDocs(
      collection(db, FIRESTORE_COLLECTIONS.USERS, uid, FIRESTORE_COLLECTIONS.PETS)
    );
    const petChildRefs: DocumentReference[] = [];
    const petDocRefs: DocumentReference[] = [];

    for (const petDoc of petsSnap.docs) {
      petDocRefs.push(petDoc.ref);
      const subcollections = [
        FIRESTORE_COLLECTIONS.HEALTH_RECORDS,
        FIRESTORE_COLLECTIONS.VACCINATIONS,
        FIRESTORE_COLLECTIONS.MEDICATIONS,
        FIRESTORE_COLLECTIONS.APPOINTMENTS,
      ];
      for (const sub of subcollections) {
        const subSnap = await getDocs(
          collection(
            db,
            FIRESTORE_COLLECTIONS.USERS,
            uid,
            FIRESTORE_COLLECTIONS.PETS,
            petDoc.id,
            sub
          )
        );
        subSnap.docs.forEach((d) => petChildRefs.push(d.ref));
      }
    }

    deletedCount += await commitDeleteBatch(petChildRefs);
    deletedCount += await commitDeleteBatch(petDocRefs);
  } catch {
    // Continue cleaning remaining user collections
  }

  // 2. Private service bookings under users/{uid}/serviceBookings
  try {
    const privateBookingsSnap = await getDocs(
      collection(db, FIRESTORE_COLLECTIONS.USERS, uid, 'serviceBookings')
    );
    deletedCount += await commitDeleteBatch(
      privateBookingsSnap.docs.map((d) => d.ref)
    );
  } catch {
    // Continue cleanup
  }

  // 3. Conversations & messages where user is a participant (delete messages first)
  try {
    const convRefs = await collectQueryDocRefs(
      FIRESTORE_COLLECTIONS.CONVERSATIONS,
      'participantUids',
      'array-contains',
      uid
    );
    const messageRefs: DocumentReference[] = [];
    for (const convRef of convRefs) {
      const msgSnap = await getDocs(
        collection(db, FIRESTORE_COLLECTIONS.CONVERSATIONS, convRef.id, FIRESTORE_COLLECTIONS.MESSAGES)
      );
      msgSnap.docs.forEach((m) => messageRefs.push(m.ref));
    }
    deletedCount += await commitDeleteBatch(messageRefs);
    deletedCount += await commitDeleteBatch(convRefs);
  } catch {
    // Continue cleanup
  }

  // 4. Community, Service Bookings, Reviews, Adoption, Lost/Found, Notifications owned by UID
  const ownershipQueries: Array<{
    collectionName: string;
    field: string;
  }> = [
    { collectionName: FIRESTORE_COLLECTIONS.COMMUNITY_POSTS, field: 'authorUid' },
    { collectionName: FIRESTORE_COLLECTIONS.POST_LIKES, field: 'userId' },
    { collectionName: FIRESTORE_COLLECTIONS.POST_COMMENTS, field: 'authorUid' },
    { collectionName: FIRESTORE_COLLECTIONS.USER_FOLLOWS, field: 'followerUid' },
    { collectionName: FIRESTORE_COLLECTIONS.USER_BLOCKS, field: 'blockerUid' },
    { collectionName: FIRESTORE_COLLECTIONS.GROUP_MEMBERS, field: 'userId' },
    { collectionName: FIRESTORE_COLLECTIONS.GROUP_POSTS, field: 'authorUid' },
    { collectionName: FIRESTORE_COLLECTIONS.COMMUNITY_GROUPS, field: 'creatorUid' },
    {
      collectionName: FIRESTORE_COLLECTIONS.COMMUNITY_NOTIFICATIONS,
      field: 'recipientUid',
    },
    { collectionName: 'serviceBookings', field: 'ownerUid' },
    { collectionName: 'providerReviews', field: 'authorUid' },
    { collectionName: FIRESTORE_COLLECTIONS.ADOPTION_LISTINGS, field: 'ownerUid' },
    {
      collectionName: FIRESTORE_COLLECTIONS.ADOPTION_APPLICATIONS,
      field: 'applicantUid',
    },
    { collectionName: FIRESTORE_COLLECTIONS.LOST_FOUND_REPORTS, field: 'ownerUid' },
    {
      collectionName: FIRESTORE_COLLECTIONS.ADOPTION_NOTIFICATIONS,
      field: 'recipientUid',
    },
    {
      collectionName: FIRESTORE_COLLECTIONS.VERIFICATION_REQUESTS,
      field: 'requesterUid',
    },
  ];

  const collectedRefs = await Promise.all(
    ownershipQueries.map((entry) =>
      collectQueryDocRefs(entry.collectionName, entry.field, '==', uid)
    )
  );
  for (const refs of collectedRefs) {
    deletedCount += await commitDeleteBatch(refs);
  }

  // 5. Community public profile & root user account doc
  try {
    deletedCount += await commitDeleteBatch([
      doc(db, FIRESTORE_COLLECTIONS.COMMUNITY_PROFILES, uid),
    ]);
  } catch {
    // Profile doc may not exist if user never visited Community
  }

  try {
    await commitDeleteBatch([doc(db, FIRESTORE_COLLECTIONS.USERS, uid)]);
    deletedCount += 1;
  } catch (error) {
    throw new Error(mapFirestoreErrorToMessage(error));
  }

  return deletedCount;
}

async function clearLocalDeviceState(uid: string, eraseLocalSqlite: boolean): Promise<void> {
  if (Platform.OS !== 'web') {
    await Notifications.cancelAllScheduledNotificationsAsync().catch(() => undefined);
  }

  const asyncKeys = [
    '@playwithpet_manual_area_v1',
    '@playwithpet_recent_providers_v1',
    `@playwithpet_sync_summary_${uid}`,
  ];
  await AsyncStorage.multiRemove(asyncKeys).catch(() => undefined);

  const db = await getDatabase();
  if (eraseLocalSqlite) {
    const existingPets = await petRepo.getAllPets().catch(() => []);
    for (const pet of existingPets) {
      if (pet.photoUri) {
        try {
          deleteManagedMediaFile(pet.photoUri);
        } catch {
          // Non-blocking cleanup
        }
      }
    }

    await db.withTransactionAsync(async () => {
      await db.runAsync('DELETE FROM appointments;');
      await db.runAsync('DELETE FROM medications;');
      await db.runAsync('DELETE FROM vaccinations;');
      await db.runAsync('DELETE FROM health_records;');
      await db.runAsync('DELETE FROM pets;');
      await db.runAsync('DELETE FROM migration_sync_state;');
      await db.runAsync('DELETE FROM app_metadata;');
    });
  } else {
    await db
      .runAsync('DELETE FROM migration_sync_state WHERE ownerUid = ?;', [uid])
      .catch(() => undefined);
  }
}

/**
 * Performs complete, Google Play-compliant account deletion:
 * 1. Verifies identity via Google reauthentication if the session is older than 4 minutes.
 * 2. Deletes all user-owned Firestore documents while still authenticated.
 * 3. Permanently deletes the Firebase Authentication account.
 * 4. Clears scheduled local notifications, sync state, and (when selected) SQLite pet records.
 */
export async function deleteUserAccountCompletely(options: {
  uid: string;
  eraseLocalSqlite?: boolean;
  onProgress?: (stage: AccountDeletionStage) => void;
}): Promise<AccountDeletionResult> {
  const { uid, eraseLocalSqlite = true, onProgress } = options;
  onProgress?.('verifying');

  const auth = getFirebaseAuth();
  const currentUser = auth?.currentUser ?? null;
  if (!auth || !currentUser || currentUser.uid !== uid) {
    throw new Error('Please sign in again before deleting your account.');
  }

  if (requiresProactiveReauth(currentUser.metadata?.lastSignInTime)) {
    onProgress?.('reauthenticating');
    const reauth = await reauthenticateCurrentUserWithGoogle();
    if (reauth.status === 'cancelled') {
      throw new Error(
        'Google verification was cancelled. No account data was deleted.'
      );
    }
    if (reauth.status === 'error') {
      throw new Error(reauth.message);
    }
  }

  onProgress?.('deleting_cloud_data');
  const deletedCloudDocuments = await deleteAllOwnedCloudData(uid);

  onProgress?.('deleting_auth_account');
  await deleteFirebaseAuthUser(currentUser);

  onProgress?.('clearing_local_data');
  await clearLocalDeviceState(uid, eraseLocalSqlite);

  onProgress?.('completed');
  return {
    uid,
    deletedCloudDocuments,
    erasedLocalSqlite: eraseLocalSqlite,
    retainedCategories: [
      'Anonymized safety and abuse reports (contentReports / listingReports) retained solely for platform integrity and animal-welfare enforcement.',
    ],
  };
}
