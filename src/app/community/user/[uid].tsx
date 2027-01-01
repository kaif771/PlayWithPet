import { Ionicons } from '@expo/vector-icons';
import { useFocusEffect, useLocalSearchParams, useRouter } from 'expo-router';
import React, { useCallback, useState } from 'react';
import {
  ActivityIndicator,
  Modal,
  Pressable,
  RefreshControl,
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
import { EmptyState } from '@/components/common/EmptyState';
import { UserAvatar } from '@/components/common/UserAvatar';
import { CommunityPostCard } from '@/components/community/CommunityPostCard';
import { ReportModal } from '@/components/community/ReportModal';
import { Palette } from '@/constants/colors';
import { Radius, Shadows, Spacing, Typography } from '@/constants/spacing';
import { useApp } from '@/context/AppContext';
import {
  deleteCommunityPost,
  listUserPublicPosts,
  togglePostLike,
} from '@/services/communityFeedService';
import { getOrCreateConversation } from '@/services/communityMessagingService';
import {
  blockUser,
  ensureMyCommunityProfile,
  followUser,
  getCommunityProfile,
  isFollowingUser,
  listBlockedUsers,
  unblockUser,
  unfollowUser,
  updateMyCommunityProfile,
} from '@/services/communityProfileService';
import type {
  CommunityProfile,
  FirestoreCommunityPost,
  UserBlockRecord,
} from '@/types/community';

export default function CommunityUserProfileScreen() {
  const router = useRouter();
  const { firebaseUser, pets } = useApp();
  const params = useLocalSearchParams<{ uid?: string }>();
  const targetUid = typeof params.uid === 'string' ? params.uid : '';
  const isOwnProfile = Boolean(firebaseUser?.uid && targetUid === firebaseUser.uid);

  const [profile, setProfile] = useState<CommunityProfile | null>(null);
  const [posts, setPosts] = useState<FirestoreCommunityPost[]>([]);
  const [following, setFollowing] = useState(false);
  const [blockedList, setBlockedList] = useState<UserBlockRecord[]>([]);
  const [isBlockedByMe, setIsBlockedByMe] = useState(false);

  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [deletePostTarget, setDeletePostTarget] =
    useState<FirestoreCommunityPost | null>(null);
  const [deletingPost, setDeletingPost] = useState(false);
  const [confirmBlockVisible, setConfirmBlockVisible] = useState(false);
  const [blockingUser, setBlockingUser] = useState(false);
  const [errorDialog, setErrorDialog] = useState<{
    title: string;
    message: string;
  } | null>(null);
  const [followBusy, setFollowBusy] = useState(false);
  const [messageBusy, setMessageBusy] = useState(false);

  const [editModalVisible, setEditModalVisible] = useState(false);
  const [draftDisplayName, setDraftDisplayName] = useState('');
  const [draftUsername, setDraftUsername] = useState('');
  const [draftBio, setDraftBio] = useState('');
  const [draftSharePets, setDraftSharePets] = useState(false);
  const [savingProfile, setSavingProfile] = useState(false);

  const [blocksModalVisible, setBlocksModalVisible] = useState(false);
  const [reportVisible, setReportVisible] = useState(false);

  const loadProfileData = useCallback(
    async (isRefresh = false) => {
      if (!targetUid) {
        setLoading(false);
        return;
      }
      if (isRefresh) setRefreshing(true);
      else setLoading(true);

      try {
        const fetchedProfile = isOwnProfile
          ? await ensureMyCommunityProfile(pets)
          : await getCommunityProfile(targetUid);
        setProfile(fetchedProfile);

        const [fetchedPosts, isFollowing, blocks] = await Promise.all([
          listUserPublicPosts(targetUid),
          isOwnProfile ? Promise.resolve(false) : isFollowingUser(targetUid),
          listBlockedUsers(),
        ]);

        setPosts(fetchedPosts);
        setFollowing(isFollowing);
        setBlockedList(blocks);
        setIsBlockedByMe(blocks.some((b) => b.blockedUid === targetUid));
      } catch (error) {
        setErrorDialog({
          title: 'Unable to Load Profile',
          message: error instanceof Error ? error.message : 'Please try again.',
        });
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [isOwnProfile, pets, targetUid]
  );

  useFocusEffect(
    useCallback(() => {
      loadProfileData(false);
    }, [loadProfileData])
  );

  const openEditModal = () => {
    if (!profile) return;
    setDraftDisplayName(profile.displayName);
    setDraftUsername(profile.username);
    setDraftBio(profile.bio);
    setDraftSharePets(profile.sharePetsConsent);
    setEditModalVisible(true);
  };

  const handleSaveProfile = async () => {
    setSavingProfile(true);
    try {
      const updated = await updateMyCommunityProfile({
        displayName: draftDisplayName,
        username: draftUsername,
        bio: draftBio,
        sharePetsConsent: draftSharePets,
        pets,
      });
      setProfile(updated);
      setEditModalVisible(false);
    } catch (error) {
      setErrorDialog({
        title: 'Cannot Save Profile',
        message:
          error instanceof Error ? error.message : 'Please check your inputs.',
      });
    } finally {
      setSavingProfile(false);
    }
  };

  const handleToggleFollow = async () => {
    if (!profile || followBusy) return;
    setFollowBusy(true);
    try {
      if (following) {
        await unfollowUser(profile.uid);
        setFollowing(false);
        setProfile((prev) =>
          prev
            ? { ...prev, followerCount: Math.max(0, prev.followerCount - 1) }
            : prev
        );
      } else {
        await followUser(profile);
        setFollowing(true);
        setProfile((prev) =>
          prev ? { ...prev, followerCount: prev.followerCount + 1 } : prev
        );
      }
    } catch (error) {
      setErrorDialog({
        title: 'Action Failed',
        message: error instanceof Error ? error.message : 'Please try again.',
      });
    } finally {
      setFollowBusy(false);
    }
  };

  const handleStartMessage = async () => {
    if (!profile || messageBusy) return;
    setMessageBusy(true);
    try {
      const conv = await getOrCreateConversation(profile);
      router.push({
        pathname: '/community/messages/[id]',
        params: { id: conv.id },
      });
    } catch (error) {
      setErrorDialog({
        title: 'Messaging Unavailable',
        message:
          error instanceof Error ? error.message : 'Unable to start chat.',
      });
    } finally {
      setMessageBusy(false);
    }
  };

  const handleToggleBlock = () => {
    if (!profile) return;
    if (isBlockedByMe) {
      unblockUser(profile.uid)
        .then(() => {
          setIsBlockedByMe(false);
          setBlockedList((prev) =>
            prev.filter((b) => b.blockedUid !== profile.uid)
          );
        })
        .catch(() => undefined);
      return;
    }

    setConfirmBlockVisible(true);
  };

  const handleConfirmBlock = async () => {
    if (!profile || blockingUser) return;
    setBlockingUser(true);
    try {
      await blockUser({
        blockedUid: profile.uid,
        blockedDisplayName: profile.displayName,
      });
      setIsBlockedByMe(true);
      setConfirmBlockVisible(false);
    } catch (error) {
      setConfirmBlockVisible(false);
      setErrorDialog({
        title: 'Block Failed',
        message: error instanceof Error ? error.message : 'Please try again.',
      });
    } finally {
      setBlockingUser(false);
    }
  };

  const handleConfirmDeletePost = async () => {
    if (!deletePostTarget || deletingPost) return;
    setDeletingPost(true);
    try {
      await deleteCommunityPost(deletePostTarget.id);
      setPosts((prev) => prev.filter((p) => p.id !== deletePostTarget.id));
      setDeletePostTarget(null);
    } catch (error) {
      setDeletePostTarget(null);
      setErrorDialog({
        title: 'Delete Failed',
        message: error instanceof Error ? error.message : 'Please try again.',
      });
    } finally {
      setDeletingPost(false);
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
        <Text style={styles.topTitle}>
          {isOwnProfile ? 'My Community Profile' : 'Member Profile'}
        </Text>
      </View>

      {loading ? (
        <View style={styles.centerBox}>
          <ActivityIndicator size="large" color={Palette.primary} />
        </View>
      ) : !profile ? (
        <View style={styles.padded}>
          <EmptyState
            iconName="person-outline"
            title="Profile Not Available"
            description="This community profile could not be found."
            actionLabel="Go Back"
            onAction={() => router.back()}
          />
        </View>
      ) : (
        <ScrollView
          contentContainerStyle={styles.scrollContent}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={() => loadProfileData(true)}
              tintColor={Palette.primary}
            />
          }
        >
          <View style={styles.profileCard}>
            <View style={styles.avatarHeader}>
              <UserAvatar
                name={profile.displayName}
                photoURL={profile.photoURL}
                size={68}
              />
              <View style={styles.headerMeta}>
                <Text style={styles.displayName}>{profile.displayName}</Text>
                <Text style={styles.username}>@{profile.username}</Text>
                {profile.accountStatus !== 'active' ? (
                  <Badge label="Restricted" tone="warning" />
                ) : null}
              </View>
            </View>

            {profile.bio ? (
              <Text style={styles.bio}>{profile.bio}</Text>
            ) : (
              <Text style={styles.bioEmpty}>
                {isOwnProfile
                  ? 'Add a short bio so fellow pet parents can get to know you.'
                  : 'No profile description added yet.'}
              </Text>
            )}

            <View style={styles.statsRow}>
              <View style={styles.statBox}>
                <Text style={styles.statNumber}>{posts.length}</Text>
                <Text style={styles.statLabel}>Posts</Text>
              </View>
              <Pressable
                onPress={() =>
                  router.push({
                    pathname: '/community/user/follows',
                    params: { uid: profile.uid, tab: 'followers' },
                  })
                }
                style={styles.statBox}
              >
                <Text style={styles.statNumber}>{profile.followerCount}</Text>
                <Text style={styles.statLabel}>Followers</Text>
              </Pressable>
              <Pressable
                onPress={() =>
                  router.push({
                    pathname: '/community/user/follows',
                    params: { uid: profile.uid, tab: 'following' },
                  })
                }
                style={styles.statBox}
              >
                <Text style={styles.statNumber}>{profile.followingCount}</Text>
                <Text style={styles.statLabel}>Following</Text>
              </Pressable>
            </View>

            {isOwnProfile ? (
              <View style={styles.actionsRow}>
                <AppButton
                  title="Edit Profile"
                  variant="secondary"
                  iconName="create-outline"
                  compact
                  onPress={openEditModal}
                  style={{ flex: 1 }}
                />
                {blockedList.length > 0 ? (
                  <AppButton
                    title={`Blocked (${blockedList.length})`}
                    variant="outline"
                    compact
                    onPress={() => setBlocksModalVisible(true)}
                  />
                ) : null}
              </View>
            ) : (
              <View style={styles.actionsRow}>
                <AppButton
                  title={following ? 'Following' : 'Follow'}
                  variant={following ? 'outline' : 'primary'}
                  iconName={
                    following ? 'checkmark-outline' : 'person-add-outline'
                  }
                  compact
                  loading={followBusy}
                  onPress={handleToggleFollow}
                  style={{ flex: 1 }}
                />
                <AppButton
                  title="Message"
                  variant="secondary"
                  iconName="chatbubble-outline"
                  compact
                  loading={messageBusy}
                  onPress={handleStartMessage}
                  style={{ flex: 1 }}
                />
                <Pressable
                  onPress={() => setReportVisible(true)}
                  hitSlop={6}
                  style={styles.iconSquareBtn}
                  accessibilityLabel="Report user profile"
                >
                  <Ionicons
                    name="flag-outline"
                    size={18}
                    color={Palette.secondaryText}
                  />
                </Pressable>
                <Pressable
                  onPress={handleToggleBlock}
                  hitSlop={6}
                  style={styles.iconSquareBtn}
                  accessibilityLabel={
                    isBlockedByMe ? 'Unblock user' : 'Block user'
                  }
                >
                  <Ionicons
                    name={isBlockedByMe ? 'shield-checkmark-outline' : 'ban-outline'}
                    size={18}
                    color={Palette.primaryDark}
                  />
                </Pressable>
              </View>
            )}
          </View>

          {profile.sharePetsConsent && profile.publicPets.length > 0 ? (
            <View style={styles.sectionCard}>
              <Text style={styles.sectionTitle}>Shared Pets</Text>
              <View style={styles.petsWrap}>
                {profile.publicPets.map((pet) => (
                  <View key={pet.petId} style={styles.petChip}>
                    <Ionicons name="paw" size={14} color={Palette.primary} />
                    <Text style={styles.petChipText}>
                      {pet.petName}
                      {pet.breed ? ` • ${pet.breed}` : ` • ${pet.species}`}
                    </Text>
                  </View>
                ))}
              </View>
            </View>
          ) : null}

          <Text style={styles.sectionTitle}>
            Public Posts ({posts.length})
          </Text>

          {isBlockedByMe ? (
            <EmptyState
              iconName="ban-outline"
              title="Member Blocked"
              description="Unblock this member above to view their public posts."
            />
          ) : posts.length === 0 ? (
            <EmptyState
              iconName="chatbubble-outline"
              title="No Posts Yet"
              description={
                isOwnProfile
                  ? 'Posts you publish in Community will appear here.'
                  : 'This member has not published any public posts yet.'
              }
            />
          ) : (
            <View style={styles.postsGap}>
              {posts.map((post) => (
                <CommunityPostCard
                  key={post.id}
                  post={post}
                  isOwn={isOwnProfile}
                  onPressPost={() =>
                    router.push({
                      pathname: '/community/post/[id]',
                      params: { id: post.id },
                    })
                  }
                  onToggleLike={async () => {
                    const res = await togglePostLike(post.id);
                    setPosts((prev) =>
                      prev.map((p) =>
                        p.id === post.id
                          ? { ...p, likedByMe: res.liked, likeCount: res.likeCount }
                          : p
                      )
                    );
                  }}
                  onEdit={() =>
                    router.push({
                      pathname: '/community/create',
                      params: { editPostId: post.id },
                    })
                  }
                  onDelete={() => setDeletePostTarget(post)}
                />
              ))}
            </View>
          )}
        </ScrollView>
      )}

      {/* Edit Profile Modal */}
      <Modal
        visible={editModalVisible}
        transparent
        animationType="fade"
        onRequestClose={() => setEditModalVisible(false)}
      >
        <View style={styles.modalBackdrop}>
          <View style={styles.modalCard}>
            <Text style={styles.sectionTitle}>Edit Community Profile</Text>
            <TextInput
              value={draftDisplayName}
              onChangeText={setDraftDisplayName}
              placeholder="Display Name"
              maxLength={50}
              style={styles.input}
            />
            <TextInput
              value={draftUsername}
              onChangeText={setDraftUsername}
              placeholder="Username (letters, numbers, _)"
              autoCapitalize="none"
              maxLength={24}
              style={styles.input}
            />
            <TextInput
              value={draftBio}
              onChangeText={setDraftBio}
              placeholder="Short bio about you and your pets..."
              multiline
              maxLength={300}
              style={[styles.input, { minHeight: 80, textAlignVertical: 'top' }]}
            />
            <View style={styles.consentRow}>
              <View style={{ flex: 1 }}>
                <Text style={styles.consentTitle}>
                  Share my pets on profile
                </Text>
                <Text style={styles.consentDesc}>
                  Shows only pet names & breeds. Health records remain private.
                </Text>
              </View>
              <Switch
                value={draftSharePets}
                onValueChange={setDraftSharePets}
                trackColor={{
                  false: Palette.borderStrong,
                  true: Palette.primarySoft,
                }}
                thumbColor={draftSharePets ? Palette.primary : '#F4F4F5'}
              />
            </View>
            <View style={styles.actionsRow}>
              <AppButton
                title="Cancel"
                variant="outline"
                compact
                onPress={() => setEditModalVisible(false)}
                style={{ flex: 1 }}
              />
              <AppButton
                title={savingProfile ? 'Saving...' : 'Save'}
                compact
                loading={savingProfile}
                onPress={handleSaveProfile}
                style={{ flex: 1 }}
              />
            </View>
          </View>
        </View>
      </Modal>

      {/* Blocked Users Modal */}
      <Modal
        visible={blocksModalVisible}
        transparent
        animationType="fade"
        onRequestClose={() => setBlocksModalVisible(false)}
      >
        <View style={styles.modalBackdrop}>
          <View style={styles.modalCard}>
            <Text style={styles.sectionTitle}>Blocked Members</Text>
            {blockedList.map((block) => (
              <View key={block.id} style={styles.blockedRow}>
                <Text style={styles.displayName}>
                  {block.blockedDisplayName}
                </Text>
                <AppButton
                  title="Unblock"
                  variant="outline"
                  compact
                  onPress={async () => {
                    await unblockUser(block.blockedUid);
                    setBlockedList((prev) =>
                      prev.filter((b) => b.id !== block.id)
                    );
                  }}
                />
              </View>
            ))}
            <AppButton
              title="Close"
              variant="secondary"
              compact
              onPress={() => setBlocksModalVisible(false)}
            />
          </View>
        </View>
      </Modal>

      <ReportModal
        visible={reportVisible}
        targetType="profile"
        targetId={profile?.uid ?? ''}
        targetAuthorUid={profile?.uid ?? null}
        targetLabel="Profile"
        onClose={() => setReportVisible(false)}
      />

      <ConfirmModal
        visible={Boolean(deletePostTarget)}
        title="Delete Post"
        message="Delete this post permanently from PlayWithPet Community?"
        iconName="trash-outline"
        confirmLabel="Delete"
        cancelLabel="Cancel"
        destructive
        loading={deletingPost}
        onCancel={() => {
          if (!deletingPost) setDeletePostTarget(null);
        }}
        onConfirm={handleConfirmDeletePost}
      />

      <ConfirmModal
        visible={confirmBlockVisible}
        title={`Block ${profile?.displayName ?? 'Member'}?`}
        message="You will no longer see their posts or comments."
        iconName="ban-outline"
        confirmLabel="Block"
        cancelLabel="Cancel"
        destructive
        loading={blockingUser}
        onCancel={() => {
          if (!blockingUser) setConfirmBlockVisible(false);
        }}
        onConfirm={handleConfirmBlock}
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
  profileCard: {
    backgroundColor: Palette.white,
    borderRadius: Radius.lg,
    borderWidth: 1,
    borderColor: Palette.border,
    padding: Spacing.lg,
    gap: Spacing.md,
    ...Shadows.card,
  },
  avatarHeader: { flexDirection: 'row', alignItems: 'center', gap: Spacing.md },
  headerMeta: { flex: 1, gap: 2 },
  displayName: { ...Typography.sectionTitle, color: Palette.charcoal },
  username: { ...Typography.body, color: Palette.mutedText },
  bio: { ...Typography.body, color: Palette.charcoal },
  bioEmpty: { ...Typography.caption, color: Palette.mutedText },
  statsRow: {
    flexDirection: 'row',
    borderTopWidth: 1,
    borderBottomWidth: 1,
    borderColor: Palette.border,
    paddingVertical: Spacing.md,
  },
  statBox: { flex: 1, alignItems: 'center' },
  statNumber: { ...Typography.sectionTitle, color: Palette.charcoal },
  statLabel: { ...Typography.caption, color: Palette.mutedText },
  actionsRow: { flexDirection: 'row', alignItems: 'center', gap: Spacing.sm },
  iconSquareBtn: {
    width: 40,
    height: 40,
    borderRadius: Radius.md,
    borderWidth: 1,
    borderColor: Palette.borderStrong,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: Palette.background,
  },
  sectionCard: {
    backgroundColor: Palette.white,
    borderRadius: Radius.lg,
    borderWidth: 1,
    borderColor: Palette.border,
    padding: Spacing.lg,
    gap: Spacing.sm,
  },
  sectionTitle: { ...Typography.cardTitle, color: Palette.charcoal },
  petsWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.sm },
  petChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: Palette.primarySoft,
    paddingHorizontal: Spacing.md,
    paddingVertical: 6,
    borderRadius: Radius.pill,
  },
  petChipText: {
    ...Typography.caption,
    color: Palette.primaryDark,
    fontWeight: '700',
  },
  postsGap: { gap: Spacing.md },
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(20, 22, 26, 0.5)',
    justifyContent: 'center',
    padding: Spacing.xl,
  },
  modalCard: {
    backgroundColor: Palette.white,
    borderRadius: Radius.lg,
    padding: Spacing.xl,
    gap: Spacing.md,
    ...Shadows.card,
  },
  input: {
    borderWidth: 1,
    borderColor: Palette.borderStrong,
    borderRadius: Radius.md,
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.sm + 2,
    ...Typography.body,
    color: Palette.charcoal,
    backgroundColor: Palette.background,
  },
  consentRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
  },
  consentTitle: { ...Typography.bodyMedium, color: Palette.charcoal },
  consentDesc: { ...Typography.caption, color: Palette.mutedText },
  blockedRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: Spacing.sm,
  },
});
