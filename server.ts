import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { execSync } from 'node:child_process';

const PORT = Number(process.env.PORT) || 3000;
const tenants = new Map<string, { createdAt: string }>();
const MIME: Record<string, string> = {
  '.html': 'text/html',
  '.json': 'application/json',
  '.js': 'text/javascript',
  '.css': 'text/css',
  '.zip': 'application/zip',
};

http.createServer((req, res) => {
  const urlPath = (req.url || '/').split('?')[0];

  // Internal E2E Tenant Bootstrap & Teardown API
  if (urlPath.startsWith('/api/internal/e2e/bootstrap-tenant')) {
    const secret = req.headers['x-e2e-secret'];
    if (!secret) {
      res.writeHead(401, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ error: 'Missing x-e2e-secret' }));
      return;
    }

    if (req.method === 'POST') {
      let body = '';
      req.on('data', (chunk) => (body += chunk));
      req.on('end', () => {
        const { slug } = JSON.parse(body || '{}');
        tenants.set(slug, { createdAt: new Date().toISOString() });
        res.writeHead(201, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ ok: true, slug, activeTenants: tenants.size }));
      });
      return;
    }

    if (req.method === 'DELETE') {
      const slug = urlPath.split('/').pop() || '';
      tenants.delete(slug);
      res.writeHead(200, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ ok: true, deleted: slug, activeTenants: tenants.size }));
      return;
    }
  }

  
  if (req.method === "GET" && /^\/tenants\/[^/]+\/billing$/.test(urlPath)) {
    res.writeHead(200, { "Content-Type": "text/html; charset=utf-8" });
    res.end(`<!DOCTYPE html>
<html><body>
  <h1>Tenant Billing</h1>
  <label for="vat-input">EU VAT Number</label>
  <input id="vat-input" type="text" />
  <button id="calc-btn" type="button">Validate &amp; Calculate</button>
  <div data-testid="invoice-summary"></div>
  <div data-testid="invoice-date"></div>
  <script>
    document.getElementById("calc-btn").addEventListener("click", async () => {
      const vat = document.getElementById("vat-input").value;
      const r = await fetch("/api/external/eu-vies-check?vat=" + encodeURIComponent(vat));
      const d = await r.json();
      const total = (1000 * (1 + d.vatRate)).toLocaleString("en-US", { minimumFractionDigits: 2 });
      document.querySelector("[data-testid=invoice-summary]").textContent = d.legalName + " — €" + total + " (incl. " + Math.round(d.vatRate * 100) + "% VAT)";
      document.querySelector("[data-testid=invoice-date]").textContent = new Date().toISOString().slice(0, 10);
    });
  </script>
</body></html>`);
    return;
  }

  if (req.method === 'POST' && urlPath === '/api/run') {
    const simulate = req.url?.includes('flake=true') ? 'true' : 'false';
    try {
      execSync(`CI=true SIMULATE_FLAKE=${simulate} npm run test:gate`, { stdio: 'inherit' });
    } catch {}
    execSync('npm run flake:detect', { stdio: 'inherit' });
    res.writeHead(200, { 'Content-Type': 'application/json' });
    res.end(fs.readFileSync('quarantine/quarantine.json'));
    return;
  }

  const filePath = path.join(process.cwd(), urlPath === '/' ? 'index.html' : urlPath);
  if (fs.existsSync(filePath) && fs.statSync(filePath).isFile()) {
    res.writeHead(200, { 'Content-Type': MIME[path.extname(filePath)] || 'application/octet-stream' });
    fs.createReadStream(filePath).pipe(res);
  } else {
    res.writeHead(404);
    res.end('Not Found');
  }
}).listen(PORT, () => console.log(`Server listening on http://127.0.0.1:${PORT}`));
