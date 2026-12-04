#!/usr/bin/env node
import { readFileSync } from 'node:fs';

const [input, ...args] = process.argv.slice(2);
if (input === undefined || args.some((value) => !value.startsWith('--min-samples='))) {
  throw new Error(
    'Usage: node tooling/quality/summarize-timings.mjs <samples.json> [--min-samples=N]',
  );
}
const minimumArg = args.find((value) => value.startsWith('--min-samples='));
const minimum = minimumArg === undefined ? 30 : Number(minimumArg.split('=')[1]);
if (!Number.isSafeInteger(minimum) || minimum < 1)
  throw new Error('--min-samples must be a positive integer');
const parsed = JSON.parse(readFileSync(input, 'utf8'));
const raw = Array.isArray(parsed) ? parsed : parsed.samples;
if (
  !Array.isArray(raw) ||
  raw.length === 0 ||
  raw.some((value) => !Number.isFinite(value) || value < 0)
) {
  throw new Error(
    'Input must be a non-empty JSON array of finite non-negative millisecond samples.',
  );
}
const values = [...raw].sort((left, right) => left - right);
const median = (sorted) => {
  const middle = Math.floor(sorted.length / 2);
  return sorted.length % 2 ? sorted[middle] : (sorted[middle - 1] + sorted[middle]) / 2;
};
const center = median(values);
const deviations = values
  .map((value) => Math.abs(value - center))
  .sort((left, right) => left - right);
const p95 = values[Math.ceil(values.length * 0.95) - 1];
const result = { samples: values.length, medianMs: center, p95Ms: p95, madMs: median(deviations) };
process.stdout.write(`${JSON.stringify(result, null, 2)}\n`);
if (values.length < minimum) {
  throw new Error(
    `Only ${values.length} samples; at least ${minimum} are required for a percentile claim.`,
  );
}
