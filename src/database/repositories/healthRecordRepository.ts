import { generateRecordId, getDatabase } from '@/database/database';
import {
  CreateHealthRecordInput,
  HealthRecord,
  HealthRecordType,
  UpdateHealthRecordInput,
} from '@/types';

interface HealthRecordRow {
  id: string;
  petId: string;
  title: string;
  recordType: string;
  description: string | null;
  date: string;
  veterinarianName: string | null;
  clinicName: string | null;
  attachmentUri: string | null;
  createdAt: string;
}

function mapHealthRecordRow(row: HealthRecordRow): HealthRecord {
  return {
    id: row.id,
    petId: row.petId,
    title: row.title,
    recordType: row.recordType as HealthRecordType,
    description: row.description ?? null,
    date: row.date,
    veterinarianName: row.veterinarianName ?? null,
    clinicName: row.clinicName ?? null,
    attachmentUri: row.attachmentUri ?? null,
    createdAt: row.createdAt,
  };
}

export async function getAllHealthRecords(): Promise<HealthRecord[]> {
  const db = await getDatabase();
  const rows = await db.getAllAsync<HealthRecordRow>(
    'SELECT * FROM health_records ORDER BY date DESC, createdAt DESC;'
  );
  return rows.map(mapHealthRecordRow);
}

export async function getHealthRecordsByPet(
  petId: string
): Promise<HealthRecord[]> {
  const db = await getDatabase();
  const rows = await db.getAllAsync<HealthRecordRow>(
    'SELECT * FROM health_records WHERE petId = ? ORDER BY date DESC, createdAt DESC;',
    [petId]
  );
  return rows.map(mapHealthRecordRow);
}

export async function getHealthRecordById(
  id: string
): Promise<HealthRecord | null> {
  const db = await getDatabase();
  const row = await db.getFirstAsync<HealthRecordRow>(
    'SELECT * FROM health_records WHERE id = ?;',
    [id]
  );
  return row ? mapHealthRecordRow(row) : null;
}

export async function createHealthRecord(
  input: CreateHealthRecordInput
): Promise<HealthRecord> {
  const db = await getDatabase();
  const id = generateRecordId('hr');
  const nowIso = new Date().toISOString();

  await db.runAsync(
    `INSERT INTO health_records (
      id, petId, title, recordType, description, date,
      veterinarianName, clinicName, attachmentUri, createdAt
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?);`,
    [
      id,
      input.petId,
      input.title.trim(),
      input.recordType,
      input.description?.trim() || null,
      input.date.trim(),
      input.veterinarianName?.trim() || null,
      input.clinicName?.trim() || null,
      input.attachmentUri ?? null,
      nowIso,
    ]
  );

  const created = await getHealthRecordById(id);
  if (!created) {
    throw new Error('Failed to load newly created health record.');
  }
  return created;
}

export async function updateHealthRecord(
  id: string,
  input: UpdateHealthRecordInput
): Promise<HealthRecord> {
  const db = await getDatabase();

  await db.runAsync(
    `UPDATE health_records SET
      title = ?,
      recordType = ?,
      description = ?,
      date = ?,
      veterinarianName = ?,
      clinicName = ?,
      attachmentUri = ?
    WHERE id = ?;`,
    [
      input.title.trim(),
      input.recordType,
      input.description?.trim() || null,
      input.date.trim(),
      input.veterinarianName?.trim() || null,
      input.clinicName?.trim() || null,
      input.attachmentUri ?? null,
      id,
    ]
  );

  const updated = await getHealthRecordById(id);
  if (!updated) {
    throw new Error('Health record not found after update.');
  }
  return updated;
}

export async function deleteHealthRecord(id: string): Promise<void> {
  const db = await getDatabase();
  await db.runAsync('DELETE FROM health_records WHERE id = ?;', [id]);
}
