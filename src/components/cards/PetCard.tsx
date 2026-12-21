import { Ionicons } from '@expo/vector-icons';
import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { Badge } from '@/components/common/Badge';
import { PetAvatar } from '@/components/common/PetAvatar';
import { Palette } from '@/constants/colors';
import { Radius, Shadows, Spacing, Typography } from '@/constants/spacing';
import { Pet } from '@/types';
import { calculateAgeFromDob } from '@/utils/dateUtils';

interface PetCardProps {
  pet: Pet;
  onPress: () => void;
  onEdit?: () => void;
  onDelete?: () => void;
  variant?: 'featured' | 'list';
  vaccineCount?: number;
}

export function PetCard({
  pet,
  onPress,
  onEdit,
  onDelete,
  variant = 'list',
  vaccineCount,
}: PetCardProps) {
  const isFeatured = variant === 'featured';
  const ageLabel = calculateAgeFromDob(pet.dateOfBirth);
  const weightLabel = `${pet.weight} ${pet.weightUnit}`;

  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={`View profile for ${pet.name}`}
      style={({ pressed }) => [
        styles.card,
        isFeatured && styles.featuredCard,
        pressed && styles.pressed,
      ]}
    >
      <View style={styles.topRow}>
        <PetAvatar
          name={pet.name}
          type={pet.species}
          photoUri={pet.photoUri}
          size={isFeatured ? 66 : 60}
          showInitialBadge
        />
        <View style={styles.infoCol}>
          <View style={styles.nameRow}>
            <Text style={styles.name} numberOfLines={1}>
              {pet.name}
            </Text>
            <View style={styles.badgesRow}>
              {pet.isDemo ? <Badge label="Demo" tone="info" /> : null}
              <Badge label={pet.species} tone="primary" />
            </View>
          </View>
          <Text style={styles.breed} numberOfLines={1}>
            {pet.breed}
          </Text>
          <View style={styles.metaRow}>
            <View style={styles.metaItem}>
              <Ionicons
                name="calendar-outline"
                size={13}
                color={Palette.mutedText}
              />
              <Text style={styles.metaText}>{ageLabel}</Text>
            </View>
            <View style={styles.dot} />
            <View style={styles.metaItem}>
              <Ionicons
                name={
                  pet.gender === 'Male'
                    ? 'male-outline'
                    : pet.gender === 'Female'
                      ? 'female-outline'
                      : 'help-circle-outline'
                }
                size={13}
                color={Palette.mutedText}
              />
              <Text style={styles.metaText}>{pet.gender}</Text>
            </View>
            <View style={styles.dot} />
            <Text style={styles.metaText}>{weightLabel}</Text>
          </View>
        </View>
      </View>

      <View style={styles.footer}>
        {onEdit || onDelete ? (
          <View style={styles.quickButtons}>
            {onEdit ? (
              <Pressable
                onPress={onEdit}
                hitSlop={6}
                accessibilityRole="button"
                accessibilityLabel={`Edit ${pet.name}`}
                style={styles.iconAction}
              >
                <Ionicons
                  name="create-outline"
                  size={16}
                  color={Palette.charcoal}
                />
                <Text style={styles.iconActionText}>Edit</Text>
              </Pressable>
            ) : null}
            {onDelete ? (
              <Pressable
                onPress={onDelete}
                hitSlop={6}
                accessibilityRole="button"
                accessibilityLabel={`Delete ${pet.name}`}
                style={styles.iconAction}
              >
                <Ionicons
                  name="trash-outline"
                  size={16}
                  color={Palette.primary}
                />
                <Text style={[styles.iconActionText, { color: Palette.primary }]}>
                  Delete
                </Text>
              </Pressable>
            ) : null}
          </View>
        ) : (
          <View style={styles.healthTag}>
            <Ionicons
              name="shield-checkmark"
              size={14}
              color={Palette.success}
            />
            <Text style={styles.healthText}>
              {typeof vaccineCount === 'number'
                ? `${vaccineCount} saved vaccine${vaccineCount === 1 ? '' : 's'}`
                : 'Digital health profile'}
            </Text>
          </View>
        )}

        <View style={styles.actionRow}>
          <Text style={styles.actionText}>View Profile</Text>
          <Ionicons name="chevron-forward" size={16} color={Palette.primary} />
        </View>
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: Palette.white,
    borderRadius: Radius.lg,
    padding: Spacing.lg,
    borderWidth: 1,
    borderColor: Palette.border,
    ...Shadows.card,
  },
  featuredCard: {
    borderColor: '#F7D4D4',
    backgroundColor: Palette.white,
  },
  pressed: {
    opacity: 0.92,
  },
  topRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  infoCol: {
    flex: 1,
    marginLeft: Spacing.md + 2,
  },
  nameRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: Spacing.sm,
  },
  name: {
    ...Typography.sectionTitle,
    color: Palette.charcoal,
    flexShrink: 1,
  },
  badgesRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  breed: {
    ...Typography.bodyMedium,
    color: Palette.secondaryText,
    marginTop: 2,
  },
  metaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    marginTop: Spacing.xs + 2,
    gap: 6,
  },
  metaItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  metaText: {
    ...Typography.caption,
    color: Palette.mutedText,
  },
  dot: {
    width: 3,
    height: 3,
    borderRadius: 1.5,
    backgroundColor: Palette.borderStrong,
  },
  footer: {
    marginTop: Spacing.md,
    paddingTop: Spacing.md,
    borderTopWidth: 1,
    borderTopColor: Palette.border,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: Spacing.sm,
  },
  quickButtons: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
  },
  iconAction: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingVertical: 4,
    paddingHorizontal: 6,
    borderRadius: Radius.sm,
    backgroundColor: Palette.background,
  },
  iconActionText: {
    ...Typography.caption,
    fontWeight: '600',
    color: Palette.charcoal,
  },
  healthTag: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    flexShrink: 1,
  },
  healthText: {
    ...Typography.caption,
    color: Palette.success,
    fontWeight: '600',
  },
  actionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 2,
  },
  actionText: {
    ...Typography.caption,
    fontWeight: '700',
    color: Palette.primary,
  },
});
