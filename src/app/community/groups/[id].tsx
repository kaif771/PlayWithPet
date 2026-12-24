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
import { UserAvatar } from '@/components/common/UserAvatar';
import { ReportModal } from '@/components/community/ReportModal';
import { Palette } from '@/constants/colors';
import { Radius, Shadows, Spacing, Typography } from '@/constants/spacing';
import { formatRelativeTime } from '@/services/communityCore';
import {
  getCommunityGroupById,
  joinCommunityGroup,
  listGroupPosts,
  leaveCommunityGroup,
  toggleGroupPostLike,
} from '@/services/communityGroupService';
import { listBlockedUids } from '@/services/communityProfileService';
import type { CommunityGroup, GroupPost } from '@/types/community';

export default function CommunityGroupDetailScreen() {
  const router = useRouter();
  const params = useLocalSearchParams<{ id?: string }>();
  const groupId = typeof params.id === 'string' ? params.id : '';

  const [group, setGroup] = useState<CommunityGroup | null>(null);
  const [posts, setPosts] = useState<GroupPost[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const [reportTarget, setReportTarget] = useState<{
    type: 'group' | 'groupPost';
    id: string;
    authorUid: string | null;
    label: string;
  } | null>(null);

  const loadGroupData = useCallback(
    async (isRefresh = false) => {
      if (!groupId) {
        setLoading(false);
        return;
      }
      if (isRefresh) setRefreshing(true);
      else setLoading(true);

      try {
        const [grp, rawPosts, blocked] = await Promise.all([
          getCommunityGroupById(groupId),
          listGroupPosts(groupId),
          listBlockedUids(),
        ]);
        setGroup(grp);
        setPosts(rawPosts.filter((p) => !blocked.has(p.authorUid)));
      } catch (error) {
        Alert.alert(
          'Unable to Load Group',
          error instanceof Error ? error.message : 'Please try again.'
        );
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [groupId]
  );

  useFocusEffect(
    useCallback(() => {
      loadGroupData(false);
    }, [loadGroupData])
  );

  const handleToggleMembership = async () => {
    if (!group) return;
    try {
      if (group.isMember) {
        await leaveCommunityGroup(group.id);
        setGroup({
          ...group,
          isMember: false,
          memberCount: Math.max(0, group.memberCount - 1),
        });
      } else {
        await joinCommunityGroup(group.id);
        setGroup({
          ...group,
          isMember: true,
          memberCount: group.memberCount + 1,
        });
      }
    } catch (error) {
      Alert.alert(
        'Membership Error',
        error instanceof Error ? error.message : 'Please try again.'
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
        <Text style={styles.topTitle} numberOfLines={1}>
          {group?.name || 'Group Feed'}
        </Text>
        {group ? (
          <Pressable
            onPress={() =>
              setReportTarget({
                type: 'group',
                id: group.id,
                authorUid: group.creatorUid,
                label: 'Group',
              })
            }
            hitSlop={8}
          >
            <Ionicons name="flag-outline" size={20} color={Palette.mutedText} />
          </Pressable>
        ) : null}
      </View>

      {loading ? (
        <View style={styles.centerBox}>
          <ActivityIndicator size="large" color={Palette.primary} />
        </View>
      ) : !group ? (
        <View style={styles.padded}>
          <EmptyState
            iconName="people-outline"
            title="Group Not Found"
            description="This community group is unavailable."
            actionLabel="Back to Groups"
            onAction={() => router.back()}
          />
        </View>
      ) : (
        <ScrollView
          contentContainerStyle={styles.scrollContent}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={() => loadGroupData(true)}
              tintColor={Palette.primary}
            />
          }
        >
          <View style={styles.heroCard}>
            <Badge label={group.category} tone="info" />
            <Text style={styles.groupName}>{group.name}</Text>
            <Text style={styles.groupDesc}>{group.description}</Text>
            <Text style={styles.metaText}>
              {group.memberCount}{' '}
              {group.memberCount === 1 ? 'member' : 'members'} •{' '}
              {group.postCount} {group.postCount === 1 ? 'post' : 'posts'}
            </Text>

            <View style={styles.actionsRow}>
              <AppButton
                title={group.isMember ? 'Leave Group' : 'Join Group'}
                variant={group.isMember ? 'outline' : 'primary'}
                compact
                onPress={handleToggleMembership}
                style={{ flex: 1 }}
              />
              {group.isMember ? (
                <AppButton
                  title="New Post"
                  variant="secondary"
                  iconName="create-outline"
                  compact
                  onPress={() =>
                    router.push({
                      pathname: '/community/create',
                      params: { groupId: group.id, groupName: group.name },
                    })
                  }
                  style={{ flex: 1 }}
                />
              ) : null}
            </View>
          </View>

          {posts.length === 0 ? (
            <EmptyState
              iconName="chatbubbles-outline"
              title="No Group Posts Yet"
              description={
                group.isMember
                  ? 'Be the first member to post in this group!'
                  : 'Join this group to post updates and join discussions.'
              }
            />
          ) : (
            <View style={styles.postsGap}>
              {posts.map((post) => (
                <View key={post.id} style={styles.postCard}>
                  <View style={styles.postHeader}>
                    <Pressable
                      onPress={() =>
                        router.push({
                          pathname: '/community/user/[uid]',
                          params: { uid: post.authorUid },
                        })
                      }
                      style={styles.authorTouch}
                    >
                      <UserAvatar
                        name={post.authorName}
                        photoURL={post.authorPhotoURL}
                        size={36}
                      />
                      <View>
                        <Text style={styles.authorName}>{post.authorName}</Text>
                        <Text style={styles.postTime}>
                          {formatRelativeTime(post.createdAt)}
                        </Text>
                      </View>
                    </Pressable>

                    <Pressable
                      onPress={() =>
                        setReportTarget({
                          type: 'groupPost',
                          id: post.id,
                          authorUid: post.authorUid,
                          label: 'Group Post',
                        })
                      }
                      hitSlop={8}
                    >
                      <Ionicons
                        name="flag-outline"
                        size={17}
                        color={Palette.mutedText}
                      />
                    </Pressable>
                  </View>

                  <Text style={styles.postContent}>{post.content}</Text>

                  <Pressable
                    onPress={async () => {
                      const res = await toggleGroupPostLike(post.id);
                      setPosts((prev) =>
                        prev.map((p) =>
                          p.id === post.id
                            ? {
                                ...p,
                                likedByMe: res.liked,
                                likeCount: res.likeCount,
                              }
                            : p
                        )
                      );
                    }}
                    style={styles.likeBtn}
                  >
                    <Ionicons
                      name={post.likedByMe ? 'heart' : 'heart-outline'}
                      size={17}
                      color={
                        post.likedByMe ? Palette.primary : Palette.secondaryText
                      }
                    />
                    <Text style={styles.likeCount}>{post.likeCount}</Text>
                  </Pressable>
                </View>
              ))}
            </View>
          )}
        </ScrollView>
      )}

      <ReportModal
        visible={Boolean(reportTarget)}
        targetType={reportTarget?.type ?? 'group'}
        targetId={reportTarget?.id ?? ''}
        targetAuthorUid={reportTarget?.authorUid ?? null}
        targetLabel={reportTarget?.label}
        onClose={() => setReportTarget(null)}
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
  heroCard: {
    backgroundColor: Palette.white,
    borderRadius: Radius.lg,
    borderWidth: 1,
    borderColor: Palette.border,
    padding: Spacing.lg,
    gap: Spacing.sm + 2,
    ...Shadows.card,
  },
  groupName: { ...Typography.sectionTitle, color: Palette.charcoal },
  groupDesc: { ...Typography.body, color: Palette.secondaryText },
  metaText: { ...Typography.caption, color: Palette.mutedText },
  actionsRow: { flexDirection: 'row', gap: Spacing.sm, marginTop: Spacing.xs },
  postsGap: { gap: Spacing.md },
  postCard: {
    backgroundColor: Palette.white,
    borderRadius: Radius.lg,
    borderWidth: 1,
    borderColor: Palette.border,
    padding: Spacing.lg,
    gap: Spacing.sm + 2,
    ...Shadows.subtle,
  },
  postHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  authorTouch: { flexDirection: 'row', alignItems: 'center', gap: Spacing.sm },
  authorName: { ...Typography.bodyMedium, color: Palette.charcoal },
  postTime: { ...Typography.caption, color: Palette.mutedText },
  postContent: { ...Typography.body, color: Palette.charcoal },
  likeBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    gap: 5,
    paddingHorizontal: Spacing.md,
    paddingVertical: 6,
    borderRadius: Radius.pill,
    backgroundColor: Palette.background,
  },
  likeCount: {
    ...Typography.caption,
    color: Palette.secondaryText,
    fontWeight: '700',
  },
});
