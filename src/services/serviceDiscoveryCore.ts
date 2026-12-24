import type {
  BookingPetSummary,
  BookingStatus,
  Coordinates,
  NearbyProvidersPartition,
  ProviderLocation,
  ProviderVerificationStatus,
  ServiceBookingRequest,
  ServiceCategoryDefinition,
  ServiceCategoryFilter,
  ServiceCategoryId,
  ServiceProvider,
  ServiceProviderFilter,
  ServiceProviderReview,
  ServiceReviewSummary,
} from '@/types/service';

export const MANUAL_AREA_PRESETS = [
  'Mira Road',
  'Borivali',
  'Andheri',
  'Thane',
  'Mumbai',
] as const;

export const SEARCH_RADIUS_OPTIONS_KM = [5, 10, 25, 50] as const;
export const DEFAULT_SEARCH_RADIUS_KM = 25;

export const SERVICE_CATEGORIES: ServiceCategoryDefinition[] = [
  {
    id: 'veterinary-clinics',
    label: 'Veterinary Clinics',
    shortLabel: 'Vets',
    iconName: 'medkit-outline',
    accentColor: '#C93B5B',
    softBg: '#FFD9E0',
  },
  {
    id: 'pet-grooming',
    label: 'Pet Grooming',
    shortLabel: 'Grooming',
    iconName: 'cut-outline',
    accentColor: '#D98200',
    softBg: '#FFE0CA',
  },
  {
    id: 'pet-boarding',
    label: 'Pet Boarding',
    shortLabel: 'Boarding',
    iconName: 'home-outline',
    accentColor: '#1E52C7',
    softBg: '#D5E5FF',
  },
  {
    id: 'pet-training',
    label: 'Pet Training',
    shortLabel: 'Training',
    iconName: 'school-outline',
    accentColor: '#5B2DC6',
    softBg: '#E8D5FF',
  },
  {
    id: 'pet-walking',
    label: 'Pet Walking',
    shortLabel: 'Walking',
    iconName: 'walk-outline',
    accentColor: '#256D29',
    softBg: '#D8F1C8',
  },
  {
    id: 'pet-sitting',
    label: 'Pet Sitting',
    shortLabel: 'Sitting',
    iconName: 'heart-outline',
    accentColor: '#0D687E',
    softBg: '#D6F3F3',
  },
  {
    id: 'pet-shops',
    label: 'Pet Shops',
    shortLabel: 'Pet Shops',
    iconName: 'bag-handle-outline',
    accentColor: '#0F766E',
    softBg: '#E6F7F5',
  },
  {
    id: 'pet-emergency-services',
    label: 'Pet Emergency Services',
    shortLabel: 'Emergency',
    iconName: 'alert-circle-outline',
    accentColor: '#B91C1C',
    softBg: '#FEE2E2',
  },
];

const CATEGORY_BY_ID = new Map<ServiceCategoryId, ServiceCategoryDefinition>(
  SERVICE_CATEGORIES.map((cat) => [cat.id, cat])
);

export function getServiceCategoryDefinition(
  categoryId: ServiceCategoryId
): ServiceCategoryDefinition {
  return CATEGORY_BY_ID.get(categoryId) ?? SERVICE_CATEGORIES[0];
}

export function normalizeCategoryId(raw: unknown): ServiceCategoryId | null {
  if (typeof raw !== 'string') return null;
  const cleaned = raw.trim().toLowerCase();
  if (CATEGORY_BY_ID.has(cleaned as ServiceCategoryId)) {
    return cleaned as ServiceCategoryId;
  }
  const byLabel = SERVICE_CATEGORIES.find(
    (c) =>
      c.label.toLowerCase() === cleaned ||
      c.shortLabel.toLowerCase() === cleaned
  );
  return byLabel ? byLabel.id : null;
}

function asTrimmedString(value: unknown): string | null {
  return typeof value === 'string' && value.trim() ? value.trim() : null;
}

function asFiniteNumber(value: unknown): number | null {
  return typeof value === 'number' && Number.isFinite(value) ? value : null;
}

function asIsoString(value: unknown): string | null {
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

function isValidCoordValue(
  value: number | null | undefined,
  maxAbs: number
): value is number {
  return (
    typeof value === 'number' &&
    Number.isFinite(value) &&
    Math.abs(value) <= maxAbs
  );
}

/**
 * Validates and normalizes either flat Firestore fields
 * (`address`, `serviceArea`, `latitude`, `longitude`, `services`, `category`)
 * or nested `location` / `servicesOffered` / `categoryId` structures.
 */
export function parseServiceProviderDocument(
  docId: string,
  data: Record<string, unknown>
): ServiceProvider | null {
  const cleanId = asTrimmedString(docId);
  const name = asTrimmedString(data.name);
  const categoryId = normalizeCategoryId(data.categoryId ?? data.category);
  if (!cleanId || !name || !categoryId) {
    return null;
  }

  if (data.isActive !== true) {
    return null;
  }
  if ('isPublished' in data && data.isPublished === false) {
    return null;
  }

  const rawVerification = asTrimmedString(data.verificationStatus);
  const verificationStatus: ProviderVerificationStatus =
    rawVerification === 'PENDING' ||
    rawVerification === 'VERIFIED' ||
    rawVerification === 'REJECTED' ||
    rawVerification === 'SUSPENDED'
      ? rawVerification
      : 'VERIFIED';

  if (
    verificationStatus === 'REJECTED' ||
    verificationStatus === 'SUSPENDED'
  ) {
    return null;
  }

  const nestedLocation =
    data.location && typeof data.location === 'object'
      ? (data.location as Record<string, unknown>)
      : {};

  const rawLat = asFiniteNumber(nestedLocation.latitude ?? data.latitude);
  const rawLon = asFiniteNumber(nestedLocation.longitude ?? data.longitude);
  const coordsValid =
    isValidCoordValue(rawLat, 90) && isValidCoordValue(rawLon, 180);

  const location: ProviderLocation = {
    address: asTrimmedString(nestedLocation.address ?? data.address),
    areaLabel: asTrimmedString(
      nestedLocation.areaLabel ?? data.serviceArea ?? data.areaLabel
    ),
    city: asTrimmedString(nestedLocation.city ?? data.city),
    latitude: coordsValid ? rawLat : null,
    longitude: coordsValid ? rawLon : null,
    serviceRadiusKm: asFiniteNumber(
      nestedLocation.serviceRadiusKm ?? data.serviceRadiusKm
    ),
  };

  const rawServices = Array.isArray(data.servicesOffered)
    ? data.servicesOffered
    : Array.isArray(data.services)
      ? data.services
      : [];
  const servicesOffered = rawServices
    .map((item) => asTrimmedString(item))
    .filter((item): item is string => Boolean(item));

  const availableSlots = Array.isArray(data.availableSlots)
    ? data.availableSlots
        .map((slot) => asTrimmedString(slot))
        .filter((slot): slot is string => Boolean(slot))
    : [];

  let reviewSummary: ServiceReviewSummary | null = null;
  if (data.reviewSummary && typeof data.reviewSummary === 'object') {
    const rs = data.reviewSummary as Record<string, unknown>;
    const avg = asFiniteNumber(rs.averageRating);
    const count = asFiniteNumber(rs.reviewCount);
    if (
      avg !== null &&
      count !== null &&
      avg > 0 &&
      avg <= 5 &&
      count > 0
    ) {
      reviewSummary = {
        averageRating: Math.round(avg * 10) / 10,
        reviewCount: Math.floor(count),
      };
    }
  }

  const categoryDef = getServiceCategoryDefinition(categoryId);

  return {
    id: cleanId,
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
    location,
    featured: data.featured === true,
    isActive: true,
    verificationStatus,
    bookingEnabled: data.bookingEnabled !== false,
    availableSlots,
    reviewSummary,
    distanceKm: null,
    createdAt: asIsoString(data.createdAt),
    updatedAt: asIsoString(data.updatedAt),
  };
}

export function parseServiceReviewDocument(
  docId: string,
  providerId: string,
  data: Record<string, unknown>
): ServiceProviderReview | null {
  const cleanId = asTrimmedString(docId);
  const resolvedProviderId = asTrimmedString(data.providerId) ?? providerId;
  const rating = asFiniteNumber(data.rating);
  const comment = asTrimmedString(data.comment);
  const authorName = asTrimmedString(data.authorName);
  const authorUid = asTrimmedString(data.authorUid);
  if (
    !cleanId ||
    !resolvedProviderId ||
    rating === null ||
    !Number.isInteger(rating) ||
    rating < 1 ||
    rating > 5 ||
    !comment ||
    !authorName ||
    !authorUid
  ) {
    return null;
  }

  const createdAt = asIsoString(data.createdAt) ?? '';
  return {
    id: cleanId,
    providerId: resolvedProviderId,
    providerName: asTrimmedString(data.providerName),
    bookingId: asTrimmedString(data.bookingId),
    authorUid,
    authorName,
    rating,
    comment,
    createdAt,
    updatedAt: asIsoString(data.updatedAt) ?? createdAt,
  };
}

export function calculateReviewSummaryFromReviews(
  reviews: ServiceProviderReview[]
): ServiceReviewSummary | null {
  if (reviews.length === 0) return null;
  const valid = reviews.filter((r) => r.rating >= 1 && r.rating <= 5);
  if (valid.length === 0) return null;
  const sum = valid.reduce((acc, r) => acc + r.rating, 0);
  return {
    averageRating: Math.round((sum / valid.length) * 10) / 10,
    reviewCount: valid.length,
  };
}

export function validateReviewInput(input: {
  rating: number;
  comment: string;
  bookingId?: string | null;
}): { valid: true } | { valid: false; message: string } {
  if (
    typeof input.rating !== 'number' ||
    !Number.isInteger(input.rating) ||
    input.rating < 1 ||
    input.rating > 5
  ) {
    return { valid: false, message: 'Select a star rating from 1 to 5.' };
  }
  if (!input.comment || input.comment.trim().length < 3) {
    return {
      valid: false,
      message: 'Please enter written feedback (at least 3 characters).',
    };
  }
  if (input.bookingId !== undefined && !input.bookingId?.trim()) {
    return {
      valid: false,
      message: 'A verified completed booking is required to submit a review.',
    };
  }
  return { valid: true };
}

const VALID_BOOKING_STATUSES: ReadonlySet<BookingStatus> = new Set([
  'PENDING',
  'CONFIRMED',
  'REJECTED',
  'CANCELLED',
  'COMPLETED',
]);

export function parseServiceBookingDocument(
  docId: string,
  data: Record<string, unknown>
): ServiceBookingRequest | null {
  const cleanId = asTrimmedString(docId);
  const providerId = asTrimmedString(data.providerId);
  const providerName = asTrimmedString(data.providerName);
  const ownerUid = asTrimmedString(data.ownerUid);
  const serviceName = asTrimmedString(data.serviceName);
  const requestedDate = asTrimmedString(data.requestedDate);
  const requestedTime = asTrimmedString(data.requestedTime);
  const rawStatus = asTrimmedString(data.status) as BookingStatus | null;

  const rawPet =
    data.petSummary && typeof data.petSummary === 'object'
      ? (data.petSummary as Record<string, unknown>)
      : null;
  const petId = rawPet ? asTrimmedString(rawPet.petId) : asTrimmedString(data.petId);
  const petName = rawPet ? asTrimmedString(rawPet.petName) : asTrimmedString(data.petName);
  const species = rawPet ? asTrimmedString(rawPet.species) : 'Pet';
  const breed = rawPet ? asTrimmedString(rawPet.breed) : '';

  if (
    !cleanId ||
    !providerId ||
    !providerName ||
    !ownerUid ||
    !serviceName ||
    !requestedDate ||
    !requestedTime ||
    !petId ||
    !petName ||
    !rawStatus ||
    !VALID_BOOKING_STATUSES.has(rawStatus)
  ) {
    return null;
  }

  const petSummary: BookingPetSummary = {
    petId,
    petName,
    species: species ?? 'Pet',
    breed: breed ?? '',
  };

  const createdAt = asIsoString(data.createdAt) ?? '';

  return {
    id: cleanId,
    providerId,
    providerName,
    providerCategoryLabel:
      asTrimmedString(data.providerCategoryLabel) ?? 'Pet Services',
    ownerUid,
    petSummary,
    serviceName,
    requestedDate,
    requestedTime,
    notes: asTrimmedString(data.notes),
    status: rawStatus,
    rejectionReason: asTrimmedString(data.rejectionReason),
    createdAt,
    updatedAt: asIsoString(data.updatedAt) ?? createdAt,
  };
}

export function canUserCancelBooking(status: BookingStatus): boolean {
  return status === 'PENDING' || status === 'CONFIRMED';
}

export function canTransitionBookingStatus(
  fromStatus: BookingStatus,
  toStatus: BookingStatus,
  actor: 'owner' | 'provider'
): boolean {
  if (fromStatus === toStatus) return false;
  if (actor === 'owner') {
    return (
      (fromStatus === 'PENDING' || fromStatus === 'CONFIRMED') &&
      toStatus === 'CANCELLED'
    );
  }
  switch (fromStatus) {
    case 'PENDING':
      return (
        toStatus === 'CONFIRMED' ||
        toStatus === 'REJECTED' ||
        toStatus === 'CANCELLED'
      );
    case 'CONFIRMED':
      return toStatus === 'COMPLETED' || toStatus === 'CANCELLED';
    default:
      return false;
  }
}

export function validateBookingSubmission(input: {
  provider: ServiceProvider;
  petId: string;
  petName: string;
  serviceName: string;
  requestedDate: string;
  requestedTime: string;
  existingBookings: ServiceBookingRequest[];
  nowDate?: Date;
}): { valid: true } | { valid: false; message: string } {
  if (!input.provider.isActive || input.provider.verificationStatus !== 'VERIFIED') {
    return {
      valid: false,
      message: 'This provider is not currently active or verified for bookings.',
    };
  }
  if (!input.provider.bookingEnabled) {
    return {
      valid: false,
      message: 'This provider does not accept online booking requests.',
    };
  }
  if (!input.serviceName.trim()) {
    return { valid: false, message: 'Please select a service.' };
  }
  if (!input.petId.trim() || !input.petName.trim()) {
    return { valid: false, message: 'Please select a pet from your profiles.' };
  }
  if (!/^\d{4}-\d{2}-\d{2}$/.test(input.requestedDate.trim())) {
    return {
      valid: false,
      message: 'Enter a valid preferred date (YYYY-MM-DD).',
    };
  }
  if (!/^\d{2}:\d{2}$/.test(input.requestedTime.trim())) {
    return {
      valid: false,
      message: 'Enter a valid preferred time (HH:MM, 24-hour).',
    };
  }

  const [y, m, d] = input.requestedDate.trim().split('-').map(Number);
  const [hh, mm] = input.requestedTime.trim().split(':').map(Number);
  if (m < 1 || m > 12 || d < 1 || d > 31 || hh > 23 || mm > 59) {
    return { valid: false, message: 'Invalid booking date or time.' };
  }
  const target = new Date(y, m - 1, d, hh, mm, 0, 0);
  const now = input.nowDate ?? new Date();
  if (
    Number.isNaN(target.getTime()) ||
    target.getFullYear() !== y ||
    target.getMonth() !== m - 1 ||
    target.getDate() !== d
  ) {
    return { valid: false, message: 'Invalid calendar date.' };
  }
  if (target.getTime() <= now.getTime()) {
    return {
      valid: false,
      message: 'Booking date and time must be in the future.',
    };
  }

  const duplicate = input.existingBookings.find(
    (b) =>
      b.providerId === input.provider.id &&
      b.petSummary.petId === input.petId.trim() &&
      b.requestedDate === input.requestedDate.trim() &&
      b.requestedTime === input.requestedTime.trim() &&
      (b.status === 'PENDING' || b.status === 'CONFIRMED')
  );
  if (duplicate) {
    return {
      valid: false,
      message:
        'An active booking request for this pet, provider, date, and time already exists.',
    };
  }

  return { valid: true };
}

export function partitionBookings(
  bookings: ServiceBookingRequest[],
  todayIso: string
): { upcoming: ServiceBookingRequest[]; past: ServiceBookingRequest[] } {
  const upcoming: ServiceBookingRequest[] = [];
  const past: ServiceBookingRequest[] = [];

  for (const booking of bookings) {
    const isActiveStatus =
      booking.status === 'PENDING' || booking.status === 'CONFIRMED';
    if (isActiveStatus && booking.requestedDate >= todayIso) {
      upcoming.push(booking);
    } else {
      past.push(booking);
    }
  }

  upcoming.sort((a, b) =>
    `${a.requestedDate} ${a.requestedTime}`.localeCompare(
      `${b.requestedDate} ${b.requestedTime}`
    )
  );
  past.sort((a, b) =>
    `${b.requestedDate} ${b.requestedTime}`.localeCompare(
      `${a.requestedDate} ${a.requestedTime}`
    )
  );

  return { upcoming, past };
}

/**
 * Computes genuine Haversine distance in kilometers only when both user and
 * provider coordinates are valid. Never fabricates distances.
 */
export function calculateDistanceKm(
  from: Coordinates | null | undefined,
  location: ProviderLocation | null | undefined
): number | null {
  if (!from || !location) return null;
  const fromLat = from.latitude;
  const fromLon = from.longitude;
  const toLat = location.latitude;
  const toLon = location.longitude;

  if (
    !isValidCoordValue(fromLat, 90) ||
    !isValidCoordValue(fromLon, 180) ||
    !isValidCoordValue(toLat, 90) ||
    !isValidCoordValue(toLon, 180)
  ) {
    return null;
  }

  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const earthRadiusKm = 6371;
  const dLat = toRad(toLat - fromLat);
  const dLon = toRad(toLon - fromLon);
  const lat1 = toRad(fromLat);
  const lat2 = toRad(toLat);

  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(lat1) *
      Math.cos(lat2) *
      Math.sin(dLon / 2) *
      Math.sin(dLon / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return Math.round(earthRadiusKm * c * 10) / 10;
}

export function attachProviderDistances(
  providers: ServiceProvider[],
  userCoordinates: Coordinates | null
): ServiceProvider[] {
  return providers.map((provider) => ({
    ...provider,
    distanceKm: calculateDistanceKm(userCoordinates, provider.location),
  }));
}

export function matchesProviderArea(
  provider: ServiceProvider,
  areaQuery: string | null | undefined
): boolean {
  const cleaned = areaQuery?.trim().toLowerCase();
  if (!cleaned) return true;
  const areaFields = [
    provider.location.areaLabel ?? '',
    provider.location.city ?? '',
    provider.location.address ?? '',
  ];
  return areaFields.some((f) => f.toLowerCase().includes(cleaned));
}

export function filterProviders(
  providers: ServiceProvider[],
  filter: ServiceProviderFilter
): ServiceProvider[] {
  const categoryId: ServiceCategoryFilter = filter.categoryId ?? 'all';
  const query = filter.query?.trim().toLowerCase() ?? '';
  const areaLabel = filter.areaLabel?.trim() || null;

  const filtered = providers.filter((provider) => {
    if (!provider.isActive) return false;
    if (categoryId !== 'all' && provider.categoryId !== categoryId) {
      return false;
    }
    if (areaLabel && !matchesProviderArea(provider, areaLabel)) {
      return false;
    }
    if (!query) return true;

    const haystacks = [
      provider.name,
      provider.categoryLabel,
      provider.description ?? '',
      provider.location.areaLabel ?? '',
      provider.location.city ?? '',
      provider.location.address ?? '',
      ...provider.servicesOffered,
    ];
    return haystacks.some((value) => value.toLowerCase().includes(query));
  });

  // Sort nearest-first when distances exist, keeping providers without coords after
  return [...filtered].sort((a, b) => {
    const aHas = typeof a.distanceKm === 'number' && Number.isFinite(a.distanceKm);
    const bHas = typeof b.distanceKm === 'number' && Number.isFinite(b.distanceKm);
    if (aHas && bHas) return (a.distanceKm ?? 0) - (b.distanceKm ?? 0);
    if (aHas) return -1;
    if (bHas) return 1;
    return a.name.localeCompare(b.name);
  });
}

export function partitionNearbyProviders(
  providers: ServiceProvider[],
  options: {
    userCoordinates: Coordinates | null;
    radiusKm?: number | null;
    manualAreaLabel?: string | null;
  }
): NearbyProvidersPartition {
  const activeProviders = providers.filter((p) => p.isActive);

  if (options.userCoordinates) {
    const radiusKm =
      typeof options.radiusKm === 'number' && options.radiusKm > 0
        ? options.radiusKm
        : null;

    const nearbyWithDistance = activeProviders
      .filter((p) => {
        if (typeof p.distanceKm !== 'number' || !Number.isFinite(p.distanceKm)) {
          return false;
        }
        return radiusKm === null || p.distanceKm <= radiusKm;
      })
      .sort((a, b) => (a.distanceKm ?? 0) - (b.distanceKm ?? 0));

    const withoutCoordinates = activeProviders.filter(
      (p) => p.distanceKm === null || !Number.isFinite(p.distanceKm)
    );

    return { nearbyWithDistance, withoutCoordinates };
  }

  if (options.manualAreaLabel?.trim()) {
    const matchingArea = activeProviders.filter((p) =>
      matchesProviderArea(p, options.manualAreaLabel)
    );
    return {
      nearbyWithDistance: matchingArea,
      withoutCoordinates: [],
    };
  }

  return {
    nearbyWithDistance: [],
    withoutCoordinates: [],
  };
}

export function selectNearbyProviders(
  providers: ServiceProvider[],
  options: {
    userCoordinates: Coordinates | null;
    radiusKm?: number | null;
    manualAreaLabel?: string | null;
  }
): ServiceProvider[] {
  return partitionNearbyProviders(providers, options).nearbyWithDistance;
}

export function selectFeaturedProviders(
  providers: ServiceProvider[]
): ServiceProvider[] {
  return providers.filter((p) => p.isActive && p.featured);
}

export function selectRecentlyViewedProviders(
  providers: ServiceProvider[],
  recentIds: string[]
): ServiceProvider[] {
  if (recentIds.length === 0 || providers.length === 0) return [];
  const byId = new Map(providers.map((p) => [p.id, p]));
  const result: ServiceProvider[] = [];
  for (const id of recentIds) {
    const match = byId.get(id);
    if (match && match.isActive) {
      result.push(match);
    }
  }
  return result;
}

export function formatPhoneForDialer(
  phone: string | null | undefined
): string | null {
  if (!phone) return null;
  const cleaned = phone.replace(/[^\d+]/g, '');
  const digitsOnly = cleaned.replace(/\D/g, '');
  if (digitsOnly.length < 7) return null;
  return `tel:${cleaned}`;
}

export function buildDirectionsUrl(
  location: ProviderLocation | null | undefined
): string | null {
  if (!location) return null;

  if (
    isValidCoordValue(location.latitude, 90) &&
    isValidCoordValue(location.longitude, 180)
  ) {
    return `https://www.google.com/maps/search/?api=1&query=${location.latitude},${location.longitude}`;
  }

  const addressText = [location.address, location.city]
    .filter((v): v is string => Boolean(v?.trim()))
    .join(', ');
  if (!addressText) return null;

  return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(
    addressText
  )}`;
}

export function formatDistanceLabel(distanceKm: number | null): string | null {
  if (distanceKm === null || !Number.isFinite(distanceKm)) return null;
  if (distanceKm < 1) {
    const meters = Math.round(distanceKm * 1000);
    return `${meters} m away`;
  }
  return `${distanceKm.toFixed(1)} km away`;
}

export function inferOsmCategory(
  tags: Record<string, unknown>
): ServiceCategoryId {
  const amenity = asTrimmedString(tags.amenity)?.toLowerCase() ?? '';
  const shop = asTrimmedString(tags.shop)?.toLowerCase() ?? '';
  const emergency = asTrimmedString(tags.emergency)?.toLowerCase() ?? '';
  const grooming = asTrimmedString(tags.grooming)?.toLowerCase() ?? '';

  if (amenity === 'veterinary' && emergency === 'yes') {
    return 'pet-emergency-services';
  }
  if (amenity === 'veterinary') {
    return 'veterinary-clinics';
  }
  if (shop === 'pet_grooming' || grooming === 'yes') {
    return 'pet-grooming';
  }
  if (amenity === 'animal_boarding' || amenity === 'kennel') {
    return 'pet-boarding';
  }
  if (amenity === 'animal_training') {
    return 'pet-training';
  }
  if (amenity === 'animal_shelter') {
    return 'pet-sitting';
  }
  if (shop === 'pet') {
    return 'pet-shops';
  }
  return 'veterinary-clinics';
}

function buildOsmAddress(tags: Record<string, unknown>): string | null {
  const full = asTrimmedString(tags['addr:full']);
  if (full) return full;

  const streetPart = [
    asTrimmedString(tags['addr:housenumber']),
    asTrimmedString(tags['addr:street']),
  ]
    .filter((v): v is string => Boolean(v))
    .join(' ');
  const suburb =
    asTrimmedString(tags['addr:suburb']) ??
    asTrimmedString(tags['addr:neighbourhood']);
  const city =
    asTrimmedString(tags['addr:city']) ??
    asTrimmedString(tags['addr:town']) ??
    asTrimmedString(tags['addr:state']);

  const parts = [streetPart, suburb, city].filter((v): v is string => Boolean(v));
  return parts.length > 0 ? parts.join(', ') : null;
}

/**
 * Parses OpenStreetMap Overpass API response elements into genuine, unverified
 * ServiceProvider entries. Never invents phone numbers, ratings, or descriptions.
 */
export function parseOverpassPlacesPayload(
  payload: unknown,
  fallbackAreaLabel: string | null = null
): ServiceProvider[] {
  if (!payload || typeof payload !== 'object') return [];
  const elements = (payload as { elements?: unknown }).elements;
  if (!Array.isArray(elements)) return [];

  const providers: ServiceProvider[] = [];
  const seenIds = new Set<string>();

  for (const rawEl of elements) {
    if (!rawEl || typeof rawEl !== 'object') continue;
    const el = rawEl as Record<string, unknown>;
    const elType = asTrimmedString(el.type) ?? 'node';
    const elId = el.id !== undefined && el.id !== null ? String(el.id) : null;
    const tags =
      el.tags && typeof el.tags === 'object'
        ? (el.tags as Record<string, unknown>)
        : null;
    if (!elId || !tags) continue;

    const name =
      asTrimmedString(tags.name) ??
      asTrimmedString(tags['name:en']) ??
      asTrimmedString(tags.brand);
    if (!name) continue;

    const center =
      el.center && typeof el.center === 'object'
        ? (el.center as Record<string, unknown>)
        : null;
    const lat = asFiniteNumber(el.lat ?? center?.lat);
    const lon = asFiniteNumber(el.lon ?? center?.lon);
    if (!isValidCoordValue(lat, 90) || !isValidCoordValue(lon, 180)) continue;

    const id = `osm-${elType}-${elId}`;
    if (seenIds.has(id)) continue;
    seenIds.add(id);

    const categoryId = inferOsmCategory(tags);
    const categoryDef = getServiceCategoryDefinition(categoryId);
    const phone =
      asTrimmedString(tags.phone) ??
      asTrimmedString(tags['contact:phone']) ??
      asTrimmedString(tags.mobile);
    const website =
      asTrimmedString(tags.website) ??
      asTrimmedString(tags['contact:website']);
    const email =
      asTrimmedString(tags.email) ??
      asTrimmedString(tags['contact:email']);
    const openingHours = asTrimmedString(tags.opening_hours);
    const address = buildOsmAddress(tags);
    const city =
      asTrimmedString(tags['addr:city']) ??
      asTrimmedString(tags['addr:town']);
    const areaLabel =
      asTrimmedString(tags['addr:suburb']) ??
      city ??
      fallbackAreaLabel;

    providers.push({
      id,
      name,
      categoryId,
      categoryLabel: categoryDef.label,
      description:
        asTrimmedString(tags.description) ??
        `${categoryDef.label} listed on OpenStreetMap global directory.`,
      profileImageUrl: null,
      phone,
      email,
      website,
      openingHours,
      servicesOffered: [categoryDef.label],
      location: {
        address,
        areaLabel,
        city,
        latitude: lat,
        longitude: lon,
        serviceRadiusKm: null,
      },
      featured: false,
      isActive: true,
      verificationStatus: 'PENDING',
      bookingEnabled: false,
      availableSlots: [],
      reviewSummary: null,
      distanceKm: null,
      source: 'osm',
      createdAt: null,
      updatedAt: null,
    });
  }

  return providers;
}

function isPetCarePlaceByTagsOrName(
  tags: Record<string, unknown>,
  name: string
): boolean {
  const amenity = asTrimmedString(tags.amenity)?.toLowerCase() ?? '';
  const shop = asTrimmedString(tags.shop)?.toLowerCase() ?? '';
  const healthcare = asTrimmedString(tags.healthcare)?.toLowerCase() ?? '';
  if (
    amenity === 'veterinary' ||
    amenity === 'animal_boarding' ||
    amenity === 'animal_shelter' ||
    amenity === 'animal_training' ||
    amenity === 'kennel' ||
    shop === 'pet' ||
    shop === 'pet_grooming' ||
    healthcare === 'veterinary'
  ) {
    return true;
  }

  const lowerName = name.toLowerCase();
  return (
    lowerName.includes('veterinary') ||
    lowerName.includes('vet clinic') ||
    lowerName.includes('pet clinic') ||
    lowerName.includes('animal hospital') ||
    lowerName.includes('animal clinic') ||
    lowerName.includes('pet shop') ||
    lowerName.includes('pet store') ||
    lowerName.includes('pet care') ||
    lowerName.includes('pet grooming')
  );
}

/**
 * Parses OpenStreetMap Photon GeoJSON features into verified-format
 * ServiceProvider entries while strictly filtering out non-pet places.
 */
export function parsePhotonPlacesPayload(
  payload: unknown,
  fallbackAreaLabel: string | null = null
): ServiceProvider[] {
  if (!payload || typeof payload !== 'object') return [];
  const features = (payload as { features?: unknown }).features;
  if (!Array.isArray(features)) return [];

  const providers: ServiceProvider[] = [];
  const seenIds = new Set<string>();

  for (const rawFeature of features) {
    if (!rawFeature || typeof rawFeature !== 'object') continue;
    const feature = rawFeature as Record<string, unknown>;
    const props =
      feature.properties && typeof feature.properties === 'object'
        ? (feature.properties as Record<string, unknown>)
        : null;
    const geometry =
      feature.geometry && typeof feature.geometry === 'object'
        ? (feature.geometry as Record<string, unknown>)
        : null;
    if (!props || !geometry) continue;

    const coordsArr = Array.isArray(geometry.coordinates)
      ? geometry.coordinates
      : null;
    if (!coordsArr || coordsArr.length < 2) continue;
    const lon = asFiniteNumber(coordsArr[0]);
    const lat = asFiniteNumber(coordsArr[1]);
    if (!isValidCoordValue(lat, 90) || !isValidCoordValue(lon, 180)) continue;

    const name = asTrimmedString(props.name);
    if (!name) continue;

    const osmKey = asTrimmedString(props.osm_key)?.toLowerCase() ?? '';
    const osmValue = asTrimmedString(props.osm_value)?.toLowerCase() ?? '';
    const syntheticTags: Record<string, unknown> = {
      ...(osmKey && osmValue ? { [osmKey]: osmValue } : {}),
    };
    if (!isPetCarePlaceByTagsOrName(syntheticTags, name)) continue;

    const rawOsmType = asTrimmedString(props.osm_type)?.toUpperCase() ?? 'N';
    const elType =
      rawOsmType === 'W' ? 'way' : rawOsmType === 'R' ? 'relation' : 'node';
    const elId =
      props.osm_id !== undefined && props.osm_id !== null
        ? String(props.osm_id)
        : `${lat?.toFixed(4)}-${lon?.toFixed(4)}`;
    const id = `osm-${elType}-${elId}`;
    if (seenIds.has(id)) continue;
    seenIds.add(id);

    const categoryId = inferOsmCategory(syntheticTags);
    const categoryDef = getServiceCategoryDefinition(categoryId);
    const addressParts = [
      asTrimmedString(props.street),
      asTrimmedString(props.locality) ?? asTrimmedString(props.district),
      asTrimmedString(props.city),
    ].filter((part): part is string => Boolean(part));

    providers.push({
      id,
      name,
      categoryId,
      categoryLabel: categoryDef.label,
      description: `${categoryDef.label} listed on OpenStreetMap directory.`,
      profileImageUrl: null,
      phone: null,
      email: null,
      website: null,
      openingHours: null,
      servicesOffered: [categoryDef.label],
      location: {
        address: addressParts.length > 0 ? addressParts.join(', ') : null,
        areaLabel:
          asTrimmedString(props.locality) ??
          asTrimmedString(props.district) ??
          asTrimmedString(props.city) ??
          fallbackAreaLabel,
        city: asTrimmedString(props.city),
        latitude: lat,
        longitude: lon,
        serviceRadiusKm: null,
      },
      featured: false,
      isActive: true,
      verificationStatus: 'PENDING',
      bookingEnabled: false,
      availableSlots: [],
      reviewSummary: null,
      distanceKm: null,
      source: 'osm',
      createdAt: null,
      updatedAt: null,
    });
  }

  return providers;
}

/**
 * Parses OpenStreetMap Nominatim bounded search results (`format=jsonv2&addressdetails=1&extratags=1`).
 */
export function parseNominatimPlacesPayload(
  payload: unknown,
  fallbackAreaLabel: string | null = null
): ServiceProvider[] {
  if (!Array.isArray(payload)) return [];

  const providers: ServiceProvider[] = [];
  const seenIds = new Set<string>();

  for (const rawItem of payload) {
    if (!rawItem || typeof rawItem !== 'object') continue;
    const item = rawItem as Record<string, unknown>;
    const lat = asFiniteNumber(
      typeof item.lat === 'string' && item.lat.trim() ? Number(item.lat) : item.lat
    );
    const lon = asFiniteNumber(
      typeof item.lon === 'string' && item.lon.trim() ? Number(item.lon) : item.lon
    );
    if (!isValidCoordValue(lat, 90) || !isValidCoordValue(lon, 180)) continue;

    const name = asTrimmedString(item.name);
    if (!name) continue;

    const category = asTrimmedString(item.category)?.toLowerCase() ?? '';
    const itemType = asTrimmedString(item.type)?.toLowerCase() ?? '';
    const extratags =
      item.extratags && typeof item.extratags === 'object'
        ? (item.extratags as Record<string, unknown>)
        : {};
    const syntheticTags: Record<string, unknown> = {
      ...extratags,
      ...(category && itemType ? { [category]: itemType } : {}),
    };
    if (!isPetCarePlaceByTagsOrName(syntheticTags, name)) continue;

    const elType = asTrimmedString(item.osm_type) ?? 'node';
    const elId =
      item.osm_id !== undefined && item.osm_id !== null
        ? String(item.osm_id)
        : String(item.place_id ?? `${lat?.toFixed(4)}-${lon?.toFixed(4)}`);
    const id = `osm-${elType}-${elId}`;
    if (seenIds.has(id)) continue;
    seenIds.add(id);

    const addr =
      item.address && typeof item.address === 'object'
        ? (item.address as Record<string, unknown>)
        : {};
    const categoryId = inferOsmCategory(syntheticTags);
    const categoryDef = getServiceCategoryDefinition(categoryId);
    const city =
      asTrimmedString(addr.city) ??
      asTrimmedString(addr.town) ??
      asTrimmedString(addr.state_district);
    const areaLabel =
      asTrimmedString(addr.suburb) ??
      asTrimmedString(addr.neighbourhood) ??
      city ??
      fallbackAreaLabel;
    const addressParts = [
      asTrimmedString(addr.road),
      asTrimmedString(addr.suburb) ?? asTrimmedString(addr.neighbourhood),
      city,
    ].filter((part): part is string => Boolean(part));

    providers.push({
      id,
      name,
      categoryId,
      categoryLabel: categoryDef.label,
      description: `${categoryDef.label} listed on OpenStreetMap directory.`,
      profileImageUrl: null,
      phone:
        asTrimmedString(extratags.phone) ??
        asTrimmedString(extratags['contact:phone']) ??
        null,
      email:
        asTrimmedString(extratags.email) ??
        asTrimmedString(extratags['contact:email']) ??
        null,
      website:
        asTrimmedString(extratags.website) ??
        asTrimmedString(extratags['contact:website']) ??
        null,
      openingHours: asTrimmedString(extratags.opening_hours),
      servicesOffered: [categoryDef.label],
      location: {
        address: addressParts.length > 0 ? addressParts.join(', ') : null,
        areaLabel,
        city,
        latitude: lat,
        longitude: lon,
        serviceRadiusKm: null,
      },
      featured: false,
      isActive: true,
      verificationStatus: 'PENDING',
      bookingEnabled: false,
      availableSlots: [],
      reviewSummary: null,
      distanceKm: null,
      source: 'osm',
      createdAt: null,
      updatedAt: null,
    });
  }

  return providers;
}
