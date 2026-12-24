import { Ionicons } from '@expo/vector-icons';
import { useFocusEffect, useLocalSearchParams, useRouter } from 'expo-router';
import React, { useCallback, useMemo, useState } from 'react';
import {
  Alert,
  Image,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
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
import {
  isLocalMediaAccessible,
  pickHealthAttachment,
} from '@/services/imageService';
import { HealthRecord, HealthRecordType } from '@/types';
import { formatDisplayDate, getTodayIsoDate } from '@/utils/dateUtils';
import { validateIsoDateField, validateRequiredText } from '@/utils/validation';

const RECORD_CATEGORIES: HealthRecordType[] = [
  'General Checkup',
  'Vaccination',
  'Surgery',
  'Allergy',
  'Injury',
  'Dental',
  'Other',
];

const FILTER_CATEGORIES: ('All' | HealthRecordType)[] = [
  'All',
  ...RECORD_CATEGORIES,
];

function isImageFileUri(uri: string | null | undefined): boolean {
  if (!uri) return false;
  return /\.(jpg|jpeg|png|webp|heic|gif)$/i.test(uri);
}

export default function PetHealthRecordsScreen() {
  const router = useRouter();
  const params = useLocalSearchParams<{ id?: string }>();
  const petId = Array.isArray(params.id) ? params.id[0] : params.id;

  const {
    pets,
    getHealthRecordsForPet,
    addHealthRecord,
    editHealthRecord,
    removeHealthRecord,
  } = useApp();

  const pet = pets.find((p) => p.id === petId) ?? null;

  const [records, setRecords] = useState<HealthRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedCategory, setSelectedCategory] = useState<
    'All' | HealthRecordType
  >('All');
  const [sortOrder, setSortOrder] = useState<'desc' | 'asc'>('desc');

  const [detailRecord, setDetailRecord] = useState<HealthRecord | null>(null);
  const [formVisible, setFormVisible] = useState(false);
  const [editingRecord, setEditingRecord] = useState<HealthRecord | null>(null);

  const [title, setTitle] = useState('');
  const [recordType, setRecordType] =
    useState<HealthRecordType>('General Checkup');
  const [date, setDate] = useState(getTodayIsoDate());
  const [description, setDescription] = useState('');
  const [veterinarianName, setVeterinarianName] = useState('');
  const [clinicName, setClinicName] = useState('');
  const [attachmentUri, setAttachmentUri] = useState<string | null>(null);
  const [errors, setErrors] = useState<{
    title?: string | null;
    date?: string | null;
  }>({});
  const [saving, setSaving] = useState(false);

  const loadRecords = useCallback(async () => {
    if (!petId) return;
    setLoading(true);
    try {
      const data = await getHealthRecordsForPet(petId);
      setRecords(data);
    } finally {
      setLoading(false);
    }
  }, [petId, getHealthRecordsForPet]);

  useFocusEffect(
    useCallback(() => {
      loadRecords();
    }, [loadRecords])
  );

  const filteredRecords = useMemo(() => {
    const list = records.filter(
      (item) =>
        selectedCategory === 'All' || item.recordType === selectedCategory
    );
    return [...list].sort((a, b) =>
      sortOrder === 'desc'
        ? b.date.localeCompare(a.date)
        : a.date.localeCompare(b.date)
    );
  }, [records, selectedCategory, sortOrder]);

  const openAddForm = () => {
    setEditingRecord(null);
    setTitle('');
    setRecordType('General Checkup');
    setDate(getTodayIsoDate());
    setDescription('');
    setVeterinarianName('');
    setClinicName('');
    setAttachmentUri(null);
    setErrors({});
    setFormVisible(true);
  };

  const openEditForm = (rec: HealthRecord) => {
    setDetailRecord(null);
    setEditingRecord(rec);
    setTitle(rec.title);
    setRecordType(rec.recordType);
    setDate(rec.date);
    setDescription(rec.description ?? '');
    setVeterinarianName(rec.veterinarianName ?? '');
    setClinicName(rec.clinicName ?? '');
    setAttachmentUri(rec.attachmentUri ?? null);
    setErrors({});
    setFormVisible(true);
  };

  const handlePickAttachment = async () => {
    const res = await pickHealthAttachment();
    if (res.status === 'success') {
      setAttachmentUri(res.uri);
    } else if (res.status === 'denied' || res.status === 'error') {
      Alert.alert('Attachment', res.message);
    }
  };

  const handleSave = async () => {
    if (!petId) return;
    const titleError = validateRequiredText(title, 'Record title');
    const dateError = validateIsoDateField(date, 'Record date', true);
    setErrors({ title: titleError, date: dateError });
    if (titleError || dateError) return;

    setSaving(true);
    try {
      if (editingRecord) {
        await editHealthRecord(editingRecord.id, {
          title,
          recordType,
          date,
          description: description || null,
          veterinarianName: veterinarianName || null,
          clinicName: clinicName || null,
          attachmentUri,
        });
      } else {
        await addHealthRecord({
          petId,
          title,
          recordType,
          date,
          description: description || null,
          veterinarianName: veterinarianName || null,
          clinicName: clinicName || null,
          attachmentUri,
        });
      }
      setFormVisible(false);
      await loadRecords();
    } catch {
      Alert.alert('Save Error', 'Could not save this health record.');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = (rec: HealthRecord) => {
    Alert.alert(
      'Delete Health Record?',
      `Remove "${rec.title}" from ${pet?.name ?? 'this pet'}?`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: async () => {
            await removeHealthRecord(rec.id);
            setDetailRecord(null);
            await loadRecords();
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
          accessibilityRole="button"
          accessibilityLabel="Go back"
          style={styles.iconBtn}
        >
          <Ionicons name="arrow-back" size={22} color={Palette.charcoal} />
        </Pressable>
        <View style={styles.topCenter}>
          <Text style={styles.topTitle}>Health Records</Text>
          {pet ? <Text style={styles.topSubtitle}>{pet.name}</Text> : null}
        </View>
        <AppButton title="Add" iconName="add" compact onPress={openAddForm} />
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
            User-provided records only. PlayWithPet does not generate veterinary diagnoses or medical advice.
          </Text>
        </View>

        {/* Filter & Sort */}
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          style={styles.horizontalScroll}
          contentContainerStyle={styles.filterRow}
        >
          {FILTER_CATEGORIES.map((cat) => {
            const active = selectedCategory === cat;
            return (
              <Pressable
                key={cat}
                onPress={() => setSelectedCategory(cat)}
                style={[styles.filterChip, active && styles.filterChipActive]}
              >
                <Text
                  style={[
                    styles.filterText,
                    active && styles.filterTextActive,
                  ]}
                >
                  {cat}
                </Text>
              </Pressable>
            );
          })}
        </ScrollView>

        <View style={styles.sortRow}>
          <Text style={styles.countText}>
            {filteredRecords.length} record
            {filteredRecords.length === 1 ? '' : 's'}
          </Text>
          <Pressable
            onPress={() =>
              setSortOrder((prev) => (prev === 'desc' ? 'asc' : 'desc'))
            }
            style={styles.sortBtn}
          >
            <Ionicons
              name="swap-vertical-outline"
              size={15}
              color={Palette.primary}
            />
            <Text style={styles.sortBtnText}>
              {sortOrder === 'desc' ? 'Newest First' : 'Oldest First'}
            </Text>
          </Pressable>
        </View>

        {loading ? (
          <Text style={styles.loadingText}>Loading health records...</Text>
        ) : filteredRecords.length === 0 ? (
          <EmptyState
            iconName="document-text-outline"
            title="No Health Records"
            description={
              selectedCategory === 'All'
                ? 'Log checkups, dental cleanings, allergies, or vet visits here.'
                : `No records found under ${selectedCategory}.`
            }
            actionLabel={
              selectedCategory === 'All' ? 'Add Health Record' : 'Show All'
            }
            onAction={() => {
              if (selectedCategory === 'All') {
                openAddForm();
              } else {
                setSelectedCategory('All');
              }
            }}
          />
        ) : (
          <View style={styles.listGap}>
            {filteredRecords.map((rec) => (
              <Pressable
                key={rec.id}
                onPress={() => setDetailRecord(rec)}
                style={({ pressed }) => [
                  styles.card,
                  pressed && styles.pressed,
                ]}
              >
                <View style={styles.cardTop}>
                  <Badge label={rec.recordType} tone="info" />
                  <Text style={styles.dateText}>
                    {formatDisplayDate(rec.date)}
                  </Text>
                </View>
                <Text style={styles.cardTitle}>{rec.title}</Text>
                {rec.description ? (
                  <Text style={styles.cardDesc} numberOfLines={2}>
                    {rec.description}
                  </Text>
                ) : null}
                <View style={styles.cardFooter}>
                  <Text style={styles.metaText} numberOfLines={1}>
                    {rec.clinicName ||
                      rec.veterinarianName ||
                      'User-entered note'}
                  </Text>
                  <View style={styles.footerRight}>
                    {rec.attachmentUri ? (
                      <Ionicons
                        name="attach"
                        size={16}
                        color={Palette.primary}
                      />
                    ) : null}
                    <Ionicons
                      name="chevron-forward"
                      size={16}
                      color={Palette.mutedText}
                    />
                  </View>
                </View>
              </Pressable>
            ))}
          </View>
        )}
      </ScrollView>

      {/* Detail Modal */}
      <Modal
        visible={Boolean(detailRecord)}
        transparent
        animationType="slide"
        onRequestClose={() => setDetailRecord(null)}
      >
        <View style={styles.backdrop}>
          <View style={styles.sheet}>
            <View style={styles.sheetHeader}>
              <Text style={styles.sheetTitle}>Record Details</Text>
              <Pressable onPress={() => setDetailRecord(null)} hitSlop={8}>
                <Ionicons name="close" size={24} color={Palette.charcoal} />
              </Pressable>
            </View>

            {detailRecord ? (
              <ScrollView contentContainerStyle={styles.sheetBody}>
                <View style={styles.cardTop}>
                  <Badge label={detailRecord.recordType} tone="info" />
                  <Text style={styles.dateText}>
                    {formatDisplayDate(detailRecord.date)}
                  </Text>
                </View>
                <Text style={styles.detailTitle}>{detailRecord.title}</Text>

                {detailRecord.description ? (
                  <Text style={styles.detailDesc}>
                    {detailRecord.description}
                  </Text>
                ) : null}

                <View style={styles.detailMetaBox}>
                  <Text style={styles.detailMetaItem}>
                    Veterinarian: {detailRecord.veterinarianName || 'Not specified'}
                  </Text>
                  <Text style={styles.detailMetaItem}>
                    Clinic: {detailRecord.clinicName || 'Not specified'}
                  </Text>
                </View>

                {detailRecord.attachmentUri ? (
                  <View style={styles.attachmentBox}>
                    <Text style={styles.groupLabel}>Saved Attachment</Text>
                    {isImageFileUri(detailRecord.attachmentUri) &&
                    isLocalMediaAccessible(detailRecord.attachmentUri) ? (
                      <Image
                        source={{ uri: detailRecord.attachmentUri }}
                        style={styles.attachmentImage}
                      />
                    ) : (
                      <View style={styles.fileChip}>
                        <Ionicons
                          name="document-attach-outline"
                          size={18}
                          color={Palette.primary}
                        />
                        <Text style={styles.fileChipText} numberOfLines={1}>
                          {detailRecord.attachmentUri.split('/').pop() ||
                            'Local attachment'}
                        </Text>
                      </View>
                    )}
                  </View>
                ) : null}

                <View style={styles.modalActions}>
                  <AppButton
                    title="Delete"
                    variant="outline"
                    iconName="trash-outline"
                    onPress={() => handleDelete(detailRecord)}
                    style={styles.flexBtn}
                  />
                  <AppButton
                    title="Edit Record"
                    iconName="create-outline"
                    onPress={() => openEditForm(detailRecord)}
                    style={styles.flexBtn}
                  />
                </View>
              </ScrollView>
            ) : null}
          </View>
        </View>
      </Modal>

      {/* Add / Edit Modal */}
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
                {editingRecord ? 'Edit Health Record' : 'Add Health Record'}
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
                label="Title *"
                placeholder="e.g. Annual Wellness Check"
                value={title}
                onChangeText={setTitle}
                error={errors.title}
              />

              <Text style={styles.groupLabel}>Record Category</Text>
              <View style={styles.chipWrap}>
                {RECORD_CATEGORIES.map((cat) => {
                  const selected = recordType === cat;
                  return (
                    <Pressable
                      key={cat}
                      onPress={() => setRecordType(cat)}
                      style={[styles.chip, selected && styles.chipSelected]}
                    >
                      <Text
                        style={[
                          styles.chipText,
                          selected && styles.chipTextSelected,
                        ]}
                      >
                        {cat}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>

              <AppInput
                label="Date * (YYYY-MM-DD)"
                placeholder="2026-12-21"
                value={date}
                onChangeText={setDate}
                error={errors.date}
                leftIcon="calendar-outline"
              />

              <AppInput
                label="Veterinarian Name"
                placeholder="e.g. Dr. Hannah Ortiz"
                value={veterinarianName}
                onChangeText={setVeterinarianName}
              />

              <AppInput
                label="Clinic Name"
                placeholder="e.g. Paws & Claws Veterinary Clinic"
                value={clinicName}
                onChangeText={setClinicName}
              />

              <AppInput
                label="Description / Notes"
                placeholder="Observations, procedures, or instructions..."
                value={description}
                onChangeText={setDescription}
                multiline
              />

              <Text style={styles.groupLabel}>Optional Attachment</Text>
              <View style={styles.attachRow}>
                <AppButton
                  title={attachmentUri ? 'Change File' : 'Attach Image or PDF'}
                  iconName="attach-outline"
                  compact
                  variant="secondary"
                  onPress={handlePickAttachment}
                />
                {attachmentUri ? (
                  <Pressable onPress={() => setAttachmentUri(null)}>
                    <Text style={styles.removeAttachText}>Remove</Text>
                  </Pressable>
                ) : null}
              </View>
              {attachmentUri ? (
                <Text style={styles.attachedName} numberOfLines={1}>
                  Attached: {attachmentUri.split('/').pop()}
                </Text>
              ) : null}

              <View style={styles.modalActions}>
                <AppButton
                  title="Cancel"
                  variant="outline"
                  onPress={() => setFormVisible(false)}
                  style={styles.flexBtn}
                />
                <AppButton
                  title={editingRecord ? 'Save Changes' : 'Save Record'}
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
  horizontalScroll: {
    flexGrow: 0,
    flexShrink: 0,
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
  filterRow: {
    gap: Spacing.sm,
    paddingBottom: Spacing.md,
    alignItems: 'center',
  },
  filterChip: {
    paddingHorizontal: Spacing.md,
    height: 36,
    justifyContent: 'center',
    alignItems: 'center',
    alignSelf: 'center',
    borderRadius: Radius.pill,
    backgroundColor: Palette.white,
    borderWidth: 1,
    borderColor: Palette.borderStrong,
  },
  filterChipActive: {
    backgroundColor: Palette.primary,
    borderColor: Palette.primary,
  },
  filterText: {
    ...Typography.caption,
    fontWeight: '700',
    color: Palette.secondaryText,
  },
  filterTextActive: {
    color: Palette.white,
  },
  sortRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: Spacing.md,
  },
  countText: {
    ...Typography.caption,
    color: Palette.mutedText,
    fontWeight: '600',
  },
  sortBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: Spacing.sm + 2,
    paddingVertical: 6,
    backgroundColor: Palette.white,
    borderRadius: Radius.pill,
    borderWidth: 1,
    borderColor: Palette.border,
  },
  sortBtnText: {
    ...Typography.caption,
    color: Palette.primary,
    fontWeight: '700',
  },
  loadingText: {
    ...Typography.body,
    color: Palette.mutedText,
    textAlign: 'center',
    paddingVertical: Spacing.xxl,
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
  pressed: {
    opacity: 0.92,
  },
  cardTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: Spacing.sm,
  },
  dateText: {
    ...Typography.caption,
    color: Palette.mutedText,
  },
  cardTitle: {
    ...Typography.cardTitle,
    color: Palette.charcoal,
  },
  cardDesc: {
    ...Typography.body,
    color: Palette.secondaryText,
    marginTop: 4,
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
  metaText: {
    ...Typography.caption,
    color: Palette.mutedText,
    flex: 1,
  },
  footerRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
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
  detailTitle: {
    ...Typography.screenTitle,
    color: Palette.charcoal,
    marginBottom: Spacing.sm,
  },
  detailDesc: {
    ...Typography.body,
    color: Palette.secondaryText,
    lineHeight: 22,
    marginBottom: Spacing.lg,
  },
  detailMetaBox: {
    backgroundColor: Palette.white,
    borderRadius: Radius.md,
    padding: Spacing.md,
    gap: 6,
    borderWidth: 1,
    borderColor: Palette.border,
    marginBottom: Spacing.lg,
  },
  detailMetaItem: {
    ...Typography.body,
    color: Palette.charcoal,
  },
  attachmentBox: {
    marginBottom: Spacing.lg,
  },
  attachmentImage: {
    width: '100%',
    height: 180,
    borderRadius: Radius.md,
    backgroundColor: Palette.border,
  },
  fileChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    backgroundColor: Palette.white,
    padding: Spacing.md,
    borderRadius: Radius.md,
    borderWidth: 1,
    borderColor: Palette.border,
  },
  fileChipText: {
    ...Typography.body,
    color: Palette.charcoal,
    flex: 1,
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
  attachRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
    marginBottom: Spacing.sm,
  },
  removeAttachText: {
    ...Typography.caption,
    color: Palette.primary,
    fontWeight: '700',
  },
  attachedName: {
    ...Typography.caption,
    color: Palette.success,
    marginBottom: Spacing.md,
  },
  modalActions: {
    flexDirection: 'row',
    gap: Spacing.md,
    marginTop: Spacing.md,
  },
  flexBtn: {
    flex: 1,
  },
});
