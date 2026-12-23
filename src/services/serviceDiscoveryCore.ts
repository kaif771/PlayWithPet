import type {
  Coordinates,
  ProviderLocation,
  ServiceCategoryDefinition,
  ServiceCategoryFilter,
  ServiceCategoryId,
  ServiceProvider,
  ServiceProviderFilter,
} from '@/types/service';

export const SERVICE_CATEGORIES: ServiceCategoryDefinition[] = [
  {
    id: 'veterinary-clinics',
    label: 'Veterinary Clinics',
    shortLabel: 'Vets',
    iconName: 'medkit-outline',
    accentColor: '#E84D4D',
    softBg: '#FDECEC',
  },
  {
    id: 'pet-grooming',
    label: 'Pet Grooming',
    shortLabel: 'Grooming',
    iconName: 'cut-outline',
    accentColor: '#D97724',
    softBg: '#FEF3E8',
  },
  {
    id: 'pet-boarding',
    label: 'Pet Boarding',
    shortLabel: 'Boarding',
    iconName: 'home-outline',
    accentColor: '#3B82F6',
    softBg: '#EDF4FF',
  },
  {
    id: 'pet-training',
    label: 'Pet Training',
    shortLabel: 'Training',
    iconName: 'school-outline',
    accentColor: '#7C4DFF',
    softBg: '#F3EEFF',
  },
  {
    id: 'pet-walking',
    label: 'Pet Walking',
    shortLabel: 'Walking',
    iconName: 'walk-outline',
    accentColor: '#2B8A63',
    softBg: '#E9F7F1',
  },
  {
    id: 'pet-sitting',
    label: 'Pet Sitting',
    shortLabel: 'Sitting',
    iconName: 'heart-outline',
    accentColor: '#C2410C',
    softBg: '#FFF1E6',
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
  return (
    CATEGORY_BY_ID.get(categoryId) ?? SERVICE_CATEGORIES[0]
  );
}

export function normalizeCategoryId(raw: unknown): ServiceCategoryId | null {
  if (typeof raw !== 'string') return null;
  const cleaned = raw.trim().toLowerCase();
  if (CATEGORY_BY_ID.has(cleaned as ServiceCategoryId)) {
    return cleaned as ServiceCategoryId;
  }
  const byLabel = SERVICE_CATEGORIES.find(
    (c) => c.label.toLowerCase() === cleaned || c.shortLabel.toLowerCase() === cleaned
  );
  return byLabel ? byLabel.id : null;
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

export function filterProviders(
  providers: ServiceProvider[],
  filter: ServiceProviderFilter
): ServiceProvider[] {
  const categoryId: ServiceCategoryFilter = filter.categoryId ?? 'all';
  const query = filter.query?.trim().toLowerCase() ?? '';

  return providers.filter((provider) => {
    if (!provider.isActive) return false;
    if (categoryId !== 'all' && provider.categoryId !== categoryId) {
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
}

export function selectNearbyProviders(
  providers: ServiceProvider[],
  options: {
    userCoordinates: Coordinates | null;
    manualAreaLabel?: string | null;
  }
): ServiceProvider[] {
  const activeProviders = providers.filter((p) => p.isActive);

  if (options.userCoordinates) {
    const withDistance = activeProviders
      .filter((p) => typeof p.distanceKm === 'number' && Number.isFinite(p.distanceKm))
      .sort((a, b) => (a.distanceKm ?? 0) - (b.distanceKm ?? 0));
    return withDistance;
  }

  const areaQuery = options.manualAreaLabel?.trim().toLowerCase();
  if (areaQuery) {
    return activeProviders.filter((p) => {
      const areaFields = [
        p.location.areaLabel ?? '',
        p.location.city ?? '',
        p.location.address ?? '',
      ];
      return areaFields.some((f) => f.toLowerCase().includes(areaQuery));
    });
  }

  return [];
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
