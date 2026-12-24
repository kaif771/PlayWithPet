import assert from 'node:assert/strict';
import fs from 'node:fs';
import { createRequire } from 'node:module';
import path from 'node:path';
import test from 'node:test';

const require = createRequire(import.meta.url);
const {
  executeCloudMigration,
  buildMigrationPreview,
  computeCandidateContentHash,
} = require('../.tmp-test/services/migrationCore.js');

function createTimestampAdapter() {
  return {
    fromIsoOrNow: (iso) => ({ _kind: 'timestamp', iso: iso ?? 'now' }),
    serverNow: () => ({ _kind: 'serverTimestamp' }),
  };
}

function createInMemoryLedgerStore() {
  const states = new Map();
  const summaries = new Map();

  const key = (ownerUid, entityType, recordId) =>
    `${ownerUid}:${entityType}:${recordId}`;

  return {
    states,
    summaries,
    async getSyncStates(ownerUid) {
      return [...states.values()].filter((s) => s.ownerUid === ownerUid);
    },
    async upsertSyncStates(records) {
      for (const rec of records) {
        states.set(key(rec.ownerUid, rec.entityType, rec.recordId), { ...rec });
      }
    },
    async getSummary(ownerUid) {
      return (
        summaries.get(ownerUid) ?? {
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
        }
      );
    },
    async saveSummary(summary) {
      summaries.set(summary.ownerUid, { ...summary });
    },
  };
}

function createInMemoryCloudStore(options = {}) {
  const docs = new Map();
  let commitCalls = 0;

  const docPath = (uid, candidate) =>
    candidate.entityType === 'pet'
      ? `users/${uid}/pets/${candidate.recordId}`
      : `users/${uid}/pets/${candidate.petId}/${candidate.entityType}s/${candidate.recordId}`;

  const collectionPath = (uid, candidate) => {
    const map = {
      healthRecord: 'healthRecords',
      vaccination: 'vaccinations',
      medication: 'medications',
      appointment: 'appointments',
    };
    return candidate.entityType === 'pet'
      ? `users/${uid}/pets/${candidate.recordId}`
      : `users/${uid}/pets/${candidate.petId}/${map[candidate.entityType]}/${candidate.recordId}`;
  };

  return {
    docs,
    getCommitCalls: () => commitCalls,
    seedDoc(fullPath, data, updatedAtIso = '2026-01-01T00:00:00.000Z') {
      docs.set(fullPath, { data: { ...data }, updatedAtIso });
    },
    async getExistingDocument(uid, candidate) {
      if (options.onGet) {
        await options.onGet(uid, candidate);
      }
      const key = collectionPath(uid, candidate);
      const entry = docs.get(key);
      if (!entry) {
        return { exists: false, data: null, updatedAtIso: null };
      }
      return {
        exists: true,
        data: { ...entry.data },
        updatedAtIso: entry.updatedAtIso,
      };
    },
    async commitBatch(uid, candidates) {
      commitCalls += 1;
      if (options.onCommit) {
        await options.onCommit(commitCalls, uid, candidates);
      }
      for (const candidate of candidates) {
        assert.equal(candidate.document.ownerUid, uid);
        assert.equal(candidate.document.id, candidate.recordId);
        const key = collectionPath(uid, candidate);
        docs.set(key, {
          data: { ...candidate.document },
          updatedAtIso: new Date().toISOString(),
        });
      }
    },
  };
}

function createSampleSnapshot() {
  return {
    pets: [
      {
        id: 'pet-1',
        name: 'Milo',
        species: 'Dog',
        breed: 'Beagle',
        dateOfBirth: '2022-04-10',
        gender: 'Male',
        weight: 12.5,
        weightUnit: 'kg',
        color: 'Tricolor',
        photoUri: 'file:///data/user/0/com.playwithpet.app/files/petpal-media/milo.jpg',
        notes: 'Friendly and energetic',
        isDemo: false,
        createdAt: '2025-01-10T09:00:00.000Z',
        updatedAt: '2025-02-01T12:00:00.000Z',
      },
    ],
    healthRecords: [
      {
        id: 'hr-1',
        petId: 'pet-1',
        title: 'Annual Exam',
        recordType: 'General Checkup',
        description: 'Healthy vitals',
        date: '2025-02-15',
        veterinarianName: 'Dr. Patel',
        clinicName: 'Happy Paws Clinic',
        attachmentUri: 'file:///data/user/0/com.playwithpet.app/files/petpal-media/exam.pdf',
        createdAt: '2025-02-15T10:30:00.000Z',
      },
    ],
    vaccinations: [
      {
        id: 'vac-1',
        petId: 'pet-1',
        vaccineName: 'Rabies',
        administeredDate: '2025-01-20',
        nextDueDate: '2026-01-20',
        veterinarianName: 'Dr. Patel',
        notes: 'Annual booster',
        status: 'Up to date',
        reminderEnabled: true,
        notificationId: 'notif-vac-1',
        createdAt: '2025-01-20T08:00:00.000Z',
      },
    ],
    medications: [
      {
        id: 'med-1',
        petId: 'pet-1',
        medicationName: 'NexGard',
        dosage: '1 chew',
        frequency: 'Monthly',
        startDate: '2025-02-01',
        endDate: '2025-12-01',
        instructions: 'Give with food',
        reminderEnabled: true,
        reminderTime: '09:00',
        notificationId: 'notif-med-1',
        createdAt: '2025-02-01T09:00:00.000Z',
      },
    ],
    appointments: [
      {
        id: 'appt-1',
        petId: 'pet-1',
        appointmentTitle: 'Dental Cleaning',
        clinicName: 'Happy Paws Clinic',
        veterinarianName: 'Dr. Patel',
        appointmentDate: '2026-03-10',
        appointmentTime: '11:00',
        notes: 'Morning fast',
        status: 'Scheduled',
        reminderEnabled: true,
        notificationId: 'notif-appt-1',
        createdAt: '2025-02-20T14:00:00.000Z',
      },
    ],
  };
}

function createBackupTracker() {
  const backups = [];
  return {
    backups,
    writer: async (snapshot) => {
      backups.push(snapshot);
      return {
        fileUri: `file:///backups/backup-${backups.length}.json`,
        fileName: `backup-${backups.length}.json`,
        createdAt: snapshot.exportedAt,
        byteSize: JSON.stringify(snapshot).length,
      };
    },
  };
}

test('1. Empty database: creates pre-migration backup and finishes cleanly with 0 uploads', async () => {
  const emptySnapshot = {
    pets: [],
    healthRecords: [],
    vaccinations: [],
    medications: [],
    appointments: [],
  };
  const cloudStore = createInMemoryCloudStore();
  const ledgerStore = createInMemoryLedgerStore();
  const backupTracker = createBackupTracker();

  const result = await executeCloudMigration({
    ownerUid: 'uid-alice',
    snapshot: emptySnapshot,
    cloudStore,
    ledgerStore,
    backupWriter: backupTracker.writer,
    timestamps: createTimestampAdapter(),
  });

  assert.equal(result.status, 'synced');
  assert.equal(result.totalEvaluated, 0);
  assert.equal(result.succeededCount, 0);
  assert.equal(result.failedCount, 0);
  assert.equal(backupTracker.backups.length, 1);
  assert.equal(cloudStore.getCommitCalls(), 0);
});

test('2. Successful migration: preserves IDs, timestamps, ownerUid, local-only media metadata, and batch limits', async () => {
  const snapshot = createSampleSnapshot();
  const snapshotBefore = JSON.stringify(snapshot);
  const cloudStore = createInMemoryCloudStore();
  const ledgerStore = createInMemoryLedgerStore();
  const backupTracker = createBackupTracker();

  const preview = buildMigrationPreview('uid-alice', snapshot, true);
  assert.equal(preview.totalRecords, 5);
  assert.equal(preview.localMediaFileCount, 2);

  const result = await executeCloudMigration({
    ownerUid: 'uid-alice',
    snapshot,
    cloudStore,
    ledgerStore,
    backupWriter: backupTracker.writer,
    timestamps: createTimestampAdapter(),
    maxBatchSize: 2, // exercises multiple batches
  });

  assert.equal(result.status, 'synced');
  assert.equal(result.succeededCount, 5);
  assert.equal(result.skippedCount, 0);
  assert.equal(result.failedCount, 0);
  assert.equal(backupTracker.backups.length, 1);
  assert.equal(cloudStore.getCommitCalls(), 3); // 1 batch for pet, 2 batches for 4 children

  const cloudPet = cloudStore.docs.get('users/uid-alice/pets/pet-1')?.data;
  assert.equal(cloudPet.id, 'pet-1');
  assert.equal(cloudPet.ownerUid, 'uid-alice');
  assert.equal(cloudPet.localCreatedAt, '2025-01-10T09:00:00.000Z');
  assert.deepEqual(cloudPet.createdAt, {
    _kind: 'timestamp',
    iso: '2025-01-10T09:00:00.000Z',
  });
  assert.deepEqual(cloudPet.updatedAt, { _kind: 'serverTimestamp' });
  assert.deepEqual(cloudPet.photoMedia, {
    storageType: 'LOCAL',
    localUri: 'file:///data/user/0/com.playwithpet.app/files/petpal-media/milo.jpg',
    uploadStatus: 'NOT_UPLOADED',
    fileName: 'milo.jpg',
  });

  const cloudHr = cloudStore.docs.get(
    'users/uid-alice/pets/pet-1/healthRecords/hr-1'
  )?.data;
  assert.equal(cloudHr.attachmentMedia.storageType, 'LOCAL');
  assert.equal(cloudHr.attachmentMedia.uploadStatus, 'NOT_UPLOADED');

  // SQLite snapshot data and local notificationIds remain untouched
  assert.equal(JSON.stringify(snapshot), snapshotBefore);
});

test('3. Duplicate retry: re-running migration skips unchanged cloud records idempotently', async () => {
  const snapshot = createSampleSnapshot();
  const cloudStore = createInMemoryCloudStore();
  const ledgerStore = createInMemoryLedgerStore();
  const backupTracker = createBackupTracker();

  const first = await executeCloudMigration({
    ownerUid: 'uid-alice',
    snapshot,
    cloudStore,
    ledgerStore,
    backupWriter: backupTracker.writer,
    timestamps: createTimestampAdapter(),
  });
  assert.equal(first.succeededCount, 5);
  const commitsAfterFirst = cloudStore.getCommitCalls();

  const second = await executeCloudMigration({
    ownerUid: 'uid-alice',
    snapshot,
    cloudStore,
    ledgerStore,
    backupWriter: backupTracker.writer,
    timestamps: createTimestampAdapter(),
  });

  assert.equal(second.status, 'synced');
  assert.equal(second.succeededCount, 0);
  assert.equal(second.skippedCount, 5);
  assert.equal(second.failedCount, 0);
  assert.equal(cloudStore.getCommitCalls(), commitsAfterFirst);
});

test('4. Network failure: reports friendly offline message and marks failed records for retry', async () => {
  const snapshot = createSampleSnapshot();
  const cloudStore = createInMemoryCloudStore({
    onGet: async () => {
      const err = new Error('Failed to get document because the client is offline.');
      err.code = 'unavailable';
      throw err;
    },
  });
  const ledgerStore = createInMemoryLedgerStore();
  const backupTracker = createBackupTracker();

  const result = await executeCloudMigration({
    ownerUid: 'uid-alice',
    snapshot,
    cloudStore,
    ledgerStore,
    backupWriter: backupTracker.writer,
    timestamps: createTimestampAdapter(),
  });

  assert.equal(result.status, 'failed');
  assert.equal(result.succeededCount, 0);
  assert.equal(result.failedCount, 5);
  assert.match(result.errorMessage, /offline|unreachable/i);
  const summary = await ledgerStore.getSummary('uid-alice');
  assert.equal(summary.failedCount, 5);
  assert.equal(summary.status, 'failed');
});

test('5. Partial migration & retryFailedOnly: commits successful batches, isolates failures, and retries only failed items', async () => {
  const snapshot = createSampleSnapshot();
  let failThirdCommit = true;
  const committedIdsPerCall = [];

  const cloudStore = createInMemoryCloudStore({
    onCommit: async (callNum, _uid, candidates) => {
      if (failThirdCommit && callNum === 3) {
        const err = new Error('Deadline exceeded');
        err.code = 'deadline-exceeded';
        throw err;
      }
      committedIdsPerCall.push(candidates.map((c) => c.recordId));
    },
  });
  const ledgerStore = createInMemoryLedgerStore();
  const backupTracker = createBackupTracker();

  const partial = await executeCloudMigration({
    ownerUid: 'uid-alice',
    snapshot,
    cloudStore,
    ledgerStore,
    backupWriter: backupTracker.writer,
    timestamps: createTimestampAdapter(),
    maxBatchSize: 2, // batch 1: pet-1, batch 2: hr-1+vac-1, batch 3 (fails): med-1+appt-1
  });

  assert.equal(partial.status, 'partial');
  assert.equal(partial.succeededCount, 3);
  assert.equal(partial.failedCount, 2);

  // Now allow retry to succeed and retry only failed records
  failThirdCommit = false;
  committedIdsPerCall.length = 0;

  const retried = await executeCloudMigration({
    ownerUid: 'uid-alice',
    snapshot,
    cloudStore,
    ledgerStore,
    backupWriter: backupTracker.writer,
    timestamps: createTimestampAdapter(),
    retryFailedOnly: true,
    maxBatchSize: 2,
  });

  assert.equal(retried.status, 'synced');
  assert.equal(retried.succeededCount, 2);
  assert.equal(retried.failedCount, 0);
  // Ensure only the 2 failed child records (and their parent pet check if needed) were touched; pet-1 was skipped via hash match
  assert.deepEqual(committedIdsPerCall.flat(), ['med-1', 'appt-1']);
});

test('6. Invalid relationships: flags orphaned records without blocking valid pets/children', async () => {
  const snapshot = createSampleSnapshot();
  snapshot.healthRecords.push({
    id: 'hr-orphan',
    petId: 'pet-does-not-exist',
    title: 'Orphan Checkup',
    recordType: 'Other',
    description: null,
    date: '2025-03-01',
    veterinarianName: null,
    clinicName: null,
    attachmentUri: null,
    createdAt: '2025-03-01T10:00:00.000Z',
  });

  const cloudStore = createInMemoryCloudStore();
  const ledgerStore = createInMemoryLedgerStore();
  const backupTracker = createBackupTracker();

  const result = await executeCloudMigration({
    ownerUid: 'uid-alice',
    snapshot,
    cloudStore,
    ledgerStore,
    backupWriter: backupTracker.writer,
    timestamps: createTimestampAdapter(),
  });

  assert.equal(result.status, 'partial');
  assert.equal(result.succeededCount, 5);
  assert.equal(result.invalidCount, 1);
  assert.equal(result.failedCount, 1);
  assert.equal(result.invalidRecords[0].recordId, 'hr-orphan');
  assert.equal(
    cloudStore.docs.has('users/uid-alice/pets/pet-does-not-exist/healthRecords/hr-orphan'),
    false
  );
});

test('7. Conflict detection: refuses blind overwrite when cloud doc differs, supports explicit resolution', async () => {
  const snapshot = createSampleSnapshot();
  const cloudStore = createInMemoryCloudStore();
  const ledgerStore = createInMemoryLedgerStore();
  const backupTracker = createBackupTracker();

  // Seed existing cloud doc with different pet name that was never synced from this device
  cloudStore.seedDoc(
    'users/uid-alice/pets/pet-1',
    {
      id: 'pet-1',
      ownerUid: 'uid-alice',
      name: 'Milo Cloud Edited',
      species: 'Dog',
      breed: 'Beagle',
      dateOfBirth: '2022-04-10',
      gender: 'Male',
      weight: 13.0,
      weightUnit: 'kg',
      color: 'Tricolor',
      photoMedia: null,
      notes: 'Edited on another device',
      isDemo: false,
      localCreatedAt: '2025-01-10T09:00:00.000Z',
      localUpdatedAt: '2025-02-05T12:00:00.000Z',
      createdAt: { _kind: 'timestamp', iso: '2025-01-10T09:00:00.000Z' },
    },
    '2025-02-05T12:00:00.000Z'
  );

  const conflictRun = await executeCloudMigration({
    ownerUid: 'uid-alice',
    snapshot,
    cloudStore,
    ledgerStore,
    backupWriter: backupTracker.writer,
    timestamps: createTimestampAdapter(),
  });

  assert.equal(conflictRun.status, 'conflict');
  assert.equal(conflictRun.conflictCount, 1);
  assert.equal(conflictRun.conflicts[0].recordId, 'pet-1');
  // Existing cloud copy must NOT be overwritten blindly
  assert.equal(
    cloudStore.docs.get('users/uid-alice/pets/pet-1')?.data.name,
    'Milo Cloud Edited'
  );

  // Also verify hash changes only when content changes
  assert.notEqual(
    computeCandidateContentHash('pet', cloudStore.docs.get('users/uid-alice/pets/pet-1').data),
    computeCandidateContentHash('pet', {
      ...cloudStore.docs.get('users/uid-alice/pets/pet-1').data,
      name: 'Milo',
    })
  );

  // Now resolve explicitly with overwrite_cloud
  const resolvedRun = await executeCloudMigration({
    ownerUid: 'uid-alice',
    snapshot,
    cloudStore,
    ledgerStore,
    backupWriter: backupTracker.writer,
    timestamps: createTimestampAdapter(),
    conflictResolutions: { 'pet:pet-1': 'overwrite_cloud' },
  });

  assert.equal(resolvedRun.status, 'synced');
  assert.equal(
    cloudStore.docs.get('users/uid-alice/pets/pet-1')?.data.name,
    'Milo'
  );
  // Original cloud createdAt preserved on update
  assert.deepEqual(
    cloudStore.docs.get('users/uid-alice/pets/pet-1')?.data.createdAt,
    { _kind: 'timestamp', iso: '2025-01-10T09:00:00.000Z' }
  );
});

test('8. User ownership & security rules: requires authenticated UID, blocks mismatched ownerUid, enforces strict rules', async () => {
  const snapshot = createSampleSnapshot();
  const cloudStore = createInMemoryCloudStore();
  const ledgerStore = createInMemoryLedgerStore();
  const backupTracker = createBackupTracker();

  await assert.rejects(
    executeCloudMigration({
      ownerUid: '',
      snapshot,
      cloudStore,
      ledgerStore,
      backupWriter: backupTracker.writer,
      timestamps: createTimestampAdapter(),
    }),
    /authenticated Firebase user/i
  );

  // Cloud doc owned by another UID must be rejected
  cloudStore.seedDoc('users/uid-alice/pets/pet-1', {
    id: 'pet-1',
    ownerUid: 'uid-bob',
    name: 'Milo',
  });

  const mismatchResult = await executeCloudMigration({
    ownerUid: 'uid-alice',
    snapshot,
    cloudStore,
    ledgerStore,
    backupWriter: backupTracker.writer,
    timestamps: createTimestampAdapter(),
  });

  assert.equal(mismatchResult.failedCount > 0, true);
  assert.match(mismatchResult.failures[0].errorMessage, /another UID/i);

  // Static verification of firestore.rules
  const rulesText = fs.readFileSync(
    path.join(process.cwd(), 'firestore.rules'),
    'utf8'
  );
  assert.equal(rulesText.includes('allow read, write: if true'), false);
  assert.match(rulesText, /function isSignedIn\(\)/);
  assert.match(rulesText, /return request\.auth != null;/);
  assert.match(rulesText, /function isOwner\(uid\)/);
  assert.match(rulesText, /return isSignedIn\(\) && request\.auth\.uid == uid;/);
  assert.match(rulesText, /match \/users\/\{uid\}/);
  assert.match(rulesText, /match \/pets\/\{petId\}/);
  assert.match(rulesText, /match \/healthRecords\/\{recordId\}/);
  assert.match(rulesText, /match \/vaccinations\/\{vaccinationId\}/);
  assert.match(rulesText, /match \/medications\/\{medicationId\}/);
  assert.match(rulesText, /match \/appointments\/\{appointmentId\}/);
});

test('9. SQLite data preservation: demo exclusion and partial failures never mutate or delete local records', async () => {
  const snapshot = createSampleSnapshot();
  snapshot.pets.push({
    id: 'pet-bruno-demo',
    name: 'Bruno',
    species: 'Dog',
    breed: 'Golden Retriever',
    dateOfBirth: '2024-06-15',
    gender: 'Male',
    weight: 29.5,
    weightUnit: 'kg',
    color: 'Golden',
    photoUri: null,
    notes: 'Demo pet',
    isDemo: true,
    createdAt: '2025-01-01T00:00:00.000Z',
    updatedAt: '2025-01-01T00:00:00.000Z',
  });
  const frozenSnapshotCopy = JSON.stringify(snapshot);

  const cloudStore = createInMemoryCloudStore();
  const ledgerStore = createInMemoryLedgerStore();
  const backupTracker = createBackupTracker();

  const res = await executeCloudMigration({
    ownerUid: 'uid-alice',
    snapshot,
    cloudStore,
    ledgerStore,
    backupWriter: backupTracker.writer,
    timestamps: createTimestampAdapter(),
    includeDemoPets: false,
  });

  assert.equal(res.succeededCount, 5);
  assert.equal(cloudStore.docs.has('users/uid-alice/pets/pet-bruno-demo'), false);
  // Original snapshot including demo pet and local notificationIds remains completely preserved
  assert.equal(JSON.stringify(snapshot), frozenSnapshotCopy);
});
