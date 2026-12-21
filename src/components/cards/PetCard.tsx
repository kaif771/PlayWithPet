import { Ionicons } from '@expo/vector-icons';
import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { Badge } from '@/components/common/Badge';
import { PetAvatar } from '@/components/common/PetAvatar';
import { Palette } from '@/constants/colors';
import { Radius, Shadows, Spacing, Typography } from '@/constants/spacing';
import { Pet } from '@/types';

interface PetCardProps {
  pet: Pet;
  onPress: () => void;
  variant?: 'featured' | 'list';
}

export function PetCard({ pet, onPress, variant = 'list' }: PetCardProps) {
  const isFeatured = variant === 'featured';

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
          type={pet.type}
          paletteIndex={pet.avatarIndex}
          size={isFeatured ? 66 : 58}
          showInitialBadge
        />
        <View style={styles.infoCol}>
          <View style={styles.nameRow}>
            <Text style={styles.name} numberOfLines={1}>
              {pet.name}
            </Text>
            <Badge label={pet.type} tone="primary" />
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
              <Text style={styles.metaText}>{pet.age}</Text>
            </View>
            <View style={styles.dot} />
            <View style={styles.metaItem}>
              <Ionicons
                name={pet.gender === 'Male' ? 'male-outline' : 'female-outline'}
                size={13}
                color={Palette.mutedText}
              />
              <Text style={styles.metaText}>{pet.gender}</Text>
            </View>
            {pet.weight ? (
              <>
                <View style={styles.dot} />
                <Text style={styles.metaText}>{pet.weight}</Text>
              </>
            ) : null}
          </View>
        </View>
      </View>

      <View style={styles.footer}>
        <View style={styles.healthTag}>
          <Ionicons
            name="shield-checkmark"
            size={14}
            color={Palette.success}
          />
          <Text style={styles.healthText}>
            {pet.vaccinations.length} vaccine records (Sample)
          </Text>
        </View>
        <View style={styles.actionRow}>
          <Text style={styles.actionText}>
            {isFeatured ? 'View Profile' : 'View Pet Profile'}
          </Text>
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
