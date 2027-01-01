import { Ionicons } from '@expo/vector-icons';
import { useFocusEffect, useRouter } from 'expo-router';
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Modal,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { ServiceCard } from '@/components/cards/ServiceCard';
import { AppButton } from '@/components/common/AppButton';
import { EmptyState } from '@/components/common/EmptyState';
import { ScreenHeader } from '@/components/common/ScreenHeader';
import { ProviderMapView } from '@/components/services/ProviderMapView';
import { Palette } from '@/constants/colors';
import { Radius, Spacing, Typography } from '@/constants/spacing';
import { fetchGlobalPetServices } from '@/services/globalPlacesService';
import {
  getInitialLocationState,
  getSavedSearchRadiusKm,
  LOCATION_PERMISSION_RATIONALE,
  openDeviceLocationSettings,
  requestForegroundLocationOnce,
  saveManualArea,
  saveSearchRadiusKm,
} from '@/services/locationService';
import { getRecentlyViewedProviderIds } from '@/services/recentProvidersStorage';
import {
  attachProviderDistances,
  DEFAULT_SEARCH_RADIUS_KM,
  filterProviders,
  MANUAL_AREA_PRESETS,
  partitionNearbyProviders,
  SEARCH_RADIUS_OPTIONS_KM,
  selectFeaturedProviders,
  selectRecentlyViewedProviders,
  SERVICE_CATEGORIES,
} from '@/services/serviceDiscoveryCore';
import {
  DEFAULT_PROVIDERS_PAGE_SIZE,
  firestoreServiceProviderRepository,
} from '@/services/serviceProviderRepository';
import type {
  Coordinates,
  ServiceCategoryFilter,
  ServiceProvider,
  UserLocationSnapshot,
} from '@/types';

const INITIAL_LOCATION: UserLocationSnapshot = {
  permission: 'idle',
  canAskAgain: true,
  coordinates: null,
  detectedAreaLabel: null,
  manualAreaLabel: null,
  errorMessage: null,
};

export default function ServicesScreen() {
  const router = useRouter();
  const [query, setQuery] = useState('');
  const [selectedCategory, setSelectedCategory] =
    useState<ServiceCategoryFilter>('all');
  const [filterByManualArea, setFilterByManualArea] = useState(false);
  const [selectedRadiusKm, setSelectedRadiusKm] = useState<number | null>(
    DEFAULT_SEARCH_RADIUS_KM
  );

  const [providers, setProviders] = useState<ServiceProvider[]>([]);
  const [hasMore, setHasMore] = useState(false);
  const [nextCursor, setNextCursor] = useState<unknown | null>(null);
  const [loadingProviders, setLoadingProviders] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [directoryNotice, setDirectoryNotice] = useState<string | null>(null);

  const [locationState, setLocationState] =
    useState<UserLocationSnapshot>(INITIAL_LOCATION);
  const [resolvedAreaCoords, setResolvedAreaCoords] =
    useState<Coordinates | null>(null);
  const [requestingLocation, setRequestingLocation] = useState(false);

  const latestLocationRef = useRef<UserLocationSnapshot>(INITIAL_LOCATION);
  const latestRadiusRef = useRef<number | null>(DEFAULT_SEARCH_RADIUS_KM);

  const [recentIds, setRecentIds] = useState<string[]>([]);

  const [areaModalVisible, setAreaModalVisible] = useState(false);
  const [areaDraft, setAreaDraft] = useState('');
  const [viewMode, setViewMode] = useState<'list' | 'map'>('list');

  const loadDirectory = useCallback(
    async (
      options?:
        | boolean
        | {
            forceRefresh?: boolean;
            locationOverride?: UserLocationSnapshot;
            radiusOverride?: number | null;
          }
    ) => {
      const normalized =
        typeof options === 'boolean'
          ? { forceRefresh: options }
          : (options ?? {});
      const forceRefresh = Boolean(normalized.forceRefresh);
      let effectiveRadius: number | null;
      if ('radiusOverride' in normalized) {
        effectiveRadius = normalized.radiusOverride ?? null;
      } else {
        const persistedRadius = await getSavedSearchRadiusKm();
        effectiveRadius = persistedRadius;
        latestRadiusRef.current = persistedRadius;
        setSelectedRadiusKm(persistedRadius);
      }

      if (forceRefresh) {
        setRefreshing(true);
      } else {
        setLoadingProviders(true);
      }
      setLoadError(null);
      setDirectoryNotice(null);

      try {
        let activeLoc = normalized.locationOverride;
        if (!activeLoc) {
          const initialLoc = await getInitialLocationState();
          const prevLoc = latestLocationRef.current;
          activeLoc = {
            ...initialLoc,
            coordinates: prevLoc.coordinates,
            detectedAreaLabel:
              prevLoc.detectedAreaLabel ?? initialLoc.detectedAreaLabel,
            permission:
              prevLoc.coordinates && prevLoc.permission === 'granted'
                ? 'granted'
                : initialLoc.permission,
          };
        }

        latestLocationRef.current = activeLoc;
        setLocationState(activeLoc);
        if (activeLoc.manualAreaLabel && !normalized.locationOverride) {
          setFilterByManualArea(true);
        }

        const [firestoreResult, globalResult, recentResult] =
          await Promise.allSettled([
            firestoreServiceProviderRepository.listProvidersPage({
              pageSize: DEFAULT_PROVIDERS_PAGE_SIZE,
              forceRefresh,
            }),
            fetchGlobalPetServices({
              coordinates: activeLoc.coordinates,
              areaLabel: activeLoc.manualAreaLabel,
              radiusKm: effectiveRadius,
              forceRefresh,
            }),
            getRecentlyViewedProviderIds(),
          ]);

        if (recentResult.status === 'fulfilled') {
          setRecentIds(recentResult.value);
        }

        const firestoreProviders =
          firestoreResult.status === 'fulfilled'
            ? firestoreResult.value.providers
            : [];
        const osmProviders =
          globalResult.status === 'fulfilled'
            ? globalResult.value.providers
            : [];
        const nextResolvedCoords =
          globalResult.status === 'fulfilled'
            ? globalResult.value.resolvedCoordinates
            : null;
        setResolvedAreaCoords(nextResolvedCoords);

        if (firestoreResult.status === 'fulfilled') {
          setHasMore(firestoreResult.value.hasMore);
          setNextCursor(firestoreResult.value.cursor);
        } else {
          setHasMore(false);
          setNextCursor(null);
        }

        const seenIds = new Set<string>();
        const merged: ServiceProvider[] = [];
        for (const provider of [...firestoreProviders, ...osmProviders]) {
          if (!seenIds.has(provider.id)) {
            seenIds.add(provider.id);
            merged.push(provider);
          }
        }
        setProviders(merged);

        const firestoreErrorMsg =
          firestoreResult.status === 'rejected'
            ? firestoreResult.reason instanceof Error
              ? firestoreResult.reason.message
              : 'Unable to load Cloud Firestore verified partners.'
            : null;
        const osmErrorMsg =
          globalResult.status === 'rejected'
            ? globalResult.reason instanceof Error
              ? globalResult.reason.message
              : 'Unable to reach OpenStreetMap global directory.'
            : null;

        if (firestoreErrorMsg && osmErrorMsg) {
          setLoadError(
            `${osmErrorMsg} (${firestoreErrorMsg})`
          );
        } else if (osmErrorMsg && firestoreProviders.length === 0) {
          setLoadError(osmErrorMsg);
        } else if (firestoreErrorMsg) {
          setDirectoryNotice(
            osmProviders.length > 0
              ? `Showing global OpenStreetMap places. Partner directory note: ${firestoreErrorMsg}`
              : `Partner directory note: ${firestoreErrorMsg} Select any city below to search real veterinary clinics, groomers, and pet shops globally.`
          );
        } else if (osmErrorMsg) {
          setDirectoryNotice(osmErrorMsg);
        }
      } catch (error) {
        setLoadError(
          error instanceof Error
            ? error.message
            : 'Unable to load pet service providers right now.'
        );
      } finally {
        setLoadingProviders(false);
        setRefreshing(false);
      }
    },
    []
  );

  useEffect(() => {
    loadDirectory(false);
  }, [loadDirectory]);

  useFocusEffect(
    useCallback(() => {
      getRecentlyViewedProviderIds().then(setRecentIds);
      getSavedSearchRadiusKm().then((savedRadius) => {
        if (savedRadius !== latestRadiusRef.current) {
          latestRadiusRef.current = savedRadius;
          setSelectedRadiusKm(savedRadius);
          void loadDirectory({
            forceRefresh: false,
            radiusOverride: savedRadius,
          });
        }
      });
    }, [loadDirectory])
  );

  const handleLoadMore = async () => {
    if (loadingMore || !hasMore || !nextCursor) return;
    setLoadingMore(true);
    try {
      const page = await firestoreServiceProviderRepository.listProvidersPage({
        pageSize: DEFAULT_PROVIDERS_PAGE_SIZE,
        cursor: nextCursor,
      });
      setProviders((prev) => {
        const seen = new Set(prev.map((p) => p.id));
        const merged = [...prev];
        for (const item of page.providers) {
          if (!seen.has(item.id)) {
            merged.push(item);
          }
        }
        return merged;
      });
      setHasMore(page.hasMore);
      setNextCursor(page.cursor);
    } catch (error) {
      setLoadError(
        error instanceof Error
          ? error.message
          : 'Unable to load additional providers right now.'
      );
    } finally {
      setLoadingMore(false);
    }
  };

  const handleRequestLocation = () => {
    if (requestingLocation) return;

    Alert.alert(
      'Find Nearby Pet Services',
      LOCATION_PERMISSION_RATIONALE,
      [
        {
          text: 'Select Area Manually',
          style: 'cancel',
          onPress: openAreaSelector,
        },
        {
          text: 'Allow Location',
          onPress: async () => {
            setRequestingLocation(true);
            try {
              const nextLoc = await requestForegroundLocationOnce();
              latestLocationRef.current = nextLoc;
              setLocationState(nextLoc);
              await loadDirectory({
                forceRefresh: true,
                locationOverride: nextLoc,
              });
            } finally {
              setRequestingLocation(false);
            }
          },
        },
      ]
    );
  };

  const openAreaSelector = () => {
    setAreaDraft(locationState.manualAreaLabel ?? '');
    setAreaModalVisible(true);
  };

  const applyManualAreaValue = async (value: string | null) => {
    const saved = await saveManualArea(value);
    const nextLoc: UserLocationSnapshot = {
      ...latestLocationRef.current,
      manualAreaLabel: saved,
      errorMessage: null,
    };
    latestLocationRef.current = nextLoc;
    setLocationState(nextLoc);
    setFilterByManualArea(Boolean(saved));
    setAreaModalVisible(false);
    await loadDirectory({
      forceRefresh: false,
      locationOverride: nextLoc,
    });
  };

  const handleSelectRadius = (km: number | null) => {
    latestRadiusRef.current = km;
    setSelectedRadiusKm(km);
    void saveSearchRadiusKm(km);
    void loadDirectory({ forceRefresh: false, radiusOverride: km });
  };

  const enrichedProviders = useMemo(
    () => attachProviderDistances(providers, locationState.coordinates),
    [providers, locationState.coordinates]
  );

  const activeAreaFilter = filterByManualArea
    ? locationState.manualAreaLabel
    : null;

  const filteredProviders = useMemo(() => {
    const firestoreOnly = enrichedProviders.filter((p) => p.source !== 'osm');
    const osmOnly = enrichedProviders.filter((p) => p.source === 'osm');
    const filteredFirestore = filterProviders(firestoreOnly, {
      categoryId: selectedCategory,
      query,
      areaLabel: activeAreaFilter,
    });
    const filteredOsm = filterProviders(osmOnly, {
      categoryId: selectedCategory,
      query,
      areaLabel: null,
    });
    return [...filteredFirestore, ...filteredOsm];
  }, [enrichedProviders, selectedCategory, query, activeAreaFilter]);

  const nearbyPartition = useMemo(() => {
    const partition = partitionNearbyProviders(filteredProviders, {
      userCoordinates: locationState.coordinates,
      radiusKm: selectedRadiusKm,
      manualAreaLabel: locationState.manualAreaLabel,
    });
    if (!locationState.coordinates && locationState.manualAreaLabel) {
      const existingIds = new Set(
        partition.nearbyWithDistance.map((item) => item.id)
      );
      const osmNearby = filteredProviders.filter(
        (item) => item.source === 'osm' && !existingIds.has(item.id)
      );
      return {
        ...partition,
        nearbyWithDistance: [...partition.nearbyWithDistance, ...osmNearby],
      };
    }
    return partition;
  }, [
    filteredProviders,
    locationState.coordinates,
    selectedRadiusKm,
    locationState.manualAreaLabel,
  ]);

  const featuredProviders = useMemo(
    () => selectFeaturedProviders(filteredProviders),
    [filteredProviders]
  );

  const recentlyViewedProviders = useMemo(
    () => selectRecentlyViewedProviders(enrichedProviders, recentIds),
    [enrichedProviders, recentIds]
  );

  const hasActiveFilters = Boolean(
    query.trim() || selectedCategory !== 'all' || filterByManualArea
  );

  const clearFilters = () => {
    setQuery('');
    setSelectedCategory('all');
    setFilterByManualArea(false);
    latestRadiusRef.current = DEFAULT_SEARCH_RADIUS_KM;
    setSelectedRadiusKm(DEFAULT_SEARCH_RADIUS_KM);
    void saveSearchRadiusKm(DEFAULT_SEARCH_RADIUS_KM);
  };

  const openProviderDetails = (provider: ServiceProvider) => {
    router.push({
      pathname: '/service/[id]',
      params: {
        id: provider.id,
        ...(locationState.coordinates
          ? {
              lat: String(locationState.coordinates.latitude),
              lon: String(locationState.coordinates.longitude),
            }
          : {}),
      },
    });
  };

  const activeAreaLabel =
    locationState.detectedAreaLabel ||
    locationState.manualAreaLabel ||
    (locationState.coordinates ? 'Current GPS location' : null);

  return (
    <SafeAreaView style={styles.safeArea} edges={['top']}>
      <ScrollView
        contentContainerStyle={styles.scrollContent}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={() => loadDirectory(true)}
            tintColor={Palette.primary}
          />
        }
      >
        <ScreenHeader
          title="Pet Services Worldwide"
          subtitle="Verified partners & global care directory in every city"
          rightSlot={
            <Pressable
              onPress={() => router.push('/bookings')}
              accessibilityRole="button"
              accessibilityLabel="View my service bookings"
              style={({ pressed }) => [
                styles.bookingsHeaderBtn,
                pressed && { opacity: 0.8 },
              ]}
            >
              <Ionicons
                name="calendar-outline"
                size={16}
                color={Palette.primary}
              />
              <Text style={styles.bookingsHeaderText}>Bookings</Text>
            </Pressable>
          }
        />

        {/* Location & Manual Area Card */}
        <View style={styles.locationCard}>
          <View style={styles.locationTopRow}>
            <View style={styles.locationIconBox}>
              <Ionicons
                name={
                  locationState.coordinates
                    ? 'navigate'
                    : 'location-outline'
                }
                size={18}
                color={Palette.primary}
              />
            </View>
            <View style={styles.locationTextCol}>
              <Text style={styles.locationTitle}>
                {activeAreaLabel || 'Set Your Service Area'}
              </Text>
              <Text style={styles.locationSubtitle}>
                {locationState.coordinates
                  ? `GPS active${
                      selectedRadiusKm
                        ? ` • Within ${selectedRadiusKm} km`
                        : ' • Any distance'
                    }`
                  : locationState.manualAreaLabel
                    ? `${locationState.manualAreaLabel}${
                        selectedRadiusKm
                          ? ` • Within ${selectedRadiusKm} km`
                          : ' • Any distance'
                      }`
                    : `Default: ${
                        selectedRadiusKm
                          ? `Within ${selectedRadiusKm} km`
                          : 'Any distance'
                      } • Select area or use GPS`}
              </Text>
            </View>
          </View>

          {locationState.errorMessage ? (
            <View style={styles.locationNotice}>
              <Text style={styles.locationNoticeText}>
                {locationState.errorMessage}
              </Text>
              <View style={styles.locationNoticeLinks}>
                {locationState.permission === 'denied' &&
                !locationState.canAskAgain ? (
                  <Pressable onPress={openDeviceLocationSettings} hitSlop={8}>
                    <Text style={styles.settingsLink}>Open Settings</Text>
                  </Pressable>
                ) : null}
                <Pressable onPress={openAreaSelector} hitSlop={8}>
                  <Text style={styles.settingsLink}>Select Area Manually</Text>
                </Pressable>
              </View>
            </View>
          ) : null}

          <View style={styles.locationActionsRow}>
            <AppButton
              title={
                requestingLocation
                  ? 'Locating...'
                  : locationState.coordinates
                    ? 'Refresh GPS'
                    : 'Use Location'
              }
              variant="secondary"
              compact
              iconName="locate-outline"
              loading={requestingLocation}
              onPress={handleRequestLocation}
              style={styles.locationBtn}
            />
            <AppButton
              title={
                locationState.manualAreaLabel ? 'Change Area' : 'Select Area'
              }
              variant="outline"
              compact
              iconName="map-outline"
              onPress={openAreaSelector}
              style={styles.locationBtn}
            />
          </View>

          {/* Search radius chips */}
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            style={styles.horizontalScroll}
            contentContainerStyle={styles.radiusRow}
          >
            {SEARCH_RADIUS_OPTIONS_KM.map((km) => {
              const active = selectedRadiusKm === km;
              return (
                <Pressable
                  key={km}
                  onPress={() => handleSelectRadius(km)}
                  style={[styles.radiusChip, active && styles.radiusChipActive]}
                >
                  <Text
                    style={[
                      styles.radiusText,
                      active && styles.radiusTextActive,
                    ]}
                  >
                    Within {km} km
                  </Text>
                </Pressable>
              );
            })}
            <Pressable
              onPress={() => handleSelectRadius(null)}
              style={[
                styles.radiusChip,
                selectedRadiusKm === null && styles.radiusChipActive,
              ]}
            >
              <Text
                style={[
                  styles.radiusText,
                  selectedRadiusKm === null && styles.radiusTextActive,
                ]}
              >
                Any Distance
              </Text>
            </Pressable>
          </ScrollView>
        </View>

        {/* Search Bar */}
        <View style={styles.searchBar}>
          <Ionicons name="search-outline" size={18} color={Palette.mutedText} />
          <TextInput
            value={query}
            onChangeText={setQuery}
            placeholder="Search by provider, service, or area..."
            placeholderTextColor={Palette.mutedText}
            style={styles.searchInput}
            accessibilityLabel="Search local pet services"
          />
          {query ? (
            <Pressable
              onPress={() => setQuery('')}
              hitSlop={8}
              accessibilityLabel="Clear search"
            >
              <Ionicons name="close-circle" size={18} color={Palette.mutedText} />
            </Pressable>
          ) : null}
        </View>

        {/* Active Area Filter + Clear Filters Bar */}
        {locationState.manualAreaLabel || hasActiveFilters ? (
          <View style={styles.activeFiltersRow}>
            {locationState.manualAreaLabel ? (
              <Pressable
                onPress={() => setFilterByManualArea((prev) => !prev)}
                style={[
                  styles.areaFilterPill,
                  filterByManualArea && styles.areaFilterPillActive,
                ]}
              >
                <Ionicons
                  name="funnel-outline"
                  size={13}
                  color={
                    filterByManualArea ? Palette.white : Palette.secondaryText
                  }
                />
                <Text
                  style={[
                    styles.areaFilterText,
                    filterByManualArea && styles.areaFilterTextActive,
                  ]}
                >
                  Area: {locationState.manualAreaLabel}
                </Text>
              </Pressable>
            ) : null}

            {hasActiveFilters ? (
              <Pressable onPress={clearFilters} hitSlop={8}>
                <Text style={styles.clearFiltersLink}>Clear Filters</Text>
              </Pressable>
            ) : null}
          </View>
        ) : null}

        {/* 8 Categories + All */}
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          style={styles.horizontalScroll}
          contentContainerStyle={styles.filterRow}
        >
          <Pressable
            onPress={() => setSelectedCategory('all')}
            accessibilityRole="button"
            style={[
              styles.filterChip,
              selectedCategory === 'all' && styles.filterChipActive,
            ]}
          >
            <Text
              style={[
                styles.filterText,
                selectedCategory === 'all' && styles.filterTextActive,
              ]}
            >
              All Services
            </Text>
          </Pressable>

          {SERVICE_CATEGORIES.map((category) => {
            const active = selectedCategory === category.id;
            return (
              <Pressable
                key={category.id}
                onPress={() => setSelectedCategory(category.id)}
                accessibilityRole="button"
                style={[styles.filterChip, active && styles.filterChipActive]}
              >
                <Ionicons
                  name={category.iconName}
                  size={14}
                  color={active ? Palette.white : category.accentColor}
                />
                <Text
                  style={[
                    styles.filterText,
                    active && styles.filterTextActive,
                  ]}
                >
                  {category.label}
                </Text>
              </Pressable>
            );
          })}
        </ScrollView>

        {/* Loading, Error, Empty, or Provider Sections */}
        {filteredProviders.length > 0 && !loadingProviders && !loadError ? (
          <View style={styles.viewModeBar}>
            <Pressable
              onPress={() => setViewMode('list')}
              accessibilityRole="button"
              style={[
                styles.viewModeBtn,
                viewMode === 'list' && styles.viewModeBtnActive,
              ]}
            >
              <Ionicons
                name="list-outline"
                size={15}
                color={
                  viewMode === 'list' ? Palette.white : Palette.secondaryText
                }
              />
              <Text
                style={[
                  styles.viewModeText,
                  viewMode === 'list' && styles.viewModeTextActive,
                ]}
              >
                List
              </Text>
            </Pressable>
            <Pressable
              onPress={() => setViewMode('map')}
              accessibilityRole="button"
              style={[
                styles.viewModeBtn,
                viewMode === 'map' && styles.viewModeBtnActive,
              ]}
            >
              <Ionicons
                name="map-outline"
                size={15}
                color={
                  viewMode === 'map' ? Palette.white : Palette.secondaryText
                }
              />
              <Text
                style={[
                  styles.viewModeText,
                  viewMode === 'map' && styles.viewModeTextActive,
                ]}
              >
                Map
              </Text>
            </Pressable>
          </View>
        ) : null}

        {directoryNotice && !loadingProviders && !loadError ? (
          <View style={styles.directoryNoticeBanner}>
            <Ionicons
              name="information-circle-outline"
              size={18}
              color={Palette.info}
            />
            <Text style={styles.directoryNoticeText}>{directoryNotice}</Text>
          </View>
        ) : null}

        {loadingProviders ? (
          <View style={styles.stateCard}>
            <ActivityIndicator size="large" color={Palette.primary} />
            <Text style={styles.stateText}>
              Searching pet services nearby and worldwide...
            </Text>
          </View>
        ) : loadError ? (
          <EmptyState
            iconName="cloud-offline-outline"
            title="Unable to Load Services"
            description={loadError}
            actionLabel="Try Again"
            onAction={() => loadDirectory(true)}
          />
        ) : providers.length === 0 ? (
          <View>
            <EmptyState
              iconName="earth-outline"
              title="Search Any City Worldwide"
              description="Tap Use Location for nearby GPS results, or pick a city below to discover real veterinary clinics, groomers, and pet shops anywhere on Earth."
              actionLabel="Select City or Area"
              onAction={openAreaSelector}
            />
            <View style={styles.quickWorldCitiesWrap}>
              {['Borivali', 'Mumbai', 'London', 'New York', 'Tokyo', 'Singapore'].map(
                (city) => (
                  <Pressable
                    key={city}
                    onPress={() => applyManualAreaValue(city)}
                    style={styles.presetChip}
                  >
                    <Text style={styles.presetText}>{city}</Text>
                  </Pressable>
                )
              )}
            </View>
          </View>
        ) : filteredProviders.length === 0 ? (
          <EmptyState
            iconName="search-outline"
            title="No Matching Services"
            description="No verified providers match your current search, category, or area filter."
            actionLabel="Clear Filters"
            onAction={clearFilters}
          />
        ) : viewMode === 'map' ? (
          <ProviderMapView
            providers={filteredProviders}
            userCoordinates={locationState.coordinates}
            onSelectProvider={openProviderDetails}
            onFallbackToList={() => setViewMode('list')}
          />
        ) : (
          <View style={styles.sectionsWrap}>
            {/* Nearby Services Section */}
            <View style={styles.sectionBlock}>
              <Text style={styles.sectionTitle}>
                {locationState.coordinates && selectedRadiusKm
                  ? `Nearby Services (Within ${selectedRadiusKm} km)`
                  : 'Nearby Services'}
              </Text>
              {nearbyPartition.nearbyWithDistance.length > 0 ? (
                <View style={styles.listGap}>
                  {nearbyPartition.nearbyWithDistance.map((provider) => (
                    <ServiceCard
                      key={`nearby-${provider.id}`}
                      provider={provider}
                      onPress={() => openProviderDetails(provider)}
                    />
                  ))}
                </View>
              ) : (
                <View style={styles.sectionEmptyCard}>
                  <Text style={styles.sectionEmptyText}>
                    {locationState.coordinates
                      ? `No providers with coordinates found within ${
                          selectedRadiusKm ?? 'selected'
                        } km. Try expanding the search radius.`
                      : locationState.manualAreaLabel
                        ? `No providers matched "${locationState.manualAreaLabel}" yet.`
                        : 'Allow one-time location or select an area above to highlight nearby providers.'}
                  </Text>
                </View>
              )}
            </View>

            {/* Providers without map coordinates (handled separately when GPS active) */}
            {locationState.coordinates &&
            nearbyPartition.withoutCoordinates.length > 0 ? (
              <View style={styles.sectionBlock}>
                <Text style={styles.sectionTitle}>
                  Area-Listed Providers (Distance Unavailable)
                </Text>
                <View style={styles.listGap}>
                  {nearbyPartition.withoutCoordinates.map((provider) => (
                    <ServiceCard
                      key={`nocoord-${provider.id}`}
                      provider={provider}
                      onPress={() => openProviderDetails(provider)}
                    />
                  ))}
                </View>
              </View>
            ) : null}

            {/* Featured Providers Section */}
            {featuredProviders.length > 0 ? (
              <View style={styles.sectionBlock}>
                <Text style={styles.sectionTitle}>Featured Providers</Text>
                <View style={styles.listGap}>
                  {featuredProviders.map((provider) => (
                    <ServiceCard
                      key={`featured-${provider.id}`}
                      provider={provider}
                      onPress={() => openProviderDetails(provider)}
                    />
                  ))}
                </View>
              </View>
            ) : null}

            {/* Recently Viewed Section */}
            {recentlyViewedProviders.length > 0 ? (
              <View style={styles.sectionBlock}>
                <Text style={styles.sectionTitle}>Recently Viewed</Text>
                <View style={styles.listGap}>
                  {recentlyViewedProviders.map((provider) => (
                    <ServiceCard
                      key={`recent-${provider.id}`}
                      provider={provider}
                      compact
                      onPress={() => openProviderDetails(provider)}
                    />
                  ))}
                </View>
              </View>
            ) : null}

            {/* All Directory Results */}
            <View style={styles.sectionBlock}>
              <Text style={styles.sectionTitle}>
                All Matching Providers ({filteredProviders.length})
              </Text>
              <View style={styles.listGap}>
                {filteredProviders.map((provider) => (
                  <ServiceCard
                    key={provider.id}
                    provider={provider}
                    onPress={() => openProviderDetails(provider)}
                  />
                ))}
              </View>

              {hasMore ? (
                <AppButton
                  title={loadingMore ? 'Loading More...' : 'Load More Providers'}
                  variant="outline"
                  loading={loadingMore}
                  onPress={handleLoadMore}
                  fullWidth
                  style={styles.loadMoreBtn}
                />
              ) : null}
            </View>
          </View>
        )}
      </ScrollView>

      {/* Manual Area Modal with Presets */}
      <Modal
        visible={areaModalVisible}
        transparent
        animationType="fade"
        onRequestClose={() => setAreaModalVisible(false)}
      >
        <View style={styles.modalBackdrop}>
          <View style={styles.modalCard}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Select Service Area</Text>
              <Pressable
                onPress={() => setAreaModalVisible(false)}
                hitSlop={8}
                accessibilityLabel="Close area dialog"
              >
                <Ionicons name="close" size={22} color={Palette.charcoal} />
              </Pressable>
            </View>
            <Text style={styles.modalSubtitle}>
              Pick a quick area or enter any city, town, or neighborhood anywhere in the world (e.g., London, Tokyo, Mumbai, New York).
            </Text>

            <View style={styles.presetWrap}>
              {MANUAL_AREA_PRESETS.map((preset) => {
                const selected =
                  areaDraft.trim().toLowerCase() === preset.toLowerCase();
                return (
                  <Pressable
                    key={preset}
                    onPress={() => setAreaDraft(preset)}
                    style={[
                      styles.presetChip,
                      selected && styles.presetChipActive,
                    ]}
                  >
                    <Text
                      style={[
                        styles.presetText,
                        selected && styles.presetTextActive,
                      ]}
                    >
                      {preset}
                    </Text>
                  </Pressable>
                );
              })}
            </View>

            <TextInput
              value={areaDraft}
              onChangeText={setAreaDraft}
              placeholder="Type any city or area worldwide (e.g. London, Tokyo, Borivali)..."
              placeholderTextColor={Palette.mutedText}
              style={styles.modalInput}
            />
            <View style={styles.modalBtnRow}>
              <AppButton
                title="Clear"
                variant="outline"
                compact
                onPress={() => {
                  setAreaDraft('');
                  applyManualAreaValue(null);
                }}
                style={styles.modalBtn}
              />
              <AppButton
                title="Save Area"
                compact
                onPress={() => applyManualAreaValue(areaDraft)}
                style={styles.modalBtn}
              />
            </View>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: Palette.background,
  },
  scrollContent: {
    paddingHorizontal: Spacing.xl,
    paddingTop: Spacing.md,
    paddingBottom: Spacing.xxxl,
    flexGrow: 1,
  },
  locationCard: {
    backgroundColor: Palette.white,
    borderRadius: Radius.md + 2,
    borderWidth: 1,
    borderColor: Palette.border,
    padding: Spacing.md + 2,
    marginBottom: Spacing.md,
    gap: Spacing.sm + 2,
  },
  locationTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm + 2,
  },
  locationIconBox: {
    width: 38,
    height: 38,
    borderRadius: Radius.md,
    backgroundColor: Palette.primarySoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  locationTextCol: {
    flex: 1,
  },
  locationTitle: {
    ...Typography.bodyMedium,
    color: Palette.charcoal,
  },
  locationSubtitle: {
    ...Typography.caption,
    color: Palette.mutedText,
    marginTop: 1,
  },
  locationNotice: {
    backgroundColor: Palette.warningSoft,
    borderRadius: Radius.sm,
    padding: Spacing.sm + 2,
    gap: Spacing.xs,
  },
  locationNoticeText: {
    ...Typography.caption,
    color: '#9A5B0A',
  },
  locationNoticeLinks: {
    flexDirection: 'row',
    gap: Spacing.lg,
  },
  directoryNoticeBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    backgroundColor: Palette.infoSoft,
    borderRadius: Radius.md,
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.sm + 2,
    marginBottom: Spacing.md,
  },
  directoryNoticeText: {
    flex: 1,
    ...Typography.caption,
    color: '#1E40AF',
  },
  settingsLink: {
    ...Typography.caption,
    color: Palette.primary,
    fontWeight: '700',
  },
  locationActionsRow: {
    flexDirection: 'row',
    gap: Spacing.sm,
  },
  locationBtn: {
    flex: 1,
  },
  radiusRow: {
    gap: Spacing.xs + 2,
    paddingTop: 2,
    alignItems: 'center',
  },
  horizontalScroll: {
    flexGrow: 0,
    flexShrink: 0,
  },
  radiusChip: {
    paddingHorizontal: Spacing.md,
    paddingVertical: 5,
    borderRadius: Radius.sm + 2,
    borderWidth: 1,
    borderColor: Palette.borderStrong,
    backgroundColor: Palette.background,
  },
  radiusChipActive: {
    backgroundColor: Palette.infoSoft,
    borderColor: Palette.info,
  },
  radiusText: {
    ...Typography.micro,
    color: Palette.secondaryText,
  },
  radiusTextActive: {
    color: '#1D4ED8',
  },
  searchBar: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: Palette.white,
    borderRadius: Radius.md,
    borderWidth: 1,
    borderColor: Palette.border,
    paddingHorizontal: Spacing.md + 2,
    height: 46,
    gap: Spacing.sm,
  },
  searchInput: {
    flex: 1,
    ...Typography.body,
    color: Palette.charcoal,
    paddingVertical: Spacing.sm,
  },
  activeFiltersRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: Spacing.sm + 2,
    gap: Spacing.sm,
  },
  areaFilterPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: Spacing.md,
    paddingVertical: 5,
    borderRadius: Radius.sm + 2,
    backgroundColor: Palette.white,
    borderWidth: 1,
    borderColor: Palette.borderStrong,
  },
  areaFilterPillActive: {
    backgroundColor: Palette.charcoal,
    borderColor: Palette.charcoal,
  },
  areaFilterText: {
    ...Typography.caption,
    color: Palette.secondaryText,
    fontWeight: '600',
  },
  areaFilterTextActive: {
    color: Palette.white,
  },
  clearFiltersLink: {
    ...Typography.caption,
    color: Palette.primaryDark,
    fontWeight: '700',
  },
  filterRow: {
    paddingVertical: Spacing.md,
    gap: Spacing.sm,
    alignItems: 'center',
  },
  filterChip: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    alignSelf: 'center',
    gap: 6,
    height: 36,
    paddingHorizontal: Spacing.md,
    borderRadius: Radius.sm + 2,
    backgroundColor: Palette.white,
    borderWidth: 1,
    borderColor: Palette.borderStrong,
  },
  filterChipActive: {
    backgroundColor: Palette.charcoal,
    borderColor: Palette.charcoal,
  },
  filterText: {
    ...Typography.caption,
    fontWeight: '700',
    color: Palette.secondaryText,
  },
  filterTextActive: {
    color: Palette.white,
  },
  stateCard: {
    backgroundColor: Palette.white,
    borderRadius: Radius.lg,
    borderWidth: 1,
    borderColor: Palette.border,
    padding: Spacing.xxl,
    alignItems: 'center',
    gap: Spacing.md,
  },
  stateText: {
    ...Typography.body,
    color: Palette.mutedText,
  },
  sectionsWrap: {
    gap: Spacing.xl,
  },
  sectionBlock: {
    gap: Spacing.sm + 2,
  },
  sectionTitle: {
    ...Typography.sectionTitle,
    fontSize: 17,
    color: Palette.charcoal,
  },
  listGap: {
    gap: Spacing.md,
  },
  loadMoreBtn: {
    marginTop: Spacing.sm,
  },
  sectionEmptyCard: {
    backgroundColor: Palette.white,
    borderRadius: Radius.md,
    borderWidth: 1,
    borderColor: Palette.border,
    padding: Spacing.md + 2,
  },
  sectionEmptyText: {
    ...Typography.caption,
    color: Palette.mutedText,
  },
  modalBackdrop: {
    flex: 1,
    backgroundColor: Palette.overlay,
    justifyContent: 'center',
    padding: Spacing.xl,
  },
  modalCard: {
    backgroundColor: Palette.white,
    borderRadius: Radius.lg,
    padding: Spacing.xl,
    gap: Spacing.md,
  },
  modalHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  modalTitle: {
    ...Typography.sectionTitle,
    color: Palette.charcoal,
  },
  modalSubtitle: {
    ...Typography.body,
    color: Palette.mutedText,
  },
  presetWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Spacing.xs + 2,
  },
  quickWorldCitiesWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'center',
    gap: Spacing.xs + 2,
    marginTop: Spacing.md,
  },
  presetChip: {
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.xs + 3,
    borderRadius: Radius.sm + 2,
    backgroundColor: Palette.background,
    borderWidth: 1,
    borderColor: Palette.borderStrong,
  },
  presetChipActive: {
    backgroundColor: Palette.primarySoft,
    borderColor: Palette.primary,
  },
  presetText: {
    ...Typography.caption,
    color: Palette.secondaryText,
    fontWeight: '600',
  },
  presetTextActive: {
    color: Palette.primaryDark,
  },
  modalInput: {
    borderWidth: 1,
    borderColor: Palette.borderStrong,
    borderRadius: Radius.md,
    paddingHorizontal: Spacing.md,
    minHeight: 46,
    ...Typography.body,
    color: Palette.charcoal,
    backgroundColor: Palette.background,
  },
  modalBtnRow: {
    flexDirection: 'row',
    gap: Spacing.sm,
  },
  modalBtn: {
    flex: 1,
  },
  bookingsHeaderBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: Palette.white,
    paddingHorizontal: Spacing.md,
    paddingVertical: 7,
    borderRadius: Radius.md,
    borderWidth: 1,
    borderColor: Palette.borderStrong,
    minHeight: 38,
  },
  bookingsHeaderText: {
    ...Typography.caption,
    color: Palette.charcoal,
    fontWeight: '700',
  },
  viewModeBar: {
    flexDirection: 'row',
    backgroundColor: Palette.white,
    borderRadius: Radius.md,
    borderWidth: 1,
    borderColor: Palette.border,
    padding: 4,
    marginBottom: Spacing.md,
    gap: 4,
  },
  viewModeBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    minHeight: 38,
    borderRadius: Radius.sm,
  },
  viewModeBtnActive: {
    backgroundColor: Palette.primary,
  },
  viewModeText: {
    ...Typography.caption,
    fontWeight: '700',
    color: Palette.secondaryText,
  },
  viewModeTextActive: {
    color: Palette.white,
  },
});
