import fs from 'node:fs';
import path from 'node:path';
import { validateCodeCompliance } from '@designmint/core';

export interface CheckOptions {
  platform: string;
  primary?: string;
  compliance?: 'AA' | 'AAA';
  strictness?: 'relaxed' | 'standard' | 'strict';
  json?: boolean;
}

function collectFiles(targets: string[]): Array<{ path: string; content: string }> {
  const results: Array<{ path: string; content: string }> = [];

  const visit = (target: string) => {
    const resolved = path.resolve(target);
    if (!fs.existsSync(resolved)) {
      throw new Error(`Path not found: ${target}`);
    }
    const stat = fs.statSync(resolved);
    if (stat.isDirectory()) {
      for (const entry of fs.readdirSync(resolved)) {
        if (entry === 'node_modules' || entry === '.git' || entry === 'dist') continue;
        visit(path.join(target, entry));
      }
    } else if (stat.isFile()) {
      results.push({
        path: target,
        content: fs.readFileSync(resolved, 'utf8'),
      });
    }
  };

  for (const t of targets) {
    visit(t);
  }
  return results;
}

export async function checkCommand(targets: string[], options: CheckOptions) {
  try {
    const files = collectFiles(targets);
    const report = validateCodeCompliance({
      platform: options.platform,
      files,
      primaryColor: options.primary,
      compliance: options.compliance,
      strictness: options.strictness,
    });

    if (options.json) {
      console.log(JSON.stringify(report, null, 2));
    } else {
      console.log(
        `\nDesignMint Compliance Check (${report.summary.platform}, ${report.summary.strictness})`
      );
      console.log(
        `Scanned: ${report.summary.files_scanned} | Skipped: ${report.summary.files_skipped} | Errors: ${report.summary.errors} | Warnings: ${report.summary.warnings} | Suppressed: ${report.summary.suppressed}`
      );
      for (const f of report.findings) {
        const tag = f.blocking ? 'ERROR' : 'WARN';
        console.log(`  [${tag}] ${f.file}:${f.line} (${f.rule_id}) ${f.message}`);
        console.log(`          -> ${f.suggestion}`);
      }
      console.log(report.summary.passed ? '\n✔ Compliance check passed.' : '\n✖ Compliance check failed (blocking violations found).');
    }

    if (!report.summary.passed) {
      process.exitCode = 1;
    }
  } catch (err: any) {
    console.error(`Error: ${err.message}`);
    process.exitCode = 1;
  }
}
