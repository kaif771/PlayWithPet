import { Ionicons } from '@expo/vector-icons';
import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { Badge } from '@/components/common/Badge';
import { PetAvatar } from '@/components/common/PetAvatar';
import { UserAvatar } from '@/components/common/UserAvatar';
import { Palette, PetAvatarPalettes } from '@/constants/colors';
import { Radius, Shadows, Spacing, Typography } from '@/constants/spacing';
import { CommunityPost } from '@/types';

interface PostCardProps {
  post: CommunityPost;
  onToggleLike: () => void;
  onOpenComments?: () => void;
  compact?: boolean;
}

export function PostCard({
  post,
  onToggleLike,
  onOpenComments,
  compact = false,
}: PostCardProps) {
  const bannerPalette =
    PetAvatarPalettes[post.photoAccentIndex % PetAvatarPalettes.length];

  return (
    <View style={styles.card}>
      <View style={styles.authorRow}>
        <UserAvatar name={post.authorName} size={38} backgroundColor={Palette.charcoal} />
        <View style={styles.authorInfo}>
          <Text style={styles.authorName} numberOfLines={1}>
            {post.authorName}
          </Text>
          <Text style={styles.metaText} numberOfLines={1}>
            {post.petName} ({post.petBreed}) • {post.timeAgo}
          </Text>
        </View>
        <Badge
          label={post.category}
          tone={post.category === 'Adoption' ? 'success' : 'accent'}
        />
      </View>

      <Text style={styles.content} numberOfLines={compact ? 3 : undefined}>
        {post.content}
      </Text>

      {!compact ? (
        <View style={[styles.photoPlaceholder, { backgroundColor: bannerPalette.bg }]}>
          <PetAvatar
            name={post.petName}
            type={post.petType}
            paletteIndex={post.photoAccentIndex}
            size={54}
          />
          <View style={styles.photoCaptionCol}>
            <Text style={[styles.photoTitle, { color: bannerPalette.tint }]}>
              {post.petName}&apos;s Snapshot
            </Text>
            <Text style={styles.photoLabel}>{post.photoLabel}</Text>
          </View>
          <Ionicons name="camera-outline" size={20} color={bannerPalette.tint} />
        </View>
      ) : null}

      <View style={styles.actionsRow}>
        <Pressable
          onPress={onToggleLike}
          accessibilityRole="button"
          accessibilityLabel={post.likedByMe ? 'Unlike post' : 'Like post'}
          style={({ pressed }) => [
            styles.actionBtn,
            post.likedByMe && styles.actionBtnLiked,
            pressed && styles.pressed,
          ]}
        >
          <Ionicons
            name={post.likedByMe ? 'heart' : 'heart-outline'}
            size={18}
            color={post.likedByMe ? Palette.primary : Palette.secondaryText}
          />
          <Text
            style={[
              styles.actionCount,
              post.likedByMe && { color: Palette.primary },
            ]}
          >
            {post.likes} {post.likes === 1 ? 'Like' : 'Likes'}
          </Text>
        </Pressable>

        <Pressable
          onPress={onOpenComments}
          accessibilityRole="button"
          accessibilityLabel="View post comments"
          style={({ pressed }) => [styles.actionBtn, pressed && styles.pressed]}
        >
          <Ionicons
            name="chatbubble-outline"
            size={17}
            color={Palette.secondaryText}
          />
          <Text style={styles.actionCount}>
            {post.commentCount} {post.commentCount === 1 ? 'Comment' : 'Comments'}
          </Text>
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: Palette.white,
    borderRadius: Radius.lg,
    padding: Spacing.lg,
    borderWidth: 1,
    borderColor: Palette.border,
    ...Shadows.card,
  },
  authorRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm + 2,
  },
  authorInfo: {
    flex: 1,
  },
  authorName: {
    ...Typography.bodyMedium,
    color: Palette.charcoal,
  },
  metaText: {
    ...Typography.caption,
    color: Palette.mutedText,
    marginTop: 1,
  },
  content: {
    ...Typography.body,
    color: Palette.charcoal,
    marginTop: Spacing.md,
    lineHeight: 21,
  },
  photoPlaceholder: {
    marginTop: Spacing.md,
    borderRadius: Radius.md,
    padding: Spacing.md,
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
  },
  photoCaptionCol: {
    flex: 1,
  },
  photoTitle: {
    ...Typography.bodyMedium,
  },
  photoLabel: {
    ...Typography.caption,
    color: Palette.secondaryText,
    marginTop: 2,
  },
  actionsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
    marginTop: Spacing.md,
    paddingTop: Spacing.sm + 2,
    borderTopWidth: 1,
    borderTopColor: Palette.border,
  },
  actionBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: Spacing.sm + 2,
    paddingVertical: 6,
    borderRadius: Radius.pill,
    backgroundColor: Palette.background,
  },
  actionBtnLiked: {
    backgroundColor: Palette.primarySoft,
  },
  pressed: {
    opacity: 0.85,
  },
  actionCount: {
    ...Typography.caption,
    fontWeight: '600',
    color: Palette.secondaryText,
  },
});
