#!/usr/bin/env node
import { brotliCompressSync, gzipSync } from 'node:zlib';
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { extname, join, resolve } from 'node:path';

const positional = process.argv.slice(2).filter((value) => !value.startsWith('--'));
const check = process.argv.includes('--check');
const maxArg = process.argv.find((value) => value.startsWith('--max-growth-pct='));
const maxGrowth = maxArg === undefined ? undefined : Number(maxArg.split('=')[1]);
if (positional.length !== 2 || (check && (!Number.isFinite(maxGrowth) || maxGrowth < 0))) {
  throw new Error(
    'Usage: node tooling/quality/consumer-bundle-delta.mjs <baseline-browser-dir> <candidate-browser-dir> [--check --max-growth-pct=N]',
  );
}
const [baselineDir, candidateDir] = positional.map((path) => resolve(path));

function assets(directory) {
  const indexPath = join(directory, 'index.html');
  if (!statSync(directory).isDirectory())
    throw new Error(`Not a consumer output directory: ${directory}`);
  const html = readFileSync(indexPath, 'utf8');
  const initialRefs = new Set(
    [...html.matchAll(/(?:src|href)=["']([^"']+\.(?:js|css)(?:\?[^"']*)?)["']/g)].map(([, name]) =>
      decodeURIComponent(name.split('?')[0]).replace(/^\//, ''),
    ),
  );
  const found = [];
  for (const entry of readdirSync(directory, { withFileTypes: true })) {
    if (!entry.isFile() || !['.js', '.css'].includes(extname(entry.name))) continue;
    const bytes = readFileSync(join(directory, entry.name));
    found.push({
      file: entry.name,
      kind: extname(entry.name).slice(1),
      phase: initialRefs.has(entry.name) ? 'initial' : 'lazy',
      raw: bytes.length,
      gzip: gzipSync(bytes).length,
      brotli: brotliCompressSync(bytes).length,
    });
  }
  if (found.length === 0) throw new Error(`No JavaScript or CSS assets found in ${directory}`);
  return found;
}

function totals(items) {
  return Object.fromEntries(
    ['initial', 'lazy', 'all'].map((phase) => {
      const subset = phase === 'all' ? items : items.filter((item) => item.phase === phase);
      const result = Object.fromEntries(
        ['js', 'css'].map((kind) => {
          const group = subset.filter((item) => item.kind === kind);
          return [
            kind,
            Object.fromEntries(
              ['raw', 'gzip', 'brotli'].map((metric) => [
                metric,
                group.reduce((sum, item) => sum + item[metric], 0),
              ]),
            ),
          ];
        }),
      );
      return [phase, result];
    }),
  );
}

const baseline = assets(baselineDir);
const candidate = assets(candidateDir);
const before = totals(baseline);
const after = totals(candidate);
const delta = {};
for (const phase of ['initial', 'lazy', 'all']) {
  delta[phase] = {};
  for (const kind of ['js', 'css']) {
    delta[phase][kind] = {};
    for (const metric of ['raw', 'gzip', 'brotli']) {
      delta[phase][kind][metric] = after[phase][kind][metric] - before[phase][kind][metric];
    }
  }
}
const report = {
  baseline: baselineDir,
  candidate: candidateDir,
  before,
  after,
  delta,
  files: { baseline, candidate },
};
process.stdout.write(`${JSON.stringify(report, null, 2)}\n`);

if (check) {
  const failures = [];
  for (const phase of ['initial', 'lazy', 'all']) {
    for (const kind of ['js', 'css']) {
      for (const metric of ['raw', 'gzip', 'brotli']) {
        const previous = before[phase][kind][metric];
        const current = after[phase][kind][metric];
        const growth =
          previous === 0
            ? current === 0
              ? 0
              : Number.POSITIVE_INFINITY
            : ((current - previous) / previous) * 100;
        if (growth > maxGrowth) failures.push(`${phase}.${kind}.${metric}: ${growth.toFixed(2)}%`);
      }
    }
  }
  if (failures.length)
    throw new Error(`Bundle growth exceeded ${maxGrowth}%: ${failures.join(', ')}`);
}
