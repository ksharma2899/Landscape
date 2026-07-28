import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

export const DATA_DIR = path.resolve(__dirname, '../data');
// Overridable so tests can point at a disposable temp file instead of the
// real landscape.db (which holds live consultant data) — unset in normal
// dev/prod operation, so this changes nothing outside of tests.
export const DB_PATH = process.env.LANDSCAPE_TEST_DB_PATH || path.join(DATA_DIR, 'landscape.db');
export const SCHEMA_PATH = path.join(DATA_DIR, 'schema.sql');
export const SOURCES_PATH = path.join(DATA_DIR, 'sources.json');
