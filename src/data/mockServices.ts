import type { ServiceProvider } from '@/types';

/**
 * Intentionally empty: PlayWithPet never displays fabricated businesses,
 * addresses, ratings, reviews, or distances. Providers are loaded from
 * Cloud Firestore `serviceProviders`.
 */
export const VERIFIED_LOCAL_SERVICES: ServiceProvider[] = [];
