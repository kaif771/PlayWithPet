import { Directory, File, Paths } from 'expo-file-system';
import { Platform } from 'react-native';

import type { BackupCreateResult, LocalBackupSnapshot } from '@/types/migration';

const BACKUP_DIR_NAME = 'playwithpet-backups';

function getBackupDirectory(): Directory {
  const dir = new Directory(Paths.document, BACKUP_DIR_NAME);
  if (!dir.exists) {
    dir.create({ intermediates: true, idempotent: true });
  }
  return dir;
}

function buildBackupFileName(exportedAt: string): string {
  const safeStamp = exportedAt.replace(/[:.]/g, '-');
  return `playwithpet-sqlite-backup-${safeStamp}.json`;
}

/**
 * Exports a complete, read-only JSON snapshot of SQLite pet & health tables
 * to the app's private document directory before any Firestore writes occur.
 */
export async function createLocalSqliteBackup(
  snapshot: LocalBackupSnapshot
): Promise<BackupCreateResult> {
  const fileName = buildBackupFileName(snapshot.exportedAt);
  const serialized = JSON.stringify(snapshot, null, 2);

  if (Platform.OS === 'web') {
    return {
      fileUri: `memory://${BACKUP_DIR_NAME}/${fileName}`,
      fileName,
      createdAt: snapshot.exportedAt,
      byteSize: serialized.length,
    };
  }

  const dir = getBackupDirectory();
  const backupFile = new File(dir, fileName);
  backupFile.create({ intermediates: true, overwrite: true });
  await backupFile.write(serialized, { encoding: 'utf8' });

  if (!backupFile.exists) {
    throw new Error('Local pre-migration backup file could not be verified on disk.');
  }

  return {
    fileUri: backupFile.uri,
    fileName,
    createdAt: snapshot.exportedAt,
    byteSize: backupFile.size || serialized.length,
  };
}
