export const APP_UPDATE_CONFIG = {
  githubOwner: 'kaif771',
  githubRepo: 'PlayWithPet',
  androidPackageId: 'com.playwithpet.app',
  allowPrereleases: false,
  /**
   * Google Play distribution must not declare REQUEST_INSTALL_PACKAGES or
   * sideload APKs directly. Set to 'play_store' for Play Store builds.
   */
  distributionChannel: 'play_store' as 'play_store' | 'github_apk',
  playStoreUrl:
    'https://play.google.com/store/apps/details?id=com.playwithpet.app',
} as const;
