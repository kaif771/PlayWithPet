import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import React, { useState } from 'react';
import {
  Alert,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { PetCard } from '@/components/cards/PetCard';
import { PostCard } from '@/components/cards/PostCard';
import { ReminderCard } from '@/components/cards/ReminderCard';
import { ServiceCard } from '@/components/cards/ServiceCard';
import { EmptyState } from '@/components/common/EmptyState';
import { UserAvatar } from '@/components/common/UserAvatar';
import { CommentsModal } from '@/components/modals/CommentsModal';
import { ServiceDetailModal } from '@/components/modals/ServiceDetailModal';
import { Palette } from '@/constants/colors';
import { Radius, Shadows, Spacing, Typography } from '@/constants/spacing';
import { useApp } from '@/context/AppContext';
import { MOCK_SERVICES } from '@/data/mockServices';
import { CommunityPost, Reminder, ServiceItem } from '@/types';

interface QuickActionItem {
  id: string;
  label: string;
  icon: React.ComponentProps<typeof Ionicons>['name'];
  bg: string;
  color: string;
  onPress: () => void;
}

export default function HomeDashboardScreen() {
  const router = useRouter();
  const {
    user,
    pets,
    vaccinations,
    posts,
    reminders,
    toggleLikePost,
    addComment,
    toggleReminderCompleted,
  } = useApp();

  const [selectedService, setSelectedService] = useState<ServiceItem | null>(
    null
  );
  const [activeCommentPostId, setActiveCommentPostId] = useState<string | null>(
    null
  );

  const featuredPet =
    pets.find((p) => !p.isDemo) ??
    pets.find((p) => p.id === 'pet-bruno-demo') ??
    pets[0] ??
    null;

  const pendingReminderCount = reminders.filter((r) => !r.completed).length;
  const previewPosts = posts.slice(0, 2);
  const previewServices = MOCK_SERVICES.slice(0, 2);
  const activeCommentPost: CommunityPost | null =
    posts.find((p) => p.id === activeCommentPostId) ?? null;

  const quickActions: QuickActionItem[] = [
    {
      id: 'add-pet',
      label: 'Add Pet',
      icon: 'add-circle-outline',
      bg: Palette.primarySoft,
      color: Palette.primary,
      onPress: () => router.push('/pet/add'),
    },
    {
      id: 'health-records',
      label: 'Health Records',
      icon: 'document-text-outline',
      bg: Palette.successSoft,
      color: Palette.success,
      onPress: () => {
        if (featuredPet) {
          router.push({
            pathname: '/pet/[id]/health-records',
            params: { id: featuredPet.id },
          });
        } else {
          router.push('/(tabs)/pets');
        }
      },
    },
    {
      id: 'find-services',
      label: 'Find Services',
      icon: 'search-outline',
      bg: Palette.infoSoft,
      color: Palette.info,
      onPress: () => router.push('/(tabs)/services'),
    },
    {
      id: 'community',
      label: 'Community',
      icon: 'chatbubbles-outline',
      bg: Palette.accentSoft,
      color: '#D97724',
      onPress: () => router.push('/(tabs)/community'),
    },
  ];

  const handleNotificationsPress = () => {
    Alert.alert(
      'Upcoming Care Activities',
      pendingReminderCount > 0
        ? `You have ${pendingReminderCount} upcoming or active care item${
            pendingReminderCount === 1 ? '' : 's'
          } across your saved pets.`
        : 'All upcoming vaccinations, medications, and appointments are clear!'
    );
  };

  const handleOpenReminderSource = (reminder: Reminder) => {
    if (!reminder.routeTarget) {
      toggleReminderCompleted(reminder.id);
      return;
    }
    const pathnameMap = {
      vaccinations: '/pet/[id]/vaccinations',
      appointments: '/pet/[id]/appointments',
      medications: '/pet/[id]/medications',
    } as const;
    router.push({
      pathname: pathnameMap[reminder.routeTarget],
      params: { id: reminder.petId },
    });
  };

  return (
    <SafeAreaView style={styles.safeArea} edges={['top']}>
      <ScrollView
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        {/* Header */}
        <View style={styles.header}>
          <View style={styles.headerLeft}>
            <UserAvatar
              name={user?.fullName ?? 'Pet Parent'}
              photoURL={user?.photoURL}
              size={46}
            />
            <View style={styles.greetingCol}>
              <Text style={styles.greeting}>Good morning!</Text>
              <Text style={styles.userName} numberOfLines={1}>
                {user?.fullName ?? 'Pet Parent'}
              </Text>
            </View>
          </View>

          <Pressable
            onPress={handleNotificationsPress}
            accessibilityRole="button"
            accessibilityLabel="View notifications"
            style={({ pressed }) => [
              styles.notifButton,
              pressed && styles.pressed,
            ]}
          >
            <Ionicons
              name="notifications-outline"
              size={22}
              color={Palette.charcoal}
            />
            {pendingReminderCount > 0 ? <View style={styles.notifDot} /> : null}
          </Pressable>
        </View>

        {/* Pet Summary */}
        <View style={styles.sectionHeader}>
          <Text style={styles.sectionTitle}>Pet Summary</Text>
          <Pressable onPress={() => router.push('/(tabs)/pets')} hitSlop={8}>
            <Text style={styles.sectionAction}>All Pets ({pets.length})</Text>
          </Pressable>
        </View>

        {featuredPet ? (
          <PetCard
            pet={featuredPet}
            variant="featured"
            vaccineCount={
              vaccinations.filter((v) => v.petId === featuredPet.id).length
            }
            onPress={() =>
              router.push({
                pathname: '/pet/[id]',
                params: { id: featuredPet.id },
              })
            }
          />
        ) : (
          <EmptyState
            iconName="paw-outline"
            title="No pets added yet"
            description="Add your pet's profile to track vaccinations, medications, vet visits, and health records."
            actionLabel="Add Pet"
            onAction={() => router.push('/pet/add')}
          />
        )}

        {/* Quick Actions */}
        <Text style={[styles.sectionTitle, styles.sectionTitleSpacing]}>
          Quick Actions
        </Text>
        <View style={styles.quickGrid}>
          {quickActions.map((item) => (
            <Pressable
              key={item.id}
              onPress={item.onPress}
              accessibilityRole="button"
              accessibilityLabel={item.label}
              style={({ pressed }) => [
                styles.quickCard,
                pressed && styles.pressed,
              ]}
            >
              <View style={[styles.quickIcon, { backgroundColor: item.bg }]}>
                <Ionicons name={item.icon} size={22} color={item.color} />
              </View>
              <Text style={styles.quickLabel} numberOfLines={2}>
                {item.label}
              </Text>
            </Pressable>
          ))}
        </View>

        {/* Upcoming Reminders & Health Activities */}
        <View style={[styles.sectionHeader, styles.sectionTitleSpacing]}>
          <Text style={styles.sectionTitle}>Upcoming Care & Reminders</Text>
          <Text style={styles.sectionHint}>Tap check to toggle</Text>
        </View>
        {reminders.length === 0 ? (
          <View style={styles.emptyRemindersBox}>
            <Text style={styles.emptyRemindersText}>
              No due vaccinations, active medications, or upcoming appointments yet.
            </Text>
          </View>
        ) : (
          <View style={styles.stackGap}>
            {reminders.slice(0, 5).map((reminder) => (
              <View key={reminder.id} style={styles.reminderWrap}>
                <ReminderCard
                  reminder={reminder}
                  onToggle={() => toggleReminderCompleted(reminder.id)}
                />
                {reminder.routeTarget ? (
                  <Pressable
                    onPress={() => handleOpenReminderSource(reminder)}
                    hitSlop={6}
                    style={styles.openTrackerLink}
                  >
                    <Text style={styles.openTrackerText}>
                      Open {reminder.petName}&apos;s {reminder.routeTarget}
                    </Text>
                    <Ionicons
                      name="arrow-forward"
                      size={12}
                      color={Palette.primary}
                    />
                  </Pressable>
                ) : null}
              </View>
            ))}
          </View>
        )}

        {/* Community Preview */}
        <View style={[styles.sectionHeader, styles.sectionTitleSpacing]}>
          <Text style={styles.sectionTitle}>Community Preview</Text>
          <Pressable
            onPress={() => router.push('/(tabs)/community')}
            hitSlop={8}
          >
            <Text style={styles.sectionAction}>View All</Text>
          </Pressable>
        </View>
        <View style={styles.stackGap}>
          {previewPosts.map((post) => (
            <PostCard
              key={post.id}
              post={post}
              compact
              onToggleLike={() => toggleLikePost(post.id)}
              onOpenComments={() => setActiveCommentPostId(post.id)}
            />
          ))}
        </View>

        {/* Sample Services Preview */}
        <View style={[styles.sectionHeader, styles.sectionTitleSpacing]}>
          <View>
            <Text style={styles.sectionTitle}>Care Services Preview</Text>
            <Text style={styles.sampleCaption}>
              Illustrative sample listings (not live location availability)
            </Text>
          </View>
          <Pressable
            onPress={() => router.push('/(tabs)/services')}
            hitSlop={8}
          >
            <Text style={styles.sectionAction}>Explore</Text>
          </Pressable>
        </View>
        <View style={styles.stackGap}>
          {previewServices.map((service) => (
            <ServiceCard
              key={service.id}
              service={service}
              compact
              onPress={() => setSelectedService(service)}
            />
          ))}
        </View>
      </ScrollView>

      <ServiceDetailModal
        service={selectedService}
        onClose={() => setSelectedService(null)}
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
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: Spacing.xl,
  },
  headerLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
    marginRight: Spacing.md,
  },
  greetingCol: {
    marginLeft: Spacing.md,
    flex: 1,
  },
  greeting: {
    ...Typography.caption,
    color: Palette.mutedText,
    fontWeight: '600',
  },
  userName: {
    ...Typography.screenTitle,
    fontSize: 21,
    lineHeight: 26,
    color: Palette.charcoal,
  },
  notifButton: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: Palette.white,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: Palette.border,
    position: 'relative',
    ...Shadows.subtle,
  },
  notifDot: {
    position: 'absolute',
    top: 10,
    right: 11,
    width: 9,
    height: 9,
    borderRadius: 4.5,
    backgroundColor: Palette.primary,
    borderWidth: 1.5,
    borderColor: Palette.white,
  },
  pressed: {
    opacity: 0.88,
  },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: Spacing.md,
    gap: Spacing.sm,
  },
  sectionTitleSpacing: {
    marginTop: Spacing.xxl,
    marginBottom: Spacing.md,
  },
  sectionTitle: {
    ...Typography.sectionTitle,
    color: Palette.charcoal,
  },
  sectionAction: {
    ...Typography.caption,
    fontSize: 13,
    fontWeight: '700',
    color: Palette.primary,
  },
  sectionHint: {
    ...Typography.caption,
    color: Palette.mutedText,
  },
  sampleCaption: {
    ...Typography.micro,
    color: Palette.mutedText,
    marginTop: 2,
  },
  quickGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Spacing.md,
  },
  quickCard: {
    width: '47.8%',
    backgroundColor: Palette.white,
    borderRadius: Radius.lg,
    padding: Spacing.md + 2,
    borderWidth: 1,
    borderColor: Palette.border,
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm + 2,
    ...Shadows.subtle,
  },
  quickIcon: {
    width: 40,
    height: 40,
    borderRadius: Radius.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
  quickLabel: {
    ...Typography.bodyMedium,
    fontSize: 13,
    color: Palette.charcoal,
    flex: 1,
  },
  stackGap: {
    gap: Spacing.md,
  },
  reminderWrap: {
    gap: 4,
  },
  openTrackerLink: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-end',
    gap: 4,
    paddingHorizontal: Spacing.xs,
  },
  openTrackerText: {
    ...Typography.micro,
    color: Palette.primary,
  },
  emptyRemindersBox: {
    backgroundColor: Palette.white,
    borderRadius: Radius.md,
    padding: Spacing.lg,
    borderWidth: 1,
    borderColor: Palette.border,
  },
  emptyRemindersText: {
    ...Typography.body,
    color: Palette.mutedText,
    textAlign: 'center',
  },
});
