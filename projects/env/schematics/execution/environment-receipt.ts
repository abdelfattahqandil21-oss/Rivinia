import { canonicalJson, sha256 } from '../planning/plan-integrity.js';

import {
  requireCondition,
  requireDigest,
  requireRecord,
  validateEnvironmentPlan,
} from '../validation/validate-plan.js';

import { requireMetadataPath } from './capture-environment-snapshots.js';

import type { EnvironmentPlan } from '../planning/environment-plan.types.js';

export const MAX_RECEIPT_BYTES = 32 * 1024 * 1024;

export interface EnvironmentReceiptPayload {
  readonly schemaVersion: 1;
  readonly receiptPath: string;
  readonly plan: EnvironmentPlan;
  readonly workspaceBefore: string | null;
}

export interface EnvironmentMutationReceipt extends EnvironmentReceiptPayload {
  readonly digest: string;
}

export function createEnvironmentReceipt(
  plan: EnvironmentPlan,
  receiptPath: string,
  workspaceBefore: string | null,
): EnvironmentMutationReceipt {
  const payload: EnvironmentReceiptPayload = {
    schemaVersion: 1,
    receiptPath,
    plan,
    workspaceBefore,
  };

  return {
    ...payload,
    digest: sha256(canonicalJson(payload)),
  };
}

export function validateEnvironmentReceipt(
  value: unknown,
  receiptPath: string,
  reviewedDigest: string,
): EnvironmentMutationReceipt {
  requireMetadataPath(receiptPath);

  const record = requireRecord(value, [
    'schemaVersion',
    'receiptPath',
    'plan',
    'workspaceBefore',
    'digest',
  ]);

  requireCondition(
    record['schemaVersion'] === 1 && record['receiptPath'] === receiptPath,
    'Unsupported receipt version or location.',
  );

  const rawPlan = requireRecord(record['plan'], [
    'schemaVersion',
    'toolVersion',
    'choices',
    'inputs',
    'operations',
    'digest',
  ]);

  const plan = validateEnvironmentPlan(rawPlan, requireDigest(rawPlan['digest']));

  requireCondition(plan.operations.length > 0, 'A no-op plan cannot own a mutation receipt.');

  const workspaceBefore = record['workspaceBefore'];

  requireCondition(
    workspaceBefore === null ||
      (typeof workspaceBefore === 'string' && workspaceBefore.length <= 4 * 1024 * 1024),
    'Invalid workspace preimage.',
  );

  const workspaceEdit = plan.operations.find((operation) => operation.kind === 'edit-workspace');

  requireCondition(
    workspaceEdit
      ? typeof workspaceBefore === 'string' && sha256(workspaceBefore) === workspaceEdit.before
      : workspaceBefore === null,
    'Receipt workspace preimage does not match the owned operation.',
  );

  const receipt = createEnvironmentReceipt(plan, receiptPath, workspaceBefore);

  requireCondition(
    receipt.digest === requireDigest(record['digest']) &&
      receipt.digest === requireDigest(reviewedDigest),
    'Receipt digest does not match reviewed content.',
  );

  return receipt;
}
