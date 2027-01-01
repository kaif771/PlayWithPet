import { Ionicons } from '@expo/vector-icons';
import { Image } from 'expo-image';
import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { Palette } from '@/constants/colors';
import { Radius, Spacing, Typography } from '@/constants/spacing';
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
              <View style={styles.ratingRow}>
                <Ionicons name="star" size={13} color={Palette.primary} />
                <Text style={styles.ratingText}>
                  {provider.reviewSummary.averageRating.toFixed(1)}
                </Text>
                <Text style={styles.reviewCountText}>
                  ({provider.reviewSummary.reviewCount})
                </Text>
              </View>
            ) : null}
          </View>

          <Text style={styles.categoryLine} numberOfLines={1}>
            {provider.categoryLabel}
            {distanceLabel ? ` • ${distanceLabel}` : ''}
            {provider.featured ? ' • Featured' : ''}
          </Text>
        </View>
      </View>

      {!compact && provider.description ? (
        <Text style={styles.description} numberOfLines={2}>
          {provider.description}
        </Text>
      ) : null}

      {locationText || provider.phone || provider.openingHours ? (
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
      ) : null}

      <View style={styles.footerRow}>
        <Text style={styles.viewDetailsText}>View provider details</Text>
        <Ionicons name="arrow-forward" size={14} color={Palette.primaryDark} />
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: Palette.white,
    borderRadius: Radius.md + 2,
    padding: Spacing.lg,
    borderWidth: 1,
    borderColor: Palette.border,
  },
  compactCard: {
    width: 268,
    marginRight: Spacing.md,
  },
  pressed: {
    opacity: 0.88,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
  },
  avatarImage: {
    width: 48,
    height: 48,
    borderRadius: Radius.md,
    backgroundColor: Palette.creamSurface,
  },
  iconBox: {
    width: 48,
    height: 48,
    borderRadius: Radius.md,
    alignItems: 'center',
    justifyContent: 'center',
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
    fontSize: 16,
    color: Palette.charcoal,
    flex: 1,
  },
  ratingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
  },
  ratingText: {
    ...Typography.caption,
    fontWeight: '700',
    color: Palette.charcoal,
  },
  reviewCountText: {
    ...Typography.caption,
    color: Palette.mutedText,
  },
  categoryLine: {
    ...Typography.caption,
    color: Palette.mutedText,
    marginTop: 2,
  },
  description: {
    ...Typography.body,
    color: Palette.secondaryText,
    marginTop: Spacing.sm + 2,
  },
  metaList: {
    marginTop: Spacing.sm + 2,
    gap: 5,
  },
  metaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  metaText: {
    ...Typography.caption,
    color: Palette.secondaryText,
    flex: 1,
  },
  footerRow: {
    marginTop: Spacing.md,
    paddingTop: Spacing.sm + 2,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: Palette.border,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  viewDetailsText: {
    ...Typography.caption,
    fontWeight: '700',
    color: Palette.primaryDark,
  },
});
