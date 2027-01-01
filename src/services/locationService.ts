import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Location from 'expo-location';
import { Linking, Platform } from 'react-native';

import {
  DEFAULT_SEARCH_RADIUS_KM,
  SEARCH_RADIUS_OPTIONS_KM,
} from '@/services/serviceDiscoveryCore';
import type {
  Coordinates,
  LocationPermissionState,
  UserLocationSnapshot,
} from '@/types/service';

const MANUAL_AREA_STORAGE_KEY = '@playwithpet_manual_area_v1';
const SEARCH_RADIUS_STORAGE_KEY = '@playwithpet_search_radius_v1';

export const LOCATION_PERMISSION_RATIONALE =
  'PlayWithPet uses your approximate foreground location once when requested to sort nearby pet care providers and show distance. Background location and continuous tracking are never used.';

export async function getSavedSearchRadiusKm(): Promise<number | null> {
  try {
    const raw = await AsyncStorage.getItem(SEARCH_RADIUS_STORAGE_KEY);
    if (raw === null) return DEFAULT_SEARCH_RADIUS_KM;
    if (raw === 'any') return null;
    const parsed = Number(raw);
    if (
      SEARCH_RADIUS_OPTIONS_KM.includes(
        parsed as (typeof SEARCH_RADIUS_OPTIONS_KM)[number]
      )
    ) {
      return parsed;
    }
    return DEFAULT_SEARCH_RADIUS_KM;
  } catch {
    return DEFAULT_SEARCH_RADIUS_KM;
  }
}

export async function saveSearchRadiusKm(
  radiusKm: number | null
): Promise<number | null> {
  try {
    await AsyncStorage.setItem(
      SEARCH_RADIUS_STORAGE_KEY,
      radiusKm === null ? 'any' : String(radiusKm)
    );
  } catch {
    // Non-blocking
  }
  return radiusKm;
}

export async function getSavedManualArea(): Promise<string | null> {
  try {
    const saved = await AsyncStorage.getItem(MANUAL_AREA_STORAGE_KEY);
    const trimmed = saved?.trim();
    return trimmed ? trimmed : null;
  } catch {
    return null;
  }
}

export async function saveManualArea(area: string | null): Promise<string | null> {
  const trimmed = area?.trim() || null;
  try {
    if (trimmed) {
      await AsyncStorage.setItem(MANUAL_AREA_STORAGE_KEY, trimmed);
    } else {
      await AsyncStorage.removeItem(MANUAL_AREA_STORAGE_KEY);
    }
  } catch {
    // Non-blocking
  }
  return trimmed;
}

export async function getInitialLocationState(): Promise<UserLocationSnapshot> {
  const manualAreaLabel = await getSavedManualArea();

  if (Platform.OS === 'web') {
    return {
      permission: 'idle',
      canAskAgain: true,
      coordinates: null,
      detectedAreaLabel: null,
      manualAreaLabel,
      errorMessage: null,
    };
  }

  try {
    const existing = await Location.getForegroundPermissionsAsync();
    const permission: LocationPermissionState =
      existing.status === Location.PermissionStatus.GRANTED
        ? 'granted'
        : existing.status === Location.PermissionStatus.DENIED
          ? 'denied'
          : 'idle';

    return {
      permission,
      canAskAgain: existing.canAskAgain ?? true,
      coordinates: null,
      detectedAreaLabel: null,
      manualAreaLabel,
      errorMessage: null,
    };
  } catch {
    return {
      permission: 'unavailable',
      canAskAgain: false,
      coordinates: null,
      detectedAreaLabel: null,
      manualAreaLabel,
      errorMessage: null,
    };
  }
}

async function resolveAreaLabel(coords: Coordinates): Promise<string | null> {
  try {
    const results = await Location.reverseGeocodeAsync(coords);
    const first = results[0];
    if (!first) return null;
    const parts = [first.district || first.subregion || first.name, first.city]
      .filter((part): part is string => Boolean(part?.trim()));
    if (parts.length === 0) return null;
    return Array.from(new Set(parts)).join(', ');
  } catch {
    return null;
  }
}

/**
 * Requests one-time foreground location permission only when triggered by the user.
 * Never starts background location or continuous tracking watchers.
 */
export async function requestForegroundLocationOnce(): Promise<UserLocationSnapshot> {
  const manualAreaLabel = await getSavedManualArea();

  try {
    const servicesEnabled = await Location.hasServicesEnabledAsync();
    if (!servicesEnabled) {
      return {
        permission: 'unavailable',
        canAskAgain: true,
        coordinates: null,
        detectedAreaLabel: null,
        manualAreaLabel,
        errorMessage:
          'Device location services are turned off. Enable GPS in system settings or choose an area manually.',
      };
    }

    const permissionResult = await Location.requestForegroundPermissionsAsync();
    if (permissionResult.status !== Location.PermissionStatus.GRANTED) {
      return {
        permission: 'denied',
        canAskAgain: permissionResult.canAskAgain ?? false,
        coordinates: null,
        detectedAreaLabel: null,
        manualAreaLabel,
        errorMessage: permissionResult.canAskAgain
          ? 'Location permission was declined. You can still browse or enter your neighborhood manually.'
          : 'Location permission is disabled in device settings. Open settings or enter your area manually.',
      };
    }

    const position = await Location.getCurrentPositionAsync({
      accuracy: Location.Accuracy.Balanced,
    });
    const coordinates: Coordinates = {
      latitude: position.coords.latitude,
      longitude: position.coords.longitude,
    };
    const detectedAreaLabel = await resolveAreaLabel(coordinates);

    return {
      permission: 'granted',
      canAskAgain: true,
      coordinates,
      detectedAreaLabel,
      manualAreaLabel,
      errorMessage: null,
    };
  } catch {
    return {
      permission: 'unavailable',
      canAskAgain: true,
      coordinates: null,
      detectedAreaLabel: null,
      manualAreaLabel,
      errorMessage:
        'Could not fetch your current position right now. Try again or select an area manually.',
    };
  }
}

export async function openDeviceLocationSettings(): Promise<void> {
  try {
    await Linking.openSettings();
  } catch {
    // Ignore on platforms without settings deep link
  }
}
