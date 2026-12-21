import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import React from 'react';
import {
  Alert,
  Pressable,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { AppButton } from '@/components/common/AppButton';
import { Badge } from '@/components/common/Badge';
import { ScreenHeader } from '@/components/common/ScreenHeader';
import { UserAvatar } from '@/components/common/UserAvatar';
import { Palette } from '@/constants/colors';
import { Radius, Shadows, Spacing, Typography } from '@/constants/spacing';
import { useApp } from '@/context/AppContext';

export default function ProfileScreen() {
  const router = useRouter();
  const {
    user,
    pets,
    notificationsEnabled,
    toggleNotifications,
    logoutDemo,
    resetOnboarding,
  } = useApp();

  const handleSettingsPress = () => {
    Alert.alert(
      'App Settings (Phase 1)',
      'You can replay the introductory onboarding slides or manage your local demo preferences.',
      [
        { text: 'Close', style: 'cancel' },
        {
          text: 'Replay Onboarding',
          onPress: async () => {
            await resetOnboarding();
            router.replace('/onboarding');
          },
        },
      ]
    );
  };

  const handleHelpPress = () => {
    Alert.alert(
      'Help & Support',
      'PetPal Connect Phase 1 is an offline UI & navigation prototype using sample mock data. Need assistance? Future phases will connect live veterinary directories, reminders, and community features.'
    );
  };

  const handleLogout = () => {
    Alert.alert(
      'Log Out of Demo Session?',
      'This will clear your simulated local session and return to the Login screen.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Log Out',
          style: 'destructive',
          onPress: async () => {
            await logoutDemo();
            router.replace('/(auth)/login');
          },
        },
      ]
    );
  };

  return (
    <SafeAreaView style={styles.safeArea} edges={['top']}>
      <ScrollView
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        <ScreenHeader title="Profile" subtitle="Account & demo preferences" />

        <View style={styles.profileCard}>
          <UserAvatar name={user?.fullName ?? 'Alex Morgan'} size={66} />
          <View style={styles.profileInfo}>
            <Text style={styles.name}>{user?.fullName ?? 'Alex Morgan'}</Text>
            <Text style={styles.email}>
              {user?.email ?? 'alex.morgan@petpal.demo'}
            </Text>
            <View style={styles.badgeWrap}>
              <Badge label="Local Demo Session" tone="info" />
            </View>
          </View>
        </View>

        <View style={styles.menuCard}>
          <Pressable
            onPress={() => router.push('/(tabs)/pets')}
            style={({ pressed }) => [styles.menuRow, pressed && styles.pressed]}
          >
            <View style={[styles.menuIcon, { backgroundColor: Palette.primarySoft }]}>
              <Ionicons name="paw" size={19} color={Palette.primary} />
            </View>
            <View style={styles.menuTextCol}>
              <Text style={styles.menuTitle}>My Pets</Text>
              <Text style={styles.menuSubtitle}>
                {pets.length} {pets.length === 1 ? 'pet profile' : 'pet profiles'}
              </Text>
            </View>
            <Ionicons name="chevron-forward" size={18} color={Palette.mutedText} />
          </Pressable>

          <View style={styles.divider} />

          <View style={styles.menuRow}>
            <View style={[styles.menuIcon, { backgroundColor: Palette.accentSoft }]}>
              <Ionicons name="notifications" size={19} color="#D97724" />
            </View>
            <View style={styles.menuTextCol}>
              <Text style={styles.menuTitle}>Notifications</Text>
              <Text style={styles.menuSubtitle}>
                Vaccination & appointment alerts (local)
              </Text>
            </View>
            <Switch
              value={notificationsEnabled}
              onValueChange={toggleNotifications}
              trackColor={{ false: Palette.borderStrong, true: Palette.primarySoft }}
              thumbColor={notificationsEnabled ? Palette.primary : '#F4F4F5'}
            />
          </View>

          <View style={styles.divider} />

          <Pressable
            onPress={handleSettingsPress}
            style={({ pressed }) => [styles.menuRow, pressed && styles.pressed]}
          >
            <View style={[styles.menuIcon, { backgroundColor: Palette.infoSoft }]}>
              <Ionicons name="settings-outline" size={19} color={Palette.info} />
            </View>
            <View style={styles.menuTextCol}>
              <Text style={styles.menuTitle}>Settings</Text>
              <Text style={styles.menuSubtitle}>
                Onboarding & app preferences
              </Text>
            </View>
            <Ionicons name="chevron-forward" size={18} color={Palette.mutedText} />
          </Pressable>

          <View style={styles.divider} />

          <Pressable
            onPress={handleHelpPress}
            style={({ pressed }) => [styles.menuRow, pressed && styles.pressed]}
          >
            <View style={[styles.menuIcon, { backgroundColor: Palette.successSoft }]}>
              <Ionicons
                name="help-circle-outline"
                size={20}
                color={Palette.success}
              />
            </View>
            <View style={styles.menuTextCol}>
              <Text style={styles.menuTitle}>Help & Support</Text>
              <Text style={styles.menuSubtitle}>
                Phase 1 guide & sample data info
              </Text>
            </View>
            <Ionicons name="chevron-forward" size={18} color={Palette.mutedText} />
          </Pressable>
        </View>

        <AppButton
          title="Logout"
          variant="outline"
          iconName="log-out-outline"
          onPress={handleLogout}
          fullWidth
          style={styles.logoutBtn}
        />

        <Text style={styles.versionNote}>
          PetPal Connect • Phase 1 Mobile Foundation (v1.0.0)
        </Text>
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
    paddingHorizontal: Spacing.xl,
    paddingTop: Spacing.md,
    paddingBottom: Spacing.xxxl,
  },
  profileCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: Palette.white,
    borderRadius: Radius.lg,
    padding: Spacing.xl,
    borderWidth: 1,
    borderColor: Palette.border,
    marginBottom: Spacing.xl,
    ...Shadows.card,
  },
  profileInfo: {
    flex: 1,
    marginLeft: Spacing.lg,
  },
  name: {
    ...Typography.sectionTitle,
    color: Palette.charcoal,
  },
  email: {
    ...Typography.body,
    color: Palette.mutedText,
    marginTop: 2,
  },
  badgeWrap: {
    marginTop: Spacing.sm,
  },
  menuCard: {
    backgroundColor: Palette.white,
    borderRadius: Radius.lg,
    borderWidth: 1,
    borderColor: Palette.border,
    overflow: 'hidden',
    ...Shadows.card,
  },
  menuRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: Spacing.lg,
    paddingVertical: Spacing.md + 2,
    gap: Spacing.md,
  },
  pressed: {
    backgroundColor: Palette.background,
  },
  menuIcon: {
    width: 38,
    height: 38,
    borderRadius: Radius.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
  menuTextCol: {
    flex: 1,
  },
  menuTitle: {
    ...Typography.bodyMedium,
    color: Palette.charcoal,
  },
  menuSubtitle: {
    ...Typography.caption,
    color: Palette.mutedText,
    marginTop: 1,
  },
  divider: {
    height: 1,
    backgroundColor: Palette.border,
    marginLeft: 66,
  },
  logoutBtn: {
    marginTop: Spacing.xl,
  },
  versionNote: {
    ...Typography.caption,
    color: Palette.mutedText,
    textAlign: 'center',
    marginTop: Spacing.lg,
  },
});
