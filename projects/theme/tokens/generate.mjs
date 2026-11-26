import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { resolve } from 'node:path';

const directory = fileURLToPath(new URL('.', import.meta.url));
const read = (name) => JSON.parse(readFileSync(resolve(directory, name), 'utf8'));
const modes = ['light', 'dark'];
const layerOrder = 'rivinia-theme, rivinia-adapter, rivinia-consumer-tokens';
const own = (value, key) => Object.hasOwn(value, key);
function fail(message) {
  throw new Error(`[theme tokens] ${message}`);
}
function exact(value, keys, label) {
  if (
    !value ||
    Object.getPrototypeOf(value) !== Object.prototype ||
    Object.keys(value).length !== keys.length ||
    keys.some((key) => !own(value, key))
  )
    fail(`Invalid keys: ${label}`);
}
function names(list, label) {
  if (
    !Array.isArray(list) ||
    list.length === 0 ||
    new Set(list).size !== list.length ||
    list.some((name) => typeof name !== 'string' || !/^[a-z][a-z0-9-]*$/.test(name))
  )
    fail(`Invalid names: ${label}`);
}
function number(value, min, max, label) {
  if (typeof value !== 'number' || !Number.isFinite(value) || value < min || value > max)
    fail(`Invalid number: ${label}`);
  return value;
}
export function dimension(kind, value) {
  switch (kind) {
    case 'rem':
      return `${number(value, 0, 1000, kind)}rem`;
    case 'px':
      return `${number(value, 0, 64, kind)}px`;
    case 'ms':
      return `${number(value, 0, 10000, kind)}ms`;
    case 'weight':
      return `${number(value, 100, 900, kind)}`;
    case 'ratio':
      return `${number(value, 1, 3, kind)}`;
    case 'opacity':
      return `${number(value, 0, 1, kind)}`;
    case 'font':
      if (typeof value !== 'string' || !/^[a-zA-Z0-9 ,'\"-]{1,200}$/.test(value))
        fail('Invalid font stack');
      return value;
    case 'easing':
      if (
        typeof value !== 'string' ||
        !/^cubic-bezier\((?:0(?:\.\d+)?|1), (?:0(?:\.\d+)?|1), (?:0(?:\.\d+)?|1), (?:0(?:\.\d+)?|1)\)$/.test(
          value,
        )
      )
        fail('Invalid easing');
      return value;
    default:
      return fail(`Unknown dimension kind: ${kind}`);
  }
}
function shadow(value) {
  if (!Array.isArray(value) || value.length !== 5) fail('Invalid shadow');
  const [x, y, blur, spread, alpha] = value;
  return `${number(x, -128, 128, 'shadow x')}px ${number(y, -128, 128, 'shadow y')}px ${number(blur, 0, 128, 'blur')}px ${number(spread, -128, 128, 'spread')}px rgba(0, 0, 0, ${number(alpha, 0, 1, 'shadow alpha')})`;
}
function luminance(hex) {
  const rgb = [1, 3, 5]
    .map((i) => parseInt(hex.slice(i, i + 2), 16) / 255)
    .map((v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
  return rgb[0] * 0.2126 + rgb[1] * 0.7152 + rgb[2] * 0.0722;
}
export function contrast(a, b) {
  const x = luminance(a),
    y = luminance(b);
  return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05);
}
export function validatePalette(schema, palette, label) {
  exact(palette, modes, label);
  const results = [];
  for (const mode of modes) {
    const p = palette[mode];
    exact(p, schema.colorRoles, `${label}/${mode}`);
    for (const role of schema.colorRoles) {
      if (
        typeof p[role] !== 'string' ||
        !(role === 'backdrop' ? /^#[0-9a-f]{8}$/i : /^#[0-9a-f]{6}$/i).test(p[role])
      )
        fail(`Invalid color ${label}/${mode}/${role}`);
    }
    function pair(fg, bg, threshold) {
      const value = contrast(p[fg], p[bg]);
      if (!(value >= threshold))
        fail(`${label}/${mode} ${fg} on ${bg}: ${value.toFixed(3)} < ${threshold}`);
      results.push({ brand: label, mode, fg, bg, threshold, value });
    }
    for (const bg of ['surface', 'surface-raised', 'surface-hover', 'surface-active']) {
      for (const fg of ['text', 'text-muted', 'primary']) pair(fg, bg, 4.5);
      for (const fg of ['border', 'border-strong', 'focus', 'danger', 'success', 'info', 'warning'])
        pair(fg, bg, 3);
    }
    for (const bg of ['primary', 'primary-hover', 'primary-active']) pair('on-primary', bg, 4.5);
    pair('on-secondary', 'secondary', 4.5);
    pair('on-selected', 'surface-selected', 4.5);
    for (const role of ['danger', 'success', 'info', 'warning']) {
      for (const bg of [`${role}-bg`, 'surface', 'surface-raised']) pair(`${role}-text`, bg, 4.5);
    }
  }
  return results;
}
export function readModel() {
  const schema = read('schema.json'),
    dimensions = read('dimensions.json');
  exact(
    schema,
    [
      'version',
      'colorRoles',
      'shared',
      'densityRoles',
      'densityNames',
      'shapeNames',
      'shadowRoles',
    ],
    'schema',
  );
  if (schema.version !== 1) fail('Unsupported schema version');
  for (const key of ['colorRoles', 'densityRoles', 'densityNames', 'shapeNames', 'shadowRoles'])
    names(schema[key], key);
  names(Object.keys(schema.shared), 'shared');
  exact(dimensions, ['shared', 'density', 'shape', 'shadows'], 'dimensions');
  exact(dimensions.shared, Object.keys(schema.shared), 'shared dimensions');
  exact(dimensions.density, schema.densityNames, 'density');
  exact(dimensions.shape, schema.shapeNames, 'shape');
  exact(dimensions.shadows, modes, 'shadows');
  for (const [key, kind] of Object.entries(schema.shared)) dimension(kind, dimensions.shared[key]);
  for (const density of schema.densityNames) {
    exact(dimensions.density[density], schema.densityRoles, density);
    for (const role of schema.densityRoles) dimension('rem', dimensions.density[density][role]);
  }
  for (const shape of schema.shapeNames) dimension('rem', dimensions.shape[shape]);
  for (const mode of modes) {
    exact(dimensions.shadows[mode], schema.shadowRoles, mode);
    for (const role of schema.shadowRoles) shadow(dimensions.shadows[mode][role]);
  }
  const palettes = { default: read('default.json'), gold: read('gold.json') };
  const contrastResults = Object.entries(palettes).flatMap(([name, palette]) =>
    validatePalette(schema, palette, name),
  );
  return { schema, dimensions, palettes, contrastResults };
}
const header = '/* Generated by tokens/generate.mjs. Do not edit this file. */\n';
const declaration = (name, value) => `--rv-${name}: ${value};`;
function block(selector, declarations, indent = '  ') {
  return `${indent}${selector} {\n${declarations.map((d) => `${indent}  ${d}`).join('\n')}\n${indent}}\n`;
}
function slots(schema, palette) {
  return modes.flatMap((mode) =>
    schema.colorRoles.map((role) => declaration(`palette-${mode}-${role}`, palette[mode][role])),
  );
}
function modeDeclarations(model, mode) {
  return [
    `color-scheme: ${mode};`,
    ...model.schema.colorRoles.map((role) =>
      declaration(`color-${role}`, `var(--rv-palette-${mode}-${role})`),
    ),
    ...model.schema.shadowRoles.map((role) =>
      declaration(`shadow-${role}`, shadow(model.dimensions.shadows[mode][role])),
    ),
  ];
}
function shared(model) {
  return Object.entries(model.schema.shared).map(([key, kind]) =>
    declaration(key, dimension(kind, model.dimensions.shared[key])),
  );
}
function density(model, name) {
  return model.schema.densityRoles.map((role) =>
    declaration(`control-${role}`, dimension('rem', model.dimensions.density[name][role])),
  );
}
function shape(model, name) {
  return [declaration('control-radius', dimension('rem', model.dimensions.shape[name]))];
}
export function renderBase(model) {
  const { schema, palettes } = model;
  let body = block(":where(:root), [data-rv-brand='default']", slots(schema, palettes.default));
  body += block(':root', shared(model));
  for (const name of schema.densityNames)
    body += block(
      `${name === 'comfortable' ? ':where(:root), ' : ''}[data-rv-density='${name}']`,
      density(model, name),
    );
  for (const name of schema.shapeNames)
    body += block(
      `${name === 'rounded' ? ':where(:root), ' : ''}[data-rv-shape='${name}']`,
      shape(model, name),
    );
  body += block(
    ":where(:root), [data-rv-theme='light'], [data-rv-theme='system']",
    modeDeclarations(model, 'light'),
  );
  body += block("[data-rv-theme='dark']", modeDeclarations(model, 'dark'));
  body += `  @media (prefers-color-scheme: dark) {\n${block("[data-rv-theme='system']", modeDeclarations(model, 'dark'), '    ')}  }\n`;
  body += `  @media (prefers-reduced-motion: reduce) {\n${block(
    ':root',
    Object.keys(schema.shared)
      .filter((k) => k.startsWith('motion-duration-'))
      .map((k) => declaration(k, '0ms')),
    '    ',
  )}  }\n`;
  return `${header}@layer ${layerOrder};\n@layer rivinia-theme {\n${body}}\n`;
}
export function renderGold(model) {
  return `${header}@layer ${layerOrder};\n@layer rivinia-theme {\n${block("[data-rv-brand='gold']", slots(model.schema, model.palettes.gold))}}\n`;
}
export function renderConsumer(model) {
  // Explicitly editable default-brand slots; do not pin named brand scopes.
  const { schema, palettes } = model;
  let body = block(
    ":where(:root):not([data-rv-brand]), [data-rv-brand='default']",
    slots(schema, palettes.default),
  );
  body += block(':root', shared(model));
  for (const name of schema.densityNames)
    body += block(
      `${name === 'comfortable' ? ':where(:root), ' : ''}[data-rv-density='${name}']`,
      density(model, name),
    );
  for (const name of schema.shapeNames)
    body += block(
      `${name === 'rounded' ? ':where(:root), ' : ''}[data-rv-shape='${name}']`,
      shape(model, name),
    );
  const elevation = (mode) =>
    schema.shadowRoles.map((role) =>
      declaration(`shadow-${role}`, shadow(model.dimensions.shadows[mode][role])),
    );
  body += block(
    ":where(:root), [data-rv-theme='light'], [data-rv-theme='system']",
    elevation('light'),
  );
  body += block("[data-rv-theme='dark']", elevation('dark'));
  body += `  @media (prefers-color-scheme: dark) {\n${block("[data-rv-theme='system']", elevation('dark'), '    ')}  }\n`;
  body += `  @media (prefers-reduced-motion: reduce) {\n${block(
    ':root',
    Object.keys(schema.shared)
      .filter((k) => k.startsWith('motion-duration-'))
      .map((k) => declaration(k, '0ms')),
    '    ',
  )}  }\n`;
  return `/* Consumer-owned template. Edit palette slots or add unlayered semantic overrides. */\n@layer ${layerOrder};\n@layer rivinia-consumer-tokens {\n${body}}\n`;
}
export function renderReference(model) {
  const { schema, palettes, dimensions } = model;
  let out =
    '# Generated token reference\n\nGenerated by projects/theme/tokens/generate.mjs. Edit canonical data, not this file.\n\n';
  out +=
    '## Color roles\n\n| Token | Default light | Default dark | Gold light | Gold dark |\n| --- | --- | --- | --- | --- |\n';
  for (const role of schema.colorRoles)
    out += `| --rv-color-${role} | ${palettes.default.light[role]} | ${palettes.default.dark[role]} | ${palettes.gold.light[role]} | ${palettes.gold.dark[role]} |\n`;
  out += '\n## Shared dimensions\n\n| Token | Value |\n| --- | --- |\n';
  for (const [key, kind] of Object.entries(schema.shared))
    out += `| --rv-${key} | ${dimension(kind, dimensions.shared[key])} |\n`;
  out +=
    '\n## Density\n\n| Token | Compact | Comfortable | Spacious |\n| --- | --- | --- | --- |\n';
  for (const role of schema.densityRoles)
    out += `| --rv-control-${role} | ${schema.densityNames.map((n) => dimension('rem', dimensions.density[n][role])).join(' | ')} |\n`;
  out += '\n## Shape\n\n| Mode | --rv-control-radius |\n| --- | --- |\n';
  for (const name of schema.shapeNames)
    out += `| ${name} | ${dimension('rem', dimensions.shape[name])} |\n`;
  out += '\n## Elevation\n\n| Token | Light | Dark |\n| --- | --- | --- |\n';
  for (const role of schema.shadowRoles)
    out += `| --rv-shadow-${role} | ${modes.map((m) => shadow(dimensions.shadows[m][role])).join(' | ')} |\n`;
  return out;
}
async function main() {
  const args = process.argv.slice(2);
  if (args.length !== 1 || !['--write', '--check'].includes(args[0]))
    fail('Use --write or --check');
  const model = readModel();
  const prettier = await import('prettier');
  const outputs = [
    ['../theme.css', renderBase(model)],
    ['../gold.css', renderGold(model)],
    ['consumer-tokens.css', renderConsumer(model)],
    ['../../../specs/theme/token-reference.md', renderReference(model)],
  ];
  for (const [relative, source] of outputs) {
    const path = resolve(directory, relative);
    const content = relative.endsWith('.css')
      ? await prettier.format(source, { ...(await prettier.resolveConfig(path)), filepath: path })
      : source;
    if (args[0] === '--write') writeFileSync(path, content);
    else if (readFileSync(path, 'utf8') !== content) fail(`Generated output drift: ${relative}`);
  }
  console.log(
    `PASS: ${model.schema.colorRoles.length} color roles; ${model.contrastResults.length} contrast pairs; deterministic token outputs`,
  );
}
if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) await main();
