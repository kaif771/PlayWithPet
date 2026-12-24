import { Ionicons } from '@expo/vector-icons';
import { useFocusEffect, useRouter } from 'expo-router';
import React, { useCallback, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Badge } from '@/components/common/Badge';
import { EmptyState } from '@/components/common/EmptyState';
import { Palette } from '@/constants/colors';
import { Radius, Shadows, Spacing, Typography } from '@/constants/spacing';
import { listMyServiceBookings } from '@/services/serviceBookingRepository';
import { partitionBookings } from '@/services/serviceDiscoveryCore';
import type { BookingStatus, ServiceBookingRequest } from '@/types';
import { getTodayIsoDate } from '@/utils/dateUtils';

export function getBookingStatusBadgeTone(
  status: BookingStatus
): 'warning' | 'success' | 'primary' | 'neutral' | 'info' {
  switch (status) {
    case 'PENDING':
      return 'warning';
    case 'CONFIRMED':
      return 'info';
    case 'COMPLETED':
      return 'success';
    case 'REJECTED':
      return 'primary';
    case 'CANCELLED':
      return 'neutral';
  }
}

export default function BookingsListScreen() {
  const router = useRouter();
  const [bookings, setBookings] = useState<ServiceBookingRequest[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<'upcoming' | 'past'>('upcoming');

  const loadBookings = useCallback(async (isRefresh = false) => {
    if (isRefresh) {
      setRefreshing(true);
    } else {
      setLoading(true);
    }
    setErrorMsg(null);
    try {
      const data = await listMyServiceBookings();
      setBookings(data);
    } catch (error) {
      setErrorMsg(
        error instanceof Error
          ? error.message
          : 'Unable to load service bookings.'
      );
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      loadBookings(false);
    }, [loadBookings])
  );

  const { upcoming, past } = useMemo(
    () => partitionBookings(bookings, getTodayIsoDate()),
    [bookings]
  );

  const visibleList = activeTab === 'upcoming' ? upcoming : past;

  return (
    <SafeAreaView style={styles.safeArea} edges={['top']}>
      <View style={styles.topBar}>
        <Pressable
          onPress={() => router.back()}
          hitSlop={8}
          style={styles.backButton}
          accessibilityRole="button"
          accessibilityLabel="Back"
        >
          <Ionicons name="arrow-back" size={22} color={Palette.charcoal} />
        </Pressable>
        <View style={styles.titleCol}>
          <Text style={styles.topBarTitle}>Service Bookings</Text>
          <Text style={styles.topBarSubtitle}>
            Appointment requests & history
          </Text>
        </View>
      </View>

      <View style={styles.tabRow}>
        <Pressable
          onPress={() => setActiveTab('upcoming')}
          style={[
            styles.tabPill,
            activeTab === 'upcoming' && styles.tabPillActive,
          ]}
        >
          <Text
            style={[
              styles.tabText,
              activeTab === 'upcoming' && styles.tabTextActive,
            ]}
          >
            Upcoming ({upcoming.length})
          </Text>
        </Pressable>
        <Pressable
          onPress={() => setActiveTab('past')}
          style={[styles.tabPill, activeTab === 'past' && styles.tabPillActive]}
        >
          <Text
            style={[
              styles.tabText,
              activeTab === 'past' && styles.tabTextActive,
            ]}
          >
            Past ({past.length})
          </Text>
        </Pressable>
      </View>

      <ScrollView
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={() => loadBookings(true)}
            tintColor={Palette.primary}
          />
        }
      >
        {loading ? (
          <View style={styles.centerBox}>
            <ActivityIndicator size="large" color={Palette.primary} />
            <Text style={styles.mutedText}>Loading your bookings...</Text>
          </View>
        ) : errorMsg ? (
          <EmptyState
            iconName="cloud-offline-outline"
            title="Unable to Load Bookings"
            description={errorMsg}
            actionLabel="Retry"
            onAction={() => loadBookings(true)}
          />
        ) : visibleList.length === 0 ? (
          <EmptyState
            iconName="calendar-outline"
            title={
              activeTab === 'upcoming'
                ? 'No Upcoming Bookings'
                : 'No Past Bookings'
            }
            description={
              activeTab === 'upcoming'
                ? 'Request an appointment from any active Local Pet Services provider.'
                : 'Completed, rejected, or cancelled bookings will appear here.'
            }
            actionLabel="Browse Services"
            onAction={() => router.push('/(tabs)/services')}
          />
        ) : (
          <View style={styles.listGap}>
            {visibleList.map((booking) => (
              <Pressable
                key={booking.id}
                onPress={() =>
                  router.push({
                    pathname: '/bookings/[id]',
                    params: { id: booking.id },
                  })
                }
                style={({ pressed }) => [
                  styles.bookingCard,
                  pressed && styles.pressed,
                ]}
              >
                <View style={styles.cardTop}>
                  <Text style={styles.providerName} numberOfLines={1}>
                    {booking.providerName}
                  </Text>
                  <Badge
                    label={booking.status}
                    tone={getBookingStatusBadgeTone(booking.status)}
                  />
                </View>

                <Text style={styles.serviceTitle}>{booking.serviceName}</Text>

                <View style={styles.metaRow}>
                  <Ionicons
                    name="paw-outline"
                    size={14}
                    color={Palette.mutedText}
                  />
                  <Text style={styles.metaText}>
                    {booking.petSummary.petName} ({booking.petSummary.species})
                  </Text>
                </View>

                <View style={styles.metaRow}>
                  <Ionicons
                    name="calendar-outline"
                    size={14}
                    color={Palette.mutedText}
                  />
                  <Text style={styles.metaText}>
                    {booking.requestedDate} at {booking.requestedTime}
                  </Text>
                </View>
              </Pressable>
            ))}
          </View>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: Palette.background,
  },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
    paddingHorizontal: Spacing.xl,
    paddingVertical: Spacing.md,
  },
  backButton: {
    width: 44,
    height: 44,
    borderRadius: Radius.md,
    backgroundColor: Palette.white,
    borderWidth: 1,
    borderColor: Palette.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  titleCol: {
    flex: 1,
  },
  topBarTitle: {
    ...Typography.sectionTitle,
    color: Palette.charcoal,
  },
  topBarSubtitle: {
    ...Typography.caption,
    color: Palette.mutedText,
  },
  tabRow: {
    flexDirection: 'row',
    gap: Spacing.sm,
    paddingHorizontal: Spacing.xl,
    marginBottom: Spacing.md,
  },
  tabPill: {
    flex: 1,
    minHeight: 40,
    borderRadius: Radius.pill,
    borderWidth: 1,
    borderColor: Palette.borderStrong,
    backgroundColor: Palette.white,
    alignItems: 'center',
    justifyContent: 'center',
  },
  tabPillActive: {
    backgroundColor: Palette.primary,
    borderColor: Palette.primary,
  },
  tabText: {
    ...Typography.caption,
    fontWeight: '700',
    color: Palette.secondaryText,
  },
  tabTextActive: {
    color: Palette.white,
  },
  scrollContent: {
    paddingHorizontal: Spacing.xl,
    paddingBottom: Spacing.xxxl,
    flexGrow: 1,
  },
  centerBox: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: Spacing.xxxl,
    gap: Spacing.md,
  },
  mutedText: {
    ...Typography.body,
    color: Palette.mutedText,
  },
  listGap: {
    gap: Spacing.md,
  },
  bookingCard: {
    backgroundColor: Palette.white,
    borderRadius: Radius.lg,
    borderWidth: 1,
    borderColor: Palette.border,
    padding: Spacing.lg,
    gap: Spacing.xs + 2,
    ...Shadows.card,
  },
  pressed: {
    opacity: 0.92,
  },
  cardTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: Spacing.sm,
  },
  providerName: {
    ...Typography.cardTitle,
    color: Palette.charcoal,
    flex: 1,
  },
  serviceTitle: {
    ...Typography.bodyMedium,
    color: Palette.primaryDark,
  },
  metaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  metaText: {
    ...Typography.caption,
    color: Palette.mutedText,
  },
});
