import { Ionicons } from '@expo/vector-icons';
import { useFocusEffect, useRouter } from 'expo-router';
import React, { useCallback, useMemo, useState } from 'react';
import {
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { AppButton } from '@/components/common/AppButton';
import { ConfirmModal } from '@/components/common/ConfirmModal';
import { EmptyState } from '@/components/common/EmptyState';
import { ScreenHeader } from '@/components/common/ScreenHeader';
import { CommunityPostCard } from '@/components/community/CommunityPostCard';
import { ReportModal } from '@/components/community/ReportModal';
import { Palette } from '@/constants/colors';
import { Radius, Spacing, Typography } from '@/constants/spacing';
import { useApp } from '@/context/AppContext';
import {
  COMMUNITY_POST_CATEGORIES,
  filterAndSortCommunityPosts,
} from '@/services/communityCore';
import {
  deleteCommunityPost,
  listCommunityPostsPage,
  togglePostLike,
} from '@/services/communityFeedService';
import {
  listCommunityNotifications,
  syncLocalCommunityAlerts,
} from '@/services/communityNotificationService';
import {
  blockUser,
  ensureMyCommunityProfile,
  listBlockedUids,
  listMyFollowingUids,
} from '@/services/communityProfileService';
import type {
  CommunityFeedSortMode,
  CommunityPostCategoryFilter,
  FirestoreCommunityPost,
} from '@/types/community';

const FEED_MODES: Array<{ id: CommunityFeedSortMode; label: string }> = [
  { id: 'latest', label: 'Latest' },
  { id: 'following', label: 'Following' },
  { id: 'popular', label: 'Popular' },
];

export default function CommunityScreen() {
  const router = useRouter();
  const { firebaseUser, pets, notificationsEnabled } = useApp();

  const [sortMode, setSortMode] = useState<CommunityFeedSortMode>('latest');
  const [selectedCategory, setSelectedCategory] =
    useState<CommunityPostCategoryFilter>('All');
  const [query, setQuery] = useState('');

  const [posts, setPosts] = useState<FirestoreCommunityPost[]>([]);
  const [nextCursor, setNextCursor] = useState<unknown | null>(null);
  const [hasMore, setHasMore] = useState(false);
  const [followingUids, setFollowingUids] = useState<Set<string>>(new Set());
  const [blockedUids, setBlockedUids] = useState<Set<string>>(new Set());
  const [unreadNotifs, setUnreadNotifs] = useState(0);

  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);

  const [reportTarget, setReportTarget] = useState<FirestoreCommunityPost | null>(
    null
  );
  const [deleteTarget, setDeleteTarget] = useState<FirestoreCommunityPost | null>(
    null
  );
  const [deletingPost, setDeletingPost] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);
  const [blockTarget, setBlockTarget] = useState<FirestoreCommunityPost | null>(
    null
  );
  const [blockingUser, setBlockingUser] = useState(false);
  const [errorDialog, setErrorDialog] = useState<{
    title: string;
    message: string;
  } | null>(null);

  const loadFeed = useCallback(
    async (isRefresh = false) => {
      if (!firebaseUser?.uid) {
        setLoading(false);
        return;
      }

      if (isRefresh) {
        setRefreshing(true);
      } else {
        setLoading(true);
      }
      setLoadError(null);

      try {
        await ensureMyCommunityProfile(pets);
        const [page, myFollowing, myBlocked, notifications] = await Promise.all([
          listCommunityPostsPage(),
          listMyFollowingUids(),
          listBlockedUids(),
          listCommunityNotifications().catch(() => []),
        ]);

        setPosts(page.items);
        setNextCursor(page.nextCursor);
        setHasMore(page.hasMore);
        setFollowingUids(myFollowing);
        setBlockedUids(myBlocked);
        setUnreadNotifs(notifications.filter((n) => !n.read).length);

        await syncLocalCommunityAlerts(notifications, notificationsEnabled);
      } catch (error) {
        setLoadError(
          error instanceof Error
            ? error.message
            : 'Unable to load the community feed right now.'
        );
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [firebaseUser?.uid, notificationsEnabled, pets]
  );

  useFocusEffect(
    useCallback(() => {
      loadFeed(false);
    }, [loadFeed])
  );

  const handleLoadMore = async () => {
    if (!hasMore || loadingMore || !nextCursor) return;
    setLoadingMore(true);
    try {
      const next = await listCommunityPostsPage({
        cursor: nextCursor as never,
      });
      setPosts((prev) => {
        const seen = new Set(prev.map((p) => p.id));
        const additions = next.items.filter((p) => !seen.has(p.id));
        return [...prev, ...additions];
      });
      setNextCursor(next.nextCursor);
      setHasMore(next.hasMore);
    } catch (error) {
      setErrorDialog({
        title: 'Could Not Load More',
        message: error instanceof Error ? error.message : 'Please try again.',
      });
    } finally {
      setLoadingMore(false);
    }
  };

  const visiblePosts = useMemo(
    () =>
      filterAndSortCommunityPosts(posts, {
        sortMode,
        category: selectedCategory,
        query,
        followingUids,
        blockedUids,
      }),
    [posts, sortMode, selectedCategory, query, followingUids, blockedUids]
  );

  const handleToggleLike = async (post: FirestoreCommunityPost) => {
    const optimisticLiked = !post.likedByMe;
    const optimisticCount = Math.max(
      0,
      post.likeCount + (optimisticLiked ? 1 : -1)
    );

    setPosts((prev) =>
      prev.map((item) =>
        item.id === post.id
          ? { ...item, likedByMe: optimisticLiked, likeCount: optimisticCount }
          : item
      )
    );

    try {
      const res = await togglePostLike(post.id);
      setPosts((prev) =>
        prev.map((item) =>
          item.id === post.id
            ? { ...item, likedByMe: res.liked, likeCount: res.likeCount }
            : item
        )
      );
    } catch (error) {
      setPosts((prev) =>
        prev.map((item) => (item.id === post.id ? post : item))
      );
      setErrorDialog({
        title: 'Like Failed',
        message: error instanceof Error ? error.message : 'Please try again.',
      });
    }
  };

  const handleDeletePost = (post: FirestoreCommunityPost) => {
    setDeleteError(null);
    setDeleteTarget(post);
  };

  const handleConfirmDeletePost = async () => {
    if (!deleteTarget || deletingPost) return;
    setDeletingPost(true);
    setDeleteError(null);
    try {
      await deleteCommunityPost(deleteTarget.id);
      setPosts((prev) => prev.filter((item) => item.id !== deleteTarget.id));
      setDeleteTarget(null);
    } catch (error) {
      setDeleteError(
        error instanceof Error ? error.message : 'Please try again.'
      );
    } finally {
      setDeletingPost(false);
    }
  };

  const handleBlockAuthor = (post: FirestoreCommunityPost) => {
    setBlockTarget(post);
  };

  const handleConfirmBlockAuthor = async () => {
    if (!blockTarget || blockingUser) return;
    setBlockingUser(true);
    try {
      await blockUser({
        blockedUid: blockTarget.authorUid,
        blockedDisplayName: blockTarget.authorName,
      });
      setBlockedUids((prev) => new Set([...prev, blockTarget.authorUid]));
      setBlockTarget(null);
    } catch (error) {
      setBlockTarget(null);
      setErrorDialog({
        title: 'Block Failed',
        message: error instanceof Error ? error.message : 'Please try again.',
      });
    } finally {
      setBlockingUser(false);
    }
  };

  return (
    <SafeAreaView style={styles.safeArea} edges={['top']}>
      <ScrollView
        contentContainerStyle={styles.scrollContent}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={() => loadFeed(true)}
            tintColor={Palette.primary}
          />
        }
      >
        <ScreenHeader
          title="Community"
          subtitle="Pet stories, advice, groups & connections"
          rightSlot={
            <AppButton
              title="Post"
              iconName="create-outline"
              compact
              onPress={() => router.push('/community/create')}
            />
          }
        />

        {/* Quick Hub Row */}
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          style={styles.horizontalScroll}
          contentContainerStyle={styles.hubRow}
        >
          <Pressable
            onPress={() => router.push('/community/groups')}
            style={({ pressed }) => [styles.hubBtn, pressed && styles.pressed]}
            accessibilityRole="button"
          >
            <Ionicons name="people-outline" size={16} color={Palette.primary} />
            <Text style={styles.hubBtnText}>Groups</Text>
          </Pressable>

          <Pressable
            onPress={() => router.push('/community/messages')}
            style={({ pressed }) => [styles.hubBtn, pressed && styles.pressed]}
            accessibilityRole="button"
          >
            <Ionicons
              name="chatbubble-ellipses-outline"
              size={16}
              color={Palette.info}
            />
            <Text style={styles.hubBtnText}>Messages</Text>
          </Pressable>

          <Pressable
            onPress={() => router.push('/community/notifications')}
            style={({ pressed }) => [styles.hubBtn, pressed && styles.pressed]}
            accessibilityRole="button"
          >
            <Ionicons
              name="notifications-outline"
              size={16}
              color="#D97724"
            />
            <Text style={styles.hubBtnText}>
              Alerts{unreadNotifs > 0 ? ` (${unreadNotifs})` : ''}
            </Text>
          </Pressable>

          {firebaseUser?.uid ? (
            <Pressable
              onPress={() =>
                router.push({
                  pathname: '/community/user/[uid]',
                  params: { uid: firebaseUser.uid },
                })
              }
              style={({ pressed }) => [
                styles.hubBtn,
                pressed && styles.pressed,
              ]}
              accessibilityRole="button"
            >
              <Ionicons
                name="person-circle-outline"
                size={16}
                color={Palette.success}
              />
              <Text style={styles.hubBtnText}>My Profile</Text>
            </Pressable>
          ) : null}
        </ScrollView>

        {/* Feed Mode Switcher */}
        <View style={styles.modeBar}>
          {FEED_MODES.map((mode) => {
            const active = sortMode === mode.id;
            return (
              <Pressable
                key={mode.id}
                onPress={() => setSortMode(mode.id)}
                accessibilityRole="button"
                style={[styles.modeBtn, active && styles.modeBtnActive]}
              >
                <Text
                  style={[styles.modeText, active && styles.modeTextActive]}
                >
                  {mode.label}
                </Text>
              </Pressable>
            );
          })}
        </View>

        {/* Search Bar */}
        <View style={styles.searchBar}>
          <Ionicons name="search-outline" size={18} color={Palette.mutedText} />
          <TextInput
            value={query}
            onChangeText={setQuery}
            placeholder="Search posts, pets, breeds, or topics..."
            placeholderTextColor={Palette.mutedText}
            style={styles.searchInput}
          />
          {query ? (
            <Pressable onPress={() => setQuery('')} hitSlop={8}>
              <Ionicons name="close-circle" size={18} color={Palette.mutedText} />
            </Pressable>
          ) : null}
        </View>

        {/* Category Filter Chips */}
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          style={styles.horizontalScroll}
          contentContainerStyle={styles.filterRow}
        >
          <Pressable
            onPress={() => setSelectedCategory('All')}
            style={[
              styles.filterChip,
              selectedCategory === 'All' && styles.filterChipActive,
            ]}
          >
            <Text
              style={[
                styles.filterText,
                selectedCategory === 'All' && styles.filterTextActive,
              ]}
            >
              All Topics
            </Text>
          </Pressable>
          {COMMUNITY_POST_CATEGORIES.map((cat) => {
            const active = selectedCategory === cat.id;
            return (
              <Pressable
                key={cat.id}
                onPress={() => setSelectedCategory(cat.id)}
                style={[styles.filterChip, active && styles.filterChipActive]}
              >
                <Text
                  style={[
                    styles.filterText,
                    active && styles.filterTextActive,
                  ]}
                >
                  {cat.label}
                </Text>
              </Pressable>
            );
          })}
        </ScrollView>

        {/* Feed Content */}
        {loading ? (
          <View style={styles.skeletonStack}>
            {[1, 2, 3].map((idx) => (
              <View key={idx} style={styles.skeletonCard}>
                <View style={styles.skeletonRow}>
                  <View style={styles.skeletonAvatar} />
                  <View style={styles.skeletonLines}>
                    <View style={styles.skeletonTitle} />
                    <View style={styles.skeletonSub} />
                  </View>
                </View>
                <View style={styles.skeletonBody} />
                <View style={styles.skeletonBodyShort} />
              </View>
            ))}
          </View>
        ) : loadError ? (
          <EmptyState
            iconName="cloud-offline-outline"
            title="Unable to Load Feed"
            description={loadError}
            actionLabel="Retry"
            onAction={() => loadFeed(true)}
          />
        ) : visiblePosts.length === 0 ? (
          <EmptyState
            iconName="chatbubbles-outline"
            title={
              posts.length === 0
                ? 'No Community Posts Yet'
                : sortMode === 'following'
                  ? 'No Posts From Followed Members'
                  : 'No Matching Posts'
            }
            description={
              posts.length === 0
                ? 'Be the first pet parent to share a tip, story, or question.'
                : sortMode === 'following'
                  ? 'Follow pet parents in Latest to see their updates here.'
                  : 'Try clearing your search query or switching category filters.'
            }
            actionLabel={
              query || selectedCategory !== 'All'
                ? 'Reset Filters'
                : 'Create First Post'
            }
            onAction={() => {
              if (query || selectedCategory !== 'All') {
                setQuery('');
                setSelectedCategory('All');
              } else {
                router.push('/community/create');
              }
            }}
          />
        ) : (
          <View style={styles.feedList}>
            {visiblePosts.map((post) => (
              <CommunityPostCard
                key={post.id}
                post={post}
                compact
                isOwn={post.authorUid === firebaseUser?.uid}
                onPressPost={() =>
                  router.push({
                    pathname: '/community/post/[id]',
                    params: { id: post.id },
                  })
                }
                onPressAuthor={() =>
                  router.push({
                    pathname: '/community/user/[uid]',
                    params: { uid: post.authorUid },
                  })
                }
                onToggleLike={() => handleToggleLike(post)}
                onPressComments={() =>
                  router.push({
                    pathname: '/community/post/[id]',
                    params: { id: post.id },
                  })
                }
                onEdit={() =>
                  router.push({
                    pathname: '/community/create',
                    params: { editPostId: post.id },
                  })
                }
                onDelete={() => handleDeletePost(post)}
                onReport={() => setReportTarget(post)}
                onBlockAuthor={() => handleBlockAuthor(post)}
              />
            ))}

            {hasMore ? (
              <AppButton
                title={loadingMore ? 'Loading More...' : 'Load More Posts'}
                variant="outline"
                loading={loadingMore}
                onPress={handleLoadMore}
                fullWidth
              />
            ) : null}
          </View>
        )}
      </ScrollView>

      <ReportModal
        visible={Boolean(reportTarget)}
        targetType="post"
        targetId={reportTarget?.id ?? ''}
        targetAuthorUid={reportTarget?.authorUid ?? null}
        targetLabel="Post"
        onClose={() => setReportTarget(null)}
      />

      <ConfirmModal
        visible={Boolean(deleteTarget)}
        title="Delete Post"
        message="Delete this post permanently from PlayWithPet Community?"
        iconName="trash-outline"
        confirmLabel="Delete"
        cancelLabel="Cancel"
        destructive
        loading={deletingPost}
        errorMessage={deleteError}
        onCancel={() => {
          if (!deletingPost) setDeleteTarget(null);
        }}
        onConfirm={handleConfirmDeletePost}
      />

      <ConfirmModal
        visible={Boolean(blockTarget)}
        title={`Block ${blockTarget?.authorName ?? 'Member'}?`}
        message="Posts and comments from this member will be hidden from your community feeds."
        iconName="ban-outline"
        confirmLabel="Block User"
        cancelLabel="Cancel"
        destructive
        loading={blockingUser}
        onCancel={() => {
          if (!blockingUser) setBlockTarget(null);
        }}
        onConfirm={handleConfirmBlockAuthor}
      />

      <ConfirmModal
        visible={Boolean(errorDialog)}
        title={errorDialog?.title ?? ''}
        message={errorDialog?.message ?? ''}
        iconName="alert-circle-outline"
        confirmLabel="OK"
        cancelLabel={null}
        onCancel={() => setErrorDialog(null)}
        onConfirm={() => setErrorDialog(null)}
      />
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
    flexGrow: 1,
  },
  horizontalScroll: {
    flexGrow: 0,
    flexShrink: 0,
  },
  hubRow: {
    gap: Spacing.sm,
    paddingBottom: Spacing.md,
    alignItems: 'center',
  },
  hubBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    backgroundColor: Palette.white,
    borderWidth: 1,
    borderColor: Palette.border,
    borderRadius: Radius.md,
    paddingHorizontal: Spacing.md,
    height: 36,
    alignSelf: 'center',
  },
  hubBtnText: {
    ...Typography.caption,
    fontWeight: '700',
    color: Palette.charcoal,
  },
  pressed: {
    opacity: 0.78,
  },
  modeBar: {
    flexDirection: 'row',
    backgroundColor: Palette.white,
    borderRadius: Radius.md,
    borderWidth: 1,
    borderColor: Palette.border,
    padding: 3,
    marginBottom: Spacing.md,
    gap: 4,
  },
  modeBtn: {
    flex: 1,
    minHeight: 36,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: Radius.sm + 1,
  },
  modeBtnActive: {
    backgroundColor: Palette.primary,
  },
  modeText: {
    ...Typography.caption,
    fontWeight: '700',
    color: Palette.secondaryText,
  },
  modeTextActive: {
    color: Palette.white,
  },
  searchBar: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: Palette.white,
    borderRadius: Radius.md,
    borderWidth: 1,
    borderColor: Palette.border,
    paddingHorizontal: Spacing.md + 2,
    height: 46,
    gap: Spacing.sm,
  },
  searchInput: {
    flex: 1,
    ...Typography.body,
    color: Palette.charcoal,
  },
  filterRow: {
    paddingVertical: Spacing.md,
    gap: Spacing.sm,
    alignItems: 'center',
  },
  filterChip: {
    paddingHorizontal: Spacing.md,
    borderRadius: Radius.sm + 2,
    backgroundColor: Palette.white,
    borderWidth: 1,
    borderColor: Palette.borderStrong,
    height: 34,
    justifyContent: 'center',
    alignItems: 'center',
    alignSelf: 'center',
  },
  filterChipActive: {
    backgroundColor: Palette.charcoal,
    borderColor: Palette.charcoal,
  },
  filterText: {
    ...Typography.caption,
    fontWeight: '700',
    color: Palette.secondaryText,
  },
  filterTextActive: {
    color: Palette.white,
  },
  skeletonStack: {
    gap: Spacing.md,
  },
  skeletonCard: {
    backgroundColor: Palette.white,
    borderRadius: Radius.lg,
    borderWidth: 1,
    borderColor: Palette.border,
    padding: Spacing.lg,
    gap: Spacing.md,
  },
  skeletonRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
  },
  skeletonAvatar: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: Palette.border,
  },
  skeletonLines: {
    flex: 1,
    gap: 6,
  },
  skeletonTitle: {
    height: 14,
    width: '45%',
    borderRadius: 6,
    backgroundColor: Palette.border,
  },
  skeletonSub: {
    height: 10,
    width: '30%',
    borderRadius: 6,
    backgroundColor: Palette.background,
  },
  skeletonBody: {
    height: 14,
    width: '100%',
    borderRadius: 6,
    backgroundColor: Palette.background,
  },
  skeletonBodyShort: {
    height: 14,
    width: '72%',
    borderRadius: 6,
    backgroundColor: Palette.background,
  },
  feedList: {
    gap: Spacing.md,
  },
});
