import { Ionicons } from '@expo/vector-icons';
import { useLocalSearchParams, useRouter } from 'expo-router';
import React, { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Switch,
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
  ADOPTION_AGE_GROUPS,
  ADOPTION_GENDERS,
  ADOPTION_SIZES,
  ADOPTION_SPECIES_OPTIONS,
} from '@/services/adoptionCore';
import {
  createAdoptionListing,
  getAdoptionListingById,
  submitVerificationRequest,
  updateAdoptionListing,
} from '@/services/adoptionService';
import { requestForegroundLocationOnce } from '@/services/locationService';
import { MANUAL_AREA_PRESETS } from '@/services/serviceDiscoveryCore';
import type {
  AdoptionAgeGroup,
  AdoptionContactPreference,
  AdoptionGender,
  AdoptionListingStatus,
  AdoptionSize,
  AdoptionSpecies,
  VerificationStatus,
} from '@/types/adoption';

export default function CreateAdoptionListingScreen() {
  const router = useRouter();
  const { pets } = useApp();
  const params = useLocalSearchParams<{ editId?: string }>();
  const editId = typeof params.editId === 'string' ? params.editId : '';

  const [loadingInit, setLoadingInit] = useState(Boolean(editId));
  const [submitting, setSubmitting] = useState(false);

  const [isOrganization, setIsOrganization] = useState(false);
  const [organizationName, setOrganizationName] = useState('');
  const [petName, setPetName] = useState('');
  const [species, setSpecies] = useState<AdoptionSpecies>('Dog');
  const [breed, setBreed] = useState('');
  const [ageLabel, setAgeLabel] = useState('');
  const [ageGroup, setAgeGroup] = useState<AdoptionAgeGroup>('Young');
  const [gender, setGender] = useState<AdoptionGender>('Unknown');
  const [size, setSize] = useState<AdoptionSize>('Medium');
  const [description, setDescription] = useState('');
  const [temperament, setTemperament] = useState('');
  const [sharedHealthSummary, setSharedHealthSummary] = useState('');
  const [vaccinationSummary, setVaccinationSummary] = useState('');
  const [specialCare, setSpecialCare] = useState('');
  const [requirements, setRequirements] = useState('');
  const [areaLabel, setAreaLabel] = useState('');
  const [city, setCity] = useState('');
  const [lat, setLat] = useState<number | null>(null);
  const [lon, setLon] = useState<number | null>(null);
  const [externalImageUrl, setExternalImageUrl] = useState('');
  const [contactPref, setContactPref] =
    useState<AdoptionContactPreference>('in_app');
  const [status, setStatus] = useState<AdoptionListingStatus>('AVAILABLE');
  const [verificationStatus, setVerificationStatus] =
    useState<VerificationStatus>('UNVERIFIED');

  const [verifyModalOpen, setVerifyModalOpen] = useState(false);
  const [verifySummary, setVerifySummary] = useState('');
  const [submittingVerify, setSubmittingVerify] = useState(false);

  useEffect(() => {
    if (!editId) return;
    let active = true;
    getAdoptionListingById(editId)
      .then((item) => {
        if (!active || !item) return;
        setIsOrganization(item.isOrganization);
        setOrganizationName(item.organizationName ?? '');
        setPetName(item.petName);
        setSpecies(item.species);
        setBreed(item.breed);
        setAgeLabel(item.ageLabel);
        setAgeGroup(item.ageGroup);
        setGender(item.gender);
        setSize(item.size);
        setDescription(item.description);
        setTemperament(item.temperament ?? '');
        setSharedHealthSummary(item.sharedHealthSummary ?? '');
        setVaccinationSummary(item.vaccinationSummary ?? '');
        setSpecialCare(item.specialCareRequirements ?? '');
        setRequirements(item.adoptionRequirements);
        setAreaLabel(item.areaLabel);
        setCity(item.city ?? '');
        setLat(item.latitude);
        setLon(item.longitude);
        setExternalImageUrl(item.externalImageUrl ?? '');
        setContactPref(item.contactPreference);
        setStatus(item.status);
        setVerificationStatus(item.verificationStatus);
      })
      .finally(() => {
        if (active) setLoadingInit(false);
      });
    return () => {
      active = false;
    };
  }, [editId]);

  const nonDemoPets = pets.filter((p) => !p.isDemo);

  const handleCaptureApproxLocation = async () => {
    const snap = await requestForegroundLocationOnce();
    if (snap.coordinates) {
      setLat(snap.coordinates.latitude);
      setLon(snap.coordinates.longitude);
      if (snap.detectedAreaLabel && !areaLabel.trim()) {
        setAreaLabel(snap.detectedAreaLabel);
      }
      Alert.alert(
        'Approximate Coordinates Added',
        'Coordinates are coarsened to neighborhood precision (~1 km) to protect privacy.'
      );
    } else if (snap.errorMessage) {
      Alert.alert('Location Unavailable', snap.errorMessage);
    }
  };

  const handleSubmit = async () => {
    setSubmitting(true);
    try {
      if (editId) {
        await updateAdoptionListing(editId, {
          isOrganization,
          organizationName: organizationName || null,
          petName,
          species,
          breed,
          ageLabel,
          ageGroup,
          gender,
          size,
          description,
          temperament: temperament || null,
          sharedHealthSummary: sharedHealthSummary || null,
          vaccinationSummary: vaccinationSummary || null,
          specialCareRequirements: specialCare || null,
          adoptionRequirements: requirements,
          areaLabel,
          city: city || null,
          latitude: lat,
          longitude: lon,
          externalImageUrl: externalImageUrl || null,
          contactPreference: contactPref,
          status,
        });
      } else {
        await createAdoptionListing({
          isOrganization,
          organizationName: organizationName || null,
          petName,
          species,
          breed,
          ageLabel,
          ageGroup,
          gender,
          size,
          description,
          temperament: temperament || null,
          sharedHealthSummary: sharedHealthSummary || null,
          vaccinationSummary: vaccinationSummary || null,
          specialCareRequirements: specialCare || null,
          adoptionRequirements: requirements,
          areaLabel,
          city: city || null,
          latitude: lat,
          longitude: lon,
          externalImageUrl: externalImageUrl || null,
          contactPreference: contactPref,
        });
      }
      router.back();
    } catch (error) {
      Alert.alert(
        'Cannot Save Listing',
        error instanceof Error ? error.message : 'Please check all fields.'
      );
    } finally {
      setSubmitting(false);
    }
  };

  const handleSendVerificationRequest = async () => {
    if (!editId) return;
    setSubmittingVerify(true);
    try {
      await submitVerificationRequest({
        targetType: isOrganization ? 'organization' : 'adoption_listing',
        targetId: editId,
        organizationName: isOrganization ? organizationName : null,
        credentialsSummary: verifySummary,
      });
      setVerifyModalOpen(false);
      Alert.alert(
        'Verification Requested',
        'Your verification request has been logged for administrator review.'
      );
    } catch (error) {
      Alert.alert(
        'Request Failed',
        error instanceof Error ? error.message : 'Please check your summary.'
      );
    } finally {
      setSubmittingVerify(false);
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
          {editId ? 'Edit Adoption Listing' : 'Create Adoption Listing'}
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
          {!editId && nonDemoPets.length > 0 ? (
            <View style={styles.card}>
              <Text style={styles.label}>Optional Prefill From My Pets</Text>
              <Text style={styles.helper}>
                Only basic profile info is copied. Private medical records stay on your device.
              </Text>
              <View style={styles.chipsWrap}>
                {nonDemoPets.map((pet) => (
                  <Pressable
                    key={pet.id}
                    onPress={() => {
                      setPetName(pet.name);
                      setBreed(pet.breed);
                      setGender(pet.gender === 'Male' || pet.gender === 'Female' ? pet.gender : 'Unknown');
                      if (pet.species === 'Dog' || pet.species === 'Cat' || pet.species === 'Bird' || pet.species === 'Rabbit') {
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
            <View style={styles.switchRow}>
              <View style={{ flex: 1 }}>
                <Text style={styles.label}>Listing as Rescue / Shelter</Text>
                <Text style={styles.helper}>
                  Verification requires separate administrator approval.
                </Text>
              </View>
              <Switch
                value={isOrganization}
                onValueChange={setIsOrganization}
                trackColor={{
                  false: Palette.borderStrong,
                  true: Palette.primarySoft,
                }}
                thumbColor={isOrganization ? Palette.primary : '#F4F4F5'}
              />
            </View>
            {isOrganization ? (
              <TextInput
                value={organizationName}
                onChangeText={setOrganizationName}
                placeholder="Organization / Rescue Name"
                style={styles.input}
              />
            ) : null}
          </View>

          <View style={styles.card}>
            <Text style={styles.label}>Pet Details</Text>
            <TextInput
              value={petName}
              onChangeText={setPetName}
              placeholder="Pet Name *"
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
              placeholder="Breed (e.g. Indie, Beagle Mix)"
              style={styles.input}
            />
            <TextInput
              value={ageLabel}
              onChangeText={setAgeLabel}
              placeholder="Age or Estimated Age (e.g. 6 months) *"
              style={styles.input}
            />
            <View style={styles.chipsWrap}>
              {ADOPTION_AGE_GROUPS.map((ag) => (
                <Pressable
                  key={ag}
                  onPress={() => setAgeGroup(ag)}
                  style={[styles.chip, ageGroup === ag && styles.chipActive]}
                >
                  <Text
                    style={[
                      styles.chipText,
                      ageGroup === ag && styles.chipTextActive,
                    ]}
                  >
                    {ag}
                  </Text>
                </Pressable>
              ))}
            </View>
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
              {ADOPTION_SIZES.map((s) => (
                <Pressable
                  key={s}
                  onPress={() => setSize(s)}
                  style={[styles.chip, size === s && styles.chipActive]}
                >
                  <Text
                    style={[
                      styles.chipText,
                      size === s && styles.chipTextActive,
                    ]}
                  >
                    {s}
                  </Text>
                </Pressable>
              ))}
            </View>
          </View>

          <View style={styles.card}>
            <Text style={styles.label}>Story, Care & Requirements</Text>
            <TextInput
              value={description}
              onChangeText={setDescription}
              placeholder="Describe personality, background, and why they need a home *"
              multiline
              style={[styles.input, styles.multiline]}
            />
            <TextInput
              value={requirements}
              onChangeText={setRequirements}
              placeholder="Adoption conditions (e.g. home check, indoor cat, fenced yard) *"
              multiline
              style={[styles.input, styles.multiline]}
            />
            <TextInput
              value={temperament}
              onChangeText={setTemperament}
              placeholder="Temperament (optional, e.g. friendly with cats)"
              style={styles.input}
            />
            <TextInput
              value={sharedHealthSummary}
              onChangeText={setSharedHealthSummary}
              placeholder="Voluntary shared health summary (optional)"
              style={styles.input}
            />
            <TextInput
              value={vaccinationSummary}
              onChangeText={setVaccinationSummary}
              placeholder="Vaccination info when documented (optional)"
              style={styles.input}
            />
            <TextInput
              value={specialCare}
              onChangeText={setSpecialCare}
              placeholder="Special care requirements (optional)"
              style={styles.input}
            />
            <TextInput
              value={externalImageUrl}
              onChangeText={setExternalImageUrl}
              placeholder="Optional authorized HTTPS photo URL (no Storage upload)"
              autoCapitalize="none"
              style={styles.input}
            />
          </View>

          <View style={styles.card}>
            <Text style={styles.label}>Approximate Location & Contact</Text>
            <Text style={styles.helper}>
              Do not enter your residential street address or email publicly.
            </Text>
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
              placeholder="Approximate neighborhood / area *"
              style={styles.input}
            />
            <TextInput
              value={city}
              onChangeText={setCity}
              placeholder="City (optional)"
              style={styles.input}
            />
            <AppButton
              title={lat ? 'Approximate GPS Set' : 'Add Approximate GPS'}
              variant="outline"
              compact
              iconName="locate-outline"
              onPress={handleCaptureApproxLocation}
            />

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
                  In-App Chat Only
                </Text>
              </Pressable>
              <Pressable
                onPress={() => setContactPref('phone_on_approval')}
                style={[
                  styles.chip,
                  contactPref === 'phone_on_approval' && styles.chipActive,
                ]}
              >
                <Text
                  style={[
                    styles.chipText,
                    contactPref === 'phone_on_approval' && styles.chipTextActive,
                  ]}
                >
                  Phone After Approval
                </Text>
              </Pressable>
            </View>
          </View>

          {editId ? (
            <View style={styles.card}>
              <Text style={styles.label}>Listing Availability Status</Text>
              <View style={styles.chipsWrap}>
                {(
                  ['AVAILABLE', 'PAUSED', 'ADOPTED', 'CLOSED'] as AdoptionListingStatus[]
                ).map((st) => (
                  <Pressable
                    key={st}
                    onPress={() => setStatus(st)}
                    style={[styles.chip, status === st && styles.chipActive]}
                  >
                    <Text
                      style={[
                        styles.chipText,
                        status === st && styles.chipTextActive,
                      ]}
                    >
                      {st}
                    </Text>
                  </Pressable>
                ))}
              </View>

              {verificationStatus === 'UNVERIFIED' ? (
                <AppButton
                  title="Request Admin Verification"
                  variant="outline"
                  compact
                  iconName="shield-checkmark-outline"
                  onPress={() => setVerifyModalOpen(true)}
                />
              ) : null}
            </View>
          ) : null}

          <AppButton
            title={
              submitting
                ? 'Saving...'
                : editId
                  ? 'Save Changes'
                  : 'Publish Adoption Listing'
            }
            loading={submitting}
            onPress={handleSubmit}
            fullWidth
          />
        </ScrollView>
      )}

      <Modal
        visible={verifyModalOpen}
        transparent
        animationType="fade"
        onRequestClose={() => setVerifyModalOpen(false)}
      >
        <View style={styles.modalBackdrop}>
          <View style={styles.modalCard}>
            <Text style={styles.label}>Request Listing Verification</Text>
            <Text style={styles.helper}>
              Only authorized PlayWithPet administrators can grant Verified status.
            </Text>
            <TextInput
              value={verifySummary}
              onChangeText={setVerifySummary}
              placeholder="Registration ID, rescue website, or vet verification reference..."
              multiline
              style={[styles.input, styles.multiline]}
            />
            <View style={styles.modalRow}>
              <AppButton
                title="Cancel"
                variant="outline"
                compact
                onPress={() => setVerifyModalOpen(false)}
                style={{ flex: 1 }}
              />
              <AppButton
                title={submittingVerify ? 'Sending...' : 'Submit Request'}
                compact
                loading={submittingVerify}
                onPress={handleSendVerificationRequest}
                style={{ flex: 1 }}
              />
            </View>
          </View>
        </View>
      </Modal>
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
  card: {
    backgroundColor: Palette.white,
    borderRadius: Radius.lg,
    borderWidth: 1,
    borderColor: Palette.border,
    padding: Spacing.lg,
    gap: Spacing.sm + 2,
    ...Shadows.card,
  },
  switchRow: { flexDirection: 'row', alignItems: 'center', gap: Spacing.md },
  label: { ...Typography.cardTitle, color: Palette.charcoal },
  helper: { ...Typography.caption, color: Palette.mutedText },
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
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(20,22,26,0.5)',
    justifyContent: 'center',
    padding: Spacing.xl,
  },
  modalCard: {
    backgroundColor: Palette.white,
    borderRadius: Radius.lg,
    padding: Spacing.xl,
    gap: Spacing.md,
  },
  modalRow: { flexDirection: 'row', gap: Spacing.sm },
});
