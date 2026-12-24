import { Ionicons } from '@expo/vector-icons';
import { Image } from 'expo-image';
import { useFocusEffect, useRouter } from 'expo-router';
import React, { useCallback, useMemo, useState } from 'react';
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

import { AppButton } from '@/components/common/AppButton';
import { Badge } from '@/components/common/Badge';
import { EmptyState } from '@/components/common/EmptyState';
import { Palette } from '@/constants/colors';
import { Radius, Shadows, Spacing, Typography } from '@/constants/spacing';
import { useApp } from '@/context/AppContext';
import {
  ADOPTION_AGE_GROUPS,
  ADOPTION_GENDERS,
  ADOPTION_SIZES,
  ADOPTION_SPECIES_OPTIONS,
  attachDistancesToAdoptionListings,
  filterAdoptionListings,
} from '@/services/adoptionCore';
import {
  listAdoptionNotifications,
  syncLocalAdoptionAlerts,
} from '@/services/adoptionNotificationService';
import {
  listAdoptionListingsPage,
  listMyAdoptionListings,
} from '@/services/adoptionService';
import { listBlockedUids } from '@/services/communityProfileService';
import {
  getInitialLocationState,
  LOCATION_PERMISSION_RATIONALE,
  requestForegroundLocationOnce,
  saveManualArea,
} from '@/services/locationService';
import { MANUAL_AREA_PRESETS } from '@/services/serviceDiscoveryCore';
import type {
  AdoptionAgeGroup,
  AdoptionGender,
  AdoptionListing,
  AdoptionSize,
  AdoptionSpecies,
} from '@/types/adoption';
import type { Coordinates } from '@/types/service';

export default function AdoptionHomeScreen() {
  const router = useRouter();
  const { notificationsEnabled } = useApp();

  const [mode, setMode] = useState<'browse' | 'mine'>('browse');
  const [query, setQuery] = useState('');
  const [species, setSpecies] = useState<AdoptionSpecies | 'All'>('All');
  const [ageGroup, setAgeGroup] = useState<AdoptionAgeGroup | 'All'>('All');
  const [gender, setGender] = useState<AdoptionGender | 'All'>('All');
  const [size, setSize] = useState<AdoptionSize | 'All'>('All');
  const [areaFilter, setAreaFilter] = useState<string | null>(null);
  const [userCoords, setUserCoords] = useState<Coordinates | null>(null);

  const [listings, setListings] = useState<AdoptionListing[]>([]);
  const [myListings, setMyListings] = useState<AdoptionListing[]>([]);
  const [blockedUids, setBlockedUids] = useState<Set<string>>(new Set());
  const [unreadAlerts, setUnreadAlerts] = useState(0);

  const [nextCursor, setNextCursor] = useState<unknown | null>(null);
  const [hasMore, setHasMore] = useState(false);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const [areaModalVisible, setAreaModalVisible] = useState(false);
  const [areaDraft, setAreaDraft] = useState('');
  const [locating, setLocating] = useState(false);

  const loadData = useCallback(
    async (isRefresh = false) => {
      if (isRefresh) setRefreshing(true);
      else setLoading(true);
      setErrorMsg(null);

      try {
        const [locState, page, mine, blocked, notifs] = await Promise.all([
          getInitialLocationState(),
          listAdoptionListingsPage(),
          listMyAdoptionListings(),
          listBlockedUids(),
          listAdoptionNotifications().catch(() => []),
        ]);

        if (locState.manualAreaLabel && !areaFilter) {
          setAreaFilter(locState.manualAreaLabel);
        }
        setListings(page.items);
        setMyListings(mine);
        setNextCursor(page.nextCursor);
        setHasMore(page.hasMore);
        setBlockedUids(blocked);
        setUnreadAlerts(notifs.filter((n) => !n.read).length);

        await syncLocalAdoptionAlerts(notifs, notificationsEnabled);
      } catch (error) {
        setErrorMsg(
          error instanceof Error
            ? error.message
            : 'Unable to load adoption listings.'
        );
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [areaFilter, notificationsEnabled]
  );

  useFocusEffect(
    useCallback(() => {
      loadData(false);
    }, [loadData])
  );

  const handleLoadMore = async () => {
    if (!hasMore || loadingMore || !nextCursor) return;
    setLoadingMore(true);
    try {
      const next = await listAdoptionListingsPage({
        cursor: nextCursor as never,
      });
      setListings((prev) => {
        const seen = new Set(prev.map((l) => l.id));
        return [...prev, ...next.items.filter((l) => !seen.has(l.id))];
      });
      setNextCursor(next.nextCursor);
      setHasMore(next.hasMore);
    } catch (error) {
      Alert.alert(
        'Load Failed',
        error instanceof Error ? error.message : 'Please try again.'
      );
    } finally {
      setLoadingMore(false);
    }
  };

  const handleRequestGps = () => {
    Alert.alert('Approximate Distance', LOCATION_PERMISSION_RATIONALE, [
      { text: 'Not Now', style: 'cancel' },
      {
        text: 'Allow Once',
        onPress: async () => {
          setLocating(true);
          const snap = await requestForegroundLocationOnce();
          setLocating(false);
          if (snap.coordinates) {
            setUserCoords(snap.coordinates);
          } else if (snap.errorMessage) {
            Alert.alert('Location Unavailable', snap.errorMessage);
          }
        },
      },
    ]);
  };

  const visibleList = useMemo(() => {
    const base = mode === 'mine' ? myListings : listings;
    const withDist = attachDistancesToAdoptionListings(base, userCoords);
    return filterAdoptionListings(withDist, {
      query,
      species,
      ageGroup,
      gender,
      size,
      areaQuery: mode === 'browse' ? areaFilter : null,
      blockedUids: mode === 'mine' ? new Set() : blockedUids,
      includeUnavailable: mode === 'mine',
    });
  }, [
    mode,
    myListings,
    listings,
    userCoords,
    query,
    species,
    ageGroup,
    gender,
    size,
    areaFilter,
    blockedUids,
  ]);

  const clearFilters = () => {
    setQuery('');
    setSpecies('All');
    setAgeGroup('All');
    setGender('All');
    setSize('All');
    setAreaFilter(null);
  };

  return (
    <SafeAreaView style={styles.safeArea} edges={['top']}>
      <View style={styles.topBar}>
        <Pressable
          onPress={() => router.back()}
          hitSlop={8}
          style={styles.backBtn}
        >
          <Ionicons name="arrow-back" size={22} color={Palette.charcoal} />
        </Pressable>
        <Text style={styles.topTitle}>Pet Adoption</Text>
        <AppButton
          title="List Pet"
          iconName="add-outline"
          compact
          onPress={() => router.push('/adoption/create')}
        />
      </View>

      <ScrollView
        contentContainerStyle={styles.scrollContent}
        keyboardShouldPersistTaps="handled"
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={() => loadData(true)}
            tintColor={Palette.primary}
          />
        }
      >
        {/* Hub Shortcuts */}
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          style={styles.horizontalScroll}
          contentContainerStyle={styles.hubRow}
        >
          <Pressable
            onPress={() => router.push('/adoption/applications')}
            style={styles.hubBtn}
          >
            <Ionicons name="document-text-outline" size={16} color={Palette.primary} />
            <Text style={styles.hubBtnText}>Applications</Text>
          </Pressable>
          <Pressable
            onPress={() => router.push('/lost-found')}
            style={styles.hubBtn}
          >
            <Ionicons name="megaphone-outline" size={16} color="#D97724" />
            <Text style={styles.hubBtnText}>Lost & Found</Text>
          </Pressable>
          <Pressable
            onPress={() => router.push('/adoption/notifications')}
            style={styles.hubBtn}
          >
            <Ionicons name="notifications-outline" size={16} color={Palette.info} />
            <Text style={styles.hubBtnText}>
              Alerts{unreadAlerts > 0 ? ` (${unreadAlerts})` : ''}
            </Text>
          </Pressable>
        </ScrollView>

        {/* Browse vs My Listings Switcher */}
        <View style={styles.modeBar}>
          <Pressable
            onPress={() => setMode('browse')}
            style={[styles.modeBtn, mode === 'browse' && styles.modeBtnActive]}
          >
            <Text
              style={[
                styles.modeText,
                mode === 'browse' && styles.modeTextActive,
              ]}
            >
              Available Pets
            </Text>
          </Pressable>
          <Pressable
            onPress={() => setMode('mine')}
            style={[styles.modeBtn, mode === 'mine' && styles.modeBtnActive]}
          >
            <Text
              style={[
                styles.modeText,
                mode === 'mine' && styles.modeTextActive,
              ]}
            >
              My Listings ({myListings.length})
            </Text>
          </Pressable>
        </View>

        {/* Search & Location Filter */}
        <View style={styles.searchBar}>
          <Ionicons name="search-outline" size={18} color={Palette.mutedText} />
          <TextInput
            value={query}
            onChangeText={setQuery}
            placeholder="Search by pet name, breed, or organization..."
            placeholderTextColor={Palette.mutedText}
            style={styles.searchInput}
          />
          {query ? (
            <Pressable onPress={() => setQuery('')} hitSlop={8}>
              <Ionicons name="close-circle" size={18} color={Palette.mutedText} />
            </Pressable>
          ) : null}
        </View>

        <View style={styles.areaRow}>
          <Pressable
            onPress={() => {
              setAreaDraft(areaFilter ?? '');
              setAreaModalVisible(true);
            }}
            style={styles.areaChip}
          >
            <Ionicons name="location-outline" size={15} color={Palette.primary} />
            <Text style={styles.areaChipText}>
              {areaFilter ? `Area: ${areaFilter}` : 'Filter by Area'}
            </Text>
          </Pressable>
          <Pressable
            onPress={handleRequestGps}
            disabled={locating}
            style={styles.areaChip}
          >
            <Ionicons name="locate-outline" size={15} color={Palette.info} />
            <Text style={styles.areaChipText}>
              {locating ? 'Locating...' : userCoords ? 'GPS Active' : 'Use GPS'}
            </Text>
          </Pressable>
          {(query ||
            species !== 'All' ||
            ageGroup !== 'All' ||
            gender !== 'All' ||
            size !== 'All' ||
            areaFilter) ? (
            <Pressable onPress={clearFilters} hitSlop={8}>
              <Text style={styles.clearLink}>Reset</Text>
            </Pressable>
          ) : null}
        </View>

        {/* Species Filters */}
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          style={styles.horizontalScroll}
          contentContainerStyle={styles.chipsRow}
        >
          {(['All', ...ADOPTION_SPECIES_OPTIONS] as const).map((sp) => {
            const active = species === sp;
            return (
              <Pressable
                key={sp}
                onPress={() => setSpecies(sp)}
                style={[styles.chip, active && styles.chipActive]}
              >
                <Text
                  style={[styles.chipText, active && styles.chipTextActive]}
                >
                  {sp === 'All' ? 'All Species' : sp}
                </Text>
              </Pressable>
            );
          })}
        </ScrollView>

        {/* Secondary Attribute Filters (Age / Gender / Size) */}
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          style={styles.horizontalScroll}
          contentContainerStyle={styles.chipsRow}
        >
          {ADOPTION_AGE_GROUPS.filter((g) => g !== 'Unknown').map((ag) => {
            const active = ageGroup === ag;
            return (
              <Pressable
                key={ag}
                onPress={() => setAgeGroup(active ? 'All' : ag)}
                style={[styles.miniChip, active && styles.miniChipActive]}
              >
                <Text
                  style={[
                    styles.miniChipText,
                    active && styles.miniChipTextActive,
                  ]}
                >
                  {ag}
                </Text>
              </Pressable>
            );
          })}
          {ADOPTION_GENDERS.filter((g) => g !== 'Unknown').map((gd) => {
            const active = gender === gd;
            return (
              <Pressable
                key={gd}
                onPress={() => setGender(active ? 'All' : gd)}
                style={[styles.miniChip, active && styles.miniChipActive]}
              >
                <Text
                  style={[
                    styles.miniChipText,
                    active && styles.miniChipTextActive,
                  ]}
                >
                  {gd}
                </Text>
              </Pressable>
            );
          })}
          {ADOPTION_SIZES.filter((s) => s !== 'Unknown').map((sz) => {
            const active = size === sz;
            return (
              <Pressable
                key={sz}
                onPress={() => setSize(active ? 'All' : sz)}
                style={[styles.miniChip, active && styles.miniChipActive]}
              >
                <Text
                  style={[
                    styles.miniChipText,
                    active && styles.miniChipTextActive,
                  ]}
                >
                  {sz}
                </Text>
              </Pressable>
            );
          })}
        </ScrollView>

        {loading ? (
          <View style={styles.stateBox}>
            <ActivityIndicator size="large" color={Palette.primary} />
            <Text style={styles.stateText}>Loading verified listings...</Text>
          </View>
        ) : errorMsg ? (
          <EmptyState
            iconName="cloud-offline-outline"
            title="Unable to Load Listings"
            description={errorMsg}
            actionLabel="Retry"
            onAction={() => loadData(true)}
          />
        ) : visibleList.length === 0 ? (
          <EmptyState
            iconName="heart-outline"
            title={
              mode === 'mine'
                ? 'You Have No Listings Yet'
                : listings.length === 0
                  ? 'No Adoption Listings Yet'
                  : 'No Matching Pets Found'
            }
            description={
              mode === 'mine'
                ? 'Publish a genuine adoption listing if you or your shelter are rehoming a pet.'
                : listings.length === 0
                  ? 'Verified rescues and pet owners have not published adoption listings yet. PlayWithPet never displays fake animals.'
                  : 'Try clearing your species, age, or neighborhood filters.'
            }
            actionLabel={mode === 'mine' ? 'Create Listing' : 'Clear Filters'}
            onAction={() =>
              mode === 'mine' ? router.push('/adoption/create') : clearFilters()
            }
          />
        ) : (
          <View style={styles.cardsGap}>
            {visibleList.map((item) => (
              <Pressable
                key={item.id}
                onPress={() =>
                  router.push({
                    pathname: '/adoption/[id]',
                    params: { id: item.id },
                  })
                }
                style={styles.card}
              >
                <View style={styles.cardTop}>
                  {item.externalImageUrl ? (
                    <Image
                      source={{ uri: item.externalImageUrl }}
                      style={styles.petThumb}
                      contentFit="cover"
                    />
                  ) : (
                    <View style={styles.petPlaceholder}>
                      <Ionicons name="paw" size={24} color={Palette.primary} />
                    </View>
                  )}
                  <View style={{ flex: 1, gap: 4 }}>
                    <View style={styles.badgeRow}>
                      <Badge label={item.species} tone="primary" />
                      {item.verificationStatus === 'VERIFIED' ? (
                        <Badge label="Verified" tone="success" />
                      ) : item.verificationStatus === 'PENDING_VERIFICATION' ? (
                        <Badge label="Pending Verification" tone="warning" />
                      ) : (
                        <Badge label="Unverified" tone="neutral" />
                      )}
                      {item.status !== 'AVAILABLE' ? (
                        <Badge label={item.status} tone="accent" />
                      ) : null}
                    </View>
                    <Text style={styles.petName}>{item.petName}</Text>
                    <Text style={styles.petSub} numberOfLines={1}>
                      {item.breed} • {item.ageLabel} • {item.gender}
                    </Text>
                  </View>
                </View>

                <Text style={styles.desc} numberOfLines={2}>
                  {item.description}
                </Text>

                <View style={styles.footerRow}>
                  <Text style={styles.locationText} numberOfLines={1}>
                    {item.areaLabel}
                    {item.city ? `, ${item.city}` : ''}
                    {item.distanceKm !== null ? ` • ${item.distanceKm} km` : ''}
                  </Text>
                  <Text style={styles.ownerText} numberOfLines={1}>
                    {item.isOrganization && item.organizationName
                      ? item.organizationName
                      : item.ownerName}
                  </Text>
                </View>
              </Pressable>
            ))}

            {mode === 'browse' && hasMore ? (
              <AppButton
                title={loadingMore ? 'Loading More...' : 'Load More Pets'}
                variant="outline"
                loading={loadingMore}
                onPress={handleLoadMore}
                fullWidth
              />
            ) : null}
          </View>
        )}
      </ScrollView>

      <Modal
        visible={areaModalVisible}
        transparent
        animationType="fade"
        onRequestClose={() => setAreaModalVisible(false)}
      >
        <View style={styles.modalBackdrop}>
          <View style={styles.modalCard}>
            <Text style={styles.modalTitle}>Filter by Approximate Area</Text>
            <View style={styles.presetWrap}>
              {MANUAL_AREA_PRESETS.map((preset) => (
                <Pressable
                  key={preset}
                  onPress={async () => {
                    await saveManualArea(preset);
                    setAreaFilter(preset);
                    setAreaModalVisible(false);
                  }}
                  style={styles.presetChip}
                >
                  <Text style={styles.presetText}>{preset}</Text>
                </Pressable>
              ))}
            </View>
            <TextInput
              value={areaDraft}
              onChangeText={setAreaDraft}
              placeholder="Or type neighborhood / city..."
              style={styles.modalInput}
            />
            <View style={styles.modalBtnRow}>
              <AppButton
                title="Clear"
                variant="outline"
                compact
                onPress={async () => {
                  await saveManualArea(null);
                  setAreaFilter(null);
                  setAreaModalVisible(false);
                }}
                style={{ flex: 1 }}
              />
              <AppButton
                title="Apply"
                compact
                onPress={async () => {
                  const saved = await saveManualArea(areaDraft);
                  setAreaFilter(saved);
                  setAreaModalVisible(false);
                }}
                style={{ flex: 1 }}
              />
            </View>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: Palette.background },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
    paddingHorizontal: Spacing.xl,
    paddingVertical: Spacing.md,
  },
  backBtn: {
    width: 44,
    height: 44,
    borderRadius: Radius.md,
    backgroundColor: Palette.white,
    borderWidth: 1,
    borderColor: Palette.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  topTitle: { ...Typography.sectionTitle, color: Palette.charcoal, flex: 1 },
  scrollContent: {
    paddingHorizontal: Spacing.xl,
    paddingBottom: Spacing.xxxl,
    gap: Spacing.md,
    flexGrow: 1,
  },
  horizontalScroll: {
    flexGrow: 0,
    flexShrink: 0,
  },
  hubRow: {
    gap: Spacing.sm,
    alignItems: 'center',
  },
  hubBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    backgroundColor: Palette.white,
    borderWidth: 1,
    borderColor: Palette.border,
    borderRadius: Radius.pill,
    paddingHorizontal: Spacing.md,
    height: 38,
    alignSelf: 'center',
  },
  hubBtnText: { ...Typography.caption, fontWeight: '700', color: Palette.charcoal },
  modeBar: {
    flexDirection: 'row',
    backgroundColor: Palette.white,
    borderRadius: Radius.pill,
    borderWidth: 1,
    borderColor: Palette.border,
    padding: 4,
    gap: 4,
  },
  modeBtn: {
    flex: 1,
    minHeight: 38,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: Radius.pill,
  },
  modeBtnActive: { backgroundColor: Palette.primary },
  modeText: { ...Typography.caption, fontWeight: '700', color: Palette.secondaryText },
  modeTextActive: { color: Palette.white },
  searchBar: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: Palette.white,
    borderRadius: Radius.pill,
    borderWidth: 1,
    borderColor: Palette.border,
    paddingHorizontal: Spacing.lg,
    height: 48,
    gap: Spacing.sm,
  },
  searchInput: { flex: 1, ...Typography.body, color: Palette.charcoal },
  areaRow: { flexDirection: 'row', alignItems: 'center', gap: Spacing.sm, flexWrap: 'wrap' },
  areaChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: Palette.white,
    borderWidth: 1,
    borderColor: Palette.borderStrong,
    borderRadius: Radius.pill,
    paddingHorizontal: Spacing.md,
    paddingVertical: 6,
  },
  areaChipText: { ...Typography.caption, color: Palette.charcoal, fontWeight: '600' },
  clearLink: { ...Typography.caption, color: Palette.primary, fontWeight: '700' },
  chipsRow: {
    gap: Spacing.sm,
    alignItems: 'center',
  },
  chip: {
    paddingHorizontal: Spacing.md + 2,
    height: 38,
    justifyContent: 'center',
    alignItems: 'center',
    alignSelf: 'center',
    borderRadius: Radius.pill,
    backgroundColor: Palette.white,
    borderWidth: 1,
    borderColor: Palette.borderStrong,
  },
  chipActive: { backgroundColor: Palette.charcoal, borderColor: Palette.charcoal },
  chipText: { ...Typography.caption, fontWeight: '700', color: Palette.secondaryText },
  chipTextActive: { color: Palette.white },
  miniChip: {
    paddingHorizontal: Spacing.md,
    height: 34,
    justifyContent: 'center',
    alignItems: 'center',
    alignSelf: 'center',
    borderRadius: Radius.pill,
    backgroundColor: Palette.background,
    borderWidth: 1,
    borderColor: Palette.border,
  },
  miniChipActive: { backgroundColor: Palette.primarySoft, borderColor: Palette.primary },
  miniChipText: { ...Typography.caption, color: Palette.secondaryText },
  miniChipTextActive: { color: Palette.primaryDark, fontWeight: '700' },
  stateBox: { padding: Spacing.xxl, alignItems: 'center', gap: Spacing.md },
  stateText: { ...Typography.body, color: Palette.mutedText },
  cardsGap: { gap: Spacing.md },
  card: {
    backgroundColor: Palette.white,
    borderRadius: Radius.xl,
    borderWidth: 1,
    borderColor: Palette.border,
    padding: Spacing.lg,
    gap: Spacing.sm,
    ...Shadows.card,
  },
  cardTop: { flexDirection: 'row', gap: Spacing.md },
  petThumb: { width: 68, height: 68, borderRadius: Radius.md },
  petPlaceholder: {
    width: 68,
    height: 68,
    borderRadius: Radius.md,
    backgroundColor: Palette.primarySoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  badgeRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 5 },
  petName: { ...Typography.cardTitle, color: Palette.charcoal },
  petSub: { ...Typography.caption, color: Palette.secondaryText },
  desc: { ...Typography.body, color: Palette.charcoal },
  footerRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: Spacing.sm,
    paddingTop: Spacing.xs,
    borderTopWidth: 1,
    borderTopColor: Palette.border,
  },
  locationText: { ...Typography.caption, color: Palette.mutedText, flex: 1 },
  ownerText: { ...Typography.caption, color: Palette.secondaryText, fontWeight: '600' },
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(20,22,26,0.5)',
    justifyContent: 'center',
    padding: Spacing.xl,
  },
  modalCard: {
    backgroundColor: Palette.white,
    borderRadius: Radius.lg,
    padding: Spacing.xl,
    gap: Spacing.md,
  },
  modalTitle: { ...Typography.sectionTitle, color: Palette.charcoal },
  presetWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.xs + 2 },
  presetChip: {
    paddingHorizontal: Spacing.md,
    paddingVertical: 6,
    borderRadius: Radius.pill,
    borderWidth: 1,
    borderColor: Palette.borderStrong,
    backgroundColor: Palette.background,
  },
  presetText: { ...Typography.caption, color: Palette.charcoal, fontWeight: '600' },
  modalInput: {
    borderWidth: 1,
    borderColor: Palette.borderStrong,
    borderRadius: Radius.md,
    paddingHorizontal: Spacing.md,
    minHeight: 44,
    ...Typography.body,
    color: Palette.charcoal,
  },
  modalBtnRow: { flexDirection: 'row', gap: Spacing.sm },
});
