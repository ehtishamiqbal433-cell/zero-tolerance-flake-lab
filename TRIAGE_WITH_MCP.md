# AI-Assisted Flake Triage with Playwright MCP & CLI

When a test is quarantined in `quarantine/quarantine.json`:

1. **Inspect Accessibility Snapshots via MCP:** Use the configured `@playwright/mcp` server in VS Code / GitHub Copilot to navigate to the failing route and inspect deterministic ARIA roles and names instead of brittle CSS selectors.
2. **Token-Efficient CLI Debugging:** Run `npx @playwright/cli@latest` for fast terminal-driven browser inspection alongside `npx playwright show-trace trace.zip`.
3. **Verify Static Rules:** Run `npm run lint:e2e` before opening your remediation PR to confirm zero `waitForTimeout` or `force: true` violations.
