import type { LocalMediaMetadata } from '@/types/media';

/**
 * Builds an explicit local-only media descriptor. Keeps on-device file URIs
 * clearly distinct from remote URLs while staying on the Firebase Spark tier.
 */
export function buildLocalMediaMetadata(
  localUri: string | null | undefined,
  fileName?: string | null
): LocalMediaMetadata | null {
  const trimmed = localUri?.trim();
  if (!trimmed) return null;

  const derivedName = fileName?.trim() || trimmed.split('/').pop() || null;

  return {
    storageType: 'LOCAL',
    localUri: trimmed,
    uploadStatus: 'NOT_UPLOADED',
    fileName: derivedName,
  };
}
