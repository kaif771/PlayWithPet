import { Ionicons } from '@expo/vector-icons';
import React, { useState } from 'react';
import {
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';

import { UserAvatar } from '@/components/common/UserAvatar';
import { Palette } from '@/constants/colors';
import { Radius, Spacing, Typography } from '@/constants/spacing';
import { CommunityPost } from '@/types';

interface CommentsModalProps {
  post: CommunityPost | null;
  onClose: () => void;
  onAddComment: (postId: string, text: string) => void;
}

export function CommentsModal({
  post,
  onClose,
  onAddComment,
}: CommentsModalProps) {
  const [draft, setDraft] = useState('');

  if (!post) return null;

  const handleSend = () => {
    if (!draft.trim()) return;
    onAddComment(post.id, draft);
    setDraft('');
  };

  return (
    <Modal
      visible={Boolean(post)}
      animationType="slide"
      transparent
      onRequestClose={onClose}
    >
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        style={styles.backdrop}
      >
        <View style={styles.sheet}>
          <View style={styles.header}>
            <Text style={styles.headerTitle}>
              Comments ({post.commentCount})
            </Text>
            <Pressable onPress={onClose} hitSlop={8} accessibilityLabel="Close comments">
              <Ionicons name="close" size={24} color={Palette.charcoal} />
            </Pressable>
          </View>

          <ScrollView
            style={styles.list}
            contentContainerStyle={styles.listContent}
            keyboardShouldPersistTaps="handled"
          >
            {post.comments.length === 0 ? (
              <Text style={styles.emptyText}>
                No comments yet. Leave a friendly note below!
              </Text>
            ) : (
              post.comments.map((comment) => (
                <View key={comment.id} style={styles.commentRow}>
                  <UserAvatar
                    name={comment.author}
                    size={32}
                    backgroundColor={Palette.accent}
                  />
                  <View style={styles.commentBubble}>
                    <View style={styles.commentHeader}>
                      <Text style={styles.commentAuthor}>{comment.author}</Text>
                      <Text style={styles.commentTime}>{comment.timeAgo}</Text>
                    </View>
                    <Text style={styles.commentText}>{comment.text}</Text>
                  </View>
                </View>
              ))
            )}
          </ScrollView>

          <View style={styles.inputBar}>
            <TextInput
              value={draft}
              onChangeText={setDraft}
              placeholder="Write a sample comment..."
              placeholderTextColor={Palette.mutedText}
              style={styles.input}
            />
            <Pressable
              onPress={handleSend}
              style={[
                styles.sendButton,
                !draft.trim() && styles.sendButtonDisabled,
              ]}
              disabled={!draft.trim()}
            >
              <Ionicons name="send" size={18} color={Palette.white} />
            </Pressable>
          </View>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: Palette.overlay,
    justifyContent: 'flex-end',
  },
  sheet: {
    backgroundColor: Palette.white,
    borderTopLeftRadius: Radius.xl,
    borderTopRightRadius: Radius.xl,
    maxHeight: '75%',
    paddingTop: Spacing.lg,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: Spacing.xl,
    paddingBottom: Spacing.md,
    borderBottomWidth: 1,
    borderBottomColor: Palette.border,
  },
  headerTitle: {
    ...Typography.sectionTitle,
    color: Palette.charcoal,
  },
  list: {
    maxHeight: 340,
  },
  listContent: {
    padding: Spacing.xl,
    gap: Spacing.md,
  },
  emptyText: {
    ...Typography.body,
    color: Palette.mutedText,
    textAlign: 'center',
    paddingVertical: Spacing.xl,
  },
  commentRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: Spacing.sm + 2,
  },
  commentBubble: {
    flex: 1,
    backgroundColor: Palette.background,
    borderRadius: Radius.md,
    padding: Spacing.md,
  },
  commentHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 4,
  },
  commentAuthor: {
    ...Typography.caption,
    fontWeight: '700',
    color: Palette.charcoal,
  },
  commentTime: {
    ...Typography.micro,
    color: Palette.mutedText,
  },
  commentText: {
    ...Typography.body,
    color: Palette.secondaryText,
  },
  inputBar: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: Spacing.md,
    paddingHorizontal: Spacing.lg,
    borderTopWidth: 1,
    borderTopColor: Palette.border,
    gap: Spacing.sm,
    backgroundColor: Palette.white,
  },
  input: {
    flex: 1,
    backgroundColor: Palette.background,
    borderRadius: Radius.pill,
    paddingHorizontal: Spacing.md + 2,
    paddingVertical: Spacing.sm + 2,
    ...Typography.body,
    color: Palette.charcoal,
  },
  sendButton: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: Palette.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  sendButtonDisabled: {
    opacity: 0.45,
  },
});
