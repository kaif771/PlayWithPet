import { Ionicons } from '@expo/vector-icons';
import { useFocusEffect, useRouter } from 'expo-router';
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
import { useApp } from '@/context/AppContext';
import { formatRelativeTime } from '@/services/communityCore';
import {
  listCommunityNotifications,
  markAllCommunityNotificationsRead,
  markCommunityNotificationRead,
  syncLocalCommunityAlerts,
} from '@/services/communityNotificationService';
import type { CommunityNotificationItem } from '@/types/community';

export default function CommunityNotificationsScreen() {
  const router = useRouter();
  const { notificationsEnabled } = useApp();

  const [items, setItems] = useState<CommunityNotificationItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const loadNotifications = useCallback(
    async (isRefresh = false) => {
      if (isRefresh) setRefreshing(true);
      else setLoading(true);
      try {
        const fetched = await listCommunityNotifications();
        setItems(fetched);
        await syncLocalCommunityAlerts(fetched, notificationsEnabled);
      } catch (error) {
        Alert.alert(
          'Unable to Load Alerts',
          error instanceof Error ? error.message : 'Please try again.'
        );
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [notificationsEnabled]
  );

  useFocusEffect(
    useCallback(() => {
      loadNotifications(false);
    }, [loadNotifications])
  );

  const handleOpenNotification = async (item: CommunityNotificationItem) => {
    if (!item.read) {
      setItems((prev) =>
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

  const handleMarkAllRead = async () => {
    try {
      await markAllCommunityNotificationsRead(items);
      setItems((prev) => prev.map((n) => ({ ...n, read: true })));
    } catch (error) {
      Alert.alert(
        'Error',
        error instanceof Error ? error.message : 'Could not update alerts.'
      );
    }
  };

  const unreadCount = items.filter((i) => !i.read).length;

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
        <Text style={styles.topTitle}>Community Alerts</Text>
        {unreadCount > 0 ? (
          <AppButton
            title="Mark Read"
            variant="ghost"
            compact
            onPress={handleMarkAllRead}
          />
        ) : null}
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
              onRefresh={() => loadNotifications(true)}
              tintColor={Palette.primary}
            />
          }
        >
          <View style={styles.infoNote}>
            <Ionicons
              name="notifications-outline"
              size={16}
              color={Palette.info}
            />
            <Text style={styles.infoNoteText}>
              {notificationsEnabled
                ? 'Local Expo notifications are triggered when unread community alerts sync. Cross-device background push delivery requires a trusted backend.'
                : 'Local device notification popups are paused in Profile settings. In-app alerts still appear here.'}
            </Text>
          </View>

          {items.length === 0 ? (
            <EmptyState
              iconName="notifications-off-outline"
              title="No Community Alerts Yet"
              description="New followers, comments, replies, group posts, and messages will show up here."
            />
          ) : (
            <View style={styles.listGap}>
              {items.map((item) => (
                <Pressable
                  key={item.id}
                  onPress={() => handleOpenNotification(item)}
                  style={[styles.card, !item.read && styles.cardUnread]}
                >
                  <View style={styles.cardHeader}>
                    <Text style={styles.cardTitle}>{item.title}</Text>
                    {!item.read ? <Badge label="New" tone="primary" /> : null}
                  </View>
                  <Text style={styles.cardBody}>{item.body}</Text>
                  <Text style={styles.cardTime}>
                    {formatRelativeTime(item.createdAt)}
                  </Text>
                </Pressable>
              ))}
            </View>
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
  centerBox: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  scrollContent: {
    paddingHorizontal: Spacing.xl,
    paddingBottom: Spacing.xxxl,
    gap: Spacing.md,
  },
  infoNote: {
    flexDirection: 'row',
    gap: Spacing.sm,
    backgroundColor: Palette.infoSoft,
    padding: Spacing.md,
    borderRadius: Radius.md,
  },
  infoNoteText: {
    ...Typography.caption,
    color: Palette.charcoal,
    flex: 1,
  },
  listGap: { gap: Spacing.sm + 2 },
  card: {
    backgroundColor: Palette.white,
    borderRadius: Radius.lg,
    borderWidth: 1,
    borderColor: Palette.border,
    padding: Spacing.lg,
    gap: 4,
    ...Shadows.subtle,
  },
  cardUnread: {
    borderColor: '#F3B4B4',
    backgroundColor: '#FFF9F9',
  },
  cardHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: Spacing.sm,
  },
  cardTitle: { ...Typography.bodyMedium, color: Palette.charcoal, flex: 1 },
  cardBody: { ...Typography.body, color: Palette.secondaryText },
  cardTime: { ...Typography.caption, color: Palette.mutedText, marginTop: 2 },
});
