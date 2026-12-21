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
import { Medication, MedicationFrequency } from '@/types';
import {
  formatDisplayDate,
  formatDisplayTime,
  getTodayIsoDate,
  isMedicationActive,
} from '@/utils/dateUtils';
import {
  validateIsoDateField,
  validateRequiredText,
  validateTime24Field,
} from '@/utils/validation';

const FREQUENCIES: MedicationFrequency[] = [
  'Once daily',
  'Twice daily',
  'Every 8 hours',
  'Weekly',
  'Monthly',
  'As needed',
];

export default function PetMedicationsScreen() {
  const router = useRouter();
  const params = useLocalSearchParams<{ id?: string }>();
  const petId = Array.isArray(params.id) ? params.id[0] : params.id;

  const { pets, medications, addMedication, editMedication, removeMedication } =
    useApp();

  const pet = pets.find((p) => p.id === petId) ?? null;
  const petMedications = useMemo(
    () => medications.filter((m) => m.petId === petId),
    [medications, petId]
  );

  const activeMeds = useMemo(
    () => petMedications.filter(isMedicationActive),
    [petMedications]
  );
  const completedMeds = useMemo(
    () => petMedications.filter((m) => !isMedicationActive(m)),
    [petMedications]
  );

  const [formVisible, setFormVisible] = useState(false);
  const [editingMed, setEditingMed] = useState<Medication | null>(null);
  const [medicationName, setMedicationName] = useState('');
  const [dosage, setDosage] = useState('');
  const [frequency, setFrequency] = useState<MedicationFrequency>('Once daily');
  const [startDate, setStartDate] = useState(getTodayIsoDate());
  const [endDate, setEndDate] = useState('');
  const [instructions, setInstructions] = useState('');
  const [reminderEnabled, setReminderEnabled] = useState(false);
  const [reminderTime, setReminderTime] = useState('09:00');
  const [saving, setSaving] = useState(false);

  const [errors, setErrors] = useState<{
    medicationName?: string | null;
    dosage?: string | null;
    startDate?: string | null;
    endDate?: string | null;
    reminderTime?: string | null;
  }>({});

  const openAdd = () => {
    setEditingMed(null);
    setMedicationName('');
    setDosage('');
    setFrequency('Once daily');
    setStartDate(getTodayIsoDate());
    setEndDate('');
    setInstructions('');
    setReminderEnabled(false);
    setReminderTime('09:00');
    setErrors({});
    setFormVisible(true);
  };

  const openEdit = (med: Medication) => {
    setEditingMed(med);
    setMedicationName(med.medicationName);
    setDosage(med.dosage);
    setFrequency(med.frequency);
    setStartDate(med.startDate);
    setEndDate(med.endDate ?? '');
    setInstructions(med.instructions ?? '');
    setReminderEnabled(med.reminderEnabled);
    setReminderTime(med.reminderTime ?? '09:00');
    setErrors({});
    setFormVisible(true);
  };

  const handleSave = async () => {
    if (!petId) return;
    const nameError = validateRequiredText(medicationName, 'Medication name');
    const dosageError = validateRequiredText(dosage, 'Dosage');
    const startError = validateIsoDateField(startDate, 'Start date', true);
    const endError = validateIsoDateField(endDate, 'End date', false);
    const timeError = reminderEnabled
      ? validateTime24Field(reminderTime, 'Reminder time', true)
      : null;

    setErrors({
      medicationName: nameError,
      dosage: dosageError,
      startDate: startError,
      endDate: endError,
      reminderTime: timeError,
    });
    if (nameError || dosageError || startError || endError || timeError) {
      return;
    }

    setSaving(true);
    try {
      const petName = pet?.name ?? 'Your pet';
      const payload = {
        medicationName,
        dosage,
        frequency,
        startDate,
        endDate: endDate.trim() || null,
        instructions: instructions || null,
        reminderEnabled,
        reminderTime: reminderEnabled ? reminderTime.trim() : null,
      };

      const result = editingMed
        ? await editMedication(editingMed, payload, petName)
        : await addMedication({ ...payload, petId }, petName);

      setFormVisible(false);
      if (result.reminderNote) {
        Alert.alert('Medication Saved', result.reminderNote);
      }
    } catch {
      Alert.alert('Save Error', 'Could not save this medication record.');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = (med: Medication) => {
    Alert.alert(
      'Delete Medication?',
      `Remove "${med.medicationName}" and cancel any linked reminder?`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: () => removeMedication(med),
        },
      ]
    );
  };

  const renderMedCard = (med: Medication, active: boolean) => (
    <View key={med.id} style={styles.card}>
      <View style={styles.cardHeader}>
        <Text style={styles.cardTitle}>{med.medicationName}</Text>
        <Badge
          label={active ? 'Active' : 'Completed'}
          tone={active ? 'accent' : 'neutral'}
        />
      </View>

      <Text style={styles.metaLine}>
        Dosage: {med.dosage} • {med.frequency}
      </Text>
      <Text style={styles.metaLine}>
        Start: {formatDisplayDate(med.startDate)}
        {med.endDate ? ` • End: ${formatDisplayDate(med.endDate)}` : ' • Ongoing'}
      </Text>
      {med.instructions ? (
        <Text style={styles.notesText}>{med.instructions}</Text>
      ) : null}

      <View style={styles.cardFooter}>
        <View style={styles.remPill}>
          <Ionicons
            name={
              med.reminderEnabled
                ? 'notifications'
                : 'notifications-off-outline'
            }
            size={14}
            color={med.reminderEnabled ? Palette.primary : Palette.mutedText}
          />
          <Text style={styles.remText}>
            {med.reminderEnabled && med.reminderTime
              ? `Next alert: ${formatDisplayTime(med.reminderTime)}`
              : 'Reminder off'}
          </Text>
        </View>

        <View style={styles.actionsRow}>
          <Pressable onPress={() => openEdit(med)} hitSlop={8}>
            <Text style={styles.editAction}>Edit</Text>
          </Pressable>
          <Pressable onPress={() => handleDelete(med)} hitSlop={8}>
            <Text style={styles.deleteAction}>Delete</Text>
          </Pressable>
        </View>
      </View>
    </View>
  );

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
          <Text style={styles.topTitle}>Medications</Text>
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
            Record veterinarian-prescribed dosages and schedules. PetPal Connect does not recommend medicines or calculate dosages.
          </Text>
        </View>

        {petMedications.length === 0 ? (
          <EmptyState
            iconName="medical-outline"
            title="No Medications Recorded"
            description="Track active prescriptions, supplements, dosage instructions, and reminder times."
            actionLabel="Add Medication"
            onAction={openAdd}
          />
        ) : (
          <View style={styles.sectionsWrap}>
            <Text style={styles.sectionHeading}>
              Active Medications ({activeMeds.length})
            </Text>
            {activeMeds.length === 0 ? (
              <Text style={styles.emptySectionText}>
                No active medications right now.
              </Text>
            ) : (
              <View style={styles.listGap}>
                {activeMeds.map((med) => renderMedCard(med, true))}
              </View>
            )}

            <Text style={[styles.sectionHeading, styles.sectionTop]}>
              Completed Medications ({completedMeds.length})
            </Text>
            {completedMeds.length === 0 ? (
              <Text style={styles.emptySectionText}>
                No past completed courses yet.
              </Text>
            ) : (
              <View style={styles.listGap}>
                {completedMeds.map((med) => renderMedCard(med, false))}
              </View>
            )}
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
                {editingMed ? 'Edit Medication' : 'Add Medication'}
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
                label="Medication Name *"
                placeholder="e.g. Heartgard Plus"
                value={medicationName}
                onChangeText={setMedicationName}
                error={errors.medicationName}
              />

              <AppInput
                label="Dosage *"
                placeholder="e.g. 1 tablet (25 mg)"
                value={dosage}
                onChangeText={setDosage}
                error={errors.dosage}
              />

              <Text style={styles.groupLabel}>Frequency</Text>
              <View style={styles.chipWrap}>
                {FREQUENCIES.map((freq) => {
                  const selected = frequency === freq;
                  return (
                    <Pressable
                      key={freq}
                      onPress={() => setFrequency(freq)}
                      style={[styles.chip, selected && styles.chipSelected]}
                    >
                      <Text
                        style={[
                          styles.chipText,
                          selected && styles.chipTextSelected,
                        ]}
                      >
                        {freq}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>

              <AppInput
                label="Start Date * (YYYY-MM-DD)"
                placeholder="2026-12-21"
                value={startDate}
                onChangeText={setStartDate}
                error={errors.startDate}
                leftIcon="calendar-outline"
              />

              <AppInput
                label="End Date (YYYY-MM-DD, optional)"
                placeholder="2027-01-21"
                value={endDate}
                onChangeText={setEndDate}
                error={errors.endDate}
                leftIcon="calendar-clear-outline"
              />

              <AppInput
                label="Instructions"
                placeholder="Give with food, refrigerate, etc."
                value={instructions}
                onChangeText={setInstructions}
                multiline
              />

              <View style={styles.switchRow}>
                <View style={styles.switchTextCol}>
                  <Text style={styles.switchTitle}>Enable Reminder</Text>
                  <Text style={styles.switchSub}>
                    Schedules a local notification for this medication
                  </Text>
                </View>
                <Switch
                  value={reminderEnabled}
                  onValueChange={setReminderEnabled}
                  trackColor={{
                    false: Palette.borderStrong,
                    true: Palette.primarySoft,
                  }}
                  thumbColor={reminderEnabled ? Palette.primary : '#F4F4F5'}
                />
              </View>

              {reminderEnabled ? (
                <AppInput
                  label="Reminder Time * (24h HH:MM)"
                  placeholder="09:00"
                  value={reminderTime}
                  onChangeText={setReminderTime}
                  error={errors.reminderTime}
                  leftIcon="time-outline"
                />
              ) : null}

              <View style={styles.modalActions}>
                <AppButton
                  title="Cancel"
                  variant="outline"
                  onPress={() => setFormVisible(false)}
                  style={styles.flexBtn}
                />
                <AppButton
                  title={editingMed ? 'Save Changes' : 'Save Medication'}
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
    marginBottom: Spacing.lg,
  },
  disclaimerText: {
    ...Typography.caption,
    color: '#1E40AF',
    flex: 1,
  },
  sectionsWrap: {
    gap: Spacing.sm,
  },
  sectionHeading: {
    ...Typography.sectionTitle,
    color: Palette.charcoal,
    marginBottom: Spacing.xs,
  },
  sectionTop: {
    marginTop: Spacing.lg,
  },
  emptySectionText: {
    ...Typography.body,
    color: Palette.mutedText,
    paddingVertical: Spacing.sm,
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
  cardHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: Spacing.sm,
    marginBottom: Spacing.sm,
  },
  cardTitle: {
    ...Typography.cardTitle,
    color: Palette.charcoal,
    flex: 1,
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
  groupLabel: {
    ...Typography.bodyMedium,
    color: Palette.charcoal,
    marginBottom: Spacing.sm,
  },
  chipWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Spacing.sm,
    marginBottom: Spacing.md,
  },
  chip: {
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.sm,
    borderRadius: Radius.pill,
    backgroundColor: Palette.white,
    borderWidth: 1,
    borderColor: Palette.borderStrong,
  },
  chipSelected: {
    backgroundColor: Palette.primarySoft,
    borderColor: Palette.primary,
  },
  chipText: {
    ...Typography.caption,
    fontWeight: '600',
    color: Palette.secondaryText,
  },
  chipTextSelected: {
    color: Palette.primaryDark,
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
