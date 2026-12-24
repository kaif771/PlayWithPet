import { Ionicons } from '@expo/vector-icons';
import { Image } from 'expo-image';
import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { Badge } from '@/components/common/Badge';
import { Palette } from '@/constants/colors';
import { Radius, Shadows, Spacing, Typography } from '@/constants/spacing';
import {
  formatDistanceLabel,
  getServiceCategoryDefinition,
} from '@/services/serviceDiscoveryCore';
import type { ServiceProvider } from '@/types';

interface ServiceCardProps {
  provider: ServiceProvider;
  onPress: () => void;
  compact?: boolean;
}

export function ServiceCard({
  provider,
  onPress,
  compact = false,
}: ServiceCardProps) {
  const categoryDef = getServiceCategoryDefinition(provider.categoryId);
  const distanceLabel = formatDistanceLabel(provider.distanceKm);
  const locationText =
    provider.location.address ||
    provider.location.areaLabel ||
    provider.location.city ||
    null;
  const hasGenuineRating =
    Boolean(provider.reviewSummary) &&
    (provider.reviewSummary?.reviewCount ?? 0) > 0;

  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={`View details for ${provider.name}`}
      style={({ pressed }) => [
        styles.card,
        compact && styles.compactCard,
        pressed && styles.pressed,
      ]}
    >
      <View style={styles.headerRow}>
        {provider.profileImageUrl ? (
          <Image
            source={{ uri: provider.profileImageUrl }}
            style={styles.avatarImage}
            contentFit="cover"
          />
        ) : (
          <View
            style={[styles.iconBox, { backgroundColor: categoryDef.softBg }]}
          >
            <Ionicons
              name={categoryDef.iconName}
              size={22}
              color={categoryDef.accentColor}
            />
          </View>
        )}

        <View style={styles.titleCol}>
          <View style={styles.titleTop}>
            <Text style={styles.name} numberOfLines={1}>
              {provider.name}
            </Text>
            {hasGenuineRating && provider.reviewSummary ? (
              <View style={styles.ratingPill}>
                <Ionicons name="star" size={12} color={Palette.primary} />
                <Text style={styles.ratingText}>
                  {provider.reviewSummary.averageRating.toFixed(1)} (
                  {provider.reviewSummary.reviewCount})
                </Text>
              </View>
            ) : null}
          </View>

          <View style={styles.badgeRow}>
            <Badge label={provider.categoryLabel} tone="neutral" />
            {distanceLabel ? (
              <Badge label={distanceLabel} tone="info" />
            ) : null}
          </View>
        </View>
      </View>

      {!compact && provider.description ? (
        <Text style={styles.description} numberOfLines={2}>
          {provider.description}
        </Text>
      ) : null}

      <View style={styles.metaList}>
        {locationText ? (
          <View style={styles.metaRow}>
            <Ionicons
              name="location-outline"
              size={14}
              color={Palette.mutedText}
            />
            <Text style={styles.metaText} numberOfLines={1}>
              {locationText}
            </Text>
          </View>
        ) : null}

        {provider.phone ? (
          <View style={styles.metaRow}>
            <Ionicons
              name="call-outline"
              size={14}
              color={Palette.mutedText}
            />
            <Text style={styles.metaText} numberOfLines={1}>
              {provider.phone}
            </Text>
          </View>
        ) : null}

        {provider.openingHours ? (
          <View style={styles.metaRow}>
            <Ionicons
              name="time-outline"
              size={14}
              color={Palette.mutedText}
            />
            <Text style={styles.metaText} numberOfLines={1}>
              {provider.openingHours}
            </Text>
          </View>
        ) : null}
      </View>

      <View style={styles.footerRow}>
        {provider.featured ? (
          <Badge label="Featured" tone="accent" />
        ) : (
          <View />
        )}
        <View style={styles.viewDetailsRow}>
          <Text style={styles.viewDetailsText}>View Details</Text>
          <Ionicons name="chevron-forward" size={16} color={Palette.primary} />
        </View>
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: Palette.white,
    borderRadius: Radius.xl,
    padding: Spacing.lg,
    borderWidth: 1,
    borderColor: Palette.border,
    minHeight: 112,
    ...Shadows.card,
  },
  compactCard: {
    padding: Spacing.md + 2,
  },
  pressed: {
    opacity: 0.9,
    transform: [{ scale: 0.99 }],
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  avatarImage: {
    width: 52,
    height: 52,
    borderRadius: 26,
    marginRight: Spacing.md,
    backgroundColor: Palette.background,
  },
  iconBox: {
    width: 52,
    height: 52,
    borderRadius: 26,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: Spacing.md,
  },
  titleCol: {
    flex: 1,
    gap: Spacing.xs,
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
  badgeRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Spacing.xs + 2,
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
  description: {
    ...Typography.body,
    color: Palette.secondaryText,
    marginTop: Spacing.sm + 2,
  },
  metaList: {
    marginTop: Spacing.sm + 2,
    gap: Spacing.xs,
  },
  metaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  metaText: {
    ...Typography.caption,
    color: Palette.mutedText,
    flex: 1,
  },
  footerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: Spacing.md,
    paddingTop: Spacing.sm,
    borderTopWidth: 1,
    borderTopColor: Palette.border,
  },
  viewDetailsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 2,
    minHeight: 28,
  },
  viewDetailsText: {
    ...Typography.caption,
    fontWeight: '700',
    color: Palette.primary,
  },
});
