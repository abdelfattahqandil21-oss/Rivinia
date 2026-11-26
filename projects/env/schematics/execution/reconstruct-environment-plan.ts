import type { Tree } from '@angular-devkit/schematics';

import { createEnvironmentPlan } from '../planning/create-environment-plan.js';
import { canonicalJson, sha256 } from '../planning/plan-integrity.js';

import {
  requireCondition,
  validateEnvironmentChoices,
  validateEnvironmentPlan,
} from '../validation/validate-plan.js';

import { captureEnvironmentSnapshots, requireDiscovery } from './capture-environment-snapshots.js';

import type {
  EnvironmentPlan,
  EnvironmentPlanChoices,
  PreparedEnvironmentPlan,
} from '../planning/environment-plan.types.js';

export interface ReconstructedEnvironmentPlan {
  readonly prepared: PreparedEnvironmentPlan;
  readonly snapshots: ReadonlyMap<string, Uint8Array | null>;
}

export function reconstructEnvironmentPlan(
  snapshots: ReadonlyMap<string, Uint8Array | null>,
  root: string,
  choices: EnvironmentPlanChoices,
  reviewed?: EnvironmentPlan,
): ReconstructedEnvironmentPlan {
  const workspace = snapshots.get('angular.json');

  requireCondition(workspace !== undefined && workspace !== null, 'Workspace snapshot is missing.');

  requireDiscovery(workspace, root, choices);

  const result = createEnvironmentPlan(snapshots, choices);

  if (!result.ok) {
    const code = result.diagnostics[0]?.code ?? 'ENV_PLAN_INPUT_INVALID';

    throw new Error('Environment planning blocked: ' + code);
  }

  const prepared = result.prepared;

  if (reviewed) {
    requireCondition(
      canonicalJson(prepared.plan) === canonicalJson(reviewed),
      'Reviewed plan is stale or differs from reconstructed operations.',
    );
  }

  for (const change of prepared.changes) {
    requireCondition(
      sha256(change.content) === change.operation.after,
      'Prepared operation content does not match its fingerprint.',
    );

    if (change.operation.kind === 'edit-workspace') {
      requireDiscovery(change.content, root, choices);
    }
  }

  return { prepared, snapshots };
}

export function prepareEnvironmentPlan(
  tree: Tree,
  root: string,
  value: unknown,
): ReconstructedEnvironmentPlan {
  const choices = validateEnvironmentChoices(value);

  const snapshots = captureEnvironmentSnapshots(tree, root, choices);

  return reconstructEnvironmentPlan(snapshots, root, choices);
}

export function reconstructReviewedPlan(
  tree: Tree,
  root: string,
  value: unknown,
  reviewedDigest: string,
): ReconstructedEnvironmentPlan {
  const plan = validateEnvironmentPlan(value, reviewedDigest);

  const snapshots = captureEnvironmentSnapshots(tree, root, plan.choices);

  return reconstructEnvironmentPlan(snapshots, root, plan.choices, plan);
}
