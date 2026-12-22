import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import React from 'react';
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Palette } from '@/constants/colors';
import { Radius, Shadows, Spacing, Typography } from '@/constants/spacing';
import { useApp } from '@/context/AppContext';

export default function RegisterScreen() {
  const router = useRouter();
  const {
    authSubmitting,
    authError,
    clearAuthError,
    signInWithGoogleAccount,
  } = useApp();

  const handleGoogleContinue = async () => {
    if (authSubmitting) return;
    clearAuthError();
    const result = await signInWithGoogleAccount();
    if (result === 'success') {
      router.replace('/(tabs)');
    }
  };

  return (
    <SafeAreaView style={styles.safeArea}>
      <ScrollView
        contentContainerStyle={styles.scrollContent}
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
            <Text style={styles.title}>Get Started with Google</Text>
            <Text style={styles.subtitle}>
              One-tap sign up and sign in via Firebase Authentication
            </Text>
          </View>
        </View>

        {authError ? (
          <View style={styles.errorBanner}>
            <Ionicons
              name="alert-circle-outline"
              size={18}
              color={Palette.primaryDark}
            />
            <Text style={styles.errorBannerText}>{authError}</Text>
            <Pressable onPress={clearAuthError} hitSlop={8}>
              <Ionicons name="close" size={18} color={Palette.primaryDark} />
            </Pressable>
          </View>
        ) : null}

        <View style={styles.card}>
          <View style={styles.iconCircle}>
            <Ionicons name="logo-google" size={28} color={Palette.primary} />
          </View>

          <Text style={styles.cardTitle}>
            No Separate Password Required
          </Text>
          <Text style={styles.cardDesc}>
            PlayWithPet uses Google Authentication through Firebase. Signing in with your Google account automatically creates your PlayWithPet user profile on first sign-in or signs you back into your existing account.
          </Text>

          <View style={styles.pointsList}>
            <View style={styles.pointRow}>
              <Ionicons
                name="checkmark-circle"
                size={18}
                color={Palette.success}
              />
              <Text style={styles.pointText}>
                Creates or updates your profile using your verified Google UID
              </Text>
            </View>
            <View style={styles.pointRow}>
              <Ionicons
                name="checkmark-circle"
                size={18}
                color={Palette.success}
              />
              <Text style={styles.pointText}>
                No extra password to remember or reset
              </Text>
            </View>
            <View style={styles.pointRow}>
              <Ionicons
                name="checkmark-circle"
                size={18}
                color={Palette.success}
              />
              <Text style={styles.pointText}>
                Keeps all existing local SQLite pet records intact
              </Text>
            </View>
          </View>

          <Pressable
            onPress={handleGoogleContinue}
            disabled={authSubmitting}
            accessibilityRole="button"
            accessibilityLabel="Continue with Google"
            android_ripple={{ color: 'rgba(255,255,255,0.2)' }}
            style={({ pressed }) => [
              styles.primaryGoogleBtn,
              pressed && !authSubmitting && styles.pressed,
              authSubmitting && styles.disabled,
            ]}
          >
            {authSubmitting ? (
              <>
                <ActivityIndicator size="small" color={Palette.white} />
                <Text style={styles.primaryGoogleText}>
                  Connecting Google Account...
                </Text>
              </>
            ) : (
              <>
                <Ionicons name="logo-google" size={18} color={Palette.white} />
                <Text style={styles.primaryGoogleText}>
                  Continue with Google
                </Text>
              </>
            )}
          </Pressable>
        </View>

        <View style={styles.footerRow}>
          <Text style={styles.footerText}>Already signed up? </Text>
          <Pressable
            onPress={() => router.replace('/(auth)/login')}
            hitSlop={8}
          >
            <Text style={styles.footerLink}>Back to Sign In</Text>
          </Pressable>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: Palette.background,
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
    marginBottom: Spacing.xl,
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
  errorBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    backgroundColor: Palette.primarySoft,
    padding: Spacing.md,
    borderRadius: Radius.md,
    borderWidth: 1,
    borderColor: '#F5B8B8',
    marginBottom: Spacing.md,
  },
  errorBannerText: {
    ...Typography.caption,
    color: Palette.primaryDark,
    flex: 1,
    fontWeight: '600',
  },
  card: {
    backgroundColor: Palette.white,
    borderRadius: Radius.lg,
    padding: Spacing.xl,
    borderWidth: 1,
    borderColor: Palette.border,
    ...Shadows.card,
  },
  iconCircle: {
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: Palette.primarySoft,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: Spacing.md,
  },
  cardTitle: {
    ...Typography.sectionTitle,
    color: Palette.charcoal,
    marginBottom: Spacing.xs + 2,
  },
  cardDesc: {
    ...Typography.body,
    color: Palette.secondaryText,
    lineHeight: 21,
    marginBottom: Spacing.lg,
  },
  pointsList: {
    gap: Spacing.sm + 2,
    marginBottom: Spacing.xl,
    paddingTop: Spacing.md,
    borderTopWidth: 1,
    borderTopColor: Palette.border,
  },
  pointRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: Spacing.sm,
  },
  pointText: {
    ...Typography.body,
    color: Palette.charcoal,
    flex: 1,
  },
  primaryGoogleBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: Spacing.sm + 2,
    backgroundColor: Palette.primary,
    minHeight: 50,
    borderRadius: Radius.md,
    paddingHorizontal: Spacing.xl,
  },
  pressed: {
    opacity: 0.9,
  },
  disabled: {
    opacity: 0.65,
  },
  primaryGoogleText: {
    ...Typography.cardTitle,
    fontSize: 15,
    color: Palette.white,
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
