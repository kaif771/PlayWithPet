import { generateRecordId, getDatabase } from '@/database/database';
import {
  CreateMedicationInput,
  Medication,
  MedicationFrequency,
  UpdateMedicationInput,
} from '@/types';

interface MedicationRow {
  id: string;
  petId: string;
  medicationName: string;
  dosage: string;
  frequency: string;
  startDate: string;
  endDate: string | null;
  instructions: string | null;
  reminderEnabled: number;
  reminderTime: string | null;
  notificationId: string | null;
  createdAt: string;
}

function mapMedicationRow(row: MedicationRow): Medication {
  return {
    id: row.id,
    petId: row.petId,
    medicationName: row.medicationName,
    dosage: row.dosage,
    frequency: row.frequency as MedicationFrequency,
    startDate: row.startDate,
    endDate: row.endDate ?? null,
    instructions: row.instructions ?? null,
    reminderEnabled: row.reminderEnabled === 1,
    reminderTime: row.reminderTime ?? null,
    notificationId: row.notificationId ?? null,
    createdAt: row.createdAt,
  };
}

export async function getAllMedications(): Promise<Medication[]> {
  const db = await getDatabase();
  const rows = await db.getAllAsync<MedicationRow>(
    'SELECT * FROM medications ORDER BY startDate DESC, createdAt DESC;'
  );
  return rows.map(mapMedicationRow);
}

export async function getMedicationsByPet(
  petId: string
): Promise<Medication[]> {
  const db = await getDatabase();
  const rows = await db.getAllAsync<MedicationRow>(
    'SELECT * FROM medications WHERE petId = ? ORDER BY startDate DESC, createdAt DESC;',
    [petId]
  );
  return rows.map(mapMedicationRow);
}

export async function getMedicationById(
  id: string
): Promise<Medication | null> {
  const db = await getDatabase();
  const row = await db.getFirstAsync<MedicationRow>(
    'SELECT * FROM medications WHERE id = ?;',
    [id]
  );
  return row ? mapMedicationRow(row) : null;
}

export async function createMedication(
  input: CreateMedicationInput
): Promise<Medication> {
  const db = await getDatabase();
  const id = generateRecordId('med');
  const nowIso = new Date().toISOString();

  await db.runAsync(
    `INSERT INTO medications (
      id, petId, medicationName, dosage, frequency, startDate, endDate,
      instructions, reminderEnabled, reminderTime, notificationId, createdAt
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?);`,
    [
      id,
      input.petId,
      input.medicationName.trim(),
      input.dosage.trim(),
      input.frequency,
      input.startDate.trim(),
      input.endDate?.trim() || null,
      input.instructions?.trim() || null,
      input.reminderEnabled ? 1 : 0,
      input.reminderTime?.trim() || null,
      input.notificationId ?? null,
      nowIso,
    ]
  );

  const created = await getMedicationById(id);
  if (!created) {
    throw new Error('Failed to load newly created medication.');
  }
  return created;
}

export async function updateMedication(
  id: string,
  input: UpdateMedicationInput
): Promise<Medication> {
  const db = await getDatabase();

  await db.runAsync(
    `UPDATE medications SET
      medicationName = ?,
      dosage = ?,
      frequency = ?,
      startDate = ?,
      endDate = ?,
      instructions = ?,
      reminderEnabled = ?,
      reminderTime = ?,
      notificationId = ?
    WHERE id = ?;`,
    [
      input.medicationName.trim(),
      input.dosage.trim(),
      input.frequency,
      input.startDate.trim(),
      input.endDate?.trim() || null,
      input.instructions?.trim() || null,
      input.reminderEnabled ? 1 : 0,
      input.reminderTime?.trim() || null,
      input.notificationId ?? null,
      id,
    ]
  );

  const updated = await getMedicationById(id);
  if (!updated) {
    throw new Error('Medication not found after update.');
  }
  return updated;
}

export async function deleteMedication(id: string): Promise<void> {
  const db = await getDatabase();
  await db.runAsync('DELETE FROM medications WHERE id = ?;', [id]);
}
