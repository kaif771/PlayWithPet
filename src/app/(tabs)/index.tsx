import { Ionicons } from '@expo/vector-icons';
import { useFocusEffect, useRouter } from 'expo-router';
import React, { useCallback, useState } from 'react';
import {
  Image,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { PetCard } from '@/components/cards/PetCard';
import { ReminderCard } from '@/components/cards/ReminderCard';
import { IconCircleButton } from '@/components/common/AppButton';
import { Badge } from '@/components/common/Badge';
import { UserAvatar } from '@/components/common/UserAvatar';
import { Palette, Pastels } from '@/constants/colors';
import { PET_BUNDLED_IMAGES } from '@/constants/petAssets';
import { Radius, Spacing, Typography } from '@/constants/spacing';
import { useApp } from '@/context/AppContext';
import { listAdoptionListingsPage } from '@/services/adoptionService';
import { formatRelativeTime } from '@/services/communityCore';
import { listCommunityPostsPage } from '@/services/communityFeedService';
import type { Reminder } from '@/types';
import type { AdoptionListing } from '@/types/adoption';
import type { FirestoreCommunityPost } from '@/types/community';

interface CategoryShowcaseItem {
  id: string;
  label: string;
  bg: string;
  image?: keyof typeof PET_BUNDLED_IMAGES;
  icon?: React.ComponentProps<typeof Ionicons>['name'];
  tint: string;
  onPress: () => void;
}

export default function HomeDashboardScreen() {
  const router = useRouter();
  const {
    user,
    firebaseUser,
    pets,
    vaccinations,
    reminders,
    toggleReminderCompleted,
  } = useApp();

  const [searchQuery, setSearchQuery] = useState('');
  const [recentPosts, setRecentPosts] = useState<FirestoreCommunityPost[]>([]);
  const [recentAdoptions, setRecentAdoptions] = useState<AdoptionListing[]>([]);

  useFocusEffect(
    useCallback(() => {
      if (!firebaseUser?.uid) return;
      let active = true;
      Promise.all([
        listCommunityPostsPage({ pageSize: 5 }).catch(() => null),
        listAdoptionListingsPage({ pageSize: 5 }).catch(() => null),
      ]).then(([postPage, adoptPage]) => {
        if (!active) return;
        if (postPage) setRecentPosts(postPage.items);
        if (adoptPage) {
          setRecentAdoptions(
            adoptPage.items.filter((item) => item.status === 'AVAILABLE')
          );
        }
      });
      return () => {
        active = false;
      };
    }, [firebaseUser?.uid])
  );

  const featuredPet = pets.find((p) => !p.isDemo) ?? null;

  const pendingReminderCount = reminders.filter((r) => !r.completed).length;
  const firstName =
    (user?.fullName ?? 'Pet Parent').trim().split(/\s+/)[0] || 'Friend';

  const categoryCards: CategoryShowcaseItem[] = [
    {
      id: 'dogs',
      label: 'Dogs',
      bg: Pastels.lavender,
      image: 'dog',
      tint: '#572CC0',
      onPress: () => router.push('/adoption'),
    },
    {
      id: 'cats',
      label: 'Cats',
      bg: Pastels.softPink,
      image: 'cat',
      tint: '#B2304F',
      onPress: () => router.push('/adoption'),
    },
    {
      id: 'small-pets',
      label: 'Small Pets',
      bg: Pastels.mintGreen,
      image: 'smallPets',
      tint: '#246A28',
      onPress: () => router.push('/adoption'),
    },
    {
      id: 'services',
      label: 'Vet Care',
      bg: Pastels.skyBlue,
      icon: 'medkit-outline',
      tint: '#1E52C7',
      onPress: () => router.push('/(tabs)/services'),
    },
    {
      id: 'lost-found',
      label: 'Lost & Found',
      bg: Pastels.peach,
      icon: 'megaphone-outline',
      tint: '#B35318',
      onPress: () => router.push('/lost-found'),
    },
    {
      id: 'bookings',
      label: 'Bookings',
      bg: Pastels.lightCyan,
      icon: 'calendar-outline',
      tint: '#0D687E',
      onPress: () => router.push('/bookings'),
    },
  ];

  const handleSearchSubmit = () => {
    const q = searchQuery.trim();
    if (!q) {
      router.push('/(tabs)/services');
      return;
    }
    const lower = q.toLowerCase();
    if (lower.includes('adopt') || lower.includes('rescue')) {
      router.push('/adoption');
    } else if (lower.includes('lost') || lower.includes('found')) {
      router.push('/lost-found');
    } else if (
      lower.includes('vet') ||
      lower.includes('groom') ||
      lower.includes('service')
    ) {
      router.push('/(tabs)/services');
    } else {
      router.push('/(tabs)/community');
    }
  };

  const handleNotificationsPress = () => {
    router.push('/notifications');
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
        keyboardShouldPersistTaps="handled"
      >
        {/* Header */}
        <View style={styles.header}>
          <View style={styles.brandGroup}>
            <View style={styles.brandLogoCircle}>
              <Ionicons name="paw" size={18} color={Palette.white} />
            </View>
            <View style={styles.brandTextCol}>
              <Text style={styles.brandName}>PlayWithPet</Text>
              <Text style={styles.greeting} numberOfLines={1}>
                Hello, {firstName}
              </Text>
            </View>
          </View>

          <View style={styles.headerActions}>
            <IconCircleButton
              iconName="notifications-outline"
              onPress={handleNotificationsPress}
              accessibilityLabel="View notifications"
              badgeDot={pendingReminderCount > 0}
            />
            <Pressable
              onPress={() => router.push('/(tabs)/profile')}
              accessibilityRole="button"
              accessibilityLabel="Open profile"
              style={styles.avatarBtn}
            >
              <UserAvatar
                name={user?.fullName ?? 'Pet Parent'}
                photoURL={user?.photoURL}
                size={40}
              />
            </Pressable>
          </View>
        </View>

        {/* Search Bar */}
        <View style={styles.searchBar}>
          <Ionicons name="search-outline" size={18} color={Palette.mutedText} />
          <TextInput
            value={searchQuery}
            onChangeText={setSearchQuery}
            onSubmitEditing={handleSearchSubmit}
            returnKeyType="search"
            placeholder="Search vets, adoption, community..."
            placeholderTextColor={Palette.mutedText}
            style={styles.searchInput}
          />
          {searchQuery ? (
            <Pressable onPress={() => setSearchQuery('')} hitSlop={8}>
              <Ionicons name="close-circle" size={18} color={Palette.mutedText} />
            </Pressable>
          ) : (
            <Pressable
              onPress={handleSearchSubmit}
              hitSlop={8}
              accessibilityRole="button"
              accessibilityLabel="Explore pet services and filters"
              style={styles.searchGoBtn}
            >
              <Ionicons name="arrow-forward" size={16} color={Palette.white} />
            </Pressable>
          )}
        </View>

        {/* Primary Focus: My Pets */}
        <View style={styles.sectionHeader}>
          <Text style={styles.sectionTitle}>My Pets</Text>
          <Pressable onPress={() => router.push('/(tabs)/pets')} hitSlop={8}>
            <Text style={styles.seeAll}>
              {pets.length > 0 ? `See All (${pets.length})` : 'Manage'}
            </Text>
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
          <View style={styles.welcomeStrip}>
            <Image
              source={PET_BUNDLED_IMAGES.hero}
              style={styles.welcomePhoto}
              resizeMode="cover"
              accessibilityLabel="PlayWithPet companion photo"
            />
            <View style={styles.welcomeCol}>
              <Text style={styles.welcomeTitle}>Add your first pet</Text>
              <Text style={styles.welcomeCopy}>
                Track vaccines, vet visits, and care reminders offline.
              </Text>
              <Pressable
                onPress={() => router.push('/pet/add')}
                style={({ pressed }) => [
                  styles.welcomeAction,
                  pressed && styles.pressed,
                ]}
              >
                <Ionicons name="add" size={16} color={Palette.white} />
                <Text style={styles.welcomeActionText}>Add Pet</Text>
              </Pressable>
            </View>
          </View>
        )}

        {/* Compact Quick Actions Strip */}
        <View style={styles.quickStrip}>
          {[
            {
              id: 'add-pet',
              label: 'Add Pet',
              icon: 'add-circle-outline' as const,
              bg: Pastels.lavender,
              tint: '#572CC0',
              onPress: () => router.push('/pet/add'),
            },
            {
              id: 'services',
              label: 'Vets',
              icon: 'medkit-outline' as const,
              bg: Pastels.skyBlue,
              tint: '#1E52C7',
              onPress: () => router.push('/(tabs)/services'),
            },
            {
              id: 'adopt',
              label: 'Adopt',
              icon: 'heart-outline' as const,
              bg: Pastels.softPink,
              tint: '#B2304F',
              onPress: () => router.push('/adoption'),
            },
            {
              id: 'lost-found',
              label: 'Lost/Found',
              icon: 'megaphone-outline' as const,
              bg: Pastels.peach,
              tint: '#B35318',
              onPress: () => router.push('/lost-found'),
            },
          ].map((item) => (
            <Pressable
              key={item.id}
              onPress={item.onPress}
              accessibilityRole="button"
              style={({ pressed }) => [
                styles.quickActionItem,
                pressed && styles.pressed,
              ]}
            >
              <View style={[styles.quickIconSquare, { backgroundColor: item.bg }]}>
                <Ionicons name={item.icon} size={20} color={item.tint} />
              </View>
              <Text style={styles.quickActionLabel} numberOfLines={1}>
                {item.label}
              </Text>
            </Pressable>
          ))}
        </View>

        {/* Explore Categories */}
        <View style={[styles.sectionHeader, styles.sectionSpace]}>
          <Text style={styles.sectionTitle}>Explore</Text>
          <Pressable
            onPress={() => router.push('/(tabs)/services')}
            hitSlop={8}
          >
            <Text style={styles.seeAll}>All Services</Text>
          </Pressable>
        </View>

        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          style={styles.horizontalScroll}
          contentContainerStyle={styles.categoriesRow}
        >
          {categoryCards.map((cat) => (
            <Pressable
              key={cat.id}
              onPress={cat.onPress}
              accessibilityRole="button"
              style={({ pressed }) => [
                styles.categoryItem,
                pressed && styles.pressed,
              ]}
            >
              <View style={[styles.categoryCircle, { backgroundColor: cat.bg }]}>
                {cat.image ? (
                  <Image
                    source={PET_BUNDLED_IMAGES[cat.image]}
                    style={styles.categoryPhoto}
                    resizeMode="cover"
                  />
                ) : (
                  <Ionicons
                    name={cat.icon ?? 'paw'}
                    size={22}
                    color={cat.tint}
                  />
                )}
              </View>
              <Text style={styles.categoryLabel} numberOfLines={1}>
                {cat.label}
              </Text>
            </Pressable>
          ))}
        </ScrollView>

        {/* Upcoming Care & Reminders */}
        <View style={[styles.sectionHeader, styles.sectionSpace]}>
          <Text style={styles.sectionTitle}>Care Reminders</Text>
          {reminders.length > 0 ? (
            <Text style={styles.hintText}>Tap check to complete</Text>
          ) : (
            <Pressable onPress={() => router.push('/notifications')} hitSlop={8}>
              <Text style={styles.seeAll}>Alerts</Text>
            </Pressable>
          )}
        </View>

        {reminders.length === 0 ? (
          <View style={styles.flatEmptyRow}>
            <Ionicons
              name="checkmark-circle-outline"
              size={18}
              color={Palette.success}
            />
            <Text style={styles.flatEmptyText}>
              No due vaccinations, active medications, or upcoming vet appointments.
            </Text>
          </View>
        ) : (
          <View style={styles.stackGap}>
            {reminders.slice(0, 4).map((reminder) => (
              <View key={reminder.id} style={styles.reminderWrap}>
                <ReminderCard
                  reminder={reminder}
                  onToggle={() => toggleReminderCompleted(reminder.id)}
                />
                {reminder.routeTarget ? (
                  <Pressable
                    onPress={() => handleOpenReminderSource(reminder)}
                    hitSlop={6}
                    style={styles.openLink}
                  >
                    <Text style={styles.openLinkText}>
                      Open {reminder.petName}&apos;s {reminder.routeTarget}
                    </Text>
                    <Ionicons
                      name="arrow-forward"
                      size={12}
                      color={Palette.primaryDark}
                    />
                  </Pressable>
                ) : null}
              </View>
            ))}
          </View>
        )}

        {/* Horizontally Scrollable Community Highlights (Genuine Posts Only) */}
        <View style={[styles.sectionHeader, styles.sectionSpace]}>
          <Text style={styles.sectionTitle}>Community Highlights</Text>
          <Pressable
            onPress={() => router.push('/(tabs)/community')}
            hitSlop={8}
          >
            <Text style={styles.seeAll}>See All</Text>
          </Pressable>
        </View>

        {recentPosts.length === 0 ? (
          <Pressable
            onPress={() => router.push('/(tabs)/community')}
            style={({ pressed }) => [
              styles.listActionRow,
              pressed && styles.pressed,
            ]}
          >
            <View
              style={[
                styles.listActionIcon,
                { backgroundColor: Pastels.lightCyan },
              ]}
            >
              <Ionicons name="people-outline" size={18} color="#0D687E" />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={styles.listActionTitle}>Connect with pet parents</Text>
              <Text style={styles.listActionSub}>
                Share tips, join groups, or ask care questions.
              </Text>
            </View>
            <Ionicons name="chevron-forward" size={18} color={Palette.mutedText} />
          </Pressable>
        ) : (
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            style={styles.horizontalScroll}
            contentContainerStyle={styles.horizontalCardsRow}
          >
            {recentPosts.map((post) => (
              <Pressable
                key={post.id}
                onPress={() =>
                  router.push({
                    pathname: '/community/post/[id]',
                    params: { id: post.id },
                  })
                }
                style={({ pressed }) => [
                  styles.editorialStripCard,
                  pressed && styles.pressed,
                ]}
              >
                <View style={styles.highlightTop}>
                  <UserAvatar
                    name={post.authorName}
                    photoURL={post.authorPhotoURL}
                    size={30}
                  />
                  <View style={{ flex: 1 }}>
                    <Text style={styles.highlightAuthor} numberOfLines={1}>
                      {post.authorName}
                    </Text>
                    <Text style={styles.highlightTime}>
                      {formatRelativeTime(post.createdAt)}
                    </Text>
                  </View>
                </View>
                <Text style={styles.highlightBody} numberOfLines={3}>
                  {post.content}
                </Text>
                <Text style={styles.highlightStatText}>
                  {post.likeCount} likes • {post.commentCount} comments
                </Text>
              </Pressable>
            ))}
          </ScrollView>
        )}

        {/* Adoption & Lost/Found Highlight Strip */}
        <View style={[styles.sectionHeader, styles.sectionSpace]}>
          <Text style={styles.sectionTitle}>Adoption &amp; Pet Safety</Text>
          <Pressable onPress={() => router.push('/adoption')} hitSlop={8}>
            <Text style={styles.seeAll}>Explore</Text>
          </Pressable>
        </View>

        {recentAdoptions.length > 0 ? (
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            style={styles.horizontalScroll}
            contentContainerStyle={styles.horizontalCardsRow}
          >
            {recentAdoptions.map((listing) => (
              <Pressable
                key={listing.id}
                onPress={() =>
                  router.push({
                    pathname: '/adoption/[id]',
                    params: { id: listing.id },
                  })
                }
                style={({ pressed }) => [
                  styles.editorialStripCard,
                  pressed && styles.pressed,
                ]}
              >
                <Badge label={`${listing.species} • Adoption`} tone="primary" />
                <Text style={styles.highlightAuthor} numberOfLines={1}>
                  {listing.petName}
                </Text>
                <Text style={styles.highlightBody} numberOfLines={2}>
                  {listing.breed} • {listing.ageLabel} • {listing.areaLabel}
                </Text>
              </Pressable>
            ))}
          </ScrollView>
        ) : (
          <View style={styles.dividedListGroup}>
            <Pressable
              onPress={() => router.push('/adoption')}
              style={({ pressed }) => [
                styles.dividedRow,
                pressed && styles.pressed,
              ]}
            >
              <View
                style={[
                  styles.listActionIcon,
                  { backgroundColor: Pastels.softPink },
                ]}
              >
                <Ionicons name="heart-outline" size={18} color="#B2304F" />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={styles.listActionTitle}>Adopt a Pet</Text>
                <Text style={styles.listActionSub}>
                  Browse verified listings &amp; submit applications
                </Text>
              </View>
              <Ionicons name="chevron-forward" size={18} color={Palette.mutedText} />
            </Pressable>
            <View style={styles.hairlineDivider} />
            <Pressable
              onPress={() => router.push('/lost-found')}
              style={({ pressed }) => [
                styles.dividedRow,
                pressed && styles.pressed,
              ]}
            >
              <View
                style={[styles.listActionIcon, { backgroundColor: Pastels.peach }]}
              >
                <Ionicons name="megaphone-outline" size={18} color="#B35318" />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={styles.listActionTitle}>Lost &amp; Found Pets</Text>
                <Text style={styles.listActionSub}>
                  Report or help reunite pets nearby
                </Text>
              </View>
              <Ionicons name="chevron-forward" size={18} color={Palette.mutedText} />
            </Pressable>
          </View>
        )}
      </ScrollView>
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
    paddingTop: Spacing.sm,
    paddingBottom: Spacing.xxl,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: Spacing.md,
  },
  brandGroup: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm + 2,
    flex: 1,
  },
  brandLogoCircle: {
    width: 38,
    height: 38,
    borderRadius: 12,
    backgroundColor: Palette.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  brandTextCol: {
    flex: 1,
  },
  brandName: {
    ...Typography.sectionTitle,
    color: Palette.charcoal,
    fontWeight: '800',
  },
  greeting: {
    ...Typography.caption,
    color: Palette.mutedText,
  },
  headerActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
  },
  avatarBtn: {
    borderRadius: 21,
  },
  searchBar: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: Palette.white,
    borderRadius: Radius.md,
    borderWidth: 1,
    borderColor: Palette.border,
    paddingLeft: Spacing.md + 2,
    paddingRight: Spacing.sm,
    height: 46,
    gap: Spacing.sm,
    marginBottom: Spacing.lg,
  },
  searchInput: {
    flex: 1,
    ...Typography.body,
    color: Palette.charcoal,
  },
  searchGoBtn: {
    width: 32,
    height: 32,
    borderRadius: 9,
    backgroundColor: Palette.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  welcomeStrip: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: Palette.white,
    borderRadius: Radius.lg,
    borderWidth: 1,
    borderColor: Palette.border,
    padding: Spacing.md + 2,
    gap: Spacing.md,
  },
  welcomePhoto: {
    width: 82,
    height: 82,
    borderRadius: Radius.md,
  },
  welcomeCol: {
    flex: 1,
    gap: 4,
  },
  welcomeTitle: {
    ...Typography.cardTitle,
    fontSize: 16,
    color: Palette.charcoal,
  },
  welcomeCopy: {
    ...Typography.caption,
    color: Palette.mutedText,
  },
  welcomeAction: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    gap: 4,
    backgroundColor: Palette.primary,
    paddingHorizontal: Spacing.md,
    paddingVertical: 7,
    borderRadius: Radius.sm + 2,
    marginTop: 4,
  },
  welcomeActionText: {
    ...Typography.caption,
    fontWeight: '700',
    color: Palette.white,
  },
  quickStrip: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginTop: Spacing.lg,
    paddingVertical: Spacing.sm,
  },
  quickActionItem: {
    alignItems: 'center',
    flex: 1,
    gap: 6,
  },
  quickIconSquare: {
    width: 46,
    height: 46,
    borderRadius: Radius.md + 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  quickActionLabel: {
    ...Typography.caption,
    fontWeight: '600',
    color: Palette.charcoal,
    textAlign: 'center',
  },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: Spacing.sm + 2,
  },
  sectionSpace: {
    marginTop: Spacing.xl,
  },
  sectionTitle: {
    ...Typography.sectionTitle,
    color: Palette.charcoal,
  },
  seeAll: {
    ...Typography.caption,
    fontSize: 13,
    fontWeight: '700',
    color: Palette.primaryDark,
  },
  hintText: {
    ...Typography.caption,
    color: Palette.mutedText,
  },
  categoriesRow: {
    gap: Spacing.md,
    paddingBottom: Spacing.xs,
  },
  categoryItem: {
    alignItems: 'center',
    width: 68,
    gap: 6,
  },
  categoryCircle: {
    width: 56,
    height: 56,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  categoryPhoto: {
    width: 56,
    height: 56,
  },
  categoryLabel: {
    ...Typography.caption,
    color: Palette.charcoal,
    fontWeight: '600',
    textAlign: 'center',
  },
  flatEmptyRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    paddingVertical: Spacing.sm,
  },
  flatEmptyText: {
    ...Typography.body,
    color: Palette.mutedText,
    flex: 1,
  },
  stackGap: {
    gap: Spacing.sm,
  },
  reminderWrap: {
    gap: 4,
  },
  openLink: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingLeft: Spacing.xs,
  },
  openLinkText: {
    ...Typography.caption,
    color: Palette.primaryDark,
    fontWeight: '700',
  },
  horizontalScroll: {
    flexGrow: 0,
    flexShrink: 0,
  },
  horizontalCardsRow: {
    gap: Spacing.md,
    paddingRight: Spacing.md,
  },
  editorialStripCard: {
    width: 230,
    backgroundColor: Palette.white,
    borderRadius: Radius.md + 2,
    borderWidth: 1,
    borderColor: Palette.border,
    padding: Spacing.md + 2,
    gap: Spacing.sm,
  },
  highlightTop: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
  },
  highlightAuthor: {
    ...Typography.bodyMedium,
    color: Palette.charcoal,
  },
  highlightTime: {
    ...Typography.micro,
    color: Palette.mutedText,
  },
  highlightBody: {
    ...Typography.body,
    color: Palette.secondaryText,
  },
  highlightStatText: {
    ...Typography.caption,
    color: Palette.mutedText,
    fontWeight: '600',
  },
  listActionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: Palette.white,
    borderRadius: Radius.md + 2,
    borderWidth: 1,
    borderColor: Palette.border,
    padding: Spacing.md + 2,
    gap: Spacing.md,
  },
  listActionIcon: {
    width: 38,
    height: 38,
    borderRadius: Radius.sm + 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  listActionTitle: {
    ...Typography.bodyMedium,
    color: Palette.charcoal,
  },
  listActionSub: {
    ...Typography.caption,
    color: Palette.mutedText,
    marginTop: 1,
  },
  dividedListGroup: {
    backgroundColor: Palette.white,
    borderRadius: Radius.md + 2,
    borderWidth: 1,
    borderColor: Palette.border,
    overflow: 'hidden',
  },
  dividedRow: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: Spacing.md + 2,
    gap: Spacing.md,
  },
  hairlineDivider: {
    height: StyleSheet.hairlineWidth,
    backgroundColor: Palette.border,
    marginLeft: Spacing.md + 38 + Spacing.md,
  },
  pressed: {
    opacity: 0.85,
  },
});
