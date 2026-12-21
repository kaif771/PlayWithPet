import { useRouter } from 'expo-router';
import React, { useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { PetCard } from '@/components/cards/PetCard';
import { AppButton } from '@/components/common/AppButton';
import { EmptyState } from '@/components/common/EmptyState';
import { ScreenHeader } from '@/components/common/ScreenHeader';
import { PetFormModal, PetFormValues } from '@/components/modals/PetFormModal';
import { Palette } from '@/constants/colors';
import { Spacing } from '@/constants/spacing';
import { useApp } from '@/context/AppContext';

export default function MyPetsScreen() {
  const router = useRouter();
  const { pets, addPet } = useApp();
  const [showAddModal, setShowAddModal] = useState(false);

  const handleAddPet = (values: PetFormValues) => {
    addPet(values);
  };

  return (
    <SafeAreaView style={styles.safeArea} edges={['top']}>
      <ScrollView
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        <ScreenHeader
          title="My Pets"
          subtitle={`${pets.length} ${pets.length === 1 ? 'pet' : 'pets'} in your family`}
          rightSlot={
            <AppButton
              title="Add Pet"
              iconName="add"
              compact
              onPress={() => setShowAddModal(true)}
            />
          }
        />

        {pets.length === 0 ? (
          <EmptyState
            iconName="paw-outline"
            title="No Pets Yet"
            description="Add your first companion to keep their breed details, vaccinations, and care reminders organized."
            actionLabel="Add Your First Pet"
            onAction={() => setShowAddModal(true)}
          />
        ) : (
          <View style={styles.list}>
            {pets.map((pet) => (
              <PetCard
                key={pet.id}
                pet={pet}
                onPress={() =>
                  router.push({
                    pathname: '/pet/[id]',
                    params: { id: pet.id },
                  })
                }
              />
            ))}
          </View>
        )}
      </ScrollView>

      <PetFormModal
        visible={showAddModal}
        onClose={() => setShowAddModal(false)}
        onSubmit={handleAddPet}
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
  list: {
    gap: Spacing.md + 2,
  },
});
