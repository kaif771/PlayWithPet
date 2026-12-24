import { Ionicons } from '@expo/vector-icons';
import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { Badge } from '@/components/common/Badge';
import { getPaletteIndexFromId, PetAvatar } from '@/components/common/PetAvatar';
import { Palette, PastelCardSequence } from '@/constants/colors';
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
  const paletteIdx = getPaletteIndexFromId(pet.id || pet.name);
  const pastel = PastelCardSequence[paletteIdx % PastelCardSequence.length];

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
          size={isFeatured ? 70 : 62}
          showInitialBadge
        />
        <View style={styles.infoCol}>
          <View style={styles.nameRow}>
            <Text style={styles.name} numberOfLines={1}>
              {pet.name}
            </Text>
            <View style={styles.badgesRow}>
              {pet.isDemo ? <Badge label="Demo" tone="info" /> : null}
              <View style={styles.speciesPill}>
                <Text style={styles.speciesPillText}>{pet.species}</Text>
              </View>
            </View>
          </View>
          <Text style={styles.breed} numberOfLines={1}>
            {pet.breed}
          </Text>
          <View style={styles.metaRow}>
            <View style={styles.metaPill}>
              <Ionicons
                name="calendar-outline"
                size={12}
                color={Palette.charcoal}
              />
              <Text style={styles.metaText}>{ageLabel}</Text>
            </View>
            <View style={styles.metaPill}>
              <Ionicons
                name={
                  pet.gender === 'Male'
                    ? 'male-outline'
                    : pet.gender === 'Female'
                      ? 'female-outline'
                      : 'help-circle-outline'
                }
                size={12}
                color={Palette.charcoal}
              />
              <Text style={styles.metaText}>{pet.gender}</Text>
            </View>
            <View style={styles.metaPill}>
              <Text style={styles.metaText}>{weightLabel}</Text>
            </View>
          </View>
        </View>
      </Pressable>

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
                  size={15}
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
                  size={15}
                  color={Palette.danger}
                />
                <Text style={[styles.iconActionText, { color: Palette.danger }]}>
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
            <Ionicons
              name="shield-checkmark"
              size={14}
              color={pastel.tint}
            />
            <Text style={[styles.healthText, { color: pastel.tint }]}>
              {typeof vaccineCount === 'number'
                ? `${vaccineCount} saved vaccine${vaccineCount === 1 ? '' : 's'}`
                : 'Digital health profile'}
            </Text>
          </Pressable>
        )}

        <Pressable
          onPress={onPress}
          accessibilityRole="button"
          accessibilityLabel={`View ${pet.name}`}
          style={({ pressed }) => [styles.actionRow, pressed && styles.pressed]}
        >
          <Text style={styles.actionText}>View</Text>
          <Ionicons name="chevron-forward" size={14} color={Palette.white} />
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    borderRadius: Radius.xl,
    padding: Spacing.lg,
    ...Shadows.card,
  },
  featuredCard: {
    borderWidth: 1.5,
    borderColor: 'rgba(233, 144, 0, 0.25)',
  },
  pressed: {
    opacity: 0.9,
    transform: [{ scale: 0.99 }],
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
  speciesPill: {
    backgroundColor: 'rgba(255,255,255,0.75)',
    paddingHorizontal: Spacing.sm + 2,
    paddingVertical: 3,
    borderRadius: Radius.pill,
  },
  speciesPillText: {
    ...Typography.micro,
    color: Palette.charcoal,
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
  metaPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: 'rgba(255,255,255,0.72)',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: Radius.pill,
  },
  metaText: {
    ...Typography.caption,
    color: Palette.charcoal,
    fontWeight: '600',
  },
  footer: {
    marginTop: Spacing.md,
    paddingTop: Spacing.md,
    borderTopWidth: 1,
    borderTopColor: 'rgba(23,23,23,0.08)',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: Spacing.sm,
  },
  quickButtons: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
  },
  iconAction: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingVertical: 6,
    paddingHorizontal: 10,
    borderRadius: Radius.pill,
    backgroundColor: 'rgba(255,255,255,0.85)',
  },
  iconActionText: {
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
  actionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    backgroundColor: Palette.charcoal,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: Radius.pill,
  },
  actionText: {
    ...Typography.caption,
    fontWeight: '700',
    color: Palette.white,
  },
});
