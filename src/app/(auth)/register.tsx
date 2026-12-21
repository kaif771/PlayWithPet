import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import React, { useState } from 'react';
import {
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { AppButton } from '@/components/common/AppButton';
import { AppInput } from '@/components/common/AppInput';
import { Palette } from '@/constants/colors';
import { Radius, Shadows, Spacing, Typography } from '@/constants/spacing';
import { useApp } from '@/context/AppContext';
import {
  validateEmail,
  validateFullName,
  validatePassword,
} from '@/utils/validation';

export default function RegisterScreen() {
  const router = useRouter();
  const { registerDemo } = useApp();

  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [acceptedTerms, setAcceptedTerms] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const [errors, setErrors] = useState<{
    fullName?: string | null;
    email?: string | null;
    password?: string | null;
    confirmPassword?: string | null;
    terms?: string | null;
  }>({});

  const handleRegister = async () => {
    const fullNameError = validateFullName(fullName);
    const emailError = validateEmail(email);
    const passwordError = validatePassword(password);
    const confirmError =
      !confirmPassword
        ? 'Please confirm your password.'
        : confirmPassword !== password
          ? 'Passwords do not match.'
          : null;
    const termsError = acceptedTerms
      ? null
      : 'Please accept the Terms & Privacy preview notice to continue.';

    setErrors({
      fullName: fullNameError,
      email: emailError,
      password: passwordError,
      confirmPassword: confirmError,
      terms: termsError,
    });

    if (
      fullNameError ||
      emailError ||
      passwordError ||
      confirmError ||
      termsError
    ) {
      return;
    }

    setSubmitting(true);
    try {
      await registerDemo(fullName, email);
      router.replace('/(tabs)');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <SafeAreaView style={styles.safeArea}>
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        style={styles.flex}
      >
        <ScrollView
          contentContainerStyle={styles.scrollContent}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          <View style={styles.headerRow}>
            <Pressable
              onPress={() => router.back()}
              hitSlop={8}
              style={styles.backBtn}
              accessibilityLabel="Back to login"
            >
              <Ionicons name="arrow-back" size={22} color={Palette.charcoal} />
            </Pressable>
            <View style={styles.headerText}>
              <Text style={styles.title}>Create Demo Profile</Text>
              <Text style={styles.subtitle}>
                Join PetPal Connect locally to explore Phase 1
              </Text>
            </View>
          </View>

          <View style={styles.demoNotice}>
            <Ionicons
              name="shield-outline"
              size={18}
              color={Palette.info}
            />
            <Text style={styles.demoNoticeText}>
              Simulated registration: stores a local demo session on your device only. No server account is created.
            </Text>
          </View>

          <View style={styles.card}>
            <AppInput
              label="Full Name"
              placeholder="Alex Morgan"
              value={fullName}
              onChangeText={(text) => {
                setFullName(text);
                if (errors.fullName) setErrors((e) => ({ ...e, fullName: null }));
              }}
              error={errors.fullName}
              leftIcon="person-outline"
            />

            <AppInput
              label="Email Address"
              placeholder="alex@example.com"
              value={email}
              onChangeText={(text) => {
                setEmail(text);
                if (errors.email) setErrors((e) => ({ ...e, email: null }));
              }}
              error={errors.email}
              keyboardType="email-address"
              autoCapitalize="none"
              autoCorrect={false}
              leftIcon="mail-outline"
            />

            <AppInput
              label="Password"
              placeholder="At least 6 characters"
              value={password}
              onChangeText={(text) => {
                setPassword(text);
                if (errors.password) setErrors((e) => ({ ...e, password: null }));
              }}
              error={errors.password}
              secureTextEntry={!showPassword}
              autoCapitalize="none"
              leftIcon="lock-closed-outline"
              rightIcon={showPassword ? 'eye-off-outline' : 'eye-outline'}
              rightIconLabel={showPassword ? 'Hide password' : 'Show password'}
              onRightIconPress={() => setShowPassword((prev) => !prev)}
            />

            <AppInput
              label="Confirm Password"
              placeholder="Re-enter your password"
              value={confirmPassword}
              onChangeText={(text) => {
                setConfirmPassword(text);
                if (errors.confirmPassword) {
                  setErrors((e) => ({ ...e, confirmPassword: null }));
                }
              }}
              error={errors.confirmPassword}
              secureTextEntry={!showConfirmPassword}
              autoCapitalize="none"
              leftIcon="checkmark-circle-outline"
              rightIcon={showConfirmPassword ? 'eye-off-outline' : 'eye-outline'}
              rightIconLabel={
                showConfirmPassword ? 'Hide confirm password' : 'Show confirm password'
              }
              onRightIconPress={() => setShowConfirmPassword((prev) => !prev)}
            />

            <Pressable
              onPress={() => {
                setAcceptedTerms((prev) => !prev);
                if (errors.terms) setErrors((e) => ({ ...e, terms: null }));
              }}
              accessibilityRole="checkbox"
              accessibilityState={{ checked: acceptedTerms }}
              style={styles.termsRow}
            >
              <View
                style={[
                  styles.checkbox,
                  acceptedTerms && styles.checkboxChecked,
                  errors.terms ? styles.checkboxError : null,
                ]}
              >
                {acceptedTerms ? (
                  <Ionicons name="checkmark" size={14} color={Palette.white} />
                ) : null}
              </View>
              <Text style={styles.termsText}>
                I understand this is a local Phase 1 preview and agree to the sample Terms of Use.
              </Text>
            </Pressable>
            {errors.terms ? (
              <Text style={styles.termsErrorText}>{errors.terms}</Text>
            ) : null}

            <AppButton
              title="Create Account"
              onPress={handleRegister}
              loading={submitting}
              fullWidth
              style={styles.submitBtn}
            />
          </View>

          <View style={styles.footerRow}>
            <Text style={styles.footerText}>Already have a demo session? </Text>
            <Pressable
              onPress={() => router.replace('/(auth)/login')}
              hitSlop={8}
            >
              <Text style={styles.footerLink}>Back to Login</Text>
            </Pressable>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: Palette.background,
  },
  flex: {
    flex: 1,
  },
  scrollContent: {
    flexGrow: 1,
    padding: Spacing.xl,
    paddingBottom: Spacing.xxxl,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
    marginBottom: Spacing.lg,
  },
  backBtn: {
    width: 42,
    height: 42,
    borderRadius: Radius.md,
    backgroundColor: Palette.white,
    borderWidth: 1,
    borderColor: Palette.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerText: {
    flex: 1,
  },
  title: {
    ...Typography.screenTitle,
    color: Palette.charcoal,
  },
  subtitle: {
    ...Typography.caption,
    color: Palette.mutedText,
    marginTop: 2,
  },
  demoNotice: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    backgroundColor: Palette.infoSoft,
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.sm + 2,
    borderRadius: Radius.md,
    marginBottom: Spacing.lg,
  },
  demoNoticeText: {
    ...Typography.caption,
    color: '#1E40AF',
    flex: 1,
  },
  card: {
    backgroundColor: Palette.white,
    borderRadius: Radius.lg,
    padding: Spacing.xl,
    borderWidth: 1,
    borderColor: Palette.border,
    ...Shadows.card,
  },
  termsRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: Spacing.sm + 2,
    marginTop: Spacing.xs,
  },
  checkbox: {
    width: 22,
    height: 22,
    borderRadius: 6,
    borderWidth: 1.5,
    borderColor: Palette.borderStrong,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 1,
    backgroundColor: Palette.white,
  },
  checkboxChecked: {
    backgroundColor: Palette.primary,
    borderColor: Palette.primary,
  },
  checkboxError: {
    borderColor: Palette.primary,
  },
  termsText: {
    ...Typography.caption,
    color: Palette.secondaryText,
    flex: 1,
    lineHeight: 18,
  },
  termsErrorText: {
    ...Typography.caption,
    color: Palette.primary,
    marginTop: Spacing.xs,
  },
  submitBtn: {
    marginTop: Spacing.lg,
  },
  footerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: Spacing.xl,
  },
  footerText: {
    ...Typography.body,
    color: Palette.mutedText,
  },
  footerLink: {
    ...Typography.bodyMedium,
    color: Palette.primary,
  },
});
