import * as SQLite from 'expo-sqlite';

import { runMigrations } from './migrations';

const DATABASE_NAME = 'petpal_connect.db';
const DEMO_SEED_KEY = 'demo_seed_v1_applied';
const DEMO_PET_ID = 'pet-bruno-demo';

let databaseInstance: SQLite.SQLiteDatabase | null = null;
let initPromise: Promise<SQLite.SQLiteDatabase> | null = null;

async function initializeDatabase(): Promise<SQLite.SQLiteDatabase> {
  const db = await SQLite.openDatabaseAsync(DATABASE_NAME);
  await runMigrations(db);
  await removeSeededDemoPets(db);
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

/**
 * Removes any legacy seeded demo animal (Bruno) and its cascading child records
 * so fresh and upgraded local databases contain only real user-added pets.
 */
async function removeSeededDemoPets(db: SQLite.SQLiteDatabase): Promise<void> {
  await db.withTransactionAsync(async () => {
    await db.runAsync('DELETE FROM pets WHERE id = ? OR isDemo = 1;', [
      DEMO_PET_ID,
    ]);
    await db.runAsync('DELETE FROM app_metadata WHERE key = ?;', [
      DEMO_SEED_KEY,
    ]);
  });
}
