import { DatabaseSync } from 'node:sqlite';
import { DB_PATH } from './config.js';

let db: DatabaseSync | null = null;

export function getDb(): DatabaseSync {
  if (!db) {
    db = new DatabaseSync(DB_PATH);
  }
  return db;
}
