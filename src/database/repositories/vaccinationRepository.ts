import { generateRecordId, getDatabase } from '@/database/database';
import {
  CreateVaccinationInput,
  UpdateVaccinationInput,
  Vaccination,
} from '@/types';
import { calculateVaccinationStatus } from '@/utils/dateUtils';

interface VaccinationRow {
  id: string;
  petId: string;
  vaccineName: string;
  administeredDate: string;
  nextDueDate: string | null;
  veterinarianName: string | null;
  notes: string | null;
  status: string;
  reminderEnabled: number;
  notificationId: string | null;
  createdAt: string;
}

function mapVaccinationRow(row: VaccinationRow): Vaccination {
  return {
    id: row.id,
    petId: row.petId,
    vaccineName: row.vaccineName,
    administeredDate: row.administeredDate,
    nextDueDate: row.nextDueDate ?? null,
    veterinarianName: row.veterinarianName ?? null,
    notes: row.notes ?? null,
    status: calculateVaccinationStatus(row.nextDueDate),
    reminderEnabled: row.reminderEnabled === 1,
    notificationId: row.notificationId ?? null,
    createdAt: row.createdAt,
  };
}

export async function getAllVaccinations(): Promise<Vaccination[]> {
  const db = await getDatabase();
  const rows = await db.getAllAsync<VaccinationRow>(
    'SELECT * FROM vaccinations ORDER BY CASE WHEN nextDueDate IS NULL THEN 1 ELSE 0 END, nextDueDate ASC, administeredDate DESC;'
  );
  return rows.map(mapVaccinationRow);
}

export async function getVaccinationsByPet(
  petId: string
): Promise<Vaccination[]> {
  const db = await getDatabase();
  const rows = await db.getAllAsync<VaccinationRow>(
    'SELECT * FROM vaccinations WHERE petId = ? ORDER BY CASE WHEN nextDueDate IS NULL THEN 1 ELSE 0 END, nextDueDate ASC, administeredDate DESC;',
    [petId]
  );
  return rows.map(mapVaccinationRow);
}

export async function getVaccinationById(
  id: string
): Promise<Vaccination | null> {
  const db = await getDatabase();
  const row = await db.getFirstAsync<VaccinationRow>(
    'SELECT * FROM vaccinations WHERE id = ?;',
    [id]
  );
  return row ? mapVaccinationRow(row) : null;
}

export async function createVaccination(
  input: CreateVaccinationInput
): Promise<Vaccination> {
  const db = await getDatabase();
  const id = generateRecordId('vac');
  const nowIso = new Date().toISOString();
  const cleanDue = input.nextDueDate?.trim() || null;
  const computedStatus = calculateVaccinationStatus(cleanDue);

  await db.runAsync(
    `INSERT INTO vaccinations (
      id, petId, vaccineName, administeredDate, nextDueDate,
      veterinarianName, notes, status, reminderEnabled, notificationId, createdAt
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?);`,
    [
      id,
      input.petId,
      input.vaccineName.trim(),
      input.administeredDate.trim(),
      cleanDue,
      input.veterinarianName?.trim() || null,
      input.notes?.trim() || null,
      computedStatus,
      input.reminderEnabled ? 1 : 0,
      input.notificationId ?? null,
      nowIso,
    ]
  );

  const created = await getVaccinationById(id);
  if (!created) {
    throw new Error('Failed to load newly created vaccination.');
  }
  return created;
}

export async function updateVaccination(
  id: string,
  input: UpdateVaccinationInput
): Promise<Vaccination> {
  const db = await getDatabase();
  const cleanDue = input.nextDueDate?.trim() || null;
  const computedStatus = calculateVaccinationStatus(cleanDue);

  await db.runAsync(
    `UPDATE vaccinations SET
      vaccineName = ?,
      administeredDate = ?,
      nextDueDate = ?,
      veterinarianName = ?,
      notes = ?,
      status = ?,
      reminderEnabled = ?,
      notificationId = ?
    WHERE id = ?;`,
    [
      input.vaccineName.trim(),
      input.administeredDate.trim(),
      cleanDue,
      input.veterinarianName?.trim() || null,
      input.notes?.trim() || null,
      computedStatus,
      input.reminderEnabled ? 1 : 0,
      input.notificationId ?? null,
      id,
    ]
  );

  const updated = await getVaccinationById(id);
  if (!updated) {
    throw new Error('Vaccination not found after update.');
  }
  return updated;
}

export async function deleteVaccination(id: string): Promise<void> {
  const db = await getDatabase();
  await db.runAsync('DELETE FROM vaccinations WHERE id = ?;', [id]);
}
