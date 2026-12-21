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
import { Appointment, AppointmentStatus } from '@/types';
import {
  addDaysToIsoDate,
  formatDisplayDate,
  formatDisplayTime,
  getTodayIsoDate,
  isAppointmentUpcoming,
} from '@/utils/dateUtils';
import {
  validateIsoDateField,
  validateRequiredText,
  validateTime24Field,
} from '@/utils/validation';

function getStatusTone(status: AppointmentStatus) {
  switch (status) {
    case 'Scheduled':
      return 'info' as const;
    case 'Completed':
      return 'success' as const;
    case 'Cancelled':
      return 'neutral' as const;
  }
}

export default function PetAppointmentsScreen() {
  const router = useRouter();
  const params = useLocalSearchParams<{ id?: string }>();
  const petId = Array.isArray(params.id) ? params.id[0] : params.id;

  const {
    pets,
    appointments,
    addAppointment,
    editAppointment,
    changeAppointmentStatus,
    removeAppointment,
  } = useApp();

  const pet = pets.find((p) => p.id === petId) ?? null;
  const petAppointments = useMemo(
    () => appointments.filter((a) => a.petId === petId),
    [appointments, petId]
  );

  const upcomingAppointments = useMemo(
    () => petAppointments.filter(isAppointmentUpcoming),
    [petAppointments]
  );

  const pastAppointments = useMemo(
    () => petAppointments.filter((a) => !isAppointmentUpcoming(a)),
    [petAppointments]
  );

  const [formVisible, setFormVisible] = useState(false);
  const [editingAppt, setEditingAppt] = useState<Appointment | null>(null);
  const [appointmentTitle, setAppointmentTitle] = useState('');
  const [clinicName, setClinicName] = useState('');
  const [veterinarianName, setVeterinarianName] = useState('');
  const [appointmentDate, setAppointmentDate] = useState(
    addDaysToIsoDate(getTodayIsoDate(), 3)
  );
  const [appointmentTime, setAppointmentTime] = useState('10:30');
  const [notes, setNotes] = useState('');
  const [reminderEnabled, setReminderEnabled] = useState(true);
  const [saving, setSaving] = useState(false);
  const [errors, setErrors] = useState<{
    appointmentTitle?: string | null;
    appointmentDate?: string | null;
    appointmentTime?: string | null;
  }>({});

  const openAdd = () => {
    setEditingAppt(null);
    setAppointmentTitle('');
    setClinicName('');
    setVeterinarianName('');
    setAppointmentDate(addDaysToIsoDate(getTodayIsoDate(), 3));
    setAppointmentTime('10:30');
    setNotes('');
    setReminderEnabled(true);
    setErrors({});
    setFormVisible(true);
  };

  const openEdit = (appt: Appointment) => {
    setEditingAppt(appt);
    setAppointmentTitle(appt.appointmentTitle);
    setClinicName(appt.clinicName ?? '');
    setVeterinarianName(appt.veterinarianName ?? '');
    setAppointmentDate(appt.appointmentDate);
    setAppointmentTime(appt.appointmentTime);
    setNotes(appt.notes ?? '');
    setReminderEnabled(appt.reminderEnabled);
    setErrors({});
    setFormVisible(true);
  };

  const handleSave = async () => {
    if (!petId) return;
    const titleError = validateRequiredText(
      appointmentTitle,
      'Appointment title'
    );
    const dateError = validateIsoDateField(
      appointmentDate,
      'Appointment date',
      true
    );
    const timeError = validateTime24Field(
      appointmentTime,
      'Appointment time',
      true
    );

    setErrors({
      appointmentTitle: titleError,
      appointmentDate: dateError,
      appointmentTime: timeError,
    });
    if (titleError || dateError || timeError) return;

    setSaving(true);
    try {
      const petName = pet?.name ?? 'Your pet';
      const result = editingAppt
        ? await editAppointment(
            editingAppt,
            {
              appointmentTitle,
              clinicName: clinicName || null,
              veterinarianName: veterinarianName || null,
              appointmentDate,
              appointmentTime,
              notes: notes || null,
              status: editingAppt.status,
              reminderEnabled,
            },
            petName
          )
        : await addAppointment(
            {
              petId,
              appointmentTitle,
              clinicName: clinicName || null,
              veterinarianName: veterinarianName || null,
              appointmentDate,
              appointmentTime,
              notes: notes || null,
              status: 'Scheduled',
              reminderEnabled,
            },
            petName
          );

      setFormVisible(false);
      if (result.reminderNote) {
        Alert.alert('Appointment Saved', result.reminderNote);
      }
    } catch {
      Alert.alert('Save Error', 'Could not save this vet appointment.');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = (appt: Appointment) => {
    Alert.alert(
      'Delete Appointment?',
      `Remove "${appt.appointmentTitle}" and cancel its reminder?`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: () => removeAppointment(appt),
        },
      ]
    );
  };

  const renderApptCard = (appt: Appointment, upcoming: boolean) => (
    <View key={appt.id} style={styles.card}>
      <View style={styles.cardHeader}>
        <View style={styles.dateBadge}>
          <Ionicons name="calendar" size={14} color={Palette.primary} />
          <Text style={styles.dateBadgeText}>
            {formatDisplayDate(appt.appointmentDate)} •{' '}
            {formatDisplayTime(appt.appointmentTime)}
          </Text>
        </View>
        <Badge label={appt.status} tone={getStatusTone(appt.status)} />
      </View>

      <Text style={styles.cardTitle}>{appt.appointmentTitle}</Text>
      {appt.clinicName ? (
        <Text style={styles.metaLine}>Clinic: {appt.clinicName}</Text>
      ) : null}
      {appt.veterinarianName ? (
        <Text style={styles.metaLine}>Vet: {appt.veterinarianName}</Text>
      ) : null}
      {appt.notes ? <Text style={styles.notesText}>{appt.notes}</Text> : null}

      {upcoming ? (
        <View style={styles.statusActions}>
          <AppButton
            title="Complete"
            iconName="checkmark-circle-outline"
            compact
            variant="secondary"
            onPress={() => changeAppointmentStatus(appt, 'Completed')}
          />
          <AppButton
            title="Cancel"
            compact
            variant="outline"
            onPress={() => changeAppointmentStatus(appt, 'Cancelled')}
          />
        </View>
      ) : null}

      <View style={styles.cardFooter}>
        <View style={styles.remPill}>
          <Ionicons
            name={
              appt.reminderEnabled
                ? 'notifications'
                : 'notifications-off-outline'
            }
            size={14}
            color={appt.reminderEnabled ? Palette.primary : Palette.mutedText}
          />
          <Text style={styles.remText}>
            {appt.reminderEnabled ? 'Reminder on' : 'Reminder off'}
          </Text>
        </View>
        <View style={styles.actionsRow}>
          <Pressable onPress={() => openEdit(appt)} hitSlop={8}>
            <Text style={styles.editAction}>Edit</Text>
          </Pressable>
          <Pressable onPress={() => handleDelete(appt)} hitSlop={8}>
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
          <Text style={styles.topTitle}>Appointments</Text>
          {pet ? <Text style={styles.topSubtitle}>{pet.name}</Text> : null}
        </View>
        <AppButton
          title="Schedule"
          iconName="add"
          compact
          onPress={openAdd}
        />
      </View>

      <ScrollView
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        {petAppointments.length === 0 ? (
          <EmptyState
            iconName="calendar-outline"
            title="No Appointments Scheduled"
            description="Keep upcoming vet checkups, dental cleanings, and past visit dates organized here."
            actionLabel="Schedule Appointment"
            onAction={openAdd}
          />
        ) : (
          <View style={styles.sectionsWrap}>
            <Text style={styles.sectionHeading}>
              Upcoming ({upcomingAppointments.length})
            </Text>
            {upcomingAppointments.length === 0 ? (
              <Text style={styles.emptySectionText}>
                No upcoming scheduled appointments.
              </Text>
            ) : (
              <View style={styles.listGap}>
                {upcomingAppointments.map((appt) => renderApptCard(appt, true))}
              </View>
            )}

            <Text style={[styles.sectionHeading, styles.sectionTop]}>
              Past & Completed ({pastAppointments.length})
            </Text>
            {pastAppointments.length === 0 ? (
              <Text style={styles.emptySectionText}>
                No past or completed appointments yet.
              </Text>
            ) : (
              <View style={styles.listGap}>
                {pastAppointments.map((appt) => renderApptCard(appt, false))}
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
                {editingAppt ? 'Edit Appointment' : 'Schedule Vet Appointment'}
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
                label="Appointment Title *"
                placeholder="e.g. Annual Wellness Exam"
                value={appointmentTitle}
                onChangeText={setAppointmentTitle}
                error={errors.appointmentTitle}
              />

              <AppInput
                label="Clinic Name"
                placeholder="e.g. Paws & Claws Veterinary Clinic"
                value={clinicName}
                onChangeText={setClinicName}
              />

              <AppInput
                label="Veterinarian Name"
                placeholder="e.g. Dr. Hannah Ortiz"
                value={veterinarianName}
                onChangeText={setVeterinarianName}
              />

              <View style={styles.row}>
                <View style={styles.halfCol}>
                  <AppInput
                    label="Date * (YYYY-MM-DD)"
                    placeholder="2026-12-28"
                    value={appointmentDate}
                    onChangeText={setAppointmentDate}
                    error={errors.appointmentDate}
                  />
                </View>
                <View style={styles.halfCol}>
                  <AppInput
                    label="Time * (24h HH:MM)"
                    placeholder="10:30"
                    value={appointmentTime}
                    onChangeText={setAppointmentTime}
                    error={errors.appointmentTime}
                  />
                </View>
              </View>

              <AppInput
                label="Notes"
                placeholder="Questions to ask, fasting instructions, etc."
                value={notes}
                onChangeText={setNotes}
                multiline
              />

              <View style={styles.switchRow}>
                <View style={styles.switchTextCol}>
                  <Text style={styles.switchTitle}>Enable Reminder</Text>
                  <Text style={styles.switchSub}>
                    Schedules a local alert for the selected date & time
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

              <View style={styles.modalActions}>
                <AppButton
                  title="Cancel"
                  variant="outline"
                  onPress={() => setFormVisible(false)}
                  style={styles.flexBtn}
                />
                <AppButton
                  title={editingAppt ? 'Save Changes' : 'Save Appointment'}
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
  dateBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: Palette.primarySoft,
    paddingHorizontal: Spacing.sm + 2,
    paddingVertical: 4,
    borderRadius: Radius.pill,
  },
  dateBadgeText: {
    ...Typography.micro,
    color: Palette.primaryDark,
  },
  cardTitle: {
    ...Typography.cardTitle,
    color: Palette.charcoal,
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
  statusActions: {
    flexDirection: 'row',
    gap: Spacing.sm,
    marginTop: Spacing.md,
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
  row: {
    flexDirection: 'row',
    gap: Spacing.md,
  },
  halfCol: {
    flex: 1,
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
