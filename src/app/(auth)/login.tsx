import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import React from 'react';
import {
  ActivityIndicator,
  Image,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import {
  getMissingFirebaseConfigKeys,
  GOOGLE_WEB_CLIENT_ID,
  isGoogleAuthConfigured,
} from '@/config/firebase';
import { Palette } from '@/constants/colors';
import { PET_BUNDLED_IMAGES } from '@/constants/petAssets';
import { Radius, Spacing, Typography } from '@/constants/spacing';
import { useApp } from '@/context/AppContext';

export default function LoginScreen() {
  const router = useRouter();
  const {
    authSubmitting,
    authError,
    clearAuthError,
    signInWithGoogleAccount,
  } = useApp();

  const configured = isGoogleAuthConfigured();
  const missingKeys = [
    ...getMissingFirebaseConfigKeys(),
    ...(!GOOGLE_WEB_CLIENT_ID ? ['EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID'] : []),
  ];

  const handleGoogleSignIn = async () => {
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
        <View style={styles.brandHeader}>
          <View style={styles.heroShowcase}>
            <Image
              source={PET_BUNDLED_IMAGES.hero}
              style={styles.heroPhoto}
              resizeMode="cover"
            />
            <View style={styles.logoBadge}>
              <Ionicons name="paw" size={24} color={Palette.white} />
            </View>
          </View>
          <Text style={styles.title}>Welcome to PlayWithPet</Text>
          <Text style={styles.subtitle}>
            Sign in with your Google account to sync your profile and keep your local pet care records safe.
          </Text>
        </View>

        {!configured ? (
          <View style={styles.configWarning}>
            <Ionicons
              name="construct-outline"
              size={18}
              color="#9A5B0A"
            />
            <View style={styles.configWarningTextCol}>
              <Text style={styles.configWarningTitle}>
                Firebase / Google OAuth Setup Required
              </Text>
              <Text style={styles.configWarningText}>
                Add {missingKeys.join(', ')} in `.env` and rebuild the Android/iOS development build.
              </Text>
            </View>
          </View>
        ) : null}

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
          <Text style={styles.cardHeading}>Sign In</Text>
          <Text style={styles.cardBody}>
            Use your Google account for quick, secure sign-in. Your saved pet profiles, vaccinations, medications, and appointments remain safe on your device.
          </Text>

          <Pressable
            onPress={handleGoogleSignIn}
            disabled={authSubmitting}
            accessibilityRole="button"
            accessibilityLabel="Continue with Google"
            android_ripple={{ color: 'rgba(32, 33, 36, 0.08)' }}
            style={({ pressed }) => [
              styles.googleButton,
              pressed && !authSubmitting && styles.googleButtonPressed,
              authSubmitting && styles.googleButtonDisabled,
            ]}
          >
            {authSubmitting ? (
              <>
                <ActivityIndicator size="small" color={Palette.primary} />
                <Text style={styles.googleButtonText}>
                  Signing in with Google...
                </Text>
              </>
            ) : (
              <>
                <View style={styles.googleIconBadge}>
                  <Ionicons
                    name="logo-google"
                    size={18}
                    color={Palette.primary}
                  />
                </View>
                <Text style={styles.googleButtonText}>
                  Continue with Google
                </Text>
              </>
            )}
          </Pressable>

          <View style={styles.trustList}>
            <View style={styles.trustItem}>
              <Ionicons
                name="shield-checkmark-outline"
                size={16}
                color={Palette.success}
              />
              <Text style={styles.trustText}>
                Secured by Google Sign-In
              </Text>
            </View>
            <View style={styles.trustItem}>
              <Ionicons
                name="phone-portrait-outline"
                size={16}
                color={Palette.info}
              />
              <Text style={styles.trustText}>
                Offline pet records stay safe on your device
              </Text>
            </View>
          </View>
        </View>

        <View style={styles.footerRow}>
          <Text style={styles.footerText}>New to PlayWithPet? </Text>
          <Pressable
            onPress={() => router.push('/(auth)/register')}
            hitSlop={8}
          >
            <Text style={styles.footerLink}>How account setup works</Text>
          </Pressable>
        </View>

        <View style={styles.footerRow}>
          <Pressable onPress={() => router.push('/legal')} hitSlop={8}>
            <Text style={styles.footerLink}>Privacy Policy</Text>
          </Pressable>
          <Text style={styles.footerText}> • </Text>
          <Pressable
            onPress={() => router.push({ pathname: '/legal', params: { doc: 'terms' } })}
            hitSlop={8}
          >
            <Text style={styles.footerLink}>Terms</Text>
          </Pressable>
          <Text style={styles.footerText}> • </Text>
          <Pressable
            onPress={() =>
              router.push({ pathname: '/legal', params: { doc: 'deletion' } })
            }
            hitSlop={8}
          >
            <Text style={styles.footerLink}>Delete Data</Text>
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
    justifyContent: 'center',
    paddingHorizontal: Spacing.xl,
    paddingVertical: Spacing.xxl,
  },
  brandHeader: {
    alignItems: 'center',
    marginBottom: Spacing.xl,
  },
  heroShowcase: {
    position: 'relative',
    marginBottom: Spacing.lg,
  },
  heroPhoto: {
    width: 220,
    height: 128,
    borderRadius: Radius.lg,
  },
  logoBadge: {
    position: 'absolute',
    right: -8,
    bottom: -8,
    width: 40,
    height: 40,
    borderRadius: 12,
    backgroundColor: Palette.primary,
    borderWidth: 2.5,
    borderColor: Palette.background,
    alignItems: 'center',
    justifyContent: 'center',
  },
  title: {
    ...Typography.heroTitle,
    color: Palette.charcoal,
    textAlign: 'center',
  },
  subtitle: {
    ...Typography.body,
    color: Palette.mutedText,
    textAlign: 'center',
    marginTop: Spacing.xs + 2,
    maxWidth: 320,
  },
  configWarning: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: Spacing.sm,
    backgroundColor: Palette.warningSoft,
    padding: Spacing.md,
    borderRadius: Radius.md,
    marginBottom: Spacing.md,
  },
  configWarningTextCol: {
    flex: 1,
  },
  configWarningTitle: {
    ...Typography.caption,
    fontWeight: '700',
    color: '#9A5B0A',
  },
  configWarningText: {
    ...Typography.caption,
    color: '#7C4908',
    marginTop: 2,
  },
  errorBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    backgroundColor: Palette.dangerSoft,
    padding: Spacing.md,
    borderRadius: Radius.md,
    marginBottom: Spacing.md,
  },
  errorBannerText: {
    ...Typography.caption,
    color: Palette.danger,
    flex: 1,
    fontWeight: '600',
  },
  card: {
    backgroundColor: Palette.white,
    borderRadius: Radius.lg,
    padding: Spacing.xl,
    borderWidth: 1,
    borderColor: Palette.border,
  },
  cardHeading: {
    ...Typography.sectionTitle,
    color: Palette.charcoal,
    marginBottom: Spacing.xs,
  },
  cardBody: {
    ...Typography.body,
    color: Palette.secondaryText,
    lineHeight: 20,
    marginBottom: Spacing.lg,
  },
  googleButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: Spacing.sm + 2,
    minHeight: 48,
    borderRadius: Radius.md,
    backgroundColor: Palette.white,
    borderWidth: 1.25,
    borderColor: Palette.borderStrong,
    paddingHorizontal: Spacing.lg,
  },
  googleButtonPressed: {
    backgroundColor: Palette.creamSurface,
  },
  googleButtonDisabled: {
    opacity: 0.65,
  },
  googleIconBadge: {
    width: 26,
    height: 26,
    borderRadius: 8,
    backgroundColor: Palette.primarySoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  googleButtonText: {
    ...Typography.cardTitle,
    color: Palette.charcoal,
  },
  trustList: {
    marginTop: Spacing.lg,
    paddingTop: Spacing.md,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: Palette.border,
    gap: Spacing.sm,
  },
  trustItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
  },
  trustText: {
    ...Typography.caption,
    color: Palette.mutedText,
  },
  footerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: Spacing.lg,
  },
  footerText: {
    ...Typography.caption,
    fontSize: 13,
    color: Palette.mutedText,
  },
  footerLink: {
    ...Typography.caption,
    fontSize: 13,
    fontWeight: '700',
    color: Palette.primaryDark,
  },
});
