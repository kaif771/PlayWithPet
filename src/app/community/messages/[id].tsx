import { Ionicons } from '@expo/vector-icons';
import { useFocusEffect, useLocalSearchParams, useRouter } from 'expo-router';
import React, { useCallback, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  KeyboardAvoidingView,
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
import { EmptyState } from '@/components/common/EmptyState';
import { Palette } from '@/constants/colors';
import { Radius, Spacing, Typography } from '@/constants/spacing';
import { useApp } from '@/context/AppContext';
import { formatRelativeTime } from '@/services/communityCore';
import {
  getConversationById,
  listConversationMessagesPage,
  markConversationRead,
  sendDirectMessage,
} from '@/services/communityMessagingService';
import type { DirectConversation, DirectMessage } from '@/types/community';

export default function ChatConversationScreen() {
  const router = useRouter();
  const { firebaseUser } = useApp();
  const params = useLocalSearchParams<{ id?: string }>();
  const conversationId = typeof params.id === 'string' ? params.id : '';

  const [conversation, setConversation] = useState<DirectConversation | null>(
    null
  );
  const [messages, setMessages] = useState<DirectMessage[]>([]);
  const [nextCursor, setNextCursor] = useState<unknown | null>(null);
  const [hasMore, setHasMore] = useState(false);

  const [loading, setLoading] = useState(true);
  const [loadingOlder, setLoadingOlder] = useState(false);
  const [draft, setDraft] = useState('');
  const [sending, setSending] = useState(false);

  const loadChat = useCallback(async () => {
    if (!conversationId) {
      setLoading(false);
      return;
    }
    setLoading(true);
    try {
      const [conv, page] = await Promise.all([
        getConversationById(conversationId),
        listConversationMessagesPage(conversationId),
      ]);
      setConversation(conv);
      setMessages(page.items);
      setNextCursor(page.nextCursor);
      setHasMore(page.hasMore);
      if (conv) {
        markConversationRead(conversationId).catch(() => undefined);
      }
    } catch (error) {
      Alert.alert(
        'Chat Unavailable',
        error instanceof Error ? error.message : 'Unable to load conversation.'
      );
    } finally {
      setLoading(false);
    }
  }, [conversationId]);

  useFocusEffect(
    useCallback(() => {
      loadChat();
    }, [loadChat])
  );

  const handleLoadEarlier = async () => {
    if (!hasMore || loadingOlder || !nextCursor) return;
    setLoadingOlder(true);
    try {
      const page = await listConversationMessagesPage(conversationId, {
        cursor: nextCursor as never,
      });
      setMessages((prev) => {
        const seen = new Set(prev.map((m) => m.id));
        const older = page.items.filter((m) => !seen.has(m.id));
        return [...older, ...prev];
      });
      setNextCursor(page.nextCursor);
      setHasMore(page.hasMore);
    } catch (error) {
      Alert.alert(
        'Error',
        error instanceof Error ? error.message : 'Could not load earlier chat.'
      );
    } finally {
      setLoadingOlder(false);
    }
  };

  const handleSend = async () => {
    if (!draft.trim() || sending) return;
    setSending(true);
    try {
      const sent = await sendDirectMessage({
        conversationId,
        text: draft,
      });
      setMessages((prev) => [...prev, sent]);
      setDraft('');
    } catch (error) {
      Alert.alert(
        'Send Failed',
        error instanceof Error ? error.message : 'Unable to send message.'
      );
    } finally {
      setSending(false);
    }
  };

  const myUid = firebaseUser?.uid ?? '';
  const otherUid =
    conversation?.participantUids.find((id) => id !== myUid) ?? '';
  const otherName =
    (otherUid && conversation?.participantProfiles[otherUid]?.displayName) ||
    'Direct Chat';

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
        <Pressable
          onPress={() => {
            if (otherUid) {
              router.push({
                pathname: '/community/user/[uid]',
                params: { uid: otherUid },
              });
            }
          }}
          style={{ flex: 1 }}
        >
          <Text style={styles.topTitle} numberOfLines={1}>
            {otherName}
          </Text>
          <Text style={styles.privacyCaption}>
            1:1 private text conversation
          </Text>
        </Pressable>
        <Pressable onPress={loadChat} hitSlop={8} style={styles.refreshBtn}>
          <Ionicons name="refresh-outline" size={20} color={Palette.charcoal} />
        </Pressable>
      </View>

      {loading ? (
        <View style={styles.centerBox}>
          <ActivityIndicator size="large" color={Palette.primary} />
        </View>
      ) : !conversation ? (
        <View style={styles.padded}>
          <EmptyState
            iconName="lock-closed-outline"
            title="Conversation Unavailable"
            description="Only conversation participants can read or send messages here."
            actionLabel="Go Back"
            onAction={() => router.back()}
          />
        </View>
      ) : (
        <KeyboardAvoidingView
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}
          style={{ flex: 1 }}
        >
          <ScrollView contentContainerStyle={styles.messagesScroll}>
            {hasMore ? (
              <AppButton
                title={loadingOlder ? 'Loading...' : 'Load Earlier Messages'}
                variant="outline"
                compact
                loading={loadingOlder}
                onPress={handleLoadEarlier}
              />
            ) : null}

            {messages.length === 0 ? (
              <Text style={styles.emptyHint}>
                Say hello to start your conversation!
              </Text>
            ) : (
              messages.map((msg) => {
                const isMine = msg.senderUid === myUid;
                return (
                  <View
                    key={msg.id}
                    style={[
                      styles.bubble,
                      isMine ? styles.bubbleMine : styles.bubbleOther,
                    ]}
                  >
                    <Text
                      style={[
                        styles.bubbleText,
                        isMine && styles.bubbleTextMine,
                      ]}
                    >
                      {msg.text}
                    </Text>
                    <Text
                      style={[
                        styles.bubbleTime,
                        isMine && styles.bubbleTimeMine,
                      ]}
                    >
                      {formatRelativeTime(msg.createdAt)}
                    </Text>
                  </View>
                );
              })
            )}
          </ScrollView>

          <View style={styles.inputBar}>
            <TextInput
              value={draft}
              onChangeText={setDraft}
              placeholder="Write a text message..."
              placeholderTextColor={Palette.mutedText}
              maxLength={2000}
              style={styles.input}
            />
            <Pressable
              onPress={handleSend}
              disabled={!draft.trim() || sending}
              style={[
                styles.sendBtn,
                (!draft.trim() || sending) && { opacity: 0.45 },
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
    backgroundColor: Palette.white,
    borderBottomWidth: 1,
    borderBottomColor: Palette.border,
  },
  backBtn: {
    width: 44,
    height: 44,
    borderRadius: Radius.md,
    backgroundColor: Palette.background,
    borderWidth: 1,
    borderColor: Palette.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  refreshBtn: {
    width: 40,
    height: 40,
    borderRadius: Radius.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
  topTitle: { ...Typography.cardTitle, color: Palette.charcoal },
  privacyCaption: { ...Typography.caption, color: Palette.mutedText },
  centerBox: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  padded: { padding: Spacing.xl },
  messagesScroll: {
    paddingHorizontal: Spacing.xl,
    paddingVertical: Spacing.md,
    gap: Spacing.sm,
    flexGrow: 1,
  },
  emptyHint: {
    ...Typography.body,
    color: Palette.mutedText,
    textAlign: 'center',
    marginTop: Spacing.xl,
  },
  bubble: {
    maxWidth: '80%',
    borderRadius: Radius.lg,
    paddingHorizontal: Spacing.md + 2,
    paddingVertical: Spacing.sm + 2,
    gap: 3,
  },
  bubbleMine: {
    alignSelf: 'flex-end',
    backgroundColor: Palette.primary,
  },
  bubbleOther: {
    alignSelf: 'flex-start',
    backgroundColor: Palette.white,
    borderWidth: 1,
    borderColor: Palette.border,
  },
  bubbleText: { ...Typography.body, color: Palette.charcoal },
  bubbleTextMine: { color: Palette.white },
  bubbleTime: {
    ...Typography.micro,
    color: Palette.mutedText,
    alignSelf: 'flex-end',
  },
  bubbleTimeMine: { color: 'rgba(255,255,255,0.8)' },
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
});
