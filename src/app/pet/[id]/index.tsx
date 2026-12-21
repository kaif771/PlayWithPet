import { Ionicons } from '@expo/vector-icons';
import { useFocusEffect, useLocalSearchParams, useRouter } from 'expo-router';
import React, { useCallback, useMemo, useState } from 'react';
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
import { Palette } from '@/constants/colors';
import { Radius, Shadows, Spacing, Typography } from '@/constants/spacing';
import { useApp } from '@/context/AppContext';
import { HealthRecord } from '@/types';
import {
  calculateAgeFromDob,
  formatDisplayDate,
  formatDisplayTime,
  isAppointmentUpcoming,
  isMedicationActive,
} from '@/utils/dateUtils';

export default function PetProfileScreen() {
  const router = useRouter();
  const params = useLocalSearchParams<{ id?: string }>();
  const petId = Array.isArray(params.id) ? params.id[0] : params.id;

  const {
    pets,
    vaccinations,
    medications,
    appointments,
    getHealthRecordsForPet,
    deletePet,
  } = useApp();

  const [recentRecords, setRecentRecords] = useState<HealthRecord[]>([]);
  const [recordsCount, setRecordsCount] = useState(0);

  const pet = pets.find((p) => p.id === petId) ?? null;

  useFocusEffect(
    useCallback(() => {
      let active = true;
      if (!petId) return;
      getHealthRecordsForPet(petId)
        .then((rows) => {
          if (!active) return;
          setRecordsCount(rows.length);
          setRecentRecords(rows.slice(0, 3));
        })
        .catch(() => {
          if (active) {
            setRecentRecords([]);
            setRecordsCount(0);
          }
        });
      return () => {
        active = false;
      };
    }, [petId, getHealthRecordsForPet])
  );

  const petVaccinations = useMemo(
    () => vaccinations.filter((v) => v.petId === petId),
    [vaccinations, petId]
  );

  const upcomingVaccination = useMemo(() => {
    const prioritized = petVaccinations.filter(
      (v) =>
        v.status === 'Overdue' ||
        v.status === 'Due soon' ||
        v.status === 'Up to date'
    );
    return prioritized[0] ?? petVaccinations[0] ?? null;
  }, [petVaccinations]);

  const activeMedications = useMemo(
    () => medications.filter((m) => m.petId === petId && isMedicationActive(m)),
    [medications, petId]
  );

  const upcomingAppointments = useMemo(
    () =>
      appointments.filter(
        (a) => a.petId === petId && isAppointmentUpcoming(a)
      ),
    [appointments, petId]
  );

  const handleBack = () => {
    if (router.canGoBack()) {
      router.back();
    } else {
      router.replace('/(tabs)/pets');
    }
  };

  const handleDeletePet = () => {
    if (!pet) return;
    Alert.alert(
      `Delete ${pet.name}?`,
      'This permanently deletes this pet and all associated health records, vaccinations, medications, appointments, and scheduled reminders.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete Pet',
          style: 'destructive',
          onPress: async () => {
            await deletePet(pet.id);
            router.replace('/(tabs)/pets');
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
            description="This pet profile may have been deleted."
            actionLabel="Back to My Pets"
            onAction={() => router.replace('/(tabs)/pets')}
          />
        </View>
      </SafeAreaView>
    );
  }

  const ageLabel = calculateAgeFromDob(pet.dateOfBirth);
  const weightLabel = `${pet.weight} ${pet.weightUnit}`;

  const shortcutCards: {
    key: string;
    title: string;
    countLabel: string;
    icon: React.ComponentProps<typeof Ionicons>['name'];
    bg: string;
    color: string;
    pathname:
      | '/pet/[id]/health-records'
      | '/pet/[id]/vaccinations'
      | '/pet/[id]/medications'
      | '/pet/[id]/appointments';
  }[] = [
    {
      key: 'records',
      title: 'Health Records',
      countLabel: `${recordsCount} saved`,
      icon: 'document-text-outline',
      bg: Palette.infoSoft,
      color: Palette.info,
      pathname: '/pet/[id]/health-records',
    },
    {
      key: 'vaccines',
      title: 'Vaccinations',
      countLabel: `${petVaccinations.length} logged`,
      icon: 'shield-checkmark-outline',
      bg: Palette.successSoft,
      color: Palette.success,
      pathname: '/pet/[id]/vaccinations',
    },
    {
      key: 'meds',
      title: 'Medications',
      countLabel: `${activeMedications.length} active`,
      icon: 'medical-outline',
      bg: Palette.accentSoft,
      color: '#D97724',
      pathname: '/pet/[id]/medications',
    },
    {
      key: 'appts',
      title: 'Appointments',
      countLabel: `${upcomingAppointments.length} upcoming`,
      icon: 'calendar-outline',
      bg: Palette.primarySoft,
      color: Palette.primary,
      pathname: '/pet/[id]/appointments',
    },
  ];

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
          title="Edit Pet"
          compact
          variant="secondary"
          onPress={() =>
            router.push({ pathname: '/pet/[id]/edit', params: { id: pet.id } })
          }
        />
      </View>

      <ScrollView
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        {pet.isDemo ? (
          <View style={styles.demoNotice}>
            <Ionicons name="sparkles-outline" size={16} color={Palette.info} />
            <Text style={styles.demoNoticeText}>
              Demo sample pet stored locally in SQLite. You can edit or delete it anytime.
            </Text>
          </View>
        ) : null}

        {/* Pet Summary Card */}
        <View style={styles.heroCard}>
          <PetAvatar
            name={pet.name}
            type={pet.species}
            photoUri={pet.photoUri}
            size={88}
            showInitialBadge
          />
          <Text style={styles.petName}>{pet.name}</Text>
          <Text style={styles.petBreed}>
            {pet.breed} • {pet.species}
            {pet.color ? ` • ${pet.color}` : ''}
          </Text>

          <View style={styles.statsRow}>
            <View style={styles.statBox}>
              <Text style={styles.statLabel}>Age</Text>
              <Text style={styles.statValue}>{ageLabel}</Text>
            </View>
            <View style={styles.statDivider} />
            <View style={styles.statBox}>
              <Text style={styles.statLabel}>Gender</Text>
              <Text style={styles.statValue}>{pet.gender}</Text>
            </View>
            <View style={styles.statDivider} />
            <View style={styles.statBox}>
              <Text style={styles.statLabel}>Weight</Text>
              <Text style={styles.statValue}>{weightLabel}</Text>
            </View>
          </View>

          <Text style={styles.dobCaption}>
            Born {formatDisplayDate(pet.dateOfBirth)}
          </Text>
        </View>

        {/* Health Modules Shortcuts */}
        <View style={styles.shortcutsGrid}>
          {shortcutCards.map((item) => (
            <Pressable
              key={item.key}
              onPress={() =>
                router.push({ pathname: item.pathname, params: { id: pet.id } })
              }
              accessibilityRole="button"
              accessibilityLabel={`Open ${item.title} for ${pet.name}`}
              style={({ pressed }) => [
                styles.shortcutCard,
                pressed && styles.pressed,
              ]}
            >
              <View style={[styles.shortcutIcon, { backgroundColor: item.bg }]}>
                <Ionicons name={item.icon} size={20} color={item.color} />
              </View>
              <Text style={styles.shortcutTitle}>{item.title}</Text>
              <Text style={styles.shortcutCount}>{item.countLabel}</Text>
            </Pressable>
          ))}
        </View>

        {/* Health Overview / Care Notes */}
        <View style={styles.sectionCard}>
          <View style={styles.cardHeader}>
            <Ionicons name="heart-outline" size={20} color={Palette.primary} />
            <Text style={styles.cardTitle}>Health Overview & Notes</Text>
          </View>
          <Text style={styles.bodyText}>
            {pet.notes ||
              'No care or dietary notes added yet. Tap "Edit Pet" to record diet preferences, allergies, or microchip info.'}
          </Text>
        </View>

        {/* Upcoming Vaccination */}
        <View style={styles.sectionCard}>
          <View style={styles.cardHeaderBetween}>
            <View style={styles.cardHeaderLeft}>
              <Ionicons
                name="shield-checkmark-outline"
                size={20}
                color={Palette.success}
              />
              <Text style={styles.cardTitle}>Upcoming Vaccination</Text>
            </View>
            <Pressable
              onPress={() =>
                router.push({
                  pathname: '/pet/[id]/vaccinations',
                  params: { id: pet.id },
                })
              }
            >
              <Text style={styles.manageLink}>Manage</Text>
            </Pressable>
          </View>
          {upcomingVaccination ? (
            <View style={styles.recordRow}>
              <View style={styles.recordMain}>
                <Text style={styles.recordTitle}>
                  {upcomingVaccination.vaccineName}
                </Text>
                <Text style={styles.recordMeta}>
                  Administered: {formatDisplayDate(upcomingVaccination.administeredDate)}
                  {upcomingVaccination.nextDueDate
                    ? ` • Due: ${formatDisplayDate(upcomingVaccination.nextDueDate)}`
                    : ''}
                </Text>
              </View>
              <Badge
                label={upcomingVaccination.status}
                tone={
                  upcomingVaccination.status === 'Up to date'
                    ? 'success'
                    : upcomingVaccination.status === 'Due soon'
                      ? 'warning'
                      : upcomingVaccination.status === 'Overdue'
                        ? 'primary'
                        : 'neutral'
                }
              />
            </View>
          ) : (
            <Text style={styles.mutedNote}>
              No vaccination records logged yet.
            </Text>
          )}
        </View>

        {/* Active Medications */}
        <View style={styles.sectionCard}>
          <View style={styles.cardHeaderBetween}>
            <View style={styles.cardHeaderLeft}>
              <Ionicons name="medical-outline" size={20} color="#D97724" />
              <Text style={styles.cardTitle}>Active Medications</Text>
            </View>
            <Pressable
              onPress={() =>
                router.push({
                  pathname: '/pet/[id]/medications',
                  params: { id: pet.id },
                })
              }
            >
              <Text style={styles.manageLink}>Manage</Text>
            </Pressable>
          </View>
          {activeMedications.length === 0 ? (
            <Text style={styles.mutedNote}>
              No active medications recorded.
            </Text>
          ) : (
            <View style={styles.itemList}>
              {activeMedications.slice(0, 3).map((med) => (
                <View key={med.id} style={styles.recordRow}>
                  <View style={styles.recordMain}>
                    <Text style={styles.recordTitle}>{med.medicationName}</Text>
                    <Text style={styles.recordMeta}>
                      {med.dosage} • {med.frequency}
                    </Text>
                  </View>
                  <Badge
                    label={
                      med.reminderTime
                        ? formatDisplayTime(med.reminderTime)
                        : 'Active'
                    }
                    tone="accent"
                  />
                </View>
              ))}
            </View>
          )}
        </View>

        {/* Upcoming Appointments */}
        <View style={styles.sectionCard}>
          <View style={styles.cardHeaderBetween}>
            <View style={styles.cardHeaderLeft}>
              <Ionicons name="calendar-outline" size={20} color={Palette.primary} />
              <Text style={styles.cardTitle}>Upcoming Appointments</Text>
            </View>
            <Pressable
              onPress={() =>
                router.push({
                  pathname: '/pet/[id]/appointments',
                  params: { id: pet.id },
                })
              }
            >
              <Text style={styles.manageLink}>Manage</Text>
            </Pressable>
          </View>
          {upcomingAppointments.length === 0 ? (
            <Text style={styles.mutedNote}>
              No upcoming appointments scheduled.
            </Text>
          ) : (
            <View style={styles.itemList}>
              {upcomingAppointments.slice(0, 3).map((appt) => (
                <View key={appt.id} style={styles.recordRow}>
                  <View style={styles.recordMain}>
                    <Text style={styles.recordTitle}>
                      {appt.appointmentTitle}
                    </Text>
                    <Text style={styles.recordMeta}>
                      {formatDisplayDate(appt.appointmentDate)} at{' '}
                      {formatDisplayTime(appt.appointmentTime)}
                      {appt.clinicName ? ` • ${appt.clinicName}` : ''}
                    </Text>
                  </View>
                  <Badge label={appt.status} tone="info" />
                </View>
              ))}
            </View>
          )}
        </View>

        {/* Recent Health Records */}
        <View style={styles.sectionCard}>
          <View style={styles.cardHeaderBetween}>
            <View style={styles.cardHeaderLeft}>
              <Ionicons
                name="document-text-outline"
                size={20}
                color={Palette.info}
              />
              <Text style={styles.cardTitle}>Recent Health Records</Text>
            </View>
            <Pressable
              onPress={() =>
                router.push({
                  pathname: '/pet/[id]/health-records',
                  params: { id: pet.id },
                })
              }
            >
              <Text style={styles.manageLink}>View All</Text>
            </Pressable>
          </View>
          {recentRecords.length === 0 ? (
            <Text style={styles.mutedNote}>
              No digital health records saved yet.
            </Text>
          ) : (
            <View style={styles.itemList}>
              {recentRecords.map((rec) => (
                <View key={rec.id} style={styles.recordRow}>
                  <View style={styles.recordMain}>
                    <Text style={styles.recordTitle}>{rec.title}</Text>
                    <Text style={styles.recordMeta}>
                      {formatDisplayDate(rec.date)}
                      {rec.clinicName ? ` • ${rec.clinicName}` : ''}
                    </Text>
                  </View>
                  <Badge label={rec.recordType} tone="neutral" />
                </View>
              ))}
            </View>
          )}
        </View>

        <AppButton
          title={`Delete ${pet.name}`}
          variant="outline"
          iconName="trash-outline"
          onPress={handleDeletePet}
          fullWidth
          style={styles.removeBtn}
        />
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
    justifyContent: 'space-between',
    paddingHorizontal: Spacing.xl,
    paddingVertical: Spacing.md,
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
  demoNotice: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    backgroundColor: Palette.infoSoft,
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.sm + 2,
    borderRadius: Radius.md,
  },
  demoNoticeText: {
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
    textAlign: 'center',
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
  dobCaption: {
    ...Typography.caption,
    color: Palette.mutedText,
    marginTop: Spacing.md,
  },
  shortcutsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Spacing.md,
  },
  shortcutCard: {
    width: '47.8%',
    backgroundColor: Palette.white,
    borderRadius: Radius.lg,
    padding: Spacing.md + 2,
    borderWidth: 1,
    borderColor: Palette.border,
    ...Shadows.subtle,
  },
  pressed: {
    opacity: 0.9,
  },
  shortcutIcon: {
    width: 38,
    height: 38,
    borderRadius: Radius.md,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: Spacing.sm,
  },
  shortcutTitle: {
    ...Typography.bodyMedium,
    color: Palette.charcoal,
  },
  shortcutCount: {
    ...Typography.caption,
    color: Palette.mutedText,
    marginTop: 2,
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
  cardHeaderBetween: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: Spacing.md,
  },
  cardHeaderLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
  },
  cardTitle: {
    ...Typography.cardTitle,
    color: Palette.charcoal,
  },
  manageLink: {
    ...Typography.caption,
    fontSize: 13,
    fontWeight: '700',
    color: Palette.primary,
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
    gap: Spacing.sm + 2,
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
  removeBtn: {
    marginTop: Spacing.xs,
  },
});
