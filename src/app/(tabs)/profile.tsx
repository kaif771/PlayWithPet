import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import React, { useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Modal,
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
import { LEGAL_CONFIG } from '@/config/legal';
import { Palette, Pastels } from '@/constants/colors';
import { Radius, Shadows, Spacing, Typography } from '@/constants/spacing';
import { useApp } from '@/context/AppContext';
import {
  checkForLatestGitHubUpdate,
  downloadAndInstallAndroidApk,
  getInstalledAppVersion,
  openUnknownAppInstallSettings,
  type UpdateCheckResult,
} from '@/services/appUpdateService';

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

  const [checkingUpdate, setCheckingUpdate] = useState(false);
  const [updateResult, setUpdateResult] = useState<UpdateCheckResult | null>(null);
  const [updateModalVisible, setUpdateModalVisible] = useState(false);
  const [downloadingUpdate, setDownloadingUpdate] = useState(false);
  const [downloadProgress, setDownloadProgress] = useState(0);
  const [updateError, setUpdateError] = useState<string | null>(null);
  const [showInstallPermissionHelp, setShowInstallPermissionHelp] = useState(false);

  const installedVersion = useMemo(() => getInstalledAppVersion(), []);

  const handleCheckForUpdates = async () => {
    setCheckingUpdate(true);
    setUpdateError(null);
    setShowInstallPermissionHelp(false);
    try {
      const result = await checkForLatestGitHubUpdate();
      setUpdateResult(result);

      if (result.status === 'up_to_date') {
        Alert.alert(
          'PlayWithPet is Up to Date',
          `You are running the latest published version (v${result.currentVersion}).`
        );
        return;
      }

      if (result.status === 'no_apk_asset') {
        Alert.alert(
          `Release v${result.latestRelease.version} Found`,
          'A newer release tag exists on GitHub, but no Android APK asset has been attached to it yet.'
        );
        return;
      }

      setDownloadProgress(0);
      setUpdateModalVisible(true);
    } catch (error) {
      Alert.alert(
        'Update Check Failed',
        error instanceof Error
          ? error.message
          : 'Could not check GitHub Releases right now.'
      );
    } finally {
      setCheckingUpdate(false);
    }
  };

  const handleDownloadAndInstall = async () => {
    if (!updateResult?.latestRelease.apkDownloadUrl || !updateResult.latestRelease.apkAssetName) {
      return;
    }

    setDownloadingUpdate(true);
    setDownloadProgress(0);
    setUpdateError(null);
    setShowInstallPermissionHelp(false);

    try {
      await downloadAndInstallAndroidApk({
        downloadUrl: updateResult.latestRelease.apkDownloadUrl,
        assetName: updateResult.latestRelease.apkAssetName,
        releasePageUrl: updateResult.latestRelease.htmlUrl,
        onProgress: setDownloadProgress,
      });
    } catch (error) {
      const message =
        error instanceof Error
          ? error.message
          : 'Unable to download or launch the installer.';
      setUpdateError(message);
      if (message.toLowerCase().includes('unknown apps')) {
        setShowInstallPermissionHelp(true);
      }
    } finally {
      setDownloadingUpdate(false);
    }
  };

  const backupSubtitle = React.useMemo(() => {
    if (!cloudSyncSummary || cloudSyncSummary.status === 'never_backed_up') {
      return 'Back up pet & health records safely';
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
    return 'All pet records backed up';
  }, [cloudSyncSummary]);

  const handleSettingsPress = () => {
    Alert.alert(
      'App Preferences',
      'Your pet profiles, health records, vaccinations, medications, and appointments are saved privately on this device.',
      [
        { text: 'Close', style: 'cancel' },
        {
          text: 'Load Sample Pet (Bruno)',
          onPress: async () => {
            const added = await restoreDemoPet();
            Alert.alert(
              added ? 'Sample Pet Loaded' : 'Already Loaded',
              added
                ? 'Sample pet Bruno has been added to My Pets.'
                : 'Sample pet Bruno is already in your pet list.'
            );
          },
        },
        {
          text: 'Replay Intro Tour',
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
      `PlayWithPet keeps your pet profiles and user-entered health records organized safely. Reminder alerts depend on device permissions and battery settings, and never replace veterinary guidance.\n\nSupport: ${LEGAL_CONFIG.supportEmail}`,
      [
        { text: 'Close', style: 'cancel' },
        {
          text: 'Privacy & Legal',
          onPress: () => router.push('/legal'),
        },
      ]
    );
  };

  const handleLogout = () => {
    Alert.alert(
      'Log Out of PlayWithPet?',
      'Your saved pet records, photos, appointments, and account profile stay safely preserved.',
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
              <Badge label="Signed in with Google" tone="success" />
            </View>
          </View>
        </View>

        <View style={styles.menuCard}>
          <Pressable
            onPress={() => router.push('/(tabs)/pets')}
            style={({ pressed }) => [styles.menuRow, pressed && styles.pressed]}
          >
            <View style={[styles.menuIcon, { backgroundColor: Pastels.lavender }]}>
              <Ionicons name="paw" size={19} color="#5B2DC6" />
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
            onPress={() => router.push('/bookings')}
            style={({ pressed }) => [styles.menuRow, pressed && styles.pressed]}
          >
            <View style={[styles.menuIcon, { backgroundColor: Pastels.peach }]}>
              <Ionicons name="calendar-outline" size={19} color="#B9571B" />
            </View>
            <View style={styles.menuTextCol}>
              <Text style={styles.menuTitle}>My Service Bookings</Text>
              <Text style={styles.menuSubtitle}>
                Upcoming & past local pet appointments
              </Text>
            </View>
            <Ionicons name="chevron-forward" size={18} color={Palette.mutedText} />
          </Pressable>

          <View style={styles.divider} />

          <Pressable
            onPress={() => router.push('/adoption/applications')}
            style={({ pressed }) => [styles.menuRow, pressed && styles.pressed]}
          >
            <View style={[styles.menuIcon, { backgroundColor: Pastels.softPink }]}>
              <Ionicons name="heart-outline" size={19} color="#B83353" />
            </View>
            <View style={styles.menuTextCol}>
              <Text style={styles.menuTitle}>Adoption & Applications</Text>
              <Text style={styles.menuSubtitle}>
                Saved applications & rehoming listings
              </Text>
            </View>
            <Ionicons name="chevron-forward" size={18} color={Palette.mutedText} />
          </Pressable>

          <View style={styles.divider} />

          <Pressable
            onPress={() => router.push('/cloud-backup')}
            style={({ pressed }) => [styles.menuRow, pressed && styles.pressed]}
          >
            <View style={[styles.menuIcon, { backgroundColor: Pastels.skyBlue }]}>
              <Ionicons name="cloud-upload-outline" size={19} color="#1E52C7" />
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

          <Pressable
            onPress={() => router.push('/notifications')}
            style={({ pressed }) => [styles.menuRow, pressed && styles.pressed]}
          >
            <View style={[styles.menuIcon, { backgroundColor: Palette.accentSoft }]}>
              <Ionicons name="notifications" size={19} color="#D97724" />
            </View>
            <View style={styles.menuTextCol}>
              <Text style={styles.menuTitle}>Notifications & Reminders</Text>
              <Text style={styles.menuSubtitle}>
                {notificationsEnabled
                  ? notificationPermissionGranted
                    ? 'Care reminders, community & adoption alerts'
                    : 'Alerts enabled (permission requested on schedule)'
                  : 'Care reminder notifications paused'}
              </Text>
            </View>
            <Switch
              value={notificationsEnabled}
              onValueChange={toggleNotifications}
              trackColor={{ false: Palette.borderStrong, true: Palette.primarySoft }}
              thumbColor={notificationsEnabled ? Palette.primary : '#F4F4F5'}
            />
          </Pressable>

          <View style={styles.divider} />

          <Pressable
            onPress={handleSettingsPress}
            style={({ pressed }) => [styles.menuRow, pressed && styles.pressed]}
          >
            <View style={[styles.menuIcon, { backgroundColor: Palette.infoSoft }]}>
              <Ionicons name="settings-outline" size={19} color={Palette.info} />
            </View>
            <View style={styles.menuTextCol}>
              <Text style={styles.menuTitle}>App Preferences</Text>
              <Text style={styles.menuSubtitle}>
                Intro tour & sample pet controls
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
                Care guides & support details
              </Text>
            </View>
            <Ionicons name="chevron-forward" size={18} color={Palette.mutedText} />
          </Pressable>

          <View style={styles.divider} />

          <Pressable
            onPress={handleCheckForUpdates}
            disabled={checkingUpdate}
            style={({ pressed }) => [styles.menuRow, pressed && styles.pressed]}
          >
            <View style={[styles.menuIcon, { backgroundColor: Palette.primarySoft }]}>
              <Ionicons name="cloud-download-outline" size={19} color={Palette.primaryDark} />
            </View>
            <View style={styles.menuTextCol}>
              <Text style={styles.menuTitle}>About & App Updates</Text>
              <Text style={styles.menuSubtitle}>
                {checkingUpdate
                  ? 'Checking for updates...'
                  : `Installed v${installedVersion} • Check latest version`}
              </Text>
            </View>
            {checkingUpdate ? (
              <ActivityIndicator size="small" color={Palette.primary} />
            ) : (
              <Badge label="Check" tone="primary" />
            )}
          </Pressable>

          <View style={styles.divider} />

          <Pressable
            onPress={() => router.push('/legal')}
            style={({ pressed }) => [styles.menuRow, pressed && styles.pressed]}
          >
            <View style={[styles.menuIcon, { backgroundColor: Pastels.mintGreen }]}>
              <Ionicons name="shield-checkmark-outline" size={19} color={Palette.success} />
            </View>
            <View style={styles.menuTextCol}>
              <Text style={styles.menuTitle}>Privacy Policy, Terms & Rules</Text>
              <Text style={styles.menuSubtitle}>
                Data usage, community safety & terms
              </Text>
            </View>
            <Ionicons name="chevron-forward" size={18} color={Palette.mutedText} />
          </Pressable>

          <View style={styles.divider} />

          <Pressable
            onPress={() => router.push('/account-deletion')}
            style={({ pressed }) => [styles.menuRow, pressed && styles.pressed]}
          >
            <View style={[styles.menuIcon, { backgroundColor: Palette.dangerSoft }]}>
              <Ionicons name="trash-outline" size={19} color={Palette.danger} />
            </View>
            <View style={styles.menuTextCol}>
              <Text style={[styles.menuTitle, { color: Palette.danger }]}>
                Delete Account
              </Text>
              <Text style={styles.menuSubtitle}>
                Permanently remove your account & synced data
              </Text>
            </View>
            <Ionicons name="chevron-forward" size={18} color={Palette.mutedText} />
          </Pressable>
        </View>

        <AppButton
          title={checkingUpdate ? 'Checking Updates...' : 'Check for Updates'}
          variant="pastel"
          pastelColor={Pastels.peach}
          iconName="cloud-download-outline"
          loading={checkingUpdate}
          onPress={handleCheckForUpdates}
          fullWidth
          style={styles.logoutBtn}
        />

        <AppButton
          title="Logout"
          variant="destructive"
          iconName="log-out-outline"
          onPress={handleLogout}
          loading={authSubmitting}
          fullWidth
          style={styles.logoutBtn}
        />

        <Text style={styles.versionNote}>
          PlayWithPet v{installedVersion} • {LEGAL_CONFIG.developerName}
        </Text>
      </ScrollView>

      <Modal
        visible={updateModalVisible}
        transparent
        animationType="fade"
        onRequestClose={() => {
          if (!downloadingUpdate) setUpdateModalVisible(false);
        }}
      >
        <View style={styles.modalBackdrop}>
          <View style={styles.modalCard}>
            <View style={styles.modalHeaderRow}>
              <View style={[styles.menuIcon, { backgroundColor: Palette.primarySoft }]}>
                <Ionicons name="download-outline" size={20} color={Palette.primary} />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={styles.modalTitle}>Update Available</Text>
                <Text style={styles.modalSubtitle}>
                  v{updateResult?.currentVersion ?? installedVersion} → v
                  {updateResult?.latestRelease.version}
                </Text>
              </View>
            </View>

            <ScrollView style={styles.releaseNotesScroll}>
              <Text style={styles.releaseNotesLabel}>Release Notes</Text>
              <Text style={styles.releaseNotesBody}>
                {updateResult?.latestRelease.releaseNotes ||
                  'Improvements and bug fixes.'}
              </Text>
            </ScrollView>

            {downloadingUpdate ? (
              <View style={styles.progressSection}>
                <View style={styles.progressTrack}>
                  <View
                    style={[
                      styles.progressFill,
                      { width: `${Math.round(downloadProgress * 100)}%` },
                    ]}
                  />
                </View>
                <Text style={styles.progressText}>
                  Downloading APK ({Math.round(downloadProgress * 100)}%)...
                </Text>
              </View>
            ) : null}

            {updateError ? (
              <View style={styles.updateErrorBox}>
                <Text style={styles.updateErrorText}>{updateError}</Text>
                {showInstallPermissionHelp ? (
                  <AppButton
                    title="Allow Unknown App Installs"
                    variant="outline"
                    compact
                    iconName="settings-outline"
                    onPress={openUnknownAppInstallSettings}
                  />
                ) : null}
              </View>
            ) : null}

            <View style={styles.modalBtnRow}>
              <AppButton
                title="Later"
                variant="outline"
                compact
                disabled={downloadingUpdate}
                onPress={() => setUpdateModalVisible(false)}
                style={styles.modalBtn}
              />
              <AppButton
                title={downloadingUpdate ? 'Downloading...' : 'Update Now'}
                compact
                iconName="cloud-download-outline"
                loading={downloadingUpdate}
                onPress={handleDownloadAndInstall}
                style={styles.modalBtn}
              />
            </View>
          </View>
        </View>
      </Modal>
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
    borderRadius: Radius.xl,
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
    borderRadius: Radius.xl,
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
    width: 40,
    height: 40,
    borderRadius: 20,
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
    marginTop: Spacing.md,
  },
  versionNote: {
    ...Typography.caption,
    color: Palette.mutedText,
    textAlign: 'center',
    marginTop: Spacing.lg,
  },
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(20, 22, 26, 0.5)',
    justifyContent: 'center',
    padding: Spacing.xl,
  },
  modalCard: {
    backgroundColor: Palette.white,
    borderRadius: Radius.lg,
    padding: Spacing.xl,
    gap: Spacing.md,
    ...Shadows.card,
  },
  modalHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
  },
  modalTitle: {
    ...Typography.sectionTitle,
    color: Palette.charcoal,
  },
  modalSubtitle: {
    ...Typography.caption,
    color: Palette.primaryDark,
    fontWeight: '700',
    marginTop: 2,
  },
  releaseNotesScroll: {
    maxHeight: 160,
    backgroundColor: Palette.background,
    borderRadius: Radius.md,
    padding: Spacing.md,
  },
  releaseNotesLabel: {
    ...Typography.caption,
    fontWeight: '700',
    color: Palette.charcoal,
    marginBottom: 4,
  },
  releaseNotesBody: {
    ...Typography.body,
    color: Palette.secondaryText,
  },
  progressSection: {
    gap: 6,
  },
  progressTrack: {
    height: 8,
    backgroundColor: Palette.border,
    borderRadius: Radius.pill,
    overflow: 'hidden',
  },
  progressFill: {
    height: '100%',
    backgroundColor: Palette.primary,
  },
  progressText: {
    ...Typography.caption,
    color: Palette.secondaryText,
    textAlign: 'right',
  },
  updateErrorBox: {
    backgroundColor: Palette.primarySoft,
    borderRadius: Radius.md,
    padding: Spacing.md,
    gap: Spacing.sm,
  },
  updateErrorText: {
    ...Typography.caption,
    color: Palette.primaryDark,
  },
  modalBtnRow: {
    flexDirection: 'row',
    gap: Spacing.sm,
  },
  modalBtn: {
    flex: 1,
  },
});
