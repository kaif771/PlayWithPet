import { Ionicons } from '@expo/vector-icons';
import { useLocalSearchParams, useRouter } from 'expo-router';
import React, { useEffect, useState } from 'react';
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
import { Palette } from '@/constants/colors';
import { Radius, Shadows, Spacing, Typography } from '@/constants/spacing';
import { useApp } from '@/context/AppContext';
import {
  ADOPTION_GENDERS,
  ADOPTION_SPECIES_OPTIONS,
} from '@/services/adoptionCore';
import { requestForegroundLocationOnce } from '@/services/locationService';
import {
  createLostFoundReport,
  getLostFoundReportById,
  updateLostFoundReport,
} from '@/services/lostFoundService';
import { MANUAL_AREA_PRESETS } from '@/services/serviceDiscoveryCore';
import type {
  AdoptionGender,
  AdoptionSpecies,
  LostFoundContactPreference,
  LostFoundReportType,
} from '@/types/adoption';
import { getTodayIsoDate } from '@/utils/dateUtils';

export default function CreateLostFoundReportScreen() {
  const router = useRouter();
  const { pets } = useApp();
  const params = useLocalSearchParams<{ editId?: string }>();
  const editId = typeof params.editId === 'string' ? params.editId : '';

  const [loadingInit, setLoadingInit] = useState(Boolean(editId));
  const [submitting, setSubmitting] = useState(false);

  const [reportType, setReportType] = useState<LostFoundReportType>('LOST PET');
  const [petName, setPetName] = useState('');
  const [species, setSpecies] = useState<AdoptionSpecies>('Dog');
  const [breed, setBreed] = useState('');
  const [approximateAge, setApproximateAge] = useState('');
  const [gender, setGender] = useState<AdoptionGender>('Unknown');
  const [characteristics, setCharacteristics] = useState('');
  const [collarDetails, setCollarDetails] = useState('');
  const [eventDate, setEventDate] = useState(getTodayIsoDate());
  const [areaLabel, setAreaLabel] = useState('');
  const [city, setCity] = useState('');
  const [lat, setLat] = useState<number | null>(null);
  const [lon, setLon] = useState<number | null>(null);
  const [description, setDescription] = useState('');
  const [contactPref, setContactPref] =
    useState<LostFoundContactPreference>('in_app');
  const [consentedPhone, setConsentedPhone] = useState('');

  useEffect(() => {
    if (!editId) return;
    let active = true;
    getLostFoundReportById(editId)
      .then((item) => {
        if (!active || !item) return;
        setReportType(item.reportType);
        setPetName(item.petName ?? '');
        setSpecies(item.species);
        setBreed(item.breed ?? '');
        setApproximateAge(item.approximateAge ?? '');
        setGender(item.gender);
        setCharacteristics(item.identifyingCharacteristics);
        setCollarDetails(item.collarOrTagDetails ?? '');
        setEventDate(item.eventDate);
        setAreaLabel(item.areaLabel);
        setCity(item.city ?? '');
        setLat(item.latitude);
        setLon(item.longitude);
        setDescription(item.description);
        setContactPref(item.contactPreference);
        setConsentedPhone(item.consentedPhone ?? '');
      })
      .finally(() => {
        if (active) setLoadingInit(false);
      });
    return () => {
      active = false;
    };
  }, [editId]);

  const nonDemoPets = pets.filter((p) => !p.isDemo);

  const handleCaptureApproxGps = async () => {
    const snap = await requestForegroundLocationOnce();
    if (snap.coordinates) {
      setLat(snap.coordinates.latitude);
      setLon(snap.coordinates.longitude);
      if (snap.detectedAreaLabel && !areaLabel.trim()) {
        setAreaLabel(snap.detectedAreaLabel);
      }
      Alert.alert(
        'Approximate Coordinates Set',
        'Location is coarsened (~1 km) to avoid exposing exact residential addresses.'
      );
    } else if (snap.errorMessage) {
      Alert.alert('Location Unavailable', snap.errorMessage);
    }
  };

  const handleSubmit = async () => {
    setSubmitting(true);
    try {
      if (editId) {
        await updateLostFoundReport(editId, {
          petName: petName || null,
          species,
          breed: breed || null,
          approximateAge: approximateAge || null,
          gender,
          identifyingCharacteristics: characteristics,
          collarOrTagDetails: collarDetails || null,
          eventDate,
          areaLabel,
          city: city || null,
          latitude: lat,
          longitude: lon,
          description,
          contactPreference: contactPref,
          consentedPhone: contactPref === 'consent_phone' ? consentedPhone : null,
        });
      } else {
        await createLostFoundReport({
          reportType,
          petName: petName || null,
          species,
          breed: breed || null,
          approximateAge: approximateAge || null,
          gender,
          identifyingCharacteristics: characteristics,
          collarOrTagDetails: collarDetails || null,
          eventDate,
          areaLabel,
          city: city || null,
          latitude: lat,
          longitude: lon,
          description,
          contactPreference: contactPref,
          consentedPhone: contactPref === 'consent_phone' ? consentedPhone : null,
        });
      }
      router.back();
    } catch (error) {
      Alert.alert(
        'Cannot Submit Report',
        error instanceof Error ? error.message : 'Please check all fields.'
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
          style={styles.backBtn}
        >
          <Ionicons name="arrow-back" size={22} color={Palette.charcoal} />
        </Pressable>
        <Text style={styles.topTitle}>
          {editId ? 'Edit Report' : 'Report Lost or Found Pet'}
        </Text>
      </View>

      {loadingInit ? (
        <View style={styles.centerBox}>
          <ActivityIndicator size="large" color={Palette.primary} />
        </View>
      ) : (
        <ScrollView
          contentContainerStyle={styles.scrollContent}
          keyboardShouldPersistTaps="handled"
        >
          {!editId ? (
            <View style={styles.modeBar}>
              {(['LOST PET', 'FOUND PET'] as LostFoundReportType[]).map(
                (type) => (
                  <Pressable
                    key={type}
                    onPress={() => setReportType(type)}
                    style={[
                      styles.modeBtn,
                      reportType === type && styles.modeBtnActive,
                    ]}
                  >
                    <Text
                      style={[
                        styles.modeText,
                        reportType === type && styles.modeTextActive,
                      ]}
                    >
                      {type}
                    </Text>
                  </Pressable>
                )
              )}
            </View>
          ) : null}

          {!editId &&
          reportType === 'LOST PET' &&
          nonDemoPets.length > 0 ? (
            <View style={styles.card}>
              <Text style={styles.label}>Optional Prefill From My Pets</Text>
              <View style={styles.chipsWrap}>
                {nonDemoPets.map((pet) => (
                  <Pressable
                    key={pet.id}
                    onPress={() => {
                      setPetName(pet.name);
                      setBreed(pet.breed);
                      setGender(
                        pet.gender === 'Male' || pet.gender === 'Female'
                          ? pet.gender
                          : 'Unknown'
                      );
                      if (
                        pet.species === 'Dog' ||
                        pet.species === 'Cat' ||
                        pet.species === 'Bird' ||
                        pet.species === 'Rabbit'
                      ) {
                        setSpecies(pet.species);
                      } else {
                        setSpecies('Other');
                      }
                    }}
                    style={styles.chip}
                  >
                    <Text style={styles.chipText}>{pet.name}</Text>
                  </Pressable>
                ))}
              </View>
            </View>
          ) : null}

          <View style={styles.card}>
            <Text style={styles.label}>Pet Information</Text>
            <TextInput
              value={petName}
              onChangeText={setPetName}
              placeholder="Pet name (when known)"
              style={styles.input}
            />
            <View style={styles.chipsWrap}>
              {ADOPTION_SPECIES_OPTIONS.map((sp) => (
                <Pressable
                  key={sp}
                  onPress={() => setSpecies(sp)}
                  style={[styles.chip, species === sp && styles.chipActive]}
                >
                  <Text
                    style={[
                      styles.chipText,
                      species === sp && styles.chipTextActive,
                    ]}
                  >
                    {sp}
                  </Text>
                </Pressable>
              ))}
            </View>
            <TextInput
              value={breed}
              onChangeText={setBreed}
              placeholder="Breed (when known)"
              style={styles.input}
            />
            <TextInput
              value={approximateAge}
              onChangeText={setApproximateAge}
              placeholder="Approximate age (optional)"
              style={styles.input}
            />
            <View style={styles.chipsWrap}>
              {ADOPTION_GENDERS.map((g) => (
                <Pressable
                  key={g}
                  onPress={() => setGender(g)}
                  style={[styles.chip, gender === g && styles.chipActive]}
                >
                  <Text
                    style={[
                      styles.chipText,
                      gender === g && styles.chipTextActive,
                    ]}
                  >
                    {g}
                  </Text>
                </Pressable>
              ))}
            </View>
            <TextInput
              value={characteristics}
              onChangeText={setCharacteristics}
              placeholder="Identifying markings, coat color, size *"
              multiline
              style={[styles.input, styles.multiline]}
            />
            <TextInput
              value={collarDetails}
              onChangeText={setCollarDetails}
              placeholder="Collar color or tag details (optional)"
              style={styles.input}
            />
          </View>

          <View style={styles.card}>
            <Text style={styles.label}>Date & Approximate Location</Text>
            <TextInput
              value={eventDate}
              onChangeText={setEventDate}
              placeholder="Last seen / found date (YYYY-MM-DD) *"
              style={styles.input}
            />
            <View style={styles.chipsWrap}>
              {MANUAL_AREA_PRESETS.map((preset) => (
                <Pressable
                  key={preset}
                  onPress={() => setAreaLabel(preset)}
                  style={[
                    styles.chip,
                    areaLabel === preset && styles.chipActive,
                  ]}
                >
                  <Text
                    style={[
                      styles.chipText,
                      areaLabel === preset && styles.chipTextActive,
                    ]}
                  >
                    {preset}
                  </Text>
                </Pressable>
              ))}
            </View>
            <TextInput
              value={areaLabel}
              onChangeText={setAreaLabel}
              placeholder="Approximate area or landmark (no exact home address) *"
              style={styles.input}
            />
            <TextInput
              value={city}
              onChangeText={setCity}
              placeholder="City (optional)"
              style={styles.input}
            />
            <AppButton
              title={lat ? 'Approximate GPS Added' : 'Add Approximate GPS'}
              variant="outline"
              compact
              iconName="locate-outline"
              onPress={handleCaptureApproxGps}
            />
            <TextInput
              value={description}
              onChangeText={setDescription}
              placeholder="Additional circumstances, behavior, or sighting notes *"
              multiline
              style={[styles.input, styles.multiline]}
            />
          </View>

          <View style={styles.card}>
            <Text style={styles.label}>Privacy & Contact Preference</Text>
            <View style={styles.chipsWrap}>
              <Pressable
                onPress={() => setContactPref('in_app')}
                style={[
                  styles.chip,
                  contactPref === 'in_app' && styles.chipActive,
                ]}
              >
                <Text
                  style={[
                    styles.chipText,
                    contactPref === 'in_app' && styles.chipTextActive,
                  ]}
                >
                  In-App Chat Only (Private)
                </Text>
              </Pressable>
              <Pressable
                onPress={() => setContactPref('consent_phone')}
                style={[
                  styles.chip,
                  contactPref === 'consent_phone' && styles.chipActive,
                ]}
              >
                <Text
                  style={[
                    styles.chipText,
                    contactPref === 'consent_phone' && styles.chipTextActive,
                  ]}
                >
                  Display Consented Phone
                </Text>
              </Pressable>
            </View>
            {contactPref === 'consent_phone' ? (
              <TextInput
                value={consentedPhone}
                onChangeText={setConsentedPhone}
                placeholder="Phone number you consent to display on this report"
                keyboardType="phone-pad"
                style={styles.input}
              />
            ) : null}
          </View>

          <AppButton
            title={
              submitting
                ? 'Saving...'
                : editId
                  ? 'Save Changes'
                  : 'Publish Report'
            }
            loading={submitting}
            onPress={handleSubmit}
            fullWidth
          />
        </ScrollView>
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: Palette.background },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
    paddingHorizontal: Spacing.xl,
    paddingVertical: Spacing.md,
  },
  backBtn: {
    width: 44,
    height: 44,
    borderRadius: Radius.md,
    backgroundColor: Palette.white,
    borderWidth: 1,
    borderColor: Palette.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  topTitle: { ...Typography.sectionTitle, color: Palette.charcoal, flex: 1 },
  centerBox: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  scrollContent: {
    paddingHorizontal: Spacing.xl,
    paddingBottom: Spacing.xxxl,
    gap: Spacing.md,
  },
  modeBar: {
    flexDirection: 'row',
    backgroundColor: Palette.white,
    borderRadius: Radius.md,
    borderWidth: 1,
    borderColor: Palette.border,
    padding: 4,
    gap: 4,
  },
  modeBtn: {
    flex: 1,
    minHeight: 40,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: Radius.sm,
  },
  modeBtnActive: { backgroundColor: Palette.primary },
  modeText: { ...Typography.caption, fontWeight: '700', color: Palette.secondaryText },
  modeTextActive: { color: Palette.white },
  card: {
    backgroundColor: Palette.white,
    borderRadius: Radius.lg,
    borderWidth: 1,
    borderColor: Palette.border,
    padding: Spacing.lg,
    gap: Spacing.sm + 2,
    ...Shadows.card,
  },
  label: { ...Typography.cardTitle, color: Palette.charcoal },
  chipsWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.xs + 2 },
  chip: {
    paddingHorizontal: Spacing.md,
    paddingVertical: 6,
    borderRadius: Radius.pill,
    borderWidth: 1,
    borderColor: Palette.borderStrong,
    backgroundColor: Palette.background,
  },
  chipActive: { backgroundColor: Palette.primary, borderColor: Palette.primary },
  chipText: { ...Typography.caption, color: Palette.secondaryText, fontWeight: '600' },
  chipTextActive: { color: Palette.white },
  input: {
    borderWidth: 1,
    borderColor: Palette.borderStrong,
    borderRadius: Radius.md,
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.sm + 2,
    ...Typography.body,
    color: Palette.charcoal,
    backgroundColor: Palette.background,
  },
  multiline: { minHeight: 84, textAlignVertical: 'top' },
});
