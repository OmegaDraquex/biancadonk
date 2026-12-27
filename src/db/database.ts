import * as SQLite from 'expo-sqlite';
import { SCHEMA_V2_SQL } from './schema';

const DB_NAME = 'biancadonk.db';

let dbInstance: SQLite.SQLiteDatabase | null = null;
let initialized = false;

export function getDb(): SQLite.SQLiteDatabase {
  if (!dbInstance) {
    dbInstance = SQLite.openDatabaseSync(DB_NAME);
  }
  return dbInstance;
}

function ensureColumn(
  db: SQLite.SQLiteDatabase,
  table: string,
  column: string,
  ddlType: string
): void {
  const cols = db.getAllSync<{ name: string }>(`PRAGMA table_info(${table})`);
  if (!cols.some((c) => c.name === column)) {
    db.execSync(`ALTER TABLE ${table} ADD COLUMN ${column} ${ddlType}`);
  }
}

export function initDatabase(): SQLite.SQLiteDatabase {
  const db = getDb();
  if (initialized) return db;

  db.execSync(SCHEMA_V2_SQL);

  // Safe v1 -> v2 migration for existing installs
  const verRow = db.getFirstSync<{ user_version: number }>('PRAGMA user_version');
  const currentVersion = verRow?.user_version ?? 0;
  if (currentVersion < 2) {
    ensureColumn(db, 'skill_stats', 'recent_clean_ms', "TEXT NOT NULL DEFAULT '[]'");
    ensureColumn(db, 'skill_stats', 'median_clean_ms', 'INTEGER NOT NULL DEFAULT 0');
    ensureColumn(db, 'skill_stats', 'next_retest_at', 'INTEGER NOT NULL DEFAULT 0');
    ensureColumn(db, 'skill_stats', 'retest_stage', 'INTEGER NOT NULL DEFAULT 0');
    db.execSync('PRAGMA user_version = 2');
  }

  initialized = true;
  return db;
}
