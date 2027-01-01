import AsyncStorage from '@react-native-async-storage/async-storage';

const RECENT_PROVIDERS_KEY = '@playwithpet_recent_providers_v1';
const MAX_RECENT_PROVIDERS = 10;

export async function getRecentlyViewedProviderIds(): Promise<string[]> {
  try {
    const raw = await AsyncStorage.getItem(RECENT_PROVIDERS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (id): id is string => typeof id === 'string' && id.trim().length > 0
    );
  } catch {
    return [];
  }
}

export async function recordRecentlyViewedProviderId(
  providerId: string
): Promise<string[]> {
  const cleaned = providerId.trim();
  if (!cleaned) return getRecentlyViewedProviderIds();

  const existing = await getRecentlyViewedProviderIds();
  const next = [cleaned, ...existing.filter((id) => id !== cleaned)].slice(
    0,
    MAX_RECENT_PROVIDERS
  );

  try {
    await AsyncStorage.setItem(RECENT_PROVIDERS_KEY, JSON.stringify(next));
  } catch {
    // Non-blocking
  }
  return next;
}

export async function clearRecentlyViewedProviders(): Promise<void> {
  try {
    await AsyncStorage.removeItem(RECENT_PROVIDERS_KEY);
  } catch {
    // Non-blocking
  }
}
