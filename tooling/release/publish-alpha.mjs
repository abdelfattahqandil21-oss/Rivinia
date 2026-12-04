#!/usr/bin/env node
import { createHash } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '../..');
const policyPath = join(root, 'tooling/release/alpha-2.json');
const policy = JSON.parse(readFileSync(policyPath, 'utf8'));
const artifactDir = join(root, 'dist/release-alpha-2');
const indexPath = join(artifactDir, 'release-index.json');
const args = new Set(process.argv.slice(2));
const publish = args.has('--publish');
const resume = args.has('--resume');
if (
  [...args].some((arg) => !['--preflight', '--publish', '--resume'].includes(arg)) ||
  args.size > 1
) {
  throw new Error('Usage: node tooling/release/publish-alpha.mjs [--preflight|--publish|--resume]');
}

function run(command, commandArgs, options = {}) {
  return execFileSync(command, commandArgs, {
    cwd: root,
    encoding: 'utf8',
    stdio: ['ignore', 'pipe', 'pipe'],
    timeout: 120_000,
    ...options,
  });
}

function sha256(path) {
  return createHash('sha256').update(readFileSync(path)).digest('hex');
}

function sha512Integrity(path) {
  return `sha512-${createHash('sha512').update(readFileSync(path)).digest('base64')}`;
}

function packageTargets(value, result = []) {
  if (typeof value === 'string') {
    if (value.startsWith('./')) result.push(value.slice(2));
  } else if (Array.isArray(value)) {
    for (const item of value) packageTargets(item, result);
  } else if (value && typeof value === 'object') {
    for (const item of Object.values(value)) packageTargets(item, result);
  }
  return result;
}

function stableJson(value) {
  if (Array.isArray(value)) return value.map(stableJson);
  if (value && typeof value === 'object') {
    return Object.fromEntries(
      Object.entries(value)
        .sort(([left], [right]) => left.localeCompare(right))
        .map(([key, child]) => [key, stableJson(child)]),
    );
  }
  return value;
}

function inspectRegistry(name) {
  let version = null;
  let integrity = null;
  let tags = {};
  try {
    const metadata = run('npm', [
      'view',
      `${name}@${policy.version}`,
      'version',
      'dist.integrity',
      '--json',
      '--registry',
      policy.registry,
    ]).trim();
    const parsed = JSON.parse(metadata);
    version = typeof parsed === 'string' ? parsed : parsed.version;
    integrity = typeof parsed === 'object' ? (parsed['dist.integrity'] ?? null) : null;
  } catch (error) {
    const output = `${error.stdout ?? ''}\n${error.stderr ?? ''}\n${error.message ?? ''}`;
    if (!/E404|404 Not Found|is not in this registry/i.test(output)) {
      throw new Error(`Could not verify registry version state for ${name}: ${output.trim()}`);
    }
  }
  try {
    const output = run('npm', [
      'view',
      name,
      'dist-tags',
      '--json',
      '--registry',
      policy.registry,
    ]).trim();
    tags = output ? JSON.parse(output) : {};
  } catch (error) {
    const output = `${error.stdout ?? ''}\n${error.stderr ?? ''}\n${error.message ?? ''}`;
    if (!/E404|404 Not Found|is not in this registry/i.test(output)) {
      throw new Error(`Could not verify registry dist-tag state for ${name}: ${output.trim()}`);
    }
  }
  return { version, integrity, tags };
}

function sourceIdentity() {
  const dirty = run('git', ['status', '--porcelain', '--untracked-files=all']).trim();
  if (dirty)
    throw new Error('Release preflight and publication require a clean committed source tree.');
  return {
    head: run('git', ['rev-parse', 'HEAD']).trim(),
    tree: run('git', ['rev-parse', 'HEAD^{tree}']).trim(),
  };
}

function validateSource() {
  for (const item of policy.packages) {
    const source = JSON.parse(
      readFileSync(join(root, `projects/${item.project}/package.json`), 'utf8'),
    );
    if (
      source.name !== item.name ||
      source.version !== policy.version ||
      source.license !== 'MIT'
    ) {
      throw new Error(`Source package identity/version/license mismatch: ${item.name}`);
    }
    const internal = {};
    for (const field of ['dependencies', 'peerDependencies', 'optionalDependencies']) {
      for (const [name, version] of Object.entries(source[field] ?? {})) {
        if (name.startsWith('@rivinia/')) internal[name] = version;
      }
    }
    if (
      JSON.stringify(Object.fromEntries(Object.entries(internal).sort())) !==
      JSON.stringify(Object.fromEntries(Object.entries(item.internalDependencies).sort()))
    ) {
      throw new Error(`Internal dependency contract mismatch: ${item.name}`);
    }
    for (const [peer, range] of Object.entries(source.peerDependencies ?? {})) {
      if (!range || typeof range !== 'string')
        throw new Error(`Invalid peer dependency range ${peer} in ${item.name}`);
    }
    for (const optional of Object.keys(source.peerDependenciesMeta ?? {})) {
      if (!(optional in (source.peerDependencies ?? {}))) {
        throw new Error(`Peer metadata has no matching peer ${optional} in ${item.name}`);
      }
    }
    for (const target of packageTargets(source.exports)) {
      if (!existsSync(join(root, `projects/${item.project}`, target))) {
        throw new Error(`Missing source export target ${target} in ${item.name}`);
      }
    }
  }
}

function validateBuilt(item) {
  const folder = join(root, `dist/${item.project}`);
  const manifestPath = join(folder, 'package.json');
  if (!existsSync(manifestPath)) throw new Error(`Missing built package: ${item.name}`);
  const manifest = JSON.parse(readFileSync(manifestPath, 'utf8'));
  if (
    manifest.name !== item.name ||
    manifest.version !== policy.version ||
    manifest.license !== 'MIT'
  ) {
    throw new Error(`Built package identity/version/license mismatch: ${item.name}`);
  }
  const actualKeys = Object.keys(manifest.exports ?? {})
    .filter((key) => key !== './package.json')
    .sort();
  const source = JSON.parse(
    readFileSync(join(root, `projects/${item.project}/package.json`), 'utf8'),
  );
  const expectedKeys = Object.keys(source.exports ?? {}).sort();
  if (JSON.stringify(actualKeys) !== JSON.stringify(expectedKeys)) {
    throw new Error(`Built public export boundary differs from source: ${item.name}`);
  }
  for (const field of [
    'dependencies',
    'peerDependencies',
    'peerDependenciesMeta',
    'optionalDependencies',
  ]) {
    if (
      JSON.stringify(stableJson(manifest[field] ?? {})) !==
      JSON.stringify(stableJson(source[field] ?? {}))
    ) {
      throw new Error(`Built ${field} differs from source for ${item.name}`);
    }
  }
  for (const target of packageTargets(manifest.exports)) {
    if (!existsSync(join(folder, target)))
      throw new Error(`Missing built export target ${target} in ${item.name}`);
  }
  for (const file of ['README.md', 'LICENSE', 'CHANGELOG.md']) {
    if (!existsSync(join(folder, file)))
      throw new Error(`Missing ${file} in built package ${item.name}`);
  }
  return folder;
}

function inspectTarball(item, tarball) {
  const members = run('tar', ['-tzf', tarball]).trim().split('\n');
  for (const file of [
    'package/package.json',
    'package/README.md',
    'package/LICENSE',
    'package/CHANGELOG.md',
  ]) {
    if (!members.includes(file)) throw new Error(`Tarball ${item.name} is missing ${file}`);
  }
  const manifest = JSON.parse(run('tar', ['-xOf', tarball, 'package/package.json']));
  if (
    manifest.name !== item.name ||
    manifest.version !== policy.version ||
    manifest.license !== 'MIT'
  ) {
    throw new Error(`Tarball metadata mismatch: ${item.name}`);
  }
  for (const target of packageTargets(manifest.exports)) {
    if (!members.includes(`package/${target}`))
      throw new Error(`Tarball export target ${target} missing in ${item.name}`);
  }
}

function preflight() {
  const source = sourceIdentity();
  validateSource();
  mkdirSync(artifactDir, { recursive: true });
  const registry = {};
  for (const item of policy.packages) {
    const state = inspectRegistry(item.name);
    if (state.version !== null)
      throw new Error(`${item.name}@${policy.version} already exists in npm registry`);
    registry[item.name] = state;
  }
  const artifacts = [];
  for (const item of policy.packages) {
    const folder = validateBuilt(item);
    const packed = JSON.parse(
      run('npm', ['pack', folder, '--pack-destination', artifactDir, '--json']),
    );
    const filename = packed[0]?.filename;
    if (!filename) throw new Error(`npm pack did not return an artifact for ${item.name}`);
    const tarball = join(artifactDir, filename);
    inspectTarball(item, tarball);
    run('npm', [
      'publish',
      tarball,
      '--dry-run',
      '--tag',
      policy.tag,
      '--access',
      'public',
      '--registry',
      policy.registry,
    ]);
    artifacts.push({ name: item.name, version: policy.version, filename, sha256: sha256(tarball) });
    process.stdout.write(`PASS pack and publish dry-run: ${item.name}@${policy.version}\n`);
  }
  const index = {
    version: policy.version,
    tag: policy.tag,
    registry: policy.registry,
    head: source.head,
    tree: source.tree,
    artifacts,
    registryBefore: registry,
  };
  writeFileSync(indexPath, `${JSON.stringify(index, null, 2)}\n`);
  process.stdout.write(
    `Preflight passed for ${artifacts.length} packages. Artifacts: ${artifactDir}\n`,
  );
}

function publishArtifacts({ resume = false } = {}) {
  if (process.env['RIVINIA_FINAL_RELEASE_APPROVED'] !== '1') {
    throw new Error(
      'Set RIVINIA_FINAL_RELEASE_APPROVED=1 only after explicit final owner approval.',
    );
  }
  if (!existsSync(indexPath)) throw new Error(`Missing preflight artifact index: ${indexPath}`);
  const index = JSON.parse(readFileSync(indexPath, 'utf8'));
  const source = sourceIdentity();
  if (
    index.version !== policy.version ||
    index.tag !== policy.tag ||
    index.artifacts.length !== policy.packages.length ||
    index.head !== source.head ||
    index.tree !== source.tree
  ) {
    throw new Error(
      'Preflight artifacts do not match the current clean source and release manifest.',
    );
  }
  const verified = [];
  for (const [position, item] of policy.packages.entries()) {
    const artifact = index.artifacts[position];
    if (artifact.name !== item.name || artifact.version !== policy.version) {
      throw new Error(`Artifact order or identity mismatch at ${item.name}`);
    }
    const tarball = join(artifactDir, artifact.filename);
    if (!existsSync(tarball) || sha256(tarball) !== artifact.sha256) {
      throw new Error(`Preflight artifact missing or modified: ${artifact.filename}`);
    }
    inspectTarball(item, tarball);
    const current = inspectRegistry(item.name);
    const before = index.registryBefore[item.name];
    if (!before || before.version !== null) {
      throw new Error(`Invalid preflight registry snapshot for ${item.name}.`);
    }
    const tagStateMatches =
      JSON.stringify(stableJson(current.tags)) === JSON.stringify(stableJson(before.tags));
    if (current.version === policy.version && resume) {
      if (
        current.integrity !== sha512Integrity(tarball) ||
        current.tags[policy.tag] !== policy.version ||
        current.tags.latest !== before.tags.latest
      ) {
        throw new Error(
          `Already-published ${item.name}@${policy.version} does not match the exact artifact/tag state; stop for manual review.`,
        );
      }
      verified.push({ item, tarball, published: true });
      continue;
    }
    if (current.version !== null) {
      throw new Error(
        `${item.name}@${policy.version} already exists; use --resume only after inspecting the release state.`,
      );
    }
    if (!tagStateMatches) {
      throw new Error(
        `Registry tags changed since preflight for ${item.name}; stop and inspect registry state.`,
      );
    }
    verified.push({ item, tarball, published: false });
  }
  if (!resume && verified.some((entry) => entry.published)) {
    throw new Error('A release is already partial; inspect it and use --resume.');
  }
  for (const entry of verified) {
    const { item, tarball, published } = entry;
    if (published) {
      process.stdout.write(`RESUME verified ${item.name}@${policy.version}; already published\n`);
      continue;
    }
    run('npm', [
      'publish',
      tarball,
      '--tag',
      policy.tag,
      '--access',
      'public',
      '--registry',
      policy.registry,
    ]);
    const state = inspectRegistry(item.name);
    if (
      state.version !== policy.version ||
      state.integrity !== sha512Integrity(tarball) ||
      state.tags[policy.tag] !== policy.version
    ) {
      throw new Error(
        `Published registry verification failed for ${item.name}; stop and inspect partial release.`,
      );
    }
    const expectedLatest = index.registryBefore[item.name].tags.latest;
    if (state.tags.latest !== expectedLatest) {
      throw new Error(
        `The latest dist-tag changed unexpectedly for ${item.name}; stop and inspect registry state.`,
      );
    }
    process.stdout.write(
      `PUBLISHED and verified ${item.name}@${policy.version} with tag ${policy.tag}\n`,
    );
  }
}

if (publish) publishArtifacts();
else if (resume) publishArtifacts({ resume: true });
else preflight();
