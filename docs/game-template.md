# 新游戏接入模板

> 目标:按本模板新增一款游戏 ≤ 30 分钟,并满足全部接入与验证要求。
> 范本:schulte/ 目录(结构最完整:文件、令牌、音效、存档、成就、测试)。

## 一、目录结构

```
<game>/              # 小写英文目录名,与大厅 launchGame 一致
├── index.html       # 页面结构 + 脚本引用
├── game.js          # 游戏逻辑(严格模式 IIFE 包裹)
└── style.css        # 视觉(首行 @import '../shared/tokens.css')
```

## 二、接入清单(必做)

1. 建目录与三文件。
2. 大厅 `index.html`:
   - 机台卡片 `launchGame('<game>', 'DISPLAY', '#颜色', 'rgba(...)')`,marquee 编号按序递增;
   - `GAME_NAMES` 加显示名;
   - `ACHIEVEMENT_LIST` 加成就(如有)。
3. `README.md`:游戏清单加行,"共 N 款"递增。
4. 成就上报统一用 `{ type: 'UNLOCK_ACHIEVEMENT', gameId, achievementId }`。
5. 最佳成绩(如有)用 `localStorage` 键 `前缀.维度.key`,读写 try/catch。
6. 音效优先用 `shared/sfx.js`(`window.ArcadeSFX`),不要自建 AudioContext。
7. 配色一律引用 `shared/tokens.css` 令牌,禁止新增色值变体。

## 三、开发规范

- 视觉:霓虹暗色 + 机台主题色注入 `--accent`;过渡用 `--dur-fast/base/slow`,按压反馈 scale(0.96)。
- 逻辑:脚本用 IIFE 包裹,事件监听在内部绑定,不污染全局(除必要挂载)。
- 存档:损坏数据静默重置,不允许抛错。
- 提交:`feat: add <game> ...`,验证通过后单独提交。

## 四、测试

1. `node --check <game>/game.js`。
2. `npm run check`(全局 JS + 内联 + 剧本数据)。
3. 沙盘测试(推荐):DOM 桩 + `vm.runInThisContext` 加载 game.js,模拟完整对局与边界,断言核心逻辑;参照 `scripts/autotk-test.mjs` 的模式。
4. `npm run smoke`(全游戏无头冒烟,新游戏须 PASS)。

## 五、验收清单

- [ ] 三文件就位,大厅卡片/游戏名/README 同步
- [ ] 成就/存档/音效/令牌规范达标
- [ ] `npm run check` 与 `npm run smoke` 全绿
- [ ] 关键逻辑有沙盘断言
