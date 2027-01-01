import { Stack, useRouter, useSegments } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import React, { useEffect } from 'react';
import { ActivityIndicator, StyleSheet, View } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { Palette } from '@/constants/colors';
import { AppProvider, useApp } from '@/context/AppContext';

SplashScreen.preventAutoHideAsync().catch(() => {
  // Ignore if native splash screen is already hidden
});

function AuthNavigationGuard({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const segments = useSegments();
  const { isHydrated, authLoading, hasCompletedOnboarding, firebaseUser } =
    useApp();

  const rootSegment = segments[0];
  const isProtectedRoute =
    rootSegment === '(tabs)' ||
    rootSegment === 'pet' ||
    rootSegment === 'cloud-backup' ||
    rootSegment === 'service' ||
    rootSegment === 'bookings' ||
    rootSegment === 'community' ||
    rootSegment === 'adoption' ||
    rootSegment === 'lost-found' ||
    rootSegment === 'account-deletion' ||
    rootSegment === 'settings' ||
    rootSegment === 'notifications';
  const isAuthRoute = rootSegment === '(auth)';

  useEffect(() => {
    if (!isHydrated || authLoading) return;

    if (!firebaseUser && isProtectedRoute) {
      if (!hasCompletedOnboarding) {
        router.replace('/onboarding');
      } else {
        router.replace('/(auth)/login');
      }
      return;
    }

    if (firebaseUser && isAuthRoute) {
      router.replace('/(tabs)');
    }
  }, [
    isHydrated,
    authLoading,
    hasCompletedOnboarding,
    firebaseUser,
    isProtectedRoute,
    isAuthRoute,
    router,
  ]);

  if (isProtectedRoute && (!isHydrated || authLoading || !firebaseUser)) {
    return (
      <View style={guardStyles.loaderContainer}>
        <ActivityIndicator size="large" color={Palette.primary} />
      </View>
    );
  }

  return <>{children}</>;
}

const guardStyles = StyleSheet.create({
  loaderContainer: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: Palette.background,
  },
});

export default function RootLayout() {
  useEffect(() => {
    SplashScreen.hideAsync().catch(() => {
      // Ignore if already hidden
    });
  }, []);

  return (
    <SafeAreaProvider>
      <AppProvider>
        <AuthNavigationGuard>
          <StatusBar style="dark" />
          <Stack
            screenOptions={{
              headerShown: false,
              contentStyle: { backgroundColor: Palette.background },
              animation: 'fade',
            }}
          >
            <Stack.Screen name="index" />
            <Stack.Screen name="onboarding/index" />
            <Stack.Screen name="(auth)" />
            <Stack.Screen name="(tabs)" />
            <Stack.Screen
              name="cloud-backup"
              options={{ animation: 'slide_from_right' }}
            />
            <Stack.Screen
              name="account-deletion"
              options={{ animation: 'slide_from_right' }}
            />
            <Stack.Screen
              name="notifications"
              options={{ animation: 'slide_from_right' }}
            />
            <Stack.Screen
              name="settings"
              options={{ animation: 'slide_from_right' }}
            />
            <Stack.Screen
              name="legal"
              options={{ animation: 'slide_from_right' }}
            />
            <Stack.Screen
              name="service/[id]"
              options={{ animation: 'slide_from_right' }}
            />
            <Stack.Screen
              name="service/book/[id]"
              options={{ animation: 'slide_from_right' }}
            />
            <Stack.Screen
              name="bookings/index"
              options={{ animation: 'slide_from_right' }}
            />
            <Stack.Screen
              name="bookings/[id]"
              options={{ animation: 'slide_from_right' }}
            />
            <Stack.Screen
              name="community/create"
              options={{ animation: 'slide_from_bottom' }}
            />
            <Stack.Screen
              name="community/post/[id]"
              options={{ animation: 'slide_from_right' }}
            />
            <Stack.Screen
              name="community/user/[uid]"
              options={{ animation: 'slide_from_right' }}
            />
            <Stack.Screen
              name="community/user/follows"
              options={{ animation: 'slide_from_right' }}
            />
            <Stack.Screen
              name="community/groups/index"
              options={{ animation: 'slide_from_right' }}
            />
            <Stack.Screen
              name="community/groups/[id]"
              options={{ animation: 'slide_from_right' }}
            />
            <Stack.Screen
              name="community/messages/index"
              options={{ animation: 'slide_from_right' }}
            />
            <Stack.Screen
              name="community/messages/[id]"
              options={{ animation: 'slide_from_right' }}
            />
            <Stack.Screen
              name="community/notifications"
              options={{ animation: 'slide_from_right' }}
            />
            <Stack.Screen
              name="adoption/index"
              options={{ animation: 'slide_from_right' }}
            />
            <Stack.Screen
              name="adoption/[id]"
              options={{ animation: 'slide_from_right' }}
            />
            <Stack.Screen
              name="adoption/create"
              options={{ animation: 'slide_from_bottom' }}
            />
            <Stack.Screen
              name="adoption/apply/[id]"
              options={{ animation: 'slide_from_right' }}
            />
            <Stack.Screen
              name="adoption/applications"
              options={{ animation: 'slide_from_right' }}
            />
            <Stack.Screen
              name="adoption/notifications"
              options={{ animation: 'slide_from_right' }}
            />
            <Stack.Screen
              name="lost-found/index"
              options={{ animation: 'slide_from_right' }}
            />
            <Stack.Screen
              name="lost-found/[id]"
              options={{ animation: 'slide_from_right' }}
            />
            <Stack.Screen
              name="lost-found/create"
              options={{ animation: 'slide_from_bottom' }}
            />
            <Stack.Screen
              name="pet/add"
              options={{ animation: 'slide_from_bottom' }}
            />
            <Stack.Screen
              name="pet/[id]/index"
              options={{ animation: 'slide_from_right' }}
            />
            <Stack.Screen
              name="pet/[id]/edit"
              options={{ animation: 'slide_from_right' }}
            />
            <Stack.Screen
              name="pet/[id]/health-records"
              options={{ animation: 'slide_from_right' }}
            />
            <Stack.Screen
              name="pet/[id]/vaccinations"
              options={{ animation: 'slide_from_right' }}
            />
            <Stack.Screen
              name="pet/[id]/medications"
              options={{ animation: 'slide_from_right' }}
            />
            <Stack.Screen
              name="pet/[id]/appointments"
              options={{ animation: 'slide_from_right' }}
            />
          </Stack>
        </AuthNavigationGuard>
      </AppProvider>
    </SafeAreaProvider>
  );
}
