import { Ionicons } from '@expo/vector-icons';
import { useLocalSearchParams, useRouter } from 'expo-router';
import React from 'react';
import { Alert, Pressable, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { EmptyState } from '@/components/common/EmptyState';
import { PetForm, PetFormSubmitValues } from '@/components/forms/PetForm';
import { Palette } from '@/constants/colors';
import { Radius, Spacing, Typography } from '@/constants/spacing';
import { useApp } from '@/context/AppContext';

export default function EditPetScreen() {
  const router = useRouter();
  const params = useLocalSearchParams<{ id?: string }>();
  const petId = Array.isArray(params.id) ? params.id[0] : params.id;

  const { pets, updatePet } = useApp();
  const pet = pets.find((p) => p.id === petId) ?? null;

  const handleBack = () => {
    if (router.canGoBack()) {
      router.back();
    } else if (petId) {
      router.replace({ pathname: '/pet/[id]', params: { id: petId } });
    } else {
      router.replace('/(tabs)/pets');
    }
  };

  const handleUpdate = async (values: PetFormSubmitValues) => {
    if (!pet) return;
    try {
      await updatePet(pet.id, values);
      handleBack();
    } catch {
      Alert.alert(
        'Update Failed',
        'Could not update pet details in the local database.'
      );
    }
  };

  return (
    <SafeAreaView style={styles.safeArea} edges={['top']}>
      <View style={styles.topBar}>
        <Pressable
          onPress={handleBack}
          accessibilityRole="button"
          accessibilityLabel="Go back"
          style={styles.backBtn}
        >
          <Ionicons name="arrow-back" size={22} color={Palette.charcoal} />
        </Pressable>
        <Text style={styles.title}>
          {pet ? `Edit ${pet.name}` : 'Edit Pet'}
        </Text>
        <View style={styles.spacer42} />
      </View>

      {!pet ? (
        <View style={styles.centerWrap}>
          <EmptyState
            iconName="paw-outline"
            title="Pet Not Found"
            description="This pet profile is no longer available."
            actionLabel="Back to My Pets"
            onAction={() => router.replace('/(tabs)/pets')}
          />
        </View>
      ) : (
        <PetForm
          initialPet={pet}
          submitLabel="Save Changes"
          onSubmit={handleUpdate}
          onCancel={handleBack}
        />
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: Palette.background,
  },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: Spacing.xl,
    paddingVertical: Spacing.md,
  },
  backBtn: {
    width: 42,
    height: 42,
    borderRadius: Radius.md,
    backgroundColor: Palette.white,
    borderWidth: 1,
    borderColor: Palette.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  title: {
    ...Typography.cardTitle,
    fontSize: 18,
    color: Palette.charcoal,
  },
  spacer42: {
    width: 42,
  },
  centerWrap: {
    flex: 1,
    justifyContent: 'center',
    padding: Spacing.xl,
  },
});
