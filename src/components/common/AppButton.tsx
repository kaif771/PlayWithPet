import { Ionicons } from '@expo/vector-icons';
import React from 'react';
import {
  ActivityIndicator,
  Pressable,
  StyleProp,
  StyleSheet,
  Text,
  View,
  ViewStyle,
} from 'react-native';

import { Palette, Pastels } from '@/constants/colors';
import { Radius, Shadows, Spacing, Typography } from '@/constants/spacing';

export type ButtonVariant =
  | 'primary'
  | 'secondary'
  | 'pastel'
  | 'outline'
  | 'destructive'
  | 'ghost';

interface AppButtonProps {
  title: string;
  onPress: () => void;
  variant?: ButtonVariant;
  pastelColor?: string;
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
  pastelColor = Pastels.peach,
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
      : variant === 'secondary' || variant === 'pastel'
        ? Palette.charcoal
        : variant === 'destructive'
          ? Palette.danger
          : Palette.primaryDark;

  const variantStyle: ViewStyle =
    variant === 'pastel'
      ? { backgroundColor: pastelColor }
      : styles[variant];

  return (
    <Pressable
      onPress={onPress}
      disabled={isDisabled}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel ?? title}
      android_ripple={{
        color:
          variant === 'primary'
            ? 'rgba(255,255,255,0.22)'
            : 'rgba(233,144,0,0.14)',
      }}
      style={({ pressed }) => [
        styles.base,
        compact ? styles.compact : styles.regular,
        fullWidth && styles.fullWidth,
        variantStyle,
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
            numberOfLines={1}
          >
            {title}
          </Text>
        </>
      )}
    </Pressable>
  );
}

interface IconCircleButtonProps {
  iconName: React.ComponentProps<typeof Ionicons>['name'];
  onPress: () => void;
  accessibilityLabel: string;
  size?: number;
  iconColor?: string;
  backgroundColor?: string;
  badgeDot?: boolean;
  style?: StyleProp<ViewStyle>;
}

export function IconCircleButton({
  iconName,
  onPress,
  accessibilityLabel,
  size = 44,
  iconColor = Palette.charcoal,
  backgroundColor = Palette.white,
  badgeDot = false,
  style,
}: IconCircleButtonProps) {
  return (
    <Pressable
      onPress={onPress}
      hitSlop={6}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      style={({ pressed }) => [
        styles.iconCircle,
        {
          width: size,
          height: size,
          borderRadius: size / 2,
          backgroundColor,
        },
        pressed && styles.pressed,
        style,
      ]}
    >
      <Ionicons name={iconName} size={Math.round(size * 0.46)} color={iconColor} />
      {badgeDot ? <View style={styles.dot} pointerEvents="none" /> : null}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  base: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: Radius.pill,
    overflow: 'hidden',
  },
  regular: {
    minHeight: 48,
    paddingHorizontal: Spacing.xl,
    paddingVertical: Spacing.md,
  },
  compact: {
    minHeight: 42,
    paddingHorizontal: Spacing.lg,
    paddingVertical: Spacing.sm,
  },
  fullWidth: {
    width: '100%',
  },
  primary: {
    backgroundColor: Palette.primary,
    ...Shadows.subtle,
  },
  secondary: {
    backgroundColor: Palette.white,
    borderWidth: 1,
    borderColor: Palette.border,
    ...Shadows.subtle,
  },
  pastel: {
    backgroundColor: Pastels.peach,
  },
  outline: {
    backgroundColor: Palette.white,
    borderWidth: 1.5,
    borderColor: Palette.primary,
  },
  destructive: {
    backgroundColor: Palette.dangerSoft,
  },
  ghost: {
    backgroundColor: 'transparent',
  },
  pressed: {
    opacity: 0.86,
    transform: [{ scale: 0.985 }],
  },
  disabled: {
    opacity: 0.5,
  },
  icon: {
    marginRight: Spacing.xs + 2,
  },
  label: {
    ...Typography.bodyMedium,
    fontWeight: '700',
  },
  compactLabel: {
    fontSize: 13,
  },
  iconCircle: {
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: Palette.border,
    ...Shadows.subtle,
  },
  dot: {
    position: 'absolute',
    top: 9,
    right: 10,
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: Palette.primary,
  },
});
