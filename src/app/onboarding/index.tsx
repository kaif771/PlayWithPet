import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import React, { useRef, useState } from 'react';
import {
  FlatList,
  NativeScrollEvent,
  NativeSyntheticEvent,
  Pressable,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { AppButton } from '@/components/common/AppButton';
import { Palette } from '@/constants/colors';
import { Radius, Shadows, Spacing, Typography } from '@/constants/spacing';
import { useApp } from '@/context/AppContext';

interface OnboardingSlide {
  id: string;
  title: string;
  description: string;
  icon: React.ComponentProps<typeof Ionicons>['name'];
  secondaryIcon: React.ComponentProps<typeof Ionicons>['name'];
  accentBg: string;
  accentColor: string;
  highlights: string[];
}

const SLIDES: OnboardingSlide[] = [
  {
    id: 'slide-1',
    title: "Your Pet's Health, Organized",
    description:
      'Keep digital pet profiles, vaccination logs, medication schedules, and upcoming vet reminders all in one safe place.',
    icon: 'medkit',
    secondaryIcon: 'notifications',
    accentBg: Palette.primarySoft,
    accentColor: Palette.primary,
    highlights: ['Digital Pet Profiles', 'Vaccine & Vet Reminders'],
  },
  {
    id: 'slide-2',
    title: 'Discover Your Pet Community',
    description:
      'Connect with friendly pet parents nearby, share favorite moments, and organize safe neighborhood playdates.',
    icon: 'people',
    secondaryIcon: 'heart',
    accentBg: Palette.accentSoft,
    accentColor: '#D97724',
    highlights: ['Playdate Ideas', 'Pet Owner Stories'],
  },
  {
    id: 'slide-3',
    title: 'Everything Your Pet Needs',
    description:
      'Browse sample veterinarians, groomers, pet stores, parks, and verified foster & adoption highlights.',
    icon: 'storefront',
    secondaryIcon: 'paw',
    accentBg: Palette.successSoft,
    accentColor: Palette.success,
    highlights: ['Care Services Directory', 'Adoption Highlights'],
  },
];

export default function OnboardingScreen() {
  const router = useRouter();
  const { width } = useWindowDimensions();
  const { completeOnboarding } = useApp();
  const flatListRef = useRef<FlatList<OnboardingSlide>>(null);
  const [currentIndex, setCurrentIndex] = useState(0);

  const isLastSlide = currentIndex === SLIDES.length - 1;

  const finishOnboarding = async () => {
    await completeOnboarding();
    router.replace('/(auth)/login');
  };

  const handleNext = () => {
    if (isLastSlide) {
      finishOnboarding();
      return;
    }
    const nextIndex = currentIndex + 1;
    flatListRef.current?.scrollToIndex({ index: nextIndex, animated: true });
    setCurrentIndex(nextIndex);
  };

  const handleScrollEnd = (e: NativeSyntheticEvent<NativeScrollEvent>) => {
    const offsetX = e.nativeEvent.contentOffset.x;
    const index = Math.round(offsetX / Math.max(width, 1));
    if (index >= 0 && index < SLIDES.length) {
      setCurrentIndex(index);
    }
  };

  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.topBar}>
        <View style={styles.brandChip}>
          <Ionicons name="paw" size={16} color={Palette.primary} />
          <Text style={styles.brandChipText}>PetPal Connect</Text>
        </View>
        <Pressable
          onPress={finishOnboarding}
          hitSlop={10}
          accessibilityRole="button"
          accessibilityLabel="Skip onboarding"
        >
          <Text style={styles.skipText}>Skip</Text>
        </Pressable>
      </View>

      <FlatList
        ref={flatListRef}
        data={SLIDES}
        keyExtractor={(item) => item.id}
        horizontal
        pagingEnabled
        showsHorizontalScrollIndicator={false}
        onMomentumScrollEnd={handleScrollEnd}
        getItemLayout={(_, index) => ({
          length: width,
          offset: width * index,
          index,
        })}
        renderItem={({ item }) => (
          <View style={[styles.slide, { width }]}>
            <View style={styles.illustrationWrap}>
              <View
                style={[
                  styles.illustrationCircle,
                  { backgroundColor: item.accentBg },
                ]}
              >
                <Ionicons name={item.icon} size={72} color={item.accentColor} />
                <View
                  style={[
                    styles.floatingBadge,
                    { backgroundColor: item.accentColor },
                  ]}
                >
                  <Ionicons
                    name={item.secondaryIcon}
                    size={22}
                    color={Palette.white}
                  />
                </View>
              </View>
            </View>

            <Text style={styles.title}>{item.title}</Text>
            <Text style={styles.description}>{item.description}</Text>

            <View style={styles.highlightsRow}>
              {item.highlights.map((label) => (
                <View key={label} style={styles.highlightPill}>
                  <Ionicons
                    name="checkmark-circle"
                    size={15}
                    color={item.accentColor}
                  />
                  <Text style={styles.highlightLabel}>{label}</Text>
                </View>
              ))}
            </View>
          </View>
        )}
      />

      <View style={styles.bottomControls}>
        <View style={styles.dotsRow}>
          {SLIDES.map((slide, idx) => {
            const active = idx === currentIndex;
            return (
              <View
                key={slide.id}
                style={[styles.dot, active ? styles.dotActive : styles.dotInactive]}
              />
            );
          })}
        </View>

        <AppButton
          title={isLastSlide ? 'Get Started' : 'Next'}
          iconName={isLastSlide ? 'paw-outline' : 'arrow-forward'}
          onPress={handleNext}
          fullWidth
        />
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: Palette.background,
  },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: Spacing.xl,
    paddingTop: Spacing.sm,
    paddingBottom: Spacing.md,
  },
  brandChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: Palette.white,
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.xs + 2,
    borderRadius: Radius.pill,
    borderWidth: 1,
    borderColor: Palette.border,
  },
  brandChipText: {
    ...Typography.caption,
    fontWeight: '700',
    color: Palette.charcoal,
  },
  skipText: {
    ...Typography.bodyMedium,
    color: Palette.mutedText,
    paddingHorizontal: Spacing.xs,
    paddingVertical: Spacing.xs,
  },
  slide: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: Spacing.xxl,
  },
  illustrationWrap: {
    marginBottom: Spacing.xxxl,
    alignItems: 'center',
    justifyContent: 'center',
  },
  illustrationCircle: {
    width: 176,
    height: 176,
    borderRadius: 88,
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
    ...Shadows.card,
  },
  floatingBadge: {
    position: 'absolute',
    bottom: 8,
    right: 6,
    width: 48,
    height: 48,
    borderRadius: 24,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 4,
    borderColor: Palette.background,
  },
  title: {
    ...Typography.heroTitle,
    color: Palette.charcoal,
    textAlign: 'center',
    marginBottom: Spacing.md,
  },
  description: {
    ...Typography.body,
    fontSize: 15,
    lineHeight: 22,
    color: Palette.secondaryText,
    textAlign: 'center',
    maxWidth: 330,
  },
  highlightsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'center',
    gap: Spacing.sm,
    marginTop: Spacing.xl,
  },
  highlightPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: Palette.white,
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.xs + 3,
    borderRadius: Radius.pill,
    borderWidth: 1,
    borderColor: Palette.border,
  },
  highlightLabel: {
    ...Typography.caption,
    fontWeight: '600',
    color: Palette.charcoal,
  },
  bottomControls: {
    paddingHorizontal: Spacing.xl,
    paddingBottom: Spacing.xl,
    paddingTop: Spacing.md,
    gap: Spacing.xl,
  },
  dotsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: Spacing.sm,
  },
  dot: {
    height: 8,
    borderRadius: 4,
  },
  dotActive: {
    width: 26,
    backgroundColor: Palette.primary,
  },
  dotInactive: {
    width: 8,
    backgroundColor: Palette.borderStrong,
  },
});
