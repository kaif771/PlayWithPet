import { Ionicons } from '@expo/vector-icons';
import { Image } from 'expo-image';
import { useLocalSearchParams, useRouter } from 'expo-router';
import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Linking,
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
import { useApp } from '@/context/AppContext';
import { getInitialLocationState } from '@/services/locationService';
import { recordRecentlyViewedProviderId } from '@/services/recentProvidersStorage';
import { listMyServiceBookings } from '@/services/serviceBookingRepository';
import {
  buildDirectionsUrl,
  calculateDistanceKm,
  calculateReviewSummaryFromReviews,
  formatDistanceLabel,
  formatPhoneForDialer,
  getServiceCategoryDefinition,
} from '@/services/serviceDiscoveryCore';
import { firestoreServiceProviderRepository } from '@/services/serviceProviderRepository';
import {
  deleteProviderReview,
  submitProviderReview,
  updateProviderReview,
} from '@/services/serviceReviewRepository';
import type {
  ServiceBookingRequest,
  ServiceProvider,
  ServiceProviderReview,
} from '@/types';

export default function ServiceProviderDetailScreen() {
  const router = useRouter();
  const { firebaseUser } = useApp();
  const params = useLocalSearchParams<{ id?: string; lat?: string; lon?: string }>();
  const providerId = typeof params.id === 'string' ? params.id : '';

  const [provider, setProvider] = useState<ServiceProvider | null>(null);
  const [reviews, setReviews] = useState<ServiceProviderReview[]>([]);
  const [myBookings, setMyBookings] = useState<ServiceBookingRequest[]>([]);
  const [loading, setLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const [reviewModalVisible, setReviewModalVisible] = useState(false);
  const [editingReview, setEditingReview] =
    useState<ServiceProviderReview | null>(null);
  const [reviewRating, setReviewRating] = useState(5);
  const [reviewComment, setReviewComment] = useState('');
  const [submittingReview, setSubmittingReview] = useState(false);

  const userCoords = useMemo(() => {
    const lat = params.lat ? Number(params.lat) : NaN;
    const lon = params.lon ? Number(params.lon) : NaN;
    if (Number.isFinite(lat) && Number.isFinite(lon)) {
      return { latitude: lat, longitude: lon };
    }
    return null;
  }, [params.lat, params.lon]);

  const loadProvider = useCallback(async () => {
    if (!providerId) {
      setLoading(false);
      setErrorMessage('Invalid service provider reference.');
      return;
    }

    setLoading(true);
    setErrorMessage(null);
    try {
      await getInitialLocationState();
      const [fetchedProvider, fetchedReviews, fetchedBookings] = await Promise.all([
        firestoreServiceProviderRepository.getProviderById(providerId),
        firestoreServiceProviderRepository.listProviderReviews(providerId),
        firebaseUser?.uid ? listMyServiceBookings().catch(() => []) : Promise.resolve([]),
      ]);

      if (fetchedProvider) {
        const distanceKm = calculateDistanceKm(
          userCoords,
          fetchedProvider.location
        );
        setProvider({ ...fetchedProvider, distanceKm });
        await recordRecentlyViewedProviderId(fetchedProvider.id);
      } else {
        setProvider(null);
      }
      setReviews(fetchedReviews);
      setMyBookings(fetchedBookings);
    } catch (error) {
      setErrorMessage(
        error instanceof Error
          ? error.message
          : 'Could not load provider details right now.'
      );
    } finally {
      setLoading(false);
    }
  }, [firebaseUser?.uid, providerId, userCoords]);

  useEffect(() => {
    loadProvider();
  }, [loadProvider]);

  const dialerUrl = useMemo(
    () => formatPhoneForDialer(provider?.phone),
    [provider?.phone]
  );
  const directionsUrl = useMemo(
    () => buildDirectionsUrl(provider?.location),
    [provider?.location]
  );

  const handleCall = async () => {
    if (!dialerUrl) return;
    try {
      await Linking.openURL(dialerUrl);
    } catch {
      Alert.alert('Unable to Call', 'Could not open your phone dialer.');
    }
  };

  const handleDirections = async () => {
    if (!directionsUrl) return;
    try {
      await Linking.openURL(directionsUrl);
    } catch {
      Alert.alert(
        'Unable to Open Maps',
        'Could not launch a maps app for directions.'
      );
    }
  };

  const effectiveReviewSummary = useMemo(
    () => calculateReviewSummaryFromReviews(reviews) ?? provider?.reviewSummary ?? null,
    [reviews, provider?.reviewSummary]
  );

  const eligibleBookingForReview = useMemo(() => {
    const reviewedBookingIds = new Set(
      reviews.map((item) => item.bookingId).filter(Boolean)
    );
    return (
      myBookings.find(
        (booking) =>
          booking.providerId === providerId &&
          booking.status === 'COMPLETED' &&
          !reviewedBookingIds.has(booking.id)
      ) ?? null
    );
  }, [myBookings, providerId, reviews]);

  const openNewReviewModal = () => {
    setEditingReview(null);
    setReviewRating(5);
    setReviewComment('');
    setReviewModalVisible(true);
  };

  const openEditReviewModal = (review: ServiceProviderReview) => {
    setEditingReview(review);
    setReviewRating(review.rating);
    setReviewComment(review.comment);
    setReviewModalVisible(true);
  };

  const handleSaveReview = async () => {
    if (!provider) return;
    setSubmittingReview(true);
    try {
      if (editingReview) {
        await updateProviderReview(editingReview.id, {
          rating: reviewRating,
          comment: reviewComment,
        });
      } else if (eligibleBookingForReview) {
        await submitProviderReview({
          providerId: provider.id,
          providerName: provider.name,
          bookingId: eligibleBookingForReview.id,
          rating: reviewRating,
          comment: reviewComment,
        });
      } else {
        Alert.alert(
          'Eligible Booking Required',
          'Reviews require a completed appointment booking with this provider.'
        );
        setSubmittingReview(false);
        return;
      }
      setReviewModalVisible(false);
      await loadProvider();
    } catch (error) {
      Alert.alert(
        'Could Not Save Review',
        error instanceof Error ? error.message : 'Please try again.'
      );
    } finally {
      setSubmittingReview(false);
    }
  };

  const handleDeleteReview = (review: ServiceProviderReview) => {
    Alert.alert(
      'Delete Review',
      'Are you sure you want to remove your review?',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: async () => {
            try {
              await deleteProviderReview(review.id);
              await loadProvider();
            } catch (error) {
              Alert.alert(
                'Delete Failed',
                error instanceof Error ? error.message : 'Please try again.'
              );
            }
          },
        },
      ]
    );
  };

  const handleBookAppointment = () => {
    if (!provider) return;
    router.push({
      pathname: '/service/book/[id]',
      params: { id: provider.id },
    });
  };

  const categoryDef = provider
    ? getServiceCategoryDefinition(provider.categoryId)
    : null;
  const distanceLabel = provider
    ? formatDistanceLabel(provider.distanceKm)
    : null;
  const locationLine = provider
    ? provider.location.address ||
      [provider.location.areaLabel, provider.location.city]
        .filter(Boolean)
        .join(', ') ||
      null
    : null;

  return (
    <SafeAreaView style={styles.safeArea} edges={['top']}>
      <View style={styles.topBar}>
        <Pressable
          onPress={() => router.back()}
          hitSlop={8}
          style={styles.backButton}
          accessibilityRole="button"
          accessibilityLabel="Back to Pet Services"
        >
          <Ionicons name="arrow-back" size={22} color={Palette.charcoal} />
        </Pressable>
        <Text style={styles.topBarTitle} numberOfLines={1}>
          Provider Details
        </Text>
      </View>

      {loading ? (
        <View style={styles.centerBox}>
          <ActivityIndicator size="large" color={Palette.primary} />
          <Text style={styles.loadingText}>Loading provider details...</Text>
        </View>
      ) : errorMessage ? (
        <View style={styles.paddedContainer}>
          <EmptyState
            iconName="cloud-offline-outline"
            title="Unable to Load Provider"
            description={errorMessage}
            actionLabel="Retry"
            onAction={loadProvider}
          />
        </View>
      ) : !provider ? (
        <View style={styles.paddedContainer}>
          <EmptyState
            iconName="search-outline"
            title="Provider Not Available"
            description="This service provider could not be found or is no longer active."
            actionLabel="Back to Services"
            onAction={() => router.back()}
          />
        </View>
      ) : (
        <ScrollView
          contentContainerStyle={styles.scrollContent}
          showsVerticalScrollIndicator={false}
        >
          <View style={styles.heroCard}>
            <View style={styles.heroTopRow}>
              {provider.profileImageUrl ? (
                <Image
                  source={{ uri: provider.profileImageUrl }}
                  style={styles.heroImage}
                  contentFit="cover"
                />
              ) : (
                <View
                  style={[
                    styles.heroIconBox,
                    { backgroundColor: categoryDef?.softBg ?? Palette.primarySoft },
                  ]}
                >
                  <Ionicons
                    name={categoryDef?.iconName ?? 'medkit-outline'}
                    size={28}
                    color={categoryDef?.accentColor ?? Palette.primary}
                  />
                </View>
              )}

              <View style={styles.heroTextCol}>
                <View style={styles.badgesWrap}>
                  <Badge label={provider.categoryLabel} tone="primary" />
                  {provider.verificationStatus === 'VERIFIED' ? (
                    <Badge label="Verified" tone="success" />
                  ) : null}
                  {provider.featured ? (
                    <Badge label="Featured" tone="accent" />
                  ) : null}
                  {distanceLabel ? (
                    <Badge label={distanceLabel} tone="info" />
                  ) : null}
                </View>
                <Text style={styles.providerName}>{provider.name}</Text>

                {effectiveReviewSummary &&
                effectiveReviewSummary.reviewCount > 0 ? (
                  <View style={styles.ratingRow}>
                    <Ionicons name="star" size={16} color={Palette.primary} />
                    <Text style={styles.ratingValue}>
                      {effectiveReviewSummary.averageRating.toFixed(1)}
                    </Text>
                    <Text style={styles.reviewCountText}>
                      ({effectiveReviewSummary.reviewCount} verified{' '}
                      {effectiveReviewSummary.reviewCount === 1
                        ? 'review'
                        : 'reviews'}
                      )
                    </Text>
                  </View>
                ) : null}
              </View>
            </View>

            <Text style={styles.descriptionText}>
              {provider.description ||
                'No business description has been published for this provider yet.'}
            </Text>

            <View style={styles.actionRow}>
              {provider.bookingEnabled ? (
                <AppButton
                  title="Book Appointment"
                  iconName="calendar-outline"
                  onPress={handleBookAppointment}
                  style={styles.actionBtn}
                />
              ) : null}
              {dialerUrl ? (
                <AppButton
                  title="Call"
                  variant={provider.bookingEnabled ? 'secondary' : 'primary'}
                  iconName="call-outline"
                  onPress={handleCall}
                  style={styles.actionBtn}
                />
              ) : null}
              {directionsUrl ? (
                <AppButton
                  title="Directions"
                  variant="outline"
                  iconName="navigate-outline"
                  onPress={handleDirections}
                  style={styles.actionBtn}
                />
              ) : null}
            </View>
            {!provider.bookingEnabled ? (
              <Text style={styles.mutedText}>
                Online booking is not configured for this provider. Use Call above to schedule directly.
              </Text>
            ) : null}
          </View>

          <View style={styles.card}>
            <Text style={styles.sectionTitle}>Location & Contact</Text>

            <View style={styles.infoRow}>
              <Ionicons name="location-outline" size={18} color={Palette.primary} />
              <Text style={styles.infoText}>
                {locationLine || 'Address or service area not provided'}
              </Text>
            </View>

            {provider.openingHours ? (
              <View style={styles.infoRow}>
                <Ionicons name="time-outline" size={18} color={Palette.primary} />
                <Text style={styles.infoText}>{provider.openingHours}</Text>
              </View>
            ) : null}

            {provider.phone ? (
              <View style={styles.infoRow}>
                <Ionicons name="call-outline" size={18} color={Palette.primary} />
                <Text style={styles.infoText}>{provider.phone}</Text>
              </View>
            ) : null}

            {provider.email ? (
              <View style={styles.infoRow}>
                <Ionicons name="mail-outline" size={18} color={Palette.primary} />
                <Text style={styles.infoText}>{provider.email}</Text>
              </View>
            ) : null}

            {provider.website ? (
              <View style={styles.infoRow}>
                <Ionicons name="globe-outline" size={18} color={Palette.primary} />
                <Text style={styles.infoText}>{provider.website}</Text>
              </View>
            ) : null}
          </View>

          <View style={styles.card}>
            <Text style={styles.sectionTitle}>Available Services</Text>
            {provider.servicesOffered.length === 0 ? (
              <Text style={styles.mutedText}>
                Specific service items have not been listed yet.
              </Text>
            ) : (
              <View style={styles.servicesWrap}>
                {provider.servicesOffered.map((serviceName) => (
                  <View key={serviceName} style={styles.serviceChip}>
                    <Ionicons
                      name="checkmark-circle"
                      size={15}
                      color={Palette.success}
                    />
                    <Text style={styles.serviceChipText}>{serviceName}</Text>
                  </View>
                ))}
              </View>
            )}
          </View>

          <View style={styles.card}>
            <View style={styles.reviewsSectionHeader}>
              <Text style={styles.sectionTitle}>Verified Reviews</Text>
              {eligibleBookingForReview ? (
                <AppButton
                  title="Write Review"
                  compact
                  variant="secondary"
                  iconName="star-outline"
                  onPress={openNewReviewModal}
                />
              ) : null}
            </View>
            {!eligibleBookingForReview ? (
              <Text style={styles.reviewEligibilityHint}>
                Reviews are unlocked after completing a booked appointment with this provider.
              </Text>
            ) : null}
            {reviews.length === 0 ? (
              <Text style={styles.mutedText}>
                No verified user reviews have been submitted for this provider yet.
              </Text>
            ) : (
              <View style={styles.reviewsList}>
                {reviews.map((review) => {
                  const isOwn =
                    Boolean(firebaseUser?.uid) &&
                    review.authorUid === firebaseUser?.uid;
                  return (
                    <View key={review.id} style={styles.reviewItem}>
                      <View style={styles.reviewHeader}>
                        <Text style={styles.reviewAuthor}>{review.authorName}</Text>
                        <View style={styles.ratingPill}>
                          <Ionicons name="star" size={12} color={Palette.primary} />
                          <Text style={styles.ratingPillText}>
                            {review.rating.toFixed(1)}
                          </Text>
                        </View>
                      </View>
                      <Text style={styles.reviewComment}>{review.comment}</Text>
                      {isOwn ? (
                        <View style={styles.ownReviewActions}>
                          <Pressable
                            onPress={() => openEditReviewModal(review)}
                            hitSlop={8}
                            accessibilityRole="button"
                          >
                            <Text style={styles.reviewActionEdit}>Edit</Text>
                          </Pressable>
                          <Pressable
                            onPress={() => handleDeleteReview(review)}
                            hitSlop={8}
                            accessibilityRole="button"
                          >
                            <Text style={styles.reviewActionDelete}>Delete</Text>
                          </Pressable>
                        </View>
                      ) : null}
                    </View>
                  );
                })}
              </View>
            )}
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
            <Text style={styles.sectionTitle}>
              {editingReview ? 'Edit Your Review' : 'Rate & Review Provider'}
            </Text>
            <View style={styles.starsPickerRow}>
              {[1, 2, 3, 4, 5].map((star) => (
                <Pressable
                  key={star}
                  onPress={() => setReviewRating(star)}
                  hitSlop={8}
                  accessibilityRole="button"
                  accessibilityLabel={`Rate ${star} stars`}
                >
                  <Ionicons
                    name={star <= reviewRating ? 'star' : 'star-outline'}
                    size={28}
                    color={star <= reviewRating ? Palette.primary : Palette.mutedText}
                  />
                </Pressable>
              ))}
            </View>
            <TextInput
              value={reviewComment}
              onChangeText={setReviewComment}
              placeholder="Share honest feedback about your pet's visit..."
              placeholderTextColor={Palette.mutedText}
              multiline
              maxLength={800}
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
                title={submittingReview ? 'Saving...' : 'Submit'}
                compact
                loading={submittingReview}
                onPress={handleSaveReview}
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
    flex: 1,
  },
  centerBox: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: Spacing.md,
    padding: Spacing.xl,
  },
  loadingText: {
    ...Typography.body,
    color: Palette.mutedText,
  },
  paddedContainer: {
    padding: Spacing.xl,
  },
  scrollContent: {
    paddingHorizontal: Spacing.xl,
    paddingBottom: Spacing.xxxl,
    gap: Spacing.lg,
  },
  heroCard: {
    backgroundColor: Palette.white,
    borderRadius: Radius.lg,
    borderWidth: 1,
    borderColor: Palette.border,
    padding: Spacing.lg,
    gap: Spacing.md,
    ...Shadows.card,
  },
  heroTopRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: Spacing.md,
  },
  heroImage: {
    width: 68,
    height: 68,
    borderRadius: Radius.md,
    backgroundColor: Palette.background,
  },
  heroIconBox: {
    width: 68,
    height: 68,
    borderRadius: Radius.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
  heroTextCol: {
    flex: 1,
    gap: Spacing.xs + 2,
  },
  badgesWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Spacing.xs + 2,
  },
  providerName: {
    ...Typography.screenTitle,
    fontSize: 21,
    color: Palette.charcoal,
  },
  ratingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  ratingValue: {
    ...Typography.bodyMedium,
    color: Palette.charcoal,
  },
  reviewCountText: {
    ...Typography.caption,
    color: Palette.mutedText,
  },
  descriptionText: {
    ...Typography.body,
    color: Palette.secondaryText,
    lineHeight: 22,
  },
  actionRow: {
    flexDirection: 'row',
    gap: Spacing.sm + 2,
  },
  actionBtn: {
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
  sectionTitle: {
    ...Typography.cardTitle,
    color: Palette.charcoal,
  },
  infoRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm + 2,
  },
  infoText: {
    ...Typography.body,
    color: Palette.charcoal,
    flex: 1,
  },
  mutedText: {
    ...Typography.body,
    color: Palette.mutedText,
  },
  servicesWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Spacing.sm,
  },
  serviceChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: Palette.successSoft,
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.xs + 3,
    borderRadius: Radius.pill,
  },
  serviceChipText: {
    ...Typography.caption,
    color: '#1F6E4E',
    fontWeight: '600',
  },
  reviewsList: {
    gap: Spacing.md,
  },
  reviewItem: {
    backgroundColor: Palette.background,
    borderRadius: Radius.md,
    padding: Spacing.md,
    gap: Spacing.xs,
  },
  reviewHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  reviewAuthor: {
    ...Typography.bodyMedium,
    color: Palette.charcoal,
  },
  ratingPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    backgroundColor: Palette.warningSoft,
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: Radius.pill,
  },
  ratingPillText: {
    ...Typography.micro,
    color: '#9A5B0A',
  },
  reviewComment: {
    ...Typography.body,
    color: Palette.secondaryText,
  },
  reviewsSectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: Spacing.sm,
  },
  reviewEligibilityHint: {
    ...Typography.caption,
    color: Palette.mutedText,
  },
  ownReviewActions: {
    flexDirection: 'row',
    gap: Spacing.md,
    marginTop: Spacing.xs,
  },
  reviewActionEdit: {
    ...Typography.caption,
    color: Palette.info,
    fontWeight: '700',
  },
  reviewActionDelete: {
    ...Typography.caption,
    color: Palette.primaryDark,
    fontWeight: '700',
  },
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(20, 22, 26, 0.48)',
    justifyContent: 'center',
    padding: Spacing.xl,
  },
  modalCard: {
    backgroundColor: Palette.white,
    borderRadius: Radius.lg,
    padding: Spacing.lg,
    gap: Spacing.md,
    ...Shadows.card,
  },
  starsPickerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: Spacing.md,
    paddingVertical: Spacing.xs,
  },
  reviewInput: {
    borderWidth: 1,
    borderColor: Palette.borderStrong,
    borderRadius: Radius.md,
    padding: Spacing.md,
    minHeight: 100,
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
