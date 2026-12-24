import { Ionicons } from '@expo/vector-icons';
import { Tabs } from 'expo-router';
import React from 'react';
import { Platform, Pressable, StyleSheet, Text, View } from 'react-native';

import { Palette } from '@/constants/colors';
import { Shadows, Typography } from '@/constants/spacing';

type TabBarRenderProps = Parameters<
  NonNullable<React.ComponentProps<typeof Tabs>['tabBar']>
>[0];

const TAB_CONFIG: Record<
  string,
  {
    label: string;
    activeIcon: React.ComponentProps<typeof Ionicons>['name'];
    inactiveIcon: React.ComponentProps<typeof Ionicons>['name'];
  }
> = {
  index: { label: 'Home', activeIcon: 'home', inactiveIcon: 'home-outline' },
  pets: { label: 'Pets', activeIcon: 'paw', inactiveIcon: 'paw-outline' },
  services: {
    label: 'Services',
    activeIcon: 'medkit',
    inactiveIcon: 'medkit-outline',
  },
  community: {
    label: 'Social',
    activeIcon: 'people',
    inactiveIcon: 'people-outline',
  },
  profile: {
    label: 'Profile',
    activeIcon: 'person',
    inactiveIcon: 'person-outline',
  },
};

function FloatingPillTabBar({
  state,
  descriptors,
  emitter,
  navigateToTab,
  insets,
}: TabBarRenderProps) {
  const bottomMargin = Math.max(
    insets?.bottom ?? 0,
    Platform.OS === 'android' ? 12 : 10
  );

  return (
    <View style={[styles.outerWrap, { paddingBottom: bottomMargin }]}>
      <View style={styles.pillBar} accessibilityRole="tablist">
        {state.routes.map((route, index) => {
          const isFocused = state.index === index;
          const cfg = TAB_CONFIG[route.name] ?? {
            label: route.name,
            activeIcon: 'ellipse',
            inactiveIcon: 'ellipse-outline',
          };
          const descriptor = descriptors[route.key];
          const options = descriptor?.options;

          const onPress = () => {
            const event = emitter.emit({
              type: 'tabPress',
              target: route.key,
              canPreventDefault: true,
            });
            if (!isFocused && !event.defaultPrevented) {
              navigateToTab(route.key);
            }
          };

          const onLongPress = () => {
            emitter.emit({
              type: 'tabLongPress',
              target: route.key,
            });
          };

          return (
            <Pressable
              key={route.key}
              onPress={onPress}
              onLongPress={onLongPress}
              accessibilityRole="tab"
              accessibilityState={isFocused ? { selected: true } : {}}
              accessibilityLabel={options?.tabBarAccessibilityLabel ?? cfg.label}
              style={({ pressed }) => [
                styles.tabItem,
                isFocused && styles.tabItemActive,
                pressed && !isFocused && styles.tabPressed,
              ]}
            >
              <Ionicons
                name={isFocused ? cfg.activeIcon : cfg.inactiveIcon}
                size={20}
                color={Palette.white}
              />
              {isFocused ? (
                <Text style={styles.activeLabel} numberOfLines={1}>
                  {cfg.label}
                </Text>
              ) : null}
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

export default function TabsLayout() {
  return (
    <Tabs
      screenOptions={{ headerShown: false }}
      tabBar={(props) => <FloatingPillTabBar {...props} />}
    >
      <Tabs.Screen name="index" options={{ title: 'Home' }} />
      <Tabs.Screen name="pets" options={{ title: 'My Pets' }} />
      <Tabs.Screen name="services" options={{ title: 'Services' }} />
      <Tabs.Screen name="community" options={{ title: 'Community' }} />
      <Tabs.Screen name="profile" options={{ title: 'Profile' }} />
    </Tabs>
  );
}

const styles = StyleSheet.create({
  outerWrap: {
    backgroundColor: Palette.background,
    paddingHorizontal: 18,
    paddingTop: 6,
  },
  pillBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: Palette.blackNav,
    borderRadius: 34,
    paddingHorizontal: 8,
    paddingVertical: 8,
    minHeight: 64,
    ...Shadows.floating,
  },
  tabItem: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    minWidth: 48,
    minHeight: 48,
    paddingHorizontal: 12,
    borderRadius: 26,
    gap: 6,
  },
  tabItemActive: {
    backgroundColor: Palette.primary,
    paddingHorizontal: 16,
  },
  tabPressed: {
    opacity: 0.78,
  },
  activeLabel: {
    ...Typography.caption,
    fontWeight: '700',
    color: Palette.white,
  },
});
