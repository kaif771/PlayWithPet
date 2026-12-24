import { Ionicons } from '@expo/vector-icons';
import React, { useEffect, useState } from 'react';
import {
  Alert,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';

import { AppButton } from '@/components/common/AppButton';
import { Palette } from '@/constants/colors';
import { Radius, Shadows, Spacing, Typography } from '@/constants/spacing';
import { COMMUNITY_REPORT_REASONS } from '@/services/communityCore';
import { reportContent } from '@/services/communityProfileService';
import type { ReportReason, ReportTargetType } from '@/types/community';

interface ReportModalProps {
  visible: boolean;
  targetType: ReportTargetType;
  targetId: string;
  targetAuthorUid: string | null;
  targetLabel?: string;
  onClose: () => void;
  onSubmitted?: () => void;
}

export function ReportModal({
  visible,
  targetType,
  targetId,
  targetAuthorUid,
  targetLabel,
  onClose,
  onSubmitted,
}: ReportModalProps) {
  const [reason, setReason] = useState<ReportReason>('spam');
  const [details, setDetails] = useState('');
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (visible) {
      setReason('spam');
      setDetails('');
    }
  }, [visible, targetId]);

  const handleSubmit = async () => {
    if (!targetId) return;
    setSubmitting(true);
    try {
      await reportContent({
        targetType,
        targetId,
        targetAuthorUid,
        reason,
        details,
      });
      Alert.alert(
        'Report Submitted',
        'Thank you for helping keep PlayWithPet safe. Reports are reviewed privately by moderators.'
      );
      onClose();
      onSubmitted?.();
    } catch (error) {
      Alert.alert(
        'Report Failed',
        error instanceof Error ? error.message : 'Unable to submit report.'
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      onRequestClose={onClose}
    >
      <View style={styles.backdrop}>
        <View style={styles.card}>
          <View style={styles.headerRow}>
            <Text style={styles.title}>
              Report {targetLabel || targetType}
            </Text>
            <Pressable
              onPress={onClose}
              hitSlop={8}
              accessibilityRole="button"
              accessibilityLabel="Close report dialog"
            >
              <Ionicons name="close" size={22} color={Palette.charcoal} />
            </Pressable>
          </View>

          <Text style={styles.subtitle}>
            Select why this content violates PlayWithPet community safety guidelines. Reports remain private.
          </Text>

          <ScrollView style={styles.reasonsScroll}>
            <View style={styles.reasonsList}>
              {COMMUNITY_REPORT_REASONS.map((item) => {
                const active = reason === item.id;
                return (
                  <Pressable
                    key={item.id}
                    onPress={() => setReason(item.id)}
                    accessibilityRole="button"
                    style={[styles.reasonRow, active && styles.reasonRowActive]}
                  >
                    <Ionicons
                      name={
                        active ? 'radio-button-on' : 'radio-button-off-outline'
                      }
                      size={18}
                      color={active ? Palette.primary : Palette.mutedText}
                    />
                    <View style={styles.reasonTextCol}>
                      <Text style={styles.reasonTitle}>{item.label}</Text>
                      <Text style={styles.reasonDesc}>{item.description}</Text>
                    </View>
                  </Pressable>
                );
              })}
            </View>
          </ScrollView>

          <TextInput
            value={details}
            onChangeText={setDetails}
            placeholder="Optional context for moderators..."
            placeholderTextColor={Palette.mutedText}
            multiline
            maxLength={500}
            style={styles.detailsInput}
          />

          <View style={styles.btnRow}>
            <AppButton
              title="Cancel"
              variant="outline"
              compact
              onPress={onClose}
              style={styles.btn}
            />
            <AppButton
              title={submitting ? 'Submitting...' : 'Submit Report'}
              compact
              loading={submitting}
              onPress={handleSubmit}
              style={styles.btn}
            />
          </View>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(20, 22, 26, 0.5)',
    justifyContent: 'center',
    padding: Spacing.xl,
  },
  card: {
    backgroundColor: Palette.white,
    borderRadius: Radius.lg,
    padding: Spacing.xl,
    gap: Spacing.md,
    maxHeight: '88%',
    ...Shadows.card,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  title: {
    ...Typography.sectionTitle,
    color: Palette.charcoal,
  },
  subtitle: {
    ...Typography.caption,
    color: Palette.mutedText,
  },
  reasonsScroll: {
    maxHeight: 250,
  },
  reasonsList: {
    gap: Spacing.xs + 2,
  },
  reasonRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: Spacing.sm,
    padding: Spacing.sm + 2,
    borderRadius: Radius.md,
    borderWidth: 1,
    borderColor: Palette.border,
    backgroundColor: Palette.background,
  },
  reasonRowActive: {
    borderColor: Palette.primary,
    backgroundColor: Palette.primarySoft,
  },
  reasonTextCol: {
    flex: 1,
  },
  reasonTitle: {
    ...Typography.bodyMedium,
    color: Palette.charcoal,
  },
  reasonDesc: {
    ...Typography.caption,
    color: Palette.mutedText,
  },
  detailsInput: {
    borderWidth: 1,
    borderColor: Palette.borderStrong,
    borderRadius: Radius.md,
    padding: Spacing.md,
    minHeight: 74,
    textAlignVertical: 'top',
    ...Typography.body,
    color: Palette.charcoal,
    backgroundColor: Palette.background,
  },
  btnRow: {
    flexDirection: 'row',
    gap: Spacing.sm,
  },
  btn: {
    flex: 1,
  },
});
