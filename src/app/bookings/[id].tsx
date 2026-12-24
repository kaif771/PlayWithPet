import { Ionicons } from '@expo/vector-icons';
import { useLocalSearchParams, useRouter } from 'expo-router';
import React, { useCallback, useEffect, useState } from 'react';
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

import { AppButton } from '@/components/common/AppButton';
import { Badge } from '@/components/common/Badge';
import { EmptyState } from '@/components/common/EmptyState';
import { Palette } from '@/constants/colors';
import { Radius, Shadows, Spacing, Typography } from '@/constants/spacing';
import {
  cancelServiceBookingRequest,
  getServiceBookingById,
} from '@/services/serviceBookingRepository';
import { canUserCancelBooking } from '@/services/serviceDiscoveryCore';
import {
  getReviewByBookingId,
  submitProviderReview,
} from '@/services/serviceReviewRepository';
import type { ServiceBookingRequest, ServiceProviderReview } from '@/types';
import { getBookingStatusBadgeTone } from './index';

export default function BookingDetailScreen() {
  const router = useRouter();
  const params = useLocalSearchParams<{ id?: string; created?: string }>();
  const bookingId = typeof params.id === 'string' ? params.id : '';
  const justCreated = params.created === '1';

  const [booking, setBooking] = useState<ServiceBookingRequest | null>(null);
  const [existingReview, setExistingReview] =
    useState<ServiceProviderReview | null>(null);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [cancelling, setCancelling] = useState(false);

  const [reviewModalVisible, setReviewModalVisible] = useState(false);
  const [rating, setRating] = useState(5);
  const [comment, setComment] = useState('');
  const [submittingReview, setSubmittingReview] = useState(false);

  const loadDetail = useCallback(async () => {
    if (!bookingId) {
      setLoading(false);
      setErrorMsg('Invalid booking reference.');
      return;
    }
    setLoading(true);
    setErrorMsg(null);
    try {
      const [fetched, rev] = await Promise.all([
        getServiceBookingById(bookingId),
        getReviewByBookingId(bookingId).catch(() => null),
      ]);
      setBooking(fetched);
      setExistingReview(rev);
    } catch (error) {
      setErrorMsg(
        error instanceof Error ? error.message : 'Unable to load booking.'
      );
    } finally {
      setLoading(false);
    }
  }, [bookingId]);

  useEffect(() => {
    loadDetail();
  }, [loadDetail]);

  const handleCancelBooking = () => {
    if (!booking || cancelling) return;
    Alert.alert(
      'Cancel Booking Request?',
      `Cancel ${booking.serviceName} with ${booking.providerName}?`,
      [
        { text: 'Keep Booking', style: 'cancel' },
        {
          text: 'Cancel Booking',
          style: 'destructive',
          onPress: async () => {
            setCancelling(true);
            try {
              await cancelServiceBookingRequest(booking);
              await loadDetail();
            } catch (error) {
              Alert.alert(
                'Unable to Cancel',
                error instanceof Error
                  ? error.message
                  : 'Could not cancel booking right now.'
              );
            } finally {
              setCancelling(false);
            }
          },
        },
      ]
    );
  };

  const handleSubmitReview = async () => {
    if (!booking || submittingReview) return;
    setSubmittingReview(true);
    try {
      const created = await submitProviderReview({
        providerId: booking.providerId,
        providerName: booking.providerName,
        bookingId: booking.id,
        rating,
        comment,
      });
      setExistingReview(created);
      setReviewModalVisible(false);
      setComment('');
      Alert.alert('Thank You', 'Your review has been submitted.');
    } catch (error) {
      Alert.alert(
        'Could Not Submit Review',
        error instanceof Error ? error.message : 'Unable to submit review.'
      );
    } finally {
      setSubmittingReview(false);
    }
  };

  return (
    <SafeAreaView style={styles.safeArea} edges={['top']}>
      <View style={styles.topBar}>
        <Pressable
          onPress={() => router.back()}
          hitSlop={8}
          style={styles.backButton}
          accessibilityRole="button"
          accessibilityLabel="Back to bookings"
        >
          <Ionicons name="arrow-back" size={22} color={Palette.charcoal} />
        </Pressable>
        <Text style={styles.topBarTitle}>Booking Details</Text>
      </View>

      {loading ? (
        <View style={styles.centerBox}>
          <ActivityIndicator size="large" color={Palette.primary} />
          <Text style={styles.mutedText}>Loading booking...</Text>
        </View>
      ) : errorMsg || !booking ? (
        <View style={styles.paddedBox}>
          <EmptyState
            iconName="alert-circle-outline"
            title="Booking Not Found"
            description={errorMsg || 'This booking record could not be loaded.'}
            actionLabel="Retry"
            onAction={loadDetail}
          />
        </View>
      ) : (
        <ScrollView
          contentContainerStyle={styles.scrollContent}
          showsVerticalScrollIndicator={false}
        >
          {justCreated ? (
            <View style={styles.confirmBanner}>
              <Ionicons
                name="checkmark-circle"
                size={20}
                color={Palette.success}
              />
              <Text style={styles.confirmText}>
                Booking request submitted! Your request is PENDING provider confirmation, and an on-device local reminder was scheduled if notification permissions allow.
              </Text>
            </View>
          ) : null}

          <View style={styles.card}>
            <View style={styles.statusHeader}>
              <Badge
                label={booking.status}
                tone={getBookingStatusBadgeTone(booking.status)}
              />
              <Text style={styles.bookingIdText}>ID: {booking.id}</Text>
            </View>

            <Text style={styles.providerName}>{booking.providerName}</Text>
            <Text style={styles.serviceName}>{booking.serviceName}</Text>

            {booking.status === 'PENDING' ? (
              <Text style={styles.statusNote}>
                Pending provider confirmation. PlayWithPet will never mark this confirmed until the provider or an authorized workflow confirms it.
              </Text>
            ) : booking.status === 'REJECTED' && booking.rejectionReason ? (
              <Text style={styles.rejectNote}>
                Reason: {booking.rejectionReason}
              </Text>
            ) : null}
          </View>

          <View style={styles.card}>
            <Text style={styles.sectionTitle}>Appointment Details</Text>
            <DetailRow
              icon="calendar-outline"
              label="Preferred Date"
              value={booking.requestedDate}
            />
            <DetailRow
              icon="time-outline"
              label="Preferred Time"
              value={booking.requestedTime}
            />
            <DetailRow
              icon="paw-outline"
              label="Pet"
              value={`${booking.petSummary.petName} • ${booking.petSummary.species}${
                booking.petSummary.breed ? ` (${booking.petSummary.breed})` : ''
              }`}
            />
            {booking.notes ? (
              <DetailRow
                icon="document-text-outline"
                label="Notes"
                value={booking.notes}
              />
            ) : null}
          </View>

          <View style={styles.infoNoteBox}>
            <Ionicons
              name="notifications-outline"
              size={18}
              color={Palette.info}
            />
            <Text style={styles.infoNoteText}>
              Local on-device reminders only. Cross-device push notifications require a dedicated backend.
            </Text>
          </View>

          <View style={styles.actionsCol}>
            <AppButton
              title="View Provider Profile"
              variant="outline"
              iconName="storefront-outline"
              onPress={() =>
                router.push({
                  pathname: '/service/[id]',
                  params: { id: booking.providerId },
                })
              }
              fullWidth
            />

            {canUserCancelBooking(booking.status) ? (
              <AppButton
                title={cancelling ? 'Cancelling...' : 'Cancel Booking Request'}
                variant="secondary"
                iconName="close-circle-outline"
                loading={cancelling}
                onPress={handleCancelBooking}
                fullWidth
              />
            ) : null}

            {booking.status === 'COMPLETED' && !existingReview ? (
              <AppButton
                title="Write Verified Review"
                iconName="star-outline"
                onPress={() => setReviewModalVisible(true)}
                fullWidth
              />
            ) : null}

            {existingReview ? (
              <View style={styles.card}>
                <Text style={styles.sectionTitle}>Your Review</Text>
                <Text style={styles.serviceName}>
                  {existingReview.rating}/5 Stars
                </Text>
                <Text style={styles.mutedText}>{existingReview.comment}</Text>
              </View>
            ) : null}
          </View>
        </ScrollView>
      )}

      <Modal
        visible={reviewModalVisible}
        transparent
        animationType="fade"
        onRequestClose={() => setReviewModalVisible(false)}
      >
        <View style={styles.modalBackdrop}>
          <View style={styles.modalCard}>
            <Text style={styles.sectionTitle}>Rate Your Experience</Text>
            <View style={styles.starsRow}>
              {[1, 2, 3, 4, 5].map((star) => (
                <Pressable
                  key={star}
                  onPress={() => setRating(star)}
                  hitSlop={6}
                  accessibilityLabel={`${star} stars`}
                >
                  <Ionicons
                    name={star <= rating ? 'star' : 'star-outline'}
                    size={30}
                    color="#E69B3A"
                  />
                </Pressable>
              ))}
            </View>
            <TextInput
              value={comment}
              onChangeText={setComment}
              placeholder="Share honest feedback about this visit..."
              placeholderTextColor={Palette.mutedText}
              multiline
              numberOfLines={4}
              style={styles.reviewInput}
            />
            <View style={styles.modalBtnRow}>
              <AppButton
                title="Cancel"
                variant="outline"
                compact
                onPress={() => setReviewModalVisible(false)}
                style={styles.modalBtn}
              />
              <AppButton
                title="Submit"
                compact
                loading={submittingReview}
                onPress={handleSubmitReview}
                style={styles.modalBtn}
              />
            </View>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

function DetailRow({
  icon,
  label,
  value,
}: {
  icon: React.ComponentProps<typeof Ionicons>['name'];
  label: string;
  value: string;
}) {
  return (
    <View style={styles.detailRow}>
      <Ionicons name={icon} size={17} color={Palette.primary} />
      <View style={styles.detailCol}>
        <Text style={styles.detailLabel}>{label}</Text>
        <Text style={styles.detailValue}>{value}</Text>
      </View>
    </View>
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
  topBarTitle: {
    ...Typography.sectionTitle,
    color: Palette.charcoal,
  },
  centerBox: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: Spacing.md,
  },
  paddedBox: {
    padding: Spacing.xl,
  },
  scrollContent: {
    paddingHorizontal: Spacing.xl,
    paddingBottom: Spacing.xxxl,
    gap: Spacing.lg,
  },
  confirmBanner: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: Spacing.sm,
    backgroundColor: Palette.successSoft,
    borderRadius: Radius.md,
    padding: Spacing.md,
  },
  confirmText: {
    ...Typography.caption,
    color: '#1F6E4E',
    flex: 1,
  },
  card: {
    backgroundColor: Palette.white,
    borderRadius: Radius.lg,
    borderWidth: 1,
    borderColor: Palette.border,
    padding: Spacing.lg,
    gap: Spacing.sm + 2,
    ...Shadows.card,
  },
  statusHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  bookingIdText: {
    ...Typography.micro,
    color: Palette.mutedText,
  },
  providerName: {
    ...Typography.screenTitle,
    fontSize: 20,
    color: Palette.charcoal,
  },
  serviceName: {
    ...Typography.bodyMedium,
    color: Palette.primaryDark,
  },
  statusNote: {
    ...Typography.caption,
    color: Palette.mutedText,
  },
  rejectNote: {
    ...Typography.caption,
    color: Palette.primaryDark,
  },
  sectionTitle: {
    ...Typography.cardTitle,
    color: Palette.charcoal,
  },
  detailRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: Spacing.sm + 2,
  },
  detailCol: {
    flex: 1,
  },
  detailLabel: {
    ...Typography.micro,
    color: Palette.mutedText,
  },
  detailValue: {
    ...Typography.body,
    color: Palette.charcoal,
  },
  infoNoteBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    backgroundColor: Palette.infoSoft,
    borderRadius: Radius.md,
    padding: Spacing.md,
  },
  infoNoteText: {
    ...Typography.caption,
    color: '#1E40AF',
    flex: 1,
  },
  actionsCol: {
    gap: Spacing.sm,
  },
  mutedText: {
    ...Typography.body,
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
  starsRow: {
    flexDirection: 'row',
    gap: Spacing.sm,
  },
  reviewInput: {
    borderWidth: 1,
    borderColor: Palette.borderStrong,
    borderRadius: Radius.md,
    padding: Spacing.md,
    minHeight: 96,
    textAlignVertical: 'top',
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
