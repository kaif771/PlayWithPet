import { Ionicons } from '@expo/vector-icons';
import { useFocusEffect, useRouter } from 'expo-router';
import React, { useCallback, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Linking,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { AppButton } from '@/components/common/AppButton';
import { Badge } from '@/components/common/Badge';
import { ConfirmModal } from '@/components/common/ConfirmModal';
import { LEGAL_CONFIG } from '@/config/legal';
import { Palette, Pastels } from '@/constants/colors';
import { Radius, Spacing, Typography } from '@/constants/spacing';
import { useApp } from '@/context/AppContext';
import {
  checkForLatestGitHubUpdate,
  getInstalledAppVersion,
} from '@/services/appUpdateService';
import {
  getSavedManualArea,
  getSavedSearchRadiusKm,
  openDeviceLocationSettings,
  saveManualArea,
  saveSearchRadiusKm,
} from '@/services/locationService';
import {
  clearRecentlyViewedProviders,
  getRecentlyViewedProviderIds,
} from '@/services/recentProvidersStorage';
import {
  DEFAULT_SEARCH_RADIUS_KM,
  MANUAL_AREA_PRESETS,
  SEARCH_RADIUS_OPTIONS_KM,
} from '@/services/serviceDiscoveryCore';

export default function SettingsScreen() {
  const router = useRouter();
  const {
    notificationsEnabled,
    notificationPermissionGranted,
    cloudSyncSummary,
    authSubmitting,
    toggleNotifications,
    resetOnboarding,
    signOutAccount,
  } = useApp();

  const [defaultRadiusKm, setDefaultRadiusKm] = useState<number | null>(
    DEFAULT_SEARCH_RADIUS_KM
  );
  const [savedArea, setSavedArea] = useState<string | null>(null);
  const [recentCount, setRecentCount] = useState(0);
  const [areaModalVisible, setAreaModalVisible] = useState(false);
  const [areaDraft, setAreaDraft] = useState('');
  const [checkingUpdate, setCheckingUpdate] = useState(false);
  const [statusFeedback, setStatusFeedback] = useState<string | null>(null);
  const [logoutModalVisible, setLogoutModalVisible] = useState(false);
  const [logoutError, setLogoutError] = useState<string | null>(null);
  const [infoDialog, setInfoDialog] = useState<{
    title: string;
    message: string;
  } | null>(null);

  const installedVersion = useMemo(() => getInstalledAppVersion(), []);

  const loadPreferences = useCallback(async () => {
    const [radius, area, recents] = await Promise.all([
      getSavedSearchRadiusKm(),
      getSavedManualArea(),
      getRecentlyViewedProviderIds(),
    ]);
    setDefaultRadiusKm(radius);
    setSavedArea(area);
    setRecentCount(recents.length);
  }, []);

  useFocusEffect(
    useCallback(() => {
      void loadPreferences();
    }, [loadPreferences])
  );

  const handleSelectRadius = async (km: number | null) => {
    setDefaultRadiusKm(km);
    await saveSearchRadiusKm(km);
    setStatusFeedback(
      km === null
        ? 'Default service search radius set to any distance.'
        : `Default service search radius set to within ${km} km.`
    );
  };

  const handleSaveArea = async (value: string | null) => {
    const saved = await saveManualArea(value);
    setSavedArea(saved);
    setAreaModalVisible(false);
    setStatusFeedback(
      saved
        ? `Default service area saved as "${saved}".`
        : 'Cleared saved default service area.'
    );
  };

  const handleClearRecents = async () => {
    await clearRecentlyViewedProviders();
    setRecentCount(0);
    setStatusFeedback('Cleared recently viewed pet service providers.');
  };

  const handleReplayIntro = async () => {
    await resetOnboarding();
    router.replace('/onboarding');
  };

  const handleCheckUpdates = async () => {
    setCheckingUpdate(true);
    setStatusFeedback(null);
    try {
      const result = await checkForLatestGitHubUpdate();
      if (result.status === 'up_to_date') {
        setInfoDialog({
          title: 'PlayWithPet is Up to Date',
          message: `You are running the latest version (v${result.currentVersion}).`,
        });
      } else if (result.status === 'update_available') {
        setInfoDialog({
          title: 'Update Available',
          message: `PlayWithPet v${result.latestRelease.version} is available. Open Profile → About & App Updates to review release notes.`,
        });
      } else {
        setInfoDialog({
          title: 'Update Check',
          message: `PlayWithPet v${result.latestRelease.version} is available, though an Android APK package is not attached yet.`,
        });
      }
    } catch (error) {
      setInfoDialog({
        title: 'Unable to Check Updates',
        message:
          error instanceof Error
            ? error.message
            : 'Please verify your internet connection and try again.',
      });
    } finally {
      setCheckingUpdate(false);
    }
  };

  const handleOpenDevicePermissions = async () => {
    if (Platform.OS === 'web') {
      setInfoDialog({
        title: 'Browser Permissions',
        message:
          'Manage location and notification permissions directly in your browser site settings.',
      });
      return;
    }
    await openDeviceLocationSettings();
  };

  const handleOpenWebsite = async () => {
    try {
      await Linking.openURL(LEGAL_CONFIG.websiteUrl);
    } catch {
      setStatusFeedback('Could not open website in browser.');
    }
  };

  const handleLogout = () => {
    setLogoutError(null);
    setLogoutModalVisible(true);
  };

  const handleConfirmLogout = async () => {
    setLogoutError(null);
    try {
      await signOutAccount();
      setLogoutModalVisible(false);
      router.replace('/(auth)/login');
    } catch (error) {
      setLogoutError(
        error instanceof Error
          ? error.message
          : 'Unable to sign out right now. Please try again.'
      );
    }
  };

  return (
    <SafeAreaView style={styles.safeArea} edges={['top']}>
      <View style={styles.topBar}>
        <Pressable
          onPress={() => router.back()}
          hitSlop={8}
          style={styles.backBtn}
          accessibilityLabel="Back"
        >
          <Ionicons name="arrow-back" size={20} color={Palette.charcoal} />
        </Pressable>
        <Text style={styles.topTitle}>Settings</Text>
      </View>

      <ScrollView
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        {statusFeedback ? (
          <View style={styles.feedbackBanner}>
            <Ionicons
              name="checkmark-circle"
              size={17}
              color={Palette.success}
            />
            <Text style={styles.feedbackText}>{statusFeedback}</Text>
            <Pressable onPress={() => setStatusFeedback(null)} hitSlop={8}>
              <Ionicons name="close" size={16} color={Palette.mutedText} />
            </Pressable>
          </View>
        ) : null}

        <Text style={styles.groupHeading}>Notifications &amp; Device</Text>
        <View style={styles.groupCard}>
          <View style={styles.row}>
            <View style={[styles.iconBox, { backgroundColor: Pastels.peach }]}>
              <Ionicons
                name="notifications-outline"
                size={18}
                color="#B35318"
              />
            </View>
            <View style={styles.rowTextCol}>
              <Text style={styles.rowTitle}>Care Reminder Alerts</Text>
              <Text style={styles.rowSub}>
                {notificationsEnabled
                  ? notificationPermissionGranted
                    ? 'Active for vaccines, medications & vet visits'
                    : 'Enabled — permission requested when scheduling'
                  : 'Care reminder notifications paused'}
              </Text>
            </View>
            <Switch
              value={notificationsEnabled}
              onValueChange={toggleNotifications}
              trackColor={{
                false: Palette.borderStrong,
                true: Palette.primarySoft,
              }}
              thumbColor={notificationsEnabled ? Palette.primary : '#F4F4F5'}
            />
          </View>

          <View style={styles.divider} />

          <Pressable
            onPress={() => router.push('/notifications')}
            style={({ pressed }) => [styles.row, pressed && styles.pressed]}
          >
            <View style={[styles.iconBox, { backgroundColor: Pastels.skyBlue }]}>
              <Ionicons
                name="albums-outline"
                size={18}
                color={Palette.info}
              />
            </View>
            <View style={styles.rowTextCol}>
              <Text style={styles.rowTitle}>Notification Inbox</Text>
              <Text style={styles.rowSub}>
                View pet care, community &amp; adoption updates
              </Text>
            </View>
            <Ionicons
              name="chevron-forward"
              size={17}
              color={Palette.mutedText}
            />
          </Pressable>

          <View style={styles.divider} />

          <Pressable
            onPress={handleOpenDevicePermissions}
            style={({ pressed }) => [styles.row, pressed && styles.pressed]}
          >
            <View style={[styles.iconBox, { backgroundColor: Pastels.mintGreen }]}>
              <Ionicons
                name="shield-outline"
                size={18}
                color={Palette.success}
              />
            </View>
            <View style={styles.rowTextCol}>
              <Text style={styles.rowTitle}>App Permissions</Text>
              <Text style={styles.rowSub}>
                Manage location &amp; notification access in device settings
              </Text>
            </View>
            <Ionicons
              name="open-outline"
              size={16}
              color={Palette.mutedText}
            />
          </Pressable>
        </View>

        <Text style={styles.groupHeading}>Pet Services Discovery</Text>
        <View style={styles.groupCard}>
          <View style={styles.radiusSection}>
            <View style={styles.radiusHeader}>
              <View style={[styles.iconBox, { backgroundColor: Palette.primarySoft }]}>
                <Ionicons
                  name="navigate-outline"
                  size={18}
                  color={Palette.primaryDark}
                />
              </View>
              <View style={styles.rowTextCol}>
                <Text style={styles.rowTitle}>Default Search Radius</Text>
                <Text style={styles.rowSub}>
                  {defaultRadiusKm === null
                    ? 'Show providers at any distance'
                    : `Show nearby services within ${defaultRadiusKm} km`}
                </Text>
              </View>
            </View>
            <View style={styles.radiusChipRow}>
              {SEARCH_RADIUS_OPTIONS_KM.map((km) => {
                const active = defaultRadiusKm === km;
                return (
                  <Pressable
                    key={km}
                    onPress={() => handleSelectRadius(km)}
                    style={[
                      styles.radiusChip,
                      active && styles.radiusChipActive,
                    ]}
                  >
                    <Text
                      style={[
                        styles.radiusChipText,
                        active && styles.radiusChipTextActive,
                      ]}
                    >
                      {km} km
                    </Text>
                  </Pressable>
                );
              })}
              <Pressable
                onPress={() => handleSelectRadius(null)}
                style={[
                  styles.radiusChip,
                  defaultRadiusKm === null && styles.radiusChipActive,
                ]}
              >
                <Text
                  style={[
                    styles.radiusChipText,
                    defaultRadiusKm === null && styles.radiusChipTextActive,
                  ]}
                >
                  Any
                </Text>
              </Pressable>
            </View>
          </View>

          <View style={styles.divider} />

          <Pressable
            onPress={() => {
              setAreaDraft(savedArea ?? '');
              setAreaModalVisible(true);
            }}
            style={({ pressed }) => [styles.row, pressed && styles.pressed]}
          >
            <View style={[styles.iconBox, { backgroundColor: Pastels.lavender }]}>
              <Ionicons
                name="location-outline"
                size={18}
                color="#572CC0"
              />
            </View>
            <View style={styles.rowTextCol}>
              <Text style={styles.rowTitle}>Default Area / City</Text>
              <Text style={styles.rowSub}>
                {savedArea || 'Not set — tap to choose a city or neighborhood'}
              </Text>
            </View>
            <Ionicons
              name="chevron-forward"
              size={17}
              color={Palette.mutedText}
            />
          </Pressable>

          <View style={styles.divider} />

          <Pressable
            onPress={handleClearRecents}
            disabled={recentCount === 0}
            style={({ pressed }) => [
              styles.row,
              pressed && recentCount > 0 && styles.pressed,
            ]}
          >
            <View style={[styles.iconBox, { backgroundColor: Pastels.lightCyan }]}>
              <Ionicons name="time-outline" size={18} color="#0D687E" />
            </View>
            <View style={styles.rowTextCol}>
              <Text style={styles.rowTitle}>Clear Recently Viewed Services</Text>
              <Text style={styles.rowSub}>
                {recentCount > 0
                  ? `${recentCount} recently viewed provider${
                      recentCount === 1 ? '' : 's'
                    } saved`
                  : 'No recently viewed providers stored'}
              </Text>
            </View>
            {recentCount > 0 ? (
              <Badge label="Clear" tone="neutral" />
            ) : null}
          </Pressable>
        </View>

        <Text style={styles.groupHeading}>Data, Privacy &amp; App</Text>
        <View style={styles.groupCard}>
          <Pressable
            onPress={() => router.push('/cloud-backup')}
            style={({ pressed }) => [styles.row, pressed && styles.pressed]}
          >
            <View style={[styles.iconBox, { backgroundColor: Pastels.skyBlue }]}>
              <Ionicons
                name="cloud-upload-outline"
                size={18}
                color={Palette.info}
              />
            </View>
            <View style={styles.rowTextCol}>
              <Text style={styles.rowTitle}>Cloud Backup &amp; Sync</Text>
              <Text style={styles.rowSub}>
                {cloudSyncSummary?.lastSuccessAt
                  ? `Last synced ${new Date(
                      cloudSyncSummary.lastSuccessAt
                    ).toLocaleDateString()}`
                  : 'Manage pet record backups'}
              </Text>
            </View>
            <Ionicons
              name="chevron-forward"
              size={17}
              color={Palette.mutedText}
            />
          </Pressable>

          <View style={styles.divider} />

          <Pressable
            onPress={() => router.push('/legal')}
            style={({ pressed }) => [styles.row, pressed && styles.pressed]}
          >
            <View style={[styles.iconBox, { backgroundColor: Pastels.mintGreen }]}>
              <Ionicons
                name="document-text-outline"
                size={18}
                color={Palette.success}
              />
            </View>
            <View style={styles.rowTextCol}>
              <Text style={styles.rowTitle}>Privacy Policy &amp; Terms</Text>
              <Text style={styles.rowSub}>
                Data practices, community rules &amp; support ({LEGAL_CONFIG.supportEmail})
              </Text>
            </View>
            <Ionicons
              name="chevron-forward"
              size={17}
              color={Palette.mutedText}
            />
          </Pressable>

          <View style={styles.divider} />

          <Pressable
            onPress={handleOpenWebsite}
            style={({ pressed }) => [styles.row, pressed && styles.pressed]}
          >
            <View style={[styles.iconBox, { backgroundColor: Pastels.lavender }]}>
              <Ionicons
                name="globe-outline"
                size={18}
                color="#572CC0"
              />
            </View>
            <View style={styles.rowTextCol}>
              <Text style={styles.rowTitle}>Kaif | Studio Website</Text>
              <Text style={styles.rowSub}>
                {LEGAL_CONFIG.websiteUrl}
              </Text>
            </View>
            <Ionicons
              name="open-outline"
              size={17}
              color={Palette.mutedText}
            />
          </Pressable>

          <View style={styles.divider} />

          <Pressable
            onPress={handleReplayIntro}
            style={({ pressed }) => [styles.row, pressed && styles.pressed]}
          >
            <View style={[styles.iconBox, { backgroundColor: Pastels.softPink }]}>
              <Ionicons name="sparkles-outline" size={18} color="#B2304F" />
            </View>
            <View style={styles.rowTextCol}>
              <Text style={styles.rowTitle}>Replay Intro Tour</Text>
              <Text style={styles.rowSub}>
                View the PlayWithPet welcome screens again
              </Text>
            </View>
            <Ionicons
              name="chevron-forward"
              size={17}
              color={Palette.mutedText}
            />
          </Pressable>

          <View style={styles.divider} />

          <Pressable
            onPress={handleCheckUpdates}
            disabled={checkingUpdate}
            style={({ pressed }) => [styles.row, pressed && styles.pressed]}
          >
            <View style={[styles.iconBox, { backgroundColor: Palette.primarySoft }]}>
              <Ionicons
                name="cloud-download-outline"
                size={18}
                color={Palette.primaryDark}
              />
            </View>
            <View style={styles.rowTextCol}>
              <Text style={styles.rowTitle}>App Version &amp; Updates</Text>
              <Text style={styles.rowSub}>
                Installed v{installedVersion} • Tap to check for updates
              </Text>
            </View>
            {checkingUpdate ? (
              <ActivityIndicator size="small" color={Palette.primary} />
            ) : (
              <Ionicons
                name="chevron-forward"
                size={17}
                color={Palette.mutedText}
              />
            )}
          </Pressable>

          <View style={styles.divider} />

          <Pressable
            onPress={() => router.push('/account-deletion')}
            style={({ pressed }) => [styles.row, pressed && styles.pressed]}
          >
            <View style={[styles.iconBox, { backgroundColor: Palette.dangerSoft }]}>
              <Ionicons
                name="trash-outline"
                size={18}
                color={Palette.danger}
              />
            </View>
            <View style={styles.rowTextCol}>
              <Text style={[styles.rowTitle, { color: Palette.danger }]}>
                Delete Account
              </Text>
              <Text style={styles.rowSub}>
                Permanently remove your account and cloud data
              </Text>
            </View>
            <Ionicons
              name="chevron-forward"
              size={17}
              color={Palette.mutedText}
            />
          </Pressable>
        </View>

        <AppButton
          title="Log Out"
          variant="destructive"
          iconName="log-out-outline"
          loading={authSubmitting}
          onPress={handleLogout}
          fullWidth
          style={styles.logoutBtn}
        />
      </ScrollView>

      <Modal
        visible={areaModalVisible}
        transparent
        animationType="fade"
        onRequestClose={() => setAreaModalVisible(false)}
      >
        <View style={styles.modalBackdrop}>
          <View style={styles.modalCard}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Default Service Area</Text>
              <Pressable onPress={() => setAreaModalVisible(false)} hitSlop={8}>
                <Ionicons name="close" size={20} color={Palette.charcoal} />
              </Pressable>
            </View>
            <Text style={styles.modalSub}>
              Choose a quick preset or enter any city worldwide.
            </Text>

            <View style={styles.presetWrap}>
              {MANUAL_AREA_PRESETS.map((preset) => (
                <Pressable
                  key={preset}
                  onPress={() => handleSaveArea(preset)}
                  style={[
                    styles.presetChip,
                    savedArea === preset && styles.presetChipActive,
                  ]}
                >
                  <Text
                    style={[
                      styles.presetText,
                      savedArea === preset && styles.presetTextActive,
                    ]}
                  >
                    {preset}
                  </Text>
                </Pressable>
              ))}
            </View>

            <TextInput
              value={areaDraft}
              onChangeText={setAreaDraft}
              placeholder="Type city or neighborhood..."
              placeholderTextColor={Palette.mutedText}
              style={styles.modalInput}
            />

            <View style={styles.modalBtnRow}>
              <AppButton
                title="Clear"
                variant="outline"
                compact
                onPress={() => handleSaveArea(null)}
                style={{ flex: 1 }}
              />
              <AppButton
                title="Save Area"
                compact
                onPress={() => handleSaveArea(areaDraft)}
                style={{ flex: 1 }}
              />
            </View>
          </View>
        </View>
      </Modal>

      <ConfirmModal
        visible={logoutModalVisible}
        title="Log Out of PlayWithPet?"
        message="Your pet profiles, health logs, and account settings stay preserved."
        iconName="log-out-outline"
        confirmLabel="Log Out"
        cancelLabel="Cancel"
        destructive
        loading={authSubmitting}
        errorMessage={logoutError}
        onCancel={() => {
          if (!authSubmitting) setLogoutModalVisible(false);
        }}
        onConfirm={handleConfirmLogout}
      />

      <ConfirmModal
        visible={Boolean(infoDialog)}
        title={infoDialog?.title ?? ''}
        message={infoDialog?.message ?? ''}
        iconName="information-circle-outline"
        confirmLabel="OK"
        cancelLabel={null}
        onCancel={() => setInfoDialog(null)}
        onConfirm={() => setInfoDialog(null)}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: Palette.background },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
    paddingHorizontal: Spacing.xl,
    paddingVertical: Spacing.md,
  },
  backBtn: {
    width: 40,
    height: 40,
    borderRadius: Radius.md,
    backgroundColor: Palette.white,
    borderWidth: 1,
    borderColor: Palette.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  topTitle: { ...Typography.sectionTitle, color: Palette.charcoal, flex: 1 },
  scrollContent: {
    paddingHorizontal: Spacing.xl,
    paddingBottom: Spacing.xxxl,
  },
  feedbackBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    backgroundColor: Palette.successSoft,
    borderRadius: Radius.md,
    padding: Spacing.md,
    marginBottom: Spacing.md,
  },
  feedbackText: {
    ...Typography.caption,
    color: '#1F6E4E',
    fontWeight: '600',
    flex: 1,
  },
  groupHeading: {
    ...Typography.micro,
    textTransform: 'uppercase',
    letterSpacing: 0.6,
    color: Palette.mutedText,
    marginTop: Spacing.md,
    marginBottom: Spacing.xs + 2,
    marginLeft: Spacing.xs,
  },
  groupCard: {
    backgroundColor: Palette.white,
    borderRadius: Radius.md + 2,
    borderWidth: 1,
    borderColor: Palette.border,
    overflow: 'hidden',
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: Spacing.md + 2,
    paddingVertical: Spacing.md,
    gap: Spacing.md,
  },
  pressed: {
    backgroundColor: Palette.creamSurface,
  },
  iconBox: {
    width: 36,
    height: 36,
    borderRadius: Radius.sm + 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  rowTextCol: {
    flex: 1,
  },
  rowTitle: {
    ...Typography.bodyMedium,
    color: Palette.charcoal,
  },
  rowSub: {
    ...Typography.caption,
    color: Palette.mutedText,
    marginTop: 1,
  },
  divider: {
    height: StyleSheet.hairlineWidth,
    backgroundColor: Palette.border,
    marginLeft: 62,
  },
  radiusSection: {
    paddingHorizontal: Spacing.md + 2,
    paddingVertical: Spacing.md,
    gap: Spacing.md,
  },
  radiusHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
  },
  radiusChipRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Spacing.xs + 2,
  },
  radiusChip: {
    paddingHorizontal: Spacing.md,
    paddingVertical: 6,
    borderRadius: Radius.sm + 2,
    borderWidth: 1,
    borderColor: Palette.borderStrong,
    backgroundColor: Palette.background,
  },
  radiusChipActive: {
    backgroundColor: Palette.charcoal,
    borderColor: Palette.charcoal,
  },
  radiusChipText: {
    ...Typography.caption,
    fontWeight: '700',
    color: Palette.secondaryText,
  },
  radiusChipTextActive: {
    color: Palette.white,
  },
  logoutBtn: {
    marginTop: Spacing.xl,
  },
  modalBackdrop: {
    flex: 1,
    backgroundColor: Palette.overlay,
    justifyContent: 'center',
    padding: Spacing.xl,
  },
  modalCard: {
    backgroundColor: Palette.white,
    borderRadius: Radius.lg,
    padding: Spacing.xl,
    gap: Spacing.md,
  },
  modalHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  modalTitle: {
    ...Typography.sectionTitle,
    color: Palette.charcoal,
  },
  modalSub: {
    ...Typography.body,
    color: Palette.mutedText,
  },
  presetWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Spacing.xs + 2,
  },
  presetChip: {
    paddingHorizontal: Spacing.md,
    paddingVertical: 6,
    borderRadius: Radius.sm + 2,
    backgroundColor: Palette.background,
    borderWidth: 1,
    borderColor: Palette.borderStrong,
  },
  presetChipActive: {
    backgroundColor: Palette.primarySoft,
    borderColor: Palette.primary,
  },
  presetText: {
    ...Typography.caption,
    color: Palette.secondaryText,
    fontWeight: '600',
  },
  presetTextActive: {
    color: Palette.primaryDark,
  },
  modalInput: {
    borderWidth: 1,
    borderColor: Palette.borderStrong,
    borderRadius: Radius.md,
    paddingHorizontal: Spacing.md,
    minHeight: 46,
    ...Typography.body,
    color: Palette.charcoal,
    backgroundColor: Palette.background,
  },
  modalBtnRow: {
    flexDirection: 'row',
    gap: Spacing.sm,
  },
});
