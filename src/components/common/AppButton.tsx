import { Ionicons } from '@expo/vector-icons';
import React from 'react';
import {
  ActivityIndicator,
  Pressable,
  StyleProp,
  StyleSheet,
  Text,
  ViewStyle,
} from 'react-native';

import { Palette } from '@/constants/colors';
import { Radius, Spacing, Typography } from '@/constants/spacing';

type ButtonVariant = 'primary' | 'secondary' | 'outline' | 'ghost';

interface AppButtonProps {
  title: string;
  onPress: () => void;
  variant?: ButtonVariant;
  iconName?: React.ComponentProps<typeof Ionicons>['name'];
  loading?: boolean;
  disabled?: boolean;
  fullWidth?: boolean;
  compact?: boolean;
  style?: StyleProp<ViewStyle>;
  accessibilityLabel?: string;
}

export function AppButton({
  title,
  onPress,
  variant = 'primary',
  iconName,
  loading = false,
  disabled = false,
  fullWidth = false,
  compact = false,
  style,
  accessibilityLabel,
}: AppButtonProps) {
  const isDisabled = disabled || loading;

  const textColor =
    variant === 'primary'
      ? Palette.white
      : variant === 'secondary'
        ? Palette.primary
        : variant === 'outline'
          ? Palette.charcoal
          : Palette.primary;

  return (
    <Pressable
      onPress={onPress}
      disabled={isDisabled}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel ?? title}
      android_ripple={{
        color:
          variant === 'primary'
            ? 'rgba(255,255,255,0.2)'
            : 'rgba(232,77,77,0.12)',
      }}
      style={({ pressed }) => [
        styles.base,
        compact ? styles.compact : styles.regular,
        fullWidth && styles.fullWidth,
        styles[variant],
        pressed && !isDisabled && styles.pressed,
        isDisabled && styles.disabled,
        style,
      ]}
    >
      {loading ? (
        <ActivityIndicator size="small" color={textColor} />
      ) : (
        <>
          {iconName ? (
            <Ionicons
              name={iconName}
              size={compact ? 16 : 18}
              color={textColor}
              style={styles.icon}
            />
          ) : null}
          <Text
            style={[
              styles.label,
              compact && styles.compactLabel,
              { color: textColor },
            ]}
          >
            {title}
          </Text>
        </>
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  base: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: Radius.md,
    overflow: 'hidden',
  },
  regular: {
    minHeight: 48,
    paddingHorizontal: Spacing.xl,
    paddingVertical: Spacing.md,
  },
  compact: {
    minHeight: 38,
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.sm,
    borderRadius: Radius.sm,
  },
  fullWidth: {
    width: '100%',
  },
  primary: {
    backgroundColor: Palette.primary,
  },
  secondary: {
    backgroundColor: Palette.primarySoft,
  },
  outline: {
    backgroundColor: Palette.white,
    borderWidth: 1,
    borderColor: Palette.borderStrong,
  },
  ghost: {
    backgroundColor: 'transparent',
  },
  pressed: {
    opacity: 0.88,
  },
  disabled: {
    opacity: 0.55,
  },
  icon: {
    marginRight: Spacing.sm,
  },
  label: {
    ...Typography.bodyMedium,
    fontSize: 15,
    fontWeight: '700',
  },
  compactLabel: {
    fontSize: 13,
  },
});
