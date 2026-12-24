import React from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { Palette, Pastels } from '@/constants/colors';
import { Radius, Spacing, Typography } from '@/constants/spacing';

type BadgeTone =
  | 'primary'
  | 'success'
  | 'warning'
  | 'accent'
  | 'info'
  | 'neutral'
  | 'lavender';

interface BadgeProps {
  label: string;
  tone?: BadgeTone;
}

const TONE_MAP: Record<BadgeTone, { bg: string; text: string }> = {
  primary: { bg: Palette.primarySoft, text: Palette.primaryDark },
  success: { bg: Pastels.mintGreen, text: '#226526' },
  warning: { bg: Pastels.peach, text: '#A84E14' },
  accent: { bg: Pastels.softPink, text: '#A62B47' },
  info: { bg: Pastels.skyBlue, text: '#1C4FB8' },
  lavender: { bg: Pastels.lavender, text: '#5728B8' },
  neutral: { bg: '#EFE8DC', text: Palette.secondaryText },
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
    paddingHorizontal: Spacing.sm + 3,
    paddingVertical: Spacing.xs,
    borderRadius: Radius.pill,
  },
  text: {
    ...Typography.micro,
  },
});
