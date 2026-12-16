import fs from 'node:fs';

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

const registryPath = 'quarantine/quarantine.json';
if (!fs.existsSync(registryPath)) process.exit(0);

const registry: QuarantineRegistry = JSON.parse(fs.readFileSync(registryPath, 'utf-8'));
const slaHours = registry.slaHours || 72;
const now = Date.now();
const repo = process.env.GITHUB_REPOSITORY || 'ehtishamiqbal433-cell/zero-tolerance-flake-lab';
const runId = process.env.GITHUB_RUN_ID || '';

const breached = registry.quarantinedTests.filter(
  (t) => now - new Date(t.quarantinedAt).getTime() >= slaHours * 3600 * 1000
);

const newlyAdded = registry.quarantinedTests.filter(
  (t) => now - new Date(t.quarantinedAt).getTime() < 15 * 60 * 1000
);

async function sendWebhooks() {
  const slackUrl = process.env.SLACK_WEBHOOK_URL;
  const discordUrl = process.env.DISCORD_WEBHOOK_URL;

  if (breached.length === 0 && newlyAdded.length === 0) {
    console.log('[SLA Notifier] All quarantined tests within 72h SLA; no new alerts needed.');
    return;
  }

  const lines: string[] = [`*Zero-Tolerance Flake Governance Alert* (${repo})`];

  if (breached.length > 0) {
    lines.push(`\n:rotating_light: *72h SLA BREACHED (${breached.length} test(s)):*`);
    for (const t of breached) {
      const ageHrs = Math.floor((now - new Date(t.quarantinedAt).getTime()) / 3600000);
      lines.push(`• \`${t.title}\` (${ageHrs}h elapsed) — Issue #${t.issueNumber ?? 'N/A'}`);
    }
  }

  if (newlyAdded.length > 0) {
    lines.push(`\n:warning: *Newly Quarantined (${newlyAdded.length} test(s)):*`);
    for (const t of newlyAdded) {
      lines.push(`• \`${t.title}\` (\`${t.file}\`) — Issue #${t.issueNumber ?? 'N/A'}`);
    }
  }

  if (runId) {
    lines.push(`\nWorkflow Run: https://github.com{repo}/actions/runs/${runId}`);
  }

  const text = lines.join('\n');

  if (slackUrl) {
    const res = await fetch(slackUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ text }),
    });
    console.log(`[Slack Webhook] Status: ${res.status}`);
  }

  if (discordUrl) {
    const res = await fetch(discordUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ content: text.replace(/\*/g, '**') }),
    });
    console.log(`[Discord Webhook] Status: ${res.status}`);
  }

  if (!slackUrl && !discordUrl) {
    console.log('[Dry-Run Webhook Payload]\n' + text);
  }
}

sendWebhooks();
