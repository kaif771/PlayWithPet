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

import { Badge } from '@/components/common/Badge';
import { EmptyState } from '@/components/common/EmptyState';
import { UserAvatar } from '@/components/common/UserAvatar';
import { Palette } from '@/constants/colors';
import { Radius, Shadows, Spacing, Typography } from '@/constants/spacing';
import { useApp } from '@/context/AppContext';
import { formatRelativeTime } from '@/services/communityCore';
import { listMyConversations } from '@/services/communityMessagingService';
import { listBlockedUids } from '@/services/communityProfileService';
import type { DirectConversation } from '@/types/community';

export default function ConversationsListScreen() {
  const router = useRouter();
  const { firebaseUser } = useApp();
  const [conversations, setConversations] = useState<DirectConversation[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const loadConversations = useCallback(
    async (isRefresh = false) => {
      if (isRefresh) setRefreshing(true);
      else setLoading(true);
      try {
        const [items, blocked] = await Promise.all([
          listMyConversations(),
          listBlockedUids(),
        ]);
        const myUid = firebaseUser?.uid ?? '';
        const visible = items.filter((conv) => {
          const otherUid = conv.participantUids.find((id) => id !== myUid);
          return !otherUid || !blocked.has(otherUid);
        });
        setConversations(visible);
      } catch (error) {
        Alert.alert(
          'Unable to Load Messages',
          error instanceof Error ? error.message : 'Please try again.'
        );
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [firebaseUser?.uid]
  );

  useFocusEffect(
    useCallback(() => {
      loadConversations(false);
    }, [loadConversations])
  );

  const myUid = firebaseUser?.uid ?? '';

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
        <Text style={styles.topTitle}>Direct Messages</Text>
      </View>

      {loading ? (
        <View style={styles.centerBox}>
          <ActivityIndicator size="large" color={Palette.primary} />
        </View>
      ) : conversations.length === 0 ? (
        <View style={styles.padded}>
          <EmptyState
            iconName="chatbubble-ellipses-outline"
            title="No Conversations Yet"
            description="Open any community member's profile and tap Message to start a private one-to-one text chat."
            actionLabel="Browse Community"
            onAction={() => router.back()}
          />
        </View>
      ) : (
        <ScrollView
          contentContainerStyle={styles.scrollContent}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={() => loadConversations(true)}
              tintColor={Palette.primary}
            />
          }
        >
          {conversations.map((conv) => {
            const otherUid =
              conv.participantUids.find((id) => id !== myUid) ?? myUid;
            const otherProfile = conv.participantProfiles[otherUid];
            const unread = conv.unreadCounts[myUid] ?? 0;

            return (
              <Pressable
                key={conv.id}
                onPress={() =>
                  router.push({
                    pathname: '/community/messages/[id]',
                    params: { id: conv.id },
                  })
                }
                style={styles.card}
              >
                <UserAvatar
                  name={otherProfile?.displayName ?? 'Member'}
                  photoURL={otherProfile?.photoURL}
                  size={46}
                />
                <View style={{ flex: 1, gap: 2 }}>
                  <View style={styles.rowTop}>
                    <Text style={styles.name} numberOfLines={1}>
                      {otherProfile?.displayName ?? 'Pet Parent'}
                    </Text>
                    <Text style={styles.time}>
                      {formatRelativeTime(conv.lastMessageAt)}
                    </Text>
                  </View>
                  <Text style={styles.preview} numberOfLines={1}>
                    {conv.lastMessageText || 'No messages sent yet'}
                  </Text>
                </View>
                {unread > 0 ? <Badge label={`${unread}`} tone="primary" /> : null}
              </Pressable>
            );
          })}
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
  padded: { padding: Spacing.xl },
  scrollContent: {
    paddingHorizontal: Spacing.xl,
    paddingBottom: Spacing.xxxl,
    gap: Spacing.sm + 2,
  },
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
    backgroundColor: Palette.white,
    borderRadius: Radius.lg,
    borderWidth: 1,
    borderColor: Palette.border,
    padding: Spacing.md + 2,
    ...Shadows.subtle,
  },
  rowTop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: Spacing.sm,
  },
  name: { ...Typography.bodyMedium, color: Palette.charcoal, flex: 1 },
  time: { ...Typography.caption, color: Palette.mutedText },
  preview: { ...Typography.caption, color: Palette.secondaryText },
});
