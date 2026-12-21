import * as SQLite from 'expo-sqlite';

import { addDaysToIsoDate, calculateVaccinationStatus, getTodayIsoDate } from '@/utils/dateUtils';
import { runMigrations } from './migrations';

const DATABASE_NAME = 'petpal_connect.db';
const DEMO_SEED_KEY = 'demo_seed_v1_applied';

let databaseInstance: SQLite.SQLiteDatabase | null = null;
let initPromise: Promise<SQLite.SQLiteDatabase> | null = null;

async function initializeDatabase(): Promise<SQLite.SQLiteDatabase> {
  const db = await SQLite.openDatabaseAsync(DATABASE_NAME);
  await runMigrations(db);
  await seedDemoDataOnce(db);
  databaseInstance = db;
  return db;
}

/**
 * Returns the shared SQLite database instance, ensuring single safe initialization.
 */
export async function getDatabase(): Promise<SQLite.SQLiteDatabase> {
  if (databaseInstance) {
    return databaseInstance;
  }
  if (!initPromise) {
    initPromise = initializeDatabase().catch((error) => {
      initPromise = null;
      databaseInstance = null;
      throw error;
    });
  }
  return initPromise;
}

export function generateRecordId(prefix: string): string {
  const rand = Math.random().toString(36).slice(2, 8);
  return `${prefix}-${Date.now()}-${rand}`;
}

async function seedDemoDataOnce(db: SQLite.SQLiteDatabase): Promise<void> {
  const existingFlag = await db.getFirstAsync<{ value: string }>(
    'SELECT value FROM app_metadata WHERE key = ?;',
    [DEMO_SEED_KEY]
  );

  if (existingFlag?.value === 'true') {
    return;
  }

  const petCountRow = await db.getFirstAsync<{ count: number }>(
    'SELECT COUNT(*) as count FROM pets;'
  );

  if ((petCountRow?.count ?? 0) > 0) {
    await db.runAsync(
      'INSERT OR REPLACE INTO app_metadata (key, value) VALUES (?, ?);',
      [DEMO_SEED_KEY, 'true']
    );
    return;
  }

  await insertBrunoDemoSample(db);
}

/**
 * Inserts the optional Bruno sample pet & health data cleanly inside a transaction.
 */
export async function insertBrunoDemoSample(
  dbArg?: SQLite.SQLiteDatabase
): Promise<boolean> {
  const db = dbArg ?? (await getDatabase());
  const existingBruno = await db.getFirstAsync<{ id: string }>(
    'SELECT id FROM pets WHERE id = ?;',
    ['pet-bruno-demo']
  );
  if (existingBruno) {
    return false;
  }

  const nowIso = new Date().toISOString();
  const today = getTodayIsoDate();
  const dueSoonDate = addDaysToIsoDate(today, 14);
  const upToDateNext = addDaysToIsoDate(today, 210);
  const apptDate = addDaysToIsoDate(today, 7);
  const medEndDate = addDaysToIsoDate(today, 21);

  await db.withTransactionAsync(async () => {
    await db.runAsync(
      `INSERT INTO pets (
        id, name, species, breed, dateOfBirth, gender, weight, weightUnit,
        color, photoUri, notes, isDemo, createdAt, updatedAt
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?);`,
      [
        'pet-bruno-demo',
        'Bruno',
        'Dog',
        'Golden Retriever',
        '2024-06-15',
        'Male',
        29.5,
        'kg',
        'Golden',
        null,
        'Demo sample pet: twice-daily large-breed kibble (320g/day) with salmon oil supplement. Loves afternoon fetch.',
        1,
        nowIso,
        nowIso,
      ]
    );

    await db.runAsync(
      `INSERT INTO health_records (
        id, petId, title, recordType, description, date, veterinarianName, clinicName, attachmentUri, createdAt
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?);`,
      [
        'hr-demo-1',
        'pet-bruno-demo',
        'Annual Wellness & Hip Screening (Demo)',
        'General Checkup',
        'Joint mobility normal, heart and lungs clear, ideal body condition score (5/9). User-entered sample note.',
        addDaysToIsoDate(today, -60),
        'Dr. Hannah Ortiz',
        'Paws & Claws Veterinary Clinic (Sample)',
        null,
        nowIso,
      ]
    );

    await db.runAsync(
      `INSERT INTO health_records (
        id, petId, title, recordType, description, date, veterinarianName, clinicName, attachmentUri, createdAt
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?);`,
      [
        'hr-demo-2',
        'pet-bruno-demo',
        'Routine Dental Tartar Check (Demo)',
        'Dental',
        'Gums healthy; recommended weekly brushing at home.',
        addDaysToIsoDate(today, -120),
        'Dr. Marcus Chen',
        'Greenfield Animal Care (Sample)',
        null,
        nowIso,
      ]
    );

    await db.runAsync(
      `INSERT INTO vaccinations (
        id, petId, vaccineName, administeredDate, nextDueDate, veterinarianName, notes, status, reminderEnabled, notificationId, createdAt
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?);`,
      [
        'vac-demo-1',
        'pet-bruno-demo',
        'DHPPi-L (5-in-1) Booster',
        addDaysToIsoDate(today, -351),
        dueSoonDate,
        'Dr. Hannah Ortiz',
        'Sample vaccine record — confirm actual schedule with your veterinarian.',
        calculateVaccinationStatus(dueSoonDate),
        0,
        null,
        nowIso,
      ]
    );

    await db.runAsync(
      `INSERT INTO vaccinations (
        id, petId, vaccineName, administeredDate, nextDueDate, veterinarianName, notes, status, reminderEnabled, notificationId, createdAt
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?);`,
      [
        'vac-demo-2',
        'pet-bruno-demo',
        'Rabies Core Vaccine',
        addDaysToIsoDate(today, -155),
        upToDateNext,
        'Dr. Hannah Ortiz',
        'Sample certificate stored locally.',
        calculateVaccinationStatus(upToDateNext),
        0,
        null,
        nowIso,
      ]
    );

    await db.runAsync(
      `INSERT INTO medications (
        id, petId, medicationName, dosage, frequency, startDate, endDate, instructions, reminderEnabled, reminderTime, notificationId, createdAt
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?);`,
      [
        'med-demo-1',
        'pet-bruno-demo',
        'Heartgard Plus Chewable (Sample)',
        '1 chew (23-45 kg)',
        'Monthly',
        addDaysToIsoDate(today, -9),
        medEndDate,
        'Give with evening meal as directed by vet.',
        0,
        '19:00',
        null,
        nowIso,
      ]
    );

    await db.runAsync(
      `INSERT INTO appointments (
        id, petId, appointmentTitle, clinicName, veterinarianName, appointmentDate, appointmentTime, notes, status, reminderEnabled, notificationId, createdAt
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?);`,
      [
        'appt-demo-1',
        'pet-bruno-demo',
        'Dental Wellness Checkup (Sample)',
        'Paws & Claws Veterinary Clinic',
        'Dr. Hannah Ortiz',
        apptDate,
        '10:30',
        'Bring sample stool test and vaccination card.',
        'Scheduled',
        0,
        null,
        nowIso,
      ]
    );

    await db.runAsync(
      'INSERT OR REPLACE INTO app_metadata (key, value) VALUES (?, ?);',
      [DEMO_SEED_KEY, 'true']
    );
  });

  return true;
}
