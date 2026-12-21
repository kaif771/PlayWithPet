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

import { ServiceCard } from '@/components/cards/ServiceCard';
import { EmptyState } from '@/components/common/EmptyState';
import { ScreenHeader } from '@/components/common/ScreenHeader';
import { ServiceDetailModal } from '@/components/modals/ServiceDetailModal';
import { Palette } from '@/constants/colors';
import { Radius, Spacing, Typography } from '@/constants/spacing';
import { MOCK_SERVICES } from '@/data/mockServices';
import { ServiceCategory, ServiceItem } from '@/types';

const CATEGORIES: ServiceCategory[] = [
  'All',
  'Veterinarians',
  'Grooming',
  'Pet Stores',
  'Parks',
];

export default function ServicesScreen() {
  const [query, setQuery] = useState('');
  const [selectedCategory, setSelectedCategory] =
    useState<ServiceCategory>('All');
  const [activeService, setActiveService] = useState<ServiceItem | null>(null);

  const filteredServices = useMemo(() => {
    const q = query.trim().toLowerCase();
    return MOCK_SERVICES.filter((item) => {
      const matchesCategory =
        selectedCategory === 'All' || item.category === selectedCategory;
      if (!matchesCategory) return false;
      if (!q) return true;
      return (
        item.name.toLowerCase().includes(q) ||
        item.category.toLowerCase().includes(q) ||
        item.description.toLowerCase().includes(q) ||
        item.highlights.some((h) => h.toLowerCase().includes(q))
      );
    });
  }, [query, selectedCategory]);

  const clearFilters = () => {
    setQuery('');
    setSelectedCategory('All');
  };

  return (
    <SafeAreaView style={styles.safeArea} edges={['top']}>
      <ScrollView
        contentContainerStyle={styles.scrollContent}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        <ScreenHeader
          title="Pet Services"
          subtitle="Sample directory of trusted care categories"
        />

        <View style={styles.mockBanner}>
          <Ionicons
            name="information-circle-outline"
            size={18}
            color={Palette.info}
          />
          <Text style={styles.mockBannerText}>
            Illustrative sample listings only. Live GPS, maps, and booking APIs are not active in Phase 1.
          </Text>
        </View>

        <View style={styles.searchBar}>
          <Ionicons name="search-outline" size={18} color={Palette.mutedText} />
          <TextInput
            value={query}
            onChangeText={setQuery}
            placeholder="Search vets, grooming, stores, parks..."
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
          {CATEGORIES.map((category) => {
            const active = selectedCategory === category;
            return (
              <Pressable
                key={category}
                onPress={() => setSelectedCategory(category)}
                style={[styles.filterChip, active && styles.filterChipActive]}
              >
                <Text
                  style={[
                    styles.filterText,
                    active && styles.filterTextActive,
                  ]}
                >
                  {category}
                </Text>
              </Pressable>
            );
          })}
        </ScrollView>

        {filteredServices.length === 0 ? (
          <EmptyState
            iconName="search-outline"
            title="No Matching Services"
            description="Try a different keyword or switch back to All categories."
            actionLabel="Clear Filters"
            onAction={clearFilters}
          />
        ) : (
          <View style={styles.list}>
            {filteredServices.map((service) => (
              <ServiceCard
                key={service.id}
                service={service}
                onPress={() => setActiveService(service)}
              />
            ))}
          </View>
        )}
      </ScrollView>

      <ServiceDetailModal
        service={activeService}
        onClose={() => setActiveService(null)}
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
  mockBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    backgroundColor: Palette.infoSoft,
    padding: Spacing.md,
    borderRadius: Radius.md,
    marginBottom: Spacing.md,
  },
  mockBannerText: {
    ...Typography.caption,
    color: '#1E40AF',
    flex: 1,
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
  list: {
    gap: Spacing.md + 2,
  },
});
