import { User } from 'firebase/auth';
import {
  doc,
  getDoc,
  runTransaction,
  serverTimestamp,
} from 'firebase/firestore';

import { getFirebaseFirestore } from '@/config/firebase';
import { FIRESTORE_COLLECTIONS } from '@/services/firestoreService';
import { AccountStatus, FirestoreUserDocument } from '@/types/firestore';

export interface ResolvedUserProfile {
  uid: string;
  displayName: string | null;
  email: string | null;
  photoURL: string | null;
  provider: string;
  accountStatus: AccountStatus;
}

function resolveProviderId(user: User): string {
  const googleProvider = user.providerData.find(
    (entry) => entry?.providerId === 'google.com'
  );
  return googleProvider?.providerId ?? user.providerData[0]?.providerId ?? 'google.com';
}

/**
 * Creates `users/{uid}` on first sign-in or updates `updatedAt` on subsequent logins
 * while preserving the original `createdAt` and any existing user fields.
 */
export async function upsertUserProfileOnSignIn(
  firebaseUser: User
): Promise<ResolvedUserProfile> {
  const fallback: ResolvedUserProfile = {
    uid: firebaseUser.uid,
    displayName: firebaseUser.displayName,
    email: firebaseUser.email,
    photoURL: firebaseUser.photoURL,
    provider: resolveProviderId(firebaseUser),
    accountStatus: 'active',
  };

  const db = getFirebaseFirestore();
  if (!db) {
    return fallback;
  }

  const userRef = doc(db, FIRESTORE_COLLECTIONS.USERS, firebaseUser.uid);

  const resolved = await runTransaction(db, async (transaction) => {
    const snapshot = await transaction.get(userRef);

    if (!snapshot.exists()) {
      const newProfile: FirestoreUserDocument = {
        uid: firebaseUser.uid,
        displayName: firebaseUser.displayName ?? null,
        email: firebaseUser.email ?? null,
        photoURL: firebaseUser.photoURL ?? null,
        provider: fallback.provider,
        accountStatus: 'active',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      };
      transaction.set(userRef, newProfile);
      return fallback;
    }

    const existing = snapshot.data() as Partial<FirestoreUserDocument>;
    const nextDisplayName = existing.displayName ?? firebaseUser.displayName ?? null;
    const nextEmail = firebaseUser.email ?? existing.email ?? null;
    const nextPhotoURL = existing.photoURL ?? firebaseUser.photoURL ?? null;
    const nextAccountStatus: AccountStatus = existing.accountStatus ?? 'active';

    transaction.update(userRef, {
      email: nextEmail,
      displayName: nextDisplayName,
      photoURL: nextPhotoURL,
      updatedAt: serverTimestamp(),
    });

    return {
      uid: firebaseUser.uid,
      displayName: nextDisplayName,
      email: nextEmail,
      photoURL: nextPhotoURL,
      provider: existing.provider ?? fallback.provider,
      accountStatus: nextAccountStatus,
    };
  });

  return resolved;
}

export async function getUserProfile(
  uid: string
): Promise<ResolvedUserProfile | null> {
  const db = getFirebaseFirestore();
  if (!db || !uid) return null;

  const userRef = doc(db, FIRESTORE_COLLECTIONS.USERS, uid);
  const snapshot = await getDoc(userRef);
  if (!snapshot.exists()) return null;

  const data = snapshot.data() as Partial<FirestoreUserDocument>;
  return {
    uid: data.uid ?? uid,
    displayName: data.displayName ?? null,
    email: data.email ?? null,
    photoURL: data.photoURL ?? null,
    provider: data.provider ?? 'google.com',
    accountStatus: data.accountStatus ?? 'active',
  };
}
