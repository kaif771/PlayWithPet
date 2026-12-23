import { Ionicons } from '@expo/vector-icons';
import { useFocusEffect, useRouter } from 'expo-router';
import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Modal,
  Pressable,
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
import { Palette } from '@/constants/colors';
import { Radius, Shadows, Spacing, Typography } from '@/constants/spacing';
import {
  getInitialLocationState,
  LOCATION_PERMISSION_RATIONALE,
  openDeviceLocationSettings,
  requestForegroundLocationOnce,
  saveManualArea,
} from '@/services/locationService';
import { getRecentlyViewedProviderIds } from '@/services/recentProvidersStorage';
import {
  attachProviderDistances,
  filterProviders,
  selectFeaturedProviders,
  selectNearbyProviders,
  selectRecentlyViewedProviders,
  SERVICE_CATEGORIES,
} from '@/services/serviceDiscoveryCore';
import { firestoreServiceProviderRepository } from '@/services/serviceProviderRepository';
import type {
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

  const [providers, setProviders] = useState<ServiceProvider[]>([]);
  const [loadingProviders, setLoadingProviders] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  const [locationState, setLocationState] =
    useState<UserLocationSnapshot>(INITIAL_LOCATION);
  const [requestingLocation, setRequestingLocation] = useState(false);

  const [recentIds, setRecentIds] = useState<string[]>([]);

  const [areaModalVisible, setAreaModalVisible] = useState(false);
  const [areaDraft, setAreaDraft] = useState('');

  const loadDirectory = useCallback(async () => {
    setLoadingProviders(true);
    setLoadError(null);
    try {
      const [fetchedProviders, initialLoc, storedRecent] = await Promise.all([
        firestoreServiceProviderRepository.listProviders(),
        getInitialLocationState(),
        getRecentlyViewedProviderIds(),
      ]);
      setProviders(fetchedProviders);
      setLocationState((prev) => ({
        ...initialLoc,
        coordinates: prev.coordinates,
        detectedAreaLabel: prev.detectedAreaLabel ?? initialLoc.detectedAreaLabel,
      }));
      setRecentIds(storedRecent);
    } catch (error) {
      setLoadError(
        error instanceof Error
          ? error.message
          : 'Unable to load pet service providers right now.'
      );
    } finally {
      setLoadingProviders(false);
    }
  }, []);

  useEffect(() => {
    loadDirectory();
  }, [loadDirectory]);

  useFocusEffect(
    useCallback(() => {
      getRecentlyViewedProviderIds().then(setRecentIds);
    }, [])
  );

  const handleRequestLocation = () => {
    if (requestingLocation) return;

    Alert.alert(
      'Find Nearby Pet Services',
      LOCATION_PERMISSION_RATIONALE,
      [
        { text: 'Use Manual Area', style: 'cancel', onPress: () => setAreaModalVisible(true) },
        {
          text: 'Allow Location',
          onPress: async () => {
            setRequestingLocation(true);
            try {
              const nextLoc = await requestForegroundLocationOnce();
              setLocationState(nextLoc);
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

  const handleSaveManualArea = async () => {
    const saved = await saveManualArea(areaDraft);
    setLocationState((prev) => ({
      ...prev,
      manualAreaLabel: saved,
      errorMessage: null,
    }));
    setAreaModalVisible(false);
  };

  const handleClearManualArea = async () => {
    await saveManualArea(null);
    setAreaDraft('');
    setLocationState((prev) => ({
      ...prev,
      manualAreaLabel: null,
    }));
    setAreaModalVisible(false);
  };

  const enrichedProviders = useMemo(
    () => attachProviderDistances(providers, locationState.coordinates),
    [providers, locationState.coordinates]
  );

  const filteredProviders = useMemo(
    () =>
      filterProviders(enrichedProviders, {
        categoryId: selectedCategory,
        query,
      }),
    [enrichedProviders, selectedCategory, query]
  );

  const nearbyProviders = useMemo(
    () =>
      selectNearbyProviders(filteredProviders, {
        userCoordinates: locationState.coordinates,
        manualAreaLabel: locationState.manualAreaLabel,
      }),
    [filteredProviders, locationState.coordinates, locationState.manualAreaLabel]
  );

  const featuredProviders = useMemo(
    () => selectFeaturedProviders(filteredProviders),
    [filteredProviders]
  );

  const recentlyViewedProviders = useMemo(
    () => selectRecentlyViewedProviders(enrichedProviders, recentIds),
    [enrichedProviders, recentIds]
  );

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

  const clearFilters = () => {
    setQuery('');
    setSelectedCategory('all');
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
      >
        <ScreenHeader
          title="Local Pet Services"
          subtitle="Verified care providers near your area"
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
                  ? 'Distances shown from your one-time location check'
                  : locationState.manualAreaLabel
                    ? 'Manual area active • Distances require GPS'
                    : 'Choose an area manually or check current location once'}
              </Text>
            </View>
          </View>

          {locationState.errorMessage ? (
            <View style={styles.locationNotice}>
              <Text style={styles.locationNoticeText}>
                {locationState.errorMessage}
              </Text>
              {locationState.permission === 'denied' &&
              !locationState.canAskAgain ? (
                <Pressable onPress={openDeviceLocationSettings} hitSlop={8}>
                  <Text style={styles.settingsLink}>Open Settings</Text>
                </Pressable>
              ) : null}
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
        </View>

        {/* Search Bar */}
        <View style={styles.searchBar}>
          <Ionicons name="search-outline" size={18} color={Palette.mutedText} />
          <TextInput
            value={query}
            onChangeText={setQuery}
            placeholder="Search vets, grooming, boarding, emergency..."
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

        {/* 8 Categories + All */}
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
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
        {loadingProviders ? (
          <View style={styles.stateCard}>
            <ActivityIndicator size="large" color={Palette.primary} />
            <Text style={styles.stateText}>
              Loading verified local pet services...
            </Text>
          </View>
        ) : loadError ? (
          <EmptyState
            iconName="cloud-offline-outline"
            title="Unable to Load Services"
            description={loadError}
            actionLabel="Try Again"
            onAction={loadDirectory}
          />
        ) : providers.length === 0 ? (
          <View style={styles.sectionsWrap}>
            {recentlyViewedProviders.length === 0 ? (
              <EmptyState
                iconName="storefront-outline"
                title="No Local Providers Listed Yet"
                description="Verified local veterinary clinics, groomers, boarders, and emergency services will appear here once published for your region. PlayWithPet never shows fake listings."
                actionLabel="Refresh Directory"
                onAction={loadDirectory}
              />
            ) : null}
          </View>
        ) : filteredProviders.length === 0 ? (
          <EmptyState
            iconName="search-outline"
            title="No Matching Services"
            description="No verified providers match your current search keyword or category."
            actionLabel="Clear Filters"
            onAction={clearFilters}
          />
        ) : (
          <View style={styles.sectionsWrap}>
            {/* Nearby Services Section */}
            <View style={styles.sectionBlock}>
              <Text style={styles.sectionTitle}>Nearby Services</Text>
              {nearbyProviders.length > 0 ? (
                <View style={styles.listGap}>
                  {nearbyProviders.slice(0, 5).map((provider) => (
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
                    {locationState.coordinates || locationState.manualAreaLabel
                      ? 'No providers matched your selected area yet.'
                      : 'Allow one-time location or select an area above to highlight nearby providers.'}
                  </Text>
                </View>
              )}
            </View>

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
                Directory ({filteredProviders.length})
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
            </View>
          </View>
        )}
      </ScrollView>

      {/* Manual Area Modal */}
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
              Enter your city or neighborhood to filter local pet services without sharing GPS coordinates.
            </Text>
            <TextInput
              value={areaDraft}
              onChangeText={setAreaDraft}
              placeholder="e.g., Downtown, Austin, Brooklyn..."
              placeholderTextColor={Palette.mutedText}
              style={styles.modalInput}
              autoFocus
            />
            <View style={styles.modalBtnRow}>
              <AppButton
                title="Clear"
                variant="outline"
                compact
                onPress={handleClearManualArea}
                style={styles.modalBtn}
              />
              <AppButton
                title="Save Area"
                compact
                onPress={handleSaveManualArea}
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
    borderRadius: Radius.lg,
    borderWidth: 1,
    borderColor: Palette.border,
    padding: Spacing.md + 2,
    marginBottom: Spacing.md,
    gap: Spacing.sm + 2,
    ...Shadows.subtle,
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
  searchBar: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: Palette.white,
    borderRadius: Radius.md,
    borderWidth: 1,
    borderColor: Palette.borderStrong,
    paddingHorizontal: Spacing.md,
    minHeight: 48,
    gap: Spacing.sm,
  },
  searchInput: {
    flex: 1,
    ...Typography.body,
    color: Palette.charcoal,
    paddingVertical: Spacing.sm,
  },
  filterRow: {
    paddingVertical: Spacing.md,
    gap: Spacing.sm,
  },
  filterChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    minHeight: 38,
    paddingHorizontal: Spacing.md + 2,
    paddingVertical: Spacing.sm,
    borderRadius: Radius.pill,
    backgroundColor: Palette.white,
    borderWidth: 1,
    borderColor: Palette.borderStrong,
  },
  filterChipActive: {
    backgroundColor: Palette.primary,
    borderColor: Palette.primary,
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
});
