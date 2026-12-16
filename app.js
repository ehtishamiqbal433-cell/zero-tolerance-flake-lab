const R = "ehtishamiqbal433-cell/zero-tolerance-flake-lab";
const WEB = ["https:/", "github.com", R].join("/");
const API = ["https:/", "https://github.com", "repos", R].join("/");
document.getElementById("actLink").href = WEB + "/actions";
document.getElementById("repoLink").href = WEB;
let reg = { schemaVersion:"1.0.0", slaHours:72, graduationThreshold:10, quarantinedTests:[] }, sim = false, idx = 2, mode = "log", tc, gc;
const sessionEvents = [];

const TRACE = [
  {
    n:"1. goto('./')", ms:"140ms", ttfb:"48ms", st:"ok",
    dom:"<h3 style='margin:0;color:#b83f45'>todos</h3><input placeholder='What needs to be done?'/>",
    log:"[00:00.000] page.goto('./') started\n[00:00.048] Response 200 OK (TTFB: 48ms)\n[00:00.140] DOMContentLoaded & hydration settled (Total: 140ms)",
    net:"GET /todomvc/         [■■■■■■] 140ms (TTFB 48ms | 200 OK)\nGET /assets/index.js  [■■]     38ms  (TTFB 11ms | 200 OK)",
    fix:"[00:00.140] Keep trailing slash on baseURL + relative './' navigation."
  },
  {
    n:"2. fill & Enter", ms:"62ms", ttfb:"0ms (Local)", st:"ok",
    dom:"<h3 style='margin:0;color:#b83f45'>todos</h3><ul><li>Simulated Flaky State</li></ul>",
    log:"[00:00.145] locator.fill('Simulated Flaky State') (34ms)\n[00:00.179] locator.press('Enter') -> localStorage synced (28ms)\n[00:00.207] Step completed in 62ms",
    net:"Client-side React state & localStorage write [■] 12ms (0 network calls)",
    fix:"[00:00.207] Use semantic getByPlaceholder() auto-waiting instead of CSS selectors."
  },
  {
    n:"3. Attempt 0 Fail", ms:"1502ms", ttfb:"1490ms", st:"fail",
    dom:"<div style='border:2px solid #f85149;padding:8px'><b style='color:#d1242f'>Attempt 0 Failed (1502ms):</b> Expected 99, got 1</div>",
    log:"[00:00.210] expect(getByTestId('todo-item')).toHaveCount(99)\n[00:01.712] TimeoutError after 1502ms: Expected 99, received 1\n[00:01.715] Capturing trace.zip & triggering Retry 1...",
    net:"POST /api/sync        [■■■■■■■■■■■■] 1502ms (TTFB 1490ms | 503 Error)\nGET  /trace/snapshot  [■■]           44ms   (Saved trace.zip)",
    fix:"[00:01.715] Replace static counts & waitForTimeout() with web-first expect()."
  },
  {
    n:"4. Retry 1 Pass", ms:"390ms", ttfb:"36ms", st:"ok",
    dom:"<div style='border:2px solid #2ea043;padding:8px;background:#dafbe1'><b style='color:#1a7f37'>Retry 1 Passed (390ms):</b> Auto-quarantined + SLA Alert sent</div>",
    log:"[00:01.720] Retry 1 started -> Passed in 390ms\n[00:02.110] Classified FLAKY -> Committed quarantine.json (180ms)\n[00:02.290] Dispatched Slack/Discord 72h SLA alert (185ms)",
    net:"GET  /todomvc/        [■■]   88ms  (Cached 200 OK)\nPOST /repos/issues    [■■■■] 210ms (201 Created)\nPOST /webhook/slack   [■■■]  185ms (200 OK)",
    fix:"[00:02.290] Isolated from PR gate until 10x consecutive clean nightly runs."
  }
];
function recordEvent(action, durationMs) {
  const stamp = new Date().toLocaleTimeString();
  sessionEvents.unshift(`[${stamp}] ${action} (${durationMs.toFixed(1)}ms)`);
  if (sessionEvents.length > 6) sessionEvents.pop();
}

function drawCharts(d) {
  if (typeof Chart === "undefined") return;
  const n = d.quarantinedTests.length;
  const trend = n ? [0, 0, 1, 0, 0, n, n] : Array(7).fill(0);
  if (tc) tc.destroy();
  tc = new Chart(document.getElementById("trendChart"), {
    type: "line",
    data: { labels: ["D-6","D-5","D-4","D-3","D-2","Yest","Today"], datasets: [{ label: "Detected Flakes / Day", data: trend, borderColor: "#58a6ff", backgroundColor: "rgba(88,166,255,0.18)", fill: true, tension: 0.35 }] },
    options: { responsive: true, maintainAspectRatio: false, plugins: { legend: { labels: { color: "#e6edf3" } } }, scales: { x: { ticks: { color: "#8b949e" } }, y: { beginAtZero: true, ticks: { stepSize: 1, color: "#8b949e" } } } }
  });
  if (gc) gc.destroy();
  gc = new Chart(document.getElementById("gradChart"), {
    type: "bar",
    data: { labels: n ? d.quarantinedTests.map(t => t.title.slice(0,20)+"...") : ["All PR Gate Suites"], datasets: [{ label: "Clean Nightly Streak (Target: 10)", data: n ? d.quarantinedTests.map(t => t.consecutivePasses) : [d.graduationThreshold], backgroundColor: n ? "#d29922" : "#2ea043", borderRadius: 6 }] },
    options: { responsive: true, maintainAspectRatio: false, plugins: { legend: { labels: { color: "#e6edf3" } } }, scales: { x: { ticks: { color: "#8b949e" } }, y: { min: 0, max: d.graduationThreshold, ticks: { stepSize: 2, color: "#8b949e" } } } }
  });
}

function drawTrace() {
  const t0 = performance.now();
  const cur = TRACE[idx];
  document.getElementById("steps").innerHTML = TRACE.map((s,i)=>"<div class='step "+(s.st==="fail"?"fail":"")+" "+(i===idx?"sel":"")+"' onclick='idx="+i+";drawTrace()'><b>"+s.n+"</b><br><span class='pill "+(s.st==="fail"?"err":"ok")+"'>"+s.st.toUpperCase()+"</span> <small>"+s.ms+"</small></div>").join("");
  document.getElementById("domBox").innerHTML = cur.dom;
  const elapsed = performance.now() - t0;
  recordEvent(`Viewed ${cur.n} [${mode.toUpperCase()}]`, elapsed);
  document.getElementById("termBox").textContent = cur[mode] + "\n\n--- Live Inspector Timing Audit ---\n" + sessionEvents.join("\n");
  document.getElementById("pStep").textContent = cur.n;
  document.getElementById("pAct").textContent = cur.ms;
  document.getElementById("pNet").textContent = cur.ttfb;
  document.getElementById("pTime").textContent = new Date().toLocaleTimeString();
}

function setMode(m) { mode=m; ["Log","Net","Fix"].forEach(k=>document.getElementById("b"+k).classList.toggle("active",k.toLowerCase()===m)); drawTrace(); }

function drawReg(d) {
  document.getElementById("ver").textContent = "v" + d.schemaVersion;
  document.getElementById("kQ").textContent = d.quarantinedTests.length;
  document.getElementById("kS").textContent = d.slaHours + "h";
  document.getElementById("kG").textContent = d.graduationThreshold + "x Clean";
  drawCharts(d);
  const box = document.getElementById("regBox");
  if (!d.quarantinedTests.length) { box.innerHTML = "<span style='color:var(--green);font-weight:600'>✓ Zero active quarantined tests. PR gate is clear.</span>"; return; }
  box.innerHTML = "<table><thead><tr><th>Test</th><th>SLA Remaining</th><th>Issue</th><th>Graduation</th></tr></thead><tbody>" + d.quarantinedTests.map(t=>{
    const left = Math.max(0, Math.floor(((new Date(t.quarantinedAt).getTime()+d.slaHours*3600000)-Date.now())/3600000));
    return "<tr><td><b>"+t.title+"</b><br><small style='color:var(--muted)'>"+t.file+"</small></td><td><span class='pill warn'>"+left+"h left</span></td><td><a href='"+WEB+"/issues/"+(t.issueNumber||1)+"' target='_blank'>#"+(t.issueNumber||1)+" ↗</a></td><td><b>"+t.consecutivePasses+"/"+d.graduationThreshold+"</b></td></tr>";
  }).join("") + "</tbody></table>";
}

function toggleSim() {
  const t0 = performance.now();
  sim = !sim; const b = document.getElementById("simBtn"); b.classList.toggle("active",sim); b.textContent = sim ? "Exit Preview" : "Preview Simulated Flake";
  drawReg(sim ? { schemaVersion:"1.0.0", slaHours:72, graduationThreshold:10, quarantinedTests:[{ title:"should persist state across reload without race condition", file:"tests/e2e/checkout.spec.ts", quarantinedAt:new Date(Date.now()-43200000).toISOString(), issueNumber:1, consecutivePasses:7 }] } : reg);
  recordEvent(sim ? "Enabled Simulated Flake" : "Restored Live Registry", performance.now() - t0);
  drawTrace();
}

(async()=>{
  const bootStart = performance.now();
  drawTrace(); drawReg(reg);
  try {
    const tFetch = performance.now();
    const r = await fetch("./quarantine/quarantine.json?t="+Date.now());
    if(r.ok){ reg=await r.json(); recordEvent("Fetched quarantine.json", performance.now() - tFetch); drawReg(reg); }
  } catch {}
  try {
    const tApi = performance.now();
    const [r1, r2] = await Promise.all([fetch(API+"/actions/runs?per_page=4"), fetch(API+"/issues?state=open&per_page=5")]);
    const runs = (await r1.json()).workflow_runs || [], issues = (await r2.json()) || [];
    recordEvent("Fetched GitHub REST API", performance.now() - tApi);
    document.getElementById("kI").textContent = Array.isArray(issues) ? issues.length : 0;
    document.getElementById("ciBox").innerHTML = "<table><thead><tr><th>Recent CI Run</th><th>Branch</th><th>Duration</th><th>Status</th><th>Link</th></tr></thead><tbody>" +
      runs.map(w=>{
        const durSec = w.updated_at && w.run_started_at ? Math.max(1, Math.round((new Date(w.updated_at) - new Date(w.run_started_at))/1000)) + "s" : "-";
        return "<tr><td>"+w.name+"</td><td><code>"+w.head_branch+"</code></td><td>"+durSec+"</td><td><span class='pill "+(w.conclusion==="success"?"ok":"err")+"'>"+(w.conclusion||w.status)+"</span></td><td><a href='"+w.html_url+"' target='_blank'>Inspect ↗</a></td></tr>";
      }).join("") + "</tbody></table>";
  } catch { document.getElementById("ciBox").textContent = "View live runs in the Actions tab."; }
  recordEvent("Dashboard Boot Complete", performance.now() - bootStart);
  drawTrace();
})();
