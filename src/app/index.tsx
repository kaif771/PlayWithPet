import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import React, { useEffect, useState } from 'react';
import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Palette } from '@/constants/colors';
import { Radius, Shadows, Spacing, Typography } from '@/constants/spacing';
import { useApp } from '@/context/AppContext';

export default function BrandedSplashScreen() {
  const router = useRouter();
  const { isHydrated, authLoading, hasCompletedOnboarding, firebaseUser } =
    useApp();
  const [minDelayDone, setMinDelayDone] = useState(false);

  useEffect(() => {
    const timer = setTimeout(() => {
      setMinDelayDone(true);
    }, 1100);
    return () => clearTimeout(timer);
  }, []);

  useEffect(() => {
    if (!isHydrated || authLoading || !minDelayDone) return;

    if (!hasCompletedOnboarding) {
      router.replace('/onboarding');
    } else if (!firebaseUser) {
      router.replace('/(auth)/login');
    } else {
      router.replace('/(tabs)');
    }
  }, [
    isHydrated,
    authLoading,
    minDelayDone,
    hasCompletedOnboarding,
    firebaseUser,
    router,
  ]);

  return (
    <View style={styles.container}>
      <StatusBar style="light" />
      <View style={styles.circleTopRight} />
      <View style={styles.circleBottomLeft} />

      <SafeAreaView style={styles.safeArea}>
        <View style={styles.centerContent}>
          <View style={styles.logoCard}>
            <Ionicons name="paw" size={56} color={Palette.primary} />
            <View style={styles.heartBadge}>
              <Ionicons name="heart" size={18} color={Palette.white} />
            </View>
          </View>

          <Text style={styles.brandName}>PlayWithPet</Text>
          <Text style={styles.tagline}>Every Pet Deserves a Happy Life.</Text>
        </View>

        <View style={styles.bottomFooter}>
          <ActivityIndicator size="small" color={Palette.white} />
          <Text style={styles.loadingLabel}>Preparing your pet care hub...</Text>
        </View>
      </SafeAreaView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: Palette.primary,
    position: 'relative',
    overflow: 'hidden',
  },
  circleTopRight: {
    position: 'absolute',
    width: 280,
    height: 280,
    borderRadius: 140,
    backgroundColor: 'rgba(255, 255, 255, 0.08)',
    top: -90,
    right: -80,
  },
  circleBottomLeft: {
    position: 'absolute',
    width: 240,
    height: 240,
    borderRadius: 120,
    backgroundColor: 'rgba(255, 255, 255, 0.07)',
    bottom: -70,
    left: -60,
  },
  safeArea: {
    flex: 1,
    justifyContent: 'space-between',
    paddingHorizontal: Spacing.xxl,
    paddingVertical: Spacing.xxl,
  },
  centerContent: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  logoCard: {
    width: 112,
    height: 112,
    borderRadius: Radius.xl + 8,
    backgroundColor: Palette.white,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: Spacing.xl,
    position: 'relative',
    ...Shadows.floating,
  },
  heartBadge: {
    position: 'absolute',
    bottom: -6,
    right: -6,
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: Palette.accent,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 3,
    borderColor: Palette.primary,
  },
  brandName: {
    ...Typography.heroTitle,
    fontSize: 32,
    lineHeight: 38,
    color: Palette.white,
    textAlign: 'center',
  },
  tagline: {
    ...Typography.body,
    fontSize: 16,
    color: 'rgba(255, 255, 255, 0.92)',
    textAlign: 'center',
    marginTop: Spacing.sm,
    fontWeight: '500',
  },
  bottomFooter: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: Spacing.sm + 2,
    paddingBottom: Spacing.md,
  },
  loadingLabel: {
    ...Typography.caption,
    color: 'rgba(255, 255, 255, 0.88)',
  },
});
