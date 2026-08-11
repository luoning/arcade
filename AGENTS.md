# Neon Arcade — AGENTS.md

赛博霓虹街机电玩城:纯前端静态街机大厅(无框架、无构建),22 款小游戏,每款一个独立目录,大厅用 iframe 加载。

## 项目结构

- `index.html`(根):大厅,含机台卡片 `launchGame(...)`、`GAME_NAMES`、`ACHIEVEMENT_LIST`、成就消息监听。
- `docs/plans/`:设计与实施规划文档。
- 每款游戏 = 一个自包含目录:`index.html` + `game.js` + `style.css`(不共享代码、不依赖构建)。

## 新游戏接入清单(以 `schulte/` 为范本)

1. 新建游戏目录(含 `index.html` / `game.js` / `style.css`)。
2. 大厅 `index.html` 添加机台卡片:`launchGame('<folder>', 'DISPLAY', '#color', 'rgba(...)')`,marquee 编号按序递增。
3. `GAME_NAMES` 添加显示名。
4. `ACHIEVEMENT_LIST` 添加成就(如需要)。
5. README 游戏清单加行,并更新"共 N 款"数量。
6. 验证:`node --check <game>/game.js`;新逻辑写沙盘测试或冒烟验证。
7. 提交:`feat: add <game> ...`。

## 成就消息协议(统一)

- 游戏内上报:`window.parent.postMessage({ type: 'UNLOCK_ACHIEVEMENT', gameId, achievementId }, '*')`。
- **禁止**新增旧格式 `unlock_achievement` 硬编码映射(存量迁移见 roadmap Phase 1)。

## 存档键命名规范

- 统一 `前缀.维度.key` 结构,如 `schulte.best.<size>.<mode>`、大厅 `cyber_arcade_unlocked_achievements`。
- localStorage 读写一律 try/catch,损坏数据静默重置。

## 验证命令

- `node --check <file>.js`(单个文件语法)。
- `npm run check`(全部 JS + 内联脚本语法,见 `scripts/check-js.mjs`)。
- `npm run serve`(本地起 8765 端口静态服务)。
- 新逻辑优先用 DOM 桩沙盘测试(schulte 模式)或无头 Chrome 冒烟。

## 提交规范

- Conventional Commits:`feat:` / `fix:` / `docs:` / `refactor:` / `test:` / `style:` / `chore:` / `perf:`。
- 每个任务独立提交,提交前工作区干净、验证通过。

## 图片红线

- 新增图片 < 300KB,优先 WebP;大图入库前先压缩(详见 roadmap Task 0.3)。

## 详细规划

- 项目路线图:`docs/plans/2026-08-11-project-roadmap.md`
- 舒尔特方格设计:`docs/plans/2026-08-10-schulte-grid-design.md`
