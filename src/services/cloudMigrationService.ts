import * as appointmentRepo from '@/database/repositories/appointmentRepository';
import * as healthRecordRepo from '@/database/repositories/healthRecordRepository';
import * as medicationRepo from '@/database/repositories/medicationRepository';
import * as migrationSyncRepo from '@/database/repositories/migrationSyncRepository';
import * as petRepo from '@/database/repositories/petRepository';
import * as vaccinationRepo from '@/database/repositories/vaccinationRepository';
import { getCurrentUser } from '@/services/authService';
import { createLocalSqliteBackup } from '@/services/backupService';
import {
  firestoreCloudSyncStore,
  firestoreTimestampAdapter,
} from '@/services/firestoreSyncStore';
import {
  buildMigrationPreview,
  executeCloudMigration,
} from '@/services/migrationCore';
import type {
  CloudSyncSummary,
  ConflictResolutionAction,
  LocalPetDataSnapshot,
  MigrationPreview,
  MigrationProgress,
  MigrationRunResult,
  SyncStateRecord,
} from '@/types/migration';

let activeMigrationPromise: Promise<MigrationRunResult> | null = null;

async function readLocalSnapshot(): Promise<LocalPetDataSnapshot> {
  const [pets, healthRecords, vaccinations, medications, appointments] =
    await Promise.all([
      petRepo.getAllPets(),
      healthRecordRepo.getAllHealthRecords(),
      vaccinationRepo.getAllVaccinations(),
      medicationRepo.getAllMedications(),
      appointmentRepo.getAllAppointments(),
    ]);

  return {
    pets,
    healthRecords,
    vaccinations,
    medications,
    appointments,
  };
}

export function isCloudMigrationInProgress(): boolean {
  return activeMigrationPromise !== null;
}

export async function getCloudBackupPreview(
  ownerUid: string,
  includeDemoPets = true
): Promise<MigrationPreview> {
  const snapshot = await readLocalSnapshot();
  return buildMigrationPreview(ownerUid, snapshot, includeDemoPets);
}

export async function getCloudSyncSummary(
  ownerUid: string
): Promise<CloudSyncSummary> {
  return migrationSyncRepo.getCloudSyncSummaryForOwner(ownerUid);
}

export async function getCloudSyncStates(
  ownerUid: string
): Promise<SyncStateRecord[]> {
  return migrationSyncRepo.getSyncStatesForOwner(ownerUid);
}

export interface RunBackupRequestOptions {
  includeDemoPets?: boolean;
  retryFailedOnly?: boolean;
  conflictResolutions?: Record<string, ConflictResolutionAction>;
  onProgress?: (progress: MigrationProgress) => void;
}

export async function runCloudBackupMigration(
  options: RunBackupRequestOptions = {}
): Promise<MigrationRunResult> {
  if (activeMigrationPromise) {
    throw new Error(
      'A cloud backup is already in progress. Please wait for it to finish.'
    );
  }

  const currentUser = getCurrentUser();
  if (!currentUser?.uid) {
    throw new Error(
      'Please sign in with your Google account before backing up to Cloud Firestore.'
    );
  }

  const run = async (): Promise<MigrationRunResult> => {
    const snapshot = await readLocalSnapshot();
    return executeCloudMigration({
      ownerUid: currentUser.uid,
      snapshot,
      cloudStore: firestoreCloudSyncStore,
      ledgerStore: migrationSyncRepo.sqliteSyncLedgerStore,
      backupWriter: createLocalSqliteBackup,
      timestamps: firestoreTimestampAdapter,
      includeDemoPets: options.includeDemoPets ?? true,
      retryFailedOnly: options.retryFailedOnly ?? false,
      conflictResolutions: options.conflictResolutions,
      onProgress: options.onProgress,
    });
  };

  activeMigrationPromise = run();
  try {
    return await activeMigrationPromise;
  } finally {
    activeMigrationPromise = null;
  }
}

export async function retryFailedCloudBackup(
  options: Omit<RunBackupRequestOptions, 'retryFailedOnly'> = {}
): Promise<MigrationRunResult> {
  return runCloudBackupMigration({
    ...options,
    retryFailedOnly: true,
  });
}
