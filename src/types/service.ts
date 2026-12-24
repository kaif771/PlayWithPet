export type ServiceCategoryId =
  | 'veterinary-clinics'
  | 'pet-grooming'
  | 'pet-boarding'
  | 'pet-training'
  | 'pet-walking'
  | 'pet-sitting'
  | 'pet-shops'
  | 'pet-emergency-services';

export type ServiceCategoryFilter = 'all' | ServiceCategoryId;

export type ProviderVerificationStatus =
  | 'PENDING'
  | 'VERIFIED'
  | 'REJECTED'
  | 'SUSPENDED';

export type BookingStatus =
  | 'PENDING'
  | 'CONFIRMED'
  | 'REJECTED'
  | 'CANCELLED'
  | 'COMPLETED';

export interface ServiceCategoryDefinition {
  id: ServiceCategoryId;
  label: string;
  shortLabel: string;
  iconName:
    | 'medkit-outline'
    | 'cut-outline'
    | 'home-outline'
    | 'school-outline'
    | 'walk-outline'
    | 'heart-outline'
    | 'bag-handle-outline'
    | 'alert-circle-outline';
  accentColor: string;
  softBg: string;
}

export interface Coordinates {
  latitude: number;
  longitude: number;
}

export interface ProviderLocation {
  address: string | null;
  areaLabel: string | null;
  city: string | null;
  latitude: number | null;
  longitude: number | null;
  serviceRadiusKm: number | null;
}

export interface ServiceReviewSummary {
  averageRating: number;
  reviewCount: number;
}

export interface ServiceProviderReview {
  id: string;
  providerId: string;
  providerName: string | null;
  bookingId: string | null;
  authorUid: string;
  authorName: string;
  rating: number;
  comment: string;
  createdAt: string;
  updatedAt: string;
}

export interface BookingPetSummary {
  petId: string;
  petName: string;
  species: string;
  breed: string;
}

export interface ServiceBookingRequest {
  id: string;
  providerId: string;
  providerName: string;
  providerCategoryLabel: string;
  ownerUid: string;
  petSummary: BookingPetSummary;
  serviceName: string;
  requestedDate: string; // YYYY-MM-DD
  requestedTime: string; // HH:mm
  notes: string | null;
  status: BookingStatus;
  rejectionReason: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface ServiceProvider {
  id: string;
  name: string;
  categoryId: ServiceCategoryId;
  categoryLabel: string;
  description: string | null;
  profileImageUrl: string | null;
  phone: string | null;
  email: string | null;
  website: string | null;
  openingHours: string | null;
  servicesOffered: string[];
  location: ProviderLocation;
  featured: boolean;
  isActive: boolean;
  verificationStatus: ProviderVerificationStatus;
  bookingEnabled: boolean;
  availableSlots: string[];
  reviewSummary: ServiceReviewSummary | null;
  distanceKm: number | null;
  source?: 'firestore' | 'osm';
  createdAt: string | null;
  updatedAt: string | null;
}

export interface ServiceProviderFilter {
  categoryId?: ServiceCategoryFilter;
  query?: string;
  areaLabel?: string | null;
}

export interface NearbyProvidersPartition {
  nearbyWithDistance: ServiceProvider[];
  withoutCoordinates: ServiceProvider[];
}

export interface ServiceProviderPageResult {
  providers: ServiceProvider[];
  invalidCount: number;
  hasMore: boolean;
  cursor: unknown | null;
}

export interface ServiceProviderRepository {
  listProviders(): Promise<ServiceProvider[]>;
  listProvidersPage(options?: {
    pageSize?: number;
    cursor?: unknown | null;
    forceRefresh?: boolean;
  }): Promise<ServiceProviderPageResult>;
  getProviderById(providerId: string): Promise<ServiceProvider | null>;
  listProviderReviews(providerId: string): Promise<ServiceProviderReview[]>;
}

export type LocationPermissionState =
  | 'idle'
  | 'granted'
  | 'denied'
  | 'unavailable';

export interface UserLocationSnapshot {
  permission: LocationPermissionState;
  canAskAgain: boolean;
  coordinates: Coordinates | null;
  detectedAreaLabel: string | null;
  manualAreaLabel: string | null;
  errorMessage: string | null;
}
