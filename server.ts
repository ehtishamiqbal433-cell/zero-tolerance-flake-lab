import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { execSync } from 'node:child_process';

const PORT = Number(process.env.PORT) || 3000;
const MIME: Record<string, string> = {
  '.html': 'text/html',
  '.json': 'application/json',
  '.js': 'text/javascript',
  '.css': 'text/css',
  '.zip': 'application/zip'
};

http.createServer((req, res) => {
  const urlPath = (req.url || '/').split('?')[0];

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
}).listen(PORT, () => console.log(`Live Flake Quarantine Server running at http://localhost:${PORT}`));
