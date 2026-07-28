import type { ProvenanceStatus } from '@landscape/shared';
import { getDb } from '../db.js';

export type EntityType = 'indicator' | 'factor' | 'macro';

/** A consultant's own edit or manual entry — research/AI must never silently overwrite these. */
export function isProtectedStatus(status: ProvenanceStatus | null | undefined): boolean {
  return status === 'user_edited' || status === 'user_entered';
}

/** Every field change (consultant or AI) is recorded here — satisfies "preserve the previous value in version history" and feeds the audit output. */
export function recordFieldHistory(
  entityType: EntityType,
  entityId: number,
  fieldName: string,
  oldValue: unknown,
  newValue: unknown,
  oldStatus: ProvenanceStatus | null,
  newStatus: ProvenanceStatus | null,
  changedBy: string,
  providerModel: string | null = null,
  actionType: string | null = null
): void {
  const db = getDb();
  db.prepare(
    `INSERT INTO gdp_field_history (entity_type, entity_id, field_name, old_value, new_value, old_status, new_status, changed_by, provider_model, action_type, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
  ).run(
    entityType,
    entityId,
    fieldName,
    oldValue === null || oldValue === undefined ? null : String(oldValue),
    newValue === null || newValue === undefined ? null : String(newValue),
    oldStatus,
    newStatus,
    changedBy,
    providerModel,
    actionType,
    new Date().toISOString()
  );
}

/**
 * The gate every AI-sourced write (research or suggestion) must pass through
 * before touching a field: if the field is already `edited`/`entered` and the
 * caller didn't explicitly force an overwrite, the new value is recorded as a
 * *comparison* in history only — the live value is left untouched. Returns
 * whether the caller should proceed to write the live column.
 */
export function guardOverwrite(params: {
  entityType: EntityType;
  entityId: number;
  fieldName: string;
  currentStatus: ProvenanceStatus | null;
  currentValue: unknown;
  newValue: unknown;
  changedBy: string;
  providerModel?: string | null;
  actionType?: string | null;
  force?: boolean;
}): boolean {
  const protectedField = isProtectedStatus(params.currentStatus) && !params.force;
  recordFieldHistory(
    params.entityType,
    params.entityId,
    params.fieldName,
    params.currentValue,
    params.newValue,
    params.currentStatus,
    protectedField ? params.currentStatus : 'ai_researched',
    params.changedBy,
    params.providerModel ?? null,
    protectedField ? 'research_comparison_only' : (params.actionType ?? null)
  );
  return !protectedField;
}
