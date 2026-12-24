import { Ionicons } from '@expo/vector-icons';
import { useFocusEffect, useLocalSearchParams, useRouter } from 'expo-router';
import React, { useCallback, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { AppButton } from '@/components/common/AppButton';
import { Badge } from '@/components/common/Badge';
import { EmptyState } from '@/components/common/EmptyState';
import { Palette } from '@/constants/colors';
import { Radius, Shadows, Spacing, Typography } from '@/constants/spacing';
import { canApplicantWithdrawApplication } from '@/services/adoptionCore';
import {
  initiateSafeInAppContact,
  listApplicationsForOwner,
  listMyAdoptionApplications,
  updateAdoptionApplicationStatus,
  withdrawAdoptionApplication,
} from '@/services/adoptionService';
import type {
  AdoptionApplication,
  AdoptionApplicationStatus,
} from '@/types/adoption';

function statusTone(status: AdoptionApplicationStatus) {
  switch (status) {
    case 'APPROVED':
      return 'success';
    case 'UNDER_REVIEW':
      return 'info';
    case 'SUBMITTED':
      return 'warning';
    case 'REJECTED':
      return 'primary';
    default:
      return 'neutral';
  }
}

export default function AdoptionApplicationsScreen() {
  const router = useRouter();
  const params = useLocalSearchParams<{ tab?: string; listingId?: string }>();
  const [activeTab, setActiveTab] = useState<'mine' | 'received'>(
    params.tab === 'received' ? 'received' : 'mine'
  );
  const filterListingId =
    typeof params.listingId === 'string' ? params.listingId : null;

  const [myApps, setMyApps] = useState<AdoptionApplication[]>([]);
  const [receivedApps, setReceivedApps] = useState<AdoptionApplication[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const loadApplications = useCallback(
    async (isRefresh = false) => {
      if (isRefresh) setRefreshing(true);
      else setLoading(true);
      try {
        const [mine, received] = await Promise.all([
          listMyAdoptionApplications(),
          listApplicationsForOwner(filterListingId),
        ]);
        setMyApps(mine);
        setReceivedApps(received);
      } catch (error) {
        Alert.alert(
          'Load Failed',
          error instanceof Error ? error.message : 'Unable to load applications.'
        );
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [filterListingId]
  );

  useFocusEffect(
    useCallback(() => {
      loadApplications(false);
    }, [loadApplications])
  );

  const handleWithdraw = (app: AdoptionApplication) => {
    Alert.alert(
      'Withdraw Application',
      `Withdraw your application for ${app.listingPetName}?`,
      [
        { text: 'Keep', style: 'cancel' },
        {
          text: 'Withdraw',
          style: 'destructive',
          onPress: async () => {
            try {
              await withdrawAdoptionApplication(app);
              await loadApplications(true);
            } catch (error) {
              Alert.alert(
                'Action Failed',
                error instanceof Error ? error.message : 'Please try again.'
              );
            }
          },
        },
      ]
    );
  };

  const handleOwnerTransition = async (
    app: AdoptionApplication,
    nextStatus: AdoptionApplicationStatus
  ) => {
    try {
      await updateAdoptionApplicationStatus({ application: app, nextStatus });
      await loadApplications(true);
    } catch (error) {
      Alert.alert(
        'Update Failed',
        error instanceof Error ? error.message : 'Invalid status transition.'
      );
    }
  };

  const handleOpenChat = async (
    uid: string,
    displayName: string,
    petName: string
  ) => {
    try {
      const conv = await initiateSafeInAppContact({
        targetUid: uid,
        targetDisplayName: displayName,
        contextTitle: `Adoption Application (${petName})`,
      });
      router.push({
        pathname: '/community/messages/[id]',
        params: { id: conv.id },
      });
    } catch (error) {
      Alert.alert(
        'Chat Unavailable',
        error instanceof Error ? error.message : 'Please try again.'
      );
    }
  };

  const items = activeTab === 'mine' ? myApps : receivedApps;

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
        <Text style={styles.topTitle}>Adoption Applications</Text>
      </View>

      <View style={styles.tabBar}>
        <Pressable
          onPress={() => setActiveTab('mine')}
          style={[styles.tabBtn, activeTab === 'mine' && styles.tabBtnActive]}
        >
          <Text
            style={[
              styles.tabText,
              activeTab === 'mine' && styles.tabTextActive,
            ]}
          >
            My Applications ({myApps.length})
          </Text>
        </Pressable>
        <Pressable
          onPress={() => setActiveTab('received')}
          style={[
            styles.tabBtn,
            activeTab === 'received' && styles.tabBtnActive,
          ]}
        >
          <Text
            style={[
              styles.tabText,
              activeTab === 'received' && styles.tabTextActive,
            ]}
          >
            Received ({receivedApps.length})
          </Text>
        </Pressable>
      </View>

      {loading ? (
        <View style={styles.centerBox}>
          <ActivityIndicator size="large" color={Palette.primary} />
        </View>
      ) : (
        <ScrollView
          contentContainerStyle={styles.scrollContent}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={() => loadApplications(true)}
              tintColor={Palette.primary}
            />
          }
        >
          <View style={styles.disclaimerBox}>
            <Ionicons
              name="information-circle-outline"
              size={16}
              color={Palette.info}
            />
            <Text style={styles.disclaimerText}>
              An APPROVED application starts handover coordination only; adoption is completed only when the owner updates the pet listing to ADOPTED.
            </Text>
          </View>

          {items.length === 0 ? (
            <EmptyState
              iconName="document-text-outline"
              title={
                activeTab === 'mine'
                  ? 'No Applications Submitted'
                  : 'No Applications Received'
              }
              description={
                activeTab === 'mine'
                  ? 'Open any available pet listing to submit an adoption application.'
                  : 'Applications submitted to your adoption listings will appear here.'
              }
            />
          ) : (
            items.map((app) => (
              <View key={app.id} style={styles.card}>
                <View style={styles.cardHeader}>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.petTitle}>{app.listingPetName}</Text>
                    <Text style={styles.metaText}>
                      {activeTab === 'mine'
                        ? `Owner: ${app.listingOwnerName}`
                        : `Applicant: ${app.applicantName}`}
                    </Text>
                  </View>
                  <Badge label={app.status} tone={statusTone(app.status)} />
                </View>

                <Text style={styles.detailLine}>
                  Experience: {app.experienceText}
                </Text>
                <Text style={styles.detailLine}>
                  Care Plan: {app.carePlanText}
                </Text>
                <Text style={styles.detailLine}>
                  Household: {app.householdSummary}
                </Text>
                {app.optionalContactNote ? (
                  <Text style={styles.detailLine}>
                    Contact Note: {app.optionalContactNote}
                  </Text>
                ) : null}

                {activeTab === 'mine' ? (
                  <View style={styles.actionsRow}>
                    <AppButton
                      title="Message Owner"
                      variant="secondary"
                      compact
                      onPress={() =>
                        handleOpenChat(
                          app.listingOwnerUid,
                          app.listingOwnerName,
                          app.listingPetName
                        )
                      }
                      style={{ flex: 1 }}
                    />
                    {canApplicantWithdrawApplication(app.status) ? (
                      <AppButton
                        title="Withdraw"
                        variant="outline"
                        compact
                        onPress={() => handleWithdraw(app)}
                      />
                    ) : null}
                  </View>
                ) : (
                  <View style={styles.actionsRow}>
                    {app.status === 'SUBMITTED' ? (
                      <AppButton
                        title="Review"
                        variant="outline"
                        compact
                        onPress={() =>
                          handleOwnerTransition(app, 'UNDER_REVIEW')
                        }
                      />
                    ) : null}
                    {(app.status === 'SUBMITTED' ||
                      app.status === 'UNDER_REVIEW') ? (
                      <>
                        <AppButton
                          title="Approve"
                          compact
                          onPress={() => handleOwnerTransition(app, 'APPROVED')}
                        />
                        <AppButton
                          title="Reject"
                          variant="outline"
                          compact
                          onPress={() => handleOwnerTransition(app, 'REJECTED')}
                        />
                      </>
                    ) : null}
                    <AppButton
                      title="Message"
                      variant="secondary"
                      compact
                      onPress={() =>
                        handleOpenChat(
                          app.applicantUid,
                          app.applicantName,
                          app.listingPetName
                        )
                      }
                    />
                  </View>
                )}
              </View>
            ))
          )}
        </ScrollView>
      )}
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
  tabBar: {
    flexDirection: 'row',
    marginHorizontal: Spacing.xl,
    marginBottom: Spacing.md,
    backgroundColor: Palette.white,
    borderRadius: Radius.md,
    borderWidth: 1,
    borderColor: Palette.border,
    padding: 4,
    gap: 4,
  },
  tabBtn: {
    flex: 1,
    minHeight: 38,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: Radius.sm,
  },
  tabBtnActive: { backgroundColor: Palette.primary },
  tabText: { ...Typography.caption, fontWeight: '700', color: Palette.secondaryText },
  tabTextActive: { color: Palette.white },
  centerBox: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  scrollContent: {
    paddingHorizontal: Spacing.xl,
    paddingBottom: Spacing.xxxl,
    gap: Spacing.md,
  },
  disclaimerBox: {
    flexDirection: 'row',
    gap: Spacing.sm,
    backgroundColor: Palette.infoSoft,
    padding: Spacing.md,
    borderRadius: Radius.md,
  },
  disclaimerText: { ...Typography.caption, color: Palette.charcoal, flex: 1 },
  card: {
    backgroundColor: Palette.white,
    borderRadius: Radius.lg,
    borderWidth: 1,
    borderColor: Palette.border,
    padding: Spacing.lg,
    gap: Spacing.xs + 2,
    ...Shadows.card,
  },
  cardHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: Spacing.sm,
  },
  petTitle: { ...Typography.cardTitle, color: Palette.charcoal },
  metaText: { ...Typography.caption, color: Palette.mutedText },
  detailLine: { ...Typography.body, color: Palette.charcoal },
  actionsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Spacing.sm,
    marginTop: Spacing.xs,
  },
});
