import { getDatabase } from '@/database/database';
import type {
  CloudSyncSummary,
  LocalSyncLedgerStore,
  MigrationEntityType,
  RecordSyncStatus,
  SyncStateRecord,
} from '@/types/migration';

interface MigrationSyncRow {
  entityType: string;
  recordId: string;
  ownerUid: string;
  petId: string | null;
  payloadHash: string;
  syncStatus: string;
  lastError: string | null;
  lastAttemptAt: string;
  lastSyncedAt: string | null;
}

const SUMMARY_KEY_PREFIX = 'cloud_backup_meta_v1:';

function mapRow(row: MigrationSyncRow): SyncStateRecord {
  return {
    entityType: row.entityType as MigrationEntityType,
    recordId: row.recordId,
    ownerUid: row.ownerUid,
    petId: row.petId ?? null,
    payloadHash: row.payloadHash,
    syncStatus: row.syncStatus as RecordSyncStatus,
    lastError: row.lastError ?? null,
    lastAttemptAt: row.lastAttemptAt,
    lastSyncedAt: row.lastSyncedAt ?? null,
  };
}

export function createDefaultSyncSummary(ownerUid: string): CloudSyncSummary {
  return {
    ownerUid,
    status: 'never_backed_up',
    lastSuccessAt: null,
    lastAttemptAt: null,
    lastBackupFileUri: null,
    syncedCount: 0,
    skippedCount: 0,
    failedCount: 0,
    conflictCount: 0,
    lastErrorMessage: null,
  };
}

export async function getSyncStatesForOwner(
  ownerUid: string
): Promise<SyncStateRecord[]> {
  if (!ownerUid) return [];
  const db = await getDatabase();
  const rows = await db.getAllAsync<MigrationSyncRow>(
    'SELECT * FROM migration_sync_state WHERE ownerUid = ?;',
    [ownerUid]
  );
  return rows.map(mapRow);
}

export async function upsertSyncStates(
  records: SyncStateRecord[]
): Promise<void> {
  if (records.length === 0) return;
  const db = await getDatabase();

  await db.withTransactionAsync(async () => {
    for (const record of records) {
      await db.runAsync(
        `INSERT OR REPLACE INTO migration_sync_state (
          entityType, recordId, ownerUid, petId, payloadHash,
          syncStatus, lastError, lastAttemptAt, lastSyncedAt
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?);`,
        [
          record.entityType,
          record.recordId,
          record.ownerUid,
          record.petId ?? null,
          record.payloadHash,
          record.syncStatus,
          record.lastError ?? null,
          record.lastAttemptAt,
          record.lastSyncedAt ?? null,
        ]
      );
    }
  });
}

export async function getCloudSyncSummaryForOwner(
  ownerUid: string
): Promise<CloudSyncSummary> {
  if (!ownerUid) {
    return createDefaultSyncSummary('');
  }
  const db = await getDatabase();
  const row = await db.getFirstAsync<{ value: string }>(
    'SELECT value FROM app_metadata WHERE key = ?;',
    [`${SUMMARY_KEY_PREFIX}${ownerUid}`]
  );

  if (!row?.value) {
    return createDefaultSyncSummary(ownerUid);
  }

  try {
    const parsed = JSON.parse(row.value) as Partial<CloudSyncSummary>;
    return {
      ...createDefaultSyncSummary(ownerUid),
      ...parsed,
      ownerUid,
    };
  } catch {
    return createDefaultSyncSummary(ownerUid);
  }
}

export async function saveCloudSyncSummaryForOwner(
  summary: CloudSyncSummary
): Promise<void> {
  if (!summary.ownerUid) return;
  const db = await getDatabase();
  await db.runAsync(
    'INSERT OR REPLACE INTO app_metadata (key, value) VALUES (?, ?);',
    [`${SUMMARY_KEY_PREFIX}${summary.ownerUid}`, JSON.stringify(summary)]
  );
}

export const sqliteSyncLedgerStore: LocalSyncLedgerStore = {
  getSyncStates: getSyncStatesForOwner,
  upsertSyncStates,
  getSummary: getCloudSyncSummaryForOwner,
  saveSummary: saveCloudSyncSummaryForOwner,
};
