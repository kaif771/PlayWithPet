import { Ionicons } from '@expo/vector-icons';
import React from 'react';
import {
  Linking,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';

import { AppButton } from '@/components/common/AppButton';
import { Badge } from '@/components/common/Badge';
import { Palette } from '@/constants/colors';
import { Radius, Spacing, Typography } from '@/constants/spacing';
import {
  buildDirectionsUrl,
  formatDistanceLabel,
  formatPhoneForDialer,
} from '@/services/serviceDiscoveryCore';
import type { ServiceProvider } from '@/types';

interface ServiceDetailModalProps {
  provider: ServiceProvider | null;
  onClose: () => void;
}

export function ServiceDetailModal({
  provider,
  onClose,
}: ServiceDetailModalProps) {
  if (!provider) return null;

  const dialerUrl = formatPhoneForDialer(provider.phone);
  const directionsUrl = buildDirectionsUrl(provider.location);
  const distanceLabel = formatDistanceLabel(provider.distanceKm);
  const locationText =
    provider.location.address ||
    [provider.location.areaLabel, provider.location.city]
      .filter(Boolean)
      .join(', ') ||
    null;

  return (
    <Modal
      visible={Boolean(provider)}
      animationType="slide"
      transparent
      onRequestClose={onClose}
    >
      <View style={styles.backdrop}>
        <View style={styles.sheet}>
          <View style={styles.header}>
            <Badge label={provider.categoryLabel} tone="primary" />
            <Pressable
              onPress={onClose}
              hitSlop={8}
              accessibilityLabel="Close service detail"
            >
              <Ionicons name="close" size={24} color={Palette.charcoal} />
            </Pressable>
          </View>

          <ScrollView
            showsVerticalScrollIndicator={false}
            contentContainerStyle={styles.body}
          >
            <Text style={styles.title}>{provider.name}</Text>

            {provider.reviewSummary && provider.reviewSummary.reviewCount > 0 ? (
              <View style={styles.ratingRow}>
                <Ionicons name="star" size={16} color={Palette.primary} />
                <Text style={styles.ratingValue}>
                  {provider.reviewSummary.averageRating.toFixed(1)}
                </Text>
                <Text style={styles.reviewText}>
                  ({provider.reviewSummary.reviewCount} verified reviews)
                </Text>
              </View>
            ) : null}

            {distanceLabel ? (
              <Text style={styles.distanceText}>{distanceLabel}</Text>
            ) : null}

            {provider.description ? (
              <Text style={styles.description}>{provider.description}</Text>
            ) : null}

            <View style={styles.infoCard}>
              {provider.openingHours ? (
                <View style={styles.infoRow}>
                  <Ionicons name="time-outline" size={18} color={Palette.primary} />
                  <Text style={styles.infoText}>{provider.openingHours}</Text>
                </View>
              ) : null}
              {locationText ? (
                <View style={styles.infoRow}>
                  <Ionicons
                    name="location-outline"
                    size={18}
                    color={Palette.primary}
                  />
                  <Text style={styles.infoText}>{locationText}</Text>
                </View>
              ) : null}
              {provider.phone ? (
                <View style={styles.infoRow}>
                  <Ionicons name="call-outline" size={18} color={Palette.primary} />
                  <Text style={styles.infoText}>{provider.phone}</Text>
                </View>
              ) : null}
            </View>

            {provider.servicesOffered.length > 0 ? (
              <>
                <Text style={styles.sectionLabel}>Available Services</Text>
                <View style={styles.highlightsWrap}>
                  {provider.servicesOffered.map((item) => (
                    <View key={item} style={styles.highlightChip}>
                      <Ionicons
                        name="checkmark-circle"
                        size={15}
                        color={Palette.success}
                      />
                      <Text style={styles.highlightText}>{item}</Text>
                    </View>
                  ))}
                </View>
              </>
            ) : null}

            <View style={styles.actionsRow}>
              {dialerUrl ? (
                <AppButton
                  title="Call"
                  iconName="call-outline"
                  onPress={() => Linking.openURL(dialerUrl)}
                  style={styles.actionBtn}
                />
              ) : null}
              {directionsUrl ? (
                <AppButton
                  title="Directions"
                  variant="secondary"
                  iconName="navigate-outline"
                  onPress={() => Linking.openURL(directionsUrl)}
                  style={styles.actionBtn}
                />
              ) : null}
            </View>
          </ScrollView>
        </View>
      </View>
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
    backgroundColor: Palette.white,
    borderTopLeftRadius: Radius.xl,
    borderTopRightRadius: Radius.xl,
    maxHeight: '88%',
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
  body: {
    padding: Spacing.xl,
    paddingBottom: Spacing.xxxl,
  },
  title: {
    ...Typography.screenTitle,
    color: Palette.charcoal,
  },
  ratingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    marginTop: Spacing.sm,
  },
  ratingValue: {
    ...Typography.bodyMedium,
    color: Palette.charcoal,
  },
  reviewText: {
    ...Typography.caption,
    color: Palette.mutedText,
  },
  distanceText: {
    ...Typography.caption,
    color: Palette.info,
    fontWeight: '700',
    marginTop: Spacing.xs,
  },
  description: {
    ...Typography.body,
    color: Palette.secondaryText,
    marginTop: Spacing.lg,
    lineHeight: 22,
  },
  infoCard: {
    marginTop: Spacing.lg,
    backgroundColor: Palette.background,
    borderRadius: Radius.md,
    padding: Spacing.md,
    gap: Spacing.sm + 2,
  },
  infoRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm + 2,
  },
  infoText: {
    ...Typography.body,
    color: Palette.charcoal,
    flex: 1,
  },
  sectionLabel: {
    ...Typography.cardTitle,
    color: Palette.charcoal,
    marginTop: Spacing.lg,
    marginBottom: Spacing.sm + 2,
  },
  highlightsWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Spacing.sm,
  },
  highlightChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: Palette.successSoft,
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.xs + 3,
    borderRadius: Radius.pill,
  },
  highlightText: {
    ...Typography.caption,
    color: '#1F6E4E',
    fontWeight: '600',
  },
  actionsRow: {
    flexDirection: 'row',
    gap: Spacing.sm,
    marginTop: Spacing.xl,
  },
  actionBtn: {
    flex: 1,
  },
});
