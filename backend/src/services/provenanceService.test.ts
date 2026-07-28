import { test, describe, before, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';

process.env.LANDSCAPE_TEST_DB_PATH = path.join(os.tmpdir(), `landscape-test-prov-${process.pid}-${Date.now()}.db`);

const { isProtectedStatus, guardOverwrite, recordFieldHistory } = await import('./provenanceService.js');
const { getDb } = await import('../db.js');

before(() => {
  const db = getDb();
  db.exec(`
    CREATE TABLE gdp_field_history (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      entity_type TEXT NOT NULL,
      entity_id INTEGER NOT NULL,
      field_name TEXT NOT NULL,
      old_value TEXT,
      new_value TEXT,
      old_status TEXT,
      new_status TEXT,
      changed_by TEXT NOT NULL,
      provider_model TEXT,
      action_type TEXT,
      created_at TEXT NOT NULL
    );
  `);
});

after(() => {
  try {
    fs.unlinkSync(process.env.LANDSCAPE_TEST_DB_PATH!);
  } catch {
    // best-effort cleanup
  }
});

describe('isProtectedStatus', () => {
  test('user_edited and user_entered are protected', () => {
    assert.equal(isProtectedStatus('user_edited'), true);
    assert.equal(isProtectedStatus('user_entered'), true);
  });
  test('ai_suggested and ai_researched are not protected', () => {
    assert.equal(isProtectedStatus('ai_suggested'), false);
    assert.equal(isProtectedStatus('ai_researched'), false);
  });
  test('null/undefined are not protected', () => {
    assert.equal(isProtectedStatus(null), false);
    assert.equal(isProtectedStatus(undefined), false);
  });
});

describe('guardOverwrite', () => {
  test('allows the write when the current status is ai_researched', () => {
    const shouldApply = guardOverwrite({
      entityType: 'indicator',
      entityId: 1,
      fieldName: 'current',
      currentStatus: 'ai_researched',
      currentValue: 0.5,
      newValue: 0.6,
      changedBy: 'ai:test',
    });
    assert.equal(shouldApply, true);
  });

  test('blocks the write when the field is already user_edited (does not silently overwrite a consultant value)', () => {
    const shouldApply = guardOverwrite({
      entityType: 'indicator',
      entityId: 2,
      fieldName: 'current',
      currentStatus: 'user_edited',
      currentValue: 0.5,
      newValue: 0.9,
      changedBy: 'ai:test',
    });
    assert.equal(shouldApply, false);
  });

  test('blocks the write when the field is user_entered too', () => {
    const shouldApply = guardOverwrite({
      entityType: 'indicator',
      entityId: 3,
      fieldName: 'eligiblePopulation',
      currentStatus: 'user_entered',
      currentValue: 10,
      newValue: 20,
      changedBy: 'ai:test',
    });
    assert.equal(shouldApply, false);
  });

  test('force=true overrides the protection (an explicit, deliberate action)', () => {
    const shouldApply = guardOverwrite({
      entityType: 'indicator',
      entityId: 4,
      fieldName: 'current',
      currentStatus: 'user_edited',
      currentValue: 0.5,
      newValue: 0.9,
      changedBy: 'ai:test',
      force: true,
    });
    assert.equal(shouldApply, true);
  });

  test('a blocked write still records the comparison in history (not lost, just not applied)', () => {
    const db = getDb();
    const before = (db.prepare('SELECT COUNT(*) AS n FROM gdp_field_history').get() as { n: number }).n;
    guardOverwrite({
      entityType: 'indicator',
      entityId: 5,
      fieldName: 'current',
      currentStatus: 'user_edited',
      currentValue: 0.5,
      newValue: 0.9,
      changedBy: 'ai:test',
    });
    const after = (db.prepare('SELECT COUNT(*) AS n FROM gdp_field_history').get() as { n: number }).n;
    assert.equal(after, before + 1);
    const row = db.prepare('SELECT * FROM gdp_field_history ORDER BY id DESC LIMIT 1').get() as { action_type: string; new_status: string };
    assert.equal(row.action_type, 'research_comparison_only');
    assert.equal(row.new_status, 'user_edited'); // status unchanged since the write was blocked
  });
});

describe('recordFieldHistory', () => {
  test('persists a plain edit record', () => {
    recordFieldHistory('macro', 1, 'gdpToday', 2500, 3956.067, 'user_entered', 'user_edited', 'consultant');
    const db = getDb();
    const row = db.prepare('SELECT * FROM gdp_field_history ORDER BY id DESC LIMIT 1').get() as { old_value: string; new_value: string; changed_by: string };
    assert.equal(row.old_value, '2500');
    assert.equal(row.new_value, '3956.067');
    assert.equal(row.changed_by, 'consultant');
  });
});
