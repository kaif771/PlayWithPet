import { Ionicons } from '@expo/vector-icons';
import { useFocusEffect, useLocalSearchParams, useRouter } from 'expo-router';
import React, { useCallback, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { EmptyState } from '@/components/common/EmptyState';
import { UserAvatar } from '@/components/common/UserAvatar';
import { Palette } from '@/constants/colors';
import { Radius, Spacing, Typography } from '@/constants/spacing';
import { listFollowers, listFollowing } from '@/services/communityProfileService';
import type { UserFollowRelation } from '@/types/community';

export default function FollowsListScreen() {
  const router = useRouter();
  const params = useLocalSearchParams<{ uid?: string; tab?: string }>();
  const uid = typeof params.uid === 'string' ? params.uid : '';
  const [activeTab, setActiveTab] = useState<'followers' | 'following'>(
    params.tab === 'following' ? 'following' : 'followers'
  );

  const [followers, setFollowers] = useState<UserFollowRelation[]>([]);
  const [following, setFollowing] = useState<UserFollowRelation[]>([]);
  const [loading, setLoading] = useState(true);

  const loadLists = useCallback(async () => {
    if (!uid) {
      setLoading(false);
      return;
    }
    setLoading(true);
    try {
      const [flwrs, flwng] = await Promise.all([
        listFollowers(uid),
        listFollowing(uid),
      ]);
      setFollowers(flwrs);
      setFollowing(flwng);
    } catch (error) {
      Alert.alert(
        'Load Failed',
        error instanceof Error ? error.message : 'Unable to load connections.'
      );
    } finally {
      setLoading(false);
    }
  }, [uid]);

  useFocusEffect(
    useCallback(() => {
      loadLists();
    }, [loadLists])
  );

  const displayed = activeTab === 'followers' ? followers : following;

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
        <Text style={styles.topTitle}>Connections</Text>
      </View>

      <View style={styles.tabBar}>
        <Pressable
          onPress={() => setActiveTab('followers')}
          style={[styles.tabBtn, activeTab === 'followers' && styles.tabBtnActive]}
        >
          <Text
            style={[
              styles.tabText,
              activeTab === 'followers' && styles.tabTextActive,
            ]}
          >
            Followers ({followers.length})
          </Text>
        </Pressable>
        <Pressable
          onPress={() => setActiveTab('following')}
          style={[styles.tabBtn, activeTab === 'following' && styles.tabBtnActive]}
        >
          <Text
            style={[
              styles.tabText,
              activeTab === 'following' && styles.tabTextActive,
            ]}
          >
            Following ({following.length})
          </Text>
        </Pressable>
      </View>

      {loading ? (
        <View style={styles.centerBox}>
          <ActivityIndicator size="large" color={Palette.primary} />
        </View>
      ) : displayed.length === 0 ? (
        <View style={styles.padded}>
          <EmptyState
            iconName="people-outline"
            title={
              activeTab === 'followers'
                ? 'No Followers Yet'
                : 'Not Following Anyone Yet'
            }
            description="Connections with other PlayWithPet members will appear here."
          />
        </View>
      ) : (
        <ScrollView contentContainerStyle={styles.scrollContent}>
          {displayed.map((rel) => {
            const personUid =
              activeTab === 'followers' ? rel.followerUid : rel.followingUid;
            const personName =
              activeTab === 'followers' ? rel.followerName : rel.followingName;
            const personPhoto =
              activeTab === 'followers'
                ? rel.followerPhotoURL
                : rel.followingPhotoURL;
            return (
              <Pressable
                key={rel.id}
                onPress={() =>
                  router.push({
                    pathname: '/community/user/[uid]',
                    params: { uid: personUid },
                  })
                }
                style={styles.userRow}
              >
                <UserAvatar
                  name={personName}
                  photoURL={personPhoto}
                  size={42}
                />
                <Text style={styles.userName}>{personName}</Text>
                <Ionicons
                  name="chevron-forward"
                  size={18}
                  color={Palette.mutedText}
                />
              </Pressable>
            );
          })}
        </ScrollView>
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
  tabBar: {
    flexDirection: 'row',
    marginHorizontal: Spacing.xl,
    marginBottom: Spacing.md,
    backgroundColor: Palette.white,
    borderRadius: Radius.md,
    borderWidth: 1,
    borderColor: Palette.border,
    padding: 4,
    gap: 4,
  },
  tabBtn: {
    flex: 1,
    minHeight: 38,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: Radius.sm,
  },
  tabBtnActive: { backgroundColor: Palette.primary },
  tabText: {
    ...Typography.caption,
    fontWeight: '700',
    color: Palette.secondaryText,
  },
  tabTextActive: { color: Palette.white },
  centerBox: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  padded: { padding: Spacing.xl },
  scrollContent: {
    paddingHorizontal: Spacing.xl,
    paddingBottom: Spacing.xxxl,
    gap: Spacing.sm,
  },
  userRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
    backgroundColor: Palette.white,
    borderRadius: Radius.lg,
    borderWidth: 1,
    borderColor: Palette.border,
    padding: Spacing.md + 2,
  },
  userName: { ...Typography.bodyMedium, color: Palette.charcoal, flex: 1 },
});
