import {
  collection,
  doc,
  getDoc,
  getDocs,
  limit,
  orderBy,
  query,
  Timestamp,
  where,
} from 'firebase/firestore';

import { getFirebaseFirestore } from '@/config/firebase';
import { mapFirestoreErrorToMessage } from '@/services/migrationCore';
import { normalizeCategoryId, getServiceCategoryDefinition } from '@/services/serviceDiscoveryCore';
import type {
  ProviderLocation,
  ServiceProvider,
  ServiceProviderRepository,
  ServiceProviderReview,
  ServiceReviewSummary,
} from '@/types/service';

export const SERVICE_PROVIDERS_COLLECTION = 'serviceProviders';
export const SERVICE_REVIEWS_SUBCOLLECTION = 'reviews';

function asTrimmedString(value: unknown): string | null {
  return typeof value === 'string' && value.trim() ? value.trim() : null;
}

function asFiniteNumber(value: unknown): number | null {
  return typeof value === 'number' && Number.isFinite(value) ? value : null;
}

function asIsoString(value: unknown): string | null {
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
  return asTrimmedString(value);
}

function parseProviderLocation(raw: unknown): ProviderLocation {
  const loc =
    raw && typeof raw === 'object' ? (raw as Record<string, unknown>) : {};
  return {
    address: asTrimmedString(loc.address),
    areaLabel: asTrimmedString(loc.areaLabel),
    city: asTrimmedString(loc.city),
    latitude: asFiniteNumber(loc.latitude),
    longitude: asFiniteNumber(loc.longitude),
    serviceRadiusKm: asFiniteNumber(loc.serviceRadiusKm),
  };
}

function parseReviewSummary(raw: unknown): ServiceReviewSummary | null {
  if (!raw || typeof raw !== 'object') return null;
  const data = raw as Record<string, unknown>;
  const avg = asFiniteNumber(data.averageRating);
  const count = asFiniteNumber(data.reviewCount);
  if (avg === null || count === null || count <= 0 || avg <= 0) {
    return null;
  }
  return {
    averageRating: Math.round(avg * 10) / 10,
    reviewCount: Math.floor(count),
  };
}

export function mapFirestoreDocToProvider(
  docId: string,
  data: Record<string, unknown>
): ServiceProvider | null {
  const name = asTrimmedString(data.name);
  const categoryId = normalizeCategoryId(data.categoryId ?? data.category);
  if (!name || !categoryId) return null;

  const isActive = data.isActive === true;
  if (!isActive) return null;

  const categoryDef = getServiceCategoryDefinition(categoryId);
  const servicesOffered = Array.isArray(data.servicesOffered)
    ? data.servicesOffered
        .map((item) => asTrimmedString(item))
        .filter((item): item is string => Boolean(item))
    : [];

  return {
    id: docId,
    name,
    categoryId,
    categoryLabel: asTrimmedString(data.categoryLabel) ?? categoryDef.label,
    description: asTrimmedString(data.description),
    profileImageUrl: asTrimmedString(data.profileImageUrl),
    phone: asTrimmedString(data.phone),
    email: asTrimmedString(data.email),
    website: asTrimmedString(data.website),
    openingHours: asTrimmedString(data.openingHours),
    servicesOffered,
    location: parseProviderLocation(data.location),
    featured: data.featured === true,
    isActive,
    reviewSummary: parseReviewSummary(data.reviewSummary),
    distanceKm: null,
    createdAt: asIsoString(data.createdAt),
    updatedAt: asIsoString(data.updatedAt),
  };
}

export function mapFirestoreDocToReview(
  docId: string,
  providerId: string,
  data: Record<string, unknown>
): ServiceProviderReview | null {
  const rating = asFiniteNumber(data.rating);
  const comment = asTrimmedString(data.comment);
  const authorName = asTrimmedString(data.authorName);
  const authorUid = asTrimmedString(data.authorUid);
  if (
    rating === null ||
    rating < 1 ||
    rating > 5 ||
    !comment ||
    !authorName ||
    !authorUid
  ) {
    return null;
  }

  return {
    id: docId,
    providerId,
    authorUid,
    authorName,
    rating,
    comment,
    createdAt: asIsoString(data.createdAt) ?? '',
  };
}

export const firestoreServiceProviderRepository: ServiceProviderRepository = {
  async listProviders(): Promise<ServiceProvider[]> {
    const db = getFirebaseFirestore();
    if (!db) {
      return [];
    }

    try {
      const providersRef = collection(db, SERVICE_PROVIDERS_COLLECTION);
      const q = query(
        providersRef,
        where('isActive', '==', true),
        limit(100)
      );
      const snapshot = await getDocs(q);
      const providers: ServiceProvider[] = [];
      snapshot.forEach((docSnap) => {
        const parsed = mapFirestoreDocToProvider(
          docSnap.id,
          docSnap.data() as Record<string, unknown>
        );
        if (parsed) {
          providers.push(parsed);
        }
      });
      return providers;
    } catch (error) {
      throw new Error(mapFirestoreErrorToMessage(error));
    }
  },

  async getProviderById(providerId: string): Promise<ServiceProvider | null> {
    const db = getFirebaseFirestore();
    if (!db || !providerId.trim()) return null;

    try {
      const providerRef = doc(db, SERVICE_PROVIDERS_COLLECTION, providerId);
      const snapshot = await getDoc(providerRef);
      if (!snapshot.exists()) return null;
      return mapFirestoreDocToProvider(
        snapshot.id,
        snapshot.data() as Record<string, unknown>
      );
    } catch (error) {
      throw new Error(mapFirestoreErrorToMessage(error));
    }
  },

  async listProviderReviews(
    providerId: string
  ): Promise<ServiceProviderReview[]> {
    const db = getFirebaseFirestore();
    if (!db || !providerId.trim()) return [];

    try {
      const reviewsRef = collection(
        db,
        SERVICE_PROVIDERS_COLLECTION,
        providerId,
        SERVICE_REVIEWS_SUBCOLLECTION
      );
      const q = query(reviewsRef, orderBy('createdAt', 'desc'), limit(50));
      const snapshot = await getDocs(q);
      const reviews: ServiceProviderReview[] = [];
      snapshot.forEach((docSnap) => {
        const parsed = mapFirestoreDocToReview(
          docSnap.id,
          providerId,
          docSnap.data() as Record<string, unknown>
        );
        if (parsed) {
          reviews.push(parsed);
        }
      });
      return reviews;
    } catch (error) {
      throw new Error(mapFirestoreErrorToMessage(error));
    }
  },
};
