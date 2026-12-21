import { Ionicons } from '@expo/vector-icons';
import React, { useState } from 'react';
import {
  Alert,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';

import { AppButton } from '@/components/common/AppButton';
import { AppInput } from '@/components/common/AppInput';
import { PetAvatar } from '@/components/common/PetAvatar';
import { Palette } from '@/constants/colors';
import { Radius, Shadows, Spacing, Typography } from '@/constants/spacing';
import {
  pickPetPhotoFromLibrary,
  takePetPhotoWithCamera,
} from '@/services/imageService';
import { Pet, PetGender, PetSpecies, WeightUnit } from '@/types';
import { calculateAgeFromDob, isValidIsoDate } from '@/utils/dateUtils';
import {
  validateIsoDateField,
  validatePositiveNumber,
  validateRequiredText,
} from '@/utils/validation';

const SPECIES_LIST: PetSpecies[] = ['Dog', 'Cat', 'Bird', 'Rabbit', 'Other'];
const GENDER_LIST: PetGender[] = ['Male', 'Female', 'Unknown'];
const WEIGHT_UNITS: WeightUnit[] = ['kg', 'lbs'];

export interface PetFormSubmitValues {
  name: string;
  species: PetSpecies;
  breed: string;
  dateOfBirth: string;
  gender: PetGender;
  weight: number;
  weightUnit: WeightUnit;
  color: string | null;
  photoUri: string | null;
  notes: string | null;
}

interface PetFormProps {
  initialPet?: Pet | null;
  submitLabel: string;
  onSubmit: (values: PetFormSubmitValues) => Promise<void>;
  onCancel: () => void;
}

export function PetForm({
  initialPet,
  submitLabel,
  onSubmit,
  onCancel,
}: PetFormProps) {
  const [name, setName] = useState(initialPet?.name ?? '');
  const [species, setSpecies] = useState<PetSpecies>(
    initialPet?.species ?? 'Dog'
  );
  const [breed, setBreed] = useState(initialPet?.breed ?? '');
  const [dateOfBirth, setDateOfBirth] = useState(
    initialPet?.dateOfBirth ?? ''
  );
  const [gender, setGender] = useState<PetGender>(
    initialPet?.gender ?? 'Male'
  );
  const [weightText, setWeightText] = useState(
    initialPet ? String(initialPet.weight) : ''
  );
  const [weightUnit, setWeightUnit] = useState<WeightUnit>(
    initialPet?.weightUnit ?? 'kg'
  );
  const [color, setColor] = useState(initialPet?.color ?? '');
  const [photoUri, setPhotoUri] = useState<string | null>(
    initialPet?.photoUri ?? null
  );
  const [notes, setNotes] = useState(initialPet?.notes ?? '');
  const [saving, setSaving] = useState(false);

  const [errors, setErrors] = useState<{
    name?: string | null;
    breed?: string | null;
    dateOfBirth?: string | null;
    weight?: string | null;
  }>({});

  const calculatedAge = isValidIsoDate(dateOfBirth)
    ? calculateAgeFromDob(dateOfBirth)
    : null;

  const handlePickLibrary = async () => {
    const res = await pickPetPhotoFromLibrary();
    if (res.status === 'success') {
      setPhotoUri(res.uri);
    } else if (res.status === 'denied' || res.status === 'error') {
      Alert.alert('Photo Selection', res.message);
    }
  };

  const handleTakePhoto = async () => {
    const res = await takePetPhotoWithCamera();
    if (res.status === 'success') {
      setPhotoUri(res.uri);
    } else if (res.status === 'denied' || res.status === 'error') {
      Alert.alert('Camera Unavailable', res.message);
    }
  };

  const handleSave = async () => {
    const nameError = validateRequiredText(name, 'Pet name');
    const breedError = validateRequiredText(breed, 'Breed');
    const dobError = validateIsoDateField(dateOfBirth, 'Date of birth', true);
    const weightError = validatePositiveNumber(weightText, 'Weight');

    setErrors({
      name: nameError,
      breed: breedError,
      dateOfBirth: dobError,
      weight: weightError,
    });

    if (nameError || breedError || dobError || weightError) {
      return;
    }

    setSaving(true);
    try {
      await onSubmit({
        name: name.trim(),
        species,
        breed: breed.trim(),
        dateOfBirth: dateOfBirth.trim(),
        gender,
        weight: Number(weightText.trim()),
        weightUnit,
        color: color.trim() || null,
        photoUri,
        notes: notes.trim() || null,
      });
    } finally {
      setSaving(false);
    }
  };

  return (
    <KeyboardAvoidingView
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      style={styles.flex}
    >
      <ScrollView
        contentContainerStyle={styles.scrollContent}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        {/* Photo Picker Card */}
        <View style={styles.photoCard}>
          <PetAvatar
            name={name || 'Pet'}
            type={species}
            photoUri={photoUri}
            size={84}
          />
          <View style={styles.photoActionsCol}>
            <Text style={styles.photoTitle}>
              {photoUri ? 'Pet Profile Photo' : 'Add Pet Photo'}
            </Text>
            <Text style={styles.photoSubtitle}>
              Stored locally on your device
            </Text>
            <View style={styles.photoButtonsRow}>
              <AppButton
                title={photoUri ? 'Replace' : 'Choose Photo'}
                iconName="images-outline"
                compact
                variant="secondary"
                onPress={handlePickLibrary}
              />
              <AppButton
                title="Camera"
                iconName="camera-outline"
                compact
                variant="outline"
                onPress={handleTakePhoto}
              />
              {photoUri ? (
                <Pressable
                  onPress={() => setPhotoUri(null)}
                  hitSlop={8}
                  accessibilityRole="button"
                  accessibilityLabel="Remove pet photo"
                  style={styles.removePhotoBtn}
                >
                  <Ionicons
                    name="trash-outline"
                    size={16}
                    color={Palette.primary}
                  />
                </Pressable>
              ) : null}
            </View>
          </View>
        </View>

        <View style={styles.formCard}>
          <AppInput
            label="Pet Name *"
            placeholder="e.g. Bella"
            value={name}
            onChangeText={(text) => {
              setName(text);
              if (errors.name) setErrors((e) => ({ ...e, name: null }));
            }}
            error={errors.name}
            leftIcon="paw-outline"
          />

          <Text style={styles.groupLabel}>Species *</Text>
          <View style={styles.chipRow}>
            {SPECIES_LIST.map((item) => {
              const selected = species === item;
              return (
                <Pressable
                  key={item}
                  onPress={() => setSpecies(item)}
                  accessibilityRole="button"
                  accessibilityState={{ selected }}
                  style={[styles.chip, selected && styles.chipSelected]}
                >
                  <Text
                    style={[
                      styles.chipText,
                      selected && styles.chipTextSelected,
                    ]}
                  >
                    {item}
                  </Text>
                </Pressable>
              );
            })}
          </View>

          <AppInput
            label="Breed *"
            placeholder="e.g. Golden Retriever"
            value={breed}
            onChangeText={(text) => {
              setBreed(text);
              if (errors.breed) setErrors((e) => ({ ...e, breed: null }));
            }}
            error={errors.breed}
          />

          <AppInput
            label="Date of Birth * (YYYY-MM-DD)"
            placeholder="2024-06-15"
            value={dateOfBirth}
            onChangeText={(text) => {
              setDateOfBirth(text);
              if (errors.dateOfBirth) {
                setErrors((e) => ({ ...e, dateOfBirth: null }));
              }
            }}
            error={errors.dateOfBirth}
            leftIcon="calendar-outline"
            autoCapitalize="none"
          />
          {calculatedAge ? (
            <View style={styles.ageHintRow}>
              <Ionicons
                name="checkmark-circle"
                size={15}
                color={Palette.success}
              />
              <Text style={styles.ageHintText}>
                Calculated age: {calculatedAge}
              </Text>
            </View>
          ) : null}

          <Text style={styles.groupLabel}>Gender</Text>
          <View style={styles.chipRow}>
            {GENDER_LIST.map((item) => {
              const selected = gender === item;
              return (
                <Pressable
                  key={item}
                  onPress={() => setGender(item)}
                  accessibilityRole="button"
                  accessibilityState={{ selected }}
                  style={[styles.chip, selected && styles.chipSelected]}
                >
                  <Text
                    style={[
                      styles.chipText,
                      selected && styles.chipTextSelected,
                    ]}
                  >
                    {item}
                  </Text>
                </Pressable>
              );
            })}
          </View>

          <View style={styles.weightRow}>
            <View style={styles.weightInputCol}>
              <AppInput
                label="Weight *"
                placeholder="e.g. 24.5"
                value={weightText}
                onChangeText={(text) => {
                  setWeightText(text);
                  if (errors.weight) setErrors((e) => ({ ...e, weight: null }));
                }}
                error={errors.weight}
                keyboardType="decimal-pad"
              />
            </View>
            <View style={styles.unitCol}>
              <Text style={styles.groupLabel}>Unit</Text>
              <View style={styles.unitToggle}>
                {WEIGHT_UNITS.map((u) => {
                  const selected = weightUnit === u;
                  return (
                    <Pressable
                      key={u}
                      onPress={() => setWeightUnit(u)}
                      style={[
                        styles.unitBtn,
                        selected && styles.unitBtnSelected,
                      ]}
                    >
                      <Text
                        style={[
                          styles.unitText,
                          selected && styles.unitTextSelected,
                        ]}
                      >
                        {u}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>
            </View>
          </View>

          <AppInput
            label="Coat / Feather Color"
            placeholder="e.g. Golden, Tuxedo Black & White"
            value={color}
            onChangeText={setColor}
          />

          <AppInput
            label="Additional Notes"
            placeholder="Diet preferences, microchip number, or temperament notes..."
            value={notes}
            onChangeText={setNotes}
            multiline
          />
        </View>

        <View style={styles.footerRow}>
          <AppButton
            title="Cancel"
            variant="outline"
            onPress={onCancel}
            style={styles.cancelBtn}
          />
          <AppButton
            title={submitLabel}
            onPress={handleSave}
            loading={saving}
            style={styles.saveBtn}
          />
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  flex: {
    flex: 1,
  },
  scrollContent: {
    paddingHorizontal: Spacing.xl,
    paddingBottom: Spacing.xxxl,
    gap: Spacing.lg,
  },
  photoCard: {
    backgroundColor: Palette.white,
    borderRadius: Radius.lg,
    padding: Spacing.lg,
    borderWidth: 1,
    borderColor: Palette.border,
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md + 2,
    ...Shadows.card,
  },
  photoActionsCol: {
    flex: 1,
  },
  photoTitle: {
    ...Typography.cardTitle,
    color: Palette.charcoal,
  },
  photoSubtitle: {
    ...Typography.caption,
    color: Palette.mutedText,
    marginTop: 2,
    marginBottom: Spacing.sm + 2,
  },
  photoButtonsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: Spacing.sm,
  },
  removePhotoBtn: {
    width: 36,
    height: 36,
    borderRadius: Radius.sm,
    backgroundColor: Palette.primarySoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  formCard: {
    backgroundColor: Palette.white,
    borderRadius: Radius.lg,
    padding: Spacing.lg,
    borderWidth: 1,
    borderColor: Palette.border,
    ...Shadows.card,
  },
  groupLabel: {
    ...Typography.bodyMedium,
    color: Palette.charcoal,
    marginBottom: Spacing.sm,
  },
  chipRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Spacing.sm,
    marginBottom: Spacing.md,
  },
  chip: {
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.sm,
    borderRadius: Radius.pill,
    backgroundColor: Palette.background,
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
  ageHintRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginTop: -Spacing.sm,
    marginBottom: Spacing.md,
  },
  ageHintText: {
    ...Typography.caption,
    color: Palette.success,
    fontWeight: '600',
  },
  weightRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: Spacing.md,
  },
  weightInputCol: {
    flex: 1.4,
  },
  unitCol: {
    flex: 1,
  },
  unitToggle: {
    flexDirection: 'row',
    backgroundColor: Palette.background,
    borderRadius: Radius.md,
    borderWidth: 1,
    borderColor: Palette.borderStrong,
    padding: 3,
    minHeight: 48,
    alignItems: 'center',
  },
  unitBtn: {
    flex: 1,
    height: 40,
    borderRadius: Radius.sm + 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  unitBtnSelected: {
    backgroundColor: Palette.primary,
  },
  unitText: {
    ...Typography.bodyMedium,
    color: Palette.secondaryText,
  },
  unitTextSelected: {
    color: Palette.white,
  },
  footerRow: {
    flexDirection: 'row',
    gap: Spacing.md,
  },
  cancelBtn: {
    flex: 1,
  },
  saveBtn: {
    flex: 1.5,
  },
});
