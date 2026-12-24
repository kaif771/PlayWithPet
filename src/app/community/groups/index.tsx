import { Ionicons } from '@expo/vector-icons';
import { useFocusEffect, useRouter } from 'expo-router';
import React, { useCallback, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Modal,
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
import { Badge } from '@/components/common/Badge';
import { EmptyState } from '@/components/common/EmptyState';
import { Palette } from '@/constants/colors';
import { Radius, Shadows, Spacing, Typography } from '@/constants/spacing';
import {
  COMMUNITY_GROUP_CATEGORIES,
  filterCommunityGroups,
} from '@/services/communityCore';
import {
  createCommunityGroup,
  joinCommunityGroup,
  leaveCommunityGroup,
  listCommunityGroups,
} from '@/services/communityGroupService';
import { listBlockedUids } from '@/services/communityProfileService';
import type { CommunityGroup } from '@/types/community';

export default function CommunityGroupsScreen() {
  const router = useRouter();
  const [groups, setGroups] = useState<CommunityGroup[]>([]);
  const [blockedUids, setBlockedUids] = useState<Set<string>>(new Set());
  const [query, setQuery] = useState('');
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const [createVisible, setCreateVisible] = useState(false);
  const [nameDraft, setNameDraft] = useState('');
  const [descDraft, setDescDraft] = useState('');
  const [categoryDraft, setCategoryDraft] = useState<string>(
    COMMUNITY_GROUP_CATEGORIES[0]
  );
  const [creating, setCreating] = useState(false);

  const loadGroups = useCallback(async (isRefresh = false) => {
    if (isRefresh) setRefreshing(true);
    else setLoading(true);

    try {
      const [fetched, blocked] = await Promise.all([
        listCommunityGroups(),
        listBlockedUids(),
      ]);
      setGroups(fetched);
      setBlockedUids(blocked);
    } catch (error) {
      Alert.alert(
        'Unable to Load Groups',
        error instanceof Error ? error.message : 'Please try again.'
      );
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      loadGroups(false);
    }, [loadGroups])
  );

  const filtered = useMemo(
    () => filterCommunityGroups(groups, query, blockedUids),
    [groups, query, blockedUids]
  );

  const handleCreateGroup = async () => {
    setCreating(true);
    try {
      const created = await createCommunityGroup({
        name: nameDraft,
        description: descDraft,
        category: categoryDraft,
      });
      setGroups((prev) => [created, ...prev]);
      setCreateVisible(false);
      setNameDraft('');
      setDescDraft('');
    } catch (error) {
      Alert.alert(
        'Cannot Create Group',
        error instanceof Error ? error.message : 'Please check your inputs.'
      );
    } finally {
      setCreating(false);
    }
  };

  const handleToggleJoin = async (group: CommunityGroup) => {
    try {
      if (group.isMember) {
        await leaveCommunityGroup(group.id);
        setGroups((prev) =>
          prev.map((g) =>
            g.id === group.id
              ? {
                  ...g,
                  isMember: false,
                  memberCount: Math.max(0, g.memberCount - 1),
                }
              : g
          )
        );
      } else {
        await joinCommunityGroup(group.id);
        setGroups((prev) =>
          prev.map((g) =>
            g.id === group.id
              ? { ...g, isMember: true, memberCount: g.memberCount + 1 }
              : g
          )
        );
      }
    } catch (error) {
      Alert.alert(
        'Group Action Failed',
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
        <Text style={styles.topTitle}>Community Groups</Text>
        <AppButton
          title="New Group"
          iconName="add-outline"
          compact
          onPress={() => setCreateVisible(true)}
        />
      </View>

      <View style={styles.searchWrap}>
        <View style={styles.searchBar}>
          <Ionicons name="search-outline" size={18} color={Palette.mutedText} />
          <TextInput
            value={query}
            onChangeText={setQuery}
            placeholder="Search Dog Owners, Cat Lovers, Training..."
            placeholderTextColor={Palette.mutedText}
            style={styles.searchInput}
          />
          {query ? (
            <Pressable onPress={() => setQuery('')} hitSlop={8}>
              <Ionicons name="close-circle" size={18} color={Palette.mutedText} />
            </Pressable>
          ) : null}
        </View>
      </View>

      {loading ? (
        <View style={styles.centerBox}>
          <ActivityIndicator size="large" color={Palette.primary} />
        </View>
      ) : filtered.length === 0 ? (
        <View style={styles.padded}>
          <EmptyState
            iconName="people-outline"
            title={
              groups.length === 0
                ? 'No Public Groups Created Yet'
                : 'No Matching Groups'
            }
            description={
              groups.length === 0
                ? 'Create a genuine pet community group (e.g., Dog Owners, Cat Lovers, Puppy Training, or Local Pet Communities) to connect with members.'
                : 'Try searching another topic or clear your search filter.'
            }
            actionLabel="Create Group"
            onAction={() => setCreateVisible(true)}
          />
        </View>
      ) : (
        <ScrollView
          contentContainerStyle={styles.scrollContent}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={() => loadGroups(true)}
              tintColor={Palette.primary}
            />
          }
        >
          {filtered.map((group) => (
            <Pressable
              key={group.id}
              onPress={() =>
                router.push({
                  pathname: '/community/groups/[id]',
                  params: { id: group.id },
                })
              }
              style={styles.card}
            >
              <View style={styles.cardTop}>
                <View style={{ flex: 1, gap: 4 }}>
                  <Badge label={group.category} tone="info" />
                  <Text style={styles.groupName}>{group.name}</Text>
                </View>
                <AppButton
                  title={group.isMember ? 'Joined' : 'Join'}
                  variant={group.isMember ? 'outline' : 'primary'}
                  compact
                  onPress={() => handleToggleJoin(group)}
                />
              </View>
              <Text style={styles.groupDesc} numberOfLines={2}>
                {group.description}
              </Text>
              <View style={styles.metaRow}>
                <Text style={styles.metaText}>
                  {group.memberCount}{' '}
                  {group.memberCount === 1 ? 'member' : 'members'} •{' '}
                  {group.postCount}{' '}
                  {group.postCount === 1 ? 'post' : 'posts'}
                </Text>
              </View>
            </Pressable>
          ))}
        </ScrollView>
      )}

      {/* Create Group Modal */}
      <Modal
        visible={createVisible}
        transparent
        animationType="fade"
        onRequestClose={() => setCreateVisible(false)}
      >
        <View style={styles.modalBackdrop}>
          <View style={styles.modalCard}>
            <Text style={styles.modalTitle}>Create Public Group</Text>
            <Text style={styles.modalSub}>Topic Category</Text>
            <View style={styles.topicWrap}>
              {COMMUNITY_GROUP_CATEGORIES.map((topic) => {
                const active = categoryDraft === topic;
                return (
                  <Pressable
                    key={topic}
                    onPress={() => {
                      setCategoryDraft(topic);
                      if (!nameDraft.trim()) setNameDraft(topic);
                    }}
                    style={[
                      styles.topicChip,
                      active && styles.topicChipActive,
                    ]}
                  >
                    <Text
                      style={[
                        styles.topicText,
                        active && styles.topicTextActive,
                      ]}
                    >
                      {topic}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
            <TextInput
              value={nameDraft}
              onChangeText={setNameDraft}
              placeholder="Group Name (e.g. Mumbai Dog Parents)"
              maxLength={60}
              style={styles.input}
            />
            <TextInput
              value={descDraft}
              onChangeText={setDescDraft}
              placeholder="Describe what members discuss in this group..."
              multiline
              maxLength={400}
              style={[styles.input, { minHeight: 86, textAlignVertical: 'top' }]}
            />
            <View style={styles.modalBtnRow}>
              <AppButton
                title="Cancel"
                variant="outline"
                compact
                onPress={() => setCreateVisible(false)}
                style={{ flex: 1 }}
              />
              <AppButton
                title={creating ? 'Creating...' : 'Create Group'}
                compact
                loading={creating}
                onPress={handleCreateGroup}
                style={{ flex: 1 }}
              />
            </View>
          </View>
        </View>
      </Modal>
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
  searchWrap: { paddingHorizontal: Spacing.xl, marginBottom: Spacing.md },
  searchBar: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: Palette.white,
    borderRadius: Radius.md,
    borderWidth: 1,
    borderColor: Palette.border,
    paddingHorizontal: Spacing.md,
    height: 44,
    gap: Spacing.sm,
  },
  searchInput: { flex: 1, ...Typography.body, color: Palette.charcoal },
  centerBox: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  padded: { padding: Spacing.xl },
  scrollContent: {
    paddingHorizontal: Spacing.xl,
    paddingBottom: Spacing.xxxl,
    gap: Spacing.md,
  },
  card: {
    backgroundColor: Palette.white,
    borderRadius: Radius.lg,
    borderWidth: 1,
    borderColor: Palette.border,
    padding: Spacing.lg,
    gap: Spacing.sm,
    ...Shadows.card,
  },
  cardTop: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: Spacing.sm,
  },
  groupName: { ...Typography.cardTitle, color: Palette.charcoal },
  groupDesc: { ...Typography.body, color: Palette.secondaryText },
  metaRow: {
    paddingTop: Spacing.xs,
    borderTopWidth: 1,
    borderTopColor: Palette.border,
  },
  metaText: { ...Typography.caption, color: Palette.mutedText },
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
  modalTitle: { ...Typography.sectionTitle, color: Palette.charcoal },
  modalSub: { ...Typography.caption, color: Palette.mutedText, fontWeight: '700' },
  topicWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.xs + 2 },
  topicChip: {
    paddingHorizontal: Spacing.md,
    paddingVertical: 6,
    borderRadius: Radius.pill,
    borderWidth: 1,
    borderColor: Palette.borderStrong,
    backgroundColor: Palette.background,
  },
  topicChipActive: {
    backgroundColor: Palette.primary,
    borderColor: Palette.primary,
  },
  topicText: { ...Typography.caption, color: Palette.secondaryText, fontWeight: '600' },
  topicTextActive: { color: Palette.white },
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
  modalBtnRow: { flexDirection: 'row', gap: Spacing.sm },
});
