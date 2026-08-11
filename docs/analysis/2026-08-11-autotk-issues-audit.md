# autotk《三国演兵录》问题审计报告

> 日期:2026-08-11
> 方法:全模块源码精读(9 模块 + 4 剧本)+ 数据完整性脚本 + 语法/冒烟复核

## 结论概览

地缘数据(连接对称、坐标覆盖)与代码语法健康;但存在 **4 个 P0 功能性缺陷、5 个 P1 逻辑/平衡缺陷、5 个 P2 UI/健壮性缺陷** 及若干死代码。多数为历史遗留,少数由 2.3 战斗改造引出(如曹操被动失效)。

---

## P0 功能坏掉 / 数据错误

### 1. 军政司按钮无效,弹窗无法用 × 关闭

`index.html` 里按钮 ID 是 `settingsBtn` / `closeSettings`,`game.js` 却绑定不存在的 `btn_show_settings` / `btn_close_settings`。结果:

- 点「军政司」按钮无任何反应(只能靠点头像旁的主公头像才能开弹窗);
- 弹窗的 × 按钮无绑定,一旦打开,只能通过选择主公才会自动关闭。

### 2. autotk「返回大厅」按钮失效

`game.js` 的退出按钮只发送 `window.parent.postMessage({ type: "exit_cabinet" })`,而大厅 `index.html` 的消息监听只处理 `UNLOCK_ACHIEVEMENT`,**没有任何 exit_cabinet 监听** → 游戏内点「返回大厅」完全无效(只能靠大厅自身的退出按钮)。

### 3. 汉献帝【勤王密诏】把繁荣度发给刘备

`state.js` `action()` 中写死 `getOwnedCities("刘备")`,玩家扮演汉献帝使用主公技时,策反的繁荣度会被送进刘备的城池,而非自己势力。

### 4. 官渡之战剧本:汝南重复归属

`guandu.js` 中曹操与刘备的 `home` 都含「汝南」。`initGame` 按对象键序覆盖,最终归刘备,曹操凭空少一城(数据不一致)。

---

## P1 逻辑 / 平衡缺陷

### 5. 袁绍被动"计策消耗 +20%"绑定剧本而非势力

`tactics.js` 的费用系数判断 `gameState.script === "官渡之战"`。曹操玩官渡也会加价,袁绍玩群雄却不加价。`CFG.passives.yuanShao.tacticCostPenalty` 配置完全闲置。应改为 `getPlayerLordName() === "袁绍"`。

### 6. AI 经济事件收益全部计入玩家国库

`ai.js` `nextStep()` 中,无论随机到哪个势力行动,修筑水利/掘宝等事件的 `change.food/cash/means` 都无条件加到**玩家**的 `gameState.stats`;AI 战争损耗也扣玩家。AI 回合实际是"随机世界事件给玩家发钱",且 AI 没有自己的经济系统。

### 7. 曹操被动【绝地反击】失效(Task 2.3 引入)

战斗改造后,旧"虎贲守城概率"逻辑被删除,`caoCaoShieldRate` / `caoCaoDefenseReward` 成为死配置。曹操被动现在只有文案,无任何实际效果。

### 8. 董卓募兵减免被套在赤壁刘备身上

`game.js` `isDongDiscount = pLord === "董卓" || (pLord === "刘备" && script === "赤壁之战")`,董卓的 30% 折扣莫名适用于赤壁刘备,疑似历史遗留 hack,缺乏说明。

### 9. 锦囊成本硬编码,与配置双轨

`tactics.js` 所有费用(30万/50万/5珍宝/8珍宝)及官渡 1.2 倍系数硬编码,`CFG.tactics.*` 里对应字段闲置,后续调平衡必须改两处。

---

## P2 UI / 文本 / 健壮性

### 10. 日志英文残留

`tactics.js` 连环计施放失败提示:`必须施放在与我方接壤 of 敌军关口!`——中英混杂。

### 11. `getCityIcon` 形同虚设

`map.js` 函数忽略 `size/capital` 参数,恒返回 `city_small_normal.webp`;且 `city_medium/large` 图标文件本就不存在(与 2.1 前 city 图标引用问题同源)。

### 12. `cityAction` 系列缺归属校验

招募/编练/征发/解甲/屯田/流言等操作只在 UI 层对"是否我方城池"做了门禁,函数层不校验。若被直接调用或未来 UI 出 bug,可对任意城池执行。

### 13. 其他小问题

- `main73` CSS 类未定义(`map.js` 使用);
- `updateTacticsUI` 卡牌上限写死 `/3`,未读 `CFG.autoSave.maxCards`;
- 城池徽章 `data-badges-key` 存的是 `encodeURIComponent` 后的值,比较时用原文,永远不等 → 每次 `renderMap` 全量重绘徽章;
- `drawConnections` 用内联样式,`.war-line` / `.normal-line` CSS 类闲置。

---

## P3 数据 / 一致性

- 群雄并起剧本有 5 城无主(可能是设计留白);汉献帝在该剧本独占 22 城,体量与"落魄天子"设定不符(或有意图)。
- 存档字段手写维护于 `saveGame` 与 `autosave` 两处,易漂移(本次已同步新增字段,但架构脆弱)。
- 死配置:`combat.defense.*`、`playerAttack.cavalryRequired`、`caoCaoDefenseReward`、`passives.caoCao.defenseRateBonus` 等。

---

## 健康项(已核实)

- 55 城地缘连接完全对称,坐标全覆盖;
- `npm run check` 全绿(36 JS + 24 HTML),冒烟矩阵 23/23;
- 2.3/2.4/2.5 新增的矩阵战斗、兵农合一、特种部队均有沙盘断言覆盖。

## 建议修复顺序

P0(4 项)→ P1 的 5、6、7、8 → P2 顺带清理;每次独立提交,沿用现有沙盘测试模式。
