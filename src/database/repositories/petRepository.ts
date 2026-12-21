import { generateRecordId, getDatabase } from '@/database/database';
import {
  CreatePetInput,
  Pet,
  PetGender,
  PetSpecies,
  UpdatePetInput,
  WeightUnit,
} from '@/types';

interface PetRow {
  id: string;
  name: string;
  species: string;
  breed: string;
  dateOfBirth: string;
  gender: string;
  weight: number;
  weightUnit: string;
  color: string | null;
  photoUri: string | null;
  notes: string | null;
  isDemo: number;
  createdAt: string;
  updatedAt: string;
}

function mapPetRow(row: PetRow): Pet {
  return {
    id: row.id,
    name: row.name,
    species: row.species as PetSpecies,
    breed: row.breed,
    dateOfBirth: row.dateOfBirth,
    gender: row.gender as PetGender,
    weight: Number(row.weight),
    weightUnit: (row.weightUnit === 'lbs' ? 'lbs' : 'kg') as WeightUnit,
    color: row.color ?? null,
    photoUri: row.photoUri ?? null,
    notes: row.notes ?? null,
    isDemo: row.isDemo === 1,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
  };
}

export async function getAllPets(): Promise<Pet[]> {
  const db = await getDatabase();
  const rows = await db.getAllAsync<PetRow>(
    'SELECT * FROM pets ORDER BY isDemo ASC, createdAt DESC;'
  );
  return rows.map(mapPetRow);
}

export async function getPetById(id: string): Promise<Pet | null> {
  const db = await getDatabase();
  const row = await db.getFirstAsync<PetRow>(
    'SELECT * FROM pets WHERE id = ?;',
    [id]
  );
  return row ? mapPetRow(row) : null;
}

export async function createPet(input: CreatePetInput): Promise<Pet> {
  const db = await getDatabase();
  const id = generateRecordId('pet');
  const nowIso = new Date().toISOString();

  await db.runAsync(
    `INSERT INTO pets (
      id, name, species, breed, dateOfBirth, gender, weight, weightUnit,
      color, photoUri, notes, isDemo, createdAt, updatedAt
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?);`,
    [
      id,
      input.name.trim(),
      input.species,
      input.breed.trim(),
      input.dateOfBirth.trim(),
      input.gender,
      input.weight,
      input.weightUnit,
      input.color?.trim() || null,
      input.photoUri ?? null,
      input.notes?.trim() || null,
      input.isDemo ? 1 : 0,
      nowIso,
      nowIso,
    ]
  );

  const created = await getPetById(id);
  if (!created) {
    throw new Error('Failed to load newly created pet.');
  }
  return created;
}

export async function updatePet(
  id: string,
  input: UpdatePetInput
): Promise<Pet> {
  const db = await getDatabase();
  const nowIso = new Date().toISOString();

  await db.runAsync(
    `UPDATE pets SET
      name = ?,
      species = ?,
      breed = ?,
      dateOfBirth = ?,
      gender = ?,
      weight = ?,
      weightUnit = ?,
      color = ?,
      photoUri = ?,
      notes = ?,
      updatedAt = ?
    WHERE id = ?;`,
    [
      input.name.trim(),
      input.species,
      input.breed.trim(),
      input.dateOfBirth.trim(),
      input.gender,
      input.weight,
      input.weightUnit,
      input.color?.trim() || null,
      input.photoUri ?? null,
      input.notes?.trim() || null,
      nowIso,
      id,
    ]
  );

  const updated = await getPetById(id);
  if (!updated) {
    throw new Error('Pet not found after update.');
  }
  return updated;
}

export interface PetCleanupAssets {
  photoUri: string | null;
  attachmentUris: string[];
  notificationIds: string[];
}

export async function getPetCleanupAssets(
  petId: string
): Promise<PetCleanupAssets> {
  const db = await getDatabase();

  const petRow = await db.getFirstAsync<{ photoUri: string | null }>(
    'SELECT photoUri FROM pets WHERE id = ?;',
    [petId]
  );

  const attachmentRows = await db.getAllAsync<{ attachmentUri: string | null }>(
    'SELECT attachmentUri FROM health_records WHERE petId = ? AND attachmentUri IS NOT NULL;',
    [petId]
  );

  const vacNotifs = await db.getAllAsync<{ notificationId: string | null }>(
    'SELECT notificationId FROM vaccinations WHERE petId = ? AND notificationId IS NOT NULL;',
    [petId]
  );
  const medNotifs = await db.getAllAsync<{ notificationId: string | null }>(
    'SELECT notificationId FROM medications WHERE petId = ? AND notificationId IS NOT NULL;',
    [petId]
  );
  const apptNotifs = await db.getAllAsync<{ notificationId: string | null }>(
    'SELECT notificationId FROM appointments WHERE petId = ? AND notificationId IS NOT NULL;',
    [petId]
  );

  const notificationIds = [
    ...vacNotifs.map((r) => r.notificationId),
    ...medNotifs.map((r) => r.notificationId),
    ...apptNotifs.map((r) => r.notificationId),
  ].filter((v): v is string => Boolean(v));

  const attachmentUris = attachmentRows
    .map((r) => r.attachmentUri)
    .filter((v): v is string => Boolean(v));

  return {
    photoUri: petRow?.photoUri ?? null,
    attachmentUris,
    notificationIds,
  };
}

export async function deletePet(id: string): Promise<void> {
  const db = await getDatabase();
  await db.withTransactionAsync(async () => {
    await db.runAsync('DELETE FROM pets WHERE id = ?;', [id]);
  });
}
