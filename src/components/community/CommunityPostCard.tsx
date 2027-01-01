import { Ionicons } from '@expo/vector-icons';
import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { Badge } from '@/components/common/Badge';
import { UserAvatar } from '@/components/common/UserAvatar';
import { Palette } from '@/constants/colors';
import { Radius, Spacing, Typography } from '@/constants/spacing';
import { formatRelativeTime } from '@/services/communityCore';
import type { FirestoreCommunityPost } from '@/types/community';

interface CommunityPostCardProps {
  post: FirestoreCommunityPost;
  isOwn: boolean;
  onPressPost?: () => void;
  onPressAuthor?: () => void;
  onToggleLike: () => void;
  onPressComments?: () => void;
  onEdit?: () => void;
  onDelete?: () => void;
  onReport?: () => void;
  onBlockAuthor?: () => void;
  compact?: boolean;
}

export function CommunityPostCard({
  post,
  isOwn,
  onPressPost,
  onPressAuthor,
  onToggleLike,
  onPressComments,
  onEdit,
  onDelete,
  onReport,
  onBlockAuthor,
  compact = false,
}: CommunityPostCardProps) {
  const badgeTone =
    post.category === 'Adoption' || post.category === 'Pet Care'
      ? 'success'
      : post.category === 'Lost & Found'
        ? 'primary'
        : post.category === 'Questions'
          ? 'info'
          : 'accent';

  return (
    <View style={styles.card}>
      <View style={styles.headerRow}>
        <Pressable
          onPress={onPressAuthor}
          hitSlop={6}
          style={styles.authorTouch}
          accessibilityRole="button"
          accessibilityLabel={`View ${post.authorName}'s profile`}
        >
          <UserAvatar
            name={post.authorName}
            photoURL={post.authorPhotoURL}
            size={38}
          />
          <View style={styles.authorMeta}>
            <Text style={styles.authorName} numberOfLines={1}>
              {post.authorName}
            </Text>
            <Text style={styles.subMeta} numberOfLines={1}>
              @{post.authorUsername} • {formatRelativeTime(post.createdAt)}
            </Text>
          </View>
        </Pressable>
        <Badge label={post.category} tone={badgeTone} />
      </View>

      {post.petSummary ? (
        <View style={styles.petContextRow}>
          <Ionicons name="paw" size={12} color={Palette.primaryDark} />
          <Text style={styles.petContextText} numberOfLines={1}>
            {post.petSummary.petName}
            {post.petSummary.breed
              ? ` • ${post.petSummary.breed}`
              : ` • ${post.petSummary.species}`}
          </Text>
        </View>
      ) : null}

      <Pressable
        onPress={onPressPost}
        disabled={!onPressPost}
        accessibilityRole={onPressPost ? 'button' : undefined}
      >
        <Text style={styles.content} numberOfLines={compact ? 5 : undefined}>
          {post.content}
        </Text>
      </Pressable>

      <View style={styles.footerRow}>
        <View style={styles.leftActions}>
          <Pressable
            onPress={onToggleLike}
            hitSlop={8}
            accessibilityRole="button"
            accessibilityLabel={post.likedByMe ? 'Unlike post' : 'Like post'}
            style={({ pressed }) => [styles.actionBtn, pressed && styles.pressed]}
          >
            <Ionicons
              name={post.likedByMe ? 'heart' : 'heart-outline'}
              size={18}
              color={post.likedByMe ? Palette.primary : Palette.mutedText}
            />
            <Text
              style={[
                styles.actionText,
                post.likedByMe && { color: Palette.primaryDark },
              ]}
            >
              {post.likeCount}
            </Text>
          </Pressable>

          <Pressable
            onPress={onPressComments ?? onPressPost}
            hitSlop={8}
            accessibilityRole="button"
            accessibilityLabel="Open post comments"
            style={({ pressed }) => [styles.actionBtn, pressed && styles.pressed]}
          >
            <Ionicons
              name="chatbubble-outline"
              size={17}
              color={Palette.mutedText}
            />
            <Text style={styles.actionText}>{post.commentCount}</Text>
          </Pressable>
        </View>

        <View style={styles.rightActions}>
          {isOwn ? (
            <>
              {onEdit ? (
                <Pressable
                  onPress={onEdit}
                  hitSlop={8}
                  accessibilityRole="button"
                  accessibilityLabel="Edit post"
                  style={styles.iconAction}
                >
                  <Ionicons
                    name="create-outline"
                    size={17}
                    color={Palette.info}
                  />
                </Pressable>
              ) : null}
              {onDelete ? (
                <Pressable
                  onPress={onDelete}
                  hitSlop={8}
                  accessibilityRole="button"
                  accessibilityLabel="Delete post"
                  style={styles.iconAction}
                >
                  <Ionicons
                    name="trash-outline"
                    size={17}
                    color={Palette.danger}
                  />
                </Pressable>
              ) : null}
            </>
          ) : (
            <>
              {onReport ? (
                <Pressable
                  onPress={onReport}
                  hitSlop={8}
                  accessibilityRole="button"
                  accessibilityLabel="Report post"
                  style={styles.iconAction}
                >
                  <Ionicons
                    name="flag-outline"
                    size={16}
                    color={Palette.mutedText}
                  />
                </Pressable>
              ) : null}
              {onBlockAuthor ? (
                <Pressable
                  onPress={onBlockAuthor}
                  hitSlop={8}
                  accessibilityRole="button"
                  accessibilityLabel="Block author"
                  style={styles.iconAction}
                >
                  <Ionicons
                    name="ban-outline"
                    size={16}
                    color={Palette.mutedText}
                  />
                </Pressable>
              ) : null}
            </>
          )}
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: Palette.white,
    borderRadius: Radius.md + 2,
    borderWidth: 1,
    borderColor: Palette.border,
    padding: Spacing.lg,
    gap: Spacing.sm + 2,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: Spacing.sm,
  },
  authorTouch: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm + 2,
    flex: 1,
  },
  authorMeta: {
    flex: 1,
  },
  authorName: {
    ...Typography.bodyMedium,
    color: Palette.charcoal,
  },
  subMeta: {
    ...Typography.caption,
    color: Palette.mutedText,
  },
  petContextRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  petContextText: {
    ...Typography.caption,
    color: Palette.primaryDark,
    fontWeight: '600',
  },
  content: {
    ...Typography.body,
    fontSize: 14.5,
    color: Palette.charcoal,
    lineHeight: 21,
  },
  footerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingTop: Spacing.sm,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: Palette.border,
  },
  leftActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.lg,
  },
  actionBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingVertical: 4,
    minHeight: 32,
  },
  pressed: {
    opacity: 0.72,
  },
  actionText: {
    ...Typography.caption,
    color: Palette.secondaryText,
    fontWeight: '600',
  },
  rightActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.xs,
  },
  iconAction: {
    width: 34,
    height: 34,
    borderRadius: Radius.sm,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
