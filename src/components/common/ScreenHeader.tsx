import React from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { Palette } from '@/constants/colors';
import { Spacing, Typography } from '@/constants/spacing';

interface ScreenHeaderProps {
  title: string;
  subtitle?: string;
  rightSlot?: React.ReactNode;
}

export function ScreenHeader({ title, subtitle, rightSlot }: ScreenHeaderProps) {
  return (
    <View style={styles.row}>
      <View style={styles.textCol}>
        <Text style={styles.title}>{title}</Text>
        {subtitle ? <Text style={styles.subtitle}>{subtitle}</Text> : null}
      </View>
      {rightSlot ? <View style={styles.rightSlot}>{rightSlot}</View> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: Spacing.md,
  },
  textCol: {
    flex: 1,
    paddingRight: Spacing.md,
  },
  title: {
    ...Typography.screenTitle,
    color: Palette.charcoal,
  },
  subtitle: {
    ...Typography.caption,
    fontSize: 13,
    color: Palette.mutedText,
    marginTop: 2,
  },
  rightSlot: {
    alignItems: 'flex-end',
    justifyContent: 'center',
  },
});
