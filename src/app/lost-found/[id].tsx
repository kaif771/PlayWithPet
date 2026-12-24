import { Ionicons } from '@expo/vector-icons';
import { useFocusEffect, useLocalSearchParams, useRouter } from 'expo-router';
import React, { useCallback, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Linking,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { SafetyReportModal } from '@/components/adoption/SafetyReportModal';
import { AppButton } from '@/components/common/AppButton';
import { Badge } from '@/components/common/Badge';
import { EmptyState } from '@/components/common/EmptyState';
import { Palette } from '@/constants/colors';
import { Radius, Shadows, Spacing, Typography } from '@/constants/spacing';
import { useApp } from '@/context/AppContext';
import { initiateSafeInAppContact } from '@/services/adoptionService';
import { blockUser } from '@/services/communityProfileService';
import {
  getLostFoundReportById,
  updateLostFoundReport,
} from '@/services/lostFoundService';
import { formatPhoneForDialer } from '@/services/serviceDiscoveryCore';
import type { LostFoundReport } from '@/types/adoption';

export default function LostFoundDetailScreen() {
  const router = useRouter();
  const { firebaseUser } = useApp();
  const params = useLocalSearchParams<{ id?: string }>();
  const reportId = typeof params.id === 'string' ? params.id : '';

  const [report, setReport] = useState<LostFoundReport | null>(null);
  const [loading, setLoading] = useState(true);
  const [contactBusy, setContactBusy] = useState(false);
  const [safetyModalVisible, setSafetyModalVisible] = useState(false);

  const loadReport = useCallback(async () => {
    if (!reportId) {
      setLoading(false);
      return;
    }
    setLoading(true);
    try {
      const fetched = await getLostFoundReportById(reportId);
      setReport(fetched);
    } catch (error) {
      Alert.alert(
        'Load Failed',
        error instanceof Error ? error.message : 'Unable to load report.'
      );
    } finally {
      setLoading(false);
    }
  }, [reportId]);

  useFocusEffect(
    useCallback(() => {
      loadReport();
    }, [loadReport])
  );

  const isOwner = Boolean(
    firebaseUser?.uid && report?.ownerUid === firebaseUser.uid
  );

  const handleInAppContact = async () => {
    if (!report || contactBusy) return;
    setContactBusy(true);
    try {
      const conv = await initiateSafeInAppContact({
        targetUid: report.ownerUid,
        targetDisplayName: report.ownerName,
        contextTitle: `${report.reportType}: ${report.petName || report.species}`,
      });
      router.push({
        pathname: '/community/messages/[id]',
        params: { id: conv.id },
      });
    } catch (error) {
      Alert.alert(
        'Chat Unavailable',
        error instanceof Error ? error.message : 'Unable to start chat.'
      );
    } finally {
      setContactBusy(false);
    }
  };

  const handleCallConsented = () => {
    const url = formatPhoneForDialer(report?.consentedPhone);
    if (!url) return;
    Linking.openURL(url).catch(() =>
      Alert.alert('Unable to Call', 'Could not open your phone dialer.')
    );
  };

  const handleMarkStatus = async (status: 'REUNITED' | 'CLOSED') => {
    if (!report) return;
    try {
      await updateLostFoundReport(report.id, { status });
      setReport({ ...report, status });
    } catch (error) {
      Alert.alert(
        'Update Failed',
        error instanceof Error ? error.message : 'Unable to update status.'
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
        >
          <Ionicons name="arrow-back" size={22} color={Palette.charcoal} />
        </Pressable>
        <Text style={styles.topTitle}>Report Details</Text>
        {report && !isOwner ? (
          <Pressable onPress={() => setSafetyModalVisible(true)} hitSlop={8}>
            <Ionicons name="flag-outline" size={20} color={Palette.mutedText} />
          </Pressable>
        ) : null}
      </View>

      {loading ? (
        <View style={styles.centerBox}>
          <ActivityIndicator size="large" color={Palette.primary} />
        </View>
      ) : !report ? (
        <View style={styles.padded}>
          <EmptyState
            iconName="megaphone-outline"
            title="Report Not Found"
            description="This Lost & Found report could not be loaded."
            actionLabel="Go Back"
            onAction={() => router.back()}
          />
        </View>
      ) : (
        <ScrollView contentContainerStyle={styles.scrollContent}>
          <View style={styles.card}>
            <View style={styles.badgesRow}>
              <Badge
                label={report.reportType}
                tone={report.reportType === 'LOST PET' ? 'primary' : 'info'}
              />
              <Badge
                label={report.status}
                tone={
                  report.status === 'REUNITED'
                    ? 'success'
                    : report.status === 'ACTIVE'
                      ? 'warning'
                      : 'neutral'
                }
              />
            </View>

            <Text style={styles.title}>
              {report.petName
                ? `${report.petName} (${report.species})`
                : `${report.reportType} • ${report.species}`}
            </Text>
            <Text style={styles.meta}>
              {report.breed || 'Breed unknown'} • {report.gender}
              {report.approximateAge ? ` • ${report.approximateAge}` : ''}
            </Text>

            <Text style={styles.label}>Identifying Characteristics</Text>
            <Text style={styles.body}>{report.identifyingCharacteristics}</Text>

            {report.collarOrTagDetails ? (
              <>
                <Text style={styles.label}>Collar / Tag Details</Text>
                <Text style={styles.body}>{report.collarOrTagDetails}</Text>
              </>
            ) : null}

            <Text style={styles.label}>Approximate Location & Date</Text>
            <Text style={styles.body}>
              {report.areaLabel}
              {report.city ? `, ${report.city}` : ''} • {report.eventDate}
            </Text>

            <Text style={styles.label}>Additional Details</Text>
            <Text style={styles.body}>{report.description}</Text>

            {isOwner ? (
              <View style={styles.actionsRow}>
                <AppButton
                  title="Edit"
                  variant="secondary"
                  compact
                  onPress={() =>
                    router.push({
                      pathname: '/lost-found/create',
                      params: { editId: report.id },
                    })
                  }
                  style={{ flex: 1 }}
                />
                {report.status === 'ACTIVE' ? (
                  <>
                    <AppButton
                      title="Mark Reunited"
                      compact
                      onPress={() => handleMarkStatus('REUNITED')}
                      style={{ flex: 1 }}
                    />
                    <AppButton
                      title="Close"
                      variant="outline"
                      compact
                      onPress={() => handleMarkStatus('CLOSED')}
                    />
                  </>
                ) : null}
              </View>
            ) : (
              <View style={styles.actionsRow}>
                <AppButton
                  title={contactBusy ? 'Opening...' : 'Message Safely'}
                  iconName="chatbubble-outline"
                  loading={contactBusy}
                  onPress={handleInAppContact}
                  style={{ flex: 1 }}
                />
                {report.contactPreference === 'consent_phone' &&
                report.consentedPhone ? (
                  <AppButton
                    title="Call"
                    variant="secondary"
                    iconName="call-outline"
                    onPress={handleCallConsented}
                  />
                ) : null}
              </View>
            )}
          </View>

          <View style={styles.safetyCard}>
            <Text style={styles.safetyTitle}>Scam & Safe Handover Notice</Text>
            <Text style={styles.safetyBody}>
              Verify ownership with photos or unique marks before handing over a pet. Never send reward deposits upfront.
            </Text>
            {!isOwner ? (
              <View style={styles.safetyActions}>
                <Pressable
                  onPress={() => setSafetyModalVisible(true)}
                  hitSlop={8}
                >
                  <Text style={styles.safetyLink}>Report Post</Text>
                </Pressable>
                <Pressable
                  onPress={async () => {
                    await blockUser({
                      blockedUid: report.ownerUid,
                      blockedDisplayName: report.ownerName,
                    });
                    router.back();
                  }}
                  hitSlop={8}
                >
                  <Text style={styles.safetyLink}>Block Reporter</Text>
                </Pressable>
              </View>
            ) : null}
          </View>
        </ScrollView>
      )}

      <SafetyReportModal
        visible={safetyModalVisible}
        targetType="lost_found_report"
        targetId={report?.id ?? ''}
        targetOwnerUid={report?.ownerUid ?? null}
        targetLabel="Lost/Found Report"
        onClose={() => setSafetyModalVisible(false)}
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
    width: 44,
    height: 44,
    borderRadius: Radius.md,
    backgroundColor: Palette.white,
    borderWidth: 1,
    borderColor: Palette.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  topTitle: { ...Typography.sectionTitle, color: Palette.charcoal, flex: 1 },
  centerBox: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  padded: { padding: Spacing.xl },
  scrollContent: {
    paddingHorizontal: Spacing.xl,
    paddingBottom: Spacing.xxxl,
    gap: Spacing.md,
  },
  card: {
    backgroundColor: Palette.white,
    borderRadius: Radius.lg,
    borderWidth: 1,
    borderColor: Palette.border,
    padding: Spacing.lg,
    gap: Spacing.sm,
    ...Shadows.card,
  },
  badgesRow: { flexDirection: 'row', gap: 6 },
  title: { ...Typography.screenTitle, color: Palette.charcoal },
  meta: { ...Typography.bodyMedium, color: Palette.secondaryText },
  label: { ...Typography.cardTitle, color: Palette.charcoal, marginTop: 6 },
  body: { ...Typography.body, color: Palette.charcoal },
  actionsRow: { flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.sm, marginTop: Spacing.sm },
  safetyCard: {
    backgroundColor: Palette.warningSoft,
    borderRadius: Radius.lg,
    padding: Spacing.lg,
    gap: 6,
  },
  safetyTitle: { ...Typography.bodyMedium, color: '#9A5B0A' },
  safetyBody: { ...Typography.caption, color: '#7D4A08' },
  safetyActions: { flexDirection: 'row', gap: Spacing.lg, marginTop: 4 },
  safetyLink: { ...Typography.caption, color: Palette.primaryDark, fontWeight: '700' },
});
