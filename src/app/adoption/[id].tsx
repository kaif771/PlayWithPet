import { Ionicons } from '@expo/vector-icons';
import { Image } from 'expo-image';
import { useFocusEffect, useLocalSearchParams, useRouter } from 'expo-router';
import React, { useCallback, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { SafetyReportModal } from '@/components/adoption/SafetyReportModal';
import { AppButton } from '@/components/common/AppButton';
import { Badge } from '@/components/common/Badge';
import { EmptyState } from '@/components/common/EmptyState';
import { Palette } from '@/constants/colors';
import { Radius, Shadows, Spacing, Typography } from '@/constants/spacing';
import { useApp } from '@/context/AppContext';
import {
  getAdoptionListingById,
  initiateSafeInAppContact,
} from '@/services/adoptionService';
import { blockUser } from '@/services/communityProfileService';
import type { AdoptionListing } from '@/types/adoption';

export default function AdoptionListingDetailScreen() {
  const router = useRouter();
  const { firebaseUser } = useApp();
  const params = useLocalSearchParams<{ id?: string }>();
  const listingId = typeof params.id === 'string' ? params.id : '';

  const [listing, setListing] = useState<AdoptionListing | null>(null);
  const [loading, setLoading] = useState(true);
  const [contactBusy, setContactBusy] = useState(false);
  const [reportVisible, setReportVisible] = useState(false);

  const loadListing = useCallback(async () => {
    if (!listingId) {
      setLoading(false);
      return;
    }
    setLoading(true);
    try {
      const fetched = await getAdoptionListingById(listingId);
      setListing(fetched);
    } catch (error) {
      Alert.alert(
        'Load Failed',
        error instanceof Error ? error.message : 'Unable to load listing.'
      );
    } finally {
      setLoading(false);
    }
  }, [listingId]);

  useFocusEffect(
    useCallback(() => {
      loadListing();
    }, [loadListing])
  );

  const isOwner = Boolean(
    firebaseUser?.uid && listing?.ownerUid === firebaseUser.uid
  );

  const handleInAppContact = async () => {
    if (!listing || contactBusy) return;
    setContactBusy(true);
    try {
      const conv = await initiateSafeInAppContact({
        targetUid: listing.ownerUid,
        targetDisplayName:
          listing.isOrganization && listing.organizationName
            ? listing.organizationName
            : listing.ownerName,
        contextTitle: `Adoption: ${listing.petName}`,
      });
      router.push({
        pathname: '/community/messages/[id]',
        params: { id: conv.id },
      });
    } catch (error) {
      Alert.alert(
        'Contact Unavailable',
        error instanceof Error ? error.message : 'Unable to open chat.'
      );
    } finally {
      setContactBusy(false);
    }
  };

  const handleBlockOwner = () => {
    if (!listing) return;
    Alert.alert(
      `Block ${listing.ownerName}?`,
      'Listings from this account will be hidden from your adoption feed.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Block Account',
          style: 'destructive',
          onPress: async () => {
            await blockUser({
              blockedUid: listing.ownerUid,
              blockedDisplayName: listing.ownerName,
            });
            router.back();
          },
        },
      ]
    );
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
        <Text style={styles.topTitle} numberOfLines={1}>
          {listing?.petName || 'Adoption Profile'}
        </Text>
        {listing && !isOwner ? (
          <Pressable onPress={() => setReportVisible(true)} hitSlop={8}>
            <Ionicons name="flag-outline" size={20} color={Palette.mutedText} />
          </Pressable>
        ) : null}
      </View>

      {loading ? (
        <View style={styles.centerBox}>
          <ActivityIndicator size="large" color={Palette.primary} />
        </View>
      ) : !listing ? (
        <View style={styles.padded}>
          <EmptyState
            iconName="heart-dislike-outline"
            title="Listing Unavailable"
            description="This adoption listing could not be found or is no longer public."
            actionLabel="Back to Adoption"
            onAction={() => router.back()}
          />
        </View>
      ) : (
        <ScrollView contentContainerStyle={styles.scrollContent}>
          <View style={styles.heroCard}>
            {listing.externalImageUrl ? (
              <Image
                source={{ uri: listing.externalImageUrl }}
                style={styles.heroImage}
                contentFit="cover"
              />
            ) : null}
            <View style={styles.badgesRow}>
              <Badge label={listing.species} tone="primary" />
              <Badge
                label={listing.status}
                tone={listing.status === 'AVAILABLE' ? 'success' : 'accent'}
              />
              {listing.verificationStatus === 'VERIFIED' ? (
                <Badge label="Verified" tone="success" />
              ) : listing.verificationStatus === 'PENDING_VERIFICATION' ? (
                <Badge label="Pending Verification" tone="warning" />
              ) : (
                <Badge label="Unverified" tone="neutral" />
              )}
            </View>

            <Text style={styles.petName}>{listing.petName}</Text>
            <Text style={styles.subMeta}>
              {listing.breed} • {listing.ageLabel} • {listing.gender} •{' '}
              {listing.size} size
            </Text>
            <Text style={styles.locationLine}>
              Approximate location: {listing.areaLabel}
              {listing.city ? `, ${listing.city}` : ''}
            </Text>
            <Text style={styles.ownerLine}>
              Listed by{' '}
              {listing.isOrganization && listing.organizationName
                ? `${listing.organizationName} (${listing.ownerName})`
                : listing.ownerName}
            </Text>

            <Text style={styles.description}>{listing.description}</Text>

            {isOwner ? (
              <View style={styles.actionsRow}>
                <AppButton
                  title="Edit / Status"
                  variant="secondary"
                  iconName="create-outline"
                  onPress={() =>
                    router.push({
                      pathname: '/adoption/create',
                      params: { editId: listing.id },
                    })
                  }
                  style={{ flex: 1 }}
                />
                <AppButton
                  title={`Applications (${listing.applicationCount})`}
                  iconName="document-text-outline"
                  onPress={() =>
                    router.push({
                      pathname: '/adoption/applications',
                      params: { tab: 'received', listingId: listing.id },
                    })
                  }
                  style={{ flex: 1 }}
                />
              </View>
            ) : (
              <View style={styles.actionsRow}>
                {listing.status === 'AVAILABLE' ? (
                  <AppButton
                    title="Apply to Adopt"
                    iconName="heart-outline"
                    onPress={() =>
                      router.push({
                        pathname: '/adoption/apply/[id]',
                        params: { id: listing.id },
                      })
                    }
                    style={{ flex: 1 }}
                  />
                ) : null}
                <AppButton
                  title={contactBusy ? 'Opening...' : 'Message'}
                  variant="secondary"
                  iconName="chatbubble-outline"
                  loading={contactBusy}
                  onPress={handleInAppContact}
                  style={{ flex: 1 }}
                />
              </View>
            )}
          </View>

          <View style={styles.card}>
            <Text style={styles.sectionTitle}>Adoption Requirements</Text>
            <Text style={styles.bodyText}>{listing.adoptionRequirements}</Text>
            {listing.temperament ? (
              <Text style={styles.detailRow}>
                Temperament: {listing.temperament}
              </Text>
            ) : null}
            {listing.specialCareRequirements ? (
              <Text style={styles.detailRow}>
                Special care: {listing.specialCareRequirements}
              </Text>
            ) : null}
            {listing.sharedHealthSummary ? (
              <Text style={styles.detailRow}>
                Shared health notes: {listing.sharedHealthSummary}
              </Text>
            ) : null}
            {listing.vaccinationSummary ? (
              <Text style={styles.detailRow}>
                Vaccination status: {listing.vaccinationSummary}
              </Text>
            ) : null}
          </View>

          <View style={styles.safetyCard}>
            <View style={styles.safetyHeader}>
              <Ionicons
                name="shield-checkmark-outline"
                size={18}
                color="#9A5B0A"
              />
              <Text style={styles.safetyTitle}>Safe Handover Reminder</Text>
            </View>
            <Text style={styles.safetyBody}>
              PlayWithPet never verifies unreviewed listings automatically and never requests advance payments. Always meet in safe public places, review care documents in person, and report suspicious fee demands.
            </Text>
            {!isOwner ? (
              <View style={styles.safetyActions}>
                <Pressable onPress={() => setReportVisible(true)} hitSlop={8}>
                  <Text style={styles.safetyLink}>Report Listing</Text>
                </Pressable>
                <Pressable onPress={handleBlockOwner} hitSlop={8}>
                  <Text style={styles.safetyLink}>Block Owner</Text>
                </Pressable>
              </View>
            ) : null}
          </View>
        </ScrollView>
      )}

      <SafetyReportModal
        visible={reportVisible}
        targetType="adoption_listing"
        targetId={listing?.id ?? ''}
        targetOwnerUid={listing?.ownerUid ?? null}
        targetLabel="Adoption Listing"
        onClose={() => setReportVisible(false)}
      />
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
  centerBox: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  padded: { padding: Spacing.xl },
  scrollContent: {
    paddingHorizontal: Spacing.xl,
    paddingBottom: Spacing.xxxl,
    gap: Spacing.md,
  },
  heroCard: {
    backgroundColor: Palette.white,
    borderRadius: Radius.lg,
    borderWidth: 1,
    borderColor: Palette.border,
    padding: Spacing.lg,
    gap: Spacing.sm,
    ...Shadows.card,
  },
  heroImage: {
    width: '100%',
    height: 200,
    borderRadius: Radius.md,
    marginBottom: Spacing.xs,
  },
  badgesRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  petName: { ...Typography.screenTitle, color: Palette.charcoal },
  subMeta: { ...Typography.bodyMedium, color: Palette.secondaryText },
  locationLine: { ...Typography.caption, color: Palette.mutedText },
  ownerLine: { ...Typography.caption, color: Palette.info, fontWeight: '600' },
  description: { ...Typography.body, color: Palette.charcoal, marginTop: 4 },
  actionsRow: { flexDirection: 'row', gap: Spacing.sm, marginTop: Spacing.sm },
  card: {
    backgroundColor: Palette.white,
    borderRadius: Radius.lg,
    borderWidth: 1,
    borderColor: Palette.border,
    padding: Spacing.lg,
    gap: Spacing.xs + 2,
    ...Shadows.card,
  },
  sectionTitle: { ...Typography.cardTitle, color: Palette.charcoal },
  bodyText: { ...Typography.body, color: Palette.charcoal },
  detailRow: { ...Typography.body, color: Palette.secondaryText },
  safetyCard: {
    backgroundColor: Palette.warningSoft,
    borderRadius: Radius.lg,
    padding: Spacing.lg,
    gap: Spacing.xs + 2,
  },
  safetyHeader: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  safetyTitle: { ...Typography.bodyMedium, color: '#9A5B0A' },
  safetyBody: { ...Typography.caption, color: '#7D4A08', lineHeight: 18 },
  safetyActions: { flexDirection: 'row', gap: Spacing.lg, marginTop: 4 },
  safetyLink: {
    ...Typography.caption,
    color: Palette.primaryDark,
    fontWeight: '700',
  },
});
