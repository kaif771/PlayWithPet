import { Ionicons } from '@expo/vector-icons';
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
import {
  ADOPTION_SPECIES_OPTIONS,
  attachDistancesToLostFoundReports,
  filterLostFoundReports,
} from '@/services/adoptionCore';
import { listBlockedUids } from '@/services/communityProfileService';
import {
  getInitialLocationState,
  LOCATION_PERMISSION_RATIONALE,
  requestForegroundLocationOnce,
  saveManualArea,
} from '@/services/locationService';
import {
  listLostFoundReportsPage,
  listMyLostFoundReports,
} from '@/services/lostFoundService';
import { MANUAL_AREA_PRESETS } from '@/services/serviceDiscoveryCore';
import type {
  AdoptionSpecies,
  LostFoundReport,
  LostFoundReportType,
} from '@/types/adoption';
import type { Coordinates } from '@/types/service';
import { addDaysToIsoDate, getTodayIsoDate } from '@/utils/dateUtils';

type FeedTab = 'ALL' | 'LOST PET' | 'FOUND PET' | 'MINE';

export default function LostFoundDiscoveryScreen() {
  const router = useRouter();

  const [tab, setTab] = useState<FeedTab>('ALL');
  const [query, setQuery] = useState('');
  const [species, setSpecies] = useState<AdoptionSpecies | 'All'>('All');
  const [recentOnly, setRecentOnly] = useState(false);
  const [areaFilter, setAreaFilter] = useState<string | null>(null);
  const [userCoords, setUserCoords] = useState<Coordinates | null>(null);

  const [reports, setReports] = useState<LostFoundReport[]>([]);
  const [myReports, setMyReports] = useState<LostFoundReport[]>([]);
  const [blockedUids, setBlockedUids] = useState<Set<string>>(new Set());
  const [nextCursor, setNextCursor] = useState<unknown | null>(null);
  const [hasMore, setHasMore] = useState(false);

  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const [areaModalVisible, setAreaModalVisible] = useState(false);
  const [areaDraft, setAreaDraft] = useState('');
  const [locating, setLocating] = useState(false);

  const loadReports = useCallback(
    async (isRefresh = false) => {
      if (isRefresh) setRefreshing(true);
      else setLoading(true);
      setErrorMsg(null);

      try {
        const [locState, page, mine, blocked] = await Promise.all([
          getInitialLocationState(),
          listLostFoundReportsPage(),
          listMyLostFoundReports(),
          listBlockedUids(),
        ]);

        if (locState.manualAreaLabel && !areaFilter) {
          setAreaFilter(locState.manualAreaLabel);
        }
        setReports(page.items);
        setMyReports(mine);
        setNextCursor(page.nextCursor);
        setHasMore(page.hasMore);
        setBlockedUids(blocked);
      } catch (error) {
        setErrorMsg(
          error instanceof Error
            ? error.message
            : 'Unable to load Lost & Found reports.'
        );
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [areaFilter]
  );

  useFocusEffect(
    useCallback(() => {
      loadReports(false);
    }, [loadReports])
  );

  const handleLoadMore = async () => {
    if (!hasMore || loadingMore || !nextCursor) return;
    setLoadingMore(true);
    try {
      const next = await listLostFoundReportsPage({
        cursor: nextCursor as never,
      });
      setReports((prev) => {
        const seen = new Set(prev.map((r) => r.id));
        return [...prev, ...next.items.filter((r) => !seen.has(r.id))];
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
    Alert.alert('Nearby Reports', LOCATION_PERMISSION_RATIONALE, [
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

  const visibleReports = useMemo(() => {
    const base = tab === 'MINE' ? myReports : reports;
    const withDist = attachDistancesToLostFoundReports(base, userCoords);
    const reportType: LostFoundReportType | 'ALL' =
      tab === 'LOST PET' || tab === 'FOUND PET' ? tab : 'ALL';
    const dateAfter = recentOnly
      ? addDaysToIsoDate(getTodayIsoDate(), -7)
      : null;

    const filtered = filterLostFoundReports(withDist, {
      reportType,
      species,
      query,
      areaQuery: tab === 'MINE' ? null : areaFilter,
      dateAfter,
      blockedUids: tab === 'MINE' ? new Set() : blockedUids,
      onlyActive: false,
    });

    if (userCoords) {
      return [...filtered].sort((a, b) => {
        if (a.distanceKm !== null && b.distanceKm !== null) {
          return a.distanceKm - b.distanceKm;
        }
        return b.createdAt.localeCompare(a.createdAt);
      });
    }
    return filtered;
  }, [
    tab,
    myReports,
    reports,
    userCoords,
    species,
    query,
    areaFilter,
    recentOnly,
    blockedUids,
  ]);

  const clearFilters = () => {
    setQuery('');
    setSpecies('All');
    setRecentOnly(false);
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
        <Text style={styles.topTitle}>Lost & Found Pets</Text>
        <AppButton
          title="Report"
          iconName="megaphone-outline"
          compact
          onPress={() => router.push('/lost-found/create')}
        />
      </View>

      <ScrollView
        contentContainerStyle={styles.scrollContent}
        keyboardShouldPersistTaps="handled"
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={() => loadReports(true)}
            tintColor={Palette.primary}
          />
        }
      >
        {/* Tab Switcher */}
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          style={styles.horizontalScroll}
          contentContainerStyle={styles.tabsRow}
        >
          {(
            [
              { id: 'ALL', label: 'All Reports' },
              { id: 'LOST PET', label: 'Lost Pets' },
              { id: 'FOUND PET', label: 'Found Pets' },
              { id: 'MINE', label: `My Reports (${myReports.length})` },
            ] as const
          ).map((item) => {
            const active = tab === item.id;
            return (
              <Pressable
                key={item.id}
                onPress={() => setTab(item.id)}
                style={[styles.tabChip, active && styles.tabChipActive]}
              >
                <Text
                  style={[
                    styles.tabChipText,
                    active && styles.tabChipTextActive,
                  ]}
                >
                  {item.label}
                </Text>
              </Pressable>
            );
          })}
        </ScrollView>

        {/* Search & Location Bar */}
        <View style={styles.searchBar}>
          <Ionicons name="search-outline" size={18} color={Palette.mutedText} />
          <TextInput
            value={query}
            onChangeText={setQuery}
            placeholder="Search name, breed, markings, or area..."
            placeholderTextColor={Palette.mutedText}
            style={styles.searchInput}
          />
          {query ? (
            <Pressable onPress={() => setQuery('')} hitSlop={8}>
              <Ionicons name="close-circle" size={18} color={Palette.mutedText} />
            </Pressable>
          ) : null}
        </View>

        <View style={styles.filterToolsRow}>
          <Pressable
            onPress={() => {
              setAreaDraft(areaFilter ?? '');
              setAreaModalVisible(true);
            }}
            style={styles.toolChip}
          >
            <Ionicons name="location-outline" size={15} color={Palette.primary} />
            <Text style={styles.toolText}>
              {areaFilter ? `Area: ${areaFilter}` : 'Manual Area'}
            </Text>
          </Pressable>

          <Pressable
            onPress={handleRequestGps}
            disabled={locating}
            style={styles.toolChip}
          >
            <Ionicons name="locate-outline" size={15} color={Palette.info} />
            <Text style={styles.toolText}>
              {locating ? 'Locating...' : userCoords ? 'Sorted Nearby' : 'Nearby GPS'}
            </Text>
          </Pressable>

          <Pressable
            onPress={() => setRecentOnly((prev) => !prev)}
            style={[styles.toolChip, recentOnly && styles.toolChipActive]}
          >
            <Text
              style={[
                styles.toolText,
                recentOnly && { color: Palette.white },
              ]}
            >
              Last 7 Days
            </Text>
          </Pressable>
        </View>

        {/* Species Filter */}
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          style={styles.horizontalScroll}
          contentContainerStyle={styles.tabsRow}
        >
          {(['All', ...ADOPTION_SPECIES_OPTIONS] as const).map((sp) => {
            const active = species === sp;
            return (
              <Pressable
                key={sp}
                onPress={() => setSpecies(sp)}
                style={[styles.miniChip, active && styles.miniChipActive]}
              >
                <Text
                  style={[
                    styles.miniChipText,
                    active && styles.miniChipTextActive,
                  ]}
                >
                  {sp}
                </Text>
              </Pressable>
            );
          })}
        </ScrollView>

        {loading ? (
          <View style={styles.stateBox}>
            <ActivityIndicator size="large" color={Palette.primary} />
          </View>
        ) : errorMsg ? (
          <EmptyState
            iconName="cloud-offline-outline"
            title="Unable to Load Reports"
            description={errorMsg}
            actionLabel="Retry"
            onAction={() => loadReports(true)}
          />
        ) : visibleReports.length === 0 ? (
          <EmptyState
            iconName="megaphone-outline"
            title="No Lost & Found Reports"
            description={
              reports.length === 0
                ? 'No active lost or found pet alerts have been reported yet.'
                : 'No reports match your selected filters.'
            }
            actionLabel={
              query || species !== 'All' || areaFilter || recentOnly
                ? 'Clear Filters'
                : 'Submit Report'
            }
            onAction={() => {
              if (query || species !== 'All' || areaFilter || recentOnly) {
                clearFilters();
              } else {
                router.push('/lost-found/create');
              }
            }}
          />
        ) : (
          <View style={styles.cardsGap}>
            {visibleReports.map((item) => (
              <Pressable
                key={item.id}
                onPress={() =>
                  router.push({
                    pathname: '/lost-found/[id]',
                    params: { id: item.id },
                  })
                }
                style={styles.card}
              >
                <View style={styles.badgeRow}>
                  <Badge
                    label={item.reportType}
                    tone={item.reportType === 'LOST PET' ? 'primary' : 'info'}
                  />
                  <Badge
                    label={item.status}
                    tone={
                      item.status === 'REUNITED'
                        ? 'success'
                        : item.status === 'ACTIVE'
                          ? 'warning'
                          : 'neutral'
                    }
                  />
                </View>

                <Text style={styles.title}>
                  {item.petName
                    ? `${item.petName} (${item.species})`
                    : `${item.reportType} • ${item.species}`}
                </Text>
                <Text style={styles.subText} numberOfLines={2}>
                  {item.identifyingCharacteristics}
                </Text>
                <Text style={styles.metaText}>
                  {item.areaLabel}
                  {item.distanceKm !== null ? ` • ${item.distanceKm} km` : ''} •{' '}
                  {item.eventDate}
                </Text>
              </Pressable>
            ))}

            {tab !== 'MINE' && hasMore ? (
              <AppButton
                title={loadingMore ? 'Loading More...' : 'Load More Reports'}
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
            <Text style={styles.modalTitle}>Filter by Area</Text>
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
              placeholder="Or type neighborhood..."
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
  tabsRow: {
    gap: Spacing.sm,
    alignItems: 'center',
  },
  tabChip: {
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
  tabChipActive: { backgroundColor: Palette.primary, borderColor: Palette.primary },
  tabChipText: { ...Typography.caption, fontWeight: '700', color: Palette.secondaryText },
  tabChipTextActive: { color: Palette.white },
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
  filterToolsRow: { flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.sm },
  toolChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: Spacing.md,
    paddingVertical: 6,
    borderRadius: Radius.pill,
    backgroundColor: Palette.white,
    borderWidth: 1,
    borderColor: Palette.borderStrong,
  },
  toolChipActive: { backgroundColor: Palette.charcoal, borderColor: Palette.charcoal },
  toolText: { ...Typography.caption, color: Palette.charcoal, fontWeight: '600' },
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
  stateBox: { padding: Spacing.xxl, alignItems: 'center' },
  cardsGap: { gap: Spacing.md },
  card: {
    backgroundColor: Palette.white,
    borderRadius: Radius.xl,
    borderWidth: 1,
    borderColor: Palette.border,
    padding: Spacing.lg,
    gap: 6,
    ...Shadows.card,
  },
  badgeRow: { flexDirection: 'row', gap: 6 },
  title: { ...Typography.cardTitle, color: Palette.charcoal },
  subText: { ...Typography.body, color: Palette.charcoal },
  metaText: { ...Typography.caption, color: Palette.mutedText },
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
