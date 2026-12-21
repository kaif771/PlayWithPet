import { Ionicons } from '@expo/vector-icons';
import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { Badge } from '@/components/common/Badge';
import { Palette } from '@/constants/colors';
import { Radius, Shadows, Spacing, Typography } from '@/constants/spacing';
import { ServiceItem } from '@/types';

interface ServiceCardProps {
  service: ServiceItem;
  onPress: () => void;
  compact?: boolean;
}

function getCategoryStyle(category: ServiceItem['category']): {
  icon: React.ComponentProps<typeof Ionicons>['name'];
  bg: string;
  color: string;
} {
  switch (category) {
    case 'Veterinarians':
      return { icon: 'medkit', bg: Palette.primarySoft, color: Palette.primary };
    case 'Grooming':
      return { icon: 'cut', bg: Palette.accentSoft, color: '#D97724' };
    case 'Pet Stores':
      return { icon: 'bag-handle', bg: Palette.infoSoft, color: Palette.info };
    case 'Parks':
      return { icon: 'leaf', bg: Palette.successSoft, color: Palette.success };
  }
}

export function ServiceCard({
  service,
  onPress,
  compact = false,
}: ServiceCardProps) {
  const catStyle = getCategoryStyle(service.category);

  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={`View details for ${service.name}`}
      style={({ pressed }) => [
        styles.card,
        compact && styles.compactCard,
        pressed && styles.pressed,
      ]}
    >
      <View style={styles.headerRow}>
        <View style={[styles.iconBox, { backgroundColor: catStyle.bg }]}>
          <Ionicons name={catStyle.icon} size={22} color={catStyle.color} />
        </View>
        <View style={styles.titleCol}>
          <View style={styles.titleTop}>
            <Text style={styles.name} numberOfLines={1}>
              {service.name}
            </Text>
            <View style={styles.ratingPill}>
              <Ionicons name="star" size={12} color="#E69B3A" />
              <Text style={styles.ratingText}>{service.rating.toFixed(1)}</Text>
            </View>
          </View>
          <Text style={styles.areaText} numberOfLines={1}>
            {service.areaLabel}
          </Text>
        </View>
      </View>

      {!compact ? (
        <Text style={styles.description} numberOfLines={2}>
          {service.description}
        </Text>
      ) : null}

      <View style={styles.footerRow}>
        <Badge label={service.category} tone="neutral" />
        <Text style={styles.hoursText} numberOfLines={1}>
          {service.hoursLabel}
        </Text>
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
  compactCard: {
    padding: Spacing.md,
  },
  pressed: {
    opacity: 0.92,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  iconBox: {
    width: 46,
    height: 46,
    borderRadius: Radius.md,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: Spacing.md,
  },
  titleCol: {
    flex: 1,
  },
  titleTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: Spacing.sm,
  },
  name: {
    ...Typography.cardTitle,
    color: Palette.charcoal,
    flex: 1,
  },
  ratingPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    backgroundColor: Palette.warningSoft,
    paddingHorizontal: 7,
    paddingVertical: 3,
    borderRadius: Radius.pill,
  },
  ratingText: {
    ...Typography.micro,
    color: '#9A5B0A',
  },
  areaText: {
    ...Typography.caption,
    color: Palette.mutedText,
    marginTop: 2,
  },
  description: {
    ...Typography.body,
    color: Palette.secondaryText,
    marginTop: Spacing.sm + 2,
  },
  footerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: Spacing.md,
    gap: Spacing.sm,
  },
  hoursText: {
    ...Typography.caption,
    color: Palette.mutedText,
    flex: 1,
    textAlign: 'right',
  },
});
