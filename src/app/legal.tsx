import { Ionicons } from '@expo/vector-icons';
import { useLocalSearchParams, useRouter } from 'expo-router';
import React, { useState } from 'react';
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
import { Palette, Pastels } from '@/constants/colors';
import { Radius, Spacing, Typography } from '@/constants/spacing';

type LegalDocId = 'privacy' | 'terms' | 'guidelines' | 'deletion';

const DOC_TABS: Array<{ id: LegalDocId; label: string }> = [
  { id: 'privacy', label: 'Privacy Policy' },
  { id: 'terms', label: 'Terms of Service' },
  { id: 'guidelines', label: 'Community Rules' },
  { id: 'deletion', label: 'Data Deletion' },
];

interface PolicySectionProps {
  icon: React.ComponentProps<typeof Ionicons>['name'];
  iconBg: string;
  iconColor: string;
  title: string;
  body: string;
}

function PolicySection({
  icon,
  iconBg,
  iconColor,
  title,
  body,
}: PolicySectionProps) {
  return (
    <View style={styles.sectionItem}>
      <View style={styles.sectionHeaderRow}>
        <View style={[styles.sectionIcon, { backgroundColor: iconBg }]}>
          <Ionicons name={icon} size={17} color={iconColor} />
        </View>
        <Text style={styles.heading}>{title}</Text>
      </View>
      <Text style={styles.paragraph}>{body}</Text>
    </View>
  );
}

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

  const openWebUrl = async () => {
    try {
      await Linking.openURL(LEGAL_CONFIG.websiteUrl);
    } catch {
      // Non-blocking if browser unavailable
    }
  };

  const handleEmailSupport = async () => {
    try {
      await Linking.openURL(`mailto:${LEGAL_CONFIG.supportEmail}`);
    } catch {
      // Non-blocking if mail app unavailable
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
          <Ionicons name="arrow-back" size={20} color={Palette.charcoal} />
        </Pressable>
        <Text style={styles.topTitle}>Privacy &amp; Legal</Text>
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
            <View style={styles.docIntro}>
              <Text style={styles.docTitle}>Privacy Policy</Text>
              <Text style={styles.metaLine}>
                PlayWithPet • Effective December 31, 2026 • {LEGAL_CONFIG.supportEmail}
              </Text>
              <Text style={styles.leadText}>
                Your pet’s health history and personal account details belong to you. Here is how PlayWithPet handles your information clearly and transparently.
              </Text>
            </View>

            <View style={styles.divider} />

            <PolicySection
              icon="person-circle-outline"
              iconBg={Pastels.skyBlue}
              iconColor={Palette.info}
              title="1. Account & Sign-In"
              body="When you continue with Google, PlayWithPet receives your account ID, display name, email address, and profile photo so your profile stays synced across sessions."
            />

            <View style={styles.divider} />

            <PolicySection
              icon="paw-outline"
              iconBg={Pastels.lavender}
              iconColor="#572CC0"
              title="2. Pet Profiles & Health Records"
              body="Pet details, medical notes, vaccinations, medications, appointments, and attached photos are saved privately on your device. Photos and medical attachments are never uploaded to public cloud servers. Optional cloud backup stores text records strictly under your private account."
            />

            <View style={styles.divider} />

            <PolicySection
              icon="location-outline"
              iconBg={Pastels.peach}
              iconColor="#B35318"
              title="3. Location & Local Pet Services"
              body="Location access is requested only when you tap Use Location or Nearby GPS to sort nearby veterinarians, groomers, and pet shops. PlayWithPet never tracks you in the background, and you can browse or pick any city manually at any time."
            />

            <View style={styles.divider} />

            <PolicySection
              icon="people-outline"
              iconBg={Pastels.softPink}
              iconColor="#B2304F"
              title="4. Community, Adoption & Safety"
              body="Posts, adoption listings, and lost or found reports you publish are visible to signed-in members. Your email and home address are kept private. Direct messages, adoption applications, and service bookings are visible only to the people involved."
            />

            <View style={styles.divider} />

            <PolicySection
              icon="notifications-outline"
              iconBg={Pastels.mintGreen}
              iconColor={Palette.success}
              title="5. Reminders & Zero Ads"
              body="Care and vaccination reminders run on your device according to your settings. PlayWithPet contains no third-party advertising and never sells personal data."
            />

            <View style={styles.divider} />

            <PolicySection
              icon="trash-outline"
              iconBg={Palette.dangerSoft}
              iconColor={Palette.danger}
              title="6. Data Retention & Deletion"
              body="You can permanently delete your account and cloud data anytime inside the app under Profile → Delete Account, or submit a request via our web deletion portal."
            />
          </View>
        ) : null}

        {selectedDoc === 'terms' ? (
          <View style={styles.card}>
            <View style={styles.docIntro}>
              <Text style={styles.docTitle}>Terms of Service</Text>
              <Text style={styles.metaLine}>
                PlayWithPet • {LEGAL_CONFIG.supportEmail}
              </Text>
            </View>

            <View style={styles.divider} />

            <PolicySection
              icon="medkit-outline"
              iconBg={Pastels.peach}
              iconColor="#B35318"
              title="1. Veterinary Disclaimer"
              body="PlayWithPet helps you organize pet care records, local directories, and community posts. It does not provide veterinary diagnoses, medical advice, or emergency dispatch. Always consult a licensed veterinarian for pet health decisions."
            />

            <View style={styles.divider} />

            <PolicySection
              icon="storefront-outline"
              iconBg={Pastels.skyBlue}
              iconColor={Palette.info}
              title="2. Independent Pet Care Providers"
              body="Clinics, groomers, boarding, and shops shown in local discovery are independent third parties. Submitting a booking request does not confirm an appointment until accepted directly by the provider."
            />

            <View style={styles.divider} />

            <PolicySection
              icon="shield-checkmark-outline"
              iconBg={Pastels.mintGreen}
              iconColor={Palette.success}
              title="3. Safe Conduct & Handovers"
              body="Members must share truthful information and avoid abusive, fraudulent, or animal-harm content. Always conduct adoption or lost-pet handovers safely in public places."
            />
          </View>
        ) : null}

        {selectedDoc === 'guidelines' ? (
          <View style={styles.card}>
            <View style={styles.docIntro}>
              <Text style={styles.docTitle}>Community Guidelines</Text>
              <Text style={styles.metaLine}>
                Keeping PlayWithPet respectful and safe for pet parents
              </Text>
            </View>

            <View style={styles.divider} />

            <View style={styles.rulesList}>
              <Text style={styles.bulletItem}>
                • Treat fellow pet parents, rescues, and shelters respectfully. Harassment and personal attacks are prohibited.
              </Text>
              <Text style={styles.bulletItem}>
                • Never promote animal abuse, neglect, illegal wildlife trade, or deceptive adoption fees and scams.
              </Text>
              <Text style={styles.bulletItem}>
                • Protect privacy: do not post private home addresses, financial details, or others’ phone numbers without consent.
              </Text>
              <Text style={styles.bulletItem}>
                • Use built-in Report and Block options to flag harmful posts, comments, profiles, listings, or lost/found alerts.
              </Text>
            </View>
          </View>
        ) : null}

        {selectedDoc === 'deletion' ? (
          <View style={styles.card}>
            <View style={styles.docIntro}>
              <Text style={styles.docTitle}>Account &amp; Data Deletion</Text>
              <Text style={styles.metaLine}>
                Full control over your account and synced pet records
              </Text>
            </View>

            <View style={styles.divider} />

            <PolicySection
              icon="phone-portrait-outline"
              iconBg={Palette.dangerSoft}
              iconColor={Palette.danger}
              title="Delete Directly In-App"
              body="Open Profile → Delete Account, choose whether to erase local device pet records too, type DELETE, and confirm your Google session to permanently remove your account."
            />

            <View style={styles.divider} />

            <PolicySection
              icon="globe-outline"
              iconBg={Pastels.skyBlue}
              iconColor={Palette.info}
              title="What Is Removed"
              body={LEGAL_CONFIG.dataRetentionSummary}
            />

            <AppButton
              title="Go to Delete Account"
              variant="destructive"
              iconName="trash-outline"
              onPress={() => router.push('/account-deletion')}
              fullWidth
            />
          </View>
        ) : null}

        <View style={styles.actionsRow}>
          <AppButton
            title="Contact Support"
            variant="secondary"
            iconName="mail-outline"
            onPress={handleEmailSupport}
            style={{ flex: 1 }}
          />
          <AppButton
            title="Web Version"
            variant="outline"
            iconName="open-outline"
            onPress={openWebUrl}
            style={{ flex: 1 }}
          />
        </View>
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
    width: 40,
    height: 40,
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
    paddingHorizontal: Spacing.md,
    height: 34,
    justifyContent: 'center',
    alignItems: 'center',
    borderRadius: Radius.sm + 2,
    backgroundColor: Palette.white,
    borderWidth: 1,
    borderColor: Palette.borderStrong,
  },
  tabChipActive: {
    backgroundColor: Palette.charcoal,
    borderColor: Palette.charcoal,
  },
  tabText: {
    ...Typography.caption,
    fontWeight: '700',
    color: Palette.secondaryText,
  },
  tabTextActive: { color: Palette.white },
  scrollContent: {
    paddingHorizontal: Spacing.xl,
    paddingBottom: Spacing.xxxl,
    gap: Spacing.md,
  },
  card: {
    backgroundColor: Palette.white,
    borderRadius: Radius.md + 2,
    borderWidth: 1,
    borderColor: Palette.border,
    padding: Spacing.lg,
    gap: Spacing.md,
  },
  docIntro: {
    gap: 4,
  },
  docTitle: { ...Typography.sectionTitle, fontSize: 19, color: Palette.charcoal },
  metaLine: { ...Typography.caption, color: Palette.mutedText },
  leadText: {
    ...Typography.body,
    color: Palette.secondaryText,
    lineHeight: 20,
    marginTop: 6,
  },
  divider: {
    height: StyleSheet.hairlineWidth,
    backgroundColor: Palette.border,
  },
  sectionItem: {
    gap: 6,
  },
  sectionHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm + 2,
  },
  sectionIcon: {
    width: 30,
    height: 30,
    borderRadius: Radius.sm,
    alignItems: 'center',
    justifyContent: 'center',
  },
  heading: {
    ...Typography.cardTitle,
    color: Palette.charcoal,
    flex: 1,
  },
  paragraph: {
    ...Typography.body,
    color: Palette.secondaryText,
    lineHeight: 21,
  },
  rulesList: {
    gap: Spacing.sm + 2,
  },
  bulletItem: {
    ...Typography.body,
    color: Palette.secondaryText,
    lineHeight: 21,
  },
  actionsRow: {
    flexDirection: 'row',
    gap: Spacing.sm,
  },
});
