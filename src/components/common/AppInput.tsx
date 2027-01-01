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
import { Radius, Spacing, Typography } from '@/constants/spacing';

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
          style={[styles.input, multiline && styles.multilineInput, style]}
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
            <Ionicons name={rightIcon} size={19} color={Palette.mutedText} />
          </Pressable>
        ) : null}
      </View>
      {error ? <Text style={styles.errorText}>{error}</Text> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: {
    marginBottom: Spacing.md + 2,
  },
  label: {
    fontSize: 13,
    fontWeight: '600',
    lineHeight: 18,
    color: Palette.charcoal,
    marginBottom: 6,
  },
  inputContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: Palette.white,
    borderWidth: 1,
    borderColor: Palette.borderStrong,
    borderRadius: Radius.md,
    paddingHorizontal: Spacing.md + 2,
    minHeight: 48,
  },
  multilineContainer: {
    alignItems: 'flex-start',
    paddingVertical: Spacing.sm,
    minHeight: 92,
  },
  inputFocused: {
    borderColor: Palette.primary,
    borderWidth: 1.5,
  },
  inputError: {
    borderColor: Palette.danger,
    backgroundColor: '#FFF7F7',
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
    minHeight: 72,
    textAlignVertical: 'top',
  },
  rightIconButton: {
    paddingLeft: Spacing.sm,
    minWidth: 32,
    alignItems: 'flex-end',
    justifyContent: 'center',
  },
  errorText: {
    ...Typography.caption,
    color: Palette.danger,
    marginTop: 4,
    fontWeight: '600',
  },
});
