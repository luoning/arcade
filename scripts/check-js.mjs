// 全局 JS 语法检查:
// 1. 递归 node --check 所有 .js(排除 .git / node_modules)
// 2. 解析所有 .html 的内联 <script> 块做语法校验
import { readdirSync, statSync, readFileSync } from 'node:fs';
import { join, extname } from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const ROOT = fileURLToPath(new URL('../', import.meta.url));

function walk(dir, out = []) {
  for (const name of readdirSync(dir)) {
    if (name === '.git' || name === 'node_modules') continue;
    const full = join(dir, name);
    const st = statSync(full);
    if (st.isDirectory()) {
      walk(full, out);
    } else if (extname(full) === '.js' || extname(full) === '.html') {
      out.push(full);
    }
  }
  return out;
}

let failures = 0;
let jsCount = 0;
let htmlCount = 0;

for (const file of walk(ROOT)) {
  if (extname(file) === '.js') {
    jsCount++;
    const res = spawnSync(process.execPath, ['--check', file], { encoding: 'utf8' });
    if (res.status !== 0) {
      failures++;
      console.error(`SYNTAX FAIL: ${file}`);
      if (res.stderr) console.error(res.stderr.trim());
    }
  } else {
    htmlCount++;
    const html = readFileSync(file, 'utf8');
    const blocks = [...html.matchAll(/<script(?![^>]*\bsrc=)[^>]*>([\s\S]*?)<\/script>/g)];
    blocks.forEach((m, i) => {
      try {
        new Function(m[1]);
      } catch (e) {
        failures++;
        console.error(`INLINE FAIL: ${file} (script #${i}): ${e.message}`);
      }
    });
  }
}

if (failures === 0) {
  console.log(`ALL JS OK (${jsCount} files, ${htmlCount} html)`);
  process.exit(0);
} else {
  console.error(`${failures} check(s) failed`);
  process.exit(1);
}
