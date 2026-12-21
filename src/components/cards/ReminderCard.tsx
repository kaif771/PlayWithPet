import { Ionicons } from '@expo/vector-icons';
import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { Palette } from '@/constants/colors';
import { Radius, Shadows, Spacing, Typography } from '@/constants/spacing';
import { Reminder, ReminderKind } from '@/types';

interface ReminderCardProps {
  reminder: Reminder;
  onToggle: () => void;
}

const KIND_CONFIG: Record<
  ReminderKind,
  {
    icon: React.ComponentProps<typeof Ionicons>['name'];
    bg: string;
    color: string;
    label: string;
  }
> = {
  vaccination: {
    icon: 'shield-checkmark-outline',
    bg: Palette.primarySoft,
    color: Palette.primary,
    label: 'Vaccination',
  },
  appointment: {
    icon: 'medkit-outline',
    bg: Palette.infoSoft,
    color: Palette.info,
    label: 'Vet Visit',
  },
  medication: {
    icon: 'medical-outline',
    bg: Palette.accentSoft,
    color: '#D97724',
    label: 'Medication',
  },
};

export function ReminderCard({ reminder, onToggle }: ReminderCardProps) {
  const cfg = KIND_CONFIG[reminder.kind];

  return (
    <Pressable
      onPress={onToggle}
      accessibilityRole="button"
      accessibilityLabel={`Toggle reminder ${reminder.title}`}
      style={({ pressed }) => [styles.card, pressed && styles.pressed]}
    >
      <View style={[styles.iconBox, { backgroundColor: cfg.bg }]}>
        <Ionicons name={cfg.icon} size={20} color={cfg.color} />
      </View>

      <View style={styles.content}>
        <View style={styles.topRow}>
          <Text
            style={[styles.title, reminder.completed && styles.completedText]}
            numberOfLines={1}
          >
            {reminder.title}
          </Text>
          <Text style={styles.dueText}>{reminder.dueLabel}</Text>
        </View>
        <Text style={styles.subtitle} numberOfLines={1}>
          {reminder.petName} • {reminder.subtitle}
        </Text>
      </View>

      <View
        style={[
          styles.checkCircle,
          reminder.completed && styles.checkCircleDone,
        ]}
      >
        {reminder.completed ? (
          <Ionicons name="checkmark" size={14} color={Palette.white} />
        ) : null}
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: Palette.white,
    borderRadius: Radius.md,
    padding: Spacing.md,
    borderWidth: 1,
    borderColor: Palette.border,
    ...Shadows.subtle,
  },
  pressed: {
    opacity: 0.9,
  },
  iconBox: {
    width: 42,
    height: 42,
    borderRadius: Radius.md,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: Spacing.md,
  },
  content: {
    flex: 1,
    marginRight: Spacing.sm,
  },
  topRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: Spacing.sm,
  },
  title: {
    ...Typography.bodyMedium,
    color: Palette.charcoal,
    flex: 1,
  },
  completedText: {
    textDecorationLine: 'line-through',
    color: Palette.mutedText,
  },
  dueText: {
    ...Typography.micro,
    color: Palette.primary,
  },
  subtitle: {
    ...Typography.caption,
    color: Palette.mutedText,
    marginTop: 2,
  },
  checkCircle: {
    width: 22,
    height: 22,
    borderRadius: 11,
    borderWidth: 1.5,
    borderColor: Palette.borderStrong,
    alignItems: 'center',
    justifyContent: 'center',
  },
  checkCircleDone: {
    backgroundColor: Palette.success,
    borderColor: Palette.success,
  },
});
