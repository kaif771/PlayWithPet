import { Ionicons } from '@expo/vector-icons';
import { useLocalSearchParams, useRouter } from 'expo-router';
import React, { useState } from 'react';
import {
  Alert,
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
import { PetAvatar } from '@/components/common/PetAvatar';
import { PetFormModal, PetFormValues } from '@/components/modals/PetFormModal';
import { Palette } from '@/constants/colors';
import { Radius, Shadows, Spacing, Typography } from '@/constants/spacing';
import { useApp } from '@/context/AppContext';

export default function PetProfileScreen() {
  const router = useRouter();
  const params = useLocalSearchParams<{ id?: string }>();
  const petId = Array.isArray(params.id) ? params.id[0] : params.id;

  const { pets, updatePet, deletePet } = useApp();
  const [showEditModal, setShowEditModal] = useState(false);

  const pet = pets.find((p) => p.id === petId) ?? null;

  const handleBack = () => {
    if (router.canGoBack()) {
      router.back();
    } else {
      router.replace('/(tabs)/pets');
    }
  };

  const handleEditSubmit = (values: PetFormValues) => {
    if (!pet) return;
    updatePet(pet.id, values);
  };

  const handleRemovePet = () => {
    if (!pet) return;
    Alert.alert(
      `Remove ${pet.name}?`,
      'This removes the sample/local pet profile from your current session.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Remove',
          style: 'destructive',
          onPress: () => {
            deletePet(pet.id);
            handleBack();
          },
        },
      ]
    );
  };

  if (!pet) {
    return (
      <SafeAreaView style={styles.safeArea}>
        <View style={styles.topBar}>
          <Pressable onPress={handleBack} style={styles.iconBtn}>
            <Ionicons name="arrow-back" size={22} color={Palette.charcoal} />
          </Pressable>
          <Text style={styles.topTitle}>Pet Profile</Text>
          <View style={styles.spacer42} />
        </View>
        <View style={styles.notFoundWrap}>
          <EmptyState
            iconName="paw-outline"
            title="Pet Profile Not Found"
            description="This pet profile may have been removed."
            actionLabel="Back to My Pets"
            onAction={() => router.replace('/(tabs)/pets')}
          />
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.safeArea} edges={['top']}>
      <View style={styles.topBar}>
        <Pressable
          onPress={handleBack}
          accessibilityRole="button"
          accessibilityLabel="Go back"
          style={styles.iconBtn}
        >
          <Ionicons name="arrow-back" size={22} color={Palette.charcoal} />
        </Pressable>
        <Text style={styles.topTitle}>{pet.name}&apos;s Profile</Text>
        <AppButton
          title="Edit Profile"
          compact
          variant="secondary"
          onPress={() => setShowEditModal(true)}
        />
      </View>

      <ScrollView
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.sampleNotice}>
          <Ionicons name="sparkles-outline" size={16} color={Palette.info} />
          <Text style={styles.sampleNoticeText}>
            Sample pet care record for Phase 1 demonstration.
          </Text>
        </View>

        {/* Hero Summary Card */}
        <View style={styles.heroCard}>
          <PetAvatar
            name={pet.name}
            type={pet.type}
            paletteIndex={pet.avatarIndex}
            size={84}
            showInitialBadge
          />
          <Text style={styles.petName}>{pet.name}</Text>
          <Text style={styles.petBreed}>
            {pet.breed} • {pet.type}
          </Text>

          <View style={styles.statsRow}>
            <View style={styles.statBox}>
              <Text style={styles.statLabel}>Age</Text>
              <Text style={styles.statValue}>{pet.age}</Text>
            </View>
            <View style={styles.statDivider} />
            <View style={styles.statBox}>
              <Text style={styles.statLabel}>Gender</Text>
              <Text style={styles.statValue}>{pet.gender}</Text>
            </View>
            <View style={styles.statDivider} />
            <View style={styles.statBox}>
              <Text style={styles.statLabel}>Weight</Text>
              <Text style={styles.statValue}>{pet.weight}</Text>
            </View>
          </View>
        </View>

        {/* Health Summary */}
        <View style={styles.sectionCard}>
          <View style={styles.cardHeader}>
            <Ionicons name="heart-outline" size={20} color={Palette.primary} />
            <Text style={styles.cardTitle}>Health Summary</Text>
          </View>
          <Text style={styles.bodyText}>{pet.healthSummary}</Text>
        </View>

        {/* Vaccination Status */}
        <View style={styles.sectionCard}>
          <View style={styles.cardHeader}>
            <Ionicons
              name="shield-checkmark-outline"
              size={20}
              color={Palette.success}
            />
            <Text style={styles.cardTitle}>Vaccination Status</Text>
          </View>
          <View style={styles.itemList}>
            {pet.vaccinations.map((vac) => (
              <View key={vac.id} style={styles.recordRow}>
                <View style={styles.recordMain}>
                  <Text style={styles.recordTitle}>{vac.name}</Text>
                  <Text style={styles.recordMeta}>
                    Last: {vac.lastDate} • Next: {vac.nextDue}
                  </Text>
                </View>
                <Badge
                  label={vac.status}
                  tone={
                    vac.status === 'Up to Date'
                      ? 'success'
                      : vac.status === 'Due Soon'
                        ? 'warning'
                        : 'info'
                  }
                />
              </View>
            ))}
          </View>
        </View>

        {/* Medical History Preview */}
        <View style={styles.sectionCard}>
          <View style={styles.cardHeader}>
            <Ionicons name="medkit-outline" size={20} color={Palette.info} />
            <Text style={styles.cardTitle}>Medical History Preview</Text>
          </View>
          {pet.medicalHistory.length === 0 ? (
            <Text style={styles.mutedNote}>
              No sample clinic visits recorded yet for {pet.name}.
            </Text>
          ) : (
            <View style={styles.itemList}>
              {pet.medicalHistory.map((item) => (
                <View key={item.id} style={styles.historyBlock}>
                  <View style={styles.historyTop}>
                    <Text style={styles.recordTitle}>{item.title}</Text>
                    <Text style={styles.historyDate}>{item.date}</Text>
                  </View>
                  <Text style={styles.clinicText}>{item.clinic}</Text>
                  <Text style={styles.bodyText}>{item.notes}</Text>
                </View>
              ))}
            </View>
          )}
        </View>

        {/* Dietary Notes */}
        <View style={styles.sectionCard}>
          <View style={styles.cardHeader}>
            <Ionicons
              name="restaurant-outline"
              size={20}
              color="#D97724"
            />
            <Text style={styles.cardTitle}>Dietary Notes</Text>
          </View>
          <Text style={styles.bodyText}>{pet.dietaryNotes}</Text>
        </View>

        {/* Medication Reminders */}
        <View style={styles.sectionCard}>
          <View style={styles.cardHeader}>
            <Ionicons
              name="alarm-outline"
              size={20}
              color={Palette.primary}
            />
            <Text style={styles.cardTitle}>Medication Reminders</Text>
          </View>
          {pet.medications.length === 0 ? (
            <Text style={styles.mutedNote}>
              No active medication reminders for {pet.name}.
            </Text>
          ) : (
            <View style={styles.itemList}>
              {pet.medications.map((med) => (
                <View key={med.id} style={styles.recordRow}>
                  <View style={styles.recordMain}>
                    <Text style={styles.recordTitle}>{med.name}</Text>
                    <Text style={styles.recordMeta}>
                      {med.dosage} • {med.schedule}
                    </Text>
                  </View>
                  <Badge label={med.nextDue} tone="accent" />
                </View>
              ))}
            </View>
          )}
        </View>

        <AppButton
          title={`Remove ${pet.name}`}
          variant="outline"
          iconName="trash-outline"
          onPress={handleRemovePet}
          fullWidth
          style={styles.removeBtn}
        />
      </ScrollView>

      <PetFormModal
        visible={showEditModal}
        initialPet={pet}
        onClose={() => setShowEditModal(false)}
        onSubmit={handleEditSubmit}
      />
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
    justifyContent: 'space-between',
    paddingHorizontal: Spacing.xl,
    paddingVertical: Spacing.md,
    backgroundColor: Palette.background,
  },
  iconBtn: {
    width: 42,
    height: 42,
    borderRadius: Radius.md,
    backgroundColor: Palette.white,
    borderWidth: 1,
    borderColor: Palette.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  spacer42: {
    width: 42,
  },
  topTitle: {
    ...Typography.cardTitle,
    color: Palette.charcoal,
  },
  notFoundWrap: {
    flex: 1,
    justifyContent: 'center',
    padding: Spacing.xl,
  },
  scrollContent: {
    paddingHorizontal: Spacing.xl,
    paddingBottom: Spacing.xxxl,
    gap: Spacing.md + 2,
  },
  sampleNotice: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    backgroundColor: Palette.infoSoft,
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.sm + 2,
    borderRadius: Radius.md,
  },
  sampleNoticeText: {
    ...Typography.caption,
    color: '#1E40AF',
    flex: 1,
  },
  heroCard: {
    backgroundColor: Palette.white,
    borderRadius: Radius.lg,
    padding: Spacing.xl,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: Palette.border,
    ...Shadows.card,
  },
  petName: {
    ...Typography.screenTitle,
    color: Palette.charcoal,
    marginTop: Spacing.md,
  },
  petBreed: {
    ...Typography.body,
    color: Palette.mutedText,
    marginTop: 2,
  },
  statsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'stretch',
    marginTop: Spacing.lg,
    paddingTop: Spacing.lg,
    borderTopWidth: 1,
    borderTopColor: Palette.border,
  },
  statBox: {
    flex: 1,
    alignItems: 'center',
  },
  statLabel: {
    ...Typography.caption,
    color: Palette.mutedText,
  },
  statValue: {
    ...Typography.bodyMedium,
    color: Palette.charcoal,
    marginTop: 3,
  },
  statDivider: {
    width: 1,
    height: 28,
    backgroundColor: Palette.border,
  },
  sectionCard: {
    backgroundColor: Palette.white,
    borderRadius: Radius.lg,
    padding: Spacing.lg,
    borderWidth: 1,
    borderColor: Palette.border,
    ...Shadows.subtle,
  },
  cardHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    marginBottom: Spacing.md,
  },
  cardTitle: {
    ...Typography.cardTitle,
    color: Palette.charcoal,
  },
  bodyText: {
    ...Typography.body,
    color: Palette.secondaryText,
    lineHeight: 21,
  },
  mutedNote: {
    ...Typography.body,
    color: Palette.mutedText,
  },
  itemList: {
    gap: Spacing.md,
  },
  recordRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: Spacing.sm,
    backgroundColor: Palette.background,
    borderRadius: Radius.md,
    padding: Spacing.md,
  },
  recordMain: {
    flex: 1,
  },
  recordTitle: {
    ...Typography.bodyMedium,
    color: Palette.charcoal,
  },
  recordMeta: {
    ...Typography.caption,
    color: Palette.mutedText,
    marginTop: 2,
  },
  historyBlock: {
    backgroundColor: Palette.background,
    borderRadius: Radius.md,
    padding: Spacing.md,
    gap: 4,
  },
  historyTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: Spacing.sm,
  },
  historyDate: {
    ...Typography.micro,
    color: Palette.mutedText,
  },
  clinicText: {
    ...Typography.caption,
    color: Palette.primaryDark,
    fontWeight: '600',
  },
  removeBtn: {
    marginTop: Spacing.xs,
  },
});
