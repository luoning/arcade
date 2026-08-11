# Neon Arcade 项目规划与实施计划

> **For Claude:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task.

**Goal:** 把纯前端街机大厅从"22 款独立小游戏的静态合集"升级为可维护、可测试、可发布的工程化项目,并落地 autotk 三国演兵录的军事系统重构。

**Architecture:** 保持零构建的静态站点架构(HTML/CSS/JS + iframe 大厅、每游戏一个独立目录),不引入框架;通过最小化工具链(package.json 脚本、全局语法检查、沙盘测试、无头浏览器冒烟)提升可维护性。结构原则 =「每游戏独立目录 + 统一接入契约(机台卡片 / GAME_NAMES / ACHIEVEMENT_LIST / README / 存档键)」。

**Tech Stack:** Vanilla JS / HTML5 Canvas / CSS3,Web Audio API,localStorage,GitHub Pages + gh CLI(发布期)。

---

## 现状基线(2026-08-11 核对)

- 22 款游戏,大厅 `index.html`(68KB 单文件)通过 iframe 加载各游戏目录;无 package.json、无构建、无测试、无 AGENTS.md、无 LICENSE。
- 已知问题:
  1. 图片体积失控:git 打包约 20MB,单张 PNG 最大 3MB(见 Task 0.3 清单)。
  2. `gh` 认证 token 已失效(`gh auth status` 报 invalid),PR/推送工作流被阻塞。
  3. autotk 军事系统(三维矩阵 + 训练体系 + 兵农合一)只有 `docs/` 与 `demo/` 沙盘,`game.js` 仍是旧兵种数值,设计与实现脱节。
  4. 成就协议双格式:8 款游戏已用通用 `UNLOCK_ACHIEVEMENT`,大厅仍保留旧 `unlock_achievement` 硬编码映射分支。
  5. git 历史在 2026-06-22 被 reset 过,只剩单分支 master、无 PR。

## 执行原则

- 每个 Task 单独 commit,提交信息用 conventional 风格(`feat:` / `fix:` / `docs:` / `refactor:` / `test:` / `style:` / `chore:`)。
- 每个 Task 结束必须跑:`node --check` 全绿 + 相关验证命令,工作区干净后再提交。
- 破坏性操作(删原图、reset、force push)先征得用户同意。
- 新代码一律走沙盘测试或冒烟验证,不允许"写完就算"。

---

## Phase 0:工程地基(P0,优先做)

### Task 0.1:创建项目级 AGENTS.md

**Files:**
- Create: `AGENTS.md`

**Step 1:** 编写 `AGENTS.md`,内容:

- 项目定位与结构说明(大厅 + 每游戏独立目录,纯静态零构建)。
- 新游戏接入清单:建 `games/<name>/` 目录 → 大厅加 `launchGame(...)` 机台卡片 → `GAME_NAMES` → `ACHIEVEMENT_LIST` → README 清单 → 跑验证。
- 成就消息协议(统一用 `{ type: 'UNLOCK_ACHIEVEMENT', gameId, achievementId }`)。
- 存档键命名规范(如 `schulte.best.<size>.<mode>` 这类带前缀命名)。
- 验证命令:`node --check`、`npm run check`、沙盘/冒烟测试用法。
- 提交规范与图片体积红线(新增图片 < 300KB)。

**Step 2:** 提交:`git add AGENTS.md && git commit -m "docs: add project AGENTS.md"`

**验收:** `AGENTS.md` 存在,新会话可据此接入新游戏。

### Task 0.2:引入最小化 npm 脚本与全局 JS 语法检查

**Files:**
- Create: `package.json`
- Create: `scripts/check-js.mjs`
- Modify: `.gitignore`(补 `node_modules/`、`*.local`)

**Step 1:** 写 `scripts/check-js.mjs`:递归扫描所有 `.js`(排除 `.git`、`node_modules`),逐个 `node --check`;同时解析各 `index.html` 的内联 `<script>` 用 `new Function()` 做语法校验;输出 `N files OK` 或列出失败文件并 `process.exit(1)`。

**Step 2:** 写 `package.json`:

```json
{
  "name": "neon-arcade",
  "private": true,
  "scripts": {
    "check": "node scripts/check-js.mjs",
    "serve": "python -m http.server 8765 --bind 127.0.0.1"
  }
}
```

**Step 3:** 运行 `npm run check`,预期输出 `ALL JS OK (N files)`。

**Step 4:** 提交:`chore: add npm check/serve scripts`

### Task 0.3:图片体积治理

**Files:**
- Convert: `mainland/images/homepage.png`(3.0MB)、`mainland/images/login.png`(438KB)
- Convert: `huarongdao/card/*.png`(9 张,各 1.7–2.2MB)
- Convert: `autotk/assets/city_small_normal.png`(2.5MB)
- Convert: `autotk/assets/avatars/*.png`(7 张,各 630–900KB)
- Modify: 对应 `index.html` / `style.css` 中的图片引用

**Step 1:** 用 sharp/ImageMagick 批量输出 WebP(质量 80)到同目录,记录体积对比。

**Step 2:** 把引用改为 `.webp`,保留原 PNG 暂不删除(等用户确认后统一清理,删除属破坏性操作)。

**Step 3:** 冒烟:无头 Chrome 加载大厅与受影响游戏,确认无 404。

**Step 4:** 提交:`perf: convert large images to webp`

**验收:** 仓库体积显著下降(目标 < 10MB),页面加载无 404。

### Task 0.4:GitHub 认证与分支/PR 工作流

**Files:** 无(环境配置)

**Step 1:** 用户执行 `gh auth login -h github.com`(浏览器授权,需本人操作)。

**Step 2:** 验证:`gh auth status` 预期显示 `Logged in to github.com account luoning`。

**Step 3:** 建立工作流约定:新功能开 `codex/<feature>` 分支,完成后 `gh pr create`;master 保持可发布。

**验收:** `gh pr list` 可用;后续改动可走 PR。

---

## Phase 1:大厅与契约统一(P1)

### Task 1.1:统一成就协议,删除硬编码映射

**Files:**
- Modify: `index.html`(删除 `data.type === 'unlock_achievement'` 的硬编码分支,保留通用分支)
- Modify: `chess/game.js`、`gomoku/game.js`、`billiards/game.js`(旧格式改通用格式)

**Step 1:** 改 3 款旧游戏的消息为 `{ type: 'UNLOCK_ACHIEVEMENT', gameId, achievementId }`。

**Step 2:** 删除大厅硬编码分支。

**Step 3:** 验证:`npm run check` + 各游戏触发一次成就(沙盘或手动)。

**Step 4:** 提交:`refactor: unify achievement protocol`

### Task 1.2:全游戏冒烟矩阵(22 款)

**Files:**
- Create: `scripts/smoke-games.mjs`(用无头 Chrome 逐个加载 `http://127.0.0.1:8765/<game>/index.html`,校验 `<title>` 与无 JS 报错)

**Step 1:** 写冒烟脚本,输出每款游戏 PASS/FAIL。

**Step 2:** 跑通 22/22;修复失败项(如有,逐个单独 commit)。

**Step 3:** 提交:`test: add smoke matrix for all games`

### Task 1.3:大厅体验细节

**Files:**
- Modify: `index.html`(加载遮罩超时兜底、退出后焦点清理、成就 toast 多连发去重)

**Step 1–3:** 逐项实现并手动/冒烟验证。

**Step 4:** 提交:`feat: polish lobby loading and achievement toasts`

---

## Phase 2:autotk 军事系统重构落地(P1,核心玩法)

> 依据:`autotk/docs/military_system.md`(三维矩阵设计)+ `autotk/demo/military_model.js`(已验证的公式沙盘)。

### Task 2.1:军事模型模块化

**Files:**
- Create: `autotk/military.js`(从 demo 提炼:CORE_BRANCHES / ARMOR_CLASSES / WEAPON_SYSTEMS / TRAINING_DOCTRINES / 称谓生成 / 战力结算)
- Modify: `autotk/demo/index.html`、`autotk/demo/military_model.js`(改为引用正式模块,保持沙盘可跑)

**Step 1:** 模块化抽取,保留沙盘断言(参照 `schulte` 的 DOM 桩测试模式)。

**Step 2:** 验证:沙盘用例全过 + `npm run check`。

**Step 3:** 提交:`refactor(autotk): extract military model module`

### Task 2.2:部众矩阵 UI(训练/装备面板)

**Files:**
- Modify: `autotk/index.html`、`autotk/ui.js`、`autotk/style.css`

**内容:** 为势力/城池增加「兵科 × 护甲 × 兵刃 × 训练体系」选择面板,实时预览动态称谓(如【重装虎豹骑】)与属性向量;非法组合(如无甲骑兵装马槊以外的配置限制)按 `military_system.md` 校验。

**验收:** 面板选择后称谓/数值正确联动,非法组合被拦截(沙盘用例覆盖)。

### Task 2.3:战斗结算接入矩阵公式

**Files:**
- Modify: `autotk/game.js`(替换旧 `army_shield/army_spear/army_cavalry` 结算)、`autotk/config.js`(数值对齐 `combat_upgrade.md`)

**验收:** 攻防结算、克制(劈山破短兵、具装冲撞等)、守城重器(筌蹄/木兽)生效;沙盘胜率公式与实机一致。

### Task 2.4:兵农合一三级转换

**Files:**
- Modify: `autotk/game.js`、`autotk/ui.js`(新增【征发徭役】【简拔建制】【解甲归田】指令)

**验收:** 黔首/役夫/部众三池正确流转;役夫是补充兵员与基建的唯一前置。

### Task 2.5:势力专属特种部队

**Files:**
- Modify: `autotk/military.js`、`autotk/game.js`

**内容:** 虎豹骑/白耳兵/大戟士/并州飞将等按"郡县归属 + 等级 + 装备 + 政令"四条件解锁,特权属性生效。

---

## Phase 3:内容与体验(P2)

### Task 3.1:新游戏接入模板

**Files:**
- Create: `docs/game-template.md`(以 `schulte/` 为范本:文件结构、接入清单、测试模式)

**验收:** 照模板新增一款游戏 ≤ 30 分钟,且接入检查清单全勾。

### Task 3.2:跨游戏最佳成绩聚合

**Files:**
- Modify: `index.html`(大厅新增「战绩」面板)

**前提:** 先在各游戏统一存档键规范(AGENTS.md 约定);战绩面板读取各游戏 localStorage 键并排序展示。

### Task 3.3:音频与公共代码去重(可选)

**Files:**
- Create: `shared/sfx.js`;逐步替换各游戏的 Web Audio 片段

**验收:** 无明显回归;新游戏直接复用。

---

## Phase 4:发布(P2)

### Task 4.1:GitHub Pages 部署

**Files:**
- Create: `.github/workflows/gh-pages.yml`(静态部署到 `gh-pages` 分支或 Pages)

**验收:** push 到 master 后自动发布,`https://luoning.github.io/arcade/` 可访问,全部游戏可玩。

### Task 4.2:LICENSE 与 README 完善

**Files:**
- Create: `LICENSE`(建议 MIT)
- Modify: `README.md`(补部署地址、截图、目录索引、开发指引)

### Task 4.3:站点元信息(可选)

**Files:**
- Create: `favicon.ico`、OG meta;可选 PWA manifest

---

## 依赖与建议顺序

`0.1 → 0.2 → 0.3 → 0.4` 为地基,建议最先完成;`1.x` 与 `2.x` 可并行(不同文件域);`3.x` 依赖 1.x 的冒烟与存档规范;`4.x` 依赖 0.4。

## 完成定义

- `npm run check` 全绿;冒烟矩阵 22/22。
- autotk 军事系统设计文档与实现一致(沙盘 + 实机)。
- 图片体积目标 < 10MB;发布链路(gh 认证 → 分支 → PR → Pages)可走通。
- 每 Task 独立 commit,工作区干净。

## 风险

- **gh 认证失效**(已确认):阻塞 PR 与 Pages 手动发布,需要用户先 `gh auth login`。
- **图片优化**涉及大量二进制变更,若删除原图需用户确认。
- **autotk 重构**数值面广,必须靠沙盘回归,避免一次大改。
