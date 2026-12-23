import type { SQLiteDatabase } from 'expo-sqlite';

export const DATABASE_SCHEMA_VERSION = 2;

export async function runMigrations(db: SQLiteDatabase): Promise<void> {
  await db.execAsync('PRAGMA foreign_keys = ON;');

  const versionRow = await db.getFirstAsync<{ user_version: number }>(
    'PRAGMA user_version;'
  );
  const currentVersion = versionRow?.user_version ?? 0;

  if (currentVersion >= DATABASE_SCHEMA_VERSION) {
    return;
  }

  await db.withTransactionAsync(async () => {
    if (currentVersion < 1) {
      await db.execAsync(`
        CREATE TABLE IF NOT EXISTS app_metadata (
          key TEXT PRIMARY KEY NOT NULL,
          value TEXT NOT NULL
        );

        CREATE TABLE IF NOT EXISTS pets (
          id TEXT PRIMARY KEY NOT NULL,
          name TEXT NOT NULL,
          species TEXT NOT NULL,
          breed TEXT NOT NULL,
          dateOfBirth TEXT NOT NULL,
          gender TEXT NOT NULL,
          weight REAL NOT NULL,
          weightUnit TEXT NOT NULL DEFAULT 'kg',
          color TEXT,
          photoUri TEXT,
          notes TEXT,
          isDemo INTEGER NOT NULL DEFAULT 0,
          createdAt TEXT NOT NULL,
          updatedAt TEXT NOT NULL
        );

        CREATE TABLE IF NOT EXISTS health_records (
          id TEXT PRIMARY KEY NOT NULL,
          petId TEXT NOT NULL,
          title TEXT NOT NULL,
          recordType TEXT NOT NULL,
          description TEXT,
          date TEXT NOT NULL,
          veterinarianName TEXT,
          clinicName TEXT,
          attachmentUri TEXT,
          createdAt TEXT NOT NULL,
          FOREIGN KEY (petId) REFERENCES pets(id) ON DELETE CASCADE
        );

        CREATE TABLE IF NOT EXISTS vaccinations (
          id TEXT PRIMARY KEY NOT NULL,
          petId TEXT NOT NULL,
          vaccineName TEXT NOT NULL,
          administeredDate TEXT NOT NULL,
          nextDueDate TEXT,
          veterinarianName TEXT,
          notes TEXT,
          status TEXT NOT NULL,
          reminderEnabled INTEGER NOT NULL DEFAULT 0,
          notificationId TEXT,
          createdAt TEXT NOT NULL,
          FOREIGN KEY (petId) REFERENCES pets(id) ON DELETE CASCADE
        );

        CREATE TABLE IF NOT EXISTS medications (
          id TEXT PRIMARY KEY NOT NULL,
          petId TEXT NOT NULL,
          medicationName TEXT NOT NULL,
          dosage TEXT NOT NULL,
          frequency TEXT NOT NULL,
          startDate TEXT NOT NULL,
          endDate TEXT,
          instructions TEXT,
          reminderEnabled INTEGER NOT NULL DEFAULT 0,
          reminderTime TEXT,
          notificationId TEXT,
          createdAt TEXT NOT NULL,
          FOREIGN KEY (petId) REFERENCES pets(id) ON DELETE CASCADE
        );

        CREATE TABLE IF NOT EXISTS appointments (
          id TEXT PRIMARY KEY NOT NULL,
          petId TEXT NOT NULL,
          appointmentTitle TEXT NOT NULL,
          clinicName TEXT,
          veterinarianName TEXT,
          appointmentDate TEXT NOT NULL,
          appointmentTime TEXT NOT NULL,
          notes TEXT,
          status TEXT NOT NULL DEFAULT 'Scheduled',
          reminderEnabled INTEGER NOT NULL DEFAULT 0,
          notificationId TEXT,
          createdAt TEXT NOT NULL,
          FOREIGN KEY (petId) REFERENCES pets(id) ON DELETE CASCADE
        );

        CREATE INDEX IF NOT EXISTS idx_pets_created
          ON pets(createdAt DESC);

        CREATE INDEX IF NOT EXISTS idx_health_records_pet_date
          ON health_records(petId, date DESC);

        CREATE INDEX IF NOT EXISTS idx_vaccinations_pet_due
          ON vaccinations(petId, nextDueDate ASC);

        CREATE INDEX IF NOT EXISTS idx_medications_pet_start
          ON medications(petId, startDate DESC);

        CREATE INDEX IF NOT EXISTS idx_appointments_pet_date
          ON appointments(petId, appointmentDate ASC, appointmentTime ASC);
      `);
    }

    if (currentVersion < 2) {
      await db.execAsync(`
        CREATE TABLE IF NOT EXISTS migration_sync_state (
          entityType TEXT NOT NULL,
          recordId TEXT NOT NULL,
          ownerUid TEXT NOT NULL,
          petId TEXT,
          payloadHash TEXT NOT NULL,
          syncStatus TEXT NOT NULL,
          lastError TEXT,
          lastAttemptAt TEXT NOT NULL,
          lastSyncedAt TEXT,
          PRIMARY KEY (entityType, recordId, ownerUid)
        );

        CREATE INDEX IF NOT EXISTS idx_migration_sync_owner_status
          ON migration_sync_state(ownerUid, syncStatus);
      `);
    }

    await db.execAsync(`PRAGMA user_version = ${DATABASE_SCHEMA_VERSION};`);
  });
}
