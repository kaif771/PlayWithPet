import * as Application from 'expo-application';
import Constants from 'expo-constants';
import { Directory, File, Paths } from 'expo-file-system';
import * as IntentLauncher from 'expo-intent-launcher';
import { Linking, Platform } from 'react-native';

import { APP_UPDATE_CONFIG } from '@/config/appUpdate';
import {
  evaluateUpdateAvailability,
  parseGitHubReleasePayload,
  UpdateCheckResult,
} from '@/services/appUpdateCore';

export type { UpdateCheckResult } from '@/services/appUpdateCore';

export function getInstalledAppVersion(): string {
  return (
    Application.nativeApplicationVersion ||
    Constants.expoConfig?.version ||
    '1.1.0'
  );
}

export async function checkForLatestGitHubUpdate(): Promise<UpdateCheckResult> {
  const currentVersion = getInstalledAppVersion();
  const { githubOwner, githubRepo, allowPrereleases } = APP_UPDATE_CONFIG;
  const endpoint = `https://api.github.com/repos/${githubOwner}/${githubRepo}/releases/latest`;

  let response: Response;
  try {
    response = await fetch(endpoint, {
      headers: {
        Accept: 'application/vnd.github+json',
        'X-GitHub-Api-Version': '2022-11-28',
      },
    });
  } catch {
    throw new Error(
      'Unable to reach GitHub Releases. Check your internet connection and try again.'
    );
  }

  if (response.status === 404) {
    throw new Error('No published GitHub releases were found for this repository.');
  }
  if (response.status === 403 || response.status === 429) {
    throw new Error(
      'GitHub API rate limit reached. Please wait a few minutes and try again.'
    );
  }
  if (!response.ok) {
    throw new Error(`GitHub Releases returned HTTP ${response.status}.`);
  }

  const payload = (await response.json()) as unknown;
  const parsed = parseGitHubReleasePayload(payload, { allowPrereleases });
  if (!parsed) {
    throw new Error('Latest GitHub release metadata is incomplete or unpublished.');
  }

  return evaluateUpdateAvailability(currentVersion, parsed);
}

export async function downloadAndInstallAndroidApk(options: {
  downloadUrl: string;
  assetName: string;
  releasePageUrl: string;
  onProgress?: (fraction: number) => void;
}): Promise<void> {
  if (Platform.OS !== 'android') {
    if (options.releasePageUrl) {
      await Linking.openURL(options.releasePageUrl);
    }
    return;
  }

  const updatesDir = new Directory(Paths.cache, 'updates');
  if (!updatesDir.exists) {
    updatesDir.create({ intermediates: true, idempotent: true });
  }

  const safeName = options.assetName.replace(/[^a-zA-Z0-9._-]/g, '_');
  const targetFile = new File(updatesDir, safeName);
  if (targetFile.exists) {
    targetFile.delete();
  }

  const task = File.createDownloadTask(options.downloadUrl, targetFile, {
    onProgress: (progress) => {
      if (
        progress.totalBytes &&
        progress.totalBytes > 0 &&
        options.onProgress
      ) {
        options.onProgress(
          Math.min(1, Math.max(0, progress.bytesWritten / progress.totalBytes))
        );
      }
    },
  });

  const downloadedFile = await task.downloadAsync();
  if (!downloadedFile || !downloadedFile.exists) {
    throw new Error('APK download did not complete.');
  }

  try {
    // FLAG_GRANT_READ_URI_PERMISSION (1) | FLAG_ACTIVITY_NEW_TASK (0x10000000)
    await IntentLauncher.startActivityAsync('android.intent.action.VIEW', {
      data: downloadedFile.contentUri,
      flags: 1 | 0x10000000,
      type: 'application/vnd.android.package-archive',
    });
  } catch {
    throw new Error(
      'Unable to open the Android package installer. Allow "Install unknown apps" for PlayWithPet in Android Settings or download from the GitHub Releases page.'
    );
  }
}

export async function openUnknownAppInstallSettings(): Promise<void> {
  if (Platform.OS !== 'android') return;
  try {
    await IntentLauncher.startActivityAsync(
      'android.settings.MANAGE_UNKNOWN_APP_SOURCES',
      { data: `package:${APP_UPDATE_CONFIG.androidPackageId}` }
    );
  } catch {
    await Linking.openSettings();
  }
}
