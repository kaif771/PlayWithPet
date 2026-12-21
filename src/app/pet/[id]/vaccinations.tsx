import { Ionicons } from '@expo/vector-icons';
import { useLocalSearchParams, useRouter } from 'expo-router';
import React, { useMemo, useState } from 'react';
import {
  Alert,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { AppButton } from '@/components/common/AppButton';
import { AppInput } from '@/components/common/AppInput';
import { Badge } from '@/components/common/Badge';
import { EmptyState } from '@/components/common/EmptyState';
import { Palette } from '@/constants/colors';
import { Radius, Shadows, Spacing, Typography } from '@/constants/spacing';
import { useApp } from '@/context/AppContext';
import { Vaccination, VaccinationStatus } from '@/types';
import { formatDisplayDate, getTodayIsoDate } from '@/utils/dateUtils';
import { validateIsoDateField, validateRequiredText } from '@/utils/validation';

function getStatusTone(status: VaccinationStatus) {
  switch (status) {
    case 'Up to date':
      return 'success' as const;
    case 'Due soon':
      return 'warning' as const;
    case 'Overdue':
      return 'primary' as const;
    case 'No due date':
      return 'neutral' as const;
  }
}

export default function PetVaccinationsScreen() {
  const router = useRouter();
  const params = useLocalSearchParams<{ id?: string }>();
  const petId = Array.isArray(params.id) ? params.id[0] : params.id;

  const {
    pets,
    vaccinations,
    addVaccination,
    editVaccination,
    removeVaccination,
  } = useApp();

  const pet = pets.find((p) => p.id === petId) ?? null;
  const petVaccinations = useMemo(
    () => vaccinations.filter((v) => v.petId === petId),
    [vaccinations, petId]
  );

  const summary = useMemo(() => {
    return {
      overdue: petVaccinations.filter((v) => v.status === 'Overdue').length,
      dueSoon: petVaccinations.filter((v) => v.status === 'Due soon').length,
      upToDate: petVaccinations.filter((v) => v.status === 'Up to date').length,
    };
  }, [petVaccinations]);

  const [formVisible, setFormVisible] = useState(false);
  const [editingVac, setEditingVac] = useState<Vaccination | null>(null);
  const [vaccineName, setVaccineName] = useState('');
  const [administeredDate, setAdministeredDate] = useState(getTodayIsoDate());
  const [nextDueDate, setNextDueDate] = useState('');
  const [veterinarianName, setVeterinarianName] = useState('');
  const [notes, setNotes] = useState('');
  const [reminderEnabled, setReminderEnabled] = useState(false);
  const [saving, setSaving] = useState(false);
  const [errors, setErrors] = useState<{
    vaccineName?: string | null;
    administeredDate?: string | null;
    nextDueDate?: string | null;
  }>({});

  const openAdd = () => {
    setEditingVac(null);
    setVaccineName('');
    setAdministeredDate(getTodayIsoDate());
    setNextDueDate('');
    setVeterinarianName('');
    setNotes('');
    setReminderEnabled(false);
    setErrors({});
    setFormVisible(true);
  };

  const openEdit = (vac: Vaccination) => {
    setEditingVac(vac);
    setVaccineName(vac.vaccineName);
    setAdministeredDate(vac.administeredDate);
    setNextDueDate(vac.nextDueDate ?? '');
    setVeterinarianName(vac.veterinarianName ?? '');
    setNotes(vac.notes ?? '');
    setReminderEnabled(vac.reminderEnabled);
    setErrors({});
    setFormVisible(true);
  };

  const handleSave = async () => {
    if (!petId) return;
    const nameError = validateRequiredText(vaccineName, 'Vaccine name');
    const adminError = validateIsoDateField(
      administeredDate,
      'Administered date',
      true
    );
    const dueError = validateIsoDateField(
      nextDueDate,
      'Next due date',
      false
    );

    setErrors({
      vaccineName: nameError,
      administeredDate: adminError,
      nextDueDate: dueError,
    });
    if (nameError || adminError || dueError) return;

    const shouldRemind = reminderEnabled && Boolean(nextDueDate.trim());
    setSaving(true);
    try {
      const petName = pet?.name ?? 'Your pet';
      const result = editingVac
        ? await editVaccination(
            editingVac,
            {
              vaccineName,
              administeredDate,
              nextDueDate: nextDueDate.trim() || null,
              veterinarianName: veterinarianName || null,
              notes: notes || null,
              reminderEnabled: shouldRemind,
            },
            petName
          )
        : await addVaccination(
            {
              petId,
              vaccineName,
              administeredDate,
              nextDueDate: nextDueDate.trim() || null,
              veterinarianName: veterinarianName || null,
              notes: notes || null,
              reminderEnabled: shouldRemind,
            },
            petName
          );

      setFormVisible(false);
      if (result.reminderNote) {
        Alert.alert('Vaccination Saved', result.reminderNote);
      }
    } catch {
      Alert.alert('Save Error', 'Could not save this vaccination record.');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = (vac: Vaccination) => {
    Alert.alert(
      'Delete Vaccination?',
      `Remove "${vac.vaccineName}" and cancel any linked reminder?`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: () => removeVaccination(vac),
        },
      ]
    );
  };

  return (
    <SafeAreaView style={styles.safeArea} edges={['top']}>
      <View style={styles.topBar}>
        <Pressable
          onPress={() => router.back()}
          accessibilityRole="button"
          accessibilityLabel="Go back"
          style={styles.iconBtn}
        >
          <Ionicons name="arrow-back" size={22} color={Palette.charcoal} />
        </Pressable>
        <View style={styles.topCenter}>
          <Text style={styles.topTitle}>Vaccinations</Text>
          {pet ? <Text style={styles.topSubtitle}>{pet.name}</Text> : null}
        </View>
        <AppButton title="Add" iconName="add" compact onPress={openAdd} />
      </View>

      <ScrollView
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.disclaimerBox}>
          <Ionicons
            name="information-circle-outline"
            size={18}
            color={Palette.info}
          />
          <Text style={styles.disclaimerText}>
            Enter administered and due dates provided by your veterinarian. Status is calculated from your stored dates.
          </Text>
        </View>

        <View style={styles.summaryRow}>
          <View style={[styles.summaryCard, { borderColor: '#F7D4D4' }]}>
            <Text style={[styles.summaryCount, { color: Palette.primary }]}>
              {summary.overdue}
            </Text>
            <Text style={styles.summaryLabel}>Overdue</Text>
          </View>
          <View style={[styles.summaryCard, { borderColor: '#FBE5C2' }]}>
            <Text style={[styles.summaryCount, { color: '#B97214' }]}>
              {summary.dueSoon}
            </Text>
            <Text style={styles.summaryLabel}>Due Soon</Text>
          </View>
          <View style={[styles.summaryCard, { borderColor: '#CBEFDF' }]}>
            <Text style={[styles.summaryCount, { color: Palette.success }]}>
              {summary.upToDate}
            </Text>
            <Text style={styles.summaryLabel}>Up to Date</Text>
          </View>
        </View>

        {petVaccinations.length === 0 ? (
          <EmptyState
            iconName="shield-checkmark-outline"
            title="No Vaccinations Logged"
            description="Record vaccines and vet-provided booster dates to track upcoming or overdue boosters."
            actionLabel="Add Vaccination"
            onAction={openAdd}
          />
        ) : (
          <View style={styles.listGap}>
            {petVaccinations.map((vac) => {
              const isAlert =
                vac.status === 'Overdue' || vac.status === 'Due soon';
              return (
                <View
                  key={vac.id}
                  style={[
                    styles.card,
                    vac.status === 'Overdue' && styles.overdueCard,
                    vac.status === 'Due soon' && styles.dueSoonCard,
                  ]}
                >
                  <View style={styles.cardHeader}>
                    <View style={styles.titleRow}>
                      {isAlert ? (
                        <Ionicons
                          name="alert-circle"
                          size={18}
                          color={
                            vac.status === 'Overdue'
                              ? Palette.primary
                              : '#D97724'
                          }
                        />
                      ) : null}
                      <Text style={styles.cardTitle}>{vac.vaccineName}</Text>
                    </View>
                    <Badge label={vac.status} tone={getStatusTone(vac.status)} />
                  </View>

                  <Text style={styles.metaLine}>
                    Administered: {formatDisplayDate(vac.administeredDate)}
                  </Text>
                  <Text style={styles.metaLine}>
                    Next Due:{' '}
                    {vac.nextDueDate
                      ? formatDisplayDate(vac.nextDueDate)
                      : 'No due date'}
                  </Text>
                  {vac.veterinarianName ? (
                    <Text style={styles.metaLine}>
                      Vet: {vac.veterinarianName}
                    </Text>
                  ) : null}
                  {vac.notes ? (
                    <Text style={styles.notesText}>{vac.notes}</Text>
                  ) : null}

                  <View style={styles.cardFooter}>
                    <View style={styles.remPill}>
                      <Ionicons
                        name={
                          vac.reminderEnabled
                            ? 'notifications'
                            : 'notifications-off-outline'
                        }
                        size={14}
                        color={
                          vac.reminderEnabled
                            ? Palette.primary
                            : Palette.mutedText
                        }
                      />
                      <Text style={styles.remText}>
                        {vac.reminderEnabled ? 'Reminder on' : 'No reminder'}
                      </Text>
                    </View>
                    <View style={styles.actionsRow}>
                      <Pressable onPress={() => openEdit(vac)} hitSlop={8}>
                        <Text style={styles.editAction}>Edit</Text>
                      </Pressable>
                      <Pressable onPress={() => handleDelete(vac)} hitSlop={8}>
                        <Text style={styles.deleteAction}>Delete</Text>
                      </Pressable>
                    </View>
                  </View>
                </View>
              );
            })}
          </View>
        )}
      </ScrollView>

      <Modal
        visible={formVisible}
        transparent
        animationType="slide"
        onRequestClose={() => setFormVisible(false)}
      >
        <KeyboardAvoidingView
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}
          style={styles.backdrop}
        >
          <View style={styles.sheet}>
            <View style={styles.sheetHeader}>
              <Text style={styles.sheetTitle}>
                {editingVac ? 'Edit Vaccination' : 'Add Vaccination'}
              </Text>
              <Pressable onPress={() => setFormVisible(false)} hitSlop={8}>
                <Ionicons name="close" size={24} color={Palette.charcoal} />
              </Pressable>
            </View>

            <ScrollView
              contentContainerStyle={styles.sheetBody}
              keyboardShouldPersistTaps="handled"
            >
              <AppInput
                label="Vaccine Name *"
                placeholder="e.g. Rabies Booster"
                value={vaccineName}
                onChangeText={setVaccineName}
                error={errors.vaccineName}
              />

              <AppInput
                label="Administered Date * (YYYY-MM-DD)"
                placeholder="2026-03-14"
                value={administeredDate}
                onChangeText={setAdministeredDate}
                error={errors.administeredDate}
                leftIcon="calendar-outline"
              />

              <AppInput
                label="Next Due Date (YYYY-MM-DD, optional)"
                placeholder="2027-03-14"
                value={nextDueDate}
                onChangeText={setNextDueDate}
                error={errors.nextDueDate}
                leftIcon="calendar-clear-outline"
              />

              <AppInput
                label="Veterinarian Details"
                placeholder="e.g. Dr. Hannah Ortiz"
                value={veterinarianName}
                onChangeText={setVeterinarianName}
              />

              <AppInput
                label="Notes"
                placeholder="Lot number, reaction notes, or clinic details..."
                value={notes}
                onChangeText={setNotes}
                multiline
              />

              <View style={styles.switchRow}>
                <View style={styles.switchTextCol}>
                  <Text style={styles.switchTitle}>Schedule Due Reminder</Text>
                  <Text style={styles.switchSub}>
                    Schedules a local alert at 9:00 AM on the due date
                  </Text>
                </View>
                <Switch
                  value={reminderEnabled}
                  onValueChange={setReminderEnabled}
                  disabled={!nextDueDate.trim()}
                  trackColor={{
                    false: Palette.borderStrong,
                    true: Palette.primarySoft,
                  }}
                  thumbColor={reminderEnabled ? Palette.primary : '#F4F4F5'}
                />
              </View>

              <View style={styles.modalActions}>
                <AppButton
                  title="Cancel"
                  variant="outline"
                  onPress={() => setFormVisible(false)}
                  style={styles.flexBtn}
                />
                <AppButton
                  title={editingVac ? 'Save Changes' : 'Save Vaccination'}
                  onPress={handleSave}
                  loading={saving}
                  style={styles.flexBtn}
                />
              </View>
            </ScrollView>
          </View>
        </KeyboardAvoidingView>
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
  topCenter: {
    alignItems: 'center',
  },
  topTitle: {
    ...Typography.cardTitle,
    fontSize: 18,
    color: Palette.charcoal,
  },
  topSubtitle: {
    ...Typography.caption,
    color: Palette.mutedText,
  },
  scrollContent: {
    paddingHorizontal: Spacing.xl,
    paddingBottom: Spacing.xxxl,
    flexGrow: 1,
  },
  disclaimerBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    backgroundColor: Palette.infoSoft,
    padding: Spacing.md,
    borderRadius: Radius.md,
    marginBottom: Spacing.md,
  },
  disclaimerText: {
    ...Typography.caption,
    color: '#1E40AF',
    flex: 1,
  },
  summaryRow: {
    flexDirection: 'row',
    gap: Spacing.sm + 2,
    marginBottom: Spacing.lg,
  },
  summaryCard: {
    flex: 1,
    backgroundColor: Palette.white,
    borderRadius: Radius.md,
    paddingVertical: Spacing.md,
    alignItems: 'center',
    borderWidth: 1,
  },
  summaryCount: {
    ...Typography.screenTitle,
    fontSize: 20,
  },
  summaryLabel: {
    ...Typography.caption,
    color: Palette.mutedText,
    marginTop: 2,
  },
  listGap: {
    gap: Spacing.md,
  },
  card: {
    backgroundColor: Palette.white,
    borderRadius: Radius.lg,
    padding: Spacing.lg,
    borderWidth: 1,
    borderColor: Palette.border,
    ...Shadows.card,
  },
  overdueCard: {
    borderColor: '#F5B8B8',
  },
  dueSoonCard: {
    borderColor: '#F6D8A8',
  },
  cardHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: Spacing.sm,
    marginBottom: Spacing.sm,
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    flex: 1,
  },
  cardTitle: {
    ...Typography.cardTitle,
    color: Palette.charcoal,
    flexShrink: 1,
  },
  metaLine: {
    ...Typography.body,
    color: Palette.secondaryText,
    marginTop: 2,
  },
  notesText: {
    ...Typography.caption,
    color: Palette.mutedText,
    marginTop: Spacing.sm,
  },
  cardFooter: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: Spacing.md,
    paddingTop: Spacing.sm + 2,
    borderTopWidth: 1,
    borderTopColor: Palette.border,
  },
  remPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  remText: {
    ...Typography.caption,
    color: Palette.mutedText,
  },
  actionsRow: {
    flexDirection: 'row',
    gap: Spacing.md,
  },
  editAction: {
    ...Typography.caption,
    fontWeight: '700',
    color: Palette.charcoal,
  },
  deleteAction: {
    ...Typography.caption,
    fontWeight: '700',
    color: Palette.primary,
  },
  backdrop: {
    flex: 1,
    backgroundColor: Palette.overlay,
    justifyContent: 'flex-end',
  },
  sheet: {
    backgroundColor: Palette.background,
    borderTopLeftRadius: Radius.xl,
    borderTopRightRadius: Radius.xl,
    maxHeight: '90%',
    paddingTop: Spacing.lg,
  },
  sheetHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: Spacing.xl,
    paddingBottom: Spacing.md,
    borderBottomWidth: 1,
    borderBottomColor: Palette.border,
  },
  sheetTitle: {
    ...Typography.sectionTitle,
    color: Palette.charcoal,
  },
  sheetBody: {
    padding: Spacing.xl,
    paddingBottom: Spacing.xxxl,
  },
  switchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: Palette.white,
    padding: Spacing.md,
    borderRadius: Radius.md,
    borderWidth: 1,
    borderColor: Palette.border,
    marginBottom: Spacing.md,
  },
  switchTextCol: {
    flex: 1,
    marginRight: Spacing.md,
  },
  switchTitle: {
    ...Typography.bodyMedium,
    color: Palette.charcoal,
  },
  switchSub: {
    ...Typography.caption,
    color: Palette.mutedText,
    marginTop: 2,
  },
  modalActions: {
    flexDirection: 'row',
    gap: Spacing.md,
    marginTop: Spacing.sm,
  },
  flexBtn: {
    flex: 1,
  },
});
