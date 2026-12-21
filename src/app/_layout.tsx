import { Stack } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import React, { useEffect } from 'react';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { Palette } from '@/constants/colors';
import { AppProvider } from '@/context/AppContext';

SplashScreen.preventAutoHideAsync().catch(() => {
  // Ignore if native splash screen is already hidden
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
      </AppProvider>
    </SafeAreaProvider>
  );
}
