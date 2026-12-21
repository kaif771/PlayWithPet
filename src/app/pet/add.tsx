import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import React from 'react';
import { Alert, Pressable, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { PetForm, PetFormSubmitValues } from '@/components/forms/PetForm';
import { Palette } from '@/constants/colors';
import { Radius, Spacing, Typography } from '@/constants/spacing';
import { useApp } from '@/context/AppContext';

export default function AddPetScreen() {
  const router = useRouter();
  const { addPet } = useApp();

  const handleBack = () => {
    if (router.canGoBack()) {
      router.back();
    } else {
      router.replace('/(tabs)/pets');
    }
  };

  const handleCreatePet = async (values: PetFormSubmitValues) => {
    try {
      await addPet({
        ...values,
        isDemo: false,
      });
      router.replace('/(tabs)/pets');
    } catch {
      Alert.alert(
        'Save Failed',
        'Could not save the pet profile to the local database. Please try again.'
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
        <Text style={styles.title}>Add New Pet</Text>
        <View style={styles.spacer42} />
      </View>

      <PetForm
        submitLabel="Save Pet"
        onSubmit={handleCreatePet}
        onCancel={handleBack}
      />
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
});
