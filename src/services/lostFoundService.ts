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
  serverTimestamp,
  setDoc,
  startAfter,
  updateDoc,
  where,
} from 'firebase/firestore';

import {
  coarsenCoordinate,
  parseLostFoundReportDoc,
  sanitizeAdoptionText,
  validateLostFoundReportInput,
} from '@/services/adoptionCore';
import { getCurrentUser } from '@/services/authService';
import {
  FIRESTORE_COLLECTIONS,
  requireFirestore,
} from '@/services/firestoreService';
import { mapFirestoreErrorToMessage } from '@/services/migrationCore';
import type {
  AdoptionGender,
  AdoptionSpecies,
  LostFoundContactPreference,
  LostFoundReport,
  LostFoundReportType,
  LostFoundStatus,
} from '@/types/adoption';

export interface LostFoundReportsPage {
  items: LostFoundReport[];
  nextCursor: DocumentSnapshot | null;
  hasMore: boolean;
}

const DEFAULT_PAGE_SIZE = 20;

export async function listLostFoundReportsPage(options?: {
  pageSize?: number;
  cursor?: DocumentSnapshot | null;
}): Promise<LostFoundReportsPage> {
  const pageSize = options?.pageSize ?? DEFAULT_PAGE_SIZE;
  const db = requireFirestore();

  try {
    const q = options?.cursor
      ? query(
          collection(db, FIRESTORE_COLLECTIONS.LOST_FOUND_REPORTS),
          orderBy('createdAt', 'desc'),
          startAfter(options.cursor),
          limit(pageSize + 1)
        )
      : query(
          collection(db, FIRESTORE_COLLECTIONS.LOST_FOUND_REPORTS),
          orderBy('createdAt', 'desc'),
          limit(pageSize + 1)
        );

    const snapshot = await getDocs(q);
    const docs = snapshot.docs;
    const hasMore = docs.length > pageSize;
    const slice = hasMore ? docs.slice(0, pageSize) : docs;

    const items: LostFoundReport[] = [];
    for (const docSnap of slice) {
      const parsed = parseLostFoundReportDoc(
        docSnap.id,
        docSnap.data() as Record<string, unknown>
      );
      if (parsed) items.push(parsed);
    }

    return {
      items,
      nextCursor: slice.length > 0 ? slice[slice.length - 1] : null,
      hasMore,
    };
  } catch (error) {
    throw new Error(mapFirestoreErrorToMessage(error));
  }
}

export async function listMyLostFoundReports(): Promise<LostFoundReport[]> {
  const user = getCurrentUser();
  if (!user?.uid) return [];

  const db = requireFirestore();
  try {
    const q = query(
      collection(db, FIRESTORE_COLLECTIONS.LOST_FOUND_REPORTS),
      where('ownerUid', '==', user.uid),
      limit(50)
    );
    const snapshot = await getDocs(q);
    const items: LostFoundReport[] = [];
    snapshot.forEach((docSnap) => {
      const parsed = parseLostFoundReportDoc(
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

export async function getLostFoundReportById(
  reportId: string
): Promise<LostFoundReport | null> {
  const cleanId = reportId.trim();
  if (!cleanId) return null;

  const db = requireFirestore();
  try {
    const snap = await getDoc(
      doc(db, FIRESTORE_COLLECTIONS.LOST_FOUND_REPORTS, cleanId)
    );
    if (!snap.exists()) return null;
    return parseLostFoundReportDoc(
      snap.id,
      snap.data() as Record<string, unknown>
    );
  } catch (error) {
    throw new Error(mapFirestoreErrorToMessage(error));
  }
}

export interface CreateLostFoundReportInput {
  reportType: LostFoundReportType;
  petName: string | null;
  species: AdoptionSpecies;
  breed: string | null;
  approximateAge: string | null;
  gender: AdoptionGender;
  identifyingCharacteristics: string;
  collarOrTagDetails: string | null;
  eventDate: string;
  areaLabel: string;
  city: string | null;
  latitude: number | null;
  longitude: number | null;
  description: string;
  contactPreference: LostFoundContactPreference;
  consentedPhone: string | null;
}

export async function createLostFoundReport(
  input: CreateLostFoundReportInput
): Promise<LostFoundReport> {
  const user = getCurrentUser();
  if (!user?.uid) {
    throw new Error('Please sign in with Google to submit a Lost or Found report.');
  }

  const validation = validateLostFoundReportInput({
    reportType: input.reportType,
    species: input.species,
    identifyingCharacteristics: input.identifyingCharacteristics,
    eventDate: input.eventDate,
    areaLabel: input.areaLabel,
    description: input.description,
    contactPreference: input.contactPreference,
    consentedPhone: input.consentedPhone,
  });
  if (!validation.valid) {
    throw new Error(validation.message);
  }

  const db = requireFirestore();
  const reportId = `lf-${user.uid.slice(0, 6)}-${Date.now()}-${Math.random()
    .toString(36)
    .slice(2, 6)}`;
  const ownerName = sanitizeAdoptionText(user.displayName ?? '') || 'Pet Parent';
  const consentedPhone =
    input.contactPreference === 'consent_phone' && input.consentedPhone
      ? sanitizeAdoptionText(input.consentedPhone) || null
      : null;

  const payload = {
    id: reportId,
    reportType: input.reportType,
    ownerUid: user.uid,
    ownerName,
    petName: input.petName ? sanitizeAdoptionText(input.petName) || null : null,
    species: input.species,
    breed: input.breed ? sanitizeAdoptionText(input.breed) || null : null,
    approximateAge: input.approximateAge
      ? sanitizeAdoptionText(input.approximateAge) || null
      : null,
    gender: input.gender,
    identifyingCharacteristics: sanitizeAdoptionText(
      input.identifyingCharacteristics
    ),
    collarOrTagDetails: input.collarOrTagDetails
      ? sanitizeAdoptionText(input.collarOrTagDetails) || null
      : null,
    eventDate: input.eventDate.trim(),
    areaLabel: sanitizeAdoptionText(input.areaLabel),
    city: input.city ? sanitizeAdoptionText(input.city) || null : null,
    latitude: coarsenCoordinate(input.latitude),
    longitude: coarsenCoordinate(input.longitude),
    description: sanitizeAdoptionText(input.description),
    contactPreference: input.contactPreference,
    consentedPhone,
    status: 'ACTIVE' as const,
    verificationStatus: 'UNVERIFIED' as const,
    moderationStatus: 'active' as const,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };

  try {
    await setDoc(
      doc(db, FIRESTORE_COLLECTIONS.LOST_FOUND_REPORTS, reportId),
      payload
    );
    const created = await getLostFoundReportById(reportId);
    return (
      created ?? {
        ...payload,
        distanceKm: null,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      }
    );
  } catch (error) {
    throw new Error(mapFirestoreErrorToMessage(error));
  }
}

export async function updateLostFoundReport(
  reportId: string,
  updates: Partial<CreateLostFoundReportInput> & { status?: LostFoundStatus }
): Promise<void> {
  const user = getCurrentUser();
  if (!user?.uid) {
    throw new Error('Please sign in to edit this report.');
  }

  const db = requireFirestore();
  const cleanPayload: Record<string, unknown> = {
    updatedAt: serverTimestamp(),
  };

  if (updates.petName !== undefined) {
    cleanPayload.petName = updates.petName
      ? sanitizeAdoptionText(updates.petName) || null
      : null;
  }
  if (updates.species !== undefined) cleanPayload.species = updates.species;
  if (updates.breed !== undefined) {
    cleanPayload.breed = updates.breed
      ? sanitizeAdoptionText(updates.breed) || null
      : null;
  }
  if (updates.approximateAge !== undefined) {
    cleanPayload.approximateAge = updates.approximateAge
      ? sanitizeAdoptionText(updates.approximateAge) || null
      : null;
  }
  if (updates.gender !== undefined) cleanPayload.gender = updates.gender;
  if (updates.identifyingCharacteristics !== undefined) {
    cleanPayload.identifyingCharacteristics = sanitizeAdoptionText(
      updates.identifyingCharacteristics
    );
  }
  if (updates.collarOrTagDetails !== undefined) {
    cleanPayload.collarOrTagDetails = updates.collarOrTagDetails
      ? sanitizeAdoptionText(updates.collarOrTagDetails) || null
      : null;
  }
  if (updates.eventDate !== undefined) {
    cleanPayload.eventDate = updates.eventDate.trim();
  }
  if (updates.areaLabel !== undefined) {
    cleanPayload.areaLabel = sanitizeAdoptionText(updates.areaLabel);
  }
  if (updates.city !== undefined) {
    cleanPayload.city = updates.city
      ? sanitizeAdoptionText(updates.city) || null
      : null;
  }
  if (updates.latitude !== undefined) {
    cleanPayload.latitude = coarsenCoordinate(updates.latitude);
  }
  if (updates.longitude !== undefined) {
    cleanPayload.longitude = coarsenCoordinate(updates.longitude);
  }
  if (updates.description !== undefined) {
    cleanPayload.description = sanitizeAdoptionText(updates.description);
  }
  if (updates.contactPreference !== undefined) {
    cleanPayload.contactPreference = updates.contactPreference;
    if (updates.contactPreference === 'in_app') {
      cleanPayload.consentedPhone = null;
    }
  }
  if (updates.consentedPhone !== undefined) {
    cleanPayload.consentedPhone = updates.consentedPhone
      ? sanitizeAdoptionText(updates.consentedPhone) || null
      : null;
  }
  if (updates.status !== undefined) {
    cleanPayload.status = updates.status;
  }

  try {
    await updateDoc(
      doc(db, FIRESTORE_COLLECTIONS.LOST_FOUND_REPORTS, reportId),
      cleanPayload
    );
  } catch (error) {
    throw new Error(mapFirestoreErrorToMessage(error));
  }
}

export async function deleteLostFoundReport(reportId: string): Promise<void> {
  const user = getCurrentUser();
  if (!user?.uid) return;
  const db = requireFirestore();
  try {
    await deleteDoc(
      doc(db, FIRESTORE_COLLECTIONS.LOST_FOUND_REPORTS, reportId)
    );
  } catch (error) {
    throw new Error(mapFirestoreErrorToMessage(error));
  }
}
