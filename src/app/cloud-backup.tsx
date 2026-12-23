import { Ionicons } from '@expo/vector-icons';
import { useFocusEffect, useRouter } from 'expo-router';
import React, { useCallback, useMemo, useState } from 'react';
import {
  ActivityIndicator,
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
import { UserAvatar } from '@/components/common/UserAvatar';
import { Palette } from '@/constants/colors';
import { Radius, Shadows, Spacing, Typography } from '@/constants/spacing';
import { useApp } from '@/context/AppContext';
import type {
  ConflictResolutionAction,
  MigrationPreview,
  OverallBackupStatus,
} from '@/types';

function formatTimestamp(iso: string | null | undefined): string {
  if (!iso) return 'Never';
  const ms = Date.parse(iso);
  if (!Number.isFinite(ms)) return iso;
  return new Date(ms).toLocaleString();
}

function getStatusBadge(status: OverallBackupStatus | undefined): {
  label: string;
  tone: 'neutral' | 'success' | 'warning' | 'primary' | 'info';
} {
  switch (status) {
    case 'synced':
      return { label: 'Backed Up', tone: 'success' };
    case 'partial':
      return { label: 'Partial Backup', tone: 'warning' };
    case 'conflict':
      return { label: 'Conflicts Detected', tone: 'warning' };
    case 'failed':
      return { label: 'Backup Failed', tone: 'primary' };
    default:
      return { label: 'Not Backed Up Yet', tone: 'neutral' };
  }
}

export default function CloudBackupScreen() {
  const router = useRouter();
  const {
    user,
    firebaseUser,
    cloudSyncSummary,
    migrationRunning,
    migrationProgress,
    lastMigrationResult,
    migrationError,
    refreshCloudSyncSummary,
    loadCloudBackupPreview,
    startCloudBackup,
    retryFailedCloudBackupRecords,
    clearMigrationError,
  } = useApp();

  const [preview, setPreview] = useState<MigrationPreview | null>(null);
  const [loadingPreview, setLoadingPreview] = useState(true);
  const [includeDemoPets, setIncludeDemoPets] = useState(true);
  const [userConfirmed, setUserConfirmed] = useState(false);

  const loadScreenState = useCallback(async () => {
    setLoadingPreview(true);
    try {
      await refreshCloudSyncSummary();
      const nextPreview = await loadCloudBackupPreview(includeDemoPets);
      setPreview(nextPreview);
    } finally {
      setLoadingPreview(false);
    }
  }, [refreshCloudSyncSummary, loadCloudBackupPreview, includeDemoPets]);

  useFocusEffect(
    useCallback(() => {
      loadScreenState();
    }, [loadScreenState])
  );

  const statusBadge = useMemo(
    () => getStatusBadge(cloudSyncSummary?.status),
    [cloudSyncSummary?.status]
  );

  const progressRatio = useMemo(() => {
    if (!migrationProgress || migrationProgress.total <= 0) return 0;
    return Math.min(
      1,
      Math.max(0, migrationProgress.processed / migrationProgress.total)
    );
  }, [migrationProgress]);

  const handleToggleIncludeDemo = async (value: boolean) => {
    if (migrationRunning) return;
    setIncludeDemoPets(value);
    setLoadingPreview(true);
    try {
      const nextPreview = await loadCloudBackupPreview(value);
      setPreview(nextPreview);
    } finally {
      setLoadingPreview(false);
    }
  };

  const handleStartBackup = () => {
    if (migrationRunning) return;
    if (!firebaseUser?.uid) {
      Alert.alert(
        'Sign In Required',
        'Please sign in with your Google account before backing up your pet data.'
      );
      return;
    }
    if (!userConfirmed) {
      Alert.alert(
        'Confirmation Required',
        'Please check the confirmation box acknowledging that structured records will be backed up while photos and SQLite data stay on your device.'
      );
      return;
    }

    Alert.alert(
      'Start Cloud Backup?',
      `PlayWithPet will create a local JSON backup first and sync ${preview?.totalRecords ?? 0} record(s) under ${user?.email || firebaseUser.uid}. Your SQLite database and local photos will NOT be deleted.`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Back Up Now',
          onPress: async () => {
            try {
              const result = await startCloudBackup({ includeDemoPets });
              await loadScreenState();
              if (result.failedCount === 0 && result.conflictCount === 0) {
                Alert.alert(
                  'Cloud Backup Complete',
                  `Synced: ${result.succeededCount}\nSkipped (already synced): ${result.skippedCount}\nLocal SQLite records remain safe on your device.`
                );
              }
            } catch {
              // Error banner already updated in AppContext
            }
          },
        },
      ]
    );
  };

  const handleRetryFailed = async () => {
    if (migrationRunning) return;
    if (!firebaseUser?.uid) return;
    try {
      await retryFailedCloudBackupRecords({ includeDemoPets });
      await loadScreenState();
    } catch {
      // Error banner already updated in AppContext
    }
  };

  const handleResolveConflict = (
    key: string,
    label: string,
    action: ConflictResolutionAction
  ) => {
    if (migrationRunning) return;
    const actionLabel =
      action === 'overwrite_cloud'
        ? 'Overwrite Cloud Copy with Local Data'
        : 'Keep Existing Cloud Copy';
    Alert.alert(
      'Resolve Cloud Conflict?',
      `${actionLabel} for "${label}"? Your local SQLite database remains preserved either way.`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Confirm',
          onPress: async () => {
            try {
              await startCloudBackup({
                includeDemoPets,
                conflictResolutions: { [key]: action },
              });
              await loadScreenState();
            } catch {
              // Error banner updated in AppContext
            }
          },
        },
      ]
    );
  };

  const failedCount =
    lastMigrationResult?.failedCount ?? cloudSyncSummary?.failedCount ?? 0;

  return (
    <SafeAreaView style={styles.safeArea} edges={['top']}>
      <ScrollView
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.headerRow}>
          <Pressable
            onPress={() => router.back()}
            hitSlop={8}
            style={styles.backButton}
            accessibilityLabel="Back to Profile"
          >
            <Ionicons name="arrow-back" size={22} color={Palette.charcoal} />
          </Pressable>
          <View style={styles.headerTextCol}>
            <Text style={styles.screenTitle}>Cloud Backup & Sync</Text>
            <Text style={styles.screenSubtitle}>
              Safe SQLite-to-Firestore backup (Spark free plan)
            </Text>
          </View>
        </View>

        {/* Signed-in account card */}
        <View style={styles.card}>
          <View style={styles.accountRow}>
            <UserAvatar
              name={user?.fullName ?? 'Pet Parent'}
              photoURL={user?.photoURL}
              size={48}
            />
            <View style={styles.accountInfo}>
              <Text style={styles.cardTitle}>
                {user?.fullName ?? 'Google Account'}
              </Text>
              <Text style={styles.captionText}>
                {user?.email || 'Not signed in'}
              </Text>
              {firebaseUser?.uid ? (
                <Text style={styles.uidText}>
                  Owner UID: {firebaseUser.uid.slice(0, 14)}...
                </Text>
              ) : null}
            </View>
            <Badge label={statusBadge.label} tone={statusBadge.tone} />
          </View>

          <View style={styles.metaGrid}>
            <View style={styles.metaItem}>
              <Text style={styles.metaLabel}>Last Successful Backup</Text>
              <Text style={styles.metaValue}>
                {formatTimestamp(cloudSyncSummary?.lastSuccessAt)}
              </Text>
            </View>
            <View style={styles.metaItem}>
              <Text style={styles.metaLabel}>Cloud Synced Records</Text>
              <Text style={styles.metaValue}>
                {cloudSyncSummary?.syncedCount ?? 0} synced •{' '}
                {cloudSyncSummary?.failedCount ?? 0} failed
              </Text>
            </View>
          </View>
        </View>

        {/* Error banner */}
        {migrationError ? (
          <View style={styles.errorBanner}>
            <Ionicons
              name="cloud-offline-outline"
              size={20}
              color={Palette.primaryDark}
            />
            <Text style={styles.errorText}>{migrationError}</Text>
            <Pressable onPress={clearMigrationError} hitSlop={8}>
              <Ionicons name="close" size={18} color={Palette.primaryDark} />
            </Pressable>
          </View>
        ) : null}

        {/* What gets backed up & local safety */}
        <View style={styles.card}>
          <Text style={styles.sectionTitle}>What Will Be Backed Up</Text>
          <Text style={styles.bodyText}>
            Structured pet profiles, health records, vaccinations, medications, and vet appointments are backed up privately under your Firebase user account (`users/&#123;uid&#125;/pets/...`).
          </Text>

          <View style={styles.safetyBox}>
            <Ionicons
              name="shield-checkmark-outline"
              size={20}
              color={Palette.success}
            />
            <View style={styles.safetyTextCol}>
              <Text style={styles.safetyTitle}>Local Files & Data Stay Safe</Text>
              <Text style={styles.safetyBody}>
                • Local pet photos and health document files stay on your device (only local file metadata is recorded).{'\n'}
                • A local JSON backup of SQLite is created before syncing.{'\n'}
                • Original SQLite records and scheduled notifications are never deleted or overwritten.
              </Text>
            </View>
          </View>

          <View style={styles.toggleRow}>
            <View style={styles.toggleTextCol}>
              <Text style={styles.bodyMedium}>Include Demo Pet (Bruno)</Text>
              <Text style={styles.captionText}>
                {preview?.demoPetCount
                  ? `${preview.demoPetCount} demo pet detected in SQLite`
                  : 'No demo pet currently stored'}
              </Text>
            </View>
            <Switch
              value={includeDemoPets}
              onValueChange={handleToggleIncludeDemo}
              disabled={migrationRunning}
              trackColor={{ false: Palette.borderStrong, true: Palette.primarySoft }}
              thumbColor={includeDemoPets ? Palette.primary : '#F4F4F5'}
            />
          </View>

          {loadingPreview ? (
            <View style={styles.loadingRow}>
              <ActivityIndicator size="small" color={Palette.primary} />
              <Text style={styles.captionText}>Inspecting local SQLite records...</Text>
            </View>
          ) : preview ? (
            <View style={styles.countsGrid}>
              <CountPill label="Pets" value={preview.totalPets} />
              <CountPill label="Health" value={preview.totalHealthRecords} />
              <CountPill label="Vaccines" value={preview.totalVaccinations} />
              <CountPill label="Meds" value={preview.totalMedications} />
              <CountPill label="Appts" value={preview.totalAppointments} />
              <CountPill label="Local Media" value={preview.localMediaFileCount} />
            </View>
          ) : null}
        </View>

        {/* Progress indicator */}
        {migrationRunning && migrationProgress ? (
          <View style={styles.card}>
            <View style={styles.progressHeader}>
              <ActivityIndicator size="small" color={Palette.primary} />
              <Text style={styles.progressTitle}>{migrationProgress.message}</Text>
            </View>
            <View style={styles.progressTrack}>
              <View
                style={[
                  styles.progressFill,
                  { width: `${Math.round(progressRatio * 100)}%` },
                ]}
              />
            </View>
            <Text style={styles.captionText}>
              {migrationProgress.processed} of {migrationProgress.total} step(s)
            </Text>
          </View>
        ) : null}

        {/* Explicit confirmation & actions */}
        <View style={styles.card}>
          <Pressable
            onPress={() => !migrationRunning && setUserConfirmed((prev) => !prev)}
            style={styles.checkboxRow}
            accessibilityRole="checkbox"
            accessibilityState={{ checked: userConfirmed }}
          >
            <View
              style={[
                styles.checkboxBox,
                userConfirmed && styles.checkboxBoxChecked,
              ]}
            >
              {userConfirmed ? (
                <Ionicons name="checkmark" size={14} color={Palette.white} />
              ) : null}
            </View>
            <Text style={styles.checkboxLabel}>
              I confirm backing up my SQLite pet & health records to my signed-in Firebase account. Local photos and SQLite data stay untouched on this device.
            </Text>
          </Pressable>

          <View style={styles.actionsCol}>
            <AppButton
              title={
                migrationRunning
                  ? 'Backup in Progress...'
                  : 'Back Up Local Data Now'
              }
              iconName="cloud-upload-outline"
              onPress={handleStartBackup}
              loading={migrationRunning}
              disabled={migrationRunning || !userConfirmed || !firebaseUser}
              fullWidth
            />

            {failedCount > 0 ? (
              <AppButton
                title={`Retry Failed Records (${failedCount})`}
                variant="secondary"
                iconName="refresh-outline"
                onPress={handleRetryFailed}
                disabled={migrationRunning || !firebaseUser}
                fullWidth
              />
            ) : null}
          </View>
        </View>

        {/* Last run result breakdown */}
        {lastMigrationResult ? (
          <View style={styles.card}>
            <Text style={styles.sectionTitle}>Last Backup Summary</Text>
            <View style={styles.countsGrid}>
              <CountPill label="Succeeded" value={lastMigrationResult.succeededCount} />
              <CountPill label="Skipped" value={lastMigrationResult.skippedCount} />
              <CountPill label="Failed" value={lastMigrationResult.failedCount} />
              <CountPill label="Conflicts" value={lastMigrationResult.conflictCount} />
            </View>
            {lastMigrationResult.backup ? (
              <Text style={styles.backupFileNote}>
                Local snapshot saved: {lastMigrationResult.backup.fileName} (
                {Math.max(1, Math.round(lastMigrationResult.backup.byteSize / 1024))}{' '}
                KB)
              </Text>
            ) : null}

            {lastMigrationResult.conflicts.map((conflict) => {
              const key = `${conflict.entityType}:${conflict.recordId}`;
              return (
                <View key={key} style={styles.issueBox}>
                  <Text style={styles.issueTitle}>
                    Conflict: {conflict.label} ({conflict.entityType})
                  </Text>
                  <Text style={styles.issueBody}>{conflict.reason}</Text>
                  <View style={styles.conflictBtnRow}>
                    <AppButton
                      title="Keep Cloud"
                      variant="outline"
                      compact
                      disabled={migrationRunning}
                      onPress={() =>
                        handleResolveConflict(key, conflict.label, 'keep_cloud')
                      }
                    />
                    <AppButton
                      title="Use Local"
                      variant="secondary"
                      compact
                      disabled={migrationRunning}
                      onPress={() =>
                        handleResolveConflict(
                          key,
                          conflict.label,
                          'overwrite_cloud'
                        )
                      }
                    />
                  </View>
                </View>
              );
            })}

            {lastMigrationResult.failures.map((failure) => (
              <View
                key={`${failure.entityType}:${failure.recordId}`}
                style={styles.issueBox}
              >
                <Text style={styles.issueTitle}>
                  Failed: {failure.label} ({failure.entityType})
                </Text>
                <Text style={styles.issueBody}>{failure.errorMessage}</Text>
              </View>
            ))}
          </View>
        ) : null}
      </ScrollView>
    </SafeAreaView>
  );
}

function CountPill({ label, value }: { label: string; value: number }) {
  return (
    <View style={styles.countPill}>
      <Text style={styles.countValue}>{value}</Text>
      <Text style={styles.countLabel}>{label}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: Palette.background,
  },
  scrollContent: {
    padding: Spacing.xl,
    paddingBottom: Spacing.xxxl,
    gap: Spacing.lg,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
  },
  backButton: {
    width: 40,
    height: 40,
    borderRadius: Radius.md,
    backgroundColor: Palette.white,
    borderWidth: 1,
    borderColor: Palette.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerTextCol: {
    flex: 1,
  },
  screenTitle: {
    ...Typography.screenTitle,
    color: Palette.charcoal,
  },
  screenSubtitle: {
    ...Typography.caption,
    color: Palette.mutedText,
    marginTop: 2,
  },
  card: {
    backgroundColor: Palette.white,
    borderRadius: Radius.lg,
    borderWidth: 1,
    borderColor: Palette.border,
    padding: Spacing.lg,
    gap: Spacing.md,
    ...Shadows.card,
  },
  accountRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
  },
  accountInfo: {
    flex: 1,
  },
  cardTitle: {
    ...Typography.cardTitle,
    color: Palette.charcoal,
  },
  sectionTitle: {
    ...Typography.sectionTitle,
    fontSize: 16,
    color: Palette.charcoal,
  },
  bodyText: {
    ...Typography.body,
    color: Palette.secondaryText,
  },
  bodyMedium: {
    ...Typography.bodyMedium,
    color: Palette.charcoal,
  },
  captionText: {
    ...Typography.caption,
    color: Palette.mutedText,
  },
  uidText: {
    ...Typography.micro,
    color: Palette.mutedText,
    marginTop: 2,
  },
  metaGrid: {
    borderTopWidth: 1,
    borderTopColor: Palette.border,
    paddingTop: Spacing.md,
    gap: Spacing.sm,
  },
  metaItem: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: Spacing.sm,
  },
  metaLabel: {
    ...Typography.caption,
    color: Palette.mutedText,
  },
  metaValue: {
    ...Typography.caption,
    color: Palette.charcoal,
    fontWeight: '600',
    flexShrink: 1,
    textAlign: 'right',
  },
  errorBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    backgroundColor: Palette.primarySoft,
    borderWidth: 1,
    borderColor: '#F6C7C7',
    borderRadius: Radius.md,
    padding: Spacing.md,
  },
  errorText: {
    ...Typography.caption,
    color: Palette.primaryDark,
    flex: 1,
  },
  safetyBox: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: Spacing.sm,
    backgroundColor: Palette.successSoft,
    borderRadius: Radius.md,
    padding: Spacing.md,
  },
  safetyTextCol: {
    flex: 1,
    gap: 2,
  },
  safetyTitle: {
    ...Typography.bodyMedium,
    color: '#1F6E4E',
  },
  safetyBody: {
    ...Typography.caption,
    color: '#266B4F',
    lineHeight: 18,
  },
  toggleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderTopWidth: 1,
    borderTopColor: Palette.border,
    paddingTop: Spacing.md,
  },
  toggleTextCol: {
    flex: 1,
    paddingRight: Spacing.md,
  },
  loadingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
  },
  countsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Spacing.sm,
  },
  countPill: {
    minWidth: '30%',
    flexGrow: 1,
    backgroundColor: Palette.background,
    borderWidth: 1,
    borderColor: Palette.border,
    borderRadius: Radius.md,
    paddingVertical: Spacing.sm,
    paddingHorizontal: Spacing.md,
    alignItems: 'center',
  },
  countValue: {
    ...Typography.sectionTitle,
    color: Palette.charcoal,
  },
  countLabel: {
    ...Typography.micro,
    color: Palette.mutedText,
  },
  progressHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
  },
  progressTitle: {
    ...Typography.bodyMedium,
    color: Palette.charcoal,
    flex: 1,
  },
  progressTrack: {
    height: 8,
    borderRadius: Radius.pill,
    backgroundColor: Palette.border,
    overflow: 'hidden',
  },
  progressFill: {
    height: '100%',
    backgroundColor: Palette.primary,
    borderRadius: Radius.pill,
  },
  checkboxRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: Spacing.sm,
  },
  checkboxBox: {
    width: 22,
    height: 22,
    borderRadius: 6,
    borderWidth: 1.5,
    borderColor: Palette.borderStrong,
    backgroundColor: Palette.white,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 1,
  },
  checkboxBoxChecked: {
    backgroundColor: Palette.primary,
    borderColor: Palette.primary,
  },
  checkboxLabel: {
    ...Typography.caption,
    color: Palette.secondaryText,
    flex: 1,
    lineHeight: 18,
  },
  actionsCol: {
    gap: Spacing.sm,
  },
  backupFileNote: {
    ...Typography.caption,
    color: Palette.mutedText,
  },
  issueBox: {
    backgroundColor: Palette.warningSoft,
    borderRadius: Radius.md,
    padding: Spacing.md,
    gap: Spacing.xs,
  },
  issueTitle: {
    ...Typography.bodyMedium,
    color: '#9A5B0A',
  },
  issueBody: {
    ...Typography.caption,
    color: '#7A490B',
  },
  conflictBtnRow: {
    flexDirection: 'row',
    gap: Spacing.sm,
    marginTop: Spacing.xs,
  },
});
