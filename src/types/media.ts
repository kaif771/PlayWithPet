export type MediaStorageType = 'LOCAL';
export type MediaUploadStatus = 'NOT_UPLOADED';

/**
 * Explicit local-only media descriptor. Keeps on-device file URIs clearly
 * distinguished from remote URLs while operating on the free Firebase Spark tier.
 */
export interface LocalMediaMetadata {
  storageType: MediaStorageType;
  localUri: string;
  uploadStatus: MediaUploadStatus;
  fileName?: string | null;
}
