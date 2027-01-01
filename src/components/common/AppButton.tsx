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
import { Radius, Spacing, Typography } from '@/constants/spacing';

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
  pill?: boolean;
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
  pill = false,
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
            ? 'rgba(255,255,255,0.2)'
            : 'rgba(233,144,0,0.12)',
      }}
      style={({ pressed }) => [
        styles.base,
        compact ? styles.compact : styles.regular,
        pill && styles.pill,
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
              size={compact ? 15 : 17}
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
  size = 40,
  iconColor = Palette.charcoal,
  backgroundColor = Palette.white,
  badgeDot = false,
  style,
}: IconCircleButtonProps) {
  return (
    <Pressable
      onPress={onPress}
      hitSlop={8}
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
      <Ionicons name={iconName} size={Math.round(size * 0.48)} color={iconColor} />
      {badgeDot ? <View style={styles.dot} pointerEvents="none" /> : null}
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
  pill: {
    borderRadius: Radius.pill,
  },
  regular: {
    minHeight: 46,
    paddingHorizontal: Spacing.xl,
    paddingVertical: 11,
  },
  compact: {
    minHeight: 38,
    paddingHorizontal: Spacing.md + 2,
    paddingVertical: 7,
  },
  fullWidth: {
    width: '100%',
  },
  primary: {
    backgroundColor: Palette.primary,
  },
  secondary: {
    backgroundColor: Palette.white,
    borderWidth: 1,
    borderColor: Palette.borderStrong,
  },
  pastel: {
    backgroundColor: Pastels.peach,
  },
  outline: {
    backgroundColor: 'transparent',
    borderWidth: 1.25,
    borderColor: Palette.primary,
  },
  destructive: {
    backgroundColor: Palette.dangerSoft,
  },
  ghost: {
    backgroundColor: 'transparent',
  },
  pressed: {
    opacity: 0.84,
  },
  disabled: {
    opacity: 0.48,
  },
  icon: {
    marginRight: 6,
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
  },
  dot: {
    position: 'absolute',
    top: 8,
    right: 9,
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: Palette.primary,
    borderWidth: 1.5,
    borderColor: Palette.white,
  },
});
