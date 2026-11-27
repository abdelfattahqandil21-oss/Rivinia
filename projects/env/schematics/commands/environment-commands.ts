import { existsSync } from 'node:fs';
import { dirname, join } from 'node:path';

import type { Rule, SchematicContext, Tree } from '@angular-devkit/schematics';

import {
  readVerifiedSnapshot,
  requireMetadataPath,
} from '../execution/capture-environment-snapshots.js';

import {
  prepareEnvironmentPlan,
  reconstructReviewedPlan,
} from '../execution/reconstruct-environment-plan.js';

import {
  stageEnvironmentApply,
  stageEnvironmentRevert,
} from '../execution/stage-environment-mutation.js';

import { verifyMetadataDestination } from '../execution/metadata-destination.js';

import { readMetadataJson } from '../validation/read-metadata-json.js';

import { requireCondition, validateEnvironmentChoices } from '../validation/validate-plan.js';

import { parseWorkspaceDocument } from '../workspace/parse-workspace-document.js';

import { discoverWorkspace } from '../workspace/discover-workspace.js';

import { selectApplications } from '../workspace/select-applications.js';

import {
  createConventionalChoices,
  normalizeSchematicSelection,
  resolveProjectSelection,
  type SelectionOptions,
} from './resolve-command-options.js';

import type { EnvironmentPlanChoices } from '../planning/environment-plan.types.js';

import type { WorkspaceDocument } from '../workspace/workspace.types.js';

const MAX_PLAN_BYTES = 1024 * 1024;

interface PlanOptions extends SelectionOptions {
  readonly planFile: string;
}

interface SetupOptions extends SelectionOptions {
  readonly receiptFile?: string;
}

interface ReviewedPlanOptions {
  readonly planFile: string;
  readonly reviewedDigest: string;
}

interface ApplyOptions extends ReviewedPlanOptions {
  readonly receiptFile: string;
}

interface RevertOptions {
  readonly receiptFile: string;
  readonly reviewedDigest: string;
}

function findWorkspaceRoot(): string {
  let directory = process.cwd();

  for (;;) {
    if (existsSync(join(directory, 'angular.json'))) {
      return directory;
    }

    const parent = dirname(directory);

    requireCondition(parent !== directory, 'Run the schematic inside an Angular workspace.');

    directory = parent;
  }
}

function readWorkspace(
  tree: Tree,
  root: string,
): {
  readonly bytes: Uint8Array;
  readonly document: WorkspaceDocument;
} {
  const bytes = readVerifiedSnapshot(tree, root, 'angular.json', 4 * 1024 * 1024, 'read');

  requireCondition(bytes !== null, 'Angular workspace configuration is missing.');

  const result = parseWorkspaceDocument(bytes);

  if (!result.ok) {
    throw new Error(
      'Workspace parsing blocked: ' +
        (result.diagnostics[0]?.code ?? 'ENV_WORKSPACE_STRUCTURE_INVALID'),
    );
  }

  return { bytes, document: result.document };
}

function readJsonArtifact(tree: Tree, root: string, path: string): unknown {
  requireMetadataPath(path);

  const bytes = readVerifiedSnapshot(tree, root, path, MAX_PLAN_BYTES, 'read');

  requireCondition(bytes !== null, 'Required JSON artifact is missing.');

  try {
    return readMetadataJson(bytes, MAX_PLAN_BYTES);
  } catch {
    throw new Error('JSON artifact is invalid or unsupported.');
  }
}

function resolveChoices(
  tree: Tree,
  root: string,
  document: WorkspaceDocument,
  schematicOptions: SelectionOptions,
): EnvironmentPlanChoices {
  const options = normalizeSchematicSelection(schematicOptions);
  if (options.mappingFile === undefined) {
    return createConventionalChoices(document, options);
  }

  requireCondition(
    options.environments === undefined,
    'Use an explicit mapping or environment selection, not both.',
  );

  requireMetadataPath(options.mappingFile, document);

  const choices = validateEnvironmentChoices(readJsonArtifact(tree, root, options.mappingFile));

  const projects = resolveProjectSelection(options);

  if (projects !== undefined) {
    requireCondition(
      JSON.stringify(projects) === JSON.stringify(choices.applications.map((app) => app.project)),
      'Explicit project selection differs from the mapping.',
    );
  }

  return choices;
}

function reportReceipt(context: SchematicContext, path: string, digest: string): void {
  context.logger.info('Receipt: ' + path);
  context.logger.info('Receipt digest: ' + digest);
}

export function inspect(options: SelectionOptions): Rule {
  return (tree, context) => {
    const root = findWorkspaceRoot();

    const { bytes, document } = readWorkspace(tree, root);

    const names = resolveProjectSelection(normalizeSchematicSelection(options));

    const inventory = [...document.projects.values()].map((project) => ({
      name: project.name,
      projectType: project.projectType,
      buildBuilder: project.targets.get('build')?.builder,
      configurations: [...(project.targets.get('build')?.configurations?.keys() ?? [])],
    }));

    context.logger.info(JSON.stringify(inventory, null, 2));

    const selected = selectApplications(document, names);

    if (!selected.ok) {
      context.logger.info('Explicit application selection is required for setup.');

      return tree;
    }

    const result = discoverWorkspace(
      bytes,
      root,
      selected.applications.map((app) => app.name),
    );

    context.logger.info(
      result.ok
        ? 'Discovery eligibility passed.'
        : 'Discovery blocked: ' +
            (result.diagnostics[0]?.code ?? 'ENV_WORKSPACE_STRUCTURE_INVALID'),
    );

    return tree;
  };
}

export function plan(options: PlanOptions): Rule {
  return (tree, context) => {
    const root = findWorkspaceRoot();

    const { document } = readWorkspace(tree, root);

    const choices = resolveChoices(tree, root, document, options);

    requireMetadataPath(options.planFile, document);

    verifyMetadataDestination(root, document, options.planFile);

    requireCondition(
      readVerifiedSnapshot(tree, root, options.planFile, MAX_PLAN_BYTES, 'write') === null,
      'Plan destination already exists.',
    );

    const { prepared } = prepareEnvironmentPlan(tree, root, choices);

    const content = Buffer.from(JSON.stringify(prepared.plan, null, 2) + '\n', 'utf8');

    requireCondition(
      content.byteLength <= MAX_PLAN_BYTES,
      'Generated plan exceeds the supported size.',
    );

    const branch = tree.branch();

    branch.create('/' + options.planFile, content);

    context.logger.info('Plan: ' + options.planFile);
    context.logger.info('Digest: ' + prepared.plan.digest);

    return branch;
  };
}

export function validatePlan(options: ReviewedPlanOptions): Rule {
  return (tree, context) => {
    const root = findWorkspaceRoot();

    reconstructReviewedPlan(
      tree,
      root,
      readJsonArtifact(tree, root, options.planFile),
      options.reviewedDigest,
    );

    context.logger.info('Reviewed plan matches the current workspace.');

    return tree;
  };
}

export function apply(options: ApplyOptions): Rule {
  return (tree, context) => {
    const root = findWorkspaceRoot();

    requireCondition(
      options.planFile !== options.receiptFile,
      'Plan and receipt destinations must be distinct.',
    );

    const result = stageEnvironmentApply(
      tree,
      root,
      readJsonArtifact(tree, root, options.planFile),
      options.reviewedDigest,
      options.receiptFile,
    );

    if (result.receipt === null) {
      context.logger.info('No environment changes required.');
    } else {
      reportReceipt(context, options.receiptFile, result.receipt.digest);
    }

    return result.tree;
  };
}

export function ngAdd(options: SetupOptions): Rule {
  return (tree, context) => {
    const root = findWorkspaceRoot();

    const { document } = readWorkspace(tree, root);

    const choices = resolveChoices(tree, root, document, options);

    const { prepared } = prepareEnvironmentPlan(tree, root, choices);

    const receiptPath =
      options.receiptFile ?? '.rivinia/env/receipt-' + prepared.plan.digest + '.json';

    const result = stageEnvironmentApply(
      tree,
      root,
      prepared.plan,
      prepared.plan.digest,
      receiptPath,
    );

    if (result.receipt === null) {
      context.logger.info('Environment setup is already satisfied.');
    } else {
      reportReceipt(context, receiptPath, result.receipt.digest);
    }

    return result.tree;
  };
}

export function revert(options: RevertOptions): Rule {
  return (tree, context) => {
    const root = findWorkspaceRoot();

    const result = stageEnvironmentRevert(tree, root, options.receiptFile, options.reviewedDigest);

    context.logger.info('Verified environment changes staged for reversal.');

    return result.tree;
  };
}
