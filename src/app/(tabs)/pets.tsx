import { useRouter } from 'expo-router';
import React from 'react';
import { Alert, ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { PetCard } from '@/components/cards/PetCard';
import { AppButton } from '@/components/common/AppButton';
import { EmptyState } from '@/components/common/EmptyState';
import { ScreenHeader } from '@/components/common/ScreenHeader';
import { Palette } from '@/constants/colors';
import { Spacing } from '@/constants/spacing';
import { useApp } from '@/context/AppContext';
import { Pet } from '@/types';

export default function MyPetsScreen() {
  const router = useRouter();
  const { pets, vaccinations, deletePet, restoreDemoPet } = useApp();

  const handleConfirmDelete = (pet: Pet) => {
    Alert.alert(
      `Delete ${pet.name}?`,
      'This removes the pet and all saved health records, vaccinations, medications, appointments, and reminders.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: async () => {
            await deletePet(pet.id);
          },
        },
      ]
    );
  };

  return (
    <SafeAreaView style={styles.safeArea} edges={['top']}>
      <ScrollView
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        <ScreenHeader
          title="My Pets"
          subtitle={`${pets.length} ${pets.length === 1 ? 'pet' : 'pets'} stored locally`}
          rightSlot={
            <AppButton
              title="Add Pet"
              iconName="add"
              compact
              onPress={() => router.push('/pet/add')}
            />
          }
        />

        {pets.length === 0 ? (
          <View style={styles.emptyWrap}>
            <EmptyState
              iconName="paw-outline"
              title="No Pets Yet"
              description="Add your pet to store their photo, calculated age, vaccinations, medications, and vet appointments locally."
              actionLabel="Add Your First Pet"
              onAction={() => router.push('/pet/add')}
            />
            <AppButton
              title="Load Demo Sample Pet (Bruno)"
              variant="outline"
              iconName="sparkles-outline"
              onPress={restoreDemoPet}
              style={styles.restoreBtn}
            />
          </View>
        ) : (
          <View style={styles.list}>
            {pets.map((pet) => (
              <PetCard
                key={pet.id}
                pet={pet}
                vaccineCount={
                  vaccinations.filter((v) => v.petId === pet.id).length
                }
                onPress={() =>
                  router.push({
                    pathname: '/pet/[id]',
                    params: { id: pet.id },
                  })
                }
                onEdit={() =>
                  router.push({
                    pathname: '/pet/[id]/edit',
                    params: { id: pet.id },
                  })
                }
                onDelete={() => handleConfirmDelete(pet)}
              />
            ))}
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
    paddingTop: Spacing.md,
    paddingBottom: Spacing.xxxl,
    flexGrow: 1,
  },
  emptyWrap: {
    gap: Spacing.md,
  },
  restoreBtn: {
    alignSelf: 'center',
  },
  list: {
    gap: Spacing.md + 2,
  },
});
