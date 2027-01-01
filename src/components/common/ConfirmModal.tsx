import { Ionicons } from '@expo/vector-icons';
import React from 'react';
import { Modal, StyleSheet, Text, View } from 'react-native';

import { AppButton } from '@/components/common/AppButton';
import { Palette } from '@/constants/colors';
import { Radius, Spacing, Typography } from '@/constants/spacing';

export interface ConfirmModalProps {
  visible: boolean;
  title: string;
  message: string;
  iconName?: React.ComponentProps<typeof Ionicons>['name'];
  confirmLabel?: string;
  cancelLabel?: string | null;
  destructive?: boolean;
  loading?: boolean;
  errorMessage?: string | null;
  onConfirm: () => void | Promise<void>;
  onCancel: () => void;
}

export function ConfirmModal({
  visible,
  title,
  message,
  iconName,
  confirmLabel = 'Confirm',
  cancelLabel = 'Cancel',
  destructive = false,
  loading = false,
  errorMessage = null,
  onConfirm,
  onCancel,
}: ConfirmModalProps) {
  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      onRequestClose={() => {
        if (!loading) onCancel();
      }}
    >
      <View style={styles.backdrop}>
        <View style={styles.card}>
          {iconName ? (
            <View
              style={[
                styles.iconWrap,
                {
                  backgroundColor: destructive
                    ? Palette.dangerSoft
                    : Palette.primarySoft,
                },
              ]}
            >
              <Ionicons
                name={iconName}
                size={22}
                color={destructive ? Palette.danger : Palette.primaryDark}
              />
            </View>
          ) : null}

          <Text style={styles.title}>{title}</Text>
          <Text style={styles.message}>{message}</Text>

          {errorMessage ? (
            <View style={styles.errorBox}>
              <Text style={styles.errorText}>{errorMessage}</Text>
            </View>
          ) : null}

          <View style={styles.actionsRow}>
            {cancelLabel ? (
              <AppButton
                title={cancelLabel}
                variant="outline"
                compact
                disabled={loading}
                onPress={onCancel}
                style={styles.actionBtn}
              />
            ) : null}
            <AppButton
              title={confirmLabel}
              variant={destructive ? 'destructive' : 'primary'}
              compact
              loading={loading}
              onPress={onConfirm}
              style={styles.actionBtn}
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
    backgroundColor: Palette.overlay,
    justifyContent: 'center',
    alignItems: 'center',
    padding: Spacing.xl,
  },
  card: {
    width: '100%',
    maxWidth: 400,
    backgroundColor: Palette.white,
    borderRadius: Radius.lg,
    padding: Spacing.xl,
    gap: Spacing.md,
  },
  iconWrap: {
    width: 44,
    height: 44,
    borderRadius: Radius.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
  title: {
    ...Typography.sectionTitle,
    color: Palette.charcoal,
  },
  message: {
    ...Typography.body,
    color: Palette.secondaryText,
    lineHeight: 21,
  },
  errorBox: {
    backgroundColor: Palette.dangerSoft,
    borderRadius: Radius.sm,
    padding: Spacing.sm + 2,
  },
  errorText: {
    ...Typography.caption,
    color: Palette.danger,
  },
  actionsRow: {
    flexDirection: 'row',
    gap: Spacing.sm,
    marginTop: Spacing.xs,
  },
  actionBtn: {
    flex: 1,
  },
});
