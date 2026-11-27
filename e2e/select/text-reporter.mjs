import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';

export default class SelectTextReporter {
  constructor(options = {}) {
    this.file = options.file ?? 'test-results/select-e2e-report.txt';
    this.rows = [];
  }

  onBegin(config, suite) {
    this.rows.push('RIVINIA SELECT — PLAYWRIGHT REPORT');
    this.rows.push(`Started: ${new Date().toISOString()}`);
    this.rows.push(`Tests discovered: ${suite.allTests().length}`);
    this.rows.push(`Projects: ${config.projects.map((project) => project.name).join(', ')}`);
    this.rows.push('');
  }

  onTestEnd(test, result) {
    const title = test.titlePath().join(' > ');
    this.rows.push(`${String(result.status).toUpperCase()} | ${result.duration}ms | ${title}`);

    for (const error of result.errors ?? []) {
      this.rows.push(`  ERROR: ${error.message ?? 'No error message'}`);
      if (error.stack) this.rows.push(`  ${error.stack}`);
    }

    for (const attachment of result.attachments ?? []) {
      this.rows.push(
        `  ATTACHMENT: ${attachment.name} | ${attachment.path ?? 'embedded attachment'}`,
      );
    }
    this.rows.push('');
  }

  onEnd(result) {
    this.rows.push(`Final status: ${result.status}`);
    this.rows.push(`Finished: ${new Date().toISOString()}`);
    const destination = resolve(process.cwd(), this.file);
    mkdirSync(dirname(destination), { recursive: true });
    writeFileSync(destination, `${this.rows.join('\n')}\n`, 'utf8');
  }
}
