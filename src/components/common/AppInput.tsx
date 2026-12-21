import { Ionicons } from '@expo/vector-icons';
import React from 'react';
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
  ...rest
}: AppInputProps) {
  return (
    <View style={styles.wrapper}>
      {label ? <Text style={styles.label}>{label}</Text> : null}
      <View
        style={[
          styles.inputContainer,
          multiline && styles.multilineContainer,
          error ? styles.inputError : null,
        ]}
      >
        {leftIcon ? (
          <Ionicons
            name={leftIcon}
            size={18}
            color={error ? Palette.primary : Palette.mutedText}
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
    borderWidth: 1,
    borderColor: Palette.borderStrong,
    borderRadius: Radius.md,
    paddingHorizontal: Spacing.md,
    minHeight: 48,
  },
  multilineContainer: {
    alignItems: 'flex-start',
    paddingVertical: Spacing.sm,
    minHeight: 92,
  },
  inputError: {
    borderColor: Palette.primary,
    backgroundColor: '#FFF9F9',
  },
  leftIcon: {
    marginRight: Spacing.sm,
  },
  multilineIcon: {
    marginTop: 4,
  },
  input: {
    flex: 1,
    ...Typography.body,
    fontSize: 15,
    color: Palette.charcoal,
    paddingVertical: Spacing.sm,
  },
  multilineInput: {
    textAlignVertical: 'top',
    minHeight: 74,
  },
  rightIconButton: {
    paddingLeft: Spacing.sm,
  },
  errorText: {
    ...Typography.caption,
    color: Palette.primary,
    marginTop: Spacing.xs,
  },
});
