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
    notificationPermissionGranted,
    cloudSyncSummary,
    authSubmitting,
    toggleNotifications,
    signOutAccount,
    resetOnboarding,
    restoreDemoPet,
  } = useApp();

  const backupSubtitle = React.useMemo(() => {
    if (!cloudSyncSummary || cloudSyncSummary.status === 'never_backed_up') {
      return 'Back up SQLite pet records to Firestore';
    }
    if (cloudSyncSummary.failedCount > 0) {
      return `${cloudSyncSummary.failedCount} failed • Tap to review & retry`;
    }
    if (cloudSyncSummary.conflictCount > 0) {
      return `${cloudSyncSummary.conflictCount} conflict(s) detected • Tap to review`;
    }
    if (cloudSyncSummary.lastSuccessAt) {
      const formatted = new Date(cloudSyncSummary.lastSuccessAt).toLocaleDateString();
      return `Last backup: ${formatted} • ${cloudSyncSummary.syncedCount} synced`;
    }
    return 'Synced with Cloud Firestore';
  }, [cloudSyncSummary]);

  const handleSettingsPress = () => {
    Alert.alert(
      'App & Data Settings',
      'Pets, health records, vaccinations, medications, and appointments are stored locally in SQLite on this device.',
      [
        { text: 'Close', style: 'cancel' },
        {
          text: 'Load Demo Pet (Bruno)',
          onPress: async () => {
            const added = await restoreDemoPet();
            Alert.alert(
              added ? 'Demo Pet Loaded' : 'Already Loaded',
              added
                ? 'Sample pet Bruno has been added to My Pets.'
                : 'Sample pet Bruno is already in your pet list.'
            );
          },
        },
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
      'PlayWithPet stores your pet profiles and user-entered health records locally using SQLite. Reminder notifications depend on device permissions and OS battery settings and are never a substitute for veterinary guidance.'
    );
  };

  const handleLogout = () => {
    Alert.alert(
      'Log Out of PlayWithPet?',
      'Your local SQLite pet records, photos, appointments, and cloud profile stay safely preserved.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Log Out',
          style: 'destructive',
          onPress: async () => {
            try {
              await signOutAccount();
              router.replace('/(auth)/login');
            } catch {
              Alert.alert(
                'Sign Out Failed',
                'Could not sign out cleanly. Please try again.'
              );
            }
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
        <ScreenHeader title="Profile" subtitle="Account & care preferences" />

        <View style={styles.profileCard}>
          <UserAvatar
            name={user?.fullName ?? 'Pet Parent'}
            photoURL={user?.photoURL}
            size={66}
          />
          <View style={styles.profileInfo}>
            <Text style={styles.name}>{user?.fullName ?? 'Pet Parent'}</Text>
            <Text style={styles.email}>{user?.email || 'Not signed in'}</Text>
            <View style={styles.badgeWrap}>
              <Badge label="Google • Firebase Auth" tone="success" />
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

          <Pressable
            onPress={() => router.push('/cloud-backup')}
            style={({ pressed }) => [styles.menuRow, pressed && styles.pressed]}
          >
            <View style={[styles.menuIcon, { backgroundColor: Palette.infoSoft }]}>
              <Ionicons name="cloud-upload-outline" size={19} color={Palette.info} />
            </View>
            <View style={styles.menuTextCol}>
              <Text style={styles.menuTitle}>Cloud Backup & Sync</Text>
              <Text style={styles.menuSubtitle}>{backupSubtitle}</Text>
            </View>
            {cloudSyncSummary && cloudSyncSummary.failedCount > 0 ? (
              <Badge label={`${cloudSyncSummary.failedCount} Failed`} tone="warning" />
            ) : cloudSyncSummary?.status === 'synced' ? (
              <Badge label="Synced" tone="success" />
            ) : null}
            <Ionicons name="chevron-forward" size={18} color={Palette.mutedText} />
          </Pressable>

          <View style={styles.divider} />

          <View style={styles.menuRow}>
            <View style={[styles.menuIcon, { backgroundColor: Palette.accentSoft }]}>
              <Ionicons name="notifications" size={19} color="#D97724" />
            </View>
            <View style={styles.menuTextCol}>
              <Text style={styles.menuTitle}>Local Reminder Alerts</Text>
              <Text style={styles.menuSubtitle}>
                {notificationsEnabled
                  ? notificationPermissionGranted
                    ? 'Device permission granted'
                    : 'Enabled (permission requested on schedule)'
                  : 'Reminders paused'}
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
              <Text style={styles.menuTitle}>Settings & Demo Data</Text>
              <Text style={styles.menuSubtitle}>
                Onboarding & sample pet controls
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
                Local storage & notification notes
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
          loading={authSubmitting}
          fullWidth
          style={styles.logoutBtn}
        />

        <Text style={styles.versionNote}>
          PlayWithPet • Firebase Auth + Local SQLite Pet Care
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
