import assert from 'node:assert/strict';
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { resolve, dirname, relative, isAbsolute, sep } from 'node:path';
import { pathToFileURL } from 'node:url';

export const requirementPattern = /^#{2,3} ([A-Z][A-Z0-9]*-[A-Z][A-Z0-9]*-\d{3}):/gm;

export function inspectRequirements(content) {
  const matches = [...content.matchAll(requirementPattern)];
  const errors = [];
  for (const [index, match] of matches.entries()) {
    const section = content.slice(match.index, matches[index + 1]?.index ?? content.length);
    const acceptance = [...section.matchAll(/^(?:\*\*Acceptance:\*\*|Acceptance:)\s*\S/gm)];
    if (acceptance.length !== 1)
      errors.push(`${match[1]}: expected exactly one acceptance statement`);
  }
  return { ids: matches.map((match) => match[1]), errors };
}

export function markdownFiles(directory) {
  return readdirSync(directory, { withFileTypes: true }).flatMap((entry) => {
    const path = resolve(directory, entry.name);
    return entry.isDirectory()
      ? markdownFiles(path)
      : entry.isFile() && entry.name.endsWith('.md')
        ? [path]
        : [];
  });
}

export function checkDocumentation(root) {
  const files = ['docs', 'specs'].flatMap((name) => markdownFiles(resolve(root, name)));
  files.push(
    ...['AGENTS.md', 'README.md', 'CONTRIBUTING.md', 'CONTRIBUTORS.md', 'SECURITY.md'].map((name) =>
      resolve(root, name),
    ),
  );
  const errors = [];
  const ids = new Set();
  const owners = new Set();
  for (const path of files) {
    const name = relative(root, path);
    const content = readFileSync(path, 'utf8');
    if (!content.startsWith('# ') || !content.endsWith('\n') || content.includes('\r'))
      errors.push(`${name}: title, LF or final newline`);
    // Markdown two-space hard line breaks are not used by the current baseline.
    for (const [index, line] of content.split('\n').entries()) {
      if (line !== line.trimEnd()) errors.push(`${name}:${index + 1}: trailing whitespace`);
    }
    for (const match of content.matchAll(/\[[^\]]+\]\(([^)]+)\)/g)) {
      const target = match[1];
      if (target.includes('://') || target.startsWith('#') || target.startsWith('mailto:'))
        continue;
      const destination = resolve(dirname(path), target.split('#')[0]);
      const rel = relative(root, destination);
      if (isAbsolute(rel) || rel === '..' || rel.startsWith(`..${sep}`) || !existsSync(destination))
        errors.push(`${name}: invalid local link ${target}`);
    }
    if (!name.startsWith(`specs${sep}`)) continue;
    const result = inspectRequirements(content);
    if (result.ids.length) owners.add(name.split(sep)[1]);
    errors.push(...result.errors.map((error) => `${name}: ${error}`));
    for (const id of result.ids) {
      if (ids.has(id)) errors.push(`${name}: duplicate requirement ${id}`);
      ids.add(id);
    }
  }
  for (const owner of [
    'core',
    'datepicker',
    'env',
    'forms',
    'http',
    'i18n',
    'integration',
    'menu',
    'modal',
    'select',
    'table',
    'theme',
    'toast',
  ]) {
    if (!owners.has(owner)) errors.push(`Missing specification owner: ${owner}`);
  }
  return { errors, requirements: ids.size, files: files.length };
}

export function checkToolchain(root) {
  const read = (name) => readFileSync(resolve(root, name), 'utf8');
  const pkg = JSON.parse(read('package.json'));
  const ts = JSON.parse(read('tsconfig.json'));
  assert.equal(pkg.private, true, 'Workspace must remain private');
  assert.equal(pkg.packageManager, 'pnpm@12.18.0');
  assert.equal(pkg.engines.node, '24.21.0');
  assert.equal(process.version, 'v24.21.0');
  for (const key of [
    'strict',
    'noUncheckedIndexedAccess',
    'exactOptionalPropertyTypes',
    'noImplicitOverride',
    'noImplicitReturns',
    'noFallthroughCasesInSwitch',
    'noPropertyAccessFromIndexSignature',
    'isolatedModules',
    'forceConsistentCasingInFileNames',
  ])
    assert.equal(ts.compilerOptions[key], true, key);
  assert.equal(ts.compilerOptions.skipLibCheck, false);
  for (const key of ['strictTemplates', 'strictInjectionParameters', 'strictInputAccessModifiers'])
    assert.equal(ts.angularCompilerOptions[key], true, key);
  for (const [name, version] of Object.entries({ ...pkg.dependencies, ...pkg.devDependencies }))
    assert.match(version, /^\d+\.\d+\.\d+$/, `Expected exact stable root dependency: ${name}`);
  const yaml = read('pnpm-workspace.yaml');
  for (const [key, value] of Object.entries({
    strictPeerDependencies: 'true',
    autoInstallPeers: 'false',
    engineStrict: 'true',
    saveExact: 'true',
  })) {
    assert.deepEqual(
      [...yaml.matchAll(new RegExp(`^${key}:\\s*(\\S+)\\s*$`, 'gm'))].map((m) => m[1]),
      [value],
      key,
    );
  }
  assert.ok(
    yaml.includes("'@angular/build@22.3.0>@oxc-parser/binding-wasm32-wasi:optional': '-'"),
    'Review approved WASI workaround before changing it',
  );
  assert.ok(
    !/^\s*(?:peerDependencyRules|allowedVersions|ignoreMissing):/m.test(yaml),
    'Peer validation exception requires review',
  );
  assert.ok(!existsSync(resolve(root, '.npmrc')), 'Review additional project npm settings');
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  const root = resolve(import.meta.dirname, '../..');
  checkToolchain(root);
  const result = checkDocumentation(root);
  if (result.errors.length) throw new Error(result.errors.join('\n'));
  console.log(
    `PASS: ${result.files} Markdown documents; ${result.requirements} unique requirement IDs; local link targets and acceptance mapping`,
  );
  console.log('PASS: root toolchain constraints (not a full dependency graph audit)');
}
