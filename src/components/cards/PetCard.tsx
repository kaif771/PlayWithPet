import { Ionicons } from '@expo/vector-icons';
import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { Badge } from '@/components/common/Badge';
import {
  getPaletteIndexFromId,
  PetAvatar,
} from '@/components/common/PetAvatar';
import { Palette, PastelCardSequence } from '@/constants/colors';
import { Radius, Spacing, Typography } from '@/constants/spacing';
import { Pet } from '@/types';
import { calculateAgeFromDob } from '@/utils/dateUtils';

interface PetCardProps {
  pet: Pet;
  vaccineCount?: number;
  variant?: 'default' | 'featured';
  onPress: () => void;
  onEdit?: () => void;
  onDelete?: () => void;
}

export function PetCard({
  pet,
  vaccineCount,
  variant = 'default',
  onPress,
  onEdit,
  onDelete,
}: PetCardProps) {
  const ageLabel = calculateAgeFromDob(pet.dateOfBirth);
  const weightLabel = `${pet.weight} ${pet.weightUnit}`;
  const paletteIdx = getPaletteIndexFromId(pet.id || pet.name);
  const pastel = PastelCardSequence[paletteIdx % PastelCardSequence.length];
  const isFeatured = variant === 'featured';

  return (
    <View
      style={[
        styles.card,
        { backgroundColor: pastel.bg },
        isFeatured && styles.featuredCard,
      ]}
    >
      <Pressable
        onPress={onPress}
        accessibilityRole="button"
        accessibilityLabel={`View profile for ${pet.name}`}
        style={({ pressed }) => [styles.topRow, pressed && styles.pressed]}
      >
        <PetAvatar
          name={pet.name}
          type={pet.species}
          photoUri={pet.photoUri}
          paletteIndex={paletteIdx}
          size={isFeatured ? 68 : 60}
        />
        <View style={styles.infoCol}>
          <View style={styles.nameRow}>
            <Text style={styles.name} numberOfLines={1}>
              {pet.name}
            </Text>
            <View style={styles.badgesRow}>
              {pet.isDemo ? <Badge label="Demo" tone="info" /> : null}
              <Text style={[styles.speciesText, { color: pastel.tint }]}>
                {pet.species}
              </Text>
            </View>
          </View>
          <Text style={styles.breed} numberOfLines={1}>
            {pet.breed}
          </Text>
          <Text style={styles.metaSummary} numberOfLines={1}>
            {ageLabel} • {pet.gender} • {weightLabel}
          </Text>
        </View>
      </Pressable>

      <View style={styles.footer}>
        {onEdit || onDelete ? (
          <View style={styles.quickButtons}>
            {onEdit ? (
              <Pressable
                onPress={onEdit}
                hitSlop={8}
                accessibilityRole="button"
                accessibilityLabel={`Edit ${pet.name}`}
                style={({ pressed }) => [styles.textAction, pressed && styles.pressed]}
              >
                <Ionicons
                  name="create-outline"
                  size={15}
                  color={Palette.charcoal}
                />
                <Text style={styles.textActionLabel}>Edit</Text>
              </Pressable>
            ) : null}
            {onDelete ? (
              <Pressable
                onPress={onDelete}
                hitSlop={8}
                accessibilityRole="button"
                accessibilityLabel={`Delete ${pet.name}`}
                style={({ pressed }) => [styles.textAction, pressed && styles.pressed]}
              >
                <Ionicons
                  name="trash-outline"
                  size={15}
                  color={Palette.danger}
                />
                <Text style={[styles.textActionLabel, { color: Palette.danger }]}>
                  Delete
                </Text>
              </Pressable>
            ) : null}
          </View>
        ) : (
          <Pressable
            onPress={onPress}
            accessibilityRole="button"
            accessibilityLabel={`Health status for ${pet.name}`}
            style={({ pressed }) => [styles.healthTag, pressed && styles.pressed]}
          >
            <Ionicons name="shield-checkmark-outline" size={14} color={pastel.tint} />
            <Text style={[styles.healthText, { color: pastel.tint }]}>
              {typeof vaccineCount === 'number'
                ? `${vaccineCount} saved vaccine${vaccineCount === 1 ? '' : 's'}`
                : 'Digital health profile'}
            </Text>
          </Pressable>
        )}

        <Pressable
          onPress={onPress}
          hitSlop={8}
          accessibilityRole="button"
          accessibilityLabel={`View ${pet.name}`}
          style={({ pressed }) => [styles.viewLink, pressed && styles.pressed]}
        >
          <Text style={styles.viewLinkText}>Profile</Text>
          <Ionicons name="arrow-forward" size={14} color={Palette.charcoal} />
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    borderRadius: Radius.lg,
    padding: Spacing.lg,
  },
  featuredCard: {
    borderWidth: 1,
    borderColor: 'rgba(233, 144, 0, 0.28)',
  },
  pressed: {
    opacity: 0.85,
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
  speciesText: {
    ...Typography.micro,
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  breed: {
    ...Typography.bodyMedium,
    color: Palette.charcoal,
    opacity: 0.82,
    marginTop: 1,
  },
  metaSummary: {
    ...Typography.caption,
    color: Palette.secondaryText,
    marginTop: 4,
  },
  footer: {
    marginTop: Spacing.md,
    paddingTop: Spacing.sm + 2,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: 'rgba(37, 37, 37, 0.12)',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: Spacing.sm,
  },
  quickButtons: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.lg,
  },
  textAction: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingVertical: 4,
  },
  textActionLabel: {
    ...Typography.caption,
    fontWeight: '700',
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
    fontWeight: '700',
  },
  viewLink: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingVertical: 4,
  },
  viewLinkText: {
    ...Typography.caption,
    fontWeight: '700',
    color: Palette.charcoal,
  },
});
