import type {
  Appointment,
  FirestoreAppointmentDocument,
  FirestoreHealthRecordDocument,
  FirestoreMedicationDocument,
  FirestorePetDocument,
  FirestoreVaccinationDocument,
  HealthRecord,
  Medication,
  Pet,
  Vaccination,
} from '@/types';

export type MigrationEntityType =
  | 'pet'
  | 'healthRecord'
  | 'vaccination'
  | 'medication'
  | 'appointment';

export type RecordSyncStatus =
  | 'pending'
  | 'synced'
  | 'conflict'
  | 'failed'
  | 'skipped';

export type OverallBackupStatus =
  | 'never_backed_up'
  | 'synced'
  | 'partial'
  | 'conflict'
  | 'failed';

export type ConflictResolutionAction = 'keep_cloud' | 'overwrite_cloud' | 'skip';

export interface LocalPetDataSnapshot {
  pets: Pet[];
  healthRecords: HealthRecord[];
  vaccinations: Vaccination[];
  medications: Medication[];
  appointments: Appointment[];
}

export interface LocalBackupSnapshot {
  backupVersion: 1;
  appPackage: 'com.playwithpet.app';
  exportedAt: string;
  candidateOwnerUid: string;
  counts: {
    pets: number;
    healthRecords: number;
    vaccinations: number;
    medications: number;
    appointments: number;
  };
  data: LocalPetDataSnapshot;
}

export interface BackupCreateResult {
  fileUri: string;
  fileName: string;
  createdAt: string;
  byteSize: number;
}

export interface SyncStateRecord {
  entityType: MigrationEntityType;
  recordId: string;
  ownerUid: string;
  petId: string | null;
  payloadHash: string;
  syncStatus: RecordSyncStatus;
  lastError: string | null;
  lastAttemptAt: string;
  lastSyncedAt: string | null;
}

export interface CloudSyncSummary {
  ownerUid: string;
  status: OverallBackupStatus;
  lastSuccessAt: string | null;
  lastAttemptAt: string | null;
  lastBackupFileUri: string | null;
  syncedCount: number;
  skippedCount: number;
  failedCount: number;
  conflictCount: number;
  lastErrorMessage: string | null;
}

export interface MigrationInvalidRecord {
  entityType: MigrationEntityType;
  recordId: string;
  petId: string | null;
  label: string;
  reason: string;
}

export interface MigrationConflict {
  entityType: MigrationEntityType;
  recordId: string;
  petId: string;
  label: string;
  reason: string;
  localUpdatedOrCreatedAt: string;
  cloudUpdatedAt: string | null;
}

export interface MigrationFailureItem {
  entityType: MigrationEntityType;
  recordId: string;
  petId: string | null;
  label: string;
  errorMessage: string;
}

export type MigrationPhase =
  | 'idle'
  | 'preparing_backup'
  | 'validating'
  | 'checking_cloud'
  | 'uploading'
  | 'finalizing'
  | 'completed'
  | 'error';

export interface MigrationProgress {
  phase: MigrationPhase;
  message: string;
  processed: number;
  total: number;
}

export interface MigrationPreview {
  ownerUid: string;
  totalPets: number;
  demoPetCount: number;
  totalHealthRecords: number;
  totalVaccinations: number;
  totalMedications: number;
  totalAppointments: number;
  totalRecords: number;
  localMediaFileCount: number;
}

export interface MigrationRunResult {
  status: OverallBackupStatus;
  ownerUid: string;
  startedAt: string;
  completedAt: string;
  backup: BackupCreateResult | null;
  totalEvaluated: number;
  succeededCount: number;
  skippedCount: number;
  failedCount: number;
  conflictCount: number;
  invalidCount: number;
  conflicts: MigrationConflict[];
  invalidRecords: MigrationInvalidRecord[];
  failures: MigrationFailureItem[];
  errorMessage: string | null;
}

export type CloudDocumentPayload =
  | FirestorePetDocument
  | FirestoreHealthRecordDocument
  | FirestoreVaccinationDocument
  | FirestoreMedicationDocument
  | FirestoreAppointmentDocument;

export interface CloudDocumentCandidate {
  entityType: MigrationEntityType;
  recordId: string;
  petId: string;
  label: string;
  payloadHash: string;
  localTimestamp: string;
  document: CloudDocumentPayload;
}

export interface ExistingCloudSnapshot {
  exists: boolean;
  data: Record<string, unknown> | null;
  updatedAtIso: string | null;
}

export interface CloudSyncStore {
  getExistingDocument(
    uid: string,
    candidate: CloudDocumentCandidate
  ): Promise<ExistingCloudSnapshot>;
  commitBatch(
    uid: string,
    candidates: CloudDocumentCandidate[]
  ): Promise<void>;
}

export interface LocalSyncLedgerStore {
  getSyncStates(ownerUid: string): Promise<SyncStateRecord[]>;
  upsertSyncStates(records: SyncStateRecord[]): Promise<void>;
  getSummary(ownerUid: string): Promise<CloudSyncSummary>;
  saveSummary(summary: CloudSyncSummary): Promise<void>;
}

export type BackupWriter = (
  snapshot: LocalBackupSnapshot
) => Promise<BackupCreateResult>;
