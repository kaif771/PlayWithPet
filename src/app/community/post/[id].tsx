import { Ionicons } from '@expo/vector-icons';
import { useFocusEffect, useLocalSearchParams, useRouter } from 'expo-router';
import React, { useCallback, useMemo, useState } from 'react';
import {
  ActivityIndicator,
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
import { SafeAreaView } from 'react-native-safe-area-context';

import { AppButton } from '@/components/common/AppButton';
import { ConfirmModal } from '@/components/common/ConfirmModal';
import { EmptyState } from '@/components/common/EmptyState';
import { UserAvatar } from '@/components/common/UserAvatar';
import { CommunityPostCard } from '@/components/community/CommunityPostCard';
import { ReportModal } from '@/components/community/ReportModal';
import { Palette } from '@/constants/colors';
import { Radius, Shadows, Spacing, Typography } from '@/constants/spacing';
import { useApp } from '@/context/AppContext';
import {
  buildNestedCommentsTree,
  formatRelativeTime,
} from '@/services/communityCore';
import {
  addPostComment,
  deleteCommunityPost,
  deletePostComment,
  getCommunityPostById,
  listPostComments,
  toggleCommentLike,
  togglePostLike,
  updatePostComment,
} from '@/services/communityFeedService';
import { blockUser, listBlockedUids } from '@/services/communityProfileService';
import type {
  FirestoreCommunityPost,
  FirestorePostComment,
  ReportTargetType,
} from '@/types/community';

export default function PostDetailScreen() {
  const router = useRouter();
  const { firebaseUser } = useApp();
  const params = useLocalSearchParams<{ id?: string }>();
  const postId = typeof params.id === 'string' ? params.id : '';

  const [post, setPost] = useState<FirestoreCommunityPost | null>(null);
  const [comments, setComments] = useState<FirestorePostComment[]>([]);
  const [blockedUids, setBlockedUids] = useState<Set<string>>(new Set());
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const [draftComment, setDraftComment] = useState('');
  const [replyingTo, setReplyingTo] = useState<FirestorePostComment | null>(null);
  const [sending, setSending] = useState(false);

  const [editingComment, setEditingComment] =
    useState<FirestorePostComment | null>(null);
  const [editDraft, setEditDraft] = useState('');
  const [savingEdit, setSavingEdit] = useState(false);

  const [reportTarget, setReportTarget] = useState<{
    type: ReportTargetType;
    id: string;
    authorUid: string | null;
    label: string;
  } | null>(null);
  const [confirmDeletePost, setConfirmDeletePost] = useState(false);
  const [deletingPost, setDeletingPost] = useState(false);
  const [deleteCommentTarget, setDeleteCommentTarget] =
    useState<FirestorePostComment | null>(null);
  const [deletingComment, setDeletingComment] = useState(false);
  const [errorDialog, setErrorDialog] = useState<{
    title: string;
    message: string;
  } | null>(null);

  const loadData = useCallback(async () => {
    if (!postId) {
      setLoading(false);
      setErrorMsg('Invalid post reference.');
      return;
    }

    setLoading(true);
    setErrorMsg(null);
    try {
      const [fetchedPost, fetchedComments, blocked] = await Promise.all([
        getCommunityPostById(postId),
        listPostComments(postId),
        listBlockedUids(),
      ]);
      setPost(fetchedPost);
      setComments(fetchedComments);
      setBlockedUids(blocked);
    } catch (error) {
      setErrorMsg(
        error instanceof Error ? error.message : 'Unable to load post.'
      );
    } finally {
      setLoading(false);
    }
  }, [postId]);

  useFocusEffect(
    useCallback(() => {
      loadData();
    }, [loadData])
  );

  const commentThreads = useMemo(
    () => buildNestedCommentsTree(comments, blockedUids),
    [comments, blockedUids]
  );

  const handleTogglePostLike = async () => {
    if (!post) return;
    try {
      const res = await togglePostLike(post.id);
      setPost({ ...post, likedByMe: res.liked, likeCount: res.likeCount });
    } catch (error) {
      setErrorDialog({
        title: 'Error',
        message: error instanceof Error ? error.message : 'Could not update like.',
      });
    }
  };

  const handleSendComment = async () => {
    if (!post || !draftComment.trim() || sending) return;
    setSending(true);
    try {
      const created = await addPostComment({
        post,
        text: draftComment,
        parentComment: replyingTo,
      });
      setComments((prev) => [...prev, created]);
      setPost((prev) =>
        prev ? { ...prev, commentCount: prev.commentCount + 1 } : prev
      );
      setDraftComment('');
      setReplyingTo(null);
    } catch (error) {
      setErrorDialog({
        title: 'Comment Failed',
        message:
          error instanceof Error ? error.message : 'Unable to post comment.',
      });
    } finally {
      setSending(false);
    }
  };

  const handleToggleCommentLike = async (comment: FirestorePostComment) => {
    try {
      const res = await toggleCommentLike(comment.id);
      setComments((prev) =>
        prev.map((c) =>
          c.id === comment.id
            ? { ...c, likedByMe: res.liked, likeCount: res.likeCount }
            : c
        )
      );
    } catch (error) {
      setErrorDialog({
        title: 'Error',
        message:
          error instanceof Error ? error.message : 'Could not like comment.',
      });
    }
  };

  const handleSaveCommentEdit = async () => {
    if (!editingComment) return;
    setSavingEdit(true);
    try {
      await updatePostComment(editingComment.id, editDraft);
      setComments((prev) =>
        prev.map((c) =>
          c.id === editingComment.id ? { ...c, text: editDraft.trim() } : c
        )
      );
      setEditingComment(null);
    } catch (error) {
      setErrorDialog({
        title: 'Update Failed',
        message: error instanceof Error ? error.message : 'Please try again.',
      });
    } finally {
      setSavingEdit(false);
    }
  };

  const handleDeleteComment = (comment: FirestorePostComment) => {
    setDeleteCommentTarget(comment);
  };

  const handleConfirmDeleteComment = async () => {
    if (!deleteCommentTarget || deletingComment) return;
    setDeletingComment(true);
    try {
      await deletePostComment(deleteCommentTarget);
      setComments((prev) => prev.filter((c) => c.id !== deleteCommentTarget.id));
      setPost((prev) =>
        prev
          ? { ...prev, commentCount: Math.max(0, prev.commentCount - 1) }
          : prev
      );
      setDeleteCommentTarget(null);
    } catch (error) {
      setDeleteCommentTarget(null);
      setErrorDialog({
        title: 'Delete Failed',
        message: error instanceof Error ? error.message : 'Please try again.',
      });
    } finally {
      setDeletingComment(false);
    }
  };

  const handleDeletePost = () => {
    if (!post) return;
    setConfirmDeletePost(true);
  };

  const handleConfirmDeletePost = async () => {
    if (!post || deletingPost) return;
    setDeletingPost(true);
    try {
      await deleteCommunityPost(post.id);
      setConfirmDeletePost(false);
      router.back();
    } catch (error) {
      setConfirmDeletePost(false);
      setErrorDialog({
        title: 'Delete Failed',
        message: error instanceof Error ? error.message : 'Please try again.',
      });
    } finally {
      setDeletingPost(false);
    }
  };

  const renderCommentItem = (comment: FirestorePostComment, isReply = false) => {
    const isOwn = comment.authorUid === firebaseUser?.uid;
    return (
      <View
        key={comment.id}
        style={[styles.commentCard, isReply && styles.replyCard]}
      >
        <View style={styles.commentHeader}>
          <Pressable
            onPress={() =>
              router.push({
                pathname: '/community/user/[uid]',
                params: { uid: comment.authorUid },
              })
            }
            style={styles.commentAuthorRow}
          >
            <UserAvatar
              name={comment.authorName}
              photoURL={comment.authorPhotoURL}
              size={28}
            />
            <Text style={styles.commentAuthor}>{comment.authorName}</Text>
          </Pressable>
          <Text style={styles.commentTime}>
            {formatRelativeTime(comment.createdAt)}
          </Text>
        </View>

        <Text style={styles.commentText}>{comment.text}</Text>

        <View style={styles.commentActions}>
          <Pressable
            onPress={() => handleToggleCommentLike(comment)}
            hitSlop={8}
            style={styles.commentActionBtn}
          >
            <Ionicons
              name={comment.likedByMe ? 'heart' : 'heart-outline'}
              size={14}
              color={comment.likedByMe ? Palette.primary : Palette.mutedText}
            />
            <Text style={styles.commentActionText}>
              {comment.likeCount > 0 ? comment.likeCount : 'Like'}
            </Text>
          </Pressable>

          {!isReply ? (
            <Pressable
              onPress={() => setReplyingTo(comment)}
              hitSlop={8}
              style={styles.commentActionBtn}
            >
              <Ionicons
                name="return-down-forward-outline"
                size={14}
                color={Palette.mutedText}
              />
              <Text style={styles.commentActionText}>Reply</Text>
            </Pressable>
          ) : null}

          {isOwn ? (
            <>
              <Pressable
                onPress={() => {
                  setEditingComment(comment);
                  setEditDraft(comment.text);
                }}
                hitSlop={8}
                style={styles.commentActionBtn}
              >
                <Text style={[styles.commentActionText, { color: Palette.info }]}>
                  Edit
                </Text>
              </Pressable>
              <Pressable
                onPress={() => handleDeleteComment(comment)}
                hitSlop={8}
                style={styles.commentActionBtn}
              >
                <Text
                  style={[
                    styles.commentActionText,
                    { color: Palette.primaryDark },
                  ]}
                >
                  Delete
                </Text>
              </Pressable>
            </>
          ) : (
            <Pressable
              onPress={() =>
                setReportTarget({
                  type: 'comment',
                  id: comment.id,
                  authorUid: comment.authorUid,
                  label: 'Comment',
                })
              }
              hitSlop={8}
              style={styles.commentActionBtn}
            >
              <Text style={styles.commentActionText}>Report</Text>
            </Pressable>
          )}
        </View>
      </View>
    );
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
        <Text style={styles.topTitle}>Post Discussion</Text>
      </View>

      {loading ? (
        <View style={styles.centerBox}>
          <ActivityIndicator size="large" color={Palette.primary} />
        </View>
      ) : errorMsg ? (
        <View style={styles.paddedBox}>
          <EmptyState
            iconName="cloud-offline-outline"
            title="Unable to Load Post"
            description={errorMsg}
            actionLabel="Retry"
            onAction={loadData}
          />
        </View>
      ) : !post ? (
        <View style={styles.paddedBox}>
          <EmptyState
            iconName="document-text-outline"
            title="Post Unavailable"
            description="This post may have been deleted or removed."
            actionLabel="Back to Community"
            onAction={() => router.back()}
          />
        </View>
      ) : (
        <KeyboardAvoidingView
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}
          style={{ flex: 1 }}
        >
          <ScrollView contentContainerStyle={styles.scrollContent}>
            <CommunityPostCard
              post={post}
              isOwn={post.authorUid === firebaseUser?.uid}
              onPressAuthor={() =>
                router.push({
                  pathname: '/community/user/[uid]',
                  params: { uid: post.authorUid },
                })
              }
              onToggleLike={handleTogglePostLike}
              onEdit={() =>
                router.push({
                  pathname: '/community/create',
                  params: { editPostId: post.id },
                })
              }
              onDelete={handleDeletePost}
              onReport={() =>
                setReportTarget({
                  type: 'post',
                  id: post.id,
                  authorUid: post.authorUid,
                  label: 'Post',
                })
              }
              onBlockAuthor={async () => {
                await blockUser({
                  blockedUid: post.authorUid,
                  blockedDisplayName: post.authorName,
                });
                router.back();
              }}
            />

            <Text style={styles.sectionTitle}>
              Comments & Replies ({commentThreads.length})
            </Text>

            {commentThreads.length === 0 ? (
              <View style={styles.emptyComments}>
                <Text style={styles.mutedText}>
                  No comments yet. Start the discussion below!
                </Text>
              </View>
            ) : (
              <View style={styles.threadsList}>
                {commentThreads.map((node) => (
                  <View key={node.comment.id} style={styles.threadBlock}>
                    {renderCommentItem(node.comment, false)}
                    {node.replies.map((reply) => renderCommentItem(reply, true))}
                  </View>
                ))}
              </View>
            )}
          </ScrollView>

          {replyingTo ? (
            <View style={styles.replyingBanner}>
              <Text style={styles.replyingText} numberOfLines={1}>
                Replying to {replyingTo.authorName}
              </Text>
              <Pressable onPress={() => setReplyingTo(null)} hitSlop={8}>
                <Ionicons name="close" size={18} color={Palette.primaryDark} />
              </Pressable>
            </View>
          ) : null}

          <View style={styles.inputBar}>
            <TextInput
              value={draftComment}
              onChangeText={setDraftComment}
              placeholder={
                replyingTo
                  ? `Write a reply to ${replyingTo.authorName}...`
                  : 'Write a supportive comment...'
              }
              placeholderTextColor={Palette.mutedText}
              maxLength={1000}
              style={styles.input}
            />
            <Pressable
              onPress={handleSendComment}
              disabled={!draftComment.trim() || sending}
              style={[
                styles.sendBtn,
                (!draftComment.trim() || sending) && { opacity: 0.45 },
              ]}
            >
              {sending ? (
                <ActivityIndicator size="small" color={Palette.white} />
              ) : (
                <Ionicons name="send" size={18} color={Palette.white} />
              )}
            </Pressable>
          </View>
        </KeyboardAvoidingView>
      )}

      <Modal
        visible={Boolean(editingComment)}
        transparent
        animationType="fade"
        onRequestClose={() => setEditingComment(null)}
      >
        <View style={styles.modalBackdrop}>
          <View style={styles.modalCard}>
            <Text style={styles.sectionTitle}>Edit Comment</Text>
            <TextInput
              value={editDraft}
              onChangeText={setEditDraft}
              multiline
              maxLength={1000}
              style={styles.editInput}
            />
            <View style={styles.modalBtnRow}>
              <AppButton
                title="Cancel"
                variant="outline"
                compact
                onPress={() => setEditingComment(null)}
                style={{ flex: 1 }}
              />
              <AppButton
                title={savingEdit ? 'Saving...' : 'Save'}
                compact
                loading={savingEdit}
                onPress={handleSaveCommentEdit}
                style={{ flex: 1 }}
              />
            </View>
          </View>
        </View>
      </Modal>

      <ReportModal
        visible={Boolean(reportTarget)}
        targetType={reportTarget?.type ?? 'post'}
        targetId={reportTarget?.id ?? ''}
        targetAuthorUid={reportTarget?.authorUid ?? null}
        targetLabel={reportTarget?.label}
        onClose={() => setReportTarget(null)}
      />

      <ConfirmModal
        visible={confirmDeletePost}
        title="Delete Post"
        message="Delete this post permanently from PlayWithPet Community?"
        iconName="trash-outline"
        confirmLabel="Delete"
        cancelLabel="Cancel"
        destructive
        loading={deletingPost}
        onCancel={() => {
          if (!deletingPost) setConfirmDeletePost(false);
        }}
        onConfirm={handleConfirmDeletePost}
      />

      <ConfirmModal
        visible={Boolean(deleteCommentTarget)}
        title="Delete Comment"
        message="Remove this comment permanently?"
        iconName="trash-outline"
        confirmLabel="Delete"
        cancelLabel="Cancel"
        destructive
        loading={deletingComment}
        onCancel={() => {
          if (!deletingComment) setDeleteCommentTarget(null);
        }}
        onConfirm={handleConfirmDeleteComment}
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
  paddedBox: { padding: Spacing.xl },
  scrollContent: {
    paddingHorizontal: Spacing.xl,
    paddingBottom: Spacing.xl,
    gap: Spacing.md,
  },
  sectionTitle: { ...Typography.cardTitle, color: Palette.charcoal },
  emptyComments: {
    backgroundColor: Palette.white,
    borderRadius: Radius.lg,
    borderWidth: 1,
    borderColor: Palette.border,
    padding: Spacing.lg,
    alignItems: 'center',
  },
  mutedText: { ...Typography.body, color: Palette.mutedText },
  threadsList: { gap: Spacing.md },
  threadBlock: { gap: Spacing.xs + 2 },
  commentCard: {
    backgroundColor: Palette.white,
    borderRadius: Radius.md,
    borderWidth: 1,
    borderColor: Palette.border,
    padding: Spacing.md,
    gap: Spacing.xs + 2,
  },
  replyCard: {
    marginLeft: Spacing.xl,
    backgroundColor: Palette.background,
    borderLeftWidth: 3,
    borderLeftColor: Palette.primary,
  },
  commentHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  commentAuthorRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
  },
  commentAuthor: { ...Typography.bodyMedium, color: Palette.charcoal },
  commentTime: { ...Typography.caption, color: Palette.mutedText },
  commentText: { ...Typography.body, color: Palette.charcoal },
  commentActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
    paddingTop: 2,
  },
  commentActionBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingVertical: 4,
  },
  commentActionText: {
    ...Typography.caption,
    color: Palette.mutedText,
    fontWeight: '700',
  },
  replyingBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: Palette.primarySoft,
    paddingHorizontal: Spacing.xl,
    paddingVertical: Spacing.sm,
  },
  replyingText: {
    ...Typography.caption,
    color: Palette.primaryDark,
    fontWeight: '700',
  },
  inputBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    paddingHorizontal: Spacing.xl,
    paddingVertical: Spacing.md,
    backgroundColor: Palette.white,
    borderTopWidth: 1,
    borderTopColor: Palette.border,
  },
  input: {
    flex: 1,
    backgroundColor: Palette.background,
    borderRadius: Radius.pill,
    paddingHorizontal: Spacing.md + 2,
    minHeight: 42,
    maxHeight: 96,
    ...Typography.body,
    color: Palette.charcoal,
  },
  sendBtn: {
    width: 42,
    height: 42,
    borderRadius: 21,
    backgroundColor: Palette.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(20, 22, 26, 0.5)',
    justifyContent: 'center',
    padding: Spacing.xl,
  },
  modalCard: {
    backgroundColor: Palette.white,
    borderRadius: Radius.lg,
    padding: Spacing.lg,
    gap: Spacing.md,
    ...Shadows.card,
  },
  editInput: {
    borderWidth: 1,
    borderColor: Palette.borderStrong,
    borderRadius: Radius.md,
    padding: Spacing.md,
    minHeight: 90,
    textAlignVertical: 'top',
    ...Typography.body,
    color: Palette.charcoal,
  },
  modalBtnRow: { flexDirection: 'row', gap: Spacing.sm },
});
