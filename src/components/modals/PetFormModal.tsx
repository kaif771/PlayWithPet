import { Ionicons } from '@expo/vector-icons';
import React, { useEffect, useState } from 'react';
import {
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';

import { AppButton } from '@/components/common/AppButton';
import { AppInput } from '@/components/common/AppInput';
import { Palette } from '@/constants/colors';
import { Radius, Spacing, Typography } from '@/constants/spacing';
import { Pet, PetGender, PetType } from '@/types';
import { validateRequiredText } from '@/utils/validation';

const PET_TYPES: PetType[] = ['Dog', 'Cat', 'Bird', 'Rabbit', 'Other'];
const PET_GENDERS: PetGender[] = ['Male', 'Female'];

export interface PetFormValues {
  name: string;
  type: PetType;
  breed: string;
  age: string;
  gender: PetGender;
  weight: string;
  dietaryNotes: string;
  healthSummary: string;
}

interface PetFormModalProps {
  visible: boolean;
  initialPet?: Pet | null;
  onClose: () => void;
  onSubmit: (values: PetFormValues) => void;
}

export function PetFormModal({
  visible,
  initialPet,
  onClose,
  onSubmit,
}: PetFormModalProps) {
  const isEditing = Boolean(initialPet);

  const [name, setName] = useState('');
  const [type, setType] = useState<PetType>('Dog');
  const [breed, setBreed] = useState('');
  const [age, setAge] = useState('');
  const [gender, setGender] = useState<PetGender>('Male');
  const [weight, setWeight] = useState('');
  const [dietaryNotes, setDietaryNotes] = useState('');
  const [healthSummary, setHealthSummary] = useState('');
  const [errors, setErrors] = useState<Record<string, string | null>>({});

  useEffect(() => {
    if (visible) {
      setName(initialPet?.name ?? '');
      setType(initialPet?.type ?? 'Dog');
      setBreed(initialPet?.breed ?? '');
      setAge(initialPet?.age ?? '');
      setGender(initialPet?.gender ?? 'Male');
      setWeight(initialPet?.weight ?? '');
      setDietaryNotes(initialPet?.dietaryNotes ?? '');
      setHealthSummary(initialPet?.healthSummary ?? '');
      setErrors({});
    }
  }, [visible, initialPet]);

  const handleSave = () => {
    const nextErrors = {
      name: validateRequiredText(name, 'Pet name'),
      breed: validateRequiredText(breed, 'Breed'),
      age: validateRequiredText(age, 'Age'),
    };
    setErrors(nextErrors);

    if (nextErrors.name || nextErrors.breed || nextErrors.age) {
      return;
    }

    onSubmit({
      name,
      type,
      breed,
      age,
      gender,
      weight,
      dietaryNotes,
      healthSummary,
    });
    onClose();
  };

  return (
    <Modal
      visible={visible}
      animationType="slide"
      transparent
      onRequestClose={onClose}
    >
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        style={styles.backdrop}
      >
        <View style={styles.sheet}>
          <View style={styles.header}>
            <Text style={styles.headerTitle}>
              {isEditing ? 'Edit Pet Profile' : 'Add a New Pet'}
            </Text>
            <Pressable onPress={onClose} hitSlop={8} accessibilityLabel="Close form">
              <Ionicons name="close" size={24} color={Palette.charcoal} />
            </Pressable>
          </View>

          <ScrollView
            showsVerticalScrollIndicator={false}
            keyboardShouldPersistTaps="handled"
            contentContainerStyle={styles.scrollContent}
          >
            <AppInput
              label="Pet Name *"
              placeholder="e.g. Bella"
              value={name}
              onChangeText={setName}
              error={errors.name}
              leftIcon="paw-outline"
            />

            <Text style={styles.groupLabel}>Pet Type</Text>
            <View style={styles.chipRow}>
              {PET_TYPES.map((item) => {
                const selected = type === item;
                return (
                  <Pressable
                    key={item}
                    onPress={() => setType(item)}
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
              onChangeText={setBreed}
              error={errors.breed}
            />

            <View style={styles.row}>
              <View style={styles.halfCol}>
                <AppInput
                  label="Age *"
                  placeholder="e.g. 2 years"
                  value={age}
                  onChangeText={setAge}
                  error={errors.age}
                />
              </View>
              <View style={styles.halfCol}>
                <AppInput
                  label="Weight"
                  placeholder="e.g. 14 kg"
                  value={weight}
                  onChangeText={setWeight}
                />
              </View>
            </View>

            <Text style={styles.groupLabel}>Gender</Text>
            <View style={styles.chipRow}>
              {PET_GENDERS.map((g) => {
                const selected = gender === g;
                return (
                  <Pressable
                    key={g}
                    onPress={() => setGender(g)}
                    style={[styles.chip, selected && styles.chipSelected]}
                  >
                    <Text
                      style={[
                        styles.chipText,
                        selected && styles.chipTextSelected,
                      ]}
                    >
                      {g}
                    </Text>
                  </Pressable>
                );
              })}
            </View>

            <AppInput
              label="Dietary Notes"
              placeholder="Feeding schedule, allergies, or treats..."
              value={dietaryNotes}
              onChangeText={setDietaryNotes}
              multiline
            />

            <AppInput
              label="Health Summary"
              placeholder="General wellness notes..."
              value={healthSummary}
              onChangeText={setHealthSummary}
              multiline
            />

            <View style={styles.footerActions}>
              <AppButton
                title="Cancel"
                variant="outline"
                onPress={onClose}
                style={styles.cancelBtn}
              />
              <AppButton
                title={isEditing ? 'Save Changes' : 'Add Pet'}
                onPress={handleSave}
                style={styles.saveBtn}
              />
            </View>
          </ScrollView>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

const styles = StyleSheet.create({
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
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: Spacing.xl,
    paddingBottom: Spacing.md,
    borderBottomWidth: 1,
    borderBottomColor: Palette.border,
  },
  headerTitle: {
    ...Typography.sectionTitle,
    color: Palette.charcoal,
  },
  scrollContent: {
    padding: Spacing.xl,
    paddingBottom: Spacing.xxxl,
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
  row: {
    flexDirection: 'row',
    gap: Spacing.md,
  },
  halfCol: {
    flex: 1,
  },
  footerActions: {
    flexDirection: 'row',
    gap: Spacing.md,
    marginTop: Spacing.sm,
  },
  cancelBtn: {
    flex: 1,
  },
  saveBtn: {
    flex: 1.4,
  },
});
