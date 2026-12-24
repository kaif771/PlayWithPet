import { Platform } from 'react-native';

import {
  parseNominatimPlacesPayload,
  parseOverpassPlacesPayload,
  parsePhotonPlacesPayload,
} from '@/services/serviceDiscoveryCore';
import type { Coordinates, ServiceProvider } from '@/types/service';

const NOMINATIM_URL = 'https://nominatim.openstreetmap.org/search';
const PHOTON_URL = 'https://photon.komoot.io/api/';
const OVERPASS_API_URL = 'https://overpass-api.de/api/interpreter';

const REQUEST_HEADERS: Record<string, string> =
  Platform.OS === 'web'
    ? { Accept: 'application/json, */*' }
    : {
        Accept: 'application/json, */*',
        'User-Agent': 'PlayWithPetApp/1.2.1 (https://github.com/kaif771/PlayWithPet)',
      };

const CACHE_TTL_MS = 10 * 60 * 1000;

interface CacheItem<T> {
  value: T;
  fetchedAtMs: number;
}

const geocodeCache = new Map<string, CacheItem<Coordinates | null>>();
const placesCache = new Map<string, CacheItem<ServiceProvider[]>>();
const osmProviderById = new Map<string, ServiceProvider>();

function isFresh(entry: { fetchedAtMs: number } | undefined | null): boolean {
  return Boolean(entry && Date.now() - entry.fetchedAtMs < CACHE_TTL_MS);
}

async function fetchWithTimeout(
  url: string,
  init: RequestInit,
  timeoutMs = 10000
): Promise<Response> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(url, { ...init, signal: controller.signal });
  } finally {
    clearTimeout(timer);
  }
}

function computeBoundingBox(
  center: Coordinates,
  radiusKm: number
): { minLat: number; maxLat: number; minLon: number; maxLon: number } {
  const latDelta = radiusKm / 111;
  const cosLat = Math.max(Math.cos((center.latitude * Math.PI) / 180), 0.2);
  const lonDelta = radiusKm / (111 * cosLat);
  return {
    minLat: Math.max(center.latitude - latDelta, -85),
    maxLat: Math.min(center.latitude + latDelta, 85),
    minLon: Math.max(center.longitude - lonDelta, -180),
    maxLon: Math.min(center.longitude + lonDelta, 180),
  };
}

export function getCachedGlobalProviderById(
  providerId: string
): ServiceProvider | null {
  return osmProviderById.get(providerId.trim()) ?? null;
}

/**
 * Resolves any city, neighborhood, or postal area worldwide into coordinates
 * using OpenStreetMap Nominatim with Photon fallback (no API key or billing).
 */
export async function resolveAreaCoordinatesGlobally(
  areaQuery: string
): Promise<Coordinates | null> {
  const clean = areaQuery.trim();
  if (!clean) return null;

  const key = clean.toLowerCase();
  const cached = geocodeCache.get(key);
  if (isFresh(cached) && cached) return cached.value;

  try {
    const url = `${NOMINATIM_URL}?q=${encodeURIComponent(
      clean
    )}&format=jsonv2&limit=1`;
    const res = await fetchWithTimeout(url, { headers: REQUEST_HEADERS }, 8000);
    if (res.ok) {
      const json = (await res.json()) as unknown;
      if (Array.isArray(json) && json.length > 0) {
        const first = json[0] as Record<string, unknown>;
        const lat = Number(first.lat);
        const lon = Number(first.lon);
        if (Number.isFinite(lat) && Number.isFinite(lon)) {
          const coords = { latitude: lat, longitude: lon };
          geocodeCache.set(key, { value: coords, fetchedAtMs: Date.now() });
          return coords;
        }
      }
    }
  } catch {
    // Fall back to Photon geocoder below
  }

  try {
    const photonUrl = `${PHOTON_URL}?q=${encodeURIComponent(clean)}&limit=1`;
    const res = await fetchWithTimeout(photonUrl, { headers: REQUEST_HEADERS }, 8000);
    if (res.ok) {
      const json = (await res.json()) as {
        features?: Array<{ geometry?: { coordinates?: [number, number] } }>;
      };
      const pair = json.features?.[0]?.geometry?.coordinates;
      if (Array.isArray(pair) && pair.length >= 2) {
        const lon = Number(pair[0]);
        const lat = Number(pair[1]);
        if (Number.isFinite(lat) && Number.isFinite(lon)) {
          const coords = { latitude: lat, longitude: lon };
          geocodeCache.set(key, { value: coords, fetchedAtMs: Date.now() });
          return coords;
        }
      }
    }
  } catch {
    // Both geocoders unavailable or offline
  }

  geocodeCache.set(key, { value: null, fetchedAtMs: Date.now() });
  return null;
}

async function fetchFromOverpassFast(
  coords: Coordinates,
  radiusMeters: number,
  fallbackAreaLabel: string | null
): Promise<ServiceProvider[]> {
  const cappedRadius = Math.min(radiusMeters, 10000);
  const overpassQuery = `[out:json][timeout:6];(nwr["amenity"="veterinary"](around:${cappedRadius},${coords.latitude},${coords.longitude});nwr["shop"~"^(pet|pet_grooming)$"](around:${cappedRadius},${coords.latitude},${coords.longitude});nwr["amenity"~"^(animal_boarding|animal_shelter)$"](around:${cappedRadius},${coords.latitude},${coords.longitude}););out center 50;`;

  const url = `${OVERPASS_API_URL}?data=${encodeURIComponent(overpassQuery)}`;
  const res = await fetchWithTimeout(url, { headers: REQUEST_HEADERS }, 6500);
  if (!res.ok) {
    throw new Error(`Overpass returned HTTP ${res.status}`);
  }
  const payload = (await res.json()) as unknown;
  return parseOverpassPlacesPayload(payload, fallbackAreaLabel);
}

async function fetchFromPhotonAndNominatim(
  coords: Coordinates,
  radiusKm: number,
  fallbackAreaLabel: string | null
): Promise<ServiceProvider[]> {
  const bbox = computeBoundingBox(coords, radiusKm);
  const photonBbox = `${bbox.minLon.toFixed(4)},${bbox.minLat.toFixed(
    4
  )},${bbox.maxLon.toFixed(4)},${bbox.maxLat.toFixed(4)}`;
  const nominatimViewbox = `${bbox.minLon.toFixed(4)},${bbox.maxLat.toFixed(
    4
  )},${bbox.maxLon.toFixed(4)},${bbox.minLat.toFixed(4)}`;

  const requests = await Promise.allSettled([
    fetchWithTimeout(
      `${PHOTON_URL}?q=veterinary&bbox=${photonBbox}&limit=20`,
      { headers: REQUEST_HEADERS },
      7000
    ).then(async (r) => (r.ok ? parsePhotonPlacesPayload(await r.json(), fallbackAreaLabel) : [])),
    fetchWithTimeout(
      `${PHOTON_URL}?q=pet&bbox=${photonBbox}&limit=20`,
      { headers: REQUEST_HEADERS },
      7000
    ).then(async (r) => (r.ok ? parsePhotonPlacesPayload(await r.json(), fallbackAreaLabel) : [])),
    fetchWithTimeout(
      `${NOMINATIM_URL}?q=veterinary&format=jsonv2&addressdetails=1&extratags=1&limit=20&bounded=1&viewbox=${nominatimViewbox}`,
      { headers: REQUEST_HEADERS },
      7000
    ).then(async (r) => (r.ok ? parseNominatimPlacesPayload(await r.json(), fallbackAreaLabel) : [])),
    fetchWithTimeout(
      `${NOMINATIM_URL}?q=${encodeURIComponent('pet shop')}&format=jsonv2&addressdetails=1&extratags=1&limit=20&bounded=1&viewbox=${nominatimViewbox}`,
      { headers: REQUEST_HEADERS },
      7000
    ).then(async (r) => (r.ok ? parseNominatimPlacesPayload(await r.json(), fallbackAreaLabel) : [])),
  ]);

  const combined: ServiceProvider[] = [];
  for (const res of requests) {
    if (res.status === 'fulfilled') {
      combined.push(...res.value);
    }
  }
  return combined;
}

/**
 * Queries real-world veterinary clinics, pet shops, groomers, boarding,
 * and animal shelters around any location worldwide via CORS-safe OpenStreetMap
 * Overpass + Photon/Nominatim parallel fallback (zero API keys, zero billing).
 */
export async function fetchGlobalPetServices(options: {
  coordinates?: Coordinates | null;
  areaLabel?: string | null;
  radiusKm?: number | null;
  forceRefresh?: boolean;
}): Promise<{
  providers: ServiceProvider[];
  resolvedCoordinates: Coordinates | null;
}> {
  let coords = options.coordinates ?? null;
  if (!coords && options.areaLabel?.trim()) {
    coords = await resolveAreaCoordinatesGlobally(options.areaLabel);
    if (!coords) {
      throw new Error(
        `Could not locate "${options.areaLabel.trim()}". Try including the city or country name.`
      );
    }
  }
  if (!coords) {
    return { providers: [], resolvedCoordinates: null };
  }

  const effectiveRadiusKm = Math.min(Math.max(options.radiusKm ?? 10, 3), 25);
  const radiusMeters = Math.round(effectiveRadiusKm * 1000);
  const cacheKey = `${coords.latitude.toFixed(2)},${coords.longitude.toFixed(
    2
  )},${effectiveRadiusKm}`;

  if (!options.forceRefresh) {
    const cached = placesCache.get(cacheKey);
    if (isFresh(cached) && cached) {
      return {
        providers: cached.value,
        resolvedCoordinates: coords,
      };
    }
  }

  const fallbackLabel = options.areaLabel ?? null;
  const [overpassRes, fastIndexRes] = await Promise.allSettled([
    fetchFromOverpassFast(coords, radiusMeters, fallbackLabel),
    fetchFromPhotonAndNominatim(coords, effectiveRadiusKm, fallbackLabel),
  ]);

  const mergedById = new Map<string, ServiceProvider>();
  // Prefer richer Overpass tag metadata first, then merge Photon/Nominatim entries
  if (overpassRes.status === 'fulfilled') {
    for (const item of overpassRes.value) {
      mergedById.set(item.id, item);
    }
  }
  if (fastIndexRes.status === 'fulfilled') {
    for (const item of fastIndexRes.value) {
      if (!mergedById.has(item.id)) {
        mergedById.set(item.id, item);
      }
    }
  }

  if (
    overpassRes.status === 'rejected' &&
    fastIndexRes.status === 'rejected'
  ) {
    throw new Error('Unable to reach OpenStreetMap global directory right now.');
  }

  const providers = Array.from(mergedById.values());
  for (const provider of providers) {
    osmProviderById.set(provider.id, provider);
  }
  placesCache.set(cacheKey, {
    value: providers,
    fetchedAtMs: Date.now(),
  });

  return { providers, resolvedCoordinates: coords };
}
