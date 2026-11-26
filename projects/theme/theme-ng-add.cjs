'use strict';
const { SchematicsException } = require('@angular-devkit/schematics');
const { readFileSync } = require('node:fs');
const path = require('node:path');
const posix = path.posix;
const base = 'node_modules/@rivinia/theme/theme.css';
function fail(message) {
  throw new SchematicsException(`[rivinia/theme] ${message}`);
}
function safeRelative(value, allowEmpty = false) {
  if (
    typeof value !== 'string' ||
    (!allowEmpty && !value) ||
    value.startsWith('/') ||
    /[\\:\x00-\x1f]/.test(value) ||
    value.split('/').some((part) => part === '..')
  )
    fail('Expected a workspace-relative path without traversal.');
  return value;
}
function entryPath(entry) {
  return typeof entry === 'string' ? entry : entry?.input;
}
function samePath(a, b) {
  return typeof a === 'string' && posix.normalize(a) === b;
}
function ngAdd(options = {}) {
  return (tree, context) => {
    let jsonc;
    try {
      jsonc = require('jsonc-parser');
    } catch {
      fail('Install jsonc-parser@3 as a development dependency, then rerun ng add.');
    }
    const raw = tree.read('/angular.json')?.toString('utf8');
    if (!raw) fail('Angular workspace angular.json is missing.');
    const errors = [];
    const workspace = jsonc.parse(raw, errors, { allowTrailingComma: true });
    if (
      errors.length ||
      !workspace ||
      typeof workspace.projects !== 'object' ||
      !workspace.projects
    )
      fail('Invalid Angular workspace JSONC.');
    const apps = Object.entries(workspace.projects).filter(
      ([, project]) => project?.projectType === 'application',
    );
    const chosen = options.project
      ? apps.find(([name]) => name === options.project)
      : apps.length === 1
        ? apps[0]
        : undefined;
    if (!chosen) fail('Specify --project for an existing application.');
    const [name, project] = chosen;
    const container = project.architect ? 'architect' : 'targets';
    const build = project[container]?.build;
    if (
      !build ||
      ![
        '@angular/build:application',
        '@angular-devkit/build-angular:application',
        '@angular-devkit/build-angular:browser',
      ].includes(build.builder)
    )
      fail('Unsupported build target; configure styles manually.');
    if (Object.values(build.configurations ?? {}).some((config) => Object.hasOwn(config, 'styles')))
      fail('Named build configuration overrides styles; configure each configuration manually.');
    if (typeof project.sourceRoot !== 'string' || !project.sourceRoot)
      fail('Application sourceRoot must be explicit.');
    const sourceRoot = safeRelative(project.sourceRoot);
    const tokens = posix.join(sourceRoot, safeRelative(options.tokensPath ?? 'theme.tokens.css'));
    if (
      !tokens.endsWith('.css') ||
      tokens === sourceRoot ||
      !tokens.startsWith(posix.normalize(sourceRoot) + '/')
    )
      fail('Token path must be a CSS file within sourceRoot.');
    const styles = build.options?.styles ?? [];
    if (!Array.isArray(styles) || styles.some((entry) => typeof entryPath(entry) !== 'string'))
      fail('Unsupported global styles configuration.');
    const next = [...styles];
    for (const entry of styles) {
      const input = entryPath(entry);
      if (samePath(input, base) || samePath(input, tokens)) {
        if (typeof entry !== 'string' && (entry.inject === false || entry.bundleName))
          fail('Theme stylesheet uses a nonstandard bundle or inject:false.');
        continue;
      }
      if (input.includes('@rivinia/theme'))
        fail(
          'Existing Theme adapter or stylesheet entry; configure manually to avoid duplicate base.',
        );
      const css = tree.read('/' + input)?.toString('utf8');
      if (css && /@rivinia\/theme/.test(css))
        fail(
          'Existing Theme import in global stylesheet; configure manually to avoid duplicate base.',
        );
    }
    const counts = [base, tokens].map(
      (target) => styles.filter((entry) => samePath(entryPath(entry), target)).length,
    );
    if (counts.some((count) => count > 1)) fail('Duplicate Theme stylesheet registration.');
    if (!counts[0] && counts[1])
      fail('Consumer tokens already registered without base; configure order manually.');
    if (!counts[0]) next.push(base);
    if (!counts[1]) next.push(tokens);
    if (
      next.findIndex((entry) => samePath(entryPath(entry), base)) >
      next.findIndex((entry) => samePath(entryPath(entry), tokens))
    )
      fail('Base must precede consumer tokens.');
    const roles = {
      primaryColor: 'primary',
      surfaceColor: 'surface',
      textColor: 'text',
      borderColor: 'border',
    };
    const scope = options.scope ?? 'root';
    if (!['root', 'light', 'dark', 'system'].includes(scope)) fail('Invalid override scope.');
    const overrides = Object.entries(roles)
      .filter(([key]) => options[key] !== undefined)
      .map(([key, role]) => {
        if (
          typeof options[key] !== 'string' ||
          !/^#(?:[0-9a-fA-F]{3}|[0-9a-fA-F]{6})$/.test(options[key])
        )
          fail(`Invalid opaque hex color: ${key}`);
        return `  --rv-color-${role}: ${options[key]};`;
      });
    const exists = tree.exists('/' + tokens);
    if (exists && overrides.length)
      fail('Existing consumer token file is preserved; apply explicit overrides manually.');
    const template = exists
      ? undefined
      : readFileSync(path.join(__dirname, 'consumer-tokens.css'), 'utf8') +
        (overrides.length
          ? `\n/* Explicit application overrides; recheck contrast. */\n${scope === 'root' ? ':root' : `[data-rv-theme='${scope}']`} {\n${overrides.join('\n')}\n}\n`
          : '');
    const updated =
      next.length === styles.length
        ? raw
        : jsonc.applyEdits(
            raw,
            jsonc.modify(raw, ['projects', name, container, 'build', 'options', 'styles'], next, {
              formattingOptions: {
                insertSpaces: true,
                tabSize: 2,
                eol: raw.includes('\r\n') ? '\r\n' : '\n',
              },
            }),
          );
    // No Tree writes until validation and asset loading complete.
    if (template !== undefined) tree.create('/' + tokens, template);
    if (updated !== raw) tree.overwrite('/angular.json', updated);
    context.logger.info(
      `Theme CSS and ${tokens} configured. Styling-stack adapters are opt-in; replace the base entry if using an adapter that includes it.`,
    );
    return tree;
  };
}
module.exports = { ngAdd };
