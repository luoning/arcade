// 剧本与地缘数据完整性校验:
// 1. 地缘连接双向对称;2. 所有城池有坐标;
// 3. 剧本 home 城池必须存在;4. home 归属唯一(无重复);
// 5. 输出各剧本未归属城池数量(信息,不判失败)。
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

const ctx = vm.createContext({ console, window: {}, process });
const load = (rel) => vm.runInContext(readFileSync(new URL(rel, import.meta.url), 'utf8'), ctx);

load('../autotk/map.js');
for (const f of ['sanfen.js', 'qunxiong.js', 'guandu.js', 'chibi.js']) {
  load('../autotk/scenarios/' + f);
}

const check = `
let fails = 0;
const fail = (l) => { fails++; console.error('DATA FAIL: ' + l); };

// 1. 连接对称性
Object.keys(cityConnections).forEach(a => {
  cityConnections[a].connect.forEach(b => {
    if (!cityConnections[b] || !cityConnections[b].connect.includes(a)) {
      fail('asymmetric link ' + a + ' -> ' + b);
    }
  });
});

// 2. 坐标覆盖
Object.keys(cityConnections).forEach(c => {
  if (!cityCoords[c]) fail('missing coords: ' + c);
});

// 3/4. 剧本 home 存在且归属唯一
Object.keys(window.scriptUnits).forEach(script => {
  const seen = {};
  Object.keys(window.scriptUnits[script]).forEach(lord => {
    window.scriptUnits[script][lord].home.forEach(c => {
      if (!cityConnections[c]) fail(script + '/' + lord + ' home missing: ' + c);
      if (seen[c] && seen[c] !== lord) fail(script + ' duplicate home: ' + c + ' (' + seen[c] + ' vs ' + lord + ')');
      seen[c] = lord;
    });
  });
  const owned = new Set();
  Object.values(window.scriptUnits[script]).forEach(l => l.home.forEach(c => owned.add(c)));
  const unowned = Object.keys(cityConnections).filter(c => !owned.has(c));
  console.log('INFO: ' + script + ' unowned=' + unowned.length + (unowned.length ? ' [' + unowned.join(',') + ']' : ''));
});

if (fails === 0) {
  console.log('DATA CHECKS OK');
} else {
  console.error(fails + ' DATA FAILURE(S)');
}
process.exit(fails === 0 ? 0 : 1);
`;
vm.runInContext(check, ctx);
