import {
  doc,
  DocumentData,
  DocumentReference,
  getDoc,
  serverTimestamp,
  Timestamp,
  writeBatch,
} from 'firebase/firestore';

import {
  FIRESTORE_COLLECTIONS,
  getPetSubcollectionRef,
  getUserPetDocRef,
  PetSubcollectionName,
  requireFirestore,
} from '@/services/firestoreService';
import type { TimestampAdapter } from '@/services/migrationCore';
import type {
  CloudDocumentCandidate,
  CloudSyncStore,
  ExistingCloudSnapshot,
  MigrationEntityType,
} from '@/types/migration';

const SUBCOLLECTION_BY_ENTITY: Record<
  Exclude<MigrationEntityType, 'pet'>,
  PetSubcollectionName
> = {
  healthRecord: FIRESTORE_COLLECTIONS.HEALTH_RECORDS,
  vaccination: FIRESTORE_COLLECTIONS.VACCINATIONS,
  medication: FIRESTORE_COLLECTIONS.MEDICATIONS,
  appointment: FIRESTORE_COLLECTIONS.APPOINTMENTS,
};

function resolveDocumentRef(
  uid: string,
  candidate: CloudDocumentCandidate
): DocumentReference<DocumentData> {
  if (candidate.entityType === 'pet') {
    return getUserPetDocRef(uid, candidate.recordId);
  }
  const subcollection = SUBCOLLECTION_BY_ENTITY[candidate.entityType];
  return doc(getPetSubcollectionRef(uid, candidate.petId, subcollection), candidate.recordId);
}

function extractIsoTimestamp(value: unknown): string | null {
  if (value instanceof Timestamp) {
    return value.toDate().toISOString();
  }
  if (
    typeof value === 'object' &&
    value !== null &&
    'toDate' in value &&
    typeof (value as { toDate?: unknown }).toDate === 'function'
  ) {
    try {
      const date = (value as { toDate: () => Date }).toDate();
      return date instanceof Date ? date.toISOString() : null;
    } catch {
      return null;
    }
  }
  return typeof value === 'string' ? value : null;
}

export const firestoreTimestampAdapter: TimestampAdapter = {
  fromIsoOrNow: (isoString) => {
    const parsedMs = isoString ? Date.parse(isoString) : NaN;
    return Number.isFinite(parsedMs)
      ? Timestamp.fromMillis(parsedMs)
      : serverTimestamp();
  },
  serverNow: () => serverTimestamp(),
};

export const firestoreCloudSyncStore: CloudSyncStore = {
  async getExistingDocument(
    uid: string,
    candidate: CloudDocumentCandidate
  ): Promise<ExistingCloudSnapshot> {
    const ref = resolveDocumentRef(uid, candidate);
    const snapshot = await getDoc(ref);
    if (!snapshot.exists()) {
      return { exists: false, data: null, updatedAtIso: null };
    }
    const data = snapshot.data() as Record<string, unknown>;
    return {
      exists: true,
      data,
      updatedAtIso: extractIsoTimestamp(data.updatedAt),
    };
  },

  async commitBatch(
    uid: string,
    candidates: CloudDocumentCandidate[]
  ): Promise<void> {
    if (candidates.length === 0) return;

    const db = requireFirestore();
    const batch = writeBatch(db);

    for (const candidate of candidates) {
      if (candidate.document.ownerUid !== uid) {
        throw new Error('Refusing to write document with mismatched ownerUid.');
      }
      if (candidate.document.id !== candidate.recordId) {
        throw new Error('Refusing to write document with mismatched document ID.');
      }
      const ref = resolveDocumentRef(uid, candidate);
      batch.set(ref, candidate.document);
    }

    await batch.commit();
  },
};
