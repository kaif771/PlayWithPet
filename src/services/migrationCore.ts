import type { FirestoreDateValue } from '@/types/firestore';
import type {
  Appointment,
  HealthRecord,
  Medication,
  Pet,
  Vaccination,
} from '@/types';
import type {
  BackupWriter,
  CloudDocumentCandidate,
  CloudDocumentPayload,
  CloudSyncStore,
  CloudSyncSummary,
  ConflictResolutionAction,
  ExistingCloudSnapshot,
  LocalBackupSnapshot,
  LocalPetDataSnapshot,
  LocalSyncLedgerStore,
  MigrationConflict,
  MigrationEntityType,
  MigrationFailureItem,
  MigrationInvalidRecord,
  MigrationPreview,
  MigrationProgress,
  MigrationRunResult,
  OverallBackupStatus,
  SyncStateRecord,
} from '@/types/migration';
import { buildLocalMediaMetadata } from '../utils/mediaMetadata';

export const FIRESTORE_SAFE_BATCH_LIMIT = 250;

export interface TimestampAdapter {
  fromIsoOrNow: (isoString: string | null | undefined) => FirestoreDateValue;
  serverNow: () => FirestoreDateValue;
}

export interface ExecuteMigrationOptions {
  ownerUid: string;
  snapshot: LocalPetDataSnapshot;
  cloudStore: CloudSyncStore;
  ledgerStore: LocalSyncLedgerStore;
  backupWriter: BackupWriter;
  timestamps: TimestampAdapter;
  includeDemoPets?: boolean;
  retryFailedOnly?: boolean;
  maxBatchSize?: number;
  conflictResolutions?: Record<string, ConflictResolutionAction>;
  onProgress?: (progress: MigrationProgress) => void;
}

function ledgerKey(entityType: MigrationEntityType, recordId: string): string {
  return `${entityType}:${recordId}`;
}

function canonicalizeValue(value: unknown): unknown {
  if (Array.isArray(value)) {
    return value.map((item) => canonicalizeValue(item));
  }
  if (value !== null && typeof value === 'object') {
    const record = value as Record<string, unknown>;
    const sorted: Record<string, unknown> = {};
    for (const key of Object.keys(record).sort()) {
      const next = record[key];
      if (next !== undefined) {
        sorted[key] = canonicalizeValue(next);
      }
    }
    return sorted;
  }
  return value;
}

/**
 * Computes a deterministic 64-bit FNV-1a hex digest across Hermes and Node
 * without external crypto dependencies.
 */
export function computeDeterministicHash(value: unknown): string {
  const input = JSON.stringify(canonicalizeValue(value));
  let h1 = 0x811c9dc5;
  let h2 = 0x9e3779b9;
  for (let i = 0; i < input.length; i += 1) {
    const code = input.charCodeAt(i);
    h1 ^= code;
    h1 = Math.imul(h1, 0x01000193);
    h2 ^= code + (i & 0xff);
    h2 = Math.imul(h2, 0x85ebca6b);
  }
  return (
    (h1 >>> 0).toString(16).padStart(8, '0') +
    (h2 >>> 0).toString(16).padStart(8, '0')
  );
}

/**
 * Extracts only domain/ownership fields (excluding server-managed createdAt/updatedAt)
 * so local and cloud payloads produce identical hashes when content matches.
 */
export function computeCandidateContentHash(
  entityType: MigrationEntityType,
  doc: Record<string, unknown>
): string {
  switch (entityType) {
    case 'pet':
      return computeDeterministicHash({
        id: doc.id ?? null,
        ownerUid: doc.ownerUid ?? null,
        name: doc.name ?? null,
        species: doc.species ?? null,
        breed: doc.breed ?? null,
        dateOfBirth: doc.dateOfBirth ?? null,
        gender: doc.gender ?? null,
        weight: doc.weight ?? null,
        weightUnit: doc.weightUnit ?? null,
        color: doc.color ?? null,
        photoMedia: doc.photoMedia ?? null,
        notes: doc.notes ?? null,
        isDemo: Boolean(doc.isDemo),
        localCreatedAt: doc.localCreatedAt ?? null,
        localUpdatedAt: doc.localUpdatedAt ?? null,
      });
    case 'healthRecord':
      return computeDeterministicHash({
        id: doc.id ?? null,
        ownerUid: doc.ownerUid ?? null,
        petId: doc.petId ?? null,
        title: doc.title ?? null,
        recordType: doc.recordType ?? null,
        description: doc.description ?? null,
        date: doc.date ?? null,
        veterinarianName: doc.veterinarianName ?? null,
        clinicName: doc.clinicName ?? null,
        attachmentMedia: doc.attachmentMedia ?? null,
        localCreatedAt: doc.localCreatedAt ?? null,
      });
    case 'vaccination':
      return computeDeterministicHash({
        id: doc.id ?? null,
        ownerUid: doc.ownerUid ?? null,
        petId: doc.petId ?? null,
        vaccineName: doc.vaccineName ?? null,
        administeredDate: doc.administeredDate ?? null,
        nextDueDate: doc.nextDueDate ?? null,
        veterinarianName: doc.veterinarianName ?? null,
        notes: doc.notes ?? null,
        status: doc.status ?? null,
        reminderEnabled: Boolean(doc.reminderEnabled),
        localCreatedAt: doc.localCreatedAt ?? null,
      });
    case 'medication':
      return computeDeterministicHash({
        id: doc.id ?? null,
        ownerUid: doc.ownerUid ?? null,
        petId: doc.petId ?? null,
        medicationName: doc.medicationName ?? null,
        dosage: doc.dosage ?? null,
        frequency: doc.frequency ?? null,
        startDate: doc.startDate ?? null,
        endDate: doc.endDate ?? null,
        instructions: doc.instructions ?? null,
        reminderEnabled: Boolean(doc.reminderEnabled),
        reminderTime: doc.reminderTime ?? null,
        localCreatedAt: doc.localCreatedAt ?? null,
      });
    case 'appointment':
      return computeDeterministicHash({
        id: doc.id ?? null,
        ownerUid: doc.ownerUid ?? null,
        petId: doc.petId ?? null,
        appointmentTitle: doc.appointmentTitle ?? null,
        clinicName: doc.clinicName ?? null,
        veterinarianName: doc.veterinarianName ?? null,
        appointmentDate: doc.appointmentDate ?? null,
        appointmentTime: doc.appointmentTime ?? null,
        notes: doc.notes ?? null,
        status: doc.status ?? null,
        reminderEnabled: Boolean(doc.reminderEnabled),
        localCreatedAt: doc.localCreatedAt ?? null,
      });
  }
}

export function buildMigrationPreview(
  ownerUid: string,
  snapshot: LocalPetDataSnapshot,
  includeDemoPets = true
): MigrationPreview {
  const demoPets = snapshot.pets.filter((p) => p.isDemo);
  const includedPets = includeDemoPets
    ? snapshot.pets
    : snapshot.pets.filter((p) => !p.isDemo);
  const includedPetIds = new Set(includedPets.map((p) => p.id));

  const healthRecords = snapshot.healthRecords.filter((r) =>
    includedPetIds.has(r.petId)
  );
  const vaccinations = snapshot.vaccinations.filter((v) =>
    includedPetIds.has(v.petId)
  );
  const medications = snapshot.medications.filter((m) =>
    includedPetIds.has(m.petId)
  );
  const appointments = snapshot.appointments.filter((a) =>
    includedPetIds.has(a.petId)
  );

  const localMediaFileCount =
    includedPets.filter((p) => Boolean(p.photoUri?.trim())).length +
    healthRecords.filter((r) => Boolean(r.attachmentUri?.trim())).length;

  return {
    ownerUid,
    totalPets: includedPets.length,
    demoPetCount: demoPets.length,
    totalHealthRecords: healthRecords.length,
    totalVaccinations: vaccinations.length,
    totalMedications: medications.length,
    totalAppointments: appointments.length,
    totalRecords:
      includedPets.length +
      healthRecords.length +
      vaccinations.length +
      medications.length +
      appointments.length,
    localMediaFileCount,
  };
}

export function mapFirestoreErrorToMessage(error: unknown): string {
  const code =
    typeof error === 'object' && error !== null && 'code' in error
      ? String((error as { code?: unknown }).code ?? '')
      : '';
  const rawMessage =
    error instanceof Error ? error.message : String(error ?? '');
  const lowered = `${code} ${rawMessage}`.toLowerCase();

  if (
    lowered.includes('unavailable') ||
    lowered.includes('network') ||
    lowered.includes('offline') ||
    lowered.includes('failed to get document because the client is offline')
  ) {
    return 'You appear to be offline or Cloud Firestore is unreachable. Your local SQLite data is safe; retry when back online.';
  }
  if (lowered.includes('permission-denied')) {
    return 'Cloud Firestore permission denied. Verify security rules enforce your UID and your session is active.';
  }
  if (lowered.includes('unauthenticated')) {
    return 'Your authentication session expired. Sign in with Google again and retry.';
  }
  if (lowered.includes('deadline-exceeded') || lowered.includes('timeout')) {
    return 'Cloud Firestore request timed out. Check your internet connection and retry failed records.';
  }
  if (lowered.includes('resource-exhausted')) {
    return 'Firestore Spark quota temporarily reached. Try again later; local records remain safe.';
  }
  return rawMessage || 'Cloud Firestore sync failed unexpectedly.';
}

function buildBackupSnapshot(
  ownerUid: string,
  snapshot: LocalPetDataSnapshot,
  exportedAt: string
): LocalBackupSnapshot {
  return {
    backupVersion: 1,
    appPackage: 'com.playwithpet.app',
    exportedAt,
    candidateOwnerUid: ownerUid,
    counts: {
      pets: snapshot.pets.length,
      healthRecords: snapshot.healthRecords.length,
      vaccinations: snapshot.vaccinations.length,
      medications: snapshot.medications.length,
      appointments: snapshot.appointments.length,
    },
    data: {
      pets: snapshot.pets.map((p) => ({ ...p })),
      healthRecords: snapshot.healthRecords.map((r) => ({ ...r })),
      vaccinations: snapshot.vaccinations.map((v) => ({ ...v })),
      medications: snapshot.medications.map((m) => ({ ...m })),
      appointments: snapshot.appointments.map((a) => ({ ...a })),
    },
  };
}

function validateAndBuildPetCandidate(
  ownerUid: string,
  pet: Pet,
  timestamps: TimestampAdapter
):
  | { valid: true; candidate: CloudDocumentCandidate }
  | { valid: false; invalid: MigrationInvalidRecord } {
  const id = pet.id?.trim();
  const name = pet.name?.trim();
  const species = pet.species?.trim();
  const breed = pet.breed?.trim();

  if (!id || !name || !species || breed === undefined || breed === null || !pet.dateOfBirth?.trim()) {
    return {
      valid: false,
      invalid: {
        entityType: 'pet',
        recordId: pet.id || 'unknown',
        petId: pet.id || null,
        label: pet.name || pet.id || 'Unnamed Pet',
        reason: 'Missing required pet fields (id, name, species, breed, or dateOfBirth).',
      },
    };
  }

  const document: CloudDocumentPayload = {
    id,
    ownerUid,
    name,
    species: pet.species,
    breed,
    dateOfBirth: pet.dateOfBirth.trim(),
    gender: pet.gender,
    weight: Number(pet.weight),
    weightUnit: pet.weightUnit,
    color: pet.color ?? null,
    photoMedia: buildLocalMediaMetadata(pet.photoUri),
    notes: pet.notes ?? null,
    isDemo: Boolean(pet.isDemo),
    localCreatedAt: pet.createdAt || new Date().toISOString(),
    localUpdatedAt: pet.updatedAt || pet.createdAt || new Date().toISOString(),
    createdAt: timestamps.fromIsoOrNow(pet.createdAt),
    updatedAt: timestamps.serverNow(),
  };

  return {
    valid: true,
    candidate: {
      entityType: 'pet',
      recordId: id,
      petId: id,
      label: name,
      payloadHash: computeCandidateContentHash(
        'pet',
        document as unknown as Record<string, unknown>
      ),
      localTimestamp: document.localUpdatedAt,
      document,
    },
  };
}

function validateParentPet(
  entityType: Exclude<MigrationEntityType, 'pet'>,
  recordId: string,
  petId: string,
  label: string,
  allLocalPetIds: Set<string>,
  validPetIds: Set<string>
): MigrationInvalidRecord | null {
  if (!petId || !allLocalPetIds.has(petId)) {
    return {
      entityType,
      recordId: recordId || 'unknown',
      petId: petId || null,
      label,
      reason: `Orphaned ${entityType}: parent pet "${petId || 'missing'}" does not exist in SQLite.`,
    };
  }
  if (!validPetIds.has(petId)) {
    return {
      entityType,
      recordId: recordId || 'unknown',
      petId,
      label,
      reason: `Parent pet "${petId}" failed validation, so dependent record cannot be uploaded.`,
    };
  }
  return null;
}

function validateAndBuildHealthRecordCandidate(
  ownerUid: string,
  record: HealthRecord,
  allLocalPetIds: Set<string>,
  validPetIds: Set<string>,
  timestamps: TimestampAdapter
):
  | { valid: true; candidate: CloudDocumentCandidate }
  | { valid: false; invalid: MigrationInvalidRecord } {
  const id = record.id?.trim();
  const title = record.title?.trim();
  const label = title || id || 'Health Record';

  const parentError = validateParentPet(
    'healthRecord',
    id,
    record.petId,
    label,
    allLocalPetIds,
    validPetIds
  );
  if (parentError) return { valid: false, invalid: parentError };

  if (!id || !title || !record.recordType?.trim() || !record.date?.trim()) {
    return {
      valid: false,
      invalid: {
        entityType: 'healthRecord',
        recordId: record.id || 'unknown',
        petId: record.petId,
        label,
        reason: 'Missing required health record fields (id, title, recordType, or date).',
      },
    };
  }

  const document: CloudDocumentPayload = {
    id,
    ownerUid,
    petId: record.petId,
    title,
    recordType: record.recordType,
    description: record.description ?? null,
    date: record.date.trim(),
    veterinarianName: record.veterinarianName ?? null,
    clinicName: record.clinicName ?? null,
    attachmentMedia: buildLocalMediaMetadata(record.attachmentUri),
    localCreatedAt: record.createdAt || new Date().toISOString(),
    createdAt: timestamps.fromIsoOrNow(record.createdAt),
    updatedAt: timestamps.serverNow(),
  };

  return {
    valid: true,
    candidate: {
      entityType: 'healthRecord',
      recordId: id,
      petId: record.petId,
      label,
      payloadHash: computeCandidateContentHash(
        'healthRecord',
        document as unknown as Record<string, unknown>
      ),
      localTimestamp: document.localCreatedAt,
      document,
    },
  };
}

function validateAndBuildVaccinationCandidate(
  ownerUid: string,
  vac: Vaccination,
  allLocalPetIds: Set<string>,
  validPetIds: Set<string>,
  timestamps: TimestampAdapter
):
  | { valid: true; candidate: CloudDocumentCandidate }
  | { valid: false; invalid: MigrationInvalidRecord } {
  const id = vac.id?.trim();
  const vaccineName = vac.vaccineName?.trim();
  const label = vaccineName || id || 'Vaccination';

  const parentError = validateParentPet(
    'vaccination',
    id,
    vac.petId,
    label,
    allLocalPetIds,
    validPetIds
  );
  if (parentError) return { valid: false, invalid: parentError };

  if (!id || !vaccineName || !vac.administeredDate?.trim()) {
    return {
      valid: false,
      invalid: {
        entityType: 'vaccination',
        recordId: vac.id || 'unknown',
        petId: vac.petId,
        label,
        reason: 'Missing required vaccination fields (id, vaccineName, or administeredDate).',
      },
    };
  }

  const document: CloudDocumentPayload = {
    id,
    ownerUid,
    petId: vac.petId,
    vaccineName,
    administeredDate: vac.administeredDate.trim(),
    nextDueDate: vac.nextDueDate ?? null,
    veterinarianName: vac.veterinarianName ?? null,
    notes: vac.notes ?? null,
    status: vac.status,
    reminderEnabled: Boolean(vac.reminderEnabled),
    localCreatedAt: vac.createdAt || new Date().toISOString(),
    createdAt: timestamps.fromIsoOrNow(vac.createdAt),
    updatedAt: timestamps.serverNow(),
  };

  return {
    valid: true,
    candidate: {
      entityType: 'vaccination',
      recordId: id,
      petId: vac.petId,
      label,
      payloadHash: computeCandidateContentHash(
        'vaccination',
        document as unknown as Record<string, unknown>
      ),
      localTimestamp: document.localCreatedAt,
      document,
    },
  };
}

function validateAndBuildMedicationCandidate(
  ownerUid: string,
  med: Medication,
  allLocalPetIds: Set<string>,
  validPetIds: Set<string>,
  timestamps: TimestampAdapter
):
  | { valid: true; candidate: CloudDocumentCandidate }
  | { valid: false; invalid: MigrationInvalidRecord } {
  const id = med.id?.trim();
  const medicationName = med.medicationName?.trim();
  const label = medicationName || id || 'Medication';

  const parentError = validateParentPet(
    'medication',
    id,
    med.petId,
    label,
    allLocalPetIds,
    validPetIds
  );
  if (parentError) return { valid: false, invalid: parentError };

  if (!id || !medicationName || typeof med.dosage !== 'string' || !med.dosage.trim()) {
    return {
      valid: false,
      invalid: {
        entityType: 'medication',
        recordId: med.id || 'unknown',
        petId: med.petId,
        label,
        reason: 'Missing required medication fields (id, medicationName, or dosage).',
      },
    };
  }

  const document: CloudDocumentPayload = {
    id,
    ownerUid,
    petId: med.petId,
    medicationName,
    dosage: med.dosage.trim(),
    frequency: med.frequency,
    startDate: med.startDate.trim(),
    endDate: med.endDate ?? null,
    instructions: med.instructions ?? null,
    reminderEnabled: Boolean(med.reminderEnabled),
    reminderTime: med.reminderTime ?? null,
    localCreatedAt: med.createdAt || new Date().toISOString(),
    createdAt: timestamps.fromIsoOrNow(med.createdAt),
    updatedAt: timestamps.serverNow(),
  };

  return {
    valid: true,
    candidate: {
      entityType: 'medication',
      recordId: id,
      petId: med.petId,
      label,
      payloadHash: computeCandidateContentHash(
        'medication',
        document as unknown as Record<string, unknown>
      ),
      localTimestamp: document.localCreatedAt,
      document,
    },
  };
}

function validateAndBuildAppointmentCandidate(
  ownerUid: string,
  appt: Appointment,
  allLocalPetIds: Set<string>,
  validPetIds: Set<string>,
  timestamps: TimestampAdapter
):
  | { valid: true; candidate: CloudDocumentCandidate }
  | { valid: false; invalid: MigrationInvalidRecord } {
  const id = appt.id?.trim();
  const appointmentTitle = appt.appointmentTitle?.trim();
  const label = appointmentTitle || id || 'Appointment';

  const parentError = validateParentPet(
    'appointment',
    id,
    appt.petId,
    label,
    allLocalPetIds,
    validPetIds
  );
  if (parentError) return { valid: false, invalid: parentError };

  if (!id || !appointmentTitle || !appt.appointmentDate?.trim()) {
    return {
      valid: false,
      invalid: {
        entityType: 'appointment',
        recordId: appt.id || 'unknown',
        petId: appt.petId,
        label,
        reason: 'Missing required appointment fields (id, appointmentTitle, or appointmentDate).',
      },
    };
  }

  const document: CloudDocumentPayload = {
    id,
    ownerUid,
    petId: appt.petId,
    appointmentTitle,
    clinicName: appt.clinicName ?? null,
    veterinarianName: appt.veterinarianName ?? null,
    appointmentDate: appt.appointmentDate.trim(),
    appointmentTime: appt.appointmentTime.trim(),
    notes: appt.notes ?? null,
    status: appt.status,
    reminderEnabled: Boolean(appt.reminderEnabled),
    localCreatedAt: appt.createdAt || new Date().toISOString(),
    createdAt: timestamps.fromIsoOrNow(appt.createdAt),
    updatedAt: timestamps.serverNow(),
  };

  return {
    valid: true,
    candidate: {
      entityType: 'appointment',
      recordId: id,
      petId: appt.petId,
      label,
      payloadHash: computeCandidateContentHash(
        'appointment',
        document as unknown as Record<string, unknown>
      ),
      localTimestamp: document.localCreatedAt,
      document,
    },
  };
}

function chunkArray<T>(items: T[], size: number): T[][] {
  const result: T[][] = [];
  for (let i = 0; i < items.length; i += size) {
    result.push(items.slice(i, i + size));
  }
  return result;
}

function buildLedgerEntry(
  ownerUid: string,
  candidate: CloudDocumentCandidate,
  syncStatus: SyncStateRecord['syncStatus'],
  nowIso: string,
  lastError: string | null,
  lastSyncedAt: string | null
): SyncStateRecord {
  return {
    entityType: candidate.entityType,
    recordId: candidate.recordId,
    ownerUid,
    petId: candidate.petId,
    payloadHash: candidate.payloadHash,
    syncStatus,
    lastError,
    lastAttemptAt: nowIso,
    lastSyncedAt,
  };
}

function deriveOverallStatus(counts: {
  totalEvaluated: number;
  succeededCount: number;
  skippedCount: number;
  failedCount: number;
  conflictCount: number;
  invalidCount: number;
}): OverallBackupStatus {
  const errors = counts.failedCount + counts.invalidCount;
  if (counts.totalEvaluated === 0) {
    return 'synced';
  }
  if (errors > 0 && counts.succeededCount === 0 && counts.skippedCount === 0) {
    return 'failed';
  }
  if (errors > 0) {
    return 'partial';
  }
  if (counts.conflictCount > 0) {
    return 'conflict';
  }
  return 'synced';
}

export async function executeCloudMigration(
  options: ExecuteMigrationOptions
): Promise<MigrationRunResult> {
  const ownerUid = options.ownerUid?.trim();
  if (!ownerUid) {
    throw new Error(
      'An authenticated Firebase user is required before running Cloud Backup.'
    );
  }

  const startedAt = new Date().toISOString();
  const includeDemoPets = options.includeDemoPets ?? true;
  const retryFailedOnly = options.retryFailedOnly ?? false;
  const maxBatchSize = Math.min(
    Math.max(1, options.maxBatchSize ?? FIRESTORE_SAFE_BATCH_LIMIT),
    450
  );
  const conflictResolutions = options.conflictResolutions ?? {};

  const emit = (phase: MigrationProgress['phase'], message: string, processed: number, total: number) => {
    options.onProgress?.({ phase, message, processed, total });
  };

  // 1. Always write a local JSON snapshot of SQLite before touching Firestore
  emit('preparing_backup', 'Creating local SQLite backup snapshot...', 0, 1);
  const backupSnapshot = buildBackupSnapshot(
    ownerUid,
    options.snapshot,
    startedAt
  );
  const backup = await options.backupWriter(backupSnapshot);

  // 2. Load previous local sync ledger for conflict & retry tracking
  const existingLedger = await options.ledgerStore.getSyncStates(ownerUid);
  const previousSummary = await options.ledgerStore.getSummary(ownerUid);
  const ledgerMap = new Map<string, SyncStateRecord>();
  for (const row of existingLedger) {
    ledgerMap.set(ledgerKey(row.entityType, row.recordId), row);
  }

  // 3. Filter pets & validate relationships before any cloud writes
  emit('validating', 'Validating local pet records and relationships...', 0, 1);
  const allLocalPetIds = new Set(options.snapshot.pets.map((p) => p.id));
  const includedPets = includeDemoPets
    ? options.snapshot.pets
    : options.snapshot.pets.filter((p) => !p.isDemo);
  const excludedDemoPetIds = new Set(
    includeDemoPets
      ? []
      : options.snapshot.pets.filter((p) => p.isDemo).map((p) => p.id)
  );

  const validPetIds = new Set<string>();
  const petCandidates: CloudDocumentCandidate[] = [];
  const childCandidates: CloudDocumentCandidate[] = [];
  const invalidRecords: MigrationInvalidRecord[] = [];

  for (const pet of includedPets) {
    const res = validateAndBuildPetCandidate(ownerUid, pet, options.timestamps);
    if (res.valid) {
      validPetIds.add(res.candidate.recordId);
      petCandidates.push(res.candidate);
    } else {
      invalidRecords.push(res.invalid);
    }
  }

  const processChildren = <T extends { petId: string }>(
    items: T[],
    builder: (item: T) =>
      | { valid: true; candidate: CloudDocumentCandidate }
      | { valid: false; invalid: MigrationInvalidRecord }
  ) => {
    for (const item of items) {
      if (excludedDemoPetIds.has(item.petId)) {
        continue;
      }
      const res = builder(item);
      if (res.valid) {
        childCandidates.push(res.candidate);
      } else {
        invalidRecords.push(res.invalid);
      }
    }
  };

  processChildren(options.snapshot.healthRecords, (r) =>
    validateAndBuildHealthRecordCandidate(
      ownerUid,
      r,
      allLocalPetIds,
      validPetIds,
      options.timestamps
    )
  );
  processChildren(options.snapshot.vaccinations, (v) =>
    validateAndBuildVaccinationCandidate(
      ownerUid,
      v,
      allLocalPetIds,
      validPetIds,
      options.timestamps
    )
  );
  processChildren(options.snapshot.medications, (m) =>
    validateAndBuildMedicationCandidate(
      ownerUid,
      m,
      allLocalPetIds,
      validPetIds,
      options.timestamps
    )
  );
  processChildren(options.snapshot.appointments, (a) =>
    validateAndBuildAppointmentCandidate(
      ownerUid,
      a,
      allLocalPetIds,
      validPetIds,
      options.timestamps
    )
  );

  // Filter for retryFailedOnly mode while ensuring failed child's parent pet is verified/uploaded if needed
  const shouldEvaluateCandidate = (candidate: CloudDocumentCandidate): boolean => {
    if (!retryFailedOnly) return true;
    const prev = ledgerMap.get(ledgerKey(candidate.entityType, candidate.recordId));
    return !prev || prev.syncStatus === 'failed' || prev.syncStatus === 'pending';
  };

  const retryChildPetIds = new Set(
    childCandidates
      .filter((c) => shouldEvaluateCandidate(c))
      .map((c) => c.petId)
  );

  const selectedPets = petCandidates.filter(
    (p) => shouldEvaluateCandidate(p) || retryChildPetIds.has(p.recordId)
  );
  const selectedChildren = childCandidates.filter(shouldEvaluateCandidate);
  const allCandidates = [...selectedPets, ...selectedChildren];

  const totalEvaluated = allCandidates.length + invalidRecords.length;
  const nowIso = new Date().toISOString();

  // Persist invalid records in ledger
  const ledgerUpdates: SyncStateRecord[] = invalidRecords.map((inv) => ({
    entityType: inv.entityType,
    recordId: inv.recordId,
    ownerUid,
    petId: inv.petId,
    payloadHash: 'invalid',
    syncStatus: 'failed',
    lastError: inv.reason,
    lastAttemptAt: nowIso,
    lastSyncedAt:
      ledgerMap.get(ledgerKey(inv.entityType, inv.recordId))?.lastSyncedAt ??
      null,
  }));

  if (allCandidates.length === 0) {
    await options.ledgerStore.upsertSyncStates(ledgerUpdates);
    const completedAt = new Date().toISOString();
    const status = deriveOverallStatus({
      totalEvaluated,
      succeededCount: 0,
      skippedCount: 0,
      failedCount: 0,
      conflictCount: 0,
      invalidCount: invalidRecords.length,
    });
    const summary: CloudSyncSummary = {
      ownerUid,
      status,
      lastSuccessAt:
        status === 'synced' ? completedAt : previousSummary.lastSuccessAt,
      lastAttemptAt: completedAt,
      lastBackupFileUri: backup.fileUri,
      syncedCount: previousSummary.syncedCount,
      skippedCount: 0,
      failedCount: invalidRecords.length,
      conflictCount: 0,
      lastErrorMessage:
        invalidRecords.length > 0
          ? invalidRecords[0].reason
          : null,
    };
    await options.ledgerStore.saveSummary(summary);
    emit('completed', 'Backup check completed.', totalEvaluated, totalEvaluated);
    return {
      status,
      ownerUid,
      startedAt,
      completedAt,
      backup,
      totalEvaluated,
      succeededCount: 0,
      skippedCount: 0,
      failedCount: invalidRecords.length,
      conflictCount: 0,
      invalidCount: invalidRecords.length,
      conflicts: [],
      invalidRecords,
      failures: invalidRecords.map((inv) => ({
        entityType: inv.entityType,
        recordId: inv.recordId,
        petId: inv.petId,
        label: inv.label,
        errorMessage: inv.reason,
      })),
      errorMessage: summary.lastErrorMessage,
    };
  }

  // 4. Check existing cloud docs for idempotency, ownership, and conflicts
  const uploadablePets: CloudDocumentCandidate[] = [];
  const uploadableChildren: CloudDocumentCandidate[] = [];
  const conflicts: MigrationConflict[] = [];
  const failures: MigrationFailureItem[] = invalidRecords.map((inv) => ({
    entityType: inv.entityType,
    recordId: inv.recordId,
    petId: inv.petId,
    label: inv.label,
    errorMessage: inv.reason,
  }));
  let skippedCount = 0;

  let checkedCount = 0;
  for (const candidate of allCandidates) {
    checkedCount += 1;
    emit(
      'checking_cloud',
      `Checking cloud state (${checkedCount}/${allCandidates.length})...`,
      checkedCount,
      allCandidates.length
    );

    let existing: ExistingCloudSnapshot;
    try {
      existing = await options.cloudStore.getExistingDocument(
        ownerUid,
        candidate
      );
    } catch (error) {
      const msg = mapFirestoreErrorToMessage(error);
      failures.push({
        entityType: candidate.entityType,
        recordId: candidate.recordId,
        petId: candidate.petId,
        label: candidate.label,
        errorMessage: msg,
      });
      ledgerUpdates.push(
        buildLedgerEntry(
          ownerUid,
          candidate,
          'failed',
          nowIso,
          msg,
          ledgerMap.get(ledgerKey(candidate.entityType, candidate.recordId))
            ?.lastSyncedAt ?? null
        )
      );
      continue;
    }

    if (existing.exists && existing.data) {
      const cloudOwner = existing.data.ownerUid;
      if (typeof cloudOwner === 'string' && cloudOwner !== ownerUid) {
        const msg = `Ownership mismatch on ${candidate.label}: cloud document is owned by another UID.`;
        failures.push({
          entityType: candidate.entityType,
          recordId: candidate.recordId,
          petId: candidate.petId,
          label: candidate.label,
          errorMessage: msg,
        });
        ledgerUpdates.push(
          buildLedgerEntry(ownerUid, candidate, 'failed', nowIso, msg, null)
        );
        continue;
      }

      const cloudHash = computeCandidateContentHash(
        candidate.entityType,
        existing.data
      );

      // Identical content already exists -> idempotent skip
      if (cloudHash === candidate.payloadHash) {
        skippedCount += 1;
        ledgerUpdates.push(
          buildLedgerEntry(
            ownerUid,
            candidate,
            'synced',
            nowIso,
            null,
            ledgerMap.get(ledgerKey(candidate.entityType, candidate.recordId))
              ?.lastSyncedAt ?? nowIso
          )
        );
        continue;
      }

      const prevLedger = ledgerMap.get(
        ledgerKey(candidate.entityType, candidate.recordId)
      );
      const cloudDiverged =
        !prevLedger ||
        prevLedger.syncStatus !== 'synced' ||
        prevLedger.payloadHash !== cloudHash;

      const resolution =
        conflictResolutions[ledgerKey(candidate.entityType, candidate.recordId)];

      if (cloudDiverged && resolution !== 'overwrite_cloud') {
        skippedCount += 1;
        if (resolution !== 'keep_cloud') {
          const conflict: MigrationConflict = {
            entityType: candidate.entityType,
            recordId: candidate.recordId,
            petId: candidate.petId,
            label: candidate.label,
            reason: prevLedger
              ? 'Cloud record changed since last sync and differs from local SQLite.'
              : 'Existing cloud record differs from local SQLite and has never been synced from this device.',
            localUpdatedOrCreatedAt: candidate.localTimestamp,
            cloudUpdatedAt: existing.updatedAtIso,
          };
          conflicts.push(conflict);
          ledgerUpdates.push(
            buildLedgerEntry(
              ownerUid,
              candidate,
              'conflict',
              nowIso,
              conflict.reason,
              prevLedger?.lastSyncedAt ?? null
            )
          );
        } else {
          ledgerUpdates.push(
            buildLedgerEntry(
              ownerUid,
              candidate,
              'skipped',
              nowIso,
              null,
              prevLedger?.lastSyncedAt ?? null
            )
          );
        }
        continue;
      }

      // Preserve existing cloud createdAt on updates (required by Firestore rules)
      const cloudCreatedAt = existing.data.createdAt as
        | FirestoreDateValue
        | undefined;
      const docWithPreservedCreatedAt: CloudDocumentPayload = cloudCreatedAt
        ? {
            ...candidate.document,
            createdAt: cloudCreatedAt,
          }
        : candidate.document;

      const prepared: CloudDocumentCandidate = {
        ...candidate,
        document: docWithPreservedCreatedAt,
      };
      if (prepared.entityType === 'pet') {
        uploadablePets.push(prepared);
      } else {
        uploadableChildren.push(prepared);
      }
    } else {
      if (candidate.entityType === 'pet') {
        uploadablePets.push(candidate);
      } else {
        uploadableChildren.push(candidate);
      }
    }
  }

  // 5. Commit parents first, then children, in safe Firestore batches
  let succeededCount = 0;
  const failedPetIds = new Set<string>(
    failures
      .filter((f) => f.entityType === 'pet')
      .map((f) => f.recordId)
  );
  const conflictedPetIds = new Set<string>(
    conflicts
      .filter((c) => c.entityType === 'pet')
      .map((c) => c.recordId)
  );

  const commitPhase = async (
    items: CloudDocumentCandidate[],
    label: string,
    offset: number,
    totalToUpload: number
  ) => {
    const batches = chunkArray(items, maxBatchSize);
    let processedSoFar = offset;
    for (let i = 0; i < batches.length; i += 1) {
      const batch = batches[i];
      emit(
        'uploading',
        `Uploading ${label} (batch ${i + 1}/${batches.length})...`,
        processedSoFar,
        Math.max(totalToUpload, 1)
      );
      try {
        await options.cloudStore.commitBatch(ownerUid, batch);
        succeededCount += batch.length;
        for (const item of batch) {
          ledgerUpdates.push(
            buildLedgerEntry(ownerUid, item, 'synced', nowIso, null, nowIso)
          );
        }
      } catch (error) {
        const msg = mapFirestoreErrorToMessage(error);
        for (const item of batch) {
          if (item.entityType === 'pet') {
            failedPetIds.add(item.recordId);
          }
          failures.push({
            entityType: item.entityType,
            recordId: item.recordId,
            petId: item.petId,
            label: item.label,
            errorMessage: msg,
          });
          ledgerUpdates.push(
            buildLedgerEntry(
              ownerUid,
              item,
              'failed',
              nowIso,
              msg,
              ledgerMap.get(ledgerKey(item.entityType, item.recordId))
                ?.lastSyncedAt ?? null
            )
          );
        }
      }
      processedSoFar += batch.length;
    }
  };

  const totalPendingUploads = uploadablePets.length + uploadableChildren.length;
  await commitPhase(uploadablePets, 'pets', 0, totalPendingUploads);

  const eligibleChildren: CloudDocumentCandidate[] = [];
  for (const child of uploadableChildren) {
    if (failedPetIds.has(child.petId)) {
      const msg = `Skipped because parent pet "${child.petId}" failed to upload.`;
      failures.push({
        entityType: child.entityType,
        recordId: child.recordId,
        petId: child.petId,
        label: child.label,
        errorMessage: msg,
      });
      ledgerUpdates.push(
        buildLedgerEntry(
          ownerUid,
          child,
          'failed',
          nowIso,
          msg,
          ledgerMap.get(ledgerKey(child.entityType, child.recordId))
            ?.lastSyncedAt ?? null
        )
      );
    } else if (conflictedPetIds.has(child.petId)) {
      skippedCount += 1;
      ledgerUpdates.push(
        buildLedgerEntry(
          ownerUid,
          child,
          'skipped',
          nowIso,
          'Parent pet has an unresolved cloud conflict.',
          ledgerMap.get(ledgerKey(child.entityType, child.recordId))
            ?.lastSyncedAt ?? null
        )
      );
    } else {
      eligibleChildren.push(child);
    }
  }

  await commitPhase(
    eligibleChildren,
    'health records',
    uploadablePets.length,
    totalPendingUploads
  );

  // 6. Persist updated sync state & summary locally
  emit('finalizing', 'Saving local sync status...', totalEvaluated, totalEvaluated);
  await options.ledgerStore.upsertSyncStates(ledgerUpdates);

  const mergedLedger = await options.ledgerStore.getSyncStates(ownerUid);
  const failedLedgerCount = mergedLedger.filter(
    (r) => r.syncStatus === 'failed'
  ).length;
  const syncedLedgerCount = mergedLedger.filter(
    (r) => r.syncStatus === 'synced'
  ).length;
  const conflictLedgerCount = mergedLedger.filter(
    (r) => r.syncStatus === 'conflict'
  ).length;

  const failedInRun = failures.length;
  const status = deriveOverallStatus({
    totalEvaluated,
    succeededCount,
    skippedCount,
    failedCount: failedInRun - invalidRecords.length,
    conflictCount: conflicts.length,
    invalidCount: invalidRecords.length,
  });

  const completedAt = new Date().toISOString();
  const topErrorMessage =
    failures[0]?.errorMessage ?? conflicts[0]?.reason ?? null;

  const summary: CloudSyncSummary = {
    ownerUid,
    status,
    lastSuccessAt:
      status === 'synced' || succeededCount > 0
        ? completedAt
        : previousSummary.lastSuccessAt,
    lastAttemptAt: completedAt,
    lastBackupFileUri: backup.fileUri,
    syncedCount: syncedLedgerCount,
    skippedCount,
    failedCount: failedLedgerCount,
    conflictCount: conflictLedgerCount,
    lastErrorMessage: status === 'synced' ? null : topErrorMessage,
  };

  await options.ledgerStore.saveSummary(summary);
  emit('completed', 'Backup process finished.', totalEvaluated, totalEvaluated);

  return {
    status,
    ownerUid,
    startedAt,
    completedAt,
    backup,
    totalEvaluated,
    succeededCount,
    skippedCount,
    failedCount: failedInRun,
    conflictCount: conflicts.length,
    invalidCount: invalidRecords.length,
    conflicts,
    invalidRecords,
    failures,
    errorMessage: topErrorMessage,
  };
}
