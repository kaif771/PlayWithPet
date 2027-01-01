import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import React, { useState } from 'react';
import {
  Linking,
  Pressable,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { AppButton } from '@/components/common/AppButton';
import { AppInput } from '@/components/common/AppInput';
import { ConfirmModal } from '@/components/common/ConfirmModal';
import { Palette, Pastels } from '@/constants/colors';
import { LEGAL_CONFIG } from '@/config/legal';
import { Radius, Spacing, Typography } from '@/constants/spacing';
import { useApp } from '@/context/AppContext';
import {
  ACCOUNT_DELETION_CONFIRMATION_WORD,
  AccountDeletionStage,
  isAccountDeletionPhraseValid,
} from '@/services/accountDeletionService';

const STAGE_LABELS: Record<AccountDeletionStage, string> = {
  verifying: 'Checking active session...',
  reauthenticating: 'Confirming your Google identity...',
  deleting_cloud_data: 'Removing cloud profile, pets, community, and booking records...',
  deleting_auth_account: 'Removing sign-in account...',
  clearing_local_data: 'Cleaning up device state & reminders...',
  completed: 'Account permanently deleted.',
};

export default function AccountDeletionScreen() {
  const router = useRouter();
  const { user, firebaseUser, deleteUserAccount } = useApp();

  const [confirmationText, setConfirmationText] = useState('');
  const [eraseLocalSqlite, setEraseLocalSqlite] = useState(true);
  const [deleting, setDeleting] = useState(false);
  const [stage, setStage] = useState<AccountDeletionStage | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [confirmDeleteVisible, setConfirmDeleteVisible] = useState(false);

  const canConfirm =
    Boolean(firebaseUser?.uid) &&
    isAccountDeletionPhraseValid(confirmationText) &&
    !deleting;

  const executeDeletion = async () => {
    if (!canConfirm) return;
    setDeleting(true);
    setErrorMessage(null);
    try {
      await deleteUserAccount({
        eraseLocalSqlite,
        onProgress: setStage,
      });
      setConfirmDeleteVisible(false);
      router.replace('/(auth)/login');
    } catch (error) {
      setConfirmDeleteVisible(false);
      setErrorMessage(
        error instanceof Error
          ? error.message
          : 'Account deletion could not be completed. Please try again.'
      );
    } finally {
      setDeleting(false);
    }
  };

  const handleDeletePress = () => {
    if (!canConfirm) return;
    setConfirmDeleteVisible(true);
  };

  const handleOpenExternalPage = async () => {
    try {
      await Linking.openURL(LEGAL_CONFIG.accountDeletionUrl);
    } catch {
      router.push({ pathname: '/legal', params: { doc: 'deletion' } });
    }
  };

  return (
    <SafeAreaView style={styles.safeArea} edges={['top']}>
      <View style={styles.topBar}>
        <Pressable
          onPress={() => router.back()}
          disabled={deleting}
          hitSlop={8}
          style={styles.backBtn}
          accessibilityLabel="Back"
        >
          <Ionicons name="arrow-back" size={22} color={Palette.charcoal} />
        </Pressable>
        <Text style={styles.topTitle}>Delete Account</Text>
      </View>

      <ScrollView
        contentContainerStyle={styles.scrollContent}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.warningHero}>
          <View style={styles.warningIconCircle}>
            <Ionicons name="warning-outline" size={26} color={Palette.danger} />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={styles.heroTitle}>Permanent Account Deletion</Text>
            <Text style={styles.heroSub}>
              {user?.email || firebaseUser?.email || 'Signed-in Google Account'}
            </Text>
          </View>
        </View>

        <View style={styles.card}>
          <Text style={styles.sectionTitle}>What Will Be Permanently Deleted</Text>
          <View style={styles.bulletList}>
            <Text style={styles.bulletItem}>
              • Your Google sign-in link and PlayWithPet account profile.
            </Text>
            <Text style={styles.bulletItem}>
              • Cloud-backed pet profiles, health records, vaccinations, medications, and appointments.
            </Text>
            <Text style={styles.bulletItem}>
              • Your community profile, posts, comments, likes, follows, groups, notifications, and 1:1 conversations.
            </Text>
            <Text style={styles.bulletItem}>
              • Your adoption listings, submitted adoption applications, lost/found reports, and service bookings.
            </Text>
          </View>
        </View>

        <View style={[styles.card, { backgroundColor: Pastels.peach }]}>
          <Text style={styles.sectionTitle}>Retention & Disclosure</Text>
          <Text style={styles.bodyText}>{LEGAL_CONFIG.dataRetentionSummary}</Text>
        </View>

        <View style={styles.card}>
          <View style={styles.switchRow}>
            <View style={{ flex: 1 }}>
              <Text style={styles.switchTitle}>
                Erase Local Device Pet Data Too
              </Text>
              <Text style={styles.switchSubtitle}>
                Removes saved pet profiles, health records, and scheduled reminders on this phone.
              </Text>
            </View>
            <Switch
              value={eraseLocalSqlite}
              onValueChange={setEraseLocalSqlite}
              disabled={deleting}
              trackColor={{ false: Palette.borderStrong, true: Palette.primarySoft }}
              thumbColor={eraseLocalSqlite ? Palette.primary : '#F4F4F5'}
            />
          </View>
        </View>

        <View style={styles.card}>
          <Text style={styles.sectionTitle}>Confirm Permanent Deletion</Text>
          <Text style={styles.bodyText}>
            Type{' '}
            <Text style={{ fontWeight: '800', color: Palette.danger }}>
              {ACCOUNT_DELETION_CONFIRMATION_WORD}
            </Text>{' '}
            below to unlock permanent deletion. Google may ask you to verify your login again for security.
          </Text>

          <AppInput
            label={`Type ${ACCOUNT_DELETION_CONFIRMATION_WORD} to confirm`}
            value={confirmationText}
            onChangeText={setConfirmationText}
            placeholder={ACCOUNT_DELETION_CONFIRMATION_WORD}
            autoCapitalize="characters"
            editable={!deleting}
          />

          {stage ? (
            <View style={styles.stageBox}>
              <Text style={styles.stageText}>{STAGE_LABELS[stage]}</Text>
            </View>
          ) : null}

          {errorMessage ? (
            <View style={styles.errorBox}>
              <Text style={styles.errorText}>{errorMessage}</Text>
            </View>
          ) : null}

          <AppButton
            title={deleting ? 'Deleting Account...' : 'Permanently Delete Account'}
            variant="destructive"
            iconName="trash-outline"
            disabled={!canConfirm}
            loading={deleting}
            onPress={handleDeletePress}
            fullWidth
          />

          <AppButton
            title="View Web Deletion Instructions"
            variant="outline"
            iconName="open-outline"
            disabled={deleting}
            onPress={handleOpenExternalPage}
            fullWidth
          />
        </View>
      </ScrollView>

      <ConfirmModal
        visible={confirmDeleteVisible}
        title="Permanently Delete Account?"
        message="This action cannot be undone. Your account and all synced cloud data will be permanently deleted."
        iconName="trash-outline"
        confirmLabel="Delete Forever"
        cancelLabel="Cancel"
        destructive
        loading={deleting}
        onCancel={() => {
          if (!deleting) setConfirmDeleteVisible(false);
        }}
        onConfirm={executeDeletion}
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
    gap: Spacing.md,
  },
  warningHero: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
    backgroundColor: Palette.dangerSoft,
    borderRadius: Radius.md + 2,
    padding: Spacing.lg,
  },
  warningIconCircle: {
    width: 42,
    height: 42,
    borderRadius: Radius.md,
    backgroundColor: Palette.white,
    alignItems: 'center',
    justifyContent: 'center',
  },
  heroTitle: { ...Typography.cardTitle, color: Palette.danger },
  heroSub: { ...Typography.caption, color: Palette.charcoal, marginTop: 2 },
  card: {
    backgroundColor: Palette.white,
    borderRadius: Radius.md + 2,
    borderWidth: 1,
    borderColor: Palette.border,
    padding: Spacing.lg,
    gap: Spacing.sm,
  },
  sectionTitle: { ...Typography.cardTitle, color: Palette.charcoal },
  bulletList: { gap: Spacing.xs },
  bulletItem: { ...Typography.body, color: Palette.secondaryText, lineHeight: 20 },
  bodyText: { ...Typography.body, color: Palette.secondaryText, lineHeight: 20 },
  switchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
  },
  switchTitle: { ...Typography.bodyMedium, color: Palette.charcoal },
  switchSubtitle: {
    ...Typography.caption,
    color: Palette.mutedText,
    marginTop: 2,
  },
  stageBox: {
    backgroundColor: Palette.infoSoft,
    borderRadius: Radius.md,
    padding: Spacing.md,
  },
  stageText: { ...Typography.caption, color: '#1E40AF', fontWeight: '700' },
  errorBox: {
    backgroundColor: Palette.dangerSoft,
    borderRadius: Radius.md,
    padding: Spacing.md,
  },
  errorText: { ...Typography.caption, color: Palette.danger, fontWeight: '600' },
});
