import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
} from 'firebase/firestore';

import { getCurrentUser } from '@/services/authService';
import { requireFirestore } from '@/services/firestoreService';
import { mapFirestoreErrorToMessage } from '@/services/migrationCore';
import {
  parseServiceReviewDocument,
  validateReviewInput,
} from '@/services/serviceDiscoveryCore';
import {
  clearServiceProviderCache,
  PROVIDER_REVIEWS_COLLECTION,
} from '@/services/serviceProviderRepository';
import type { ServiceProviderReview } from '@/types/service';

export function buildReviewDocId(bookingId: string): string {
  return `rev-${bookingId.trim()}`;
}

export async function getReviewByBookingId(
  bookingId: string
): Promise<ServiceProviderReview | null> {
  const cleanBookingId = bookingId.trim();
  if (!cleanBookingId) return null;

  const db = requireFirestore();
  try {
    const ref = doc(db, PROVIDER_REVIEWS_COLLECTION, buildReviewDocId(cleanBookingId));
    const snap = await getDoc(ref);
    if (!snap.exists()) return null;
    const data = snap.data() as Record<string, unknown>;
    return parseServiceReviewDocument(
      snap.id,
      String(data.providerId ?? ''),
      data
    );
  } catch (error) {
    throw new Error(mapFirestoreErrorToMessage(error));
  }
}

export async function listMyProviderReviews(): Promise<ServiceProviderReview[]> {
  const user = getCurrentUser();
  if (!user?.uid) return [];

  const db = requireFirestore();
  try {
    const q = query(
      collection(db, PROVIDER_REVIEWS_COLLECTION),
      where('authorUid', '==', user.uid),
      limit(50)
    );
    const snapshot = await getDocs(q);
    const items: ServiceProviderReview[] = [];
    snapshot.forEach((docSnap) => {
      const data = docSnap.data() as Record<string, unknown>;
      const parsed = parseServiceReviewDocument(
        docSnap.id,
        String(data.providerId ?? ''),
        data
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

export async function submitProviderReview(input: {
  providerId: string;
  providerName: string;
  bookingId: string;
  rating: number;
  comment: string;
}): Promise<ServiceProviderReview> {
  const user = getCurrentUser();
  if (!user?.uid) {
    throw new Error('Please sign in with Google to submit a review.');
  }

  const validation = validateReviewInput({
    rating: input.rating,
    comment: input.comment,
    bookingId: input.bookingId,
  });
  if (!validation.valid) {
    throw new Error(validation.message);
  }

  const reviewId = buildReviewDocId(input.bookingId);
  const db = requireFirestore();
  const ref = doc(db, PROVIDER_REVIEWS_COLLECTION, reviewId);

  try {
    const existing = await getDoc(ref);
    if (existing.exists()) {
      throw new Error(
        'A review has already been submitted for this completed booking.'
      );
    }

    const authorName =
      user.displayName?.trim() ||
      user.email?.split('@')[0] ||
      'PlayWithPet User';

    await setDoc(ref, {
      id: reviewId,
      providerId: input.providerId.trim(),
      providerName: input.providerName.trim(),
      bookingId: input.bookingId.trim(),
      authorUid: user.uid,
      authorName,
      rating: input.rating,
      comment: input.comment.trim(),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    clearServiceProviderCache();
    const createdSnap = await getDoc(ref);
    const created = createdSnap.exists()
      ? parseServiceReviewDocument(
          createdSnap.id,
          input.providerId,
          createdSnap.data() as Record<string, unknown>
        )
      : null;

    return (
      created ?? {
        id: reviewId,
        providerId: input.providerId.trim(),
        providerName: input.providerName.trim(),
        bookingId: input.bookingId.trim(),
        authorUid: user.uid,
        authorName,
        rating: input.rating,
        comment: input.comment.trim(),
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      }
    );
  } catch (error) {
    throw new Error(mapFirestoreErrorToMessage(error));
  }
}

export async function updateProviderReview(
  reviewId: string,
  updates: { rating: number; comment: string }
): Promise<void> {
  const user = getCurrentUser();
  if (!user?.uid) {
    throw new Error('Please sign in to edit your review.');
  }

  const validation = validateReviewInput({
    rating: updates.rating,
    comment: updates.comment,
  });
  if (!validation.valid) {
    throw new Error(validation.message);
  }

  const db = requireFirestore();
  try {
    const ref = doc(db, PROVIDER_REVIEWS_COLLECTION, reviewId);
    await updateDoc(ref, {
      rating: updates.rating,
      comment: updates.comment.trim(),
      updatedAt: serverTimestamp(),
    });
    clearServiceProviderCache();
  } catch (error) {
    throw new Error(mapFirestoreErrorToMessage(error));
  }
}

export async function deleteProviderReview(reviewId: string): Promise<void> {
  const user = getCurrentUser();
  if (!user?.uid) {
    throw new Error('Please sign in to delete your review.');
  }

  const db = requireFirestore();
  try {
    await deleteDoc(doc(db, PROVIDER_REVIEWS_COLLECTION, reviewId));
    clearServiceProviderCache();
  } catch (error) {
    throw new Error(mapFirestoreErrorToMessage(error));
  }
}
