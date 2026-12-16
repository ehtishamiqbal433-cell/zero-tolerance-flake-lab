import fs from 'node:fs';

const resultsPath = 'test-results/results.json';
const registryPath = 'quarantine/quarantine.json';

if (!fs.existsSync(resultsPath)) process.exit(0);

const report = JSON.parse(fs.readFileSync(resultsPath, 'utf-8'));
const registry = JSON.parse(fs.readFileSync(registryPath, 'utf-8'));
const threshold: number = registry.graduationThreshold || 10;

const cleanPasses = new Set<string>();

function collectCleanPasses(suites: any[]) {
  for (const suite of suites) {
    for (const spec of suite.specs || []) {
      for (const test of spec.tests || []) {
        // Must pass on attempt 0 with zero retries
        if (test.status === 'expected' && test.results.length === 1 && test.results[0].status === 'passed') {
          cleanPasses.add(spec.title);
        }
      }
    }
    if (suite.suites) collectCleanPasses(suite.suites);
  }
}

collectCleanPasses(report.suites || []);

const remaining = [];
for (const entry of registry.quarantinedTests) {
  if (cleanPasses.has(entry.title)) {
    entry.consecutivePasses += 1;
    console.log(`[Graduation Progress] "${entry.title}": ${entry.consecutivePasses}/${threshold}`);
    if (entry.consecutivePasses >= threshold) {
      console.log(`[GRADUATED] Promoting "${entry.title}" back to main blocking PR gate!`);
      continue; // Omit from remaining quarantinedTests
    }
  } else {
    entry.consecutivePasses = 0; // Reset streak on any failure or flake
  }
  remaining.push(entry);
}

registry.quarantinedTests = remaining;
fs.writeFileSync(registryPath, JSON.stringify(registry, null, 2) + '\n');
