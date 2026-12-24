import {
  collection,
  doc,
  DocumentSnapshot,
  getDoc,
  getDocs,
  limit,
  orderBy,
  query,
  startAfter,
  where,
} from 'firebase/firestore';

import { getFirebaseFirestore } from '@/config/firebase';
import { getCachedGlobalProviderById } from '@/services/globalPlacesService';
import { mapFirestoreErrorToMessage } from '@/services/migrationCore';
import {
  parseServiceProviderDocument,
  parseServiceReviewDocument,
} from '@/services/serviceDiscoveryCore';
import type {
  ServiceProvider,
  ServiceProviderPageResult,
  ServiceProviderRepository,
  ServiceProviderReview,
} from '@/types/service';

export const SERVICE_PROVIDERS_COLLECTION = 'serviceProviders';
export const SERVICE_CATEGORIES_COLLECTION = 'serviceCategories';
export const PROVIDER_REVIEWS_COLLECTION = 'providerReviews';
export const DEFAULT_PROVIDERS_PAGE_SIZE = 25;
const CACHE_TTL_MS = 5 * 60 * 1000;

interface CachedEntry<T> {
  value: T;
  fetchedAtMs: number;
}

let firstPageCache: CachedEntry<ServiceProviderPageResult> | null = null;
const providerByIdCache = new Map<string, CachedEntry<ServiceProvider | null>>();
const reviewsByProviderCache = new Map<
  string,
  CachedEntry<ServiceProviderReview[]>
>();

function isFresh(entry: { fetchedAtMs: number } | undefined | null): boolean {
  return Boolean(entry && Date.now() - entry.fetchedAtMs < CACHE_TTL_MS);
}

export function clearServiceProviderCache(): void {
  firstPageCache = null;
  providerByIdCache.clear();
  reviewsByProviderCache.clear();
}

export const mapFirestoreDocToProvider = parseServiceProviderDocument;
export const mapFirestoreDocToReview = parseServiceReviewDocument;

export const firestoreServiceProviderRepository: ServiceProviderRepository = {
  async listProviders(): Promise<ServiceProvider[]> {
    const page = await firestoreServiceProviderRepository.listProvidersPage({
      pageSize: DEFAULT_PROVIDERS_PAGE_SIZE,
    });
    return page.providers;
  },

  async listProvidersPage(options?: {
    pageSize?: number;
    cursor?: unknown | null;
    forceRefresh?: boolean;
  }): Promise<ServiceProviderPageResult> {
    const pageSize = Math.min(
      Math.max(1, options?.pageSize ?? DEFAULT_PROVIDERS_PAGE_SIZE),
      100
    );
    const cursor = (options?.cursor as DocumentSnapshot | null | undefined) ?? null;
    const forceRefresh = options?.forceRefresh ?? false;

    if (!cursor && !forceRefresh && isFresh(firstPageCache) && firstPageCache) {
      return firstPageCache.value;
    }

    const db = getFirebaseFirestore();
    if (!db) {
      return {
        providers: [],
        invalidCount: 0,
        hasMore: false,
        cursor: null,
      };
    }

    try {
      const providersRef = collection(db, SERVICE_PROVIDERS_COLLECTION);
      // Request one extra document to know reliably whether another page exists
      // without running a separate count query or requiring composite indexes.
      const q = cursor
        ? query(
            providersRef,
            where('isActive', '==', true),
            startAfter(cursor),
            limit(pageSize + 1)
          )
        : query(
            providersRef,
            where('isActive', '==', true),
            limit(pageSize + 1)
          );

      const snapshot = await getDocs(q);
      const docs = snapshot.docs;
      const hasMore = docs.length > pageSize;
      const pageDocs = hasMore ? docs.slice(0, pageSize) : docs;

      const providers: ServiceProvider[] = [];
      let invalidCount = 0;

      for (const docSnap of pageDocs) {
        const parsed = parseServiceProviderDocument(
          docSnap.id,
          docSnap.data() as Record<string, unknown>
        );
        if (parsed) {
          providers.push(parsed);
          providerByIdCache.set(parsed.id, {
            value: parsed,
            fetchedAtMs: Date.now(),
          });
        } else {
          invalidCount += 1;
        }
      }

      const result: ServiceProviderPageResult = {
        providers,
        invalidCount,
        hasMore,
        cursor: pageDocs.length > 0 ? pageDocs[pageDocs.length - 1] : null,
      };

      if (!cursor) {
        firstPageCache = {
          value: result,
          fetchedAtMs: Date.now(),
        };
      }

      return result;
    } catch (error) {
      throw new Error(mapFirestoreErrorToMessage(error));
    }
  },

  async getProviderById(providerId: string): Promise<ServiceProvider | null> {
    const cleanId = providerId.trim();
    if (!cleanId) return null;

    if (cleanId.startsWith('osm-')) {
      return getCachedGlobalProviderById(cleanId);
    }

    const cached = providerByIdCache.get(cleanId);
    if (isFresh(cached) && cached) {
      return cached.value;
    }

    const db = getFirebaseFirestore();
    if (!db) return null;

    try {
      const providerRef = doc(db, SERVICE_PROVIDERS_COLLECTION, cleanId);
      const snapshot = await getDoc(providerRef);
      const parsed = snapshot.exists()
        ? parseServiceProviderDocument(
            snapshot.id,
            snapshot.data() as Record<string, unknown>
          )
        : null;

      providerByIdCache.set(cleanId, {
        value: parsed,
        fetchedAtMs: Date.now(),
      });
      return parsed;
    } catch (error) {
      throw new Error(mapFirestoreErrorToMessage(error));
    }
  },

  async listProviderReviews(
    providerId: string
  ): Promise<ServiceProviderReview[]> {
    const cleanId = providerId.trim();
    if (!cleanId || cleanId.startsWith('osm-')) return [];

    const cached = reviewsByProviderCache.get(cleanId);
    if (isFresh(cached) && cached) {
      return cached.value;
    }

    const db = getFirebaseFirestore();
    if (!db) return [];

    try {
      const reviewsRef = collection(db, PROVIDER_REVIEWS_COLLECTION);
      const q = query(
        reviewsRef,
        where('providerId', '==', cleanId),
        limit(50)
      );
      const snapshot = await getDocs(q);
      const reviews: ServiceProviderReview[] = [];
      snapshot.forEach((docSnap) => {
        const parsed = parseServiceReviewDocument(
          docSnap.id,
          cleanId,
          docSnap.data() as Record<string, unknown>
        );
        if (parsed) {
          reviews.push(parsed);
        }
      });

      reviews.sort((a, b) => b.createdAt.localeCompare(a.createdAt));

      reviewsByProviderCache.set(cleanId, {
        value: reviews,
        fetchedAtMs: Date.now(),
      });
      return reviews;
    } catch (error) {
      throw new Error(mapFirestoreErrorToMessage(error));
    }
  },
};
