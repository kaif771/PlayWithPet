import { Directory, File, Paths } from 'expo-file-system';
import * as ImagePicker from 'expo-image-picker';
import { Platform } from 'react-native';

import { LocalMediaMetadata } from '@/types/media';

const MEDIA_DIR_NAME = 'petpal-media';

export type MediaPickResult =
  | { status: 'success'; uri: string; fileName: string }
  | { status: 'cancelled' }
  | { status: 'denied'; message: string }
  | { status: 'error'; message: string };

function getMediaDirectory(): Directory {
  const dir = new Directory(Paths.document, MEDIA_DIR_NAME);
  if (!dir.exists) {
    dir.create({ intermediates: true, idempotent: true });
  }
  return dir;
}

async function persistPickedUri(
  sourceUri: string,
  prefix: string,
  fallbackExt = '.jpg'
): Promise<{ uri: string; fileName: string }> {
  if (Platform.OS === 'web') {
    return {
      uri: sourceUri,
      fileName: `${prefix}-${Date.now()}${fallbackExt}`,
    };
  }

  try {
    const dir = getMediaDirectory();
    const sourceFile = new File(sourceUri);
    const ext = sourceFile.extension || fallbackExt;
    const safeName = `${prefix}-${Date.now()}-${Math.random()
      .toString(36)
      .slice(2, 7)}${ext}`;
    const destination = new File(dir, safeName);
    await sourceFile.copy(destination);
    return { uri: destination.uri, fileName: safeName };
  } catch {
    // Fallback to original URI if copying across storage scopes fails
    return {
      uri: sourceUri,
      fileName: `${prefix}-${Date.now()}${fallbackExt}`,
    };
  }
}

/**
 * Isolated local image storage service (designed to swap cleanly to cloud storage later).
 */
export async function pickPetPhotoFromLibrary(): Promise<MediaPickResult> {
  try {
    const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!permission.granted) {
      return {
        status: 'denied',
        message:
          'Photo library access was denied. Enable photo permissions in your device settings to select a pet image.',
      };
    }

    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'],
      allowsEditing: true,
      aspect: [1, 1],
      quality: 0.8,
    });

    if (result.canceled || !result.assets?.length) {
      return { status: 'cancelled' };
    }

    const asset = result.assets[0];
    const saved = await persistPickedUri(asset.uri, 'pet-photo', '.jpg');
    return { status: 'success', uri: saved.uri, fileName: saved.fileName };
  } catch {
    return {
      status: 'error',
      message: 'Unable to open your photo library right now.',
    };
  }
}

export async function takePetPhotoWithCamera(): Promise<MediaPickResult> {
  try {
    const permission = await ImagePicker.requestCameraPermissionsAsync();
    if (!permission.granted) {
      return {
        status: 'denied',
        message:
          'Camera permission was denied. Enable camera access in settings to capture a photo.',
      };
    }

    const result = await ImagePicker.launchCameraAsync({
      mediaTypes: ['images'],
      allowsEditing: true,
      aspect: [1, 1],
      quality: 0.8,
    });

    if (result.canceled || !result.assets?.length) {
      return { status: 'cancelled' };
    }

    const asset = result.assets[0];
    const saved = await persistPickedUri(asset.uri, 'pet-camera', '.jpg');
    return { status: 'success', uri: saved.uri, fileName: saved.fileName };
  } catch {
    return {
      status: 'error',
      message: 'Camera is unavailable on this device.',
    };
  }
}

export async function pickHealthAttachment(): Promise<MediaPickResult> {
  try {
    if (Platform.OS !== 'web') {
      const picked = await File.pickFileAsync({
        multipleFiles: false,
        mimeTypes: ['image/*', 'application/pdf'],
      });
      if (picked.canceled || !picked.result) {
        return { status: 'cancelled' };
      }
      const saved = await persistPickedUri(
        picked.result.uri,
        'health-doc',
        picked.result.extension || '.jpg'
      );
      return {
        status: 'success',
        uri: saved.uri,
        fileName: picked.result.name || saved.fileName,
      };
    }

    const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!permission.granted) {
      return {
        status: 'denied',
        message: 'Media permission was denied.',
      };
    }
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'],
      quality: 0.85,
    });
    if (result.canceled || !result.assets?.length) {
      return { status: 'cancelled' };
    }
    return {
      status: 'success',
      uri: result.assets[0].uri,
      fileName: result.assets[0].fileName || 'attachment.jpg',
    };
  } catch {
    return {
      status: 'error',
      message: 'Could not select an attachment on this device.',
    };
  }
}

export function isLocalMediaAccessible(uri: string | null | undefined): boolean {
  if (!uri) return false;
  if (Platform.OS === 'web') return true;
  if (!uri.startsWith('file://')) return true;
  try {
    const file = new File(uri);
    return file.exists;
  } catch {
    return false;
  }
}

export function buildLocalMediaMetadata(
  localUri: string | null | undefined,
  fileName?: string | null
): LocalMediaMetadata | null {
  const trimmed = localUri?.trim();
  if (!trimmed) return null;

  const derivedName =
    fileName?.trim() || trimmed.split('/').pop() || null;

  return {
    storageType: 'LOCAL',
    localUri: trimmed,
    uploadStatus: 'NOT_UPLOADED',
    fileName: derivedName,
  };
}

export function deleteManagedMediaFile(uri: string | null | undefined): void {
  if (!uri || Platform.OS === 'web') return;
  if (!uri.includes(MEDIA_DIR_NAME)) return;
  try {
    const file = new File(uri);
    if (file.exists) {
      file.delete();
    }
  } catch {
    // Ignore missing or locked files during cleanup
  }
}
