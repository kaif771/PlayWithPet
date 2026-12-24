export interface ParsedGitHubRelease {
  tagName: string;
  version: string;
  title: string;
  releaseNotes: string;
  publishedAt: string | null;
  htmlUrl: string;
  apkAssetName: string | null;
  apkDownloadUrl: string | null;
  apkSizeBytes: number | null;
  isDraft: boolean;
  isPrerelease: boolean;
}

export interface UpdateCheckResult {
  status: 'update_available' | 'up_to_date' | 'no_apk_asset';
  currentVersion: string;
  latestRelease: ParsedGitHubRelease;
}

export function normalizeSemver(rawVersion: string | null | undefined): string | null {
  if (!rawVersion) return null;
  const match = rawVersion.trim().match(/^v?(\d+)\.(\d+)\.(\d+)(?:-[0-9A-Za-z.-]+)?$/);
  if (!match) return null;
  return `${Number(match[1])}.${Number(match[2])}.${Number(match[3])}`;
}

export function compareSemver(a: string, b: string): number {
  const normA = normalizeSemver(a);
  const normB = normalizeSemver(b);
  if (!normA || !normB) return 0;

  const partsA = normA.split('.').map(Number);
  const partsB = normB.split('.').map(Number);
  for (let i = 0; i < 3; i += 1) {
    if (partsA[i] > partsB[i]) return 1;
    if (partsA[i] < partsB[i]) return -1;
  }
  return 0;
}

export function parseGitHubReleasePayload(
  payload: unknown,
  options?: { allowPrereleases?: boolean }
): ParsedGitHubRelease | null {
  if (!payload || typeof payload !== 'object') return null;
  const data = payload as Record<string, unknown>;

  const isDraft = data.draft === true;
  const isPrerelease = data.prerelease === true;
  if (isDraft) return null;
  if (isPrerelease && !options?.allowPrereleases) return null;

  const tagName = typeof data.tag_name === 'string' ? data.tag_name.trim() : '';
  const version = normalizeSemver(tagName);
  if (!tagName || !version) return null;

  const assets = Array.isArray(data.assets) ? data.assets : [];
  const apkAsset = assets.find((item) => {
    if (!item || typeof item !== 'object') return false;
    const asset = item as Record<string, unknown>;
    const name = typeof asset.name === 'string' ? asset.name.toLowerCase() : '';
    const url =
      typeof asset.browser_download_url === 'string'
        ? asset.browser_download_url
        : '';
    return name.endsWith('.apk') && url.startsWith('https://');
  }) as Record<string, unknown> | undefined;

  return {
    tagName,
    version,
    title:
      typeof data.name === 'string' && data.name.trim()
        ? data.name.trim()
        : `Release ${tagName}`,
    releaseNotes:
      typeof data.body === 'string' && data.body.trim()
        ? data.body.trim()
        : 'Bug fixes and improvements.',
    publishedAt:
      typeof data.published_at === 'string' ? data.published_at : null,
    htmlUrl:
      typeof data.html_url === 'string' ? data.html_url : '',
    apkAssetName:
      apkAsset && typeof apkAsset.name === 'string' ? apkAsset.name : null,
    apkDownloadUrl:
      apkAsset && typeof apkAsset.browser_download_url === 'string'
        ? apkAsset.browser_download_url
        : null,
    apkSizeBytes:
      apkAsset && typeof apkAsset.size === 'number' ? apkAsset.size : null,
    isDraft,
    isPrerelease,
  };
}

export function evaluateUpdateAvailability(
  currentVersion: string,
  release: ParsedGitHubRelease
): UpdateCheckResult {
  const isNewer = compareSemver(release.version, currentVersion) > 0;
  if (!isNewer) {
    return {
      status: 'up_to_date',
      currentVersion,
      latestRelease: release,
    };
  }
  if (!release.apkDownloadUrl) {
    return {
      status: 'no_apk_asset',
      currentVersion,
      latestRelease: release,
    };
  }
  return {
    status: 'update_available',
    currentVersion,
    latestRelease: release,
  };
}
