'use strict';
const { SchematicsException } = require('@angular-devkit/schematics');
const ts = require('typescript');
const path = require('node:path').posix;
const names = {
  ar: 'العربية',
  en: 'English',
  fr: 'Français',
  de: 'Deutsch',
  es: 'Español',
  he: 'עברית',
  fa: 'فارسی',
  ur: 'اردو',
};
const rtl = new Set(['ar', 'he', 'fa', 'ur', 'ps', 'yi', 'dv', 'sd']);
function fail(message) {
  throw new SchematicsException(`[rivinia/i18n] ${message}`);
}
function languages(raw) {
  const list = Array.isArray(raw) ? raw : (raw ?? 'ar,en').split(',');
  if (list.length === 0) fail('Select at least one language.');
  const seen = new Set();
  return list.map((value) => {
    if (typeof value !== 'string' || !/^[a-zA-Z]{2,8}(?:-[a-zA-Z0-9]{1,8})*$/.test(value.trim()))
      fail('Invalid language tag.');
    let locale;
    try {
      locale = Intl.getCanonicalLocales(value.trim())[0];
    } catch {
      fail(`Invalid locale: ${value}`);
    }
    if (seen.has(locale)) fail(`Duplicate locale: ${locale}`);
    seen.add(locale);
    const id = locale.toLowerCase();
    const base = new Intl.Locale(locale).language;
    return {
      id,
      locale,
      displayName: names[id] ?? names[base] ?? id,
      dir: rtl.has(base) ? 'rtl' : 'ltr',
    };
  });
}
function safePath(value) {
  if (
    typeof value !== 'string' ||
    value.includes('\\') ||
    value.startsWith('/') ||
    value.split('/').includes('..')
  )
    fail('Unsupported workspace path.');
  return '/' + path.normalize(value).replace(/^\.\/?/, '');
}
function ngAdd(options) {
  return (tree, context) => {
    const workspaceText = tree.read('/angular.json')?.toString('utf8');
    if (workspaceText === undefined) fail('angular.json not found.');
    const workspace = ts.parseConfigFileTextToJson('angular.json', workspaceText);
    if (workspace.error) fail('Invalid angular.json.');
    const projects = workspace.config.projects ?? {};
    const candidates = Object.keys(projects).filter(
      (name) => projects[name].projectType === 'application',
    );
    const selected =
      options.project ||
      (candidates.includes(workspace.config.defaultProject)
        ? workspace.config.defaultProject
        : candidates.length === 1
          ? candidates[0]
          : undefined);
    if (!selected || !candidates.includes(selected)) fail('Choose an application with --project.');
    const project = projects[selected];
    const sourceRoot = project.sourceRoot ?? path.join(project.root ?? '', 'src');
    const file = safePath(path.join(sourceRoot, 'app/app.config.ts'));
    const original = tree.read(file)?.toString('utf8');
    if (original === undefined) fail(`Unsupported standalone layout: ${file}. Configure manually.`);
    const source = ts.createSourceFile(
      file,
      original,
      ts.ScriptTarget.Latest,
      true,
      ts.ScriptKind.TS,
    );
    if (source.parseDiagnostics.length) fail('Invalid app.config.ts.');
    if (
      source.statements.some(
        (node) =>
          ts.isImportDeclaration(node) &&
          ts.isStringLiteral(node.moduleSpecifier) &&
          node.moduleSpecifier.text === '@rivinia/i18n',
      )
    ) {
      context.logger.info('[rivinia/i18n] Existing i18n import; no files changed.');
      return tree;
    }
    const declarations = source.statements
      .filter(ts.isVariableStatement)
      .flatMap((statement) => statement.declarationList.declarations)
      .filter((node) => ts.isIdentifier(node.name) && node.name.text === 'appConfig');
    if (
      declarations.length !== 1 ||
      !declarations[0].initializer ||
      !ts.isObjectLiteralExpression(declarations[0].initializer)
    )
      fail('Expected a standalone appConfig object.');
    const props = declarations[0].initializer.properties;
    if (props.some(ts.isSpreadAssignment))
      fail('Spread configuration requires manual integration.');
    const providers = props.filter(
      (node) =>
        ts.isPropertyAssignment(node) &&
        (ts.isIdentifier(node.name) || ts.isStringLiteral(node.name)) &&
        node.name.text === 'providers',
    );
    if (providers.length !== 1 || !ts.isArrayLiteralExpression(providers[0].initializer))
      fail('Expected one literal providers array.');
    if (/\bprovideRiviniaI18n\b/.test(original))
      fail('Existing identifier requires manual integration.');
    const entries = languages(options.languages);
    const defaultLanguage = options.defaultLanguage?.toLowerCase() || entries[0].id;
    if (!entries.some(({ id }) => id === defaultLanguage))
      fail('Default language must be selected.');
    const publicPath = safePath(path.join(project.root ?? '', 'public'));
    const assets = (project.architect ?? project.targets)?.build?.options?.assets ?? [];
    const publicInput = publicPath.slice(1);
    if (
      !assets.some(
        (asset) =>
          typeof asset === 'object' &&
          asset.glob === '**/*' &&
          path.normalize(asset.input ?? '').replace(/\/$/, '') === publicInput &&
          ['', '/'].includes(asset.output ?? ''),
      )
    )
      fail('Expected a public asset mapping to the application root. Configure manually.');
    const dictionaryPaths = entries.map(({ id }) => path.join(publicPath, 'i18n', `${id}.json`));
    const array = providers[0].initializer;
    const config = {
      languages: entries,
      defaultLanguage,
      detectBrowserLanguage: options.detectBrowserLanguage === true,
    };
    const edit = `\n    provideRiviniaI18n(${JSON.stringify(config, null, 2).replace(/\n/g, '\n    ')}),`;
    const at = array.getStart(source) + 1;
    const imports = source.statements.filter(ts.isImportDeclaration);
    const importAt = imports.length ? imports[imports.length - 1].end : source.getStart(source);
    if (importAt > at) fail('Unsupported import ordering.');
    const updated =
      original.slice(0, importAt) +
      "\nimport { provideRiviniaI18n } from '@rivinia/i18n';\n" +
      original.slice(importAt, at) +
      edit +
      original.slice(at);
    if (ts.createSourceFile(file, updated, ts.ScriptTarget.Latest, true).parseDiagnostics.length)
      fail('Generated invalid TypeScript.');
    tree.overwrite(file, updated);
    for (const dictionary of dictionaryPaths)
      if (!tree.exists(dictionary)) tree.create(dictionary, '{}\n');
    context.logger.info(`[rivinia/i18n] Configured ${selected}; existing dictionaries preserved.`);
    return tree;
  };
}
module.exports = { ngAdd };
