import { Ionicons } from '@expo/vector-icons';
import { useFocusEffect, useRouter } from 'expo-router';
import React, { useCallback, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { ReminderCard } from '@/components/cards/ReminderCard';
import { AppButton } from '@/components/common/AppButton';
import { Badge } from '@/components/common/Badge';
import { EmptyState } from '@/components/common/EmptyState';
import { Palette, Pastels } from '@/constants/colors';
import { Radius, Shadows, Spacing, Typography } from '@/constants/spacing';
import { useApp } from '@/context/AppContext';
import {
  listAdoptionNotifications,
  markAdoptionNotificationRead,
  markAllAdoptionNotificationsRead,
  syncLocalAdoptionAlerts,
} from '@/services/adoptionNotificationService';
import { formatRelativeTime } from '@/services/communityCore';
import {
  listCommunityNotifications,
  markAllCommunityNotificationsRead,
  markCommunityNotificationRead,
  syncLocalCommunityAlerts,
} from '@/services/communityNotificationService';
import type { Reminder } from '@/types';
import type { AdoptionNotificationItem } from '@/types/adoption';
import type { CommunityNotificationItem } from '@/types/community';

type NotificationTab = 'all' | 'care' | 'community' | 'adoption';

function getCommunityNotificationMeta(type: CommunityNotificationItem['type']): {
  icon: React.ComponentProps<typeof Ionicons>['name'];
  bg: string;
  color: string;
  label: string;
} {
  switch (type) {
    case 'follow':
      return {
        icon: 'person-add-outline',
        bg: Pastels.skyBlue,
        color: Palette.info,
        label: 'Follower',
      };
    case 'comment':
    case 'reply':
      return {
        icon: 'chatbubble-outline',
        bg: Pastels.peach,
        color: Palette.primaryDark,
        label: type === 'reply' ? 'Reply' : 'Comment',
      };
    case 'group_post':
      return {
        icon: 'people-outline',
        bg: Pastels.lavender,
        color: '#5B2DC6',
        label: 'Group',
      };
    case 'message':
      return {
        icon: 'mail-outline',
        bg: Pastels.mintGreen,
        color: Palette.success,
        label: 'Message',
      };
  }
}

function getAdoptionNotificationMeta(type: AdoptionNotificationItem['type']): {
  icon: React.ComponentProps<typeof Ionicons>['name'];
  bg: string;
  color: string;
  label: string;
} {
  switch (type) {
    case 'application_received':
    case 'application_status':
      return {
        icon: 'heart-outline',
        bg: Pastels.softPink,
        color: '#B83353',
        label: 'Adoption',
      };
    case 'reunited_update':
    case 'lost_found_activity':
      return {
        icon: 'megaphone-outline',
        bg: Pastels.peach,
        color: '#B9571B',
        label: 'Pet Alert',
      };
    case 'contact_update':
    default:
      return {
        icon: 'chatbubble-ellipses-outline',
        bg: Pastels.skyBlue,
        color: Palette.info,
        label: 'Message',
      };
  }
}

export default function NotificationsScreen() {
  const router = useRouter();
  const {
    reminders,
    notificationsEnabled,
    notificationPermissionGranted,
    toggleNotifications,
    toggleReminderCompleted,
  } = useApp();

  const [selectedTab, setSelectedTab] = useState<NotificationTab>('all');
  const [communityItems, setCommunityItems] = useState<
    CommunityNotificationItem[]
  >([]);
  const [adoptionItems, setAdoptionItems] = useState<AdoptionNotificationItem[]>(
    []
  );
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [syncNotice, setSyncNotice] = useState<string | null>(null);

  const loadAlerts = useCallback(
    async (isRefresh = false) => {
      if (isRefresh) setRefreshing(true);
      else setLoading(true);
      setSyncNotice(null);

      const [commRes, adoptRes] = await Promise.allSettled([
        listCommunityNotifications(),
        listAdoptionNotifications(),
      ]);

      if (commRes.status === 'fulfilled') {
        setCommunityItems(commRes.value);
        await syncLocalCommunityAlerts(commRes.value, notificationsEnabled).catch(
          () => undefined
        );
      }
      if (adoptRes.status === 'fulfilled') {
        setAdoptionItems(adoptRes.value);
        await syncLocalAdoptionAlerts(adoptRes.value, notificationsEnabled).catch(
          () => undefined
        );
      }

      if (commRes.status === 'rejected' && adoptRes.status === 'rejected') {
        setSyncNotice(
          'Live community & adoption alerts could not be refreshed right now. Showing your device care reminders.'
        );
      }

      setLoading(false);
      setRefreshing(false);
    },
    [notificationsEnabled]
  );

  useFocusEffect(
    useCallback(() => {
      loadAlerts(false);
    }, [loadAlerts])
  );

  const unreadCommunity = useMemo(
    () => communityItems.filter((item) => !item.read).length,
    [communityItems]
  );
  const unreadAdoption = useMemo(
    () => adoptionItems.filter((item) => !item.read).length,
    [adoptionItems]
  );
  const pendingCareCount = useMemo(
    () => reminders.filter((item) => !item.completed).length,
    [reminders]
  );
  const totalUnreadCloud = unreadCommunity + unreadAdoption;

  const handleMarkAllRead = async () => {
    try {
      await Promise.all([
        unreadCommunity > 0
          ? markAllCommunityNotificationsRead(communityItems)
          : Promise.resolve(),
        unreadAdoption > 0
          ? markAllAdoptionNotificationsRead(adoptionItems)
          : Promise.resolve(),
      ]);
      setCommunityItems((prev) => prev.map((n) => ({ ...n, read: true })));
      setAdoptionItems((prev) => prev.map((n) => ({ ...n, read: true })));
    } catch {
      Alert.alert(
        'Unable to Update',
        'Could not mark all notifications as read right now.'
      );
    }
  };

  const handleOpenReminderSource = (reminder: Reminder) => {
    if (!reminder.routeTarget) {
      toggleReminderCompleted(reminder.id);
      return;
    }
    const pathnameMap = {
      vaccinations: '/pet/[id]/vaccinations',
      appointments: '/pet/[id]/appointments',
      medications: '/pet/[id]/medications',
    } as const;
    router.push({
      pathname: pathnameMap[reminder.routeTarget],
      params: { id: reminder.petId },
    });
  };

  const handleOpenCommunityAlert = (item: CommunityNotificationItem) => {
    if (!item.read) {
      setCommunityItems((prev) =>
        prev.map((n) => (n.id === item.id ? { ...n, read: true } : n))
      );
      markCommunityNotificationRead(item.id).catch(() => undefined);
    }

    switch (item.type) {
      case 'follow':
        router.push({
          pathname: '/community/user/[uid]',
          params: { uid: item.targetId || item.actorUid },
        });
        break;
      case 'comment':
      case 'reply':
        router.push({
          pathname: '/community/post/[id]',
          params: { id: item.targetId },
        });
        break;
      case 'group_post':
        router.push({
          pathname: '/community/groups/[id]',
          params: { id: item.targetId },
        });
        break;
      case 'message':
        router.push({
          pathname: '/community/messages/[id]',
          params: { id: item.targetId },
        });
        break;
    }
  };

  const handleOpenAdoptionAlert = (item: AdoptionNotificationItem) => {
    if (!item.read) {
      setAdoptionItems((prev) =>
        prev.map((n) => (n.id === item.id ? { ...n, read: true } : n))
      );
      markAdoptionNotificationRead(item.id).catch(() => undefined);
    }

    switch (item.type) {
      case 'application_received':
        router.push({
          pathname: '/adoption/applications',
          params: { tab: 'received', listingId: item.targetId },
        });
        break;
      case 'application_status':
        router.push({
          pathname: '/adoption/applications',
          params: { tab: 'mine' },
        });
        break;
      case 'contact_update':
        router.push({
          pathname: '/community/messages/[id]',
          params: { id: item.targetId },
        });
        break;
      case 'lost_found_activity':
      case 'reunited_update':
        router.push({
          pathname: '/lost-found/[id]',
          params: { id: item.targetId },
        });
        break;
    }
  };

  const showCare = selectedTab === 'all' || selectedTab === 'care';
  const showCommunity = selectedTab === 'all' || selectedTab === 'community';
  const showAdoption = selectedTab === 'all' || selectedTab === 'adoption';

  const visibleCount =
    (showCare ? reminders.length : 0) +
    (showCommunity ? communityItems.length : 0) +
    (showAdoption ? adoptionItems.length : 0);

  return (
    <SafeAreaView style={styles.safeArea} edges={['top']}>
      <View style={styles.topBar}>
        <Pressable
          onPress={() => router.back()}
          hitSlop={8}
          style={styles.backBtn}
          accessibilityLabel="Back"
        >
          <Ionicons name="arrow-back" size={22} color={Palette.charcoal} />
        </Pressable>
        <View style={{ flex: 1 }}>
          <Text style={styles.topTitle}>Notifications</Text>
          <Text style={styles.topSubtitle}>
            {pendingCareCount + totalUnreadCloud > 0
              ? `${pendingCareCount + totalUnreadCloud} active update${
                  pendingCareCount + totalUnreadCloud === 1 ? '' : 's'
                }`
              : 'All caught up'}
          </Text>
        </View>
        {totalUnreadCloud > 0 ? (
          <AppButton
            title="Mark Read"
            variant="secondary"
            compact
            onPress={handleMarkAllRead}
          />
        ) : null}
      </View>

      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        style={styles.horizontalScroll}
        contentContainerStyle={styles.tabsRow}
      >
        {(
          [
            {
              id: 'all',
              label: `All (${
                reminders.length + communityItems.length + adoptionItems.length
              })`,
            },
            { id: 'care', label: `Pet Care (${reminders.length})` },
            { id: 'community', label: `Community (${communityItems.length})` },
            { id: 'adoption', label: `Adoption (${adoptionItems.length})` },
          ] as const
        ).map((tab) => {
          const active = selectedTab === tab.id;
          return (
            <Pressable
              key={tab.id}
              onPress={() => setSelectedTab(tab.id)}
              style={[styles.tabChip, active && styles.tabChipActive]}
            >
              <Text
                style={[
                  styles.tabChipText,
                  active && styles.tabChipTextActive,
                ]}
              >
                {tab.label}
              </Text>
            </Pressable>
          );
        })}
      </ScrollView>

      <ScrollView
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={() => loadAlerts(true)}
            tintColor={Palette.primary}
          />
        }
      >
        {/* Notification Preferences Card */}
        <View style={styles.prefCard}>
          <View style={[styles.prefIcon, { backgroundColor: Pastels.peach }]}>
            <Ionicons
              name={notificationsEnabled ? 'notifications' : 'notifications-off-outline'}
              size={20}
              color={Palette.primaryDark}
            />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={styles.prefTitle}>Care Reminder Alerts</Text>
            <Text style={styles.prefSub}>
              {notificationsEnabled
                ? notificationPermissionGranted
                  ? 'Active for vaccines, meds & vet visits'
                  : 'Enabled — permission asked when scheduling'
                : 'Reminder notifications paused'}
            </Text>
          </View>
          <Switch
            value={notificationsEnabled}
            onValueChange={toggleNotifications}
            trackColor={{ false: Palette.borderStrong, true: Palette.primarySoft }}
            thumbColor={notificationsEnabled ? Palette.primary : '#F4F4F5'}
          />
        </View>

        {syncNotice ? (
          <View style={styles.noticeBanner}>
            <Ionicons
              name="information-circle-outline"
              size={18}
              color={Palette.info}
            />
            <Text style={styles.noticeText}>{syncNotice}</Text>
          </View>
        ) : null}

        {loading ? (
          <View style={styles.loadingCard}>
            <ActivityIndicator size="large" color={Palette.primary} />
            <Text style={styles.loadingText}>Loading your notifications...</Text>
          </View>
        ) : visibleCount === 0 ? (
          <EmptyState
            iconName="notifications-outline"
            title="No Notifications Yet"
            description={
              selectedTab === 'care'
                ? 'Upcoming vaccinations, active medications, and vet appointments will appear here automatically.'
                : selectedTab === 'community'
                  ? 'Comments, replies, new followers, and messages from pet parents will appear here.'
                  : selectedTab === 'adoption'
                    ? 'Adoption application updates and lost/found pet alerts will appear here.'
                    : 'Your pet care reminders, community activity, and adoption updates will appear here.'
            }
            actionLabel="Explore Pets"
            onAction={() => router.push('/(tabs)/pets')}
          />
        ) : (
          <View style={styles.sectionsStack}>
            {showCare && reminders.length > 0 ? (
              <View style={styles.sectionBlock}>
                <View style={styles.sectionHeader}>
                  <Text style={styles.sectionTitle}>Pet Care Reminders</Text>
                  <Badge
                    label={`${pendingCareCount} pending`}
                    tone={pendingCareCount > 0 ? 'warning' : 'success'}
                  />
                </View>
                <View style={styles.listGap}>
                  {reminders.map((reminder) => (
                    <View key={reminder.id} style={styles.careItemWrap}>
                      <ReminderCard
                        reminder={reminder}
                        onToggle={() => toggleReminderCompleted(reminder.id)}
                      />
                      {reminder.routeTarget ? (
                        <Pressable
                          onPress={() => handleOpenReminderSource(reminder)}
                          style={styles.openRecordLink}
                        >
                          <Text style={styles.openRecordText}>
                            Open {reminder.petName}&apos;s record
                          </Text>
                          <Ionicons
                            name="chevron-forward"
                            size={14}
                            color={Palette.primaryDark}
                          />
                        </Pressable>
                      ) : null}
                    </View>
                  ))}
                </View>
              </View>
            ) : null}

            {showCommunity && communityItems.length > 0 ? (
              <View style={styles.sectionBlock}>
                <View style={styles.sectionHeader}>
                  <Text style={styles.sectionTitle}>Community Activity</Text>
                  {unreadCommunity > 0 ? (
                    <Badge label={`${unreadCommunity} new`} tone="primary" />
                  ) : null}
                </View>
                <View style={styles.listGap}>
                  {communityItems.map((item) => {
                    const meta = getCommunityNotificationMeta(item.type);
                    return (
                      <Pressable
                        key={item.id}
                        onPress={() => handleOpenCommunityAlert(item)}
                        style={({ pressed }) => [
                          styles.alertCard,
                          !item.read && styles.alertCardUnread,
                          pressed && styles.pressed,
                        ]}
                      >
                        <View
                          style={[
                            styles.alertIconCircle,
                            { backgroundColor: meta.bg },
                          ]}
                        >
                          <Ionicons
                            name={meta.icon}
                            size={19}
                            color={meta.color}
                          />
                        </View>
                        <View style={styles.alertBodyCol}>
                          <View style={styles.alertTopRow}>
                            <Badge label={meta.label} tone="neutral" />
                            <Text style={styles.timeText}>
                              {formatRelativeTime(item.createdAt)}
                            </Text>
                          </View>
                          <Text style={styles.alertTitle}>{item.title}</Text>
                          <Text style={styles.alertMessage}>{item.body}</Text>
                        </View>
                        {!item.read ? <View style={styles.unreadDot} /> : null}
                      </Pressable>
                    );
                  })}
                </View>
              </View>
            ) : null}

            {showAdoption && adoptionItems.length > 0 ? (
              <View style={styles.sectionBlock}>
                <View style={styles.sectionHeader}>
                  <Text style={styles.sectionTitle}>Adoption & Pet Alerts</Text>
                  {unreadAdoption > 0 ? (
                    <Badge label={`${unreadAdoption} new`} tone="primary" />
                  ) : null}
                </View>
                <View style={styles.listGap}>
                  {adoptionItems.map((item) => {
                    const meta = getAdoptionNotificationMeta(item.type);
                    return (
                      <Pressable
                        key={item.id}
                        onPress={() => handleOpenAdoptionAlert(item)}
                        style={({ pressed }) => [
                          styles.alertCard,
                          !item.read && styles.alertCardUnread,
                          pressed && styles.pressed,
                        ]}
                      >
                        <View
                          style={[
                            styles.alertIconCircle,
                            { backgroundColor: meta.bg },
                          ]}
                        >
                          <Ionicons
                            name={meta.icon}
                            size={19}
                            color={meta.color}
                          />
                        </View>
                        <View style={styles.alertBodyCol}>
                          <View style={styles.alertTopRow}>
                            <Badge label={meta.label} tone="neutral" />
                            <Text style={styles.timeText}>
                              {formatRelativeTime(item.createdAt)}
                            </Text>
                          </View>
                          <Text style={styles.alertTitle}>{item.title}</Text>
                          <Text style={styles.alertMessage}>{item.body}</Text>
                        </View>
                        {!item.read ? <View style={styles.unreadDot} /> : null}
                      </Pressable>
                    );
                  })}
                </View>
              </View>
            ) : null}
          </View>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: Palette.background,
  },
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
  topTitle: {
    ...Typography.sectionTitle,
    color: Palette.charcoal,
  },
  topSubtitle: {
    ...Typography.caption,
    color: Palette.mutedText,
    marginTop: 1,
  },
  horizontalScroll: {
    flexGrow: 0,
    flexShrink: 0,
  },
  tabsRow: {
    paddingHorizontal: Spacing.xl,
    paddingBottom: Spacing.md,
    gap: Spacing.sm,
    alignItems: 'center',
  },
  tabChip: {
    paddingHorizontal: Spacing.md + 2,
    height: 36,
    justifyContent: 'center',
    alignItems: 'center',
    borderRadius: Radius.pill,
    backgroundColor: Palette.white,
    borderWidth: 1,
    borderColor: Palette.borderStrong,
  },
  tabChipActive: {
    backgroundColor: Palette.primary,
    borderColor: Palette.primary,
  },
  tabChipText: {
    ...Typography.caption,
    fontWeight: '700',
    color: Palette.secondaryText,
  },
  tabChipTextActive: {
    color: Palette.white,
  },
  scrollContent: {
    paddingHorizontal: Spacing.xl,
    paddingBottom: Spacing.xxxl,
    gap: Spacing.md,
    flexGrow: 1,
  },
  prefCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
    backgroundColor: Palette.white,
    borderRadius: Radius.xl,
    borderWidth: 1,
    borderColor: Palette.border,
    padding: Spacing.lg,
    ...Shadows.card,
  },
  prefIcon: {
    width: 42,
    height: 42,
    borderRadius: 21,
    alignItems: 'center',
    justifyContent: 'center',
  },
  prefTitle: {
    ...Typography.bodyMedium,
    color: Palette.charcoal,
  },
  prefSub: {
    ...Typography.caption,
    color: Palette.mutedText,
    marginTop: 2,
  },
  noticeBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    backgroundColor: Palette.infoSoft,
    borderRadius: Radius.md,
    padding: Spacing.md,
  },
  noticeText: {
    ...Typography.caption,
    color: '#1E40AF',
    flex: 1,
  },
  loadingCard: {
    backgroundColor: Palette.white,
    borderRadius: Radius.xl,
    borderWidth: 1,
    borderColor: Palette.border,
    padding: Spacing.xxxl,
    alignItems: 'center',
    gap: Spacing.md,
  },
  loadingText: {
    ...Typography.body,
    color: Palette.mutedText,
  },
  sectionsStack: {
    gap: Spacing.xl,
  },
  sectionBlock: {
    gap: Spacing.sm + 2,
  },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  sectionTitle: {
    ...Typography.sectionTitle,
    color: Palette.charcoal,
  },
  listGap: {
    gap: Spacing.sm + 2,
  },
  careItemWrap: {
    gap: 4,
  },
  openRecordLink: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingLeft: Spacing.sm,
  },
  openRecordText: {
    ...Typography.caption,
    color: Palette.primaryDark,
    fontWeight: '700',
  },
  alertCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
    backgroundColor: Palette.white,
    borderRadius: Radius.xl,
    borderWidth: 1,
    borderColor: Palette.border,
    padding: Spacing.lg,
    ...Shadows.card,
  },
  alertCardUnread: {
    borderColor: '#F6C677',
    backgroundColor: Palette.creamSurface,
  },
  pressed: {
    opacity: 0.85,
  },
  alertIconCircle: {
    width: 42,
    height: 42,
    borderRadius: 21,
    alignItems: 'center',
    justifyContent: 'center',
  },
  alertBodyCol: {
    flex: 1,
    gap: 4,
  },
  alertTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: Spacing.sm,
  },
  timeText: {
    ...Typography.micro,
    color: Palette.mutedText,
  },
  alertTitle: {
    ...Typography.bodyMedium,
    color: Palette.charcoal,
  },
  alertMessage: {
    ...Typography.body,
    color: Palette.secondaryText,
  },
  unreadDot: {
    width: 10,
    height: 10,
    borderRadius: 5,
    backgroundColor: Palette.primary,
  },
});
