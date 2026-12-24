import { Ionicons } from '@expo/vector-icons';
import { useFocusEffect, useRouter } from 'expo-router';
import React, { useCallback, useState } from 'react';
import {
  Alert,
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
import { EmptyState } from '@/components/common/EmptyState';
import { UserAvatar } from '@/components/common/UserAvatar';
import { Palette, Pastels } from '@/constants/colors';
import { PET_BUNDLED_IMAGES } from '@/constants/petAssets';
import { Radius, Shadows, Spacing, Typography } from '@/constants/spacing';
import { useApp } from '@/context/AppContext';
import { listAdoptionListingsPage } from '@/services/adoptionService';
import { formatRelativeTime } from '@/services/communityCore';
import { listCommunityPostsPage } from '@/services/communityFeedService';
import type { AdoptionListing } from '@/types/adoption';
import type { FirestoreCommunityPost } from '@/types/community';
import type { Reminder } from '@/types';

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

  const featuredPet =
    pets.find((p) => !p.isDemo) ??
    pets.find((p) => p.id === 'pet-bruno-demo') ??
    pets[0] ??
    null;

  const pendingReminderCount = reminders.filter((r) => !r.completed).length;
  const firstName =
    (user?.fullName ?? 'Pet Parent').trim().split(/\s+/)[0] || 'Friend';

  const categoryCards: CategoryShowcaseItem[] = [
    {
      id: 'dogs',
      label: 'Dogs',
      bg: Pastels.lavender,
      image: 'dog',
      tint: '#5B2DC6',
      onPress: () => router.push('/adoption'),
    },
    {
      id: 'cats',
      label: 'Cats',
      bg: Pastels.softPink,
      image: 'cat',
      tint: '#B83353',
      onPress: () => router.push('/adoption'),
    },
    {
      id: 'small-pets',
      label: 'Small Pets',
      bg: Pastels.mintGreen,
      image: 'smallPets',
      tint: '#256D29',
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
      tint: '#B9571B',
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
    } else if (lower.includes('vet') || lower.includes('groom') || lower.includes('service')) {
      router.push('/(tabs)/services');
    } else {
      router.push('/(tabs)/community');
    }
  };

  const handleNotificationsPress = () => {
    Alert.alert(
      'Upcoming Care Activities',
      pendingReminderCount > 0
        ? `You have ${pendingReminderCount} upcoming care reminder${
            pendingReminderCount === 1 ? '' : 's'
          } across your saved pets.`
        : 'All upcoming vaccinations, medications, and vet appointments are clear!',
      [
        { text: 'Close', style: 'cancel' },
        { text: 'Community Alerts', onPress: () => router.push('/community/notifications') },
        { text: 'Adoption Alerts', onPress: () => router.push('/adoption/notifications') },
      ]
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
        keyboardShouldPersistTaps="handled"
      >
        {/* Pawlio-inspired Top Header */}
        <View style={styles.header}>
          <View style={styles.brandGroup}>
            <View style={styles.brandLogoCircle}>
              <Ionicons name="paw" size={20} color={Palette.white} />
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
                size={42}
              />
            </Pressable>
          </View>
        </View>

        {/* Rounded White Search Bar + Orange Filter Button */}
        <View style={styles.searchRow}>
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
            ) : null}
          </View>

          <Pressable
            onPress={handleSearchSubmit}
            accessibilityRole="button"
            accessibilityLabel="Explore pet services and filters"
            style={({ pressed }) => [
              styles.orangeFilterBtn,
              pressed && styles.pressed,
            ]}
          >
            <Ionicons name="options-outline" size={20} color={Palette.white} />
          </Pressable>
        </View>

        {/* Signature Golden Orange Promotional Hero Banner */}
        <View style={styles.heroBanner}>
          <Ionicons
            name="paw"
            size={64}
            color="rgba(255,255,255,0.14)"
            style={styles.bgPawTopLeft}
          />
          <Ionicons
            name="paw"
            size={42}
            color="rgba(255,255,255,0.14)"
            style={styles.bgPawBottom}
          />

          <View style={styles.heroTextCol}>
            <View style={styles.heroTag}>
              <Text style={styles.heroTagText}>All-in-One Pet Hub</Text>
            </View>
            <Text style={styles.heroHeadline}>
              Care, Friends & Trusted Local Help
            </Text>
            <Text style={styles.heroCopy}>
              Track vaccines offline, explore local vets, adopt safely & connect with pet parents.
            </Text>
            <Pressable
              onPress={() =>
                featuredPet
                  ? router.push({
                      pathname: '/pet/[id]',
                      params: { id: featuredPet.id },
                    })
                  : router.push('/pet/add')
              }
              style={({ pressed }) => [
                styles.heroCta,
                pressed && styles.pressed,
              ]}
            >
              <Text style={styles.heroCtaText}>
                {featuredPet ? `View ${featuredPet.name}` : 'Add Your Pet'}
              </Text>
              <Ionicons
                name="arrow-forward"
                size={15}
                color={Palette.charcoal}
              />
            </Pressable>
          </View>

          <Image
            source={PET_BUNDLED_IMAGES.hero}
            style={styles.heroImage}
            resizeMode="cover"
            accessibilityLabel="Friendly puppy and kitten"
          />
        </View>

        {/* Horizontal Categories */}
        <View style={styles.sectionHeader}>
          <Text style={styles.sectionTitle}>Explore Categories</Text>
          <Pressable
            onPress={() => router.push('/(tabs)/services')}
            hitSlop={8}
          >
            <Text style={styles.seeAll}>See All</Text>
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
                    size={26}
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

        {/* My Pets Summary */}
        <View style={styles.sectionHeader}>
          <Text style={styles.sectionTitle}>My Pets</Text>
          <Pressable onPress={() => router.push('/(tabs)/pets')} hitSlop={8}>
            <Text style={styles.seeAll}>
              See All ({pets.length})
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
          <EmptyState
            iconName="paw-outline"
            title="Add Your First Pet"
            description="Store pet details, vaccination logs, medications, and reminders offline in SQLite."
            actionLabel="Add Pet"
            onAction={() => router.push('/pet/add')}
          />
        )}

        {/* Quick Care & Discovery Strip */}
        <View style={[styles.sectionHeader, styles.sectionSpace]}>
          <Text style={styles.sectionTitle}>Quick Actions</Text>
        </View>
        <View style={styles.quickGrid}>
          {[
            {
              id: 'add-pet',
              label: 'Add Pet',
              icon: 'add-circle-outline' as const,
              bg: Pastels.lavender,
              tint: '#5B2DC6',
              onPress: () => router.push('/pet/add'),
            },
            {
              id: 'services',
              label: 'Local Vets',
              icon: 'medkit-outline' as const,
              bg: Pastels.skyBlue,
              tint: '#1E52C7',
              onPress: () => router.push('/(tabs)/services'),
            },
            {
              id: 'adopt',
              label: 'Adopt Pets',
              icon: 'heart-outline' as const,
              bg: Pastels.softPink,
              tint: '#B83353',
              onPress: () => router.push('/adoption'),
            },
            {
              id: 'lost-found',
              label: 'Lost & Found',
              icon: 'megaphone-outline' as const,
              bg: Pastels.peach,
              tint: '#B9571B',
              onPress: () => router.push('/lost-found'),
            },
          ].map((item) => (
            <Pressable
              key={item.id}
              onPress={item.onPress}
              accessibilityRole="button"
              style={({ pressed }) => [
                styles.quickPillCard,
                { backgroundColor: item.bg },
                pressed && styles.pressed,
              ]}
            >
              <View style={styles.quickIconCircle}>
                <Ionicons name={item.icon} size={20} color={item.tint} />
              </View>
              <Text style={styles.quickLabel} numberOfLines={1}>
                {item.label}
              </Text>
            </Pressable>
          ))}
        </View>

        {/* Upcoming Care & Reminders */}
        <View style={[styles.sectionHeader, styles.sectionSpace]}>
          <Text style={styles.sectionTitle}>Care Reminders</Text>
          <Text style={styles.hintText}>Tap check to complete</Text>
        </View>

        {reminders.length === 0 ? (
          <View style={styles.softNoticeCard}>
            <Ionicons
              name="checkmark-circle-outline"
              size={20}
              color={Palette.success}
            />
            <Text style={styles.softNoticeText}>
              No due vaccinations, active medications, or upcoming vet appointments right now.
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
              styles.pastelFeatureCard,
              { backgroundColor: Pastels.lightCyan },
              pressed && styles.pressed,
            ]}
          >
            <View style={{ flex: 1, gap: 4 }}>
              <Badge label="Live Community" tone="info" />
              <Text style={styles.pastelFeatureTitle}>
                Connect With Pet Parents Nearby
              </Text>
              <Text style={styles.pastelFeatureSub}>
                Share tips, join topic groups like Dog Owners or Cat Lovers, and ask care questions.
              </Text>
            </View>
            <Ionicons
              name="arrow-forward-circle"
              size={30}
              color={Palette.charcoal}
            />
          </Pressable>
        ) : (
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            style={styles.horizontalScroll}
            contentContainerStyle={styles.horizontalCardsRow}
          >
            {recentPosts.map((post, idx) => {
              const cardBg =
                idx % 3 === 0
                  ? Pastels.lavender
                  : idx % 3 === 1
                    ? Pastels.peach
                    : Pastels.mintGreen;
              return (
                <Pressable
                  key={post.id}
                  onPress={() =>
                    router.push({
                      pathname: '/community/post/[id]',
                      params: { id: post.id },
                    })
                  }
                  style={[styles.highlightCard, { backgroundColor: cardBg }]}
                >
                  <View style={styles.highlightTop}>
                    <UserAvatar
                      name={post.authorName}
                      photoURL={post.authorPhotoURL}
                      size={32}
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
                  <View style={styles.highlightStats}>
                    <Text style={styles.highlightStatText}>
                      {post.likeCount} likes • {post.commentCount} comments
                    </Text>
                  </View>
                </Pressable>
              );
            })}
          </ScrollView>
        )}

        {/* Adoption & Lost/Found Highlight Strip */}
        <View style={[styles.sectionHeader, styles.sectionSpace]}>
          <Text style={styles.sectionTitle}>Adoption & Pet Safety</Text>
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
            {recentAdoptions.map((listing, idx) => (
              <Pressable
                key={listing.id}
                onPress={() =>
                  router.push({
                    pathname: '/adoption/[id]',
                    params: { id: listing.id },
                  })
                }
                style={[
                  styles.highlightCard,
                  {
                    backgroundColor:
                      idx % 2 === 0 ? Pastels.softPink : Pastels.skyBlue,
                  },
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
          <View style={styles.twoTileRow}>
            <Pressable
              onPress={() => router.push('/adoption')}
              style={[styles.halfTile, { backgroundColor: Pastels.softPink }]}
            >
              <Ionicons name="heart" size={22} color="#B83353" />
              <Text style={styles.halfTileTitle}>Adopt a Pet</Text>
              <Text style={styles.halfTileSub}>Verified listings & applications</Text>
            </Pressable>
            <Pressable
              onPress={() => router.push('/lost-found')}
              style={[styles.halfTile, { backgroundColor: Pastels.peach }]}
            >
              <Ionicons name="megaphone" size={22} color="#B9571B" />
              <Text style={styles.halfTileTitle}>Lost & Found</Text>
              <Text style={styles.halfTileSub}>Report or help reunite pets</Text>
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
    paddingTop: Spacing.sm + 2,
    paddingBottom: Spacing.xxl,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: Spacing.lg,
  },
  brandGroup: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm + 2,
    flex: 1,
  },
  brandLogoCircle: {
    width: 42,
    height: 42,
    borderRadius: 21,
    backgroundColor: Palette.primary,
    alignItems: 'center',
    justifyContent: 'center',
    ...Shadows.subtle,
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
    borderWidth: 2,
    borderColor: Palette.white,
    ...Shadows.subtle,
  },
  searchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm + 2,
    marginBottom: Spacing.lg,
  },
  searchBar: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: Palette.white,
    borderRadius: Radius.pill,
    paddingHorizontal: Spacing.lg,
    height: 50,
    gap: Spacing.sm,
    ...Shadows.subtle,
  },
  searchInput: {
    flex: 1,
    ...Typography.body,
    color: Palette.charcoal,
  },
  orangeFilterBtn: {
    width: 50,
    height: 50,
    borderRadius: 25,
    backgroundColor: Palette.primary,
    alignItems: 'center',
    justifyContent: 'center',
    ...Shadows.card,
  },
  heroBanner: {
    backgroundColor: Palette.primary,
    borderRadius: Radius.xl,
    padding: Spacing.lg,
    flexDirection: 'row',
    alignItems: 'center',
    overflow: 'hidden',
    marginBottom: Spacing.xl,
    minHeight: 162,
    ...Shadows.card,
  },
  bgPawTopLeft: {
    position: 'absolute',
    top: -10,
    left: -10,
    transform: [{ rotate: '-20deg' }],
  },
  bgPawBottom: {
    position: 'absolute',
    bottom: -8,
    left: '40%',
    transform: [{ rotate: '18deg' }],
  },
  heroTextCol: {
    flex: 1,
    paddingRight: Spacing.sm,
    gap: 6,
    zIndex: 1,
  },
  heroTag: {
    alignSelf: 'flex-start',
    backgroundColor: 'rgba(255,255,255,0.22)',
    paddingHorizontal: 10,
    paddingVertical: 3,
    borderRadius: Radius.pill,
  },
  heroTagText: {
    ...Typography.micro,
    color: Palette.white,
  },
  heroHeadline: {
    ...Typography.sectionTitle,
    color: Palette.white,
    fontWeight: '800',
  },
  heroCopy: {
    ...Typography.caption,
    color: 'rgba(255,255,255,0.92)',
  },
  heroCta: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    gap: 6,
    backgroundColor: Palette.white,
    paddingHorizontal: Spacing.md + 2,
    paddingVertical: Spacing.sm,
    borderRadius: Radius.pill,
    marginTop: 4,
  },
  heroCtaText: {
    ...Typography.caption,
    fontWeight: '800',
    color: Palette.charcoal,
  },
  heroImage: {
    width: 118,
    height: 132,
    borderRadius: Radius.lg,
  },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: Spacing.md,
  },
  sectionSpace: {
    marginTop: Spacing.xl,
  },
  sectionTitle: {
    ...Typography.sectionTitle,
    color: Palette.charcoal,
  },
  seeAll: {
    ...Typography.bodyMedium,
    color: Palette.primaryDark,
  },
  hintText: {
    ...Typography.caption,
    color: Palette.mutedText,
  },
  categoriesRow: {
    gap: Spacing.md + 2,
    paddingBottom: Spacing.md,
    marginBottom: Spacing.sm,
  },
  categoryItem: {
    alignItems: 'center',
    width: 74,
    gap: 6,
  },
  categoryCircle: {
    width: 66,
    height: 66,
    borderRadius: 33,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
    borderWidth: 2,
    borderColor: Palette.white,
    ...Shadows.subtle,
  },
  categoryPhoto: {
    width: 66,
    height: 66,
  },
  categoryLabel: {
    ...Typography.caption,
    color: Palette.charcoal,
    fontWeight: '700',
    textAlign: 'center',
  },
  quickGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Spacing.sm + 2,
  },
  quickPillCard: {
    width: '48.2%',
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.md,
    borderRadius: Radius.xl,
    minHeight: 58,
  },
  quickIconCircle: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: 'rgba(255,255,255,0.82)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  quickLabel: {
    ...Typography.bodyMedium,
    color: Palette.charcoal,
    flex: 1,
  },
  softNoticeCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    backgroundColor: Palette.white,
    borderRadius: Radius.xl,
    padding: Spacing.lg,
    borderWidth: 1,
    borderColor: Palette.border,
  },
  softNoticeText: {
    ...Typography.body,
    color: Palette.mutedText,
    flex: 1,
  },
  stackGap: {
    gap: Spacing.sm + 2,
  },
  reminderWrap: {
    gap: 4,
  },
  openLink: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingLeft: Spacing.sm,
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
  highlightCard: {
    width: 235,
    borderRadius: Radius.xl,
    padding: Spacing.lg,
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
    color: Palette.secondaryText,
  },
  highlightBody: {
    ...Typography.body,
    color: Palette.charcoal,
  },
  highlightStats: {
    paddingTop: 4,
  },
  highlightStatText: {
    ...Typography.caption,
    color: Palette.secondaryText,
    fontWeight: '600',
  },
  pastelFeatureCard: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: Radius.xl,
    padding: Spacing.lg,
    gap: Spacing.md,
  },
  pastelFeatureTitle: {
    ...Typography.cardTitle,
    color: Palette.charcoal,
    marginTop: 2,
  },
  pastelFeatureSub: {
    ...Typography.caption,
    color: Palette.secondaryText,
  },
  twoTileRow: {
    flexDirection: 'row',
    gap: Spacing.md,
  },
  halfTile: {
    flex: 1,
    borderRadius: Radius.xl,
    padding: Spacing.lg,
    gap: 6,
  },
  halfTileTitle: {
    ...Typography.cardTitle,
    color: Palette.charcoal,
  },
  halfTileSub: {
    ...Typography.caption,
    color: Palette.secondaryText,
  },
  pressed: {
    opacity: 0.88,
    transform: [{ scale: 0.985 }],
  },
});
