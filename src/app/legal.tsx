import { Ionicons } from '@expo/vector-icons';
import { useLocalSearchParams, useRouter } from 'expo-router';
import React, { useMemo, useState } from 'react';
import {
  Linking,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { AppButton } from '@/components/common/AppButton';
import { LEGAL_CONFIG } from '@/config/legal';
import { Palette } from '@/constants/colors';
import { Radius, Shadows, Spacing, Typography } from '@/constants/spacing';

type LegalDocId = 'privacy' | 'terms' | 'guidelines' | 'deletion';

const DOC_TABS: Array<{ id: LegalDocId; label: string; url: string }> = [
  { id: 'privacy', label: 'Privacy Policy', url: LEGAL_CONFIG.privacyPolicyUrl },
  { id: 'terms', label: 'Terms of Service', url: LEGAL_CONFIG.termsOfServiceUrl },
  {
    id: 'guidelines',
    label: 'Community Rules',
    url: LEGAL_CONFIG.communityGuidelinesUrl,
  },
  { id: 'deletion', label: 'Account Deletion', url: LEGAL_CONFIG.accountDeletionUrl },
];

export default function LegalScreen() {
  const router = useRouter();
  const params = useLocalSearchParams<{ doc?: string }>();
  const initialDoc: LegalDocId =
    params.doc === 'terms' ||
    params.doc === 'guidelines' ||
    params.doc === 'deletion'
      ? params.doc
      : 'privacy';

  const [selectedDoc, setSelectedDoc] = useState<LegalDocId>(initialDoc);

  const activeTab = useMemo(
    () => DOC_TABS.find((t) => t.id === selectedDoc) ?? DOC_TABS[0],
    [selectedDoc]
  );

  const openWebUrl = async () => {
    try {
      await Linking.openURL(activeTab.url);
    } catch {
      // Non-blocking if browser unavailable
    }
  };

  return (
    <SafeAreaView style={styles.safeArea} edges={['top']}>
      <View style={styles.topBar}>
        <Pressable
          onPress={() => router.back()}
          hitSlop={8}
          style={styles.backBtn}
          accessibilityLabel="Back"
        >
          <Ionicons name="arrow-back" size={22} color={Palette.charcoal} />
        </Pressable>
        <Text style={styles.topTitle}>Privacy & Legal</Text>
      </View>

      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        style={styles.horizontalScroll}
        contentContainerStyle={styles.tabsRow}
      >
        {DOC_TABS.map((tab) => {
          const active = tab.id === selectedDoc;
          return (
            <Pressable
              key={tab.id}
              onPress={() => setSelectedDoc(tab.id)}
              style={[styles.tabChip, active && styles.tabChipActive]}
            >
              <Text style={[styles.tabText, active && styles.tabTextActive]}>
                {tab.label}
              </Text>
            </Pressable>
          );
        })}
      </ScrollView>

      <ScrollView
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        {selectedDoc === 'privacy' ? (
          <View style={styles.card}>
            <Text style={styles.docTitle}>PlayWithPet Privacy Policy</Text>
            <Text style={styles.metaLine}>
              Developer: {LEGAL_CONFIG.developerName} • Package: {LEGAL_CONFIG.packageId} • Contact: {LEGAL_CONFIG.supportEmail}
            </Text>

            <Text style={styles.heading}>1. Authentication & Account Data</Text>
            <Text style={styles.paragraph}>
              PlayWithPet uses Firebase Authentication (Google Sign-In) to verify your identity. When you sign in, we receive your Firebase User ID (UID), Google display name, email address, and profile photo URL, stored in Cloud Firestore under `users/{'{uid}'}` and kept signed in locally via AsyncStorage.
            </Text>

            <Text style={styles.heading}>2. Pet Profiles & Health Records</Text>
            <Text style={styles.paragraph}>
              Pet profiles, health records, vaccinations, medications, appointments, and local photos stay on your device in SQLite and app-private file storage. Local photos and document files are never uploaded to Firebase Storage. When you explicitly start Cloud Backup, pet and health text metadata (with local-only media markers) are synced to your private `users/{'{uid}'}` namespace in Cloud Firestore.
            </Text>

            <Text style={styles.heading}>3. Location & Global Pet Services</Text>
            <Text style={styles.paragraph}>
              Foreground location (`ACCESS_COARSE_LOCATION` / `ACCESS_FINE_LOCATION`) is requested only when you tap Use Location or Nearby GPS to sort nearby veterinary clinics and pet services. PlayWithPet never uses background location tracking. City searches and nearby service lookups also query public OpenStreetMap services (Nominatim, Photon, and Overpass API).
            </Text>

            <Text style={styles.heading}>4. Community, Adoption, Lost & Found & Bookings</Text>
            <Text style={styles.paragraph}>
              Public posts, comments, community profiles (excluding email and home addresses), adoption listings, and lost/found reports you publish are visible to other signed-in users. Direct 1:1 messages, adoption applications, and service booking requests are restricted to authorized participants and owners under Firestore Security Rules.
            </Text>

            <Text style={styles.heading}>5. Notifications</Text>
            <Text style={styles.paragraph}>
              Vaccination, medication, appointment, and booking reminders are scheduled locally on your device via Expo Notifications. No personal data is sold or used for third-party advertising.
            </Text>

            <Text style={styles.heading}>6. Retention & Deletion</Text>
            <Text style={styles.paragraph}>{LEGAL_CONFIG.dataRetentionSummary}</Text>
          </View>
        ) : null}

        {selectedDoc === 'terms' ? (
          <View style={styles.card}>
            <Text style={styles.docTitle}>Terms of Service</Text>
            <Text style={styles.metaLine}>
              Developer: {LEGAL_CONFIG.developerName} • Application: {LEGAL_CONFIG.appName} • Contact: {LEGAL_CONFIG.supportEmail}
            </Text>

            <Text style={styles.heading}>1. Veterinary & Emergency Disclaimer</Text>
            <Text style={styles.paragraph}>
              PlayWithPet helps pet owners organize records, discover local providers, and connect with other pet parents. PlayWithPet does not provide veterinary medical diagnosis, clinical treatment, or guaranteed emergency response. Always consult a licensed veterinarian for medical decisions.
            </Text>

            <Text style={styles.heading}>2. Independent Third-Party Providers</Text>
            <Text style={styles.paragraph}>
              Service listings displayed from OpenStreetMap or published directories are informational. Booking requests are not confirmed until accepted directly by the provider. Adoption and lost/found handovers should always be conducted safely in public places.
            </Text>

            <Text style={styles.heading}>3. Acceptable Conduct</Text>
            <Text style={styles.paragraph}>
              Users may not post abusive, fraudulent, misleading, illegal, or animal-harm content. We may restrict or remove content or accounts that violate our Community Guidelines.
            </Text>
          </View>
        ) : null}

        {selectedDoc === 'guidelines' ? (
          <View style={styles.card}>
            <Text style={styles.docTitle}>Community Guidelines</Text>
            <Text style={styles.paragraph}>
              • Treat fellow pet parents, rescues, and shelters respectfully. Harassment, hate speech, and personal attacks are strictly prohibited.
            </Text>
            <Text style={styles.paragraph}>
              • Never promote animal abuse, neglect, illegal wildlife trade, or deceptive adoption fees/scams.
            </Text>
            <Text style={styles.paragraph}>
              • Do not share private home addresses, financial details, or personal phone numbers publicly without consent.
            </Text>
            <Text style={styles.paragraph}>
              • Use built-in Report and Block tools to flag harmful posts, comments, profiles, adoption listings, or lost/found alerts.
            </Text>
          </View>
        ) : null}

        {selectedDoc === 'deletion' ? (
          <View style={styles.card}>
            <Text style={styles.docTitle}>Account & Data Deletion</Text>
            <Text style={styles.paragraph}>
              {LEGAL_CONFIG.dataRetentionSummary}
            </Text>
            <Text style={styles.heading}>How to Delete In-App</Text>
            <Text style={styles.paragraph}>
              Open Profile → Delete Account, type DELETE, and verify your Google session to immediately delete your Firebase Authentication account and Firestore records.
            </Text>
            <Text style={styles.heading}>Request Deletion Without the App</Text>
            <Text style={styles.paragraph}>
              If you have uninstalled PlayWithPet, use our external deletion page ({LEGAL_CONFIG.accountDeletionUrl}) or email {LEGAL_CONFIG.supportEmail} from your registered Google email address.
            </Text>
          </View>
        ) : null}

        <AppButton
          title="Open Hosted Web Page"
          variant="outline"
          iconName="open-outline"
          onPress={openWebUrl}
          fullWidth
        />
      </ScrollView>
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
  horizontalScroll: { flexGrow: 0, flexShrink: 0 },
  tabsRow: {
    paddingHorizontal: Spacing.xl,
    paddingBottom: Spacing.md,
    gap: Spacing.sm,
    alignItems: 'center',
  },
  tabChip: {
    paddingHorizontal: Spacing.md + 2,
    height: 36,
    justifyContent: 'center',
    alignItems: 'center',
    borderRadius: Radius.pill,
    backgroundColor: Palette.white,
    borderWidth: 1,
    borderColor: Palette.borderStrong,
  },
  tabChipActive: { backgroundColor: Palette.primary, borderColor: Palette.primary },
  tabText: { ...Typography.caption, fontWeight: '700', color: Palette.secondaryText },
  tabTextActive: { color: Palette.white },
  scrollContent: {
    paddingHorizontal: Spacing.xl,
    paddingBottom: Spacing.xxxl,
    gap: Spacing.md,
  },
  card: {
    backgroundColor: Palette.white,
    borderRadius: Radius.xl,
    borderWidth: 1,
    borderColor: Palette.border,
    padding: Spacing.xl,
    gap: Spacing.sm,
    ...Shadows.card,
  },
  docTitle: { ...Typography.sectionTitle, color: Palette.charcoal },
  metaLine: { ...Typography.caption, color: Palette.mutedText, marginBottom: Spacing.xs },
  heading: { ...Typography.cardTitle, color: Palette.charcoal, marginTop: Spacing.sm },
  paragraph: { ...Typography.body, color: Palette.secondaryText, lineHeight: 21 },
});
