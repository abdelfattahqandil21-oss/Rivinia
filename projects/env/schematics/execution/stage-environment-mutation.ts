import { verifyMetadataDestination } from './metadata-destination.js';
import { requireBytePreservingFormatterBoundary } from './formatter-boundary.js';
import type { Tree } from '@angular-devkit/schematics';

import { sha256 } from '../planning/plan-integrity.js';
import { readMetadataJson } from '../validation/read-metadata-json.js';
import { requireCondition } from '../validation/validate-plan.js';

import {
  captureEnvironmentSnapshots,
  readVerifiedSnapshot,
  requireDiscovery,
  requireMetadataPath,
} from './capture-environment-snapshots.js';

import {
  createEnvironmentReceipt,
  MAX_RECEIPT_BYTES,
  validateEnvironmentReceipt,
  type EnvironmentMutationReceipt,
} from './environment-receipt.js';

import {
  reconstructEnvironmentPlan,
  reconstructReviewedPlan,
} from './reconstruct-environment-plan.js';

export interface StagedEnvironmentMutation {
  readonly tree: Tree;
  readonly receipt: EnvironmentMutationReceipt | null;
}

function reversalMarkerPath(receiptPath: string): string {
  return receiptPath + '.reverted.json';
}

function requireUnusedReceipt(tree: Tree, root: string, receiptPath: string): string {
  const marker = reversalMarkerPath(receiptPath);

  requireMetadataPath(marker);

  requireCondition(
    readVerifiedSnapshot(tree, root, marker, MAX_RECEIPT_BYTES, 'write') === null,
    'Receipt has already been reversed.',
  );

  return marker;
}

function treeFingerprint(tree: Tree, path: string): string | null {
  const bytes = tree.read('/' + path);

  return bytes === null ? null : sha256(bytes);
}

export function stageEnvironmentApply(
  tree: Tree,
  root: string,
  value: unknown,
  reviewedDigest: string,
  receiptPath: string,
): StagedEnvironmentMutation {
  const { prepared, snapshots } = reconstructReviewedPlan(tree, root, value, reviewedDigest);

  const workspace = snapshots.get('angular.json');

  requireCondition(
    workspace !== undefined && workspace !== null,
    'Workspace snapshot is unavailable.',
  );

  const document = requireDiscovery(workspace, root, prepared.plan.choices);

  requireMetadataPath(receiptPath, document);
  verifyMetadataDestination(root, document, receiptPath);

  if (prepared.changes.length === 0) {
    return { tree, receipt: null };
  }

  requireCondition(
    readVerifiedSnapshot(tree, root, receiptPath, MAX_RECEIPT_BYTES, 'write') === null,
    'Receipt destination already exists.',
  );

  requireUnusedReceipt(tree, root, receiptPath);

  requireBytePreservingFormatterBoundary(
    tree,
    root,
    prepared.changes.map((change) => change.operation.path),
  );

  const workspaceBefore = prepared.changes.some(
    (change) => change.operation.kind === 'edit-workspace',
  )
    ? new TextDecoder('utf-8', {
        fatal: true,
        ignoreBOM: true,
      }).decode(workspace)
    : null;

  const receipt = createEnvironmentReceipt(prepared.plan, receiptPath, workspaceBefore);

  const receiptBytes = Buffer.from(JSON.stringify(receipt, null, 2) + '\n', 'utf8');

  requireCondition(
    receiptBytes.byteLength <= MAX_RECEIPT_BYTES,
    'Generated receipt exceeds the supported limit.',
  );

  const branch = tree.branch();

  for (const change of prepared.changes) {
    const operation = change.operation;

    requireCondition(
      treeFingerprint(branch, operation.path) === operation.before,
      'Mutation input no longer matches reviewed state.',
    );

    const path = '/' + operation.path;
    const content = Buffer.from(change.content);

    if (operation.kind === 'create-environment') {
      branch.create(path, content);
    } else {
      branch.overwrite(path, content);
    }

    requireCondition(
      treeFingerprint(branch, operation.path) === operation.after,
      'Staged mutation failed its postcondition.',
    );
  }

  branch.create('/' + receiptPath, receiptBytes);

  requireCondition(
    treeFingerprint(branch, receiptPath) === sha256(receiptBytes),
    'Staged receipt failed its postcondition.',
  );

  return { tree: branch, receipt };
}

export function stageEnvironmentRevert(
  tree: Tree,
  root: string,
  receiptPath: string,
  reviewedDigest: string,
): StagedEnvironmentMutation {
  requireMetadataPath(receiptPath);

  const bytes = readVerifiedSnapshot(tree, root, receiptPath, MAX_RECEIPT_BYTES, 'read');

  requireCondition(bytes !== null, 'Mutation receipt is missing.');

  const receipt = validateEnvironmentReceipt(
    readMetadataJson(bytes, MAX_RECEIPT_BYTES),
    receiptPath,
    reviewedDigest,
  );

  const marker = requireUnusedReceipt(tree, root, receiptPath);

  const snapshots = captureEnvironmentSnapshots(tree, root, receipt.plan.choices, true);

  const currentWorkspace = snapshots.get('angular.json');

  requireCondition(
    currentWorkspace !== undefined && currentWorkspace !== null,
    'Current workspace snapshot is missing.',
  );

  requireMetadataPath(receiptPath, requireDiscovery(currentWorkspace, root, receipt.plan.choices));

  for (const operation of receipt.plan.operations) {
    const current = snapshots.get(operation.path);

    requireCondition(
      current !== undefined && current !== null && sha256(current) === operation.after,
      'Receipt post-state no longer matches the workspace: ' + operation.path,
    );

    if (operation.kind === 'create-environment') {
      snapshots.set(operation.path, null);
    } else {
      requireCondition(receipt.workspaceBefore !== null, 'Receipt workspace preimage is missing.');

      snapshots.set(operation.path, new TextEncoder().encode(receipt.workspaceBefore));
    }
  }

  verifyMetadataDestination(
    root,
    requireDiscovery(currentWorkspace, root, receipt.plan.choices),
    marker,
  );

  reconstructEnvironmentPlan(snapshots, root, receipt.plan.choices, receipt.plan);

  requireBytePreservingFormatterBoundary(
    tree,
    root,
    receipt.plan.operations
      .filter((operation) => operation.kind === 'edit-workspace')
      .map((operation) => operation.path),
  );

  const branch = tree.branch();

  for (const operation of receipt.plan.operations) {
    requireCondition(
      treeFingerprint(branch, operation.path) === operation.after,
      'Reversal input no longer matches the owned state.',
    );

    const path = '/' + operation.path;

    if (operation.kind === 'create-environment') {
      branch.delete(path);
    } else {
      requireCondition(receipt.workspaceBefore !== null, 'Receipt workspace preimage is missing.');

      branch.overwrite(path, Buffer.from(receipt.workspaceBefore, 'utf8'));
    }

    requireCondition(
      treeFingerprint(branch, operation.path) === operation.before,
      'Staged reversal failed its postcondition.',
    );
  }

  const markerBytes = Buffer.from(
    JSON.stringify({
      schemaVersion: 1,
      receiptDigest: receipt.digest,
      state: 'reverted',
    }) + '\n',
    'utf8',
  );

  branch.create('/' + marker, markerBytes);

  requireCondition(
    treeFingerprint(branch, marker) === sha256(markerBytes),
    'Reversal marker postcondition failed.',
  );

  return { tree: branch, receipt };
}
