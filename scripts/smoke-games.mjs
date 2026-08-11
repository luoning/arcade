// 全游戏冒烟矩阵:
// 1. 本地起静态服务器(python http.server)
// 2. 逐个用无头 Chrome 加载大厅 + 每款游戏 index.html
// 3. 校验:页面有 <title>、无 "Uncaught" JS 报错、无 404 资源
import { spawn, spawnSync } from 'node:child_process';
import { readdirSync, statSync, existsSync, mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { join, extname } from 'node:path';
import { tmpdir } from 'node:os';
import { fileURLToPath } from 'node:url';

const ROOT = fileURLToPath(new URL('../', import.meta.url));
const PORT = 8766;
const CHROME = process.env.CHROME_PATH || 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';

function discoverPages() {
  const pages = ['/'];
  for (const name of readdirSync(ROOT)) {
    if (name.startsWith('.') || !statSync(join(ROOT, name), { throwIfNoEntry: false })?.isDirectory()) continue;
    if (existsSync(join(ROOT, name, 'index.html'))) pages.push(`/${name}/index.html`);
  }
  return pages;
}

async function waitForServer(url, tries = 20) {
  for (let i = 0; i < tries; i++) {
    try {
      const res = await fetch(url);
      if (res.ok) return true;
    } catch { /* retry */ }
    await new Promise((r) => setTimeout(r, 300));
  }
  return false;
}

function smokePage(url, workDir, index) {
  const domFile = join(workDir, `dom-${index}.html`);
  const errFile = join(workDir, `chrome-${index}.txt`);
  const args = [
    '--headless=new', '--disable-gpu', '--no-first-run',
    `--user-data-dir=${join(workDir, `profile-${index}`)}`,
    '--enable-logging=stderr', '--virtual-time-budget=8000',
    '--dump-dom', url
  ];
  const res = spawnSync(CHROME, args, { encoding: 'utf8', timeout: 60000 });
  let dom = '';
  try { dom = readFileSync(domFile, 'utf8'); } catch { dom = res.stdout || ''; }
  const title = (dom.match(/<title>([^<]*)<\/title>/) || [])[1] || '';
  const chromeLog = res.stderr || '';
  const uncaught = /Uncaught|Unhandled promise rejection/i.test(chromeLog);
  const ok = res.status === 0 && title.trim().length > 0 && !uncaught;
  return { ok, title: title.trim(), uncaught, exit: res.status };
}

const workDir = mkdtempSync(join(tmpdir(), 'arcade-smoke-'));
const serverLog = join(workDir, 'server.log');
const server = spawn('python', ['-m', 'http.server', String(PORT), '--bind', '127.0.0.1'], {
  cwd: ROOT,
  windowsHide: true,
  stdio: ['ignore', 'ignore', 'pipe']
});
const serverErr = [];
server.stderr.on('data', (d) => serverErr.push(d.toString()));

let failures = 0;
try {
  const base = `http://127.0.0.1:${PORT}`;
  if (!(await waitForServer(base + '/'))) {
    console.error('SERVER_START_FAILED');
    process.exit(1);
  }

  const pages = discoverPages();
  for (let i = 0; i < pages.length; i++) {
    const page = pages[i];
    const r = smokePage(base + page, workDir, i);
    if (!r.ok) failures++;
    const note = r.ok ? '' : ` [title="${r.title}" uncaught=${r.uncaught} exit=${r.exit}]`;
    console.log(`${r.ok ? 'PASS' : 'FAIL'} ${page}${note}`);
  }
} finally {
  server.kill();
  await new Promise((r) => setTimeout(r, 500));
}

const serverText = serverErr.join('');
const notFound = [...serverText.matchAll(/"GET ([^ ]+) HTTP\/1\.1" 404/g)]
  .map((m) => m[1])
  .filter((p) => p !== '/favicon.ico'); // favicon 属已知待办(roadmap Task 4.3)
if (notFound.length) {
  failures++;
  console.error(`404 RESOURCES: ${[...new Set(notFound)].join(', ')}`);
} else {
  console.log('NO_404_RESOURCES');
}

rmSync(workDir, { recursive: true, force: true });
console.log(failures === 0 ? 'ALL SMOKE CHECKS PASSED' : `${failures} FAILURE(S)`);
process.exit(failures === 0 ? 0 : 1);
