// autotk 沙盘回归测试:军事模型 / 兵农合一 / 特种部队 / 入口守卫 / 势力规则
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

function makeEl(id) {
  const el = { id, _text: '', _innerHTML: '', _children: [], _handlers: {}, style: {}, dataset: {}, src: '', className: '', onclick: null,
    classList: { _s: new Set(), add(...c) { c.forEach(x => this._s.add(x)); }, remove(...c) { c.forEach(x => this._s.delete(x)); }, contains(c) { return this._s.has(c); } } };
  Object.defineProperty(el, 'textContent', { get() { return this._text; }, set(v) { this._text = String(v); } });
  Object.defineProperty(el, 'innerHTML', { get() { return this._innerHTML; }, set(v) { this._innerHTML = String(v); } });
  return el;
}

const els = {};
const document = {
  getElementById: id => (els[id] = els[id] || makeEl(id)),
  querySelectorAll: () => [],
  createElement: () => makeEl('x'),
  addEventListener: () => {}
};
global.window = {};
global.window.addEventListener = () => {};
global.document = document;

const run = (f) => vm.runInThisContext(readFileSync(new URL('../' + f, import.meta.url), 'utf8'));
run('autotk/config.js');
run('autotk/state.js');
run('autotk/military.js');
run('autotk/tactics.js');
run('autotk/map.js');
run('autotk/scenarios/sanfen.js');
run('autotk/scenarios/qunxiong.js');
run('autotk/scenarios/guandu.js');
run('autotk/scenarios/chibi.js');
global.scriptUnits = global.window.scriptUnits;
run('autotk/game.js');
run('autotk/ai.js');

global.addLog = () => {};
global.renderStats = () => {};
global.renderMap = () => {};
global.updateSelectedCityUI = () => {};
global.updateBarracksUI = () => {};
global.updateTacticsUI = () => {};
global.drawRandomCard = () => {};
global.initMapZoomAndPan = () => {};
global.renderLordSelectGrid = () => {};
global.drawConnections = () => {};
global.isCapitalCity = () => false;
global.SFX = { war() {}, unify() {}, save() {}, card() {}, tactic() {} };
global.localStorage = {
  _m: new Map(),
  getItem: k => global.localStorage._m.has(k) ? global.localStorage._m.get(k) : null,
  setItem: (k, v) => global.localStorage._m.set(k, String(v))
};

let fails = 0;
const assert = (c, l) => { if (!c) { fails++; console.log('FAIL: ' + l); } else console.log('PASS: ' + l); };
const total = (t) => t.reduce((s, x) => s + x.count, 0);
const peopleOk = () => (gameState.stats.civilians || 0) + (gameState.stats.auxiliary || 0) + total(gameState.troops) === gameState.stats.people;
const M = global.window.MilitaryModel;

function setup(lord, script) {
  gameState.script = script;
  gameState.playerLord = lord;
  gameState.cities = {};
  Object.keys(cityConnections).forEach(c => {
    gameState.cities[c] = { value: 50000, union: '无主', isWar: false, avoidWarTurns: 0, lianhuanTurns: 0 };
  });
  const units = window.scriptUnits[script];
  Object.keys(units).forEach(u => {
    units[u].home.forEach(c => {
      gameState.cities[c].union = u;
    });
  });
  gameState.stats = { people: 1000000, avator: 576, army_shield: 0, army_cavalry: 0, army_spear: 0, cash: 5000000, food: 5000000, means: 10, civilians: 999000, auxiliary: 5000 };
  gameState.troops = getDefaultTroops();
  gameState.aiTroops = {};
  Object.keys(units).forEach(u => { if (u !== lord) gameState.aiTroops[u] = buildDefaultTroops(u, units); });
  gameState.aiEconomy = buildAiEconomy(units);
  delete gameState.aiEconomy[lord];
  gameState.specialEdicts = {};
  gameState.actionsLeft = 5;
  gameState.selectedCity = null;
  gameState.lordSkillCD = 0;
  gameState.activeLordSkillName = null;
  gameState.cards = [];
  gameState.history = [];
  syncArmyStats();
  syncPeople();
}

const findCity = (lord) => window.scriptUnits[gameState.script][lord].home[0];

// ---- 军事模型 ----
assert(M.getUnitHistoricalName('SWD', 'ARM_NONE', 'WEP_STANDARD', 'DOC_STANDARD') === '轻装刀手', 'model: swd none name');
assert(M.getUnitHistoricalName('CAV', 'ARM_具装', 'WEP_马槊', 'DOC_STANDARD', '曹操') === '重装虎豹骑', 'model: huba name');
let s = M.calculateSingleUnitStats('CAV', 'ARM_具装', 'WEP_马槊', 'DOC_STANDARD', 3);
assert(s.attack === 6.96 && s.defense === 3.19, 'model: cav lv3 stats');
const swd = [{ branch: 'SWD', armor: 'ARM_NONE', weapon: 'WEP_STANDARD', doctrine: 'DOC_STANDARD', level: 1, count: 10 }];
const r = M.runBattleSimulation({ troops: swd, cityValue: 0, engines: { chongche: 0, quanti: 0 } }, { troops: swd, cityValue: 0, engines: { chongche: 0, quanti: 0 } });
assert(r.winRate === 57.1, 'model: symmetric battle');
assert(M.isValidCombo('SWD', 'ARM_具装', 'WEP_STANDARD') === false, 'model: invalid combo');

// ---- 兵农合一 ----
setup('刘备', '三分天下');
gameState.selectedCity = findCity('刘备');
cityAction('levy');
assert(gameState.stats.auxiliary === 10000, 'demo: levy adds auxiliary');
gameState.stats.auxiliary = 0;
const before = total(gameState.troops);
cityAction('train_matrix');
assert(total(gameState.troops) === before, 'demo: train blocked without auxiliary');
gameState.stats.auxiliary = 5000;
cityAction('train_matrix');
assert(total(gameState.troops) === before + 100, 'demo: train with auxiliary');
assert(peopleOk(), 'demo: people invariant');
cityAction('demob');
assert(gameState.stats.auxiliary === 4900 + 500, 'demo: demob to auxiliary');
assert(peopleOk(), 'demo: people invariant after demob');

// ---- 特种部队 ----
setup('曹操', '三分天下');
gameState.specialEdicts['曹操'] = true;
assert(isSpecialUnlocked('曹操', 'CAV', 'ARM_具装', 'WEP_马槊', 3, [findCity('曹操'), '陈留']) === true, 'special: chenliu unlock');
assert(isSpecialUnlocked('曹操', 'CAV', 'ARM_具装', 'WEP_马槊', 2, [findCity('曹操')]) === false, 'special: level gate');
const huba = [{ branch: 'CAV', armor: 'ARM_具装', weapon: 'WEP_马槊', doctrine: 'DOC_STANDARD', level: 3, count: 10 }];
const hb = M.runBattleSimulation({ troops: huba, cityValue: 0, engines: { chongche: 0, quanti: 0 }, faction: '曹操' }, { troops: [], cityValue: 0, engines: { chongche: 0, quanti: 0 } });
const hbPlain = M.runBattleSimulation({ troops: huba, cityValue: 0, engines: { chongche: 0, quanti: 0 } }, { troops: [], cityValue: 0, engines: { chongche: 0, quanti: 0 } });
assert(Math.abs(hb.attPower / hbPlain.attPower - 2) < 0.01, 'special: huba double power');

// ---- 入口守卫 ----
setup('刘备', '三分天下');
gameState.selectedCity = findCity('刘备');
const cash = gameState.stats.cash;
cityAction('attack');
assert(gameState.stats.cash === cash, 'entry: attack own city blocked');
const enemy = Object.keys(window.scriptUnits['三分天下']).find(u => u !== '刘备');
gameState.selectedCity = findCity(enemy);
cityAction('levy');
assert(gameState.stats.auxiliary === 5000, 'entry: levy enemy city blocked');

// ---- 势力规则 ----
gameState.playerLord = '袁绍';
assert(tacticCostFactor() === 1.2, 'rules: yuanshao factor');
gameState.playerLord = '曹操';
assert(tacticCostFactor() === 1.0, 'rules: caocao factor');
setup('董卓', '群雄并起');
gameState.matrixConfig = { branch: 'SWD', armor: 'ARM_NONE', weapon: 'WEP_STANDARD', doctrine: 'DOC_STANDARD', level: 1 };
gameState.selectedCity = findCity('董卓');
cityAction('train_matrix');
assert(gameState.stats.cash === 5000000 - 105000, 'rules: dongzhuo discount');
const caoDef = [{ branch: 'LNC', armor: 'ARM_LEATHER', weapon: 'WEP_STANDARD', doctrine: 'DOC_STANDARD', level: 1, count: 10 }];
const caoFaction = Object.keys(M.FACTION_PASSIVES)[0];
const cd = M.runBattleSimulation({ troops: swd, cityValue: 0, engines: { chongche: 0, quanti: 0 }, faction: 'X' }, { troops: caoDef, cityValue: 0, engines: { chongche: 0, quanti: 0 }, faction: caoFaction });
const cdPlain = M.runBattleSimulation({ troops: swd, cityValue: 0, engines: { chongche: 0, quanti: 0 }, faction: 'X' }, { troops: caoDef, cityValue: 0, engines: { chongche: 0, quanti: 0 }, faction: 'X' });
assert(Math.abs(cd.defPower / cdPlain.defPower - 1.35) < 0.01, 'rules: caocao defense passive');

// ---- 汉献帝技能 ----
setup('汉献帝', '群雄并起');
const hanCity = findCity('汉献帝');
const targetCity = '陈留'; // 曹操地盘,与献帝洛阳接壤
gameState.activeLordSkillName = '勤王密诏';
const valBefore = gameState.cities[targetCity].value;
triggerLordSkill(targetCity);
assert(gameState.cities[targetCity].value < valBefore, 'rules: hanxiandi drains');
assert(gameState.cities[hanCity].value > 50000, 'rules: hanxiandi gains own');

// ---- AI 独立经济 ----
setup('刘备', '三分天下');
assert(gameState.aiEconomy['曹操'] && gameState.aiEconomy['曹操'].cash > 0, 'ai economy initialized');
assert(!gameState.aiEconomy['刘备'], 'player excluded from ai economy');

// 缺饷 AI 走募兵分支,玩家国库不受污染
const foodBefore = gameState.stats.food;
const cashBefore = gameState.stats.cash;
gameState.aiEconomy['曹操'].cash = 50000;
gameState.aiEconomy['曹操'].food = 100000;
const caoTroopsBefore = total(gameState.aiTroops['曹操']);
Math.random = () => 0.5;
nextStep();
assert(gameState.stats.food === foodBefore && gameState.stats.cash === cashBefore, 'ai econ events do not touch player treasury');
assert(total(gameState.aiTroops['曹操']) > caoTroopsBefore, 'ai recruited with own treasury');
assert(gameState.aiEconomy['曹操'].food < 100000, 'ai treasury spent on recruitment');

// AI 进攻扣除战费
setup('刘备', '三分天下');
Math.random = () => 0.5;
const attCashBefore = gameState.aiEconomy['曹操'].cash;
nextStep();
assert(gameState.aiEconomy['曹操'].cash === attCashBefore - (CFG.aiEconomy?.warCost || 100000), 'ai attack deducts war cost');

// 存档往返
setup('刘备', '三分天下');
gameState.aiEconomy['曹操'].cash = 777;
saveGame();
gameState.aiEconomy['曹操'].cash = 1;
loadGame();
assert(gameState.aiEconomy['曹操'].cash === 777, 'ai economy survives save/load');

console.log(fails === 0 ? 'ALL AUTOTK REGRESSION CHECKS PASSED' : fails + ' CHECK(S) FAILED');
process.exit(fails === 0 ? 0 : 1);
