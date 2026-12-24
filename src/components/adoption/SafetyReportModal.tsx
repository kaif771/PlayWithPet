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
import { SAFETY_REPORT_REASONS } from '@/services/adoptionCore';
import { submitSafetyReport } from '@/services/adoptionService';
import type {
  SafetyReportReason,
  SafetyReportTargetType,
} from '@/types/adoption';

interface SafetyReportModalProps {
  visible: boolean;
  targetType: SafetyReportTargetType;
  targetId: string;
  targetOwnerUid: string | null;
  targetLabel?: string;
  onClose: () => void;
}

export function SafetyReportModal({
  visible,
  targetType,
  targetId,
  targetOwnerUid,
  targetLabel,
  onClose,
}: SafetyReportModalProps) {
  const [reason, setReason] = useState<SafetyReportReason>('scam_or_fraud');
  const [details, setDetails] = useState('');
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (visible) {
      setReason('scam_or_fraud');
      setDetails('');
    }
  }, [visible, targetId]);

  const handleSubmit = async () => {
    if (!targetId) return;
    setSubmitting(true);
    try {
      await submitSafetyReport({
        targetType,
        targetId,
        targetOwnerUid,
        reason,
        details,
      });
      Alert.alert(
        'Safety Report Submitted',
        'Thank you. Reports remain private and are reviewed by PlayWithPet administrators.'
      );
      onClose();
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
              Report {targetLabel || 'Listing'}
            </Text>
            <Pressable
              onPress={onClose}
              hitSlop={8}
              accessibilityRole="button"
              accessibilityLabel="Close safety report modal"
            >
              <Ionicons name="close" size={22} color={Palette.charcoal} />
            </Pressable>
          </View>

          <Text style={styles.subtitle}>
            Help protect adopters and pet parents from scams, misinformation, or unsafe handovers.
          </Text>

          <ScrollView style={styles.reasonsScroll}>
            <View style={styles.reasonsList}>
              {SAFETY_REPORT_REASONS.map((item) => {
                const active = reason === item.id;
                return (
                  <Pressable
                    key={item.id}
                    onPress={() => setReason(item.id)}
                    style={[styles.reasonRow, active && styles.reasonRowActive]}
                  >
                    <Ionicons
                      name={
                        active ? 'radio-button-on' : 'radio-button-off-outline'
                      }
                      size={18}
                      color={active ? Palette.primary : Palette.mutedText}
                    />
                    <View style={{ flex: 1 }}>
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
            placeholder="Optional details (scam claims, misleading info, etc.)..."
            placeholderTextColor={Palette.mutedText}
            multiline
            maxLength={600}
            style={styles.detailsInput}
          />

          <View style={styles.btnRow}>
            <AppButton
              title="Cancel"
              variant="outline"
              compact
              onPress={onClose}
              style={{ flex: 1 }}
            />
            <AppButton
              title={submitting ? 'Submitting...' : 'Submit Report'}
              compact
              loading={submitting}
              onPress={handleSubmit}
              style={{ flex: 1 }}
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
  title: { ...Typography.sectionTitle, color: Palette.charcoal },
  subtitle: { ...Typography.caption, color: Palette.mutedText },
  reasonsScroll: { maxHeight: 240 },
  reasonsList: { gap: Spacing.xs + 2 },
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
  reasonTitle: { ...Typography.bodyMedium, color: Palette.charcoal },
  reasonDesc: { ...Typography.caption, color: Palette.mutedText },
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
  btnRow: { flexDirection: 'row', gap: Spacing.sm },
});
