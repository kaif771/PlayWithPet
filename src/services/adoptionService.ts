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
  setDoc,
  startAfter,
  updateDoc,
  where,
} from 'firebase/firestore';

import {
  buildAdoptionApplicationId,
  buildSafetyReportId,
  canApplicantWithdrawApplication,
  canTransitionAdoptionApplicationStatus,
  coarsenCoordinate,
  parseAdoptionApplicationDoc,
  parseAdoptionListingDoc,
  parseVerificationRequestDoc,
  sanitizeAdoptionText,
  validateAdoptionApplicationInput,
  validateAdoptionListingInput,
} from '@/services/adoptionCore';
import { createAdoptionNotification } from '@/services/adoptionNotificationService';
import { getCurrentUser } from '@/services/authService';
import { getOrCreateConversation } from '@/services/communityMessagingService';
import {
  FIRESTORE_COLLECTIONS,
  requireFirestore,
} from '@/services/firestoreService';
import { mapFirestoreErrorToMessage } from '@/services/migrationCore';
import type {
  AdoptionAgeGroup,
  AdoptionApplication,
  AdoptionApplicationStatus,
  AdoptionContactPreference,
  AdoptionGender,
  AdoptionListing,
  AdoptionListingStatus,
  AdoptionSize,
  AdoptionSpecies,
  SafetyReportReason,
  SafetyReportTargetType,
  VerificationRequest,
} from '@/types/adoption';
import type { DirectConversation } from '@/types/community';

export interface AdoptionListingsPage {
  items: AdoptionListing[];
  nextCursor: DocumentSnapshot | null;
  hasMore: boolean;
}

const DEFAULT_PAGE_SIZE = 20;

export async function listAdoptionListingsPage(options?: {
  pageSize?: number;
  cursor?: DocumentSnapshot | null;
}): Promise<AdoptionListingsPage> {
  const pageSize = options?.pageSize ?? DEFAULT_PAGE_SIZE;
  const db = requireFirestore();

  try {
    const q = options?.cursor
      ? query(
          collection(db, FIRESTORE_COLLECTIONS.ADOPTION_LISTINGS),
          where('status', '==', 'AVAILABLE'),
          startAfter(options.cursor),
          limit(pageSize + 1)
        )
      : query(
          collection(db, FIRESTORE_COLLECTIONS.ADOPTION_LISTINGS),
          where('status', '==', 'AVAILABLE'),
          limit(pageSize + 1)
        );

    const snapshot = await getDocs(q);
    const docs = snapshot.docs;
    const hasMore = docs.length > pageSize;
    const slice = hasMore ? docs.slice(0, pageSize) : docs;

    const items: AdoptionListing[] = [];
    for (const docSnap of slice) {
      const parsed = parseAdoptionListingDoc(
        docSnap.id,
        docSnap.data() as Record<string, unknown>
      );
      if (parsed) items.push(parsed);
    }

    items.sort((a, b) => b.createdAt.localeCompare(a.createdAt));

    return {
      items,
      nextCursor: slice.length > 0 ? slice[slice.length - 1] : null,
      hasMore,
    };
  } catch (error) {
    throw new Error(mapFirestoreErrorToMessage(error));
  }
}

export async function listMyAdoptionListings(): Promise<AdoptionListing[]> {
  const user = getCurrentUser();
  if (!user?.uid) return [];

  const db = requireFirestore();
  try {
    const q = query(
      collection(db, FIRESTORE_COLLECTIONS.ADOPTION_LISTINGS),
      where('ownerUid', '==', user.uid),
      limit(50)
    );
    const snapshot = await getDocs(q);
    const items: AdoptionListing[] = [];
    snapshot.forEach((docSnap) => {
      const parsed = parseAdoptionListingDoc(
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

export async function getAdoptionListingById(
  listingId: string
): Promise<AdoptionListing | null> {
  const cleanId = listingId.trim();
  if (!cleanId) return null;

  const db = requireFirestore();
  try {
    const snap = await getDoc(
      doc(db, FIRESTORE_COLLECTIONS.ADOPTION_LISTINGS, cleanId)
    );
    if (!snap.exists()) return null;
    return parseAdoptionListingDoc(
      snap.id,
      snap.data() as Record<string, unknown>
    );
  } catch (error) {
    throw new Error(mapFirestoreErrorToMessage(error));
  }
}

export interface CreateAdoptionListingInput {
  isOrganization: boolean;
  organizationName: string | null;
  petName: string;
  species: AdoptionSpecies;
  breed: string;
  ageLabel: string;
  ageGroup: AdoptionAgeGroup;
  gender: AdoptionGender;
  size: AdoptionSize;
  description: string;
  sharedHealthSummary: string | null;
  vaccinationSummary: string | null;
  temperament: string | null;
  specialCareRequirements: string | null;
  adoptionRequirements: string;
  areaLabel: string;
  city: string | null;
  latitude: number | null;
  longitude: number | null;
  externalImageUrl: string | null;
  contactPreference: AdoptionContactPreference;
  status?: 'AVAILABLE' | 'PAUSED';
}

export async function createAdoptionListing(
  input: CreateAdoptionListingInput
): Promise<AdoptionListing> {
  const user = getCurrentUser();
  if (!user?.uid) {
    throw new Error('Please sign in with Google to publish an adoption listing.');
  }

  const validation = validateAdoptionListingInput({
    petName: input.petName,
    species: input.species,
    ageLabel: input.ageLabel,
    description: input.description,
    adoptionRequirements: input.adoptionRequirements,
    areaLabel: input.areaLabel,
    externalImageUrl: input.externalImageUrl,
  });
  if (!validation.valid) {
    throw new Error(validation.message);
  }

  const db = requireFirestore();
  const listingId = `adopt-${user.uid.slice(0, 6)}-${Date.now()}-${Math.random()
    .toString(36)
    .slice(2, 6)}`;
  const ownerName = sanitizeAdoptionText(user.displayName ?? '') || 'Pet Parent';
  const initialStatus: 'AVAILABLE' | 'PAUSED' =
    input.status === 'PAUSED' ? 'PAUSED' : 'AVAILABLE';

  const payload = {
    id: listingId,
    ownerUid: user.uid,
    ownerName,
    isOrganization: Boolean(input.isOrganization),
    organizationName: input.isOrganization
      ? sanitizeAdoptionText(input.organizationName ?? '') || null
      : null,
    petName: sanitizeAdoptionText(input.petName),
    species: input.species,
    breed: sanitizeAdoptionText(input.breed) || 'Mixed / Unknown',
    ageLabel: sanitizeAdoptionText(input.ageLabel),
    ageGroup: input.ageGroup,
    gender: input.gender,
    size: input.size,
    description: sanitizeAdoptionText(input.description),
    sharedHealthSummary: input.sharedHealthSummary
      ? sanitizeAdoptionText(input.sharedHealthSummary) || null
      : null,
    vaccinationSummary: input.vaccinationSummary
      ? sanitizeAdoptionText(input.vaccinationSummary) || null
      : null,
    temperament: input.temperament
      ? sanitizeAdoptionText(input.temperament) || null
      : null,
    specialCareRequirements: input.specialCareRequirements
      ? sanitizeAdoptionText(input.specialCareRequirements) || null
      : null,
    adoptionRequirements: sanitizeAdoptionText(input.adoptionRequirements),
    areaLabel: sanitizeAdoptionText(input.areaLabel),
    city: input.city ? sanitizeAdoptionText(input.city) || null : null,
    latitude: coarsenCoordinate(input.latitude),
    longitude: coarsenCoordinate(input.longitude),
    externalImageUrl: input.externalImageUrl?.trim() || null,
    contactPreference: input.contactPreference,
    status: initialStatus,
    verificationStatus: 'UNVERIFIED' as const,
    moderationStatus: 'active' as const,
    applicationCount: 0,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };

  try {
    await setDoc(
      doc(db, FIRESTORE_COLLECTIONS.ADOPTION_LISTINGS, listingId),
      payload
    );
    const created = await getAdoptionListingById(listingId);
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

export async function updateAdoptionListing(
  listingId: string,
  updates: Omit<Partial<CreateAdoptionListingInput>, 'status'> & {
    status?: AdoptionListingStatus;
  }
): Promise<void> {
  const user = getCurrentUser();
  if (!user?.uid) {
    throw new Error('Please sign in to update this listing.');
  }

  const db = requireFirestore();
  const cleanPayload: Record<string, unknown> = {
    updatedAt: serverTimestamp(),
  };

  if (updates.petName !== undefined) {
    cleanPayload.petName = sanitizeAdoptionText(updates.petName);
  }
  if (updates.species !== undefined) cleanPayload.species = updates.species;
  if (updates.breed !== undefined) {
    cleanPayload.breed = sanitizeAdoptionText(updates.breed) || 'Mixed / Unknown';
  }
  if (updates.ageLabel !== undefined) {
    cleanPayload.ageLabel = sanitizeAdoptionText(updates.ageLabel);
  }
  if (updates.ageGroup !== undefined) cleanPayload.ageGroup = updates.ageGroup;
  if (updates.gender !== undefined) cleanPayload.gender = updates.gender;
  if (updates.size !== undefined) cleanPayload.size = updates.size;
  if (updates.description !== undefined) {
    cleanPayload.description = sanitizeAdoptionText(updates.description);
  }
  if (updates.sharedHealthSummary !== undefined) {
    cleanPayload.sharedHealthSummary = updates.sharedHealthSummary
      ? sanitizeAdoptionText(updates.sharedHealthSummary) || null
      : null;
  }
  if (updates.vaccinationSummary !== undefined) {
    cleanPayload.vaccinationSummary = updates.vaccinationSummary
      ? sanitizeAdoptionText(updates.vaccinationSummary) || null
      : null;
  }
  if (updates.temperament !== undefined) {
    cleanPayload.temperament = updates.temperament
      ? sanitizeAdoptionText(updates.temperament) || null
      : null;
  }
  if (updates.specialCareRequirements !== undefined) {
    cleanPayload.specialCareRequirements = updates.specialCareRequirements
      ? sanitizeAdoptionText(updates.specialCareRequirements) || null
      : null;
  }
  if (updates.adoptionRequirements !== undefined) {
    cleanPayload.adoptionRequirements = sanitizeAdoptionText(
      updates.adoptionRequirements
    );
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
  if (updates.externalImageUrl !== undefined) {
    cleanPayload.externalImageUrl = updates.externalImageUrl?.trim() || null;
  }
  if (updates.contactPreference !== undefined) {
    cleanPayload.contactPreference = updates.contactPreference;
  }
  if (updates.status !== undefined) {
    cleanPayload.status = updates.status;
  }
  if (updates.isOrganization !== undefined) {
    cleanPayload.isOrganization = Boolean(updates.isOrganization);
  }
  if (updates.organizationName !== undefined) {
    cleanPayload.organizationName = updates.organizationName
      ? sanitizeAdoptionText(updates.organizationName) || null
      : null;
  }

  try {
    await updateDoc(
      doc(db, FIRESTORE_COLLECTIONS.ADOPTION_LISTINGS, listingId),
      cleanPayload
    );
  } catch (error) {
    throw new Error(mapFirestoreErrorToMessage(error));
  }
}

export async function deleteAdoptionListing(listingId: string): Promise<void> {
  const user = getCurrentUser();
  if (!user?.uid) return;
  const db = requireFirestore();
  try {
    await deleteDoc(doc(db, FIRESTORE_COLLECTIONS.ADOPTION_LISTINGS, listingId));
  } catch (error) {
    throw new Error(mapFirestoreErrorToMessage(error));
  }
}

export async function submitAdoptionApplication(input: {
  listing: AdoptionListing;
  experienceText: string;
  carePlanText: string;
  householdSummary: string;
  optionalContactNote: string | null;
}): Promise<AdoptionApplication> {
  const user = getCurrentUser();
  if (!user?.uid) {
    throw new Error('Please sign in with Google to submit an application.');
  }
  if (user.uid === input.listing.ownerUid) {
    throw new Error('You cannot apply for your own adoption listing.');
  }
  if (input.listing.status !== 'AVAILABLE') {
    throw new Error('This pet is not currently accepting new applications.');
  }

  const validation = validateAdoptionApplicationInput({
    experienceText: input.experienceText,
    carePlanText: input.carePlanText,
    householdSummary: input.householdSummary,
  });
  if (!validation.valid) {
    throw new Error(validation.message);
  }

  const db = requireFirestore();
  const appId = buildAdoptionApplicationId(input.listing.id, user.uid);
  const appRef = doc(db, FIRESTORE_COLLECTIONS.ADOPTION_APPLICATIONS, appId);
  const listingRef = doc(
    db,
    FIRESTORE_COLLECTIONS.ADOPTION_LISTINGS,
    input.listing.id
  );
  const applicantName =
    sanitizeAdoptionText(user.displayName ?? '') || 'Pet Parent';

  try {
    await runTransaction(db, async (tx) => {
      const [existingApp, listingSnap] = await Promise.all([
        tx.get(appRef),
        tx.get(listingRef),
      ]);
      if (existingApp.exists()) {
        throw new Error('You have already submitted an application for this pet.');
      }
      if (!listingSnap.exists() || listingSnap.data().status !== 'AVAILABLE') {
        throw new Error('This listing is no longer available for applications.');
      }

      tx.set(appRef, {
        id: appId,
        listingId: input.listing.id,
        listingPetName: input.listing.petName,
        listingSpecies: input.listing.species,
        listingOwnerUid: input.listing.ownerUid,
        listingOwnerName: input.listing.ownerName,
        applicantUid: user.uid,
        applicantName,
        experienceText: sanitizeAdoptionText(input.experienceText),
        carePlanText: sanitizeAdoptionText(input.carePlanText),
        householdSummary: sanitizeAdoptionText(input.householdSummary),
        optionalContactNote: input.optionalContactNote
          ? sanitizeAdoptionText(input.optionalContactNote) || null
          : null,
        status: 'SUBMITTED',
        ownerNote: null,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });

      const currentCount = Number(listingSnap.data().applicationCount ?? 0);
      tx.update(listingRef, {
        applicationCount: currentCount + 1,
        updatedAt: serverTimestamp(),
      });
    });

    await createAdoptionNotification({
      recipientUid: input.listing.ownerUid,
      actorName: applicantName,
      type: 'application_received',
      targetId: input.listing.id,
      title: `New application for ${input.listing.petName}`,
      body: `${applicantName} applied to adopt ${input.listing.petName}. Review their care plan in Applications.`,
      dedupeKey: `app_${appId}`,
    });

    const snap = await getDoc(appRef);
    const parsed = snap.exists()
      ? parseAdoptionApplicationDoc(
          snap.id,
          snap.data() as Record<string, unknown>
        )
      : null;

    return (
      parsed ?? {
        id: appId,
        listingId: input.listing.id,
        listingPetName: input.listing.petName,
        listingSpecies: input.listing.species,
        listingOwnerUid: input.listing.ownerUid,
        listingOwnerName: input.listing.ownerName,
        applicantUid: user.uid,
        applicantName,
        experienceText: sanitizeAdoptionText(input.experienceText),
        carePlanText: sanitizeAdoptionText(input.carePlanText),
        householdSummary: sanitizeAdoptionText(input.householdSummary),
        optionalContactNote: input.optionalContactNote
          ? sanitizeAdoptionText(input.optionalContactNote) || null
          : null,
        status: 'SUBMITTED',
        ownerNote: null,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      }
    );
  } catch (error) {
    throw new Error(mapFirestoreErrorToMessage(error));
  }
}

export async function listMyAdoptionApplications(): Promise<
  AdoptionApplication[]
> {
  const user = getCurrentUser();
  if (!user?.uid) return [];

  const db = requireFirestore();
  try {
    const q = query(
      collection(db, FIRESTORE_COLLECTIONS.ADOPTION_APPLICATIONS),
      where('applicantUid', '==', user.uid),
      limit(60)
    );
    const snapshot = await getDocs(q);
    const items: AdoptionApplication[] = [];
    snapshot.forEach((docSnap) => {
      const parsed = parseAdoptionApplicationDoc(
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

export async function listApplicationsForOwner(
  listingId?: string | null
): Promise<AdoptionApplication[]> {
  const user = getCurrentUser();
  if (!user?.uid) return [];

  const db = requireFirestore();
  try {
    const q = query(
      collection(db, FIRESTORE_COLLECTIONS.ADOPTION_APPLICATIONS),
      where('listingOwnerUid', '==', user.uid),
      limit(80)
    );
    const snapshot = await getDocs(q);
    const items: AdoptionApplication[] = [];
    snapshot.forEach((docSnap) => {
      const parsed = parseAdoptionApplicationDoc(
        docSnap.id,
        docSnap.data() as Record<string, unknown>
      );
      if (parsed && (!listingId || parsed.listingId === listingId)) {
        items.push(parsed);
      }
    });
    items.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
    return items;
  } catch (error) {
    throw new Error(mapFirestoreErrorToMessage(error));
  }
}

export async function withdrawAdoptionApplication(
  application: AdoptionApplication
): Promise<void> {
  const user = getCurrentUser();
  if (!user?.uid || user.uid !== application.applicantUid) {
    throw new Error('Only the applicant can withdraw this application.');
  }
  if (!canApplicantWithdrawApplication(application.status)) {
    throw new Error('This application can no longer be withdrawn.');
  }

  const db = requireFirestore();
  try {
    await updateDoc(
      doc(db, FIRESTORE_COLLECTIONS.ADOPTION_APPLICATIONS, application.id),
      {
        status: 'WITHDRAWN',
        updatedAt: serverTimestamp(),
      }
    );
  } catch (error) {
    throw new Error(mapFirestoreErrorToMessage(error));
  }
}

export async function updateAdoptionApplicationStatus(input: {
  application: AdoptionApplication;
  nextStatus: AdoptionApplicationStatus;
  ownerNote?: string;
}): Promise<void> {
  const user = getCurrentUser();
  if (!user?.uid || user.uid !== input.application.listingOwnerUid) {
    throw new Error('Only the listing owner can update application status.');
  }

  if (
    !canTransitionAdoptionApplicationStatus(
      input.application.status,
      input.nextStatus,
      'owner'
    )
  ) {
    throw new Error(
      `Invalid status transition from ${input.application.status} to ${input.nextStatus}.`
    );
  }

  const db = requireFirestore();
  const cleanNote = input.ownerNote
    ? sanitizeAdoptionText(input.ownerNote) || null
    : null;
  const ownerName = sanitizeAdoptionText(user.displayName ?? '') || 'Owner';

  try {
    await updateDoc(
      doc(
        db,
        FIRESTORE_COLLECTIONS.ADOPTION_APPLICATIONS,
        input.application.id
      ),
      {
        status: input.nextStatus,
        ownerNote: cleanNote,
        updatedAt: serverTimestamp(),
      }
    );

    await createAdoptionNotification({
      recipientUid: input.application.applicantUid,
      actorName: ownerName,
      type: 'application_status',
      targetId: input.application.listingId,
      title: `${input.application.listingPetName} application: ${input.nextStatus}`,
      body:
        input.nextStatus === 'APPROVED'
          ? 'Your application was approved for handover discussion. Note: adoption is completed only after meeting & owner confirmation.'
          : `Application status updated to ${input.nextStatus}.`,
    });
  } catch (error) {
    throw new Error(mapFirestoreErrorToMessage(error));
  }
}

export async function submitVerificationRequest(input: {
  targetType: 'organization' | 'adoption_listing';
  targetId: string;
  organizationName: string | null;
  credentialsSummary: string;
}): Promise<VerificationRequest> {
  const user = getCurrentUser();
  if (!user?.uid) {
    throw new Error('Please sign in to request verification.');
  }
  const cleanCreds = sanitizeAdoptionText(input.credentialsSummary);
  if (cleanCreds.length < 10) {
    throw new Error(
      'Please enter organization/shelter details or verification references (at least 10 characters).'
    );
  }

  const db = requireFirestore();
  const requestId = `vreq_${input.targetType}_${input.targetId}_${user.uid}`;
  const requesterName = sanitizeAdoptionText(user.displayName ?? '') || 'Owner';

  try {
    await setDoc(
      doc(db, FIRESTORE_COLLECTIONS.VERIFICATION_REQUESTS, requestId),
      {
        id: requestId,
        requesterUid: user.uid,
        requesterName,
        targetType: input.targetType,
        targetId: input.targetId.trim(),
        organizationName: input.organizationName
          ? sanitizeAdoptionText(input.organizationName) || null
          : null,
        credentialsSummary: cleanCreds,
        status: 'PENDING_VERIFICATION',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      }
    );

    const snap = await getDoc(
      doc(db, FIRESTORE_COLLECTIONS.VERIFICATION_REQUESTS, requestId)
    );
    const parsed = snap.exists()
      ? parseVerificationRequestDoc(
          snap.id,
          snap.data() as Record<string, unknown>
        )
      : null;

    return (
      parsed ?? {
        id: requestId,
        requesterUid: user.uid,
        requesterName,
        targetType: input.targetType,
        targetId: input.targetId,
        organizationName: input.organizationName,
        credentialsSummary: cleanCreds,
        status: 'PENDING_VERIFICATION',
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      }
    );
  } catch (error) {
    throw new Error(mapFirestoreErrorToMessage(error));
  }
}

export async function listMyVerificationRequests(): Promise<
  VerificationRequest[]
> {
  const user = getCurrentUser();
  if (!user?.uid) return [];
  const db = requireFirestore();
  try {
    const q = query(
      collection(db, FIRESTORE_COLLECTIONS.VERIFICATION_REQUESTS),
      where('requesterUid', '==', user.uid),
      limit(30)
    );
    const snap = await getDocs(q);
    const items: VerificationRequest[] = [];
    snap.forEach((docSnap) => {
      const parsed = parseVerificationRequestDoc(
        docSnap.id,
        docSnap.data() as Record<string, unknown>
      );
      if (parsed) items.push(parsed);
    });
    return items;
  } catch {
    return [];
  }
}

export async function submitSafetyReport(input: {
  targetType: SafetyReportTargetType;
  targetId: string;
  targetOwnerUid: string | null;
  reason: SafetyReportReason;
  details: string;
}): Promise<void> {
  const user = getCurrentUser();
  if (!user?.uid) {
    throw new Error('Please sign in to report a listing or account.');
  }

  const db = requireFirestore();
  const reportId = buildSafetyReportId(
    input.targetType,
    input.targetId,
    user.uid
  );
  const cleanDetails = sanitizeAdoptionText(input.details).slice(0, 600);

  try {
    await setDoc(doc(db, FIRESTORE_COLLECTIONS.LISTING_REPORTS, reportId), {
      id: reportId,
      targetType: input.targetType,
      targetId: input.targetId.trim(),
      targetOwnerUid: input.targetOwnerUid?.trim() || null,
      reason: input.reason,
      details: cleanDetails || null,
      reporterUid: user.uid,
      status: 'pending',
      createdAt: serverTimestamp(),
    });
  } catch (error) {
    throw new Error(mapFirestoreErrorToMessage(error));
  }
}

export async function initiateSafeInAppContact(input: {
  targetUid: string;
  targetDisplayName: string;
  contextTitle: string;
}): Promise<DirectConversation> {
  const user = getCurrentUser();
  if (!user?.uid) {
    throw new Error('Please sign in to send an in-app contact request.');
  }

  const conversation = await getOrCreateConversation({
    uid: input.targetUid,
    displayName: input.targetDisplayName,
    username: 'member',
    usernameLower: 'member',
    bio: '',
    photoURL: null,
    postCount: 0,
    followerCount: 0,
    followingCount: 0,
    sharePetsConsent: false,
    publicPets: [],
    accountStatus: 'active',
    createdAt: '',
    updatedAt: '',
  });

  await createAdoptionNotification({
    recipientUid: input.targetUid,
    actorName: sanitizeAdoptionText(user.displayName ?? '') || 'Member',
    type: 'contact_update',
    targetId: conversation.id,
    title: 'In-app contact request',
    body: `${sanitizeAdoptionText(user.displayName ?? '') || 'A PlayWithPet member'} wants to connect regarding ${input.contextTitle}.`,
  });

  return conversation;
}
