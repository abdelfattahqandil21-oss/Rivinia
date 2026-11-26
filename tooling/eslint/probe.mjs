import assert from 'node:assert/strict';
import { mkdtempSync, writeFileSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { ESLint } from 'eslint';

const directory = mkdtempSync(join(import.meta.dirname, 'probe-'));
try {
  writeFileSync(
    join(directory, 'tsconfig.json'),
    JSON.stringify({
      compilerOptions: {
        strict: true,
        target: 'ES2022',
        module: 'ESNext',
        moduleResolution: 'Bundler',
        types: [],
      },
      include: ['*.ts'],
    }),
  );
  const probes = [
    ['valid.ts', 'export const value = 1;\n', null],
    [
      'explicit-any.ts',
      'export function bad(value: any): void { String(value); }\n',
      '@typescript-eslint/no-explicit-any',
    ],
    [
      'promise.ts',
      'export function bad(): void { Promise.resolve(1); }\n',
      '@typescript-eslint/no-floating-promises',
    ],
    ['restricted.ts', "import '@angular/cdk/overlay';\n", 'no-restricted-imports'],
    [
      'template.html',
      '<div (click)="activate()">Action</div>\n',
      '@angular-eslint/template/click-events-have-key-events',
    ],
    ['valid.html', '<button type="button" (click)="activate()">Action</button>\n', null],
  ];
  for (const [file, source] of probes) writeFileSync(join(directory, file), source);
  const eslint = new ESLint();
  for (const [file, , rule] of probes) {
    const [result] = await eslint.lintFiles([join(directory, file)]);
    assert.ok(result, file);
    assert.equal(result.fatalErrorCount, 0, JSON.stringify(result.messages));
    if (rule)
      assert.ok(
        result.messages.some((message) => message.ruleId === rule && message.severity === 2),
        `${file}: expected ${rule}: ${JSON.stringify(result.messages)}`,
      );
    else
      assert.equal(
        result.errorCount + result.warningCount,
        0,
        `${file}: ${JSON.stringify(result.messages)}`,
      );
    console.log(`PASS: ${file}${rule ? ` rejected by ${rule}` : ' accepted'}`);
  }
} finally {
  // Remove only the unique temporary directory this process created.
  rmSync(directory, { recursive: true, force: true });
}
