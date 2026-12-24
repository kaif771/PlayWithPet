import { Ionicons } from '@expo/vector-icons';
import { useLocalSearchParams, useRouter } from 'expo-router';
import React, { useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { AppButton } from '@/components/common/AppButton';
import { Badge } from '@/components/common/Badge';
import { EmptyState } from '@/components/common/EmptyState';
import { Palette } from '@/constants/colors';
import { Radius, Shadows, Spacing, Typography } from '@/constants/spacing';
import { useApp } from '@/context/AppContext';
import { createServiceBookingRequest } from '@/services/serviceBookingRepository';
import { firestoreServiceProviderRepository } from '@/services/serviceProviderRepository';
import type { ServiceProvider } from '@/types';
import { addDaysToIsoDate, getTodayIsoDate } from '@/utils/dateUtils';

const DEFAULT_TIME_SLOTS = ['09:30', '11:00', '14:00', '16:30', '18:00'];

export default function BookServiceScreen() {
  const router = useRouter();
  const params = useLocalSearchParams<{ id?: string }>();
  const providerId = typeof params.id === 'string' ? params.id : '';

  const { pets, firebaseUser } = useApp();

  const [provider, setProvider] = useState<ServiceProvider | null>(null);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const [selectedService, setSelectedService] = useState('');
  const [selectedPetId, setSelectedPetId] = useState('');
  const [requestedDate, setRequestedDate] = useState(() =>
    addDaysToIsoDate(getTodayIsoDate(), 1)
  );
  const [requestedTime, setRequestedTime] = useState('10:00');
  const [notes, setNotes] = useState('');
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    let active = true;
    async function load() {
      if (!providerId) {
        setLoading(false);
        setErrorMsg('Invalid provider selected.');
        return;
      }
      setLoading(true);
      setErrorMsg(null);
      try {
        const fetched =
          await firestoreServiceProviderRepository.getProviderById(providerId);
        if (!active) return;
        setProvider(fetched);
        if (fetched) {
          setSelectedService(
            fetched.servicesOffered[0] || `${fetched.categoryLabel} Appointment`
          );
          if (fetched.availableSlots.length > 0) {
            setRequestedTime(fetched.availableSlots[0]);
          }
        }
      } catch (err) {
        if (active) {
          setErrorMsg(
            err instanceof Error
              ? err.message
              : 'Unable to load provider details.'
          );
        }
      } finally {
        if (active) setLoading(false);
      }
    }
    load();
    return () => {
      active = false;
    };
  }, [providerId]);

  useEffect(() => {
    if (!selectedPetId && pets.length > 0) {
      const preferred = pets.find((p) => !p.isDemo) ?? pets[0];
      setSelectedPetId(preferred.id);
    }
  }, [pets, selectedPetId]);

  const dateQuickPicks = useMemo(() => {
    const today = getTodayIsoDate();
    return [
      { label: 'Tomorrow', date: addDaysToIsoDate(today, 1) },
      { label: '+2 Days', date: addDaysToIsoDate(today, 2) },
      { label: '+3 Days', date: addDaysToIsoDate(today, 3) },
      { label: '+1 Week', date: addDaysToIsoDate(today, 7) },
    ];
  }, []);

  const serviceOptions = useMemo(() => {
    if (!provider) return [];
    if (provider.servicesOffered.length > 0) {
      return provider.servicesOffered;
    }
    return [`${provider.categoryLabel} Appointment`];
  }, [provider]);

  const timeSlots = useMemo(() => {
    if (provider && provider.availableSlots.length > 0) {
      return provider.availableSlots;
    }
    return DEFAULT_TIME_SLOTS;
  }, [provider]);

  const selectedPet = useMemo(
    () => pets.find((p) => p.id === selectedPetId) ?? null,
    [pets, selectedPetId]
  );

  const handleSubmit = async () => {
    if (submitting || !provider || !selectedPet) return;
    setSubmitting(true);
    try {
      const { booking } = await createServiceBookingRequest({
        provider,
        pet: selectedPet,
        serviceName: selectedService,
        requestedDate,
        requestedTime,
        notes,
      });

      router.replace({
        pathname: '/bookings/[id]',
        params: { id: booking.id, created: '1' },
      });
    } catch (error) {
      Alert.alert(
        'Could Not Submit Booking',
        error instanceof Error
          ? error.message
          : 'Unable to submit booking request right now.'
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <SafeAreaView style={styles.safeArea} edges={['top']}>
      <View style={styles.topBar}>
        <Pressable
          onPress={() => router.back()}
          hitSlop={8}
          style={styles.backButton}
          accessibilityRole="button"
          accessibilityLabel="Back to provider details"
        >
          <Ionicons name="arrow-back" size={22} color={Palette.charcoal} />
        </Pressable>
        <Text style={styles.topBarTitle}>Request Appointment</Text>
      </View>

      {loading ? (
        <View style={styles.centerBox}>
          <ActivityIndicator size="large" color={Palette.primary} />
          <Text style={styles.mutedText}>Loading booking options...</Text>
        </View>
      ) : errorMsg || !provider ? (
        <View style={styles.paddedBox}>
          <EmptyState
            iconName="alert-circle-outline"
            title="Booking Unavailable"
            description={errorMsg || 'This provider could not be found.'}
            actionLabel="Go Back"
            onAction={() => router.back()}
          />
        </View>
      ) : !provider.bookingEnabled ? (
        <View style={styles.paddedBox}>
          <EmptyState
            iconName="calendar-outline"
            title="Online Requests Disabled"
            description="This provider does not accept online booking requests through PlayWithPet. Contact them directly by phone."
            actionLabel="Back to Provider"
            onAction={() => router.back()}
          />
        </View>
      ) : !firebaseUser ? (
        <View style={styles.paddedBox}>
          <EmptyState
            iconName="lock-closed-outline"
            title="Sign In Required"
            description="Please sign in with Google before requesting an appointment."
            actionLabel="Sign In"
            onAction={() => router.replace('/(auth)/login')}
          />
        </View>
      ) : pets.length === 0 ? (
        <View style={styles.paddedBox}>
          <EmptyState
            iconName="paw-outline"
            title="Add a Pet First"
            description="Add a pet profile in My Pets before requesting a service appointment."
            actionLabel="Add Pet"
            onAction={() => router.push('/pet/add')}
          />
        </View>
      ) : (
        <ScrollView
          contentContainerStyle={styles.scrollContent}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          <View style={styles.card}>
            <Badge label={provider.categoryLabel} tone="primary" />
            <Text style={styles.providerName}>{provider.name}</Text>
            <Text style={styles.mutedText}>
              Requests start in PENDING status until confirmed by the provider.
            </Text>
          </View>

          <View style={styles.card}>
            <Text style={styles.sectionTitle}>1. Select Service</Text>
            <View style={styles.chipsWrap}>
              {serviceOptions.map((svc) => {
                const active = selectedService === svc;
                return (
                  <Pressable
                    key={svc}
                    onPress={() => setSelectedService(svc)}
                    style={[styles.chip, active && styles.chipActive]}
                  >
                    <Text
                      style={[styles.chipText, active && styles.chipTextActive]}
                    >
                      {svc}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
          </View>

          <View style={styles.card}>
            <Text style={styles.sectionTitle}>2. Select Pet (From SQLite)</Text>
            <View style={styles.chipsWrap}>
              {pets.map((pet) => {
                const active = selectedPetId === pet.id;
                return (
                  <Pressable
                    key={pet.id}
                    onPress={() => setSelectedPetId(pet.id)}
                    style={[styles.chip, active && styles.chipActive]}
                  >
                    <Ionicons
                      name="paw"
                      size={14}
                      color={active ? Palette.white : Palette.primary}
                    />
                    <Text
                      style={[styles.chipText, active && styles.chipTextActive]}
                    >
                      {pet.name} ({pet.species})
                    </Text>
                  </Pressable>
                );
              })}
            </View>
            <View style={styles.privacyBanner}>
              <Ionicons
                name="shield-checkmark-outline"
                size={16}
                color={Palette.success}
              />
              <Text style={styles.privacyText}>
                Only your pet&apos;s name, species, and breed are included. Local health records stay private on this device.
              </Text>
            </View>
          </View>

          <View style={styles.card}>
            <Text style={styles.sectionTitle}>3. Preferred Date & Time</Text>
            <View style={styles.chipsWrap}>
              {dateQuickPicks.map((pick) => {
                const active = requestedDate === pick.date;
                return (
                  <Pressable
                    key={pick.date}
                    onPress={() => setRequestedDate(pick.date)}
                    style={[styles.chip, active && styles.chipActive]}
                  >
                    <Text
                      style={[styles.chipText, active && styles.chipTextActive]}
                    >
                      {pick.label} ({pick.date})
                    </Text>
                  </Pressable>
                );
              })}
            </View>
            <TextInput
              value={requestedDate}
              onChangeText={setRequestedDate}
              placeholder="YYYY-MM-DD"
              placeholderTextColor={Palette.mutedText}
              style={styles.input}
            />

            <View style={styles.chipsWrap}>
              {timeSlots.map((slot) => {
                const active = requestedTime === slot;
                return (
                  <Pressable
                    key={slot}
                    onPress={() => setRequestedTime(slot)}
                    style={[styles.chip, active && styles.chipActive]}
                  >
                    <Text
                      style={[styles.chipText, active && styles.chipTextActive]}
                    >
                      {slot}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
            <TextInput
              value={requestedTime}
              onChangeText={setRequestedTime}
              placeholder="HH:MM (24-hour)"
              placeholderTextColor={Palette.mutedText}
              style={styles.input}
            />
          </View>

          <View style={styles.card}>
            <Text style={styles.sectionTitle}>4. Optional Notes</Text>
            <TextInput
              value={notes}
              onChangeText={setNotes}
              placeholder="Allergies, temperament, or special care instructions..."
              placeholderTextColor={Palette.mutedText}
              multiline
              numberOfLines={3}
              style={[styles.input, styles.notesInput]}
            />
          </View>

          <AppButton
            title={submitting ? 'Submitting Request...' : 'Submit Booking Request'}
            iconName="calendar-outline"
            loading={submitting}
            disabled={submitting || !selectedPet}
            onPress={handleSubmit}
            fullWidth
          />
        </ScrollView>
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
    gap: Spacing.md,
    paddingHorizontal: Spacing.xl,
    paddingVertical: Spacing.md,
  },
  backButton: {
    width: 44,
    height: 44,
    borderRadius: Radius.md,
    backgroundColor: Palette.white,
    borderWidth: 1,
    borderColor: Palette.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  topBarTitle: {
    ...Typography.sectionTitle,
    color: Palette.charcoal,
  },
  centerBox: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: Spacing.md,
  },
  paddedBox: {
    padding: Spacing.xl,
  },
  scrollContent: {
    paddingHorizontal: Spacing.xl,
    paddingBottom: Spacing.xxxl,
    gap: Spacing.lg,
  },
  card: {
    backgroundColor: Palette.white,
    borderRadius: Radius.lg,
    borderWidth: 1,
    borderColor: Palette.border,
    padding: Spacing.lg,
    gap: Spacing.md,
    ...Shadows.card,
  },
  providerName: {
    ...Typography.screenTitle,
    fontSize: 20,
    color: Palette.charcoal,
  },
  sectionTitle: {
    ...Typography.cardTitle,
    color: Palette.charcoal,
  },
  mutedText: {
    ...Typography.caption,
    color: Palette.mutedText,
  },
  chipsWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Spacing.sm,
  },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    minHeight: 38,
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.xs + 3,
    borderRadius: Radius.pill,
    backgroundColor: Palette.background,
    borderWidth: 1,
    borderColor: Palette.borderStrong,
  },
  chipActive: {
    backgroundColor: Palette.primary,
    borderColor: Palette.primary,
  },
  chipText: {
    ...Typography.caption,
    color: Palette.secondaryText,
    fontWeight: '600',
  },
  chipTextActive: {
    color: Palette.white,
  },
  privacyBanner: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: Spacing.xs + 2,
    backgroundColor: Palette.successSoft,
    padding: Spacing.md,
    borderRadius: Radius.md,
  },
  privacyText: {
    ...Typography.caption,
    color: '#1F6E4E',
    flex: 1,
  },
  input: {
    borderWidth: 1,
    borderColor: Palette.borderStrong,
    borderRadius: Radius.md,
    paddingHorizontal: Spacing.md,
    minHeight: 46,
    ...Typography.body,
    color: Palette.charcoal,
    backgroundColor: Palette.background,
  },
  notesInput: {
    minHeight: 90,
    textAlignVertical: 'top',
    paddingTop: Spacing.md,
  },
});
