# autotk《三国演兵录》战斗系统详细分析

> 日期:2026-08-11
> 目的:Task 2.3(战斗结算接入部众矩阵公式)实施前的现状摸底与接入设计。

## 一、模块架构

`autotk/` 共 9 个运行时模块 + 4 个剧本,全部为全局脚本(无 ES Module、无作用域隔离):

| 模块 | 职责 |
| :--- | :--- |
| `config.js` | 全部数值(初始资源、招募成本、战斗概率、AI 事件、主公技、被动、锦囊、音效) |
| `scenarios/*.js` | 四个剧本的城池地缘(`cityConnections`)与势力初始驻地(`scriptUnits`) |
| `sfx.js` | Web Audio 合成音效 |
| `state.js` | `gameState` 单一全局状态 + 主公配置(rolesConfig/头像/主公技) + 城池/委任助手 |
| `tactics.js` | 军师锦囊(空城/火烧/借东风/连环计) |
| `map.js` | 地缘关系、地图渲染、缩放平移、城池点击 |
| `ui.js` | 顶部状态栏、右侧兵团/城池面板、战报、锦囊渲染 |
| `matrix.js` | 部众矩阵推演面板(2.2 新增):兵科×护甲×兵刃×训法×等级实时预览 |
| `ai.js` | 回合主循环 `nextStep()`、AI 决策、胜利判定 |
| `game.js` | 玩家操作 `cityAction()`、计时器、存档读档、主入口 |

## 二、核心数据模型

### gameState

```js
{
  stats: { people, avator, army_shield, army_cavalry, army_spear, cash, food, means },
  cities: { [city]: { value, union, isWar, avoidWarTurns, lianhuanTurns } },
  playerLord, actionsLeft, currentWar, cards, tacticRounds, lordSkillCD, ...
}
```

要点:
- 兵力是**三个全局计数池**(虎贲/象兵/长枪),不分城池、无兵科/护甲/兵刃/等级概念。
- 城市繁荣度 `value` 是经济与城防的唯一量化指标(0~100000)。
- 委任点 `actionsLeft` 由玩家控制城池数量与规模决定(`getPlayerMaxActions`),是玩家每回合操作上限。

### 存档

`saveGame()/loadGame()` 采用**手写字段白名单序列化**(`localStorage: autotk_save`),每 15 回合静默自动存档(`autotk_autosave`)。新增字段必须同步进两个序列化点,且 `loadGame` 需对旧档容错。

## 三、战斗现状(将被替换的部分)

### 玩家强攻 `cityAction('attack')`(game.js)

1. 前置检查:目标接壤、`actionsLeft>0`、`army_cavalry≥30`、`cash≥500000`。
2. 消耗:扣 30 象兵 + 50 万资金。
3. 结算:**纯随机** `Math.random() < 0.75`(中连环计则必成);成功则 `union` 易主、`value × 0.95`。
4. 无任何攻防战力参与,胜率与兵力规模/装备/城防无关。

### AI 进攻/防御 `nextStep()`(ai.js)

1. 每回合随机一个存活势力,65% 概率侵略;按"繁荣度低、非都城、非免战"选目标城。
2. 防御判定:仅当目标是**玩家**的城且 `army_shield>100` 时,按 0.3(曹操 0.6)概率触发"虎贲死守"成功。
3. 进攻判定:否则 `Math.random() < 0.55` 决定是否夺城。
4. 战后损耗为固定随机区间;兵力数字只是象征性增减。

**结论:战斗系统目前是"随机骰子 + 士气文案",没有任何战力模型。** 军事矩阵(2.1 模块 + 2.2 面板)尚是"推演工具",未进入实机结算。

## 四、部众矩阵模型(目标态,2.1 已就绪)

- 4 兵科(SWD/LNC/RNG/CAV)× 4 护甲 × 6 兵刃 × 4 训法 × 等级 1~4(突骑 2~4)。
- `MilitaryModel.calculateSingleUnitStats(branch, armor, weapon, doctrine, level)` → { attack, defense, speed }。
- `MilitaryModel.runBattleSimulation(attacker, defender)` → { attPower, defPower, winRate(5%~95%) },输入:

```js
{
  troops: [{ branch, armor, weapon, doctrine, level, count }],
  cityValue,              // 守方城防(繁荣度)修正,最高 +50%;冲车可废除
  engines: { chongche, quanti }   // 攻城/守城重器
}
```

- 已含:突骑马槊冲锋 +60%、攻坚战法 +25%、枪矛拒马对骑 ×2、固守 +30%、冲车 +15%/个、筌蹄 +10%。
- 面板 `gameState.matrixConfig = { branch, armor, weapon, doctrine, level }` 已就绪(2.2)。

## 五、差距与 Task 2.3 接入设计

### 1. 新增"部众编成"数据:`gameState.troops`

```js
troops: [{ branch, armor, weapon, doctrine, level, count }]
```

玩家唯一主力编成(先不做按城驻防,保持 2.3 聚焦)。`matrixConfig` 是"当前编练模板",`troops` 是"实际部队账本"。

### 2. 招募按钮改造为"按模板编练"

现有三个按钮(虎贲/长枪/象兵)语义冲突,改造为:
- 新增"按当前矩阵配置编练":消耗钱粮,按 `matrixConfig` 向 `troops` 追加一批(数量按兵科成本配置)。
- 兵科映射参考:虎贲→SWD、长枪→LNC、象兵→CAV(旧按钮保留映射以兼容旧存档的 `army_*` 计数)。
- 2.4 兵农合一会在其上叠加"役夫→部众"流转,本任务不展开。

### 3. 玩家攻击改走矩阵结算

- 前置:接壤 + `actionsLeft>0` + 攻方总战力>0 + 战费。
- 攻方战力:`runBattleSimulation` 以 `gameState.troops` + `matrixConfig`(未编成时用模板保底)计算。
- 守方战力:目标城所属势力的 `troops`(AI 势力也持有,见下)。
- 胜率 = `winRate`,替代 0.75 随机;中连环计仍必成。
- 战后损耗:攻方 `count` 按战损比例削减;成功/失败分支日志改用矩阵称谓(如【重装虎豹骑】强攻)。

### 4. AI 势力编成

- 剧本初始化时按势力初始兵力换算一套默认 `troops`(SWD/LNC/CAV 三营,等级 1~2),存进 `gameState.cities` 之外的 `gameState.aiTroops[union]`。
- AI 进攻用其 `aiTroops` 计算攻方战力;AI 守城用该城所属势力的 `aiTroops` + 城防 `cityValue`。
- 保持 AI 决策逻辑(选城/侵略率)不变,只替换成功判定。

### 5. 存档兼容

- `serializedState` 增加 `troops`、`aiTroops`;`loadGame` 对缺失字段容错(旧档自动按默认编成补齐)。

### 6. 平衡基线

- 初始折算:300 虎贲 ≈ 300 SWD、280 长枪 ≈ 280 LNC、150 象兵 ≈ 150 CAV,等级 1,默认护甲/兵刃。
- 首局胜率应接近原 0.75(可调 `CFG.combat.matrix` 的战力系数)。

## 六、风险

- 数值重排会改变既有手感:用沙盘先跑对称/攻防样例,再进实机。
- 存档升级需双保险(字段容错 + 自动存档同样同步)。
- AI 战力若失衡会显著改变难度:AI 编成先按保守值,后续调参。
