import { Ionicons } from '@expo/vector-icons';
import React, { useState } from 'react';
import {
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  TextInputProps,
  View,
} from 'react-native';

import { Palette } from '@/constants/colors';
import { Radius, Shadows, Spacing, Typography } from '@/constants/spacing';

interface AppInputProps extends TextInputProps {
  label?: string;
  error?: string | null;
  leftIcon?: React.ComponentProps<typeof Ionicons>['name'];
  rightIcon?: React.ComponentProps<typeof Ionicons>['name'];
  onRightIconPress?: () => void;
  rightIconLabel?: string;
}

export function AppInput({
  label,
  error,
  leftIcon,
  rightIcon,
  onRightIconPress,
  rightIconLabel,
  style,
  multiline,
  onFocus,
  onBlur,
  ...rest
}: AppInputProps) {
  const [focused, setFocused] = useState(false);

  return (
    <View style={styles.wrapper}>
      {label ? <Text style={styles.label}>{label}</Text> : null}
      <View
        style={[
          styles.inputContainer,
          multiline && styles.multilineContainer,
          focused && styles.inputFocused,
          error ? styles.inputError : null,
        ]}
      >
        {leftIcon ? (
          <Ionicons
            name={leftIcon}
            size={18}
            color={
              error
                ? Palette.danger
                : focused
                  ? Palette.primary
                  : Palette.mutedText
            }
            style={[styles.leftIcon, multiline && styles.multilineIcon]}
          />
        ) : null}
        <TextInput
          placeholderTextColor={Palette.mutedText}
          style={[
            styles.input,
            multiline && styles.multilineInput,
            style,
          ]}
          multiline={multiline}
          onFocus={(e) => {
            setFocused(true);
            onFocus?.(e);
          }}
          onBlur={(e) => {
            setFocused(false);
            onBlur?.(e);
          }}
          {...rest}
        />
        {rightIcon ? (
          <Pressable
            onPress={onRightIconPress}
            hitSlop={8}
            accessibilityRole="button"
            accessibilityLabel={rightIconLabel ?? 'Toggle input action'}
            style={styles.rightIconButton}
          >
            <Ionicons name={rightIcon} size={20} color={Palette.mutedText} />
          </Pressable>
        ) : null}
      </View>
      {error ? <Text style={styles.errorText}>{error}</Text> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: {
    marginBottom: Spacing.md,
  },
  label: {
    ...Typography.bodyMedium,
    color: Palette.charcoal,
    marginBottom: Spacing.xs + 2,
  },
  inputContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: Palette.white,
    borderWidth: 1.2,
    borderColor: Palette.border,
    borderRadius: Radius.lg,
    paddingHorizontal: Spacing.md + 2,
    minHeight: 50,
    ...Shadows.subtle,
  },
  multilineContainer: {
    alignItems: 'flex-start',
    paddingVertical: Spacing.sm,
    minHeight: 96,
  },
  inputFocused: {
    borderColor: Palette.primary,
  },
  inputError: {
    borderColor: Palette.danger,
    backgroundColor: '#FFF5F6',
  },
  leftIcon: {
    marginRight: Spacing.sm,
  },
  multilineIcon: {
    marginTop: 6,
  },
  input: {
    flex: 1,
    ...Typography.body,
    fontSize: 15,
    color: Palette.charcoal,
    paddingVertical: Spacing.sm,
  },
  multilineInput: {
    minHeight: 74,
    textAlignVertical: 'top',
  },
  rightIconButton: {
    paddingLeft: Spacing.sm,
    minWidth: 32,
    minHeight: 32,
    alignItems: 'center',
    justifyContent: 'center',
  },
  errorText: {
    ...Typography.caption,
    color: Palette.danger,
    marginTop: Spacing.xs,
  },
});
