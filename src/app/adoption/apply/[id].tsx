import { Ionicons } from '@expo/vector-icons';
import { useLocalSearchParams, useRouter } from 'expo-router';
import React, { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { AppButton } from '@/components/common/AppButton';
import { EmptyState } from '@/components/common/EmptyState';
import { Palette } from '@/constants/colors';
import { Radius, Shadows, Spacing, Typography } from '@/constants/spacing';
import {
  getAdoptionListingById,
  submitAdoptionApplication,
} from '@/services/adoptionService';
import type { AdoptionListing } from '@/types/adoption';

export default function SubmitAdoptionApplicationScreen() {
  const router = useRouter();
  const params = useLocalSearchParams<{ id?: string }>();
  const listingId = typeof params.id === 'string' ? params.id : '';

  const [listing, setListing] = useState<AdoptionListing | null>(null);
  const [loading, setLoading] = useState(true);

  const [experienceText, setExperienceText] = useState('');
  const [carePlanText, setCarePlanText] = useState('');
  const [householdSummary, setHouseholdSummary] = useState('');
  const [optionalContactNote, setOptionalContactNote] = useState('');
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (!listingId) {
      setLoading(false);
      return;
    }
    getAdoptionListingById(listingId)
      .then(setListing)
      .finally(() => setLoading(false));
  }, [listingId]);

  const handleSubmit = async () => {
    if (!listing) return;
    setSubmitting(true);
    try {
      await submitAdoptionApplication({
        listing,
        experienceText,
        carePlanText,
        householdSummary,
        optionalContactNote: optionalContactNote || null,
      });
      Alert.alert(
        'Application Submitted',
        `Your application for ${listing.petName} is now SUBMITTED. Note that approval does not complete adoption until handover is confirmed by the owner.`,
        [
          {
            text: 'View Applications',
            onPress: () =>
              router.replace({
                pathname: '/adoption/applications',
                params: { tab: 'mine' },
              }),
          },
        ]
      );
    } catch (error) {
      Alert.alert(
        'Cannot Submit Application',
        error instanceof Error ? error.message : 'Please check all fields.'
      );
    } finally {
      setSubmitting(false);
    }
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
        <Text style={styles.topTitle}>Adoption Application</Text>
      </View>

      {loading ? (
        <View style={styles.centerBox}>
          <ActivityIndicator size="large" color={Palette.primary} />
        </View>
      ) : !listing ? (
        <View style={styles.padded}>
          <EmptyState
            iconName="document-text-outline"
            title="Listing Unavailable"
            description="Could not load the pet listing for this application."
            actionLabel="Go Back"
            onAction={() => router.back()}
          />
        </View>
      ) : (
        <ScrollView
          contentContainerStyle={styles.scrollContent}
          keyboardShouldPersistTaps="handled"
        >
          <View style={styles.card}>
            <Text style={styles.sectionTitle}>
              Applying for {listing.petName} ({listing.species})
            </Text>
            <Text style={styles.helper}>
              Requirements: {listing.adoptionRequirements}
            </Text>
          </View>

          <View style={styles.card}>
            <Text style={styles.label}>Pet Care Experience *</Text>
            <TextInput
              value={experienceText}
              onChangeText={setExperienceText}
              placeholder="Tell the owner about past or current pets you have cared for..."
              multiline
              style={[styles.input, styles.multiline]}
            />

            <Text style={styles.label}>Daily Routine & Care Plan *</Text>
            <TextInput
              value={carePlanText}
              onChangeText={setCarePlanText}
              placeholder="How will you handle feeding, exercise, vet care, and supervision?"
              multiline
              style={[styles.input, styles.multiline]}
            />

            <Text style={styles.label}>Household Summary *</Text>
            <TextInput
              value={householdSummary}
              onChangeText={setHouseholdSummary}
              placeholder="e.g. Apartment with balcony net, 2 adults, no young kids"
              style={styles.input}
            />

            <Text style={styles.label}>Optional Preferred Contact Note</Text>
            <TextInput
              value={optionalContactNote}
              onChangeText={setOptionalContactNote}
              placeholder="Best hours for in-app chat (shared ONLY with listing owner)"
              style={styles.input}
            />
          </View>

          <View style={styles.privacyBanner}>
            <Ionicons name="lock-closed-outline" size={16} color={Palette.info} />
            <Text style={styles.privacyText}>
              Your application is private and readable only by you and the listing owner.
            </Text>
          </View>

          <AppButton
            title={submitting ? 'Submitting...' : 'Submit Application'}
            loading={submitting}
            onPress={handleSubmit}
            fullWidth
          />
        </ScrollView>
      )}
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
  card: {
    backgroundColor: Palette.white,
    borderRadius: Radius.lg,
    borderWidth: 1,
    borderColor: Palette.border,
    padding: Spacing.lg,
    gap: Spacing.sm,
    ...Shadows.card,
  },
  sectionTitle: { ...Typography.sectionTitle, color: Palette.charcoal },
  label: { ...Typography.bodyMedium, color: Palette.charcoal, marginTop: 4 },
  helper: { ...Typography.body, color: Palette.secondaryText },
  input: {
    borderWidth: 1,
    borderColor: Palette.borderStrong,
    borderRadius: Radius.md,
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.sm + 2,
    ...Typography.body,
    color: Palette.charcoal,
    backgroundColor: Palette.background,
  },
  multiline: { minHeight: 88, textAlignVertical: 'top' },
  privacyBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    backgroundColor: Palette.infoSoft,
    padding: Spacing.md,
    borderRadius: Radius.md,
  },
  privacyText: { ...Typography.caption, color: Palette.charcoal, flex: 1 },
});
