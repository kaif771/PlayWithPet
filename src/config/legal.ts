/**
 * Centralized PlayWithPet legal, support, and account deletion configuration.
 * Update `legalBaseUrl` and `supportEmail` before Google Play Store submission
 * once your static `docs/legal/` pages are published (for example via GitHub Pages).
 */
export const LEGAL_CONFIG = {
  appName: 'PlayWithPet',
  packageId: 'com.playwithpet.app',
  supportEmail: 'support@playwithpet.app',
  developerName: 'PlayWithPet Team',
  legalBaseUrl: 'https://kaif771.github.io/PlayWithPet/legal',
  get privacyPolicyUrl() {
    return `${this.legalBaseUrl}/privacy-policy.html`;
  },
  get termsOfServiceUrl() {
    return `${this.legalBaseUrl}/terms-of-service.html`;
  },
  get communityGuidelinesUrl() {
    return `${this.legalBaseUrl}/community-guidelines.html`;
  },
  get accountDeletionUrl() {
    return `${this.legalBaseUrl}/account-deletion.html`;
  },
  dataRetentionSummary:
    'Deleting your account permanently removes your Firebase Authentication account, private profile, cloud-backed pet & health records, community profile, posts, comments, follows, blocks, groups, adoption listings, lost/found reports, bookings, applications, and direct messages. Safety moderation reports submitted for animal-welfare or abuse investigations are anonymized and retained only as needed to enforce platform safety.',
} as const;
