import React from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { Palette } from '@/constants/colors';
import { Radius, Spacing, Typography } from '@/constants/spacing';

type BadgeTone = 'primary' | 'success' | 'warning' | 'accent' | 'info' | 'neutral';

interface BadgeProps {
  label: string;
  tone?: BadgeTone;
}

const TONE_MAP: Record<BadgeTone, { bg: string; text: string }> = {
  primary: { bg: Palette.primarySoft, text: Palette.primaryDark },
  success: { bg: Palette.successSoft, text: Palette.success },
  warning: { bg: Palette.warningSoft, text: '#B97214' },
  accent: { bg: Palette.accentSoft, text: '#C56D24' },
  info: { bg: Palette.infoSoft, text: '#2563EB' },
  neutral: { bg: '#EFEFF3', text: Palette.secondaryText },
};

export function Badge({ label, tone = 'neutral' }: BadgeProps) {
  const palette = TONE_MAP[tone];
  return (
    <View style={[styles.badge, { backgroundColor: palette.bg }]}>
      <Text style={[styles.text, { color: palette.text }]}>{label}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  badge: {
    alignSelf: 'flex-start',
    paddingHorizontal: Spacing.sm + 2,
    paddingVertical: Spacing.xs,
    borderRadius: Radius.pill,
  },
  text: {
    ...Typography.micro,
  },
});
