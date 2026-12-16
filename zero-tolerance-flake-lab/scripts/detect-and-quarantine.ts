import fs from 'node:fs';
import path from 'node:path';

interface PlaywrightAttachment {
  name: string;
  contentType: string;
  path?: string;
}

interface PlaywrightResult {
  retry: number;
  status: 'passed' | 'failed' | 'timedOut' | 'skipped';
  error?: { message?: string };
  attachments?: PlaywrightAttachment[];
}

interface PlaywrightTest {
  status: 'expected' | 'unexpected' | 'flaky' | 'skipped';
  results: PlaywrightResult[];
}

interface PlaywrightSpec {
  title: string;
  file: string;
  line: number;
  tests: PlaywrightTest[];
}

interface PlaywrightSuite {
  title: string;
  file?: string;
  specs?: PlaywrightSpec[];
  suites?: PlaywrightSuite[];
}

const resultsPath = 'test-results/results.json';
const registryPath = 'quarantine/quarantine.json';

if (!fs.existsSync(resultsPath)) {
  console.log('No results.json found. Skipping flake detection.');
  process.exit(0);
}

const report = JSON.parse(fs.readFileSync(resultsPath, 'utf-8'));
const registry = JSON.parse(fs.readFileSync(registryPath, 'utf-8'));

interface DetectedFlake {
  id: string;
  title: string;
  file: string;
  line: number;
  errorMessage: string;
  tracePath: string;
}

const flakes: DetectedFlake[] = [];

function walkSuites(suites: PlaywrightSuite[]) {
  for (const suite of suites) {
    if (suite.specs) {
      for (const spec of suite.specs) {
        for (const test of spec.tests) {
          if (test.status === 'flaky') {
            const firstAttempt = test.results.find((r) => r.retry === 0);
            const retryAttempt = test.results.find((r) => r.retry === 1);
            const traceAtt = retryAttempt?.attachments?.find((a) => a.name === 'trace')
              || firstAttempt?.attachments?.find((a) => a.name === 'trace');

            flakes.push({
              id: `${spec.file}:${spec.line}:${spec.title}`,
              title: spec.title,
              file: spec.file,
              line: spec.line,
              errorMessage: firstAttempt?.error?.message?.split('\n')[0] || 'Unknown failure on attempt 0',
              tracePath: traceAtt?.path ? path.relative(process.cwd(), traceAtt.path) : 'N/A',
            });
          }
        }
      }
    }
    if (suite.suites) walkSuites(suite.suites);
  }
}

walkSuites(report.suites || []);

async function createGitHubIssue(flake: DetectedFlake): Promise<number | undefined> {
  const token = process.env.GITHUB_TOKEN;
  const repo = process.env.GITHUB_REPOSITORY; // owner/repo
  const runId = process.env.GITHUB_RUN_ID || 'local';

  if (!token || !repo) {
    console.log(`[Dry-Run] Would open GitHub Issue for flaky test: ${flake.title}`);
    return undefined;
  }

  const issueTitle = `[FLAKE QUARANTINE] ${flake.title} (${flake.file}:${flake.line})`;
  const issueBody = [
    `### Zero-Tolerance Flake Quarantine Alert`,
    `- **Test Title:** \`${flake.title}\``,
    `- **Location:** \`${flake.file}:${flake.line}\``,
    `- **Attempt 0 Failure:** \`${flake.errorMessage}\``,
    `- **Trace Artifact Path:** \`${flake.tracePath}\``,
    `- **Workflow Run:** https://github.com/${repo}/actions/runs/${runId}`,
    `- **Remediation SLA:** **72 Hours**`,
    ``,
    `### Triage Instructions`,
    `1. Download \`playwright-traces-${runId}\` from the workflow run artifacts above.`,
    `2. Run \`npx playwright show-trace ${path.basename(flake.tracePath)}\` locally.`,
    `3. Inspect the **Timeline**, **Network**, and **Console** tabs at the exact failure timestamp.`,
    `4. Fix the root cause; this test will auto-graduate after **10 consecutive clean nightly runs**.`,
  ].join('\n');

  const res = await fetch(`https://api.github.com/repos/${repo}/issues`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${token}`,
      Accept: 'application/vnd.github+json',
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      title: issueTitle,
      body: issueBody,
      labels: ['flake-quarantine', 'ci-governance'],
    }),
  });

  if (!res.ok) {
    console.error(`Failed to create GitHub issue: ${res.status} ${await res.text()}`);
    return undefined;
  }
  const data = await res.json();
  return data.number;
}

(async () => {
  if (flakes.length === 0) {
    console.log('Zero flakes detected in this run.');
    process.exit(0);
  }

  console.log(`Detected ${flakes.length} flaky test(s). Enforcing Zero-Tolerance Quarantine...`);
  let updated = false;

  for (const flake of flakes) {
    const exists = registry.quarantinedTests.some((t: any) => t.id === flake.id);
    if (!exists) {
      const issueNumber = await createGitHubIssue(flake);
      registry.quarantinedTests.push({
        id: flake.id,
        title: flake.title,
        file: flake.file,
        quarantinedAt: new Date().toISOString(),
        issueNumber,
        consecutivePasses: 0,
      });
      updated = true;
      console.log(`Quarantined: ${flake.id} (Issue #${issueNumber ?? 'N/A'})`);
    }
  }

  if (updated) {
    fs.writeFileSync(registryPath, JSON.stringify(registry, null, 2) + '\n');
    // Expose flag for GitHub Actions to commit quarantine.json back to repo
    if (process.env.GITHUB_OUTPUT) {
      fs.appendFileSync(process.env.GITHUB_OUTPUT, 'quarantine_updated=true\n');
    }
  }
})();
