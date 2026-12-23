import { Ionicons } from '@expo/vector-icons';
import { Image } from 'expo-image';
import { useLocalSearchParams, useRouter } from 'expo-router';
import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Linking,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { AppButton } from '@/components/common/AppButton';
import { Badge } from '@/components/common/Badge';
import { EmptyState } from '@/components/common/EmptyState';
import { Palette } from '@/constants/colors';
import { Radius, Shadows, Spacing, Typography } from '@/constants/spacing';
import { getInitialLocationState } from '@/services/locationService';
import { recordRecentlyViewedProviderId } from '@/services/recentProvidersStorage';
import {
  buildDirectionsUrl,
  calculateDistanceKm,
  formatDistanceLabel,
  formatPhoneForDialer,
  getServiceCategoryDefinition,
} from '@/services/serviceDiscoveryCore';
import { firestoreServiceProviderRepository } from '@/services/serviceProviderRepository';
import type { ServiceProvider, ServiceProviderReview } from '@/types';

export default function ServiceProviderDetailScreen() {
  const router = useRouter();
  const params = useLocalSearchParams<{ id?: string; lat?: string; lon?: string }>();
  const providerId = typeof params.id === 'string' ? params.id : '';

  const [provider, setProvider] = useState<ServiceProvider | null>(null);
  const [reviews, setReviews] = useState<ServiceProviderReview[]>([]);
  const [loading, setLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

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
      const [fetchedProvider, fetchedReviews] = await Promise.all([
        firestoreServiceProviderRepository.getProviderById(providerId),
        firestoreServiceProviderRepository.listProviderReviews(providerId),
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
    } catch (error) {
      setErrorMessage(
        error instanceof Error
          ? error.message
          : 'Could not load provider details right now.'
      );
    } finally {
      setLoading(false);
    }
  }, [providerId, userCoords]);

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
                  {provider.featured ? (
                    <Badge label="Featured" tone="accent" />
                  ) : null}
                  {distanceLabel ? (
                    <Badge label={distanceLabel} tone="info" />
                  ) : null}
                </View>
                <Text style={styles.providerName}>{provider.name}</Text>

                {provider.reviewSummary &&
                provider.reviewSummary.reviewCount > 0 ? (
                  <View style={styles.ratingRow}>
                    <Ionicons name="star" size={16} color="#E69B3A" />
                    <Text style={styles.ratingValue}>
                      {provider.reviewSummary.averageRating.toFixed(1)}
                    </Text>
                    <Text style={styles.reviewCountText}>
                      ({provider.reviewSummary.reviewCount} verified{' '}
                      {provider.reviewSummary.reviewCount === 1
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
              {dialerUrl ? (
                <AppButton
                  title="Call"
                  iconName="call-outline"
                  onPress={handleCall}
                  style={styles.actionBtn}
                />
              ) : null}
              {directionsUrl ? (
                <AppButton
                  title="Directions"
                  variant="secondary"
                  iconName="navigate-outline"
                  onPress={handleDirections}
                  style={styles.actionBtn}
                />
              ) : null}
            </View>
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
            <Text style={styles.sectionTitle}>Reviews</Text>
            {reviews.length === 0 ? (
              <Text style={styles.mutedText}>
                No verified user reviews have been submitted for this provider yet.
              </Text>
            ) : (
              <View style={styles.reviewsList}>
                {reviews.map((review) => (
                  <View key={review.id} style={styles.reviewItem}>
                    <View style={styles.reviewHeader}>
                      <Text style={styles.reviewAuthor}>{review.authorName}</Text>
                      <View style={styles.ratingPill}>
                        <Ionicons name="star" size={12} color="#E69B3A" />
                        <Text style={styles.ratingPillText}>
                          {review.rating.toFixed(1)}
                        </Text>
                      </View>
                    </View>
                    <Text style={styles.reviewComment}>{review.comment}</Text>
                  </View>
                ))}
              </View>
            )}
          </View>
        </ScrollView>
      )}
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
});
