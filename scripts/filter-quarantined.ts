import fs from 'node:fs';
import { execSync } from 'node:child_process';

interface QuarantinedEntry {
  id: string;
  title: string;
  file: string;
  quarantinedAt: string;
  issueNumber?: number;
  consecutivePasses: number;
}

interface QuarantineRegistry {
  schemaVersion: string;
  slaHours: number;
  graduationThreshold: number;
  quarantinedTests: QuarantinedEntry[];
}

const mode = process.argv[2] || 'gate';
const registryPath = 'quarantine/quarantine.json';
const registry: QuarantineRegistry = JSON.parse(fs.readFileSync(registryPath, 'utf-8'));

function escapeRegex(str: string): string {
  return str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

const titles = registry.quarantinedTests.map((t) => escapeRegex(t.title));

if (mode === 'gate') {
  const grepInvert = titles.length > 0 ? `--grep-invert "(${titles.join('|')})"` : '';
  console.log(`[Gate Lane] Quarantined tests excluded: ${titles.length}`);
  execSync(`npx playwright test ${grepInvert}`, { stdio: 'inherit' });
} else if (mode === 'quarantine') {
  if (titles.length === 0) {
    console.log('[Quarantine Lane] No quarantined tests in registry. Exiting cleanly.');
    process.exit(0);
  }
  const grepOnly = `--grep "(${titles.join('|')})"`;
  console.log(`[Quarantine Lane] Running ${titles.length} isolated test(s)...`);
  execSync(`npx playwright test ${grepOnly}`, { stdio: 'inherit' });
} else {
  console.error(`Unknown mode: ${mode}. Use 'gate' or 'quarantine'.`);
  process.exit(1);
}
