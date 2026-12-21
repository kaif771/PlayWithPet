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
import { Pet, PostCategory } from '@/types';
import { validateRequiredText } from '@/utils/validation';

const POST_CATEGORIES: Exclude<PostCategory, 'All'>[] = [
  'Moments',
  'Playdates',
  'Health Tips',
  'Adoption',
];

interface CreatePostModalProps {
  visible: boolean;
  pets: Pet[];
  onClose: () => void;
  onSubmit: (payload: {
    content: string;
    category: Exclude<PostCategory, 'All'>;
    petName: string;
    petBreed: string;
    petType: Pet['species'];
  }) => void;
}

export function CreatePostModal({
  visible,
  pets,
  onClose,
  onSubmit,
}: CreatePostModalProps) {
  const defaultPet = pets[0];
  const [selectedPetId, setSelectedPetId] = useState<string>(defaultPet?.id ?? '');
  const [category, setCategory] =
    useState<Exclude<PostCategory, 'All'>>('Moments');
  const [content, setContent] = useState('');
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (visible) {
      setSelectedPetId(pets[0]?.id ?? '');
      setCategory('Moments');
      setContent('');
      setError(null);
    }
  }, [visible, pets]);

  const handlePublish = () => {
    const contentError = validateRequiredText(content, 'Post message');
    setError(contentError);
    if (contentError) return;

    const chosenPet = pets.find((p) => p.id === selectedPetId) ?? pets[0];
    onSubmit({
      content,
      category,
      petName: chosenPet?.name ?? 'My Pet',
      petBreed: chosenPet?.breed ?? 'Companion',
      petType: chosenPet?.species ?? 'Dog',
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
            <Text style={styles.headerTitle}>Share a Community Post</Text>
            <Pressable onPress={onClose} hitSlop={8} accessibilityLabel="Close composer">
              <Ionicons name="close" size={24} color={Palette.charcoal} />
            </Pressable>
          </View>

          <ScrollView
            keyboardShouldPersistTaps="handled"
            contentContainerStyle={styles.body}
          >
            {pets.length > 0 ? (
              <>
                <Text style={styles.label}>Posting about</Text>
                <View style={styles.chipRow}>
                  {pets.map((pet) => {
                    const selected = pet.id === selectedPetId;
                    return (
                      <Pressable
                        key={pet.id}
                        onPress={() => setSelectedPetId(pet.id)}
                        style={[styles.chip, selected && styles.chipSelected]}
                      >
                        <Text
                          style={[
                            styles.chipText,
                            selected && styles.chipTextSelected,
                          ]}
                        >
                          {pet.name}
                        </Text>
                      </Pressable>
                    );
                  })}
                </View>
              </>
            ) : null}

            <Text style={styles.label}>Category</Text>
            <View style={styles.chipRow}>
              {POST_CATEGORIES.map((cat) => {
                const selected = cat === category;
                return (
                  <Pressable
                    key={cat}
                    onPress={() => setCategory(cat)}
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
              label="What's new with your pet? *"
              placeholder="Share a walk update, playdate invite, or care tip..."
              value={content}
              onChangeText={setContent}
              error={error}
              multiline
            />

            <Text style={styles.helperNote}>
              Posts are stored locally in this Phase 1 demo session.
            </Text>

            <View style={styles.footer}>
              <AppButton
                title="Cancel"
                variant="outline"
                onPress={onClose}
                style={styles.cancelBtn}
              />
              <AppButton
                title="Publish Post"
                iconName="send-outline"
                onPress={handlePublish}
                style={styles.publishBtn}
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
    maxHeight: '85%',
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
  body: {
    padding: Spacing.xl,
    paddingBottom: Spacing.xxxl,
  },
  label: {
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
  helperNote: {
    ...Typography.caption,
    color: Palette.mutedText,
    marginBottom: Spacing.lg,
  },
  footer: {
    flexDirection: 'row',
    gap: Spacing.md,
  },
  cancelBtn: {
    flex: 1,
  },
  publishBtn: {
    flex: 1.4,
  },
});
