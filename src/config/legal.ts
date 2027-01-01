/**
 * Centralized PlayWithPet legal, studio identity, support, and Play Store
 * compliance configuration for Kaif x Ahamed Studios.
 */
export const LEGAL_CONFIG = {
  appName: 'PlayWithPet',
  packageId: 'com.playwithpet.app',
  developerName: 'Kaif x Ahamed Studios',
  supportEmail: 'support@playwithpet.app',
  websiteUrl: 'https://kaif-dev-agency.vercel.app/',
  legalBaseUrl: 'https://kaif-dev-agency.vercel.app/',
  containsAds: false,
  targetAndroidApiLevel: 36,
  get privacyPolicyUrl() {
    return this.websiteUrl;
  },
  get termsOfServiceUrl() {
    return this.websiteUrl;
  },
  get communityGuidelinesUrl() {
    return this.websiteUrl;
  },
  get accountDeletionUrl() {
    return this.websiteUrl;
  },
  dataRetentionSummary:
    'Deleting your account permanently removes your Firebase Authentication account, private profile, cloud-backed pet & health records, community profile, posts, comments, follows, blocks, groups, adoption listings, lost/found reports, bookings, applications, and direct messages. Safety moderation reports submitted for animal-welfare or abuse investigations are anonymized and retained only as needed to enforce platform safety.',
} as const;
