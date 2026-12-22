import {
  collection,
  CollectionReference,
  doc,
  DocumentData,
  DocumentReference,
  Firestore,
  serverTimestamp,
} from 'firebase/firestore';

import { getFirebaseFirestore } from '@/config/firebase';

export const FIRESTORE_COLLECTIONS = {
  USERS: 'users',
  PETS: 'pets',
  HEALTH_RECORDS: 'healthRecords',
  VACCINATIONS: 'vaccinations',
  MEDICATIONS: 'medications',
  APPOINTMENTS: 'appointments',
  COMMUNITY_POSTS: 'communityPosts',
  ADOPTION_LISTINGS: 'adoptionListings',
  LOST_FOUND_LISTINGS: 'lostFoundListings',
} as const;

export type PetSubcollectionName =
  | typeof FIRESTORE_COLLECTIONS.HEALTH_RECORDS
  | typeof FIRESTORE_COLLECTIONS.VACCINATIONS
  | typeof FIRESTORE_COLLECTIONS.MEDICATIONS
  | typeof FIRESTORE_COLLECTIONS.APPOINTMENTS;

export function requireFirestore(): Firestore {
  const db = getFirebaseFirestore();
  if (!db) {
    throw new Error(
      'Cloud Firestore is not initialized. Check your Firebase .env configuration.'
    );
  }
  return db;
}

export function getUserDocRef(uid: string): DocumentReference<DocumentData> {
  return doc(requireFirestore(), FIRESTORE_COLLECTIONS.USERS, uid);
}

export function getUserPetsCollectionRef(
  uid: string
): CollectionReference<DocumentData> {
  return collection(
    requireFirestore(),
    FIRESTORE_COLLECTIONS.USERS,
    uid,
    FIRESTORE_COLLECTIONS.PETS
  );
}

export function getUserPetDocRef(
  uid: string,
  petId: string
): DocumentReference<DocumentData> {
  return doc(
    requireFirestore(),
    FIRESTORE_COLLECTIONS.USERS,
    uid,
    FIRESTORE_COLLECTIONS.PETS,
    petId
  );
}

export function getPetSubcollectionRef(
  uid: string,
  petId: string,
  subcollection: PetSubcollectionName
): CollectionReference<DocumentData> {
  return collection(
    requireFirestore(),
    FIRESTORE_COLLECTIONS.USERS,
    uid,
    FIRESTORE_COLLECTIONS.PETS,
    petId,
    subcollection
  );
}

export function getCommunityPostsCollectionRef(): CollectionReference<DocumentData> {
  return collection(requireFirestore(), FIRESTORE_COLLECTIONS.COMMUNITY_POSTS);
}

export function getAdoptionListingsCollectionRef(): CollectionReference<DocumentData> {
  return collection(
    requireFirestore(),
    FIRESTORE_COLLECTIONS.ADOPTION_LISTINGS
  );
}

export function getLostFoundListingsCollectionRef(): CollectionReference<DocumentData> {
  return collection(
    requireFirestore(),
    FIRESTORE_COLLECTIONS.LOST_FOUND_LISTINGS
  );
}

export function getServerTimestamp() {
  return serverTimestamp();
}
