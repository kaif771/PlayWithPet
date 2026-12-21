import { Ionicons } from '@expo/vector-icons';
import React from 'react';
import {
  Alert,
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
import { ServiceItem } from '@/types';

interface ServiceDetailModalProps {
  service: ServiceItem | null;
  onClose: () => void;
}

export function ServiceDetailModal({
  service,
  onClose,
}: ServiceDetailModalProps) {
  if (!service) return null;

  const handlePreviewInquiry = () => {
    Alert.alert(
      'Demo Directory Preview',
      `${service.name} is illustrative sample data for Phase 1. Live booking and maps will be added in a future phase.`
    );
  };

  return (
    <Modal
      visible={Boolean(service)}
      animationType="slide"
      transparent
      onRequestClose={onClose}
    >
      <View style={styles.backdrop}>
        <View style={styles.sheet}>
          <View style={styles.header}>
            <Badge label={service.category} tone="primary" />
            <Pressable onPress={onClose} hitSlop={8} accessibilityLabel="Close service detail">
              <Ionicons name="close" size={24} color={Palette.charcoal} />
            </Pressable>
          </View>

          <ScrollView
            showsVerticalScrollIndicator={false}
            contentContainerStyle={styles.body}
          >
            <Text style={styles.title}>{service.name}</Text>

            <View style={styles.ratingRow}>
              <Ionicons name="star" size={16} color="#E69B3A" />
              <Text style={styles.ratingValue}>{service.rating.toFixed(1)}</Text>
              <Text style={styles.reviewText}>
                ({service.reviewCount} illustrative reviews)
              </Text>
            </View>

            <View style={styles.sampleNotice}>
              <Ionicons name="information-circle-outline" size={18} color={Palette.info} />
              <Text style={styles.sampleNoticeText}>
                Sample listing only — ratings, hours, and locations are mock placeholders.
              </Text>
            </View>

            <Text style={styles.description}>{service.description}</Text>

            <View style={styles.infoCard}>
              <View style={styles.infoRow}>
                <Ionicons name="time-outline" size={18} color={Palette.primary} />
                <Text style={styles.infoText}>{service.hoursLabel}</Text>
              </View>
              <View style={styles.infoRow}>
                <Ionicons name="location-outline" size={18} color={Palette.primary} />
                <Text style={styles.infoText}>{service.address}</Text>
              </View>
              <View style={styles.infoRow}>
                <Ionicons name="call-outline" size={18} color={Palette.primary} />
                <Text style={styles.infoText}>{service.phone}</Text>
              </View>
            </View>

            <Text style={styles.sectionLabel}>Featured Services</Text>
            <View style={styles.highlightsWrap}>
              {service.highlights.map((item) => (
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

            <AppButton
              title="Preview Contact Info"
              iconName="calendar-outline"
              onPress={handlePreviewInquiry}
              fullWidth
              style={styles.ctaButton}
            />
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
  sampleNotice: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    backgroundColor: Palette.infoSoft,
    padding: Spacing.md,
    borderRadius: Radius.md,
    marginTop: Spacing.md,
  },
  sampleNoticeText: {
    ...Typography.caption,
    color: '#1E40AF',
    flex: 1,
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
  ctaButton: {
    marginTop: Spacing.xl,
  },
});
