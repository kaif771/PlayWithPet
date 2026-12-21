import { Ionicons } from '@expo/vector-icons';
import React, { useMemo, useState } from 'react';
import {
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { PostCard } from '@/components/cards/PostCard';
import { AppButton } from '@/components/common/AppButton';
import { EmptyState } from '@/components/common/EmptyState';
import { ScreenHeader } from '@/components/common/ScreenHeader';
import { CommentsModal } from '@/components/modals/CommentsModal';
import { CreatePostModal } from '@/components/modals/CreatePostModal';
import { Palette } from '@/constants/colors';
import { Radius, Spacing, Typography } from '@/constants/spacing';
import { useApp } from '@/context/AppContext';
import { CommunityPost, PostCategory } from '@/types';

const POST_FILTERS: PostCategory[] = [
  'All',
  'Moments',
  'Playdates',
  'Health Tips',
  'Adoption',
];

export default function CommunityScreen() {
  const { pets, posts, toggleLikePost, createPost, addComment } = useApp();

  const [query, setQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<PostCategory>('All');
  const [showComposer, setShowComposer] = useState(false);
  const [activeCommentPostId, setActiveCommentPostId] = useState<string | null>(
    null
  );

  const filteredPosts = useMemo(() => {
    const q = query.trim().toLowerCase();
    return posts.filter((post) => {
      const matchesCat =
        selectedCategory === 'All' || post.category === selectedCategory;
      if (!matchesCat) return false;
      if (!q) return true;
      return (
        post.content.toLowerCase().includes(q) ||
        post.authorName.toLowerCase().includes(q) ||
        post.petName.toLowerCase().includes(q) ||
        post.petBreed.toLowerCase().includes(q)
      );
    });
  }, [posts, query, selectedCategory]);

  const activeCommentPost: CommunityPost | null =
    posts.find((p) => p.id === activeCommentPostId) ?? null;

  return (
    <SafeAreaView style={styles.safeArea} edges={['top']}>
      <ScrollView
        contentContainerStyle={styles.scrollContent}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        <ScreenHeader
          title="Community"
          subtitle="Connect, share moments, and plan playdates"
          rightSlot={
            <AppButton
              title="Create Post"
              iconName="create-outline"
              compact
              onPress={() => setShowComposer(true)}
            />
          }
        />

        <View style={styles.searchBar}>
          <Ionicons name="search-outline" size={18} color={Palette.mutedText} />
          <TextInput
            value={query}
            onChangeText={setQuery}
            placeholder="Search posts, pets, or topics..."
            placeholderTextColor={Palette.mutedText}
            style={styles.searchInput}
          />
          {query ? (
            <Pressable onPress={() => setQuery('')} hitSlop={8}>
              <Ionicons name="close-circle" size={18} color={Palette.mutedText} />
            </Pressable>
          ) : null}
        </View>

        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.filterRow}
        >
          {POST_FILTERS.map((cat) => {
            const active = selectedCategory === cat;
            return (
              <Pressable
                key={cat}
                onPress={() => setSelectedCategory(cat)}
                style={[styles.filterChip, active && styles.filterChipActive]}
              >
                <Text
                  style={[
                    styles.filterText,
                    active && styles.filterTextActive,
                  ]}
                >
                  {cat}
                </Text>
              </Pressable>
            );
          })}
        </ScrollView>

        {filteredPosts.length === 0 ? (
          <EmptyState
            iconName="chatbubbles-outline"
            title="No Posts Found"
            description="No community posts matched your current search or category filter."
            actionLabel="Reset Filters"
            onAction={() => {
              setQuery('');
              setSelectedCategory('All');
            }}
          />
        ) : (
          <View style={styles.feedList}>
            {filteredPosts.map((post) => (
              <PostCard
                key={post.id}
                post={post}
                onToggleLike={() => toggleLikePost(post.id)}
                onOpenComments={() => setActiveCommentPostId(post.id)}
              />
            ))}
          </View>
        )}
      </ScrollView>

      <CreatePostModal
        visible={showComposer}
        pets={pets}
        onClose={() => setShowComposer(false)}
        onSubmit={createPost}
      />

      <CommentsModal
        post={activeCommentPost}
        onClose={() => setActiveCommentPostId(null)}
        onAddComment={addComment}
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
  searchBar: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: Palette.white,
    borderRadius: Radius.md,
    borderWidth: 1,
    borderColor: Palette.borderStrong,
    paddingHorizontal: Spacing.md,
    minHeight: 46,
    gap: Spacing.sm,
  },
  searchInput: {
    flex: 1,
    ...Typography.body,
    color: Palette.charcoal,
    paddingVertical: Spacing.sm,
  },
  filterRow: {
    paddingVertical: Spacing.md,
    gap: Spacing.sm,
  },
  filterChip: {
    paddingHorizontal: Spacing.md + 2,
    paddingVertical: Spacing.sm,
    borderRadius: Radius.pill,
    backgroundColor: Palette.white,
    borderWidth: 1,
    borderColor: Palette.borderStrong,
  },
  filterChipActive: {
    backgroundColor: Palette.primary,
    borderColor: Palette.primary,
  },
  filterText: {
    ...Typography.caption,
    fontWeight: '700',
    color: Palette.secondaryText,
  },
  filterTextActive: {
    color: Palette.white,
  },
  feedList: {
    gap: Spacing.md + 2,
  },
});
