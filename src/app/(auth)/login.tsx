import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import React, { useState } from 'react';
import {
  Alert,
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
import { validateEmail, validatePassword } from '@/utils/validation';

export default function LoginScreen() {
  const router = useRouter();
  const { loginDemo } = useApp();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [errors, setErrors] = useState<{
    email?: string | null;
    password?: string | null;
  }>({});
  const [submitting, setSubmitting] = useState(false);

  const handleLogin = async () => {
    const emailError = validateEmail(email);
    const passwordError = validatePassword(password);
    setErrors({ email: emailError, password: passwordError });

    if (emailError || passwordError) return;

    setSubmitting(true);
    try {
      await loginDemo(email);
      router.replace('/(tabs)');
    } finally {
      setSubmitting(false);
    }
  };

  const handleFillDemo = () => {
    setEmail('alex.morgan@petpal.demo');
    setPassword('petpal123');
    setErrors({});
  };

  const handleForgotPassword = () => {
    Alert.alert(
      'Simulated Demo Mode',
      'Password reset via email is not connected to a backend in Phase 1. You can enter any valid email and 6+ character password, or tap "Fill Demo Credentials".'
    );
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
          <View style={styles.brandHeader}>
            <View style={styles.logoBadge}>
              <Ionicons name="paw" size={30} color={Palette.white} />
            </View>
            <Text style={styles.title}>Welcome Back</Text>
            <Text style={styles.subtitle}>
              Sign in to continue to your PetPal Connect preview
            </Text>
          </View>

          <View style={styles.demoNotice}>
            <Ionicons
              name="information-circle-outline"
              size={18}
              color={Palette.info}
            />
            <Text style={styles.demoNoticeText}>
              Local Phase 1 simulation — no real account authentication is performed.
            </Text>
          </View>

          <View style={styles.card}>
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
              placeholder="Minimum 6 characters"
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

            <Pressable
              onPress={handleForgotPassword}
              hitSlop={8}
              style={styles.forgotLink}
            >
              <Text style={styles.forgotText}>Forgot password?</Text>
            </Pressable>

            <AppButton
              title="Login"
              onPress={handleLogin}
              loading={submitting}
              fullWidth
            />

            <AppButton
              title="Fill Demo Credentials"
              variant="secondary"
              iconName="sparkles-outline"
              onPress={handleFillDemo}
              fullWidth
              style={styles.demoBtn}
            />
          </View>

          <View style={styles.footerRow}>
            <Text style={styles.footerText}>New to PetPal Connect? </Text>
            <Pressable
              onPress={() => router.push('/(auth)/register')}
              hitSlop={8}
            >
              <Text style={styles.footerLink}>Create an account</Text>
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
    justifyContent: 'center',
    padding: Spacing.xl,
  },
  brandHeader: {
    alignItems: 'center',
    marginBottom: Spacing.lg,
  },
  logoBadge: {
    width: 64,
    height: 64,
    borderRadius: Radius.lg + 2,
    backgroundColor: Palette.primary,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: Spacing.md,
    ...Shadows.card,
  },
  title: {
    ...Typography.heroTitle,
    color: Palette.charcoal,
  },
  subtitle: {
    ...Typography.body,
    color: Palette.mutedText,
    textAlign: 'center',
    marginTop: Spacing.xs,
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
  forgotLink: {
    alignSelf: 'flex-end',
    marginBottom: Spacing.lg,
    marginTop: -Spacing.xs,
  },
  forgotText: {
    ...Typography.caption,
    fontWeight: '700',
    color: Palette.primary,
  },
  demoBtn: {
    marginTop: Spacing.md,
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
