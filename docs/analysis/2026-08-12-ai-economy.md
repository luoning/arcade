# AI 势力独立经济体系方案

> 日期:2026-08-12
> 目的:修复 P1-6——AI 势力无独立钱粮池,其经济事件收益目前全部计入玩家国库。

## 现状问题

`nextStep()` 随机选中一个势力行动,但无论谁行动,修筑水利/掘宝等事件的 `change.food/cash/means` 都加到**玩家** `gameState.stats`;AI 战争损耗也扣玩家。AI 回合实为"世界事件给玩家发钱",且 AI 无成本约束(可无限募兵/进攻)。

## 设计

### 1. 数据模型

```js
gameState.aiEconomy = { [union]: { cash, food } }   // AI 势力独立钱粮池
```

- 初始化(initGame):`cash = baseCash + homeCount × perCityCash`,`food = baseFood + homeCount × perCityFood`。
- 玩家不在此列,玩家仍用 `gameState.stats`。

### 2. 配置(CFG.aiEconomy)

```js
{
  baseCash: 1500000, perCityCash: 300000,
  baseFood: 3000000, perCityFood: 600000,
  warCost: 100000,          // AI 每次进攻的战费
  recruitFoodPerUnit: 500,  // AI 募兵单兵耗粮
  recruitCashPerUnit: 300   // AI 募兵单兵耗钱
}
```

### 3. 回合经济归属

| 事件 | 目标=玩家 | 目标=AI |
| :--- | :--- | :--- |
| 修筑水利 | 玩家 food/cash 增加(现状) | 该 AI food 增加,cash 小幅增加 |
| 募兵 | 玩家 troops 增加(现状,不扣费) | 扣该 AI 钱粮后 troops 增加;不足则休整不加兵 |
| 掘宝 | 玩家 means/cash 增加(现状) | 该 AI cash 增加 |
| 战争损耗 | 玩家 stats 波动(现状) | 攻方扣战费+损耗,守方承受损耗,不再污染玩家 |

### 4. 进攻门槛

- AI 进攻需 `aiEconomy[union].cash ≥ warCost`,否则本轮转经济/休整,避免 AI 空饷开战。
- 进攻时扣除 `warCost`。

### 5. 存档

- `saveGame` / `loadGame` / 自动存档三处同步 `aiEconomy`;旧档缺省时按当前 aiTroops 势力重建默认钱粮。

### 6. 平衡目标

- AI 初期可支撑约 7~10 次进攻,靠每回合经济事件补充;募兵被粮饷约束,避免 AI 无限爆兵。
- 玩家进攻 AI 不收经济惩罚(部队损耗已有),保持进攻正反馈。

## 验收

- 沙盘断言:AI 经济事件不再改玩家 stats;AI 募兵扣钱粮;AI 进攻扣战费;存档往返。
- `npm run check` / `npm run test:autotk` / `npm run smoke` 全绿。
