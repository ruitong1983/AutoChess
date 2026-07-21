# 文档依赖映射 — 代码 → 文档对照表

> **用途：** 每次代码变更后，对照此表检查受影响文档是否需要同步更新。
> **原则：** 改代码前先查此表，改完代码后逐项同步。
> **建立日期：** 2026-06-25 | **最后更新：** 2026-07-21（新增用户认证模块文档映射）

---

## 使用说明

1. 找到你改动的代码文件所在分类
2. 查看"影响文档"列，逐项对照是否需要更新
3. 如果新增了代码文件但表中没有映射，**必须加一行到此表**

---

## 零、自走棋扑克模式 (`packages/shared/src/types/auto-chess/`)

> **新增（2026-07-20）：** 自走棋扑克模式的共享类型、后端服务和前端页面。详细设计见 `02-gameplay/auto-chess-mode.md`，技术实现见 `01-architecture/auto-chess-tech.md`。

### 0.1 `packages/shared/src/types/auto-chess/card.ts`

| 影响文档 | 说明 | 同步要点 |
|---------|------|---------|
| **`02-gameplay/auto-chess-mode.md`** | 自走棋卡牌系统（花色/等级/容量） | AcSuit/AcRank/AcCard 类型变更时**必须同步** |
| **`01-architecture/auto-chess-tech.md`** | §二.1 卡牌数据类型 | 类型字段变更时同步 |

### 0.2 `packages/shared/src/types/auto-chess/golem.ts`

| 影响文档 | 说明 | 同步要点 |
|---------|------|---------|
| **`02-gameplay/auto-chess-mode.md`** | §四 魔像系统（充能/对撞） | GolemStats/BattleResult 类型变更时**必须同步** |
| **`01-architecture/auto-chess-tech.md`** | §二.2 魔像属性 + §三.3 battle-resolver | 类型字段变更时同步 |

### 0.3 `packages/shared/src/types/auto-chess/protocol.ts`

| 影响文档 | 说明 | 同步要点 |
|---------|------|---------|
| **`03-protocol/message-types.md`** | 消息类型定义（AC_* 系列） | AUTO_CHESS_MESSAGE_TYPES 变更时**必须同步** |
| **`01-architecture/auto-chess-tech.md`** | §五 网络协议 | 消息 payload 变更时同步 |

---

## 一、共享类型与常量 (`packages/shared/`)

### 1.1 `packages/shared/src/types/card.ts`

| 影响文档 | 说明 | 同步要点 |
|---------|------|---------|
| `02-gameplay/card-system.md` | 卡牌类型/花色/点数定义 | 新增/修改 Card 结构时同步 |
| `02-gameplay/hand-evaluator.md` | 3 张牌牌型枚举 HandType3 | 新增/修改牌型时同步 |
| `03-protocol/message-types.md` | 消息协议 payload | Card 结构影响消息 payload 时同步 |

### 1.2 `packages/shared/src/types/game.ts`

| 影响文档 | 说明 | 同步要点 |
|---------|------|---------|
| ~~`02-gameplay/game-engine.md`~~ | ~~匹配模式游戏流程（已删除）~~ | ~~CatStrategy/CatInfo/Cat 类型变更时同步（匹配模式已删除）~~ |
| **`09-training/cat-api.md`** | 猫 API — 策略参数 | CatStrategy 类型变更时**必须同步** |
| **`09-training/training-protocol.md`** | 训练协议 | RoundFeedbackData（新增）替代 RoundAnalysisData（已删除） |
| `05-data/player-data.md` | 玩家/猫数据结构 | 字段变更时同步；CatBrief/CatStatus 为多猫新增 |
| `05-data/player-data.md` | 多猫管理 | CatStatus（idle/in_game/training）新增 → **必须同步** |
| ~~`09-training/training-design-v2.md`~~ | ~~五维成长体系~~ | ~~`CatDimensions` + `INITIAL_DIMENSIONS` 已删除~~ |

### 1.3 `packages/shared/src/types/protocol.ts`

| 影响文档 | 说明 | 同步要点 |
|---------|------|---------|
| **`03-protocol/message-types.md`** | 消息类型定义 | MessageType 枚举变更时**必须同步**（三端协议一致性） |
| **`03-protocol/message-types.md`** | TrainResultPayload — status + simulation 字段 | status 可选值集合变更时同步（当前: processing/loading_game/building_context/calling_llm/validating/saving/simulating/done）；新增 `simulation?: SimulationStats` |
| **`03-protocol/message-types.md`** | TrainingSuggestionsPayload — review 字段 | 新增 `GameReviewData`/`GameReviewRoundData` 类型 + `review?` 可选字段 |
| **`03-protocol/message-types.md`** | EVENT_TRACK 埋点消息 | 新增 `MessageType.EVENT_TRACK` + `EventTrackPayload`（`events[]`/`session_id`/`player_id`） |

### 1.4 `packages/shared/src/types/player.ts`

| 影响文档 | 说明 | 同步要点 |
|---------|------|---------|
| `05-data/player-data.md` | 玩家数据结构 | Player 字段变更时同步 |

### 1.5 `packages/shared/src/constants/index.ts`

| 影响文档 | 说明 | 同步要点 |
|---------|------|---------|
| `05-data/game-constants.md` | 游戏常量 | 常量增删改时同步；新增 `MAX_CATS_PER_PLAYER`；新增 `VP_MID_ALPHA`, `COMPETITIVE_K` |
| ~~`02-gameplay/game-engine.md`~~ | ~~匹配模式游戏流程 — 排墩评分~~ | ~~BIJI_CONSTANTS 变更时同步；期望罐头公式变更时同步（匹配模式已删除）~~ |

---

## ~~二、游戏引擎（已随匹配模式消除一并删除）~~

~~以下代码文件全部属于匹配模式（比鸡九张牌），已于 2026-07-10 随匹配模式消除一同删除：~~

- ~~`packages/server/src/game/deck.ts` — 52 张牌洗牌发牌~~
- ~~`packages/server/src/game/hand3.ts` — 3 张牌牌型判定~~
- ~~`packages/server/src/game/arranger.ts` — 9 张牌 1680 种排列枚举~~
- ~~`packages/server/src/game/bijii-engine.ts` — 编排整局流程~~
- ~~`packages/server/src/game/bijii-comparator.ts` — 三墩排名 + 罐头结算~~
- ~~`packages/server/src/game/simulator.ts` — 策略模拟器~~
- ~~`packages/server/src/game/tianji-detector.ts` — 赛后田忌检测器~~
- ~~`packages/server/src/game/game-reviewer.ts` — 赛后复盘生成器~~
- ~~`packages/server/src/game/human-decision-wrapper.ts` — 猫决策装饰器~~
- ~~`packages/server/scripts/skill-evaluator.ts` — 技能强度模拟器~~

~~对应的文档 `02-gameplay/game-engine.md` 也已标记为过期。消除模式相关逻辑见 `packages/client/src/game/`（`clean-controller.ts`、`clean-deck.ts`、`clean-game-methods.ts`）。~~

---

## 三、后端服务 (`packages/server/src/`)

### 3.1 `packages/server/src/socket/ws.ts`

| 影响文档 | 说明 | 同步要点 |
|---------|------|---------|
| `03-protocol/message-types.md` | WS 连接管理 | 心跳/重连逻辑变更时同步 |
| `08-ops/logging.md` | 日志系统 — WS 日志文件 | 日志级别/格式/文件路径变更时同步 |
| `06-testing/debug-scenarios.md` | 场景 7 — WS 登录超时诊断 | 诊断方法/日志过滤命令变更时同步 |

### 3.2 `packages/server/src/socket/handler.ts`

| 影响文档 | 说明 | 同步要点 |
|---------|------|---------|
| **`03-protocol/message-types.md`** | 消息路由 | handler 增减影响协议文档时**必须同步** |
| **`03-protocol/message-types.md`** | 回合结果 ROUND_RESULT/ROUND_CONTINUE | onRoundComplete 回调 + generateRoundCommentary 串联逻辑变更时同步 |
| **`09-training/training-protocol.md`** | 训练协议 — 训练上下文 | gameLog 构建/roundContext 逻辑变更时同步；Phase B 田忌信号注入训练上下文
| **`09-training/training-protocol.md`** | 赛后复盘 | 整局模式追加 GameReviewer.generate() 调用 + review 字段下发 |
| `09-training/deepseek-api-reference.md` | 开场白/点评数据传递 | 构建 CatForIntro/opponents 时传入 skills 数据 |

### 3.3 `packages/server/src/cat/`

| 影响文档 | 说明 | 同步要点 |
|---------|------|---------|
| **`09-training/cat-api.md`** | 猫决策系统 | 决策逻辑/策略参数变更时**必须同步** |
| **`09-training/training-protocol.md`** | 训练协议 | 数据采集/版本管理逻辑变更时同步 |
| `05-data/player-data.md` | 多猫管理 — 并发控制 | CatManager 猫状态机（idle/in_game/training）新增 → **必须同步** |
| `03-protocol/message-types.md` | 猫推荐协议 | `llm-reason-generator.ts` 理由生成格式变更时同步 |
| `03-protocol/message-types.md` | 玩家干预协议 | `player-intervention-recorder.ts` 干预记录格式变更时同步 |
| ~~`09-training/training-design-v2.md`~~ | ~~五维成长更新~~ | ~~`updateDimensions()` 方法已删除~~ |

### 3.3.1 `packages/server/src/cat/llm-reason-generator.ts`（新增）

| 影响文档 | 说明 | 同步要点 |
|---------|------|---------|
| `03-protocol/message-types.md` | 拟人理由格式 | `llmReason` 字段格式/长度/风格变更时同步 |
| `09-training/cat-api.md` | 决策流程 | Phase 3 LLM 调用降级策略变更时同步 |

### 3.3.2 `packages/server/src/cat/player-intervention-recorder.ts`（新增）

| 影响文档 | 说明 | 同步要点 |
|---------|------|---------|
| **`09-training/training-protocol.md`** | 干预数据 | 干预数据格式变更时**必须同步** |
| `05-data/player-data.md` | GameRecord 结构 | `PlayerIntervention` 类型变更时同步 |

### 3.3.3 `packages/server/src/cat/round-commentator.ts`（回合猫点评）

| 影响文档 | 说明 | 同步要点 |
|---------|------|---------|
| **`03-protocol/message-types.md`** | ROUND_RESULT catCommentary 格式 | 输出格式未变，仅 prompt 增加了段位技能段落 |
| `09-training/deepseek-api-reference.md` | LLM source — commentary | system prompt 含对手技能信息分析；模型/温度/超时参数变更时同步 |

### ~~3.3.4 `packages/server/src/game/human-decision-wrapper.ts`~~（~~已随匹配模式删除~~）

### 3.3.6 `packages/server/src/cat/broadcast-generator.ts`（过关 LLM 广播文案 — 2026-07-14 新增）
⚠️ 2026-07-16: Bug 修复——`loadPrompts()` 正则 `## System\n` 不匹配 Windows CRLF（`\r\n`），导致始终使用硬编码 fallback 提示词。改为 `## System\r?\n` 兼容两种换行。
⚠️ 2026-07-17: 新增 `bossSkillName` 字段到 `BroadcastContext`；`fillTemplate` 生成 `{bossInfo}`（"本关有 Boss「XXX」已被打爆" / "本关无 Boss"）；User 模板新增 `{bossInfo}` 占位符

| 影响文档 | 说明 | 同步要点 |
|---------|------|---------|
| **`04-ui/component-spec.md`** | 过关回顾动画 — 电报广播 + LevelCompletePanel props | 广播文案改为 JSON 结构化返回（broadcast/joySubtitle）；`joySubtitle` prop 用于面板展示；变更时同步 |
| **`09-training/broadcast-prompt.md`** | LLM 提示词模板 | prompt 模板从 `docs/09-training/broadcast-prompt.md` 加载，按 `## System`/`## User` 节解析；2026-07-14 新增 5 个输入变量：health/maxHealth/availableSwaps/relicCount + 4 个副业相关字段：overtimeWaveCount/overtimeFatigue/overtimeFund/overtimeForcedEnd；2026-07-17 新增 `bossSkillName` 输入 + prompt 重写为"暴打 Boss 爽文"方向 |
| `02-gameplay/clean-mode.md` | 过关流程 | 过关回顾动画／结算面板副标题／效率彩蛋变更时同步 |
| `docs/08-ops/logging.md` | 日志模块 | 新增 broadcast 日志模块——log-query --module broadcast |
| `.claude/rules/07-debugging.md` | 已知故障模式 | 2026-07-16: 新增故障 #10——prompt 文件 CRLF 换行导致 regex 解析失败，loadPrompts 降级为 fallback |

### 3.3.7 `packages/server/src/cat/gameover-generator.ts`（失败/燃尽 LLM 文案生成 — 新增 2026-07-14）
⚠️ 2026-07-16: Bug 修复——同 broadcast-generator.ts，`loadPrompts()` 正则 `## System\n` 不匹配 CRLF，改为 `## System\r?\n`。

| 影响文档 | 说明 | 同步要点 |
|---------|------|---------|
| **`09-training/gameover-prompt.md`** | 失败/燃尽提示词（新增） | prompt 模板从 `docs/09-training/gameover-prompt.md` 加载，按 `## System`/`## User` 节解析；模板变更时同步 |
| `04-ui/component-spec.md` | GameOverPanel / BurnoutPanel props | `llmSubtitle` 新 prop 用于面板副标题，LLM 文本优先于硬编码数组 |
| `.claude/rules/07-debugging.md` | 已知故障模式 | 2026-07-16: 新增故障 #10——同 broadcast-generator.ts，CRLF 导致 regex 解析失败 |

### 3.4 `packages/server/src/lib/`（工具库）

| 影响文档 | 说明 | 同步要点 |
|---------|------|---------|
| `docs/01-architecture/project-structure.md` | 项目目录结构 | `lib/` 目录新增/删除模块时同步 |
| `06-testing/debug-scenarios.md` | LLM 调用性能追踪 | `timing-log.ts` 新增——LLM 调用耗时统计 |

### 3.5 `packages/server/src/llm/`（LLM 训练通道）

| 影响文档 | 说明 | 同步要点 |
|---------|------|---------|
| **`09-training/training-protocol.md`** | 训练协议 | prompt 模板/约束校验变更时同步 |
| **`09-training/game-rules.md`** | 游戏规则（作为 prompt 上下文注入） | 规则/数值变更时必须同步——gateway.ts 在 callLLM() 时读取此文件注入 system prompt |
| **`09-training/cat-api.md`** | 猫决策 API 文档（作为 prompt 上下文注入） | 决策接口/策略参数变更时必须同步——gateway.ts 在 callLLM() 时读取此文件注入 system prompt |
| **`09-training/deepseek-api-reference.md`** | LLM 调用架构 | `gateway.ts` 改为通过 `LLMService.call()` 调用；`config.ts` 新增——按 source 默认参数表 |
| `09-training/deepseek-api-reference.md` | 统一 LLM 调用入口 | `service.ts` 新增——统一 fetch/重试/超时/日志，`call<T>()` 泛型入口 |
| `06-testing/debug-scenarios.md` | LLM 调用调试面板 | `debug-logger.ts` + `debug-view.ts/html` 新增——调试日志服务/可视化面板；source 类型扩展 `reason`/`commentary` |
| `08-ops/deployment.md` | 部署运维 | `index.ts` 新增 `/debug/` 路由——开发调试端点，生产建议关闭或鉴权 |

### 3.6 `packages/server/src/data/`（数据采集）

| 影响文档 | 说明 | 同步要点 |
|---------|------|---------|
| `09-training/training-protocol.md` | 训练协议 — 数据格式 | 采集格式变更时同步 |

### 3.7 `packages/server/src/db/`（SQLite 持久化）

| 影响文档 | 说明 | 同步要点 |
|---------|------|---------|
| **`05-data/database-schema.md`** | **数据库完整结构参考** | 表/列/索引/约束变更时**必须同步**；2026-07-10 新增 `clean_retirements` 退休记录表；2026-07-14 `clean_leaderboard` 写入规则改为：只有更好才覆盖，不比原记录好则跳过 |
| `05-data/player-data.md` | 数据存储结构 | 新增/修改表结构时同步 |
| `08-ops/deployment.md` | 部署运维 | 数据库备份/迁移策略变更时同步 |
| ~~`09-training/training-design-v2.md`~~ | ~~五维持久化~~ | ~~`cats.dimensions` 列已删除~~ |

### 3.7.1 `packages/server/src/db/clean-db.ts` — 消除模式存档（新增）

| 影响文档 | 说明 | 同步要点 |
|---------|------|---------|
| **`05-data/database-schema.md`** | `clean_game_saves` 表结构 | `saveGame()`/`getSave()`/`deleteSave()` 接口变更时同步；`CleanGameSave` 接口/`CleanGameSaveData` JSON 结构变更时同步 |
| `02-gameplay/clean-mode.md` | 消除模式玩法设计 — 存档机制 | 存档数据结构/加载逻辑变更时同步 |

### 3.8 认证模块（`packages/server/src/socket/handler.ts` + DB）

> 认证逻辑分布在 socket handler 和 DB 层，尚无独立 auth/ 目录。

| 影响文档 | 说明 | 同步要点 |
|---------|------|---------|
| `03-protocol/message-types.md` | REGISTER/LOGIN/WX_LOGIN 消息 | 认证消息类型变更时**必须同步** |
| `04-ui/cross-platform.md` | 跨端认证方案 | H5/小程序认证差异变更时同步 |
| `05-data/player-data.md` | players 表结构 | username/password_hash/wx_openid 字段变更时同步 |

### 3.8 `packages/server/src/training/`（训练建议生成）

> 目录：`suggestion-cache.ts` + `suggestion-generator.ts`

| 影响文档 | 说明 | 同步要点 |
|---------|------|---------|
| **`09-training/training-protocol.md`** | 训练协议 — 建议生成 | AI 建议的 LLM prompt 格式 / 规则降级逻辑变更时同步 |
| `03-protocol/message-types.md` | GET_TRAINING_SUGGESTIONS / TRAINING_SUGGESTIONS 消息 | 建议消息类型变更时**必须同步** |
| `06-testing/debug-scenarios.md` | LLM 调用调试 | 新增 debug 日志标注，可追踪每次建议生成的请求/响应 |

### 3.9 `packages/server/src/index.ts`（服务入口 — HTTP 路由）

| 影响文档 | 说明 | 同步要点 |
|---------|------|---------|
| `06-testing/debug-scenarios.md` | LLM 调试面板 + 摆排调试面板 | 新增 `/debug/llm`（可视化面板）+ `/debug/arrange`（摆排调试面板）+ `/debug/api/arrange-*`（数据 API）共 7 条调试路由 |
| `08-ops/deployment.md` | 部署运维 | 生产环境建议为 `/debug/` 路由加鉴权或关闭 |
| `08-ops/deployment.md` | 管理后台路由 | 新增 `/api/admin/analytics/*` + `/admin/analytics` 路由，nginx basic auth 保护 |
| `05-data/database-schema.md` | `clean_retirements` 表 | `POST /api/clean/retire` + `GET /api/leaderboard` 端点 |
| **`09-training/broadcast-prompt.md`** | `/api/clean/broadcast` 响应格式 | 2026-07-14：返回新增 `joySubtitle` 副标题字段；请求新增 `usedSwaps`/`health`/`maxHealth`/`availableSwaps`/`relicCount`/`overtimeWaveCount`/`overtimeFatigue`/`overtimeFund`/`overtimeForcedEnd` 参数；2026-07-17：请求新增 `bossSkillName` 参数 |
| **`09-training/gameover-prompt.md`** | `/api/clean/gameover-text` 端点（新增 2026-07-14） | 新增：`POST /api/clean/gameover-text`，接收 `type`/`levelNum`/`score`/`targetScore`/`maxCombo`/`personality`/`usedSwaps`/`availableSwaps`/`overtimeFund`/`bossSkillName`，返回 `{ subtitle }` |
| **`05-data/database-schema.md`** | `clean_game_saves` 存档表 | `POST /api/clean/save` + `GET /api/clean/save` + `DELETE /api/clean/save` 三个端点 |
| `04-ui/page-structure.md` | 首页存档检测 + 消除模式保存/加载导航 | 存档检测/CleanConfirmModal save/saveFailed 类型变更时同步 |

### 3.10 `packages/server/src/arrange/`（摆排调试面板 — 新增）

| 影响文档 | 说明 | 同步要点 |
|---------|------|---------|
| **`06-testing/debug-scenarios.md`** | 场景 8 — 摆排算法验证 | 新增场景 8：Top-3 候选对比/期望罐头/百分位/复制功能 |
| **`08-ops/logging.md`** | 日志系统 — `arranger.ndjson` | 新增 `arranger` 日志模块（枚举/评分/Mask/决策） |
| `.claude/rules/07-debugging.md` | 调试指南 — arranger 模块映射 | 已更新日志模块映射表 + 症状速查表 |

### 3.11 `packages/server/src/analytics/`（埋点系统 — 新增 2026-07-16）

**文件清单：** `ingest.ts`（WS 接收）、`writer.ts`（SQLite 批量写入）、`aggregator.ts`（内存计数器）、`auto-track.ts`（服务端自动追踪）、`daily-summary.ts`（每日汇总）

| 影响文档 | 说明 | 同步要点 |
|---------|------|---------|
| **`08-ops/logging.md`** | 日志系统 — analytics 模块 | 新增 `analytics` 日志模块（`analytics.ndjson`）；`log-query --module analytics` 可查 |
| **`08-ops/logging.md`** | 埋点/事件追踪（已实现） | 完整埋点体系文档（客户端 SDK / 服务端 / 管理看板） |
| **`05-data/database-schema.md`** | 6 张 `analytics_*` 汇总表 | 新增 `analytics_events`/`dau`/`game_stats`/`retention`/`page_views`/`event_counts` 表结构 |
| **`03-protocol/message-types.md`** | EVENT_TRACK 消息 | 新增 `MessageType.EVENT_TRACK` 处理器 |

### 3.12 `packages/server/src/admin/`（管理后台 — 新增 2026-07-16）

**文件清单：** `queries.ts`（看板查询）、`analytics-router.ts`（Express 路由）、`analytics-dashboard.html`（看板页面）

| 影响文档 | 说明 | 同步要点 |
|---------|------|---------|
| **`08-ops/deployment.md`** | 部署架构图 + nginx 配置 | 新增 `/admin/` 路径（nginx basic auth），同步更新架构图和 nginx 配置说明 |
| **`08-ops/logging.md`** | 管理看板 | 新增 `/admin/analytics` 看板描述（DAU/转化漏斗/事件排行等） |

### 3.13 `packages/server/src/db/index.ts` — analytics 表

| 影响文档 | 说明 | 同步要点 |
|---------|------|---------|
| **`05-data/database-schema.md`** | 6 张 `analytics_*` 表 | `initAnalyticsTables()` 创建 `analytics_events`/`analytics_dau`/`analytics_game_stats`/`analytics_retention`/`analytics_page_views`/`analytics_event_counts` |
| **`08-ops/logging.md`** | 埋点数据流 | SQLite 写入路径：客户端 EVENT_TRACK → analytics_events（原始事件）→ 每日汇总 → 汇总表 |

---

## 四、客户端 (`packages/client/src/`)

### 3.14 `packages/server/src/auto-chess/`（自走棋扑克模式后端 — 新增 2026-07-20）

**文件清单：** `snapshot-service.ts`（快照 CRUD）、`match-maker.ts`（匹配逻辑）、`battle-resolver.ts`（魔像对撞）、`hand-evaluator.ts`（德州牌型）、`bot-generator.ts`（Bot 生成）、`shop-generator.ts`（商店刷新）

| 影响文档 | 说明 | 同步要点 |
|---------|------|---------|
| **`01-architecture/auto-chess-tech.md`** | §三 后端服务（全部 6 个模块） | 函数签名/算法变更时**必须同步** |
| **`02-gameplay/auto-chess-mode.md`** | §三 摆牌结算 / §四 魔像 / §六 商店 / §七 匹配 | 业务逻辑变更时同步 |
| `05-data/database-schema.md` | ac_snapshots + ac_saves 表结构（见 §六） | 表/列/索引变更时**必须同步** |
| `03-protocol/message-types.md` | AC_* 系列消息处理器 | handler 增减时同步 |

### 3.15 `packages/client/src/pages/auto-chess/`（自走棋扑克模式页面 — 新增 2026-07-20）

**页面文件：** `index.tsx`、`index.config.ts`、`index.scss`

| 影响文档 | 说明 | 同步要点 |
|---------|------|---------|
| **`04-ui/page-structure.md`** | 页面路由 + 状态映射 | 注册新页面路由到 `app.config.ts` |
| **`01-architecture/auto-chess-tech.md`** | §四 客户端（组件/Store/引擎） | 组件/Store 结构变更时同步 |

### 3.16 `packages/client/src/stores/useAutoChessStore.ts`（自走棋 Store — 新增 2026-07-20）

| 影响文档 | 说明 | 同步要点 |
|---------|------|---------|
| **`01-architecture/auto-chess-tech.md`** | §四.2 状态管理 | Store 接口/action 变更时**必须同步** |
| `04-ui/page-structure.md` | 页面状态映射 | Store 变更影响页面数据流时同步 |

| 影响文档 | 说明 | 同步要点 |
|---------|------|---------|
| **`08-ops/logging.md`** | 客户端事件追踪 | `track()`/`trackPageEnter()`/`trackPageLeave()`/`trackPageLoad()` SDK API；WS `EVENT_TRACK` 消息批量发送（5s 定时 + visibilitychange flush） |
| **`03-protocol/message-types.md`** | EVENT_TRACK 消息 | 客户端 SDK 发送 `{ events[], session_id, player_id }` payload |

### 3.17 `src/server/auth.ts` + `src/server/db/ac-db.ts`（用户认证模块 — 新增 2026-07-21）

**文件清单：** `src/server/auth.ts`（注册/登录/验证路由 + JWT 中间件）、`src/server/db/ac-db.ts`（`ac_users` 表 + `AcUserDB` CRUD）

| 影响文档 | 说明 | 同步要点 |
|---------|------|---------|
| **`docs/design.md`** | §七 用户系统 | 认证方式/数据模型/API 端点/路由保护/状态管理/流程变更时**必须同步** |
| `src/types/auth.ts` | `AcUser`/`AuthResponse`/`AUTH_API_PATHS` 类型 | 类型字段变更时同步 |

### 3.18 `src/stores/useAuthStore.ts`（认证状态 Store — 新增 2026-07-21）

| 影响文档 | 说明 | 同步要点 |
|---------|------|---------|
| **`docs/design.md`** | §7.5 前端状态管理 | Store 接口/action 变更时**必须同步** |

### 3.19 `src/pages/AuthPage.tsx` + `src/App.tsx`（登录注册页面 — 新增 2026-07-21）

**页面文件：** `AuthPage.tsx`（登录/注册双标签表单）、`auth-page.scss`（深色主题卡片样式）
**路由变更：** `App.tsx` 新增 `/login`、`/register`、受保护 `/game` 路由

| 影响文档 | 说明 | 同步要点 |
|---------|------|---------|
| **`docs/design.md`** | §7.4 路由保护 | 路由路径/保护逻辑变更时**必须同步** |

### 3.20 `src/services/api.ts`（API 服务层 — 新增认证调用 2026-07-21）

| 影响文档 | 说明 | 同步要点 |
|---------|------|---------|
| `docs/design.md` | §7.3 API 端点 | `authRegister`/`authLogin`/`authMe` 函数签名变更时同步 |

### 4.0 `docs/05-ui/design-system.md`（UI 设计规范 — 新增）

| 影响文档 | 说明 | 同步要点 |
|---------|------|---------|
| `04-ui/design-guidelines.md` | UI 设计规范 | 新增/修改 design token 时同步；design-system.md 是 CSS 变量/组件/动画/布局的 SSOT |
| `04-ui/page-structure.md` | 页面结构与路由 | 页面布局规范对齐设计系统模板 |
| `04-ui/component-spec.md` | 组件规格 | 组件行为/样式对齐设计系统约束 |
| `.claude/rules/03-mobile.md` | 移动端适配 | 字号/触控区铁律映射自 design system tokens |
| `05-ui/design-system.md` | **新建设计系统文档** | 新增页/组件/重构 UI 时，以此文档为准 |
| `packages/client/src/components/LottieAnimation/` | §13.3 Lottie 动画 | LottieAnimation 组件接口/双端渲染策略变更时同步 |
| `packages/client/src/services/audio.ts` | §13.5 音效方案 | 音效播放方案/音频池变更时同步 |

### 4.0.5 `packages/client/src/index.html`（H5 入口模板）

| 影响文档 | 说明 | 同步要点 |
|---------|------|---------|
| `04-ui/cross-platform.md` | H5 px 缩放策略 | 视口 meta + 根字号初始化脚本变更时同步 |
| `04-ui/design-guidelines.md` | 跨端适配对照表 | px→rem 缩放机制变更时同步 |
| `.claude/rules/03-mobile.md` | H5 移动端适配规则 | 根字号脚本逻辑变更时同步 |

### 4.0.6 `packages/client/src/app.scss`（全局 CSS 变量 + 动效关键帧）

| 影响文档 | 说明 | 同步要点 |
|---------|------|---------|
| `04-ui/design-guidelines.md` | UI 设计规范 — §5.1 阴影、附录 CSS 变量 | 新增/修改 shadow 变量时**必须同步** |
| `05-ui/design-system.md` | 设计系统文档 — §1.5 Shadows | shadow 变量变更时同步 |
| `04-ui/component-spec.md` | Surface 组件规范 — hairline shadow 使用原则 | 适用组件范围变更时同步 |

### 4.1 `packages/client/src/services/socket.ts`

| 影响文档 | 说明 | 同步要点 |
|---------|------|---------|
| `03-protocol/message-types.md` | 消息协议 | socket 事件绑定/内置 handler 变更时同步 |
| `04-ui/cross-platform.md` | WS 连接策略 | WS URL 解析优先级（TARO_APP_WS_URL → H5 推导 → 默认值）变更时同步 |

### 4.2 `packages/client/src/services/audio.ts` — 音效服务

| 影响文档 | 说明 | 同步要点 |
|---------|------|---------|
| **`05-data/audio-assets.md`** | 音效素材清单 & 管理手册 | SFX/BGM 增删改时**必须同步**素材映射表 |
| `05-data/game-constants.md` | 音效触发配置 | SFXName 枚举变更影响物料注册 |

### 4.2.1 `packages/client/src/services/version-checker.ts` — 版本检测（新增 2026-07-14）

| 影响文档 | 说明 | 同步要点 |
|---------|------|---------|
| `08-ops/deployment.md` | 部署运维（nginx no-cache 配置） | version.json 路径变更 / 轮询策略变更时同步 |
| `04-ui/page-structure.md` | 版本检测流程 | 2026-07-15: 检测到新版本后立即更新 localStorage（`localStorage.setItem`），防止 5 分钟轮询重复弹提示 |
| `.claude/skills/deploy-aliyun/SKILL.md` | 部署 skill（nginx + 验证步骤） | nginx version.json location 块变更时同步 |
| `.claude/rules/07-debugging.md` | 调试指南 — 已知故障模式 | 2026-07-15: 开发模式直接跳过版本检测（return empty function），避免 dev-server 无 version.json 时 HTML 解析报错 |

### 4.3 `packages/client/src/stores/`

| 影响文档 | 说明 | 同步要点 |
|---------|------|---------|
| `04-ui/page-structure.md` | 页面状态映射 | store 结构/API 变更时同步；catList/activeCatId/catListLoaded 为多猫新增；roundResult 为回合总结新增 |

### 4.3.1 `packages/client/src/pages/game/bg-assets.ts`（背景素材映射 — 新增）

| 影响文档 | 说明 | 同步要点 |
|---------|------|---------|
| `05-data/image-assets.md` | 图片素材清单 | 新增/删除/替换背景素材时同步 |

### 4.3.2 `packages/client/src/components/LottieAnimation/`（动效组件 — 新增 2026-07-07）

| 影响文档 | 说明 | 同步要点 |
|---------|------|---------|
| **`05-ui/design-system.md`** | §13.3 Lottie 动画接入 | 双端渲染策略/lottie-web vs lottie-miniprogram 切换逻辑变更时同步 |
| `05-data/image-assets.md` | Lottie JSON 素材清单 | 新增/删除动画 JSON 文件时同步 |

### 4.3.3 `packages/client/src/components/CatAvatar/`（猫角色动画头像 — 2026-07-07 Lottie 化）

| 影响文档 | 说明 | 同步要点 |
|---------|------|---------|
| **`05-ui/design-system.md`** | §10.4 Animation Inventory + §13.3 Lottie | CatAvatar mood→JSON 路径映射变更时同步 |
| `04-ui/component-spec.md` | CatAvatar 组件规格 | 组件 props/情绪状态变更时同步 |
| ~~`packages/client/src/components/CatAvatar/h5-lottie.ts`~~ | ~~已删除（被 LottieAnimation 组件替代）~~ | — |

### 4.3.4 NutUI 全局主题覆盖（`game/index.scss` + 全局 .nut-button/.nut-tag 覆盖）

| 影响文档 | 说明 | 同步要点 |
|---------|------|---------|
| **`04-ui/component-spec.md`** | NutUI 组件集成 — 全局覆盖 SSOT | Button/Tag 覆盖规则变更时同步 |
| **`05-ui/design-system.md`** | §13.2 NutUI 组件接入 | 组件替换进度/覆盖样式变更时同步 |

### 4.4 `packages/client/src/pages/`

| 影响文档 | 说明 | 同步要点 |
|---------|------|---------|
| **`04-ui/page-structure.md`** | 页面结构与路由 | 页面增删/路由变更时**必须同步**；training 页结果展示已剥离为独立 training-result 页 |
| `04-ui/component-spec.md` | 组件规格 | 页面内组件变更时同步 |
| `04-ui/design-guidelines.md` | UI 设计规范（v2.0 全组件体系） | 设计 Token/按钮/卡片/弹窗/动画/三墩布局/跨端适配变更时同步；详见文档内 [附录 B 检查清单](04-ui/design-guidelines.md#附录-b设计检查清单) |
| `03-protocol/message-types.md` | 回合结果弹窗 UI | game 页 `roundResult` 弹窗（四家牌型 + 猫点评 + 继续按钮）变更时同步 |
| `04-ui/component-spec.md` | 四猫入场动画 EntranceAnimation | MATCH_FOUND 后逐只展示猫信息+进场语的入场动画序列，`game/index.tsx` + `game/index.scss` |
| `04-ui/page-structure.md` | suggestion 页复盘面板 | suggestion 页使用 `gameReview` 数据源 → 展示复盘面板（实际 vs 最优排列对比 + 猫语评语）。注意：gameReview 数据来自 TRAINING_SUGGESTIONS.review 字段，但展示在 suggestion（复盘）页而非 training 页 |

### 4.6 `packages/client/src/pages/clean-game/`（消除模式页 — 新增 2026-07-06）
⚠️ 2026-07-20: **消消乐化改造**——整页重写~700行；新状态机：16关×3回合（2普通+1Boss），每回合固定5次交换可累积，达标自动结束；删除健康值/加班/事件/神器/性格/通讯社打字动画/挑战系统；GameOverPanel更新Props
⚠️ 2026-07-11: 挑战卡二选一（ChallengeChoice 组件）已删除，替换为事件二选一（组件内联渲染）。
⚠️ 2026-07-14: `index.scss` 从 1963→1459 行（-26%），5 组样式随组件提取移至组件自有 SCSS（GameHeader/OvertimeModal/OvertimeHud/ScoreBar/RelicBar）
⚠️ 2026-07-14: 新增存档功能 `clean-game/index.tsx` — `saveGame`/`loadGame`/`extractSaveData`/`restoreSaveData` 方法 + `CleanGameSaveData` 接口
⚠️ 2026-07-16: 退出行为分化——终端状态（GameOver/Burnout/退休）直接回首页不弹保存，仅游戏中主动退出弹保存确认
⚠️ 2026-07-16: 埋点插桩全面扩展——31 个 track() 调用 + 3 个 trackServer() 添加（P0~P3 共 36 个新事件覆盖全游戏流程 + 种子追踪 + error.* + LLM 成功率 + 排行榜页）
⚠️ 2026-07-16: Bug 修复——(1) React 18 自动批处理导致 `finalizeSwap` 中 `this.state.health` 读到旧值覆盖 `resolveChain` 的扣血，新增 `_resolvedHealth` 类字段绕开；(2) `setState({ comboTitle })` 未同步设 `comboLevel`，导致标题闪现"连击×0"；(3) `handleOvertimeSummaryDismiss` 未清理 `typeInterval`/`levelIntroTimer`，可能卡死"通讯社正在发报…"；(4) `fetchLevelBroadcast`/`fetchGameoverText` 失败日志从 `warn` 升级为 `error`，确保服务端可见
⚠️ 2026-07-17: 新增附魔补充机制——`resolveChain` 链消结束后若场上附魔不足（复写纸=3，否则=1），自动从手牌补牌
⚠️ 2026-07-17: 附魔飞行动画改进——`startEnchantFlight` 根据附魔类型分飞终点（金→💰，绿→❤️，虹→🐱，其他→总分/基金）；绿/虹新增着陆弹跳（enchantLandBounce）
⚠️ 2026-07-17: Bug 修复——绿色附魔回血 ±0 问题：回血从 `while` 循环内改为循环外一次性加，避免被后续波次扣血抵消；新增 `enchantHealthRestore` 累加变量
⚠️ 2026-07-17: 过关奖励 3 猫粮——`handleOvertimeChoice('收工')` + `handleOvertimeSummaryDismiss` 中给 availableSwaps/lifetimeEarnedSwaps +3
⚠️ 2026-07-17: 新增 5 点牌局日志埋点——`_r2s`/`_fmtLine`/`_findUnmatchedPatterns` 辅助函数 + `executeSwap`/`resolveChain` 中 5 个 info/warn 日志点
⚠️ 2026-07-17: 摸鱼神器飘字补漏——`resolveChain` 中暖宝宝（🌿 +2❤️）和跑步机（🏃 +1❤️ -50）新增 `addRelicToast` 调用；工位镜（glasses）盲牌可见 bug 修复——`CleanGrid` 新增 `hasGlassesRelic` prop，持有工位镜时 `fadeTimer <= 0` 的牌不显示牌背

| 影响文档 | 说明 | 同步要点 |
|---------|------|---------|
| **`04-ui/page-structure.md`** | 页面路由 + 状态映射 | `app.config.ts` 新增 `pages/clean-game/index` 路由；`loadSave` 路由参数用于加载存档 |
| **`04-ui/component-spec.md`** | CleanGrid + CleanScorePanel + 事件弹窗 + 过关回顾动画 | 组件 Props/交互/动画变更时同步 |
| **`02-gameplay/clean-mode.md`** | 消除模式玩法设计 | 新增文档——消除模式完整玩法设计规格 |
| **`02-gameplay/clean-mode.md`** | §零 叙事设计（2026-07-17） | 新增 §零 叙事设计章节——游戏主旨/叙事载体/世界观基调/文案五条红线 |
| **`02-gameplay/clean-mode.md`** | §5.5 关间事件效果系统（2026-07-17） | 新增 §5.5——事件效果三类型（instant/next/perm）、next buff 链路（scoreMult/chainOff）、存档兼容性 |
| **`02-gameplay/clean-mode.md`** | ∞ 链等级 + 组合 Combo Bonus（2026-07-09） | 新增 §二.7 链标题 + §二.8 组合 Bonus |
| **`02-gameplay/clean-mode.md`** | 过劳值副业系统 Phase 1（2026-07-09） | 新增 §四.3 副业（过劳值）系统 |
| `05-data/database-schema.md` | `clean_leaderboard` 每关提交逻辑 | 2026-07-14：`finalizeSwap` 优先级 4 关卡突破时调 `submitLeaderboard()`，手动退出 `confirmExit` 也提交兜底 |
| **`05-data/database-schema.md`** | `clean_game_saves` 存档表 + 存档数据流 | `handleSaveAndExit()`/`loadGame()`/`extractSaveData()`/`restoreSaveData()` 接口变更时**必须同步** |
| **`05-data/database-schema.md`** | cleanStats 提交修复（2026-07-15） | 新增 `submitCleanScore()` 方法 → POST `/api/clean/score`，游戏结束时调用更新 `clean_game_records` 表；`componentDidUpdate` 三处（victory/gameOver/burnout）追加调用 |
| `05-data/database-schema.md` | 存档/读档 HTTP API | `POST/GET/DELETE /api/clean/save` 端点变更时同步 |
| **`04-ui/component-spec.md`** | CleanConfirmModal type 扩展 + 退出行为分化 | type 新增 `'save'`/`'saveFailed'` 变体；2026-07-16：仅游戏中退出弹 type='save'，终端状态（GameOver/Burnout/退休）跳过弹窗直接回首页 |
| **`08-ops/logging.md`** | 消除模式牌局日志埋点 | 5 个日志点（①交换→②无匹配异常→③链波→④重力后→⑤链退出）及 `_findUnmatchedPatterns` 异常检测函数变更时同步 |

### 4.7 `packages/client/src/components/CleanGrid/`（消除模式网格 — 新增 2026-07-06）
⚠️ 2026-07-17: 取消全局 timer 驱动 idle 动画（`enchantIdleAnim`/`enchantTimer`），改为每张附魔牌纯 CSS `infinite` 按类型播放各自 idle 动画（`clean-grid__item--enchant-idle-{type}`）。

| 影响文档 | 说明 | 同步要点 |
|---------|------|---------|
| **`04-ui/component-spec.md`** | CleanGrid 组件规格 | 网格交互/动画/布局变更时同步。2026-07-17: 新增 6 种 idle 动画 + 6 种消失动画 `CardAnimState`。2026-07-17: 新增 `hasGlassesRelic` prop——持有工位镜时盲牌始终可见花色数字 |

### 4.8 `packages/client/src/components/CleanCardImage/`（消除模式卡牌图片 — 新增 2026-07-09）

| 影响文档 | 说明 | 同步要点 |
|---------|------|---------|
| **`04-ui/component-spec.md`** | CleanCardImage 组件规格 | 卡牌渲染方案/素材路径变更时同步 |
| `04-ui/design-guidelines.md` | §11 卡牌展示 | 消除模式使用全彩PNG不同于纯CSS渲染

### 4.9 `packages/client/src/components/CleanScorePanel/`（消除模式计分面板 — 新增 2026-07-06）

| 影响文档 | 说明 | 同步要点 |
|---------|------|---------|
| **`04-ui/component-spec.md`** | CleanScorePanel 组件规格 | 展示数据/按钮行为变更时同步。2026-07-14：退出改为 `Taro.redirectTo` + 自定义确认弹窗；重开增加确认弹窗 + 扣 30% availableSwaps 惩罚 + 惩罚标签 UI |

### 4.9.1 `packages/client/src/components/CleanConfirmModal/`（消除模式确认弹窗 — 新增 2026-07-14）

| 影响文档 | 说明 | 同步要点 |
|---------|------|---------|
| **`04-ui/component-spec.md`** | CleanConfirmModal 组件规格 | 弹窗 UI/入场动画/交互行为变更时同步。2026-07-14：type 扩展为 `'exit' | 'restart' | 'save' | 'saveFailed'`，CONFIRM_TEXT 新增 save/saveFailed 文案 |

### 4.9.2 `packages/client/src/components/UpdateBanner/`（版本更新提示弹窗 — 新增 2026-07-14，2026-07-15 改为居中弹窗 + 大字）

| 影响文档 | 说明 | 同步要点 |
|---------|------|---------|
| `08-ops/deployment.md` | 部署运维（版本检测机制） | 居中弹窗 UI/交互逻辑变更时同步；刷新前设 `sessionStorage` 标志，首页加载识别后展示分步进度 |
| `04-ui/page-structure.md` | 版本更新完整流程 | 2026-07-15: UpdateBanner 全屏遮罩（z-index:9999）可能遮盖底下的版本更新进度面板——`app.tsx` 中 version-checker 的 `onUpdate` 回调已增加 `sessionStorage` 检测，刷新后跳过弹出横幅 |

### 4.10 `packages/client/src/game/clean-controller.ts` + `clean-deck.ts`（消除模式逻辑 — 新增 2026-07-06）
⚠️ 2026-07-20: **消消乐化改造**——LevelConfig 改为16关×每关3回合（RoundConfig）；删除健康值/加班/事件/神器/性格/多因素Boss抽选全部常量和函数；Boss改为按关卡固定分配；新增 getRoundTargetScore()/getRoundType()/SWAPS_PER_ROUND
⚠️ `rollBossSkill()` 签名已变更为 `(ctx: BossRollContext)`，不再接受 `(levelNum: number)`。旧调用 `generateChallengeCards` 已删除。
⚠️ 2026-07-17: `pickEnchanted()` / `isEnchantedEliminated()` 已迁移到 `clean-enchant.ts`
⚠️ 2026-07-17: 新增常量 `LEVEL_CLEAR_SWAP_REWARD = 3`——过关默认奖励猫粮数

| 影响文档 | 说明 | 同步要点 |
|---------|------|---------|
| **`02-gameplay/clean-mode.md`** | 消除模式核心逻辑 | 匹配检测/计分公式/重力算法/弃牌堆回收/关卡配置/倒计时盲消机制变更时**必须同步**。2026-07-14：匹配检测改为贪婪最长优先（5→4→3 连）+ 长度感知倍率 |
| **`02-gameplay/clean-mode.md`** | ∞ 链等级 + 组合 Combo Bonus（2026-07-09） | `getChainMultiplier` 无上限 / `CHAIN_TITLES` / `detectComboBonus` / `WaveData.comboBonus` |
| **`02-gameplay/clean-mode.md`** | 过劳值副业系统（2026-07-09） | `OvertimeState` / `FATIGUE_*` 常量 / `calcGoldFromFund` 基金→猫粮换算 |
| **`02-gameplay/clean-mode.md`** | 性格得分倍率（2026-07-15） | `PERSONALITY_CLEAN_PARAMS` 新增 `scoreMultiplier` 字段：稳重×0.8 / 机灵×1.0 / 大胆×1.2；`prepareChainWave()` 在 combo 后应用得分倍率。2026-07-16：稳重→**0.7**（-30%）、大胆→**1.5**（+50%） |
| **`02-gameplay/clean-mode-roguelike.md`** | Boss 亲和度 + 多因素加权抽选 | `BossAffinityTag`/`AffinityProfile`/`BossRollContext`/`calcTotalAffinity()` 新增 |
| **`02-gameplay/clean-mode-roguelike.md`** | rollBossSkill 多因素 | 性格/健康/基金/表现/不重复五因素加权 |
| **`02-gameplay/clean-mode.md`** | Boss 触发动效（2026-07-17） | §7.5——12 个触发点分 penalty(红)/restriction(金) 两色；`triggerBossEffect()` / `bossTriggerType` 状态 / GameHeader class / CSS @keyframes |

### 4.10.5 `packages/client/src/game/event-data.ts`（消除模式事件数据 — 新增 2026-07-11）

| 影响文档 | 说明 | 同步要点 |
|---------|------|---------|
| **`02-gameplay/clean-mode.md`** | 30 事件池 + 事件效果三类型 | 事件池结构/resource 类型变更时**必须同步**；事件效果（instant/next/perm）变更时同步 §5.5 |
| **`02-gameplay/clean-mode-roguelike.md`** | 30 事件池代替挑战卡 | 事件池变更时同步 |
| **`docs/superpowers/specs/2026-07-11-clean-mode-event-consolidation-design.md`** | 事件统一方案 | 事件数据实现的 SSOT |

### 4.10.6 `packages/client/src/game/relic-data.ts`（摸鱼神器系统 — 新增 2026-07-13）
⚠️ 2026-07-16: 10→13 件（新增暖宝宝/直播间/跑步机）；3→5 槽；发现概率 30%→50%；数值/归属全面调整

| 影响文档 | 说明 | 同步要点 |
|---------|------|---------|
| **`docs/superpowers/specs/2026-07-13-clean-mode-relics-design.md`** | 摸鱼神器系统设计 | 13 件工具的 id/效果/权重/发现概率变更时**必须同步** |
| `02-gameplay/clean-mode-roguelike.md` | Roguelike 设计文档 §四 | 摸鱼神器系统全局设计参考 |

### 4.10.7 `packages/client/src/game/clean-enchant.ts`（附魔牌抽象模块 — 新增 2026-07-17）
⚠️ 2026-07-20: 移除绿色附魔（EnchantType.GREEN）及相关视觉配置/executeSingleEffect 分支
附魔牌系统从 `clean-controller.ts` 剥离为独立模块。新增 5 种附魔类型（绿/红/黑/蓝/多彩），支持多张附魔同时在场 + 连锁效果处理。
⚠️ 2026-07-17: 新增 `ENCHANT_GLOW_INTENSITY` 分类型辉光亮度，非金色附魔（绿/红/黑/蓝）alpha 补偿至 0.75-0.90，黑色提升最大(0.55→0.90)。
⚠️ 2026-07-17: `pickEnchants` 新增 `excludeTypes` 参数，RAINBOW 生成新附魔时排除自身类型避免无限连锁。
⚠️ 2026-07-17: `pickEnchants` 选取逻辑重构——(1) 按 fadeTimer 降序排序优先放能留最久的牌；(2) 红色附魔→红卡，黑色附魔→黑卡，无匹配花色时 re-roll；(3) 新增 `isRedSuit`/`isBlackSuit` 花色辅助函数。

| 影响文档 | 说明 | 同步要点 |
|---------|------|---------|
| `02-gameplay/clean-mode.md` | 消除模式玩法 | 6 种附魔类型（金/绿/红/黑/蓝/多彩）效果 + 连锁机制变更时同步；各类型辉光亮度差异（金色基准0.55 vs 黑色0.90）|
| `04-ui/component-spec.md` | CleanGrid/CleanGameBoard props | `enchantedCardId`→`enchants`、`enchantFlight`→`enchantFlights`；`EnchantFlightState` 新增 `type: EnchantType` |
| `04-ui/component-spec.md` | 附魔补充机制（复写纸保持3张） | `resolveChain` 中链消后自动补充附魔至目标数量（复写纸=3，否则=1）|

### 4.11 `packages/client/src/components/CleanGameBoard.tsx`（消除模式游戏画面组件 — 2026-07-08）
⚠️ 2026-07-14: 内联 UI 块提取为 5 个独立组件（GameHeader/OvertimeModal/OvertimeHud/ScoreBar/RelicBar），`CleanGameBoard.tsx` 从 364 行精简至 204 行。
⚠️ 2026-07-17: `enchantedCardId`→`enchants`、`enchantFlight`→`enchantFlights`（支持多附魔并行飞行动画）
⚠️ 2026-07-17: 新增 `hasGlassesRelic={relics.includes('glasses')}` 透传给 CleanGrid

| 影响文档 | 说明 | 同步要点 |
|---------|------|---------|
| **`04-ui/component-spec.md`** | CleanGameBoard 组件规格 | 组件 Props/布局变更时同步。props 已简化——`showOvertimeChoice`/`scoreBarPulse`/`scoreBarOverload`/`swapFlash`/`comboTitle`/`comboBonus`/`relics`/`onRelicClick` 等仍保留，内联渲染替换为子组件调用 |
| `04-ui/component-spec.md` | GameHeader/OvertimeModal/OvertimeHud/ScoreBar/RelicBar | 5 个新子组件 |

### 4.12 `packages/client/src/components/CleanResultPanel/`（消除模式结果弹窗 — 新增 2026-07-08）

| 影响文档 | 说明 | 同步要点 |
|---------|------|---------|
| **`04-ui/component-spec.md`** | CleanResultPanel 组件规格 | 弹窗布局/统计项/称号规则变更时同步。2026-07-14：LevelCompletePanel 去掉硬编码 `LEVEL_JOY_SUBTITLES`/`EFFICIENCY_EGG_TEXTS`，改用 LLM 动态生成的 `joySubtitle` prop。2026-07-14：GameOverPanel/BurnoutPanel 新增可选 `llmSubtitle` prop，LLM 文本优先于硬编码数组 |

### 4.13 `packages/client/src/pages/clean-game/clean-helpers.ts`（消除模式帮助函数 — 新增 2026-07-08）

| 影响文档 | 说明 | 同步要点 |
|---------|------|---------|
| `02-gameplay/clean-mode.md` | 消除模式核心逻辑 | `cleanMatchTypeToSfx` / `LevelResult` 类型变更时同步 |

### 4.14 `packages/client/scripts/generate-version.js`（版本号生成脚本 — 新增 2026-07-14）

| 影响文档 | 说明 | 同步要点 |
|---------|------|---------|
| `08-ops/deployment.md` | 部署运维（version.json 自动生成） | 版本号生成策略/文件名变更时同步 |
| `.claude/skills/deploy-aliyun/SKILL.md` | 部署 skill（build 步骤） | build:client 已内嵌此脚本，部署步骤无需额外操作 |

### 4.15 `packages/client/src/game/clean-game-methods.ts`（消除模式链式动画辅助方法 — 新增 2026-07-09）
⚠️ 2026-07-17: `playChainWave` 中附魔消除动画从统一 `enchant-spin-removed` 改为按类型分发 `enchant-removed-{type}`。

| 影响文档 | 说明 | 同步要点 |
|---------|------|---------|
| `04-ui/component-spec.md` | CleanGameBoard 特效说明 | 分数滚动/进度条过载逻辑提炼至此文件，函数签名变更时同步 |
| `04-ui/component-spec.md` | CleanGrid 动画状态 | `playChainWave` 写 `Record<number, CardAnimState>` 时按附魔类型设置对应消失动画 state |

### 4.16 `packages/client/src/pages/clean-game/clean-animation.ts`（消除模式 DOM 动画工具 — 新增 2026-07-08）
⚠️ 2026-07-17: `calcEnchantFlightPos` 新增 `isOverTime`/`type` 参数——终点分类型：金色→💰图标，绿色→❤️健康心形，彩虹→🐱猫头像，其他→总分/基金值

| 影响文档 | 说明 | 同步要点 |
|---------|------|---------|
| `04-ui/component-spec.md` | 附魔飞行动画 | `calcEnchantFlightPos` 签名变更为 `(gridIdx, isOverTime?, type?)`，终点分 4 种目的地；着陆弹跳逻辑在 `startEnchantFlight` 中 |

### 4.17 `packages/client/src/components/LeaderboardModal/`（排行榜弹窗 — 新增 2026-07-10，替代原 leaderboard 页面）

| 影响文档 | 说明 | 同步要点 |
|---------|------|---------|
| **`04-ui/page-structure.md`** | 首页交互 — 排行榜改为弹窗 | 移除 leaderboard 页面导航，改为右上角按钮 + 弹窗 |
| **`04-ui/component-spec.md`** | LeaderboardModal 组件规格 | 新增组件：遮罩层 + 居中弹窗 + 数据加载/空/错误/列表状态 |

### 4.17.1 `packages/client/src/components/LevelIntroOverlay/`（过关电报打字动画 — 2026-07-14 从 clean-game 提取）

| 影响文档 | 说明 | 同步要点 |
|---------|------|---------|
| `04-ui/page-structure.md` | 消除模式组件结构 | 过关回顾动画从 clean-game/index.tsx 内联提取为独立组件；Props 变更时同步 |
| `04-ui/component-spec.md` | 过关回顾动画 | 组件 Props（broadcast/typedChars）/动画行为变更时同步 |

### 4.17.2 `packages/client/src/components/BossIntroOverlay/`（Boss 介绍动画 — 2026-07-14 从 clean-game 提取）

| 影响文档 | 说明 | 同步要点 |
|---------|------|---------|
| `04-ui/page-structure.md` | 消除模式组件结构 | Boss 两阶段动画从 clean-game/index.tsx 内联提取为独立组件；Props 变更时同步 |
| `04-ui/component-spec.md` | Boss 介绍动画 | 组件 Props（bossSkill/bossIntroPhase/onBossIntroClick）/两阶段状态机变更时同步 |

### 4.17.3 `packages/client/src/components/OvertimeSummaryPanel/`（副业总结面板 — 2026-07-14 从 clean-game 提取）

| 影响文档 | 说明 | 同步要点 |
|---------|------|---------|
| `04-ui/page-structure.md` | 消除模式组件结构 | 副业总结从 clean-game/index.tsx 内联提取为独立组件；Props 变更时同步 |
| `04-ui/component-spec.md` | 副业总结面板 | 组件 Props（isForcedEnd/totalGold/penalty 等）/统计数据变更时同步 |

### 4.17.4 `packages/client/src/components/EventPanel/`（事件二选一 + 摸鱼神器发现 — 2026-07-14 从 clean-game 提取）

| 影响文档 | 说明 | 同步要点 |
|---------|------|---------|
| **`04-ui/page-structure.md`** | 消除模式组件结构 | 事件二选一 + RelicFindCard 从 clean-game/index.tsx 内联提取为独立组件；Props 变更时**必须同步** |
| **`04-ui/component-spec.md`** | 事件弹窗 + 摸鱼神器发现卡片 | 组件 Props/事件选择交互/RelicFindCard 三阶段动画变更时**必须同步** |

### 4.17.5 `packages/client/src/components/GameHeader/`（顶栏组件 — 2026-07-14 从 CleanGameBoard 提取）

| 影响文档 | 说明 | 同步要点 |
|---------|------|---------|
| `04-ui/page-structure.md` | 消除模式组件结构 | 顶栏（性格头像+关卡标题+Boss标签+交换次数）从 CleanGameBoard 内联提取为独立组件；Props 变更时同步 |
| `04-ui/component-spec.md` | 顶栏规格 | 组件 Props（personality/configId/bossSkill/swapFlash/availableSwaps/isOverTime）/副业模式隐藏两侧逻辑变更时同步 |

### 4.17.6 `packages/client/src/components/OvertimeModal/`（副业二选一弹窗 — 2026-07-14 从 CleanGameBoard 提取）

| 影响文档 | 说明 | 同步要点 |
|---------|------|---------|
| `04-ui/page-structure.md` | 消除模式组件结构 | 副业选择弹窗从 CleanGameBoard 内联提取为独立组件；Props 变更时同步 |
| `04-ui/component-spec.md` | 副业弹窗规格 | 组件 Props（show/currentScore/targetScore/health/maxHealth/personality/onChoice）/低健康警告条件变更时同步 |

### 4.17.7 `packages/client/src/components/OvertimeHud/`（副业状态栏 — 2026-07-14 从 CleanGameBoard 提取）

| 影响文档 | 说明 | 同步要点 |
|---------|------|---------|
| `04-ui/page-structure.md` | 消除模式组件结构 | 副业状态栏（过劳值进度条+基金+收工按钮）从 CleanGameBoard 内联提取为独立组件；Props 变更时同步 |
| `04-ui/component-spec.md` | 副业状态栏规格 | 组件 Props（fundScore/fundPulse/onOvertimeEnd）/基金值数字滚动动画（animateFundScore）/按钮触控区合规（--touch-min）/基金颜色 SCSS 变量化 |

### 4.17.8 `packages/client/src/components/ScoreBar/`（分数进度条 — 2026-07-14 从 CleanGameBoard 提取）

| 影响文档 | 说明 | 同步要点 |
|---------|------|---------|
| `04-ui/page-structure.md` | 消除模式组件结构 | 分数进度条（五段渐变色+脉冲/过载/副业修饰）从 CleanGameBoard 内联提取为独立组件；Props 变更时同步 |
| `04-ui/component-spec.md` | 分数进度条规格 | 组件 Props（currentScore/targetScore/scoreBarPulse/scoreBarOverload/isOverTime）/渐变阈值变更时同步 |

### 4.17.9 `packages/client/src/components/RelicBar/`（摸鱼神器栏 — 2026-07-14 从 CleanGameBoard 提取）
⚠️ 2026-07-17: 脉冲动画升级——单次弹跳(0.4s) → 级联错开双弹跳(0.65s, 间隔120ms)，多个神器依次脉冲

| 影响文档 | 说明 | 同步要点 |
|---------|------|---------|
| `04-ui/page-structure.md` | 消除模式组件结构 | 摸鱼神器栏（5槽位+图标）从 CleanGameBoard 内联提取为独立组件；Props 变更时同步 |
| `04-ui/component-spec.md` | 摸鱼神器栏规格 | 组件 Props（relics/onRelicClick/activeRelics）/空槽位渲染逻辑变更时同步。2026-07-17: `activeRelics` 改为由 RelicBar 内部级联错开，CSS 脉冲改为双弹跳 0.65s |

### 4.17.10 `packages/client/src/components/RelicToast/`（摸鱼神器效果飘字 — 2026-07-15 新增）

| 影响文档 | 说明 | 同步要点 |
|---------|------|---------|
| `04-ui/page-structure.md` | 消除模式组件结构 | 飘字组件位于 CleanGameBoard -> RelicToast；Props 变更时同步 |
| `04-ui/component-spec.md` | 飘字组件规格 | RelicToastData 接口变更时同步 |

### 4.17.11 `packages/client/src/components/ChallengePoolPanel/`（挑战池面板 — 2026-07-15 新增，2026-07-16 UI 美化）

| 影响文档 | 说明 | 同步要点 |
|---------|------|---------|
| `04-ui/page-structure.md` | 首页交互 — 挑战池弹窗 | 弹窗标题改为"如果能重来 我想做李白"；面板内部不再重复显示标题；每项展示头像·持有者名 + 🏆高分 + 🚩关卡 + 🎂年龄（🕐时间已移除）；四项 stat 等分宽度 |
| `04-ui/page-structure.md` | 入场动画 | 挑战列表项有 fade-up 延迟入场动画（`animationDelay: idx × 0.06s`） |
| `05-data/database-schema.md` | `clean_challenges` + `clean_challenge_history` 表 | ChallengeDB / ChallengeHistoryDB 接口变更时**必须同步** |

### 4.17.12 `packages/client/src/components/HealthBar/`（健康值条 — 含副业疲劳 overlay）

| 影响文档 | 说明 | 同步要点 |
|---------|------|---------|
| `04-ui/component-spec.md` | 健康值条规格 | 健康值渲染/疲劳箭头标记/低健康变色逻辑变更时同步 |
| — | 副业期间疲劳叠加显示 | `showFatigue`/`fatiguePct` prop，疲劳条颜色分段阈值变更时同步 |

### 4.17.13 `packages/client/src/components/TipBar/`（底部提示条 — 2026-07-16 新增）
⚠️ 2026-07-17: tips 从 14 条扩充至 23 条，新增附魔机制专项 tips（金色/红黑/蓝+彩虹）；全部文案调皮化改造为猫娘口语风格

| 影响文档 | 说明 | 同步要点 |
|---------|------|---------|
| `04-ui/component-spec.md` | 提示条组件规格 | 提示文案/显示逻辑变更时同步 |

### 4.17.14 `packages/client/src/components/TutorialIntroOverlay/`（新手引导覆盖层 — 2026-07-16 新增）

| 影响文档 | 说明 | 同步要点 |
|---------|------|---------|
| `04-ui/component-spec.md` | 新手引导覆盖层规格 | 引导步骤/文案/交互逻辑变更时同步 |

### 4.18 `packages/client/src/pages/index/`（首页 UI 特效 — 2026-07-10 新增）
⚠️ 2026-07-14: 新增存档检测 `checkSave()`/`handleLoadSave()`/`handleRejectSave()` + 存档恢复弹窗 UI
⚠️ 2026-07-15: 存档检测改为按钮驱动，新增「💾 继续游戏」按钮 + 两按钮行布局；移除自动检测
⚠️ 2026-07-15: 猫展示补充定位标签（archetype）+ 核心机制行（keyMechanics）+ 胜率（getWinRate）
⚠️ 2026-07-15: 版本更新面板——`poker-updating` 检测移至构造函数（消除首次渲染闪屏），新增最短展示时长 1.2s，新增"可能需要 30 秒左右"提示文案
⚠️ 2026-07-15: 在线状态从 hero 栏移除；挑战池从底部内联面板改为左上角按钮 + overlay 居中弹窗（`challenge-pool-overlay` + `challenge-pool-modal`），点击遮罩层关闭
⚠️ 2026-07-16: 挑战池弹窗 UI 美化——标题改为"如果能重来 我想做李白"并居中；面板内部重复标题移除；🕐时间信息删除；四项 stat（头像·名/🏆/🚩/🎂）改为 flex:1 等分宽度；卡片 fade-up 延迟入场动画；骨架 shimmer 效果；字号全部改用 CSS 变量

| 影响文档 | 说明 | 同步要点 |
|---------|------|---------|
| `04-ui/component-spec.md` | 首页组件 — 动效汇总 | catGlow/crownBounce/btnGlow/avatarFloat/bgDrift/personalityShimmer/rankGlow/rankIcon 共 8 组 CSS 关键帧 |
| `04-ui/design-guidelines.md` | UI 动画规范 | 新增首页动画特效参考
| `04-ui/page-structure.md` | 首页存档检测逻辑 | `checkSave()` 改为按钮驱动（`handleContinueGame`）；「继续游戏」按钮 + 两按钮行布局变更时同步；`load-save-overlay`/`load-save-card` 样式变更时同步 |
| `04-ui/page-structure.md` | 版本更新进度面板 | 2026-07-15: 新增 `updateStage`/`updateVisible` 状态 + `UPDATE_STAGES` 3 步进度面板（下载资源→连接服务器→载入数据）；`poker-updating` 在构造函数中检测（消除闪屏）；面板最短展示 1.2s；底部新增"可能需要 30 秒左右"提示 |
| `04-ui/page-structure.md` | 版本更新面板→UpdateBanner 覆盖修复 | 2026-07-15: `app.tsx` 中 `startVersionCheck` 的 `onUpdate` 回调增加了 `sessionStorage` 检测——刷新后版本检测器不再弹出 UpdateBanner 遮住底下的进度面板 |
| `04-ui/page-structure.md` | 猫信息展示改进 | 2026-07-15: 个性区显示定位标签+核心机制行+胜率——`PERSONALITIES` 新增 `archetype`/`keyMechanics` 字段，`getWinRate()` 方法 |

### 4.19 `packages/client/src/i18n/`（国际化系统 — 新增 2026-07-13）

| 影响文档 | 说明 | 同步要点 |
|---------|------|---------|
| `06-development/i18n-design.md` | i18n 架构设计 | JSON 键结构/模板插值语法变更时同步；新增语言时更新 locales/ |
| **`04-ui/page-structure.md`** | 页面文案引用方式 | 新页面/组件使用 `useT()` hook 而非 `STRINGS` 常量；现有 `STRINGS` 作为兼容层保留 |

**核心文件:**
- `locales/zh-CN.json` — 主语言文案（source of truth）
- `locales/en.json` — 英文翻译（同步 zh-CN 结构，逐步填值）
- `types.generated.ts` — 【自动生成】类型定义（由 `scripts/generate-i18n-types.ts` 从 zh-CN.json 生成）
- `context.tsx` — `I18nProvider` + `useT()` hook
- `index.ts` — 公共导出
- `strings.ts` — 兼容层（保留旧的 `STRINGS` 导出，内部使用新系统）

### 4.5 `packages/client/src/pages/training-result/`（训练结果页）

| 影响文档 | 说明 | 同步要点 |
|---------|------|---------|
| **`04-ui/page-structure.md`** | 页面结构与路由 | 页面路由 + store 映射 + 导航流 |
| `04-ui/component-spec.md` | 组件规格 | 结果页布局组件变更时同步 |

### 4.5.1 `packages/client/src/components/CatRecommendation/`（新增组件）

| 影响文档 | 说明 | 同步要点 |
|---------|------|---------|
| **`04-ui/component-spec.md`** | 组件规格 | CatRecommendation props/状态/动画变更时**必须同步** |
| `03-protocol/message-types.md` | 猫推荐协议 | 组件展示的 payload 字段变更时同步 |

### 4.5.2 `packages/client/src/components/RankingsPanel/`（排行榜面板）

| 影响文档 | 说明 | 同步要点 |
|---------|------|---------|
| `04-ui/page-structure.md` | 首页 store 映射 | `showRankings`/`rankingsLoading`/`rankingsPage`/`rankingsTotal`/`rankingsPageSize` 字段变更时同步 |
| `04-ui/component-spec.md` | 组件规格 | `RankingsPanel` props/布局/交互方式变更时同步 |


### 4.5.3 `packages/client/src/pages/login/`（登录页 — 已实现）

| 影响文档 | 说明 | 同步要点 |
|---------|------|---------|
| `04-ui/page-structure.md` | 页面路由 | 登录页 UI/交互变更时同步 |
| `04-ui/cross-platform.md` | 跨端认证差异 | H5/小程序登录体验差异变更时同步 |
| `04-ui/design-guidelines.md` | 动画清单 §13.2 | 新增 bgDrift/particle-rise/particle-drift 动画 |

---

## 五、部署与运维 (`deploy/`)

### 5.1 `deploy/nginx.conf`

| 影响文档 | 说明 | 同步要点 |
|---------|------|---------|
| **`08-ops/deployment.md`** | nginx 配置 | 代理规则变更时**必须同步** |
| **`08-ops/deployment.md`** | 静态文件 404 保护 | `location ~* \.(js|css|png|...)$ { try_files $uri =404; }` — 2026-07-13 新增，必须在 SPA 路由之前 |
| **`08-ops/deployment.md`** | version.json 无缓存 | `location = /version.json { add_header Cache-Control "no-cache, ..."; }` — 2026-07-14 新增，用于版本检测 |
| **`08-ops/deployment.md`** | 管理后台 /admin/ | 新增 `location /admin/ { auth_basic ... }` — 2026-07-16 新增，与 /debug/ 共享 htpasswd |

### 5.2 `deploy/setup.sh`

| 影响文档 | 说明 | 同步要点 |
|---------|------|---------|
| **`08-ops/deployment.md`** | 部署流程 | 部署步骤变更时同步 |
| **`DEPLOY.md`** | 部署指南 | 同步更新 |

### 5.3 `deploy/server.env.example`

| 影响文档 | 说明 | 同步要点 |
|---------|------|---------|
| `08-ops/deployment.md` | 环境变量配置 | 新增/删除环境变量时同步 |

---

## 六、测试

### 6.1 `packages/server/src/**/*.test.ts`

| 影响文档 | 说明 | 同步要点 |
|---------|------|---------|
| `06-testing/testing-strategy.md` | 测试策略 | 新增/修改测试模块时同步覆盖范围 |

### 6.2 `packages/server/src/smoke-test.ts`（冒烟测试脚本）

| 影响文档 | 说明 | 同步要点 |
|---------|------|---------|
| **`06-testing/smoke-test.md`** | 冒烟测试架构文档 | 测试层级/运行方式/已知陷阱变更时**必须同步** |
| **`.claude/skills/smoke-test/SKILL.md`** | Skill 触发定义 | 模式判断/执行命令变更时**必须同步** |
| `08-ops/deployment.md` | 部署后验证流程 | 远程模式 URL/IP 变更时同步 |
| `03-protocol/message-types.md` | WS 消息协议 | 测试覆盖的消息类型变更时同步 |
| `06-testing/testing-strategy.md` | 测试策略 | 三层验证体系变更时同步覆盖范围 |

---

## 七、配置文件

### 7.1 `package.json`（根 + workspace）

| 影响文档 | 说明 | 同步要点 |
|---------|------|---------|
| `01-architecture/project-structure.md` | 项目结构 | npm scripts / dependencies 变更时同步 |

### 7.2 `CONTEXT.md`（共享词汇表 — 新增 2026-07-09）

| 影响文档 | 说明 | 同步要点 |
|---------|------|---------|
| `01-architecture/terminology.md` | 术语表 — 共享词汇表的超集 | 新增术语时先查 terminology.md 再决定是否加入 CONTEXT.md |
| `.claude/skills/implement-feature/SKILL.md` | Phase 0 追问引擎 | 实施新增词汇后同步更新 |

### 7.3 `.claude/skills/which-skill/SKILL.md`（技能路由器 — 新增 2026-07-09）

| 影响文档 | 说明 | 同步要点 |
|---------|------|---------|
| `CLAUDE.md` | §需求→Skill 速查表 | 新增/修改技能时，CLAUDE.md 速查表和 which-skill 需同步更新 |

### 7.4 `.claude/skills/tdd/SKILL.md`（TDD 工作流 — 新增 2026-07-09）

| 影响文档 | 说明 | 同步要点 |
|---------|------|---------|
| `.claude/rules/06-testing.md` | 测试策略 | TDD 原则变更时同步 |
| ~~`packages/server/src/game/*.test.ts`~~ | ~~测试文件（匹配模式已删除）~~ | — |

### 7.5 `.claude/skills/handoff/SKILL.md`（会话交接 — 新增 2026-07-09）

| 影响文档 | 说明 | 同步要点 |
|---------|------|---------|
| `.claude/handoff-latest.md` | 生成的交接文档（运行时产生） | 交接格式变更时同步 |

### 7.6 `.claude/adr/`（架构决策记录 — 新增 2026-07-09）

| 影响文档 | 说明 | 同步要点 |
|---------|------|---------|
| `docs/DOCUMENT_MAP.md` | 本映射表 | ADR 涉及代码变更时，需同步 DOCUMENT_MAP.md 映射 |
| `.claude/skills/implement-feature/SKILL.md` | Phase 2 ADR 检查 | ADR 创建流程变更时同步 |

### 7.7 `.claude/skills/caveman/SKILL.md`（压缩沟通模式 — 新增 2026-07-09）

| 影响文档 | 说明 | 同步要点 |
|---------|------|---------|
| 无独立文档 | 属辅助工具型 skill | 领域缩写规则变更时需同步 |

### 7.8 `.claude/commands/prd.md` + `issues.md`（PRD/Issue 生成 — 新增 2026-07-09）

| 影响文档 | 说明 | 同步要点 |
|---------|------|---------|
| `.claude/skills/implement-feature/SKILL.md` | §2 task_plan.md 模板 | 命令接口变更时同步 |

### 7.9 `docs/skills-index.md`（技能全景索引 — 新增 2026-07-09）

| 影响文档 | 说明 | 同步要点 |
|---------|------|---------|
| `CLAUDE.md` | §需求→Skill 速查表 | 新增/修改技能时两边同步 |
| `.claude/skills/which-skill/SKILL.md` | 技能路由器 | 映射关系变更时同步 |

### 7.10 `packages/server/package.json` — test 脚本

| 影响文档 | 说明 | 同步要点 |
|---------|------|---------|
| `.claude/rules/06-testing.md` | 运行测试 | `npm test` / `tsx --test` 命令变更时同步 |
| `.claude/skills/tdd/SKILL.md` | TDD 工作流 | §3 项目特色—默认测试命令变更时同步 |

### ~~7.11 `packages/server/src/game/arranger.test.ts`~~（~~排墩测试 — 已随匹配模式删除~~）

### 7.12 `packages/server/.env`

| 影响文档 | 说明 | 同步要点 |
|---------|------|---------|
| `08-ops/deployment.md` | 部署指南 — LLM 配置 | LLM_API_URL/KEY/MODEL 变更时同步 |
| `packages/server/.env.example` | 环境变量模板 | 同步更新示例模板 |

### 7.13 `.claude/skills/review-plan/SKILL.md`（方案审阅 — 框架+项目特色 2026-07-13）

| 影响文档 | 说明 | 同步要点 |
|---------|------|---------|
| `CLAUDE.md` | §需求→Skill 速查表 | 技能名/用途变更时同步 |
| `docs/skills-index.md` | 技能全景索引 | 分类/描述变更时同步 |
| `.claude/skills/which-skill/SKILL.md` | 技能导航 | 映射规则变更时同步 |

**备注：** §1-§4 为框架（审阅流程/报告格式/通用检查），§5 为项目特色（PokerCat 类型安全/消除模式/LLM 安全等）。迁移到其他项目时替换 §5 即可。

### 7.14 `.claude/skills/code-review/SKILL.md`（代码审查 — 框架+项目特色 2026-07-13）

| 影响文档 | 说明 | 同步要点 |
|---------|------|---------|
| `CLAUDE.md` | §需求→Skill 速查表 / §Code Review 检查项 | 技能名/检查项变更时同步 |
| `docs/skills-index.md` | 技能全景索引 | 分类/描述变更时同步 |
| `.claude/skills/which-skill/SKILL.md` | 技能导航 | 映射规则变更时同步 |
| `.claude/skills/implement-feature/SKILL.md` | Phase 5 Review 调用 | 审查流程变更时同步 |

**备注：** §1-§3 为框架（双 Agent 流程/报告格式/通用规范），§4 为项目特色（TS 类型安全/Monorepo/Taro 适配/WS 协议等）。

### 7.15 `.claude/skills/implement-feature/SKILL.md`（功能开发 — 框架+项目特色 2026-07-13）

| 影响文档 | 说明 | 同步要点 |
|---------|------|---------|
| `CLAUDE.md` | §需求→Skill 速查表 | 技能名/用途变更时同步 |
| `docs/skills-index.md` | 技能全景索引 | 分类/描述变更时同步 |
| `.claude/skills/which-skill/SKILL.md` | 技能导航 | 映射规则变更时同步 |
| `.claude/skills/code-review/SKILL.md` | Phase 5 调用 code-review | 审查流程变更时同步 |
| `.claude/rules/01-monorepo.md` | 构建顺序 shared→server→client | 构建命令变更时同步 |
| `CONTEXT.md` | Phase 0 词汇检查 | 新增术语流程变更时同步 |
| `.claude/adr/` | Phase 2 ADR 检查 | ADR 创建流程变更时同步 |
| `.claude/commands/prd.md` | task_plan.md → PRD 可选出口 | 命令接口变更时同步 |

**备注：** §1-§3 为框架（5 阶段流程/报告格式/通用追问），§4-§5 为项目特色（构建顺序/类型规范/Monorepo 边界等）。

### 7.16 `.claude/skills/update-docs/SKILL.md`（文档同步 — 框架+项目特色 2026-07-13）

| 影响文档 | 说明 | 同步要点 |
|---------|------|---------|
| `docs/DOCUMENT_MAP.md`（本文件） | SSOT 文档映射 | 技能流程引用本文件作为映射表 |
| `CLAUDE.md` | §需求→Skill 速查表 | 技能名/用途变更时同步 |
| `.claude/skills/which-skill/SKILL.md` | 技能导航 | 映射规则变更时同步 |

**备注：** §1-§3 为框架（触发判断/核心原则/6 步流程），§4-§5 为项目特色（PokerCat 文档目录/同步场景表）。

### 7.17 `.claude/skills/smoke-test/SKILL.md`（冒烟测试 — 框架+项目特色 2026-07-13）

| 影响文档 | 说明 | 同步要点 |
|---------|------|---------|
| `packages/server/src/smoke-test.ts` | 冒烟测试脚本 | 执行命令变更时同步 |
| `06-testing/smoke-test.md` | 冒烟测试架构 | 三层验证体系变更时同步 |
| `CLAUDE.md` | §需求→Skill 速查表 | 技能用途变更时同步 |
| `.claude/skills/which-skill/SKILL.md` | 技能导航 | 映射规则变更时同步 |

**备注：** §1-§3 为框架（触发/模式判断/三层验证），§4 为项目特色（PokerCat 命令/测试账号）。

### 7.18 `.claude/skills/tdd/SKILL.md`（TDD 工作流 — 框架+项目特色 2026-07-13）

| 影响文档 | 说明 | 同步要点 |
|---------|------|---------|
| `.claude/rules/06-testing.md` | 测试策略 | TDD 原则变更时同步 |
| `packages/server/package.json` | test 脚本 | 默认测试命令变更时同步 |
| `.claude/hooks/tdd-guard.sh` | TDD 门禁 | 触发条件变更时同步 |
| `CLAUDE.md` | §需求→Skill 速查表 | 技能用途变更时同步 |

**备注：** §1-§2 为框架（原则/红-绿-重构循环），§3-§4 为项目特色（PokerCat 优先级模块/测试命令）。

### 7.19 `.claude/skills/changelog-generator/SKILL.md`（更新日志 — 框架+项目特色 2026-07-13）

| 影响文档 | 说明 | 同步要点 |
|---------|------|---------|
| `CLAUDE.md` | §需求→Skill 速查表 | 技能用途变更时同步 |
| `.claude/skills/which-skill/SKILL.md` | 技能导航 | 映射规则变更时同步 |

**备注：** §1-§3 为框架（触发条件/分类映射/工作流程），§4 为项目特色（PokerCat monorepo 标注/版本号规则）。

### 7.20 `.claude/skills/diagnose/SKILL.md`（诊断调试 — 通用 2026-07-13）

| 影响文档 | 说明 | 同步要点 |
|---------|------|---------|
| `.claude/rules/07-debugging.md` | 六步调试/已知故障 | 调试流程/故障模式变更时同步 |
| `CLAUDE.md` | §需求→Skill 速查表 | 技能用途变更时同步 |
| `.claude/skills/which-skill/SKILL.md` | 技能导航 | 映射规则变更时同步 |

**备注：** 通用 skill（来自全局 ~/.claude/skills/diagnose/），无项目特色内容。

### 7.21 `.claude/skills/web-page-analyze/SKILL.md`（网页分析 — 通用 2026-07-13）

| 影响文档 | 说明 | 同步要点 |
|---------|------|---------|
| `CLAUDE.md` | §需求→Skill 速查表 | 技能用途变更时同步 |
| `.claude/skills/which-skill/SKILL.md` | 技能导航 | 映射规则变更时同步 |

**备注：** 通用 skill（来自全局 ~/.claude/skills/web-page-analyze/），无项目特色内容。

### 7.22 `.claude/skills/local-dev/SKILL.md`（本地调试 — 项目特有）

| 影响文档 | 说明 | 同步要点 |
|---------|------|---------|
| `CLAUDE.md` | §需求→Skill 速查表 | 技能用途变更时同步 |
| `.claude/rules/07-debugging.md` | 调试指南 — 后端日志 | 启动命令/端口变更时同步 |

### 7.23 `.claude/skills/upload-code/SKILL.md`（上传代码 — 通用）

| 影响文档 | 说明 | 同步要点 |
|---------|------|---------|
| `CLAUDE.md` | §需求→Skill 速查表 | 技能用途变更时同步 |

### 7.24 `.claude/skills/deploy-aliyun/SKILL.md`（阿里云部署 — 项目特有）

| 影响文档 | 说明 | 同步要点 |
|---------|------|---------|
| `08-ops/deployment.md` | 部署流程 | 部署步骤/服务器配置变更时同步 |
| `deploy/nginx.conf` | nginx 配置 | 部署配置变更时同步 |
| `deploy/setup.sh` | 部署脚本 | 部署流程变更时同步 |
| `CLAUDE.md` | §需求→Skill 速查表 | 技能用途变更时同步 |

### 7.25 `.claude/skills/seed-data/SKILL.md` + `data-sync/SKILL.md`（数据工具 — 项目特有）

| 影响文档 | 说明 | 同步要点 |
|---------|------|---------|
| `CLAUDE.md` | §需求→Skill 速查表 | 技能用途变更时同步 |

### 7.26 `.claude/skills/neat-freak/SKILL.md` + `handoff/SKILL.md` + `caveman/SKILL.md`（辅助工具 — 通用）

| 影响文档 | 说明 | 同步要点 |
|---------|------|---------|
| `CLAUDE.md` | §需求→Skill 速查表 | 技能用途变更时同步 |

### 7.27 `.gitignore`（项目 git 忽略规则）

| 影响文档 | 说明 | 同步要点 |
|---------|------|---------|
| `docs/SETUP_MACHINE.md` | 新机初始化指南 | `settings.local.json` 已从 gitignore 移除（git 跟踪），换机 `git pull` 后权限免确认模式自动生效 |

### 7.28 `.claude/memory/`（项目记忆 — 2026-07-15 合并用户记忆）

| 影响文档 | 说明 | 同步要点 |
|---------|------|---------|
| `CLAUDE.md` | §项目记忆 | 新增/删除记忆文件时同步更新 `.claude/memory/MEMORY.md` 索引 |
| `docs/SETUP_MACHINE.md` | 新机初始化指南 | 24 条用户记忆已合并到 `.claude/memory/`，换机 `git pull` 后自动加载 |

### 8.1 `packages/shared/src/types/game.ts` + `packages/server/src/cat/`

| 影响文档 | 说明 | 同步要点 |
|---------|------|---------|
| **`09-training/cat-api.md`** | 猫 API | 所有策略/决策接口变更时**必须同步** |
| **`09-training/training-protocol.md`** | 训练协议 | 训练数据格式变更时同步 |

---

## 附：快速查找表（按文档→代码反向索引）

| 文档 | 主要依赖代码 |
|------|------------|
| `01-architecture/project-structure.md` | 所有 `package.json`、`tsconfig.json` |
| `01-architecture/terminology.md` | 全部代码和文档（术语一致性约束） |
| `02-gameplay/card-system.md` | `packages/shared/src/types/card.ts`、`packages/server/src/game/deck.ts` |
| `02-gameplay/game-engine.md` | ~~`packages/server/src/game/bijii-engine.ts`~~、~~`arranger.ts`~~（均已删除） |
| `02-gameplay/hand-evaluator.md` | ~~`packages/server/src/game/hand3.ts`~~（已删除）、`packages/shared/src/types/card.ts` |
| `03-protocol/message-types.md` | `packages/shared/src/types/protocol.ts`、`server/src/socket/handler.ts`、`client/src/services/socket.ts` |
| `03-protocol/room-protocol.md` | ⛔ 已废弃 |
| `04-ui/page-structure.md` | `packages/client/src/pages/`、`stores/` |
| `04-ui/component-spec.md` | `packages/client/src/pages/`（内联组件） |
| `04-ui/design-guidelines.md` | `packages/client/src/app.scss`（CSS 变量/阴影）、`packages/client/config/index.ts`、各组件 `*.scss`（surface 组件 hairline shadow 应用） |
| `04-ui/cross-platform.md` | `packages/client/src/app.tsx`、`services/socket.ts`、`config/index.ts` |
| `04-ui/cross-platform.md`（认证方案） | `packages/server/src/socket/handler.ts`、`packages/server/src/db/index.ts` |
| `packages/client/src/pages/training-result/` | `04-ui/page-structure.md`（路由 + store 映射） |
| ~~`packages/client/src/components/RadarChart/`~~ | ~~已删除~~ |
| `packages/client/src/index.html` | `04-ui/cross-platform.md`、`04-ui/design-guidelines.md`、`.claude/rules/03-mobile.md` |
| `05-data/game-constants.md` | `packages/shared/src/constants/index.ts` |
| `05-data/image-assets.md` | `packages/client/src/pages/game/bg-assets.ts`、`assets/images/cats/bg/` |
| `05-data/player-data.md` | `packages/shared/src/types/player.ts`、`server/src/db/index.ts` |
| `05-data/database-schema.md` | `packages/server/src/db/index.ts`、SQLite `pokercat.db`（完整表结构/索引/迁移） |
| `06-testing/testing-strategy.md` | `packages/server/src/**/*.test.ts`、`packages/server/src/smoke-test.ts` |
| `packages/server/src/smoke-test.ts` | `06-testing/smoke-test.md`、`06-testing/testing-strategy.md`、`08-ops/deployment.md`、`.claude/skills/smoke-test/SKILL.md` |
| `06-testing/debug-scenarios.md` | `packages/server/src/llm/debug-logger.ts`、`debug-view.ts`、`server/src/index.ts`（debug 路由）、`server/src/socket/handler.ts`（pendingGenerations）、`server/src/llm/gateway.ts`、`server/src/llm/service.ts`、`server/src/lib/timing-log.ts`、`training/suggestion-generator.ts` |
| `08-ops/deployment.md` | `deploy/nginx.conf`、`deploy/setup.sh`、`.env`、`packages/server/src/index.ts`（debug 路由） |
| `08-ops/cicd.md` | `.github/workflows/` |
| `packages/server/src/lib/logger.ts` | `08-ops/logging.md`（服务端日志 API + HTTP 日志）、`08-ops/deployment.md` |
| `packages/server/src/lib/timing-log.ts` | `08-ops/logging.md`（性能计时）、`06-testing/debug-scenarios.md` |
| `packages/shared/src/types/logger.ts` | `08-ops/logging.md`（ErrorCode 枚举 + 日志类型）、`03-protocol/message-types.md`（CLIENT_LOG） |
| `packages/client/src/lib/logger.ts` | `08-ops/logging.md`（客户端日志 API + 错误上报） |
| `packages/client/src/components/ErrorBoundary/` | `08-ops/logging.md`（错误边界） |
| `packages/client/src/components/LottieAnimation/` | `05-ui/design-system.md`（§13.3 Lottie 动画） |
| `packages/client/src/components/CatAvatar/` | `04-ui/component-spec.md`（CatAvatar 组件）、`05-ui/design-system.md`（§10.4/§13.3） |
| `packages/client/src/components/GameHeader/` | `04-ui/component-spec.md`、`04-ui/page-structure.md`（消除模式组件结构） |
| `packages/client/src/components/OvertimeModal/` | `04-ui/component-spec.md`、`04-ui/page-structure.md`（消除模式组件结构） |
| `packages/client/src/components/OvertimeHud/` | `04-ui/component-spec.md`、`04-ui/page-structure.md`（消除模式组件结构） |
| `packages/client/src/components/ScoreBar/` | `04-ui/component-spec.md`、`04-ui/page-structure.md`（消除模式组件结构） |
| `packages/client/src/components/RelicBar/` | `04-ui/component-spec.md`、`04-ui/page-structure.md`（消除模式组件结构） |
| `packages/client/src/services/audio.ts` | `05-ui/design-system.md`（§13.5 音效方案）、`05-data/audio-assets.md` |
| `scripts/log-query.ts` | `08-ops/logging.md`（CLI 日志查询） |
| `packages/server/src/arrange/debug-arrange.ts` | `06-testing/debug-scenarios.md`（场景 8 — 摆排调试面板） |
| ~~`packages/server/src/game/hand3.test.ts`~~ | ~~新 TDD 测试 — hand3（21条曳光弹，已删除）~~ |
| ~~`packages/server/src/game/arranger.test.ts`~~ | ~~新 TDD 测试 — arranger（6条曳光弹，已删除）~~ |
| `packages/server/src/arrange/debug-arrange.html` | `06-testing/debug-scenarios.md`（场景 8 — 摆排调试面板） |
| `.claude/rules/07-debugging.md` | `06-testing/debug-scenarios.md`（场景 8） |
| `09-training/README.md` | `packages/server/src/cat/`、`data/`、`training/` |
| `09-training/broadcast-prompt.md` | `packages/server/src/cat/broadcast-generator.ts`（过关广播文案——LLM 提示词） |
| `09-training/gameover-prompt.md` | `packages/server/src/cat/gameover-generator.ts`（失败/燃尽文案——LLM 提示词，新增 2026-07-14） |
| `09-training/deepseek-api-reference.md` | `packages/server/src/llm/config.ts`、`packages/server/src/llm/service.ts`（统一入口）、`packages/server/src/llm/gateway.ts`、`packages/server/src/training/suggestion-generator.ts`、`packages/server/src/cat/llm-reason-generator.ts`、`packages/server/src/cat/round-commentator.ts` |
| `09-training/game-rules.md` | `packages/shared/src/constants/`、`packages/server/src/llm/gateway.ts`（作为 system prompt 上下文） |
| `09-training/cat-api.md` | `packages/shared/src/types/game.ts`、`server/src/cat/`、`packages/server/src/llm/gateway.ts`（作为 system prompt 上下文） |
| `09-training/training-protocol.md` | `packages/server/src/data/`、`llm/`、`training/`、`server/src/socket/handler.ts`（gameLog 构建） |
| `09-training/training-protocol.md`（建议生成） | `packages/server/src/training/suggestion-generator.ts`、`suggestion-cache.ts` |
| ~~`09-training/training-protocol.md`（赛后复盘）~~ | ~~`packages/server/src/game/game-reviewer.ts`~~（已删除）、`packages/shared/src/types/protocol.ts`（GameReviewData） |
| ~~`scripts/simulate-tianji.ts`~~ | ~~`09-training/training-protocol.md`（田忌赛马检测模拟测试，脚本已删除）~~ |
| `scripts/simulate-training.ts` | `09-training/training-protocol.md`（训练输入输出模拟测试） |
| ~~`scripts/skill-evaluator.ts`~~ | ~~`05-data/game-constants.md`（AI 段位技能强度模拟，脚本已删除）~~ |
| `03-protocol/message-types.md`（GET_TRAINING_SUGGESTIONS） | `packages/shared/src/types/protocol.ts`、`server/src/socket/handler.ts`、`client/src/services/socket.ts` |
| ~~`03-protocol/message-types.md`（SimulationStats）~~ | ~~`packages/shared/src/types/protocol.ts`、`packages/server/src/game/simulator.ts`（匹配模式已删除）~~ |
| ~~`09-training/training-protocol.md`（模拟测试）~~ | ~~`packages/server/src/game/simulator.ts`、`server/src/socket/handler.ts`（匹配模式已删除）~~ |
| `docs/02-gameplay/clean-mode.md` | `packages/client/src/game/clean-controller.ts`、`pages/clean-game/`、`components/CleanGrid/`、`components/CleanScorePanel/` |
| `.claude/skills/review-plan/SKILL.md` | `CLAUDE.md`、`docs/skills-index.md`、`.claude/skills/which-skill/SKILL.md` |
| `.claude/skills/code-review/SKILL.md` | `CLAUDE.md`、`docs/skills-index.md`、`.claude/skills/which-skill/SKILL.md`、`.claude/skills/implement-feature/SKILL.md` |
| `.claude/skills/implement-feature/SKILL.md` | `CLAUDE.md`、`docs/skills-index.md`、`.claude/skills/which-skill/SKILL.md`、`.claude/rules/01-monorepo.md`、`CONTEXT.md`、`.claude/adr/` |
| `.claude/skills/update-docs/SKILL.md` | `docs/DOCUMENT_MAP.md`、`CLAUDE.md` |
| `.claude/skills/smoke-test/SKILL.md` | `packages/server/src/smoke-test.ts`、`06-testing/smoke-test.md`、`CLAUDE.md` |
| `.claude/skills/tdd/SKILL.md` | `.claude/rules/06-testing.md`、`packages/server/package.json`、`.claude/hooks/tdd-guard.sh` |
| `.claude/skills/diagnose/SKILL.md` | `.claude/rules/07-debugging.md`、`CLAUDE.md` |
| `.claude/skills/web-page-analyze/SKILL.md` | `CLAUDE.md` |
| `.claude/skills/local-dev/SKILL.md` | `CLAUDE.md`、`.claude/rules/07-debugging.md` |
| `.claude/skills/deploy-aliyun/SKILL.md` | `08-ops/deployment.md`、`deploy/nginx.conf`、`deploy/setup.sh`、`CLAUDE.md` |
| `docs/02-gameplay/clean-mode-roguelike.md` | **消除模式 Roguelike 设计方案** — 风格选择/摸鱼神器/变体标签/事件/荣誉墙。暂未实现，方案阶段。摸鱼神器系统详见 `docs/superpowers/specs/2026-07-13-clean-mode-relics-design.md` |
| `packages/client/src/pages/clean-game/` | `04-ui/page-structure.md`（路由 + 状态映射）、`02-gameplay/clean-mode.md` |
| `packages/client/src/components/CleanGrid/` | `04-ui/component-spec.md`（CleanGrid 组件规格） |
| `packages/client/src/components/CleanCardImage/` | `04-ui/component-spec.md`（CleanCardImage 组件规格） |
| `packages/client/src/components/CleanScorePanel/` | `04-ui/component-spec.md`（CleanScorePanel 组件规格） |
| `packages/client/src/game/clean-controller.ts` | `02-gameplay/clean-mode.md`（消除模式核心逻辑/Boss技能/多因素rollBoss） |
| `packages/client/src/game/clean-enchant.ts` | `02-gameplay/clean-mode.md`（附魔牌系统：6 种类型 + 连锁 + 辉光亮度补偿 + RAINBOW 不自生）/ `04-ui/component-spec.md`（CleanGrid/CleanGameBoard props 多张制 + 附魔补充机制） |
| `packages/client/src/game/event-data.ts` | `02-gameplay/clean-mode-roguelike.md`（30 事件池替代挑战卡） |
| `packages/client/src/game/clean-deck.ts` | `02-gameplay/clean-mode.md`（消除模式牌组管理） |
| `packages/client/src/components/CleanGameBoard.tsx` | `04-ui/component-spec.md`（CleanGameBoard 组件） |
| `packages/client/src/components/CleanResultPanel/` | `04-ui/component-spec.md`（CleanResultPanel 结果弹窗） |
| `packages/client/src/pages/clean-game/clean-helpers.ts` | `02-gameplay/clean-mode.md`（消除模式帮助函数） |
| `packages/client/src/game/clean-game-methods.ts` | `04-ui/component-spec.md`（分数滚动/进度条过载） |
| `packages/client/src/pages/clean-game/clean-animation.ts` | `04-ui/component-spec.md`（附魔飞行动画） |
| `packages/client/src/pages/leaderboard/` | `04-ui/page-structure.md`（路由+状态映射）、`05-data/database-schema.md`（clean_retirements 表） |
| `packages/server/src/db/clean-db.ts`（clean_retirements 表+查询） | `05-data/database-schema.md`（退休记录表结构） |
| ~~`09-training/training-design-v2.md`（五维成长体系）~~ | ~~已删除（五维系统已移除）~~ |
| `DEPLOY.md` | `deploy/` 目录全部文件 |
| `docs/SETUP_MACHINE.md` | `.claude/settings.local.json`（权限白名单）、`.claude/memory/`（项目记忆 MEMORY.md）、`~/.claude/settings.json` 模板、`.gitignore` |

---

## 变更记录

| 日期 | 变更 |
|------|------|
| 2026-07-17 | ✨ **Boss 触发动效系统**: 12 个触发点分 penalty(红)/restriction(金) 双色；`triggerBossEffect()` 方法 + `bossTriggerType` 状态 + GameHeader CSS动画；`clean-mode.md` 新增 §7.5 Boss 触发动效；`component-spec.md` CleanGameBoard 注解更新 → DOCUMENT_MAP.md §4.10 新增映射行 |
| 2026-06-29 | ✨ **术语统一: 前墩/后墩 → 头墩/尾墩**: 全仓库 15 个代码文件 + 15 个文档统一替换；`terminology.md` 更新头墩/尾墩定义（3张/3张）；`game-rules.md` `cat-api.md` `training-design-v2.md` 等全部训练文档同步 |
| 2026-06-29 | ✨ **五维雷达图系统**: `game.ts` 新增 `CatDimensions` + `INITIAL_DIMENSIONS`；`cat-manager.ts` 新增 `updateDimensions()`；`db/index.ts` 新增 `dimensions` 列 + `updateDimensions()`；`RadarChart/` CSS 五边形组件（首页展示）；`training-design-v2.md` 新增 §2.4 五维数值实现 → DOCUMENT_MAP.md §1.2/§3.3/§3.7/§4.5 映射更新 |
| 2026-06-28 | 🔧 **LLM 全线 DeepSeek + debug 面板部署**: `config.ts` 默认模型 gpt-4o-mini→deepseek-chat；build script 自动拷贝 debug-view.html；`.env.example` DeepSeek 配置模板完善；nginx 加入 `/debug/` basic auth；`deployment.md` 架构图/部署流程/LLM_API_URL 同步；`deepseek-api-reference.md` LLM_MODEL 默认值修正 → DOCUMENT_MAP.md §5.1/§7.2 同步 |
| 2026-06-28 | 🧪 **冒烟测试 E2E 重排**: E2E 浏览器登录移至 L3 后避免 WS 会话碰撞 + 新增 `smoke-test.md` 冒烟测试架构文档 → DOCUMENT_MAP.md §6.2 映射更新；`testing-strategy.md` 重写为四层体系 |
| 2026-06-28 | 🔧 **H5 登录超时修复**: socket.ts WS URL 解析改为优先 `TARO_APP_WS_URL`（dev 直连后端 3001，绕过 webpack-dev-server HMR 占用 /ws） → `cross-platform.md` 新增 WS 连接策略节 + DOCUMENT_MAP.md §4.1 映射更新 |
| 2026-06-28 | 🔧 **离线单人模式清理**: handler.ts ROUND_CONTINUE 移除超时 + PLAYER_READY 去 hardcode + 匹配 Bot 补位 + 死代码清理 → `message-types.md` 同步更新 |
| 2026-06-27 | 📦 **三墩独立结算规则**: ~~`bijii-comparator.ts`~~ 重写——从"积分制(每墩赢对手+1分)→总排名→一次罐头结算"改为"三墩独立排名→每墩罐头结算(+6/-1/-2/-3)→三墩相加=回合总罐头"；~~`game-engine.md`~~ 比牌规则节重写 + 回合流程同步更新；~~`game/index.ts`~~ 导出类型替换（TierMatchup→TierRankingEntry）（以上文件均已随匹配模式删除） |
| 2026-06-27 | 📦 **LLM 调用统一抽象**: `llm/service.ts` + `config.ts` 新增——统一 fetch/重试/超时/日志 + 按 source 默认参数；`timing-log.ts` 新增——LLM 耗时统计；5 个调用方迁移（gateway/reason-generator/round-commentator/suggestion-generator）；debug-logger `source` 扩展 `reason`/`commentary` → DOCUMENT_MAP.md §3.4/§3.5 映射更新 |
| 2026-06-26 | ✨ **多猫管理**: CatBrief/CatStatus 类型 → `game.ts`；MAX_CATS_PER_PLAYER → `constants.ts`；GET_CATS/CATS_LIST/SET_ACTIVE_CAT/ACTIVE_CAT_CHANGED 消息 → `protocol.ts`；CatManager 内存状态管理（idle/matching/in_game/training）+ 玩家级并发锁；CatDB.getAllByOwner() 解除 LIMIT 1；players 表 active_cat_id 字段；首页猫切换栏 + 收养入口；match/train 并发检查 → DOCUMENT_MAP.md 新增映射 + `page-structure.md` `message-types.md` `player-data.md` `game-constants.md` 同步更新 |
| 2026-06-26 | ✨ **猫头像性格固定映射**: 头像从按领养顺序索引改为按 `personality` 映射 → `component-spec.md` 更新 PersonalitySelector 说明；`page-structure.md` 性格过滤+进度提示；`player-data.md` 性格唯一性+UNIQUE 索引；`game-constants.md` 性格唯一说明 |
| 2026-06-28 | 🔍 **WS 诊断日志升级 + 文档补充**: `ws.ts` 入站消息 `debug`→`info`（生产可见）→ `DOCUMENT_MAP.md` 3.1 节；`deployment.md` 监控节新增 WS/LLM 日志文件位置与说明；`debug-scenarios.md` 新增场景 7（WebSocket 登录超时诊断） |
| 2026-06-26 | ✨ **训练后自动模拟测试**: `SimulationStats` 类型 + 进度 `simulating` → `message-types.md`；`simulator.ts` 新增 → `DOCUMENT_MAP.md` 2.6 节 + 反向索引；`gameStore.ts` 新增 `simulationResult` → `page-structure.md` 更新 store 映射；`training-protocol.md` 新增 3.9 节模拟测试 + 进度新增 simulating 步骤 |
| 2026-06-26 | ✨ **移除玩家级匹配锁**: `cat-manager.ts` 移除 `playerMatching`——多只猫可同时匹配/对局，互不干扰；`match/index.ts` catch 补 `finishMatch` 防状态泄漏；`socket.ts` 修复重连时序（先认证再发积压消息）+ 匹配错误自动返回首页 → `player-data.md` 并发控制节更新约束说明 |
| 2026-06-28 | 🧪 **冒烟测试**: `smoke-test.ts` 新增——三层验证（L1 连通性/L2 功能链路/L3 全链路 LLM）；Skill `smoke-test` 触发；支持 local/remote 双模式；`package.json` 新增 `smoke`/`smoke:remote` 脚本 → DOCUMENT_MAP.md 新增 §6.2 + 反向索引；CLAUDE.md 技能表新增 |
| 2026-06-25 | 创建初始版本 |
| 2026-06-25 | ✨ **实时训练进度**: TrainResultPayload 新增 status 进度值（7 阶段）；服务端 handler.ts 训练流程每步推送进度；客户端 store 新增 trainingProgress 字段；training 页替换假定时器为真实进度 + 计时器；page-structure 更新 store 映射 + 训练页描述；message-types 更新 status 类型；training-protocol 新增 3.7 节进度协议 |
| 2026-06-25 | 🔄 **全量更新为匹配版**: 删除旧引用；新增协议/引擎/匹配/数据库映射；更新反向索引表 |
| 2026-06-25 | ✨ **终局结算系统**: `FinalRanking` 类型 + `GameRecord.finalRankings` → `game-engine.md`；`GameResultPayload` 扩展 → `message-types.md`；`PLACEMENT_SCORES` 新增 → `game-constants.md` |
| 2026-06-25 | 🔐 **认证系统方案**: 新增 REGISTER/LOGIN/WX_LOGIN 消息 → `message-types.md`；players 表新增 username/password_hash/wx_openid → `player-data.md`；新增登录页路由 → `page-structure.md`；双轨认证策略 → `cross-platform.md`；新增认证代码映射 → `DOCUMENT_MAP.md` |
| 2026-06-26 | 📝 **文档修正**: message-types.md 补充缺失消息类型 + payload 字段；player-data.md 修复段位分公式 + 存储表字段；DOCUMENT_MAP.md 删除重复节 + 更新规划中标签；cross-platform.md 修正 WX_LOGIN 状态；TODO.md Phase 9 标记完成项 |
| 2026-06-25 | 🔧 **开发环境优化**: dev:server 改用 concurrently 并行 shared tsc --watch + server tsx watch（自动重启）；新增 dev:shared:watch 脚本 → `project-structure.md` 更新；packages/server/.env 作为本地配置 → `.env.example` 更新 |
| 2026-06-25 | ♻️ **训练协议优化**: `TrainCatPayload.gameId` 改为可选 → `message-types.md` 更新；`GAME_LOG` 新增 `catInfoMap` → `message-types.md` 更新；`TRAIN_RESULT` 补全 `diff`/`status` 字段 → `message-types.md` 更新 |
| 2026-06-25 | ✨ **AI 训练建议系统**: `protocol.ts` 新增 `GET_TRAINING_SUGGESTIONS`/`TRAINING_SUGGESTIONS` 消息 + `TrainingSuggestion` 类型 → `message-types.md` 需更新；`server/src/training/` 新增目录（`suggestion-cache.ts` + `suggestion-generator.ts`）→ `DOCUMENT_MAP.md` 新 3.8 节 + 反向索引；训练页 6 固定模板 → 3 条 AI 动态建议 |
| 2026-06-25 | ✨ **整局训练上下文**: `handleTrainFromRound` 聚合整局逐墩数据 → `page-structure.md` 更新导航流 & store 字段；`message-types.md` 补充 `focusRoundNumber` 整局模式说明；`training-protocol.md` 更新训练循环图 |
| 2026-06-26 | ✨ **全局训练建议**: `SuggestionGenerator.generateGameLevel()` 基于整局汇总生成 3 条综合建议；`protocol.ts` 中 `GetTrainingSuggestionsPayload.focusRoundNumber` 改为可选；`TrainingSuggestionsPayload` 支持无 roundNumber 模式；`message-types.md` 补齐 GET_TRAINING_SUGGESTIONS / TRAINING_SUGGESTIONS 协议文档；`training-protocol.md` 新增 3.8 节训练建议说明 |
| 2026-06-27 | ♻️ **LLM 调用统一抽象**: `llm/service.ts` + `llm/config.ts` 新增——统一 4 处 LLM 调用的 fetch/超时/重试/JSON 清理/日志；`debug-logger.ts` source 类型扩展含 reason/commentary；`DOCUMENT_MAP.md` 3.5 节新增 service.ts/config.ts 映射；`deepseek-api-reference.md` 调用架构更新为 4 source 统一入口 |
| 2026-06-26 | ✨ **回合结束总结**: handler.ts 新增 onRoundComplete 回调（engine.run 串联 round-commentator + ROUND_RESULT 推送 + 60s 等待确认）+ ROUND_CONTINUE handler；game 页新增回合结果弹窗 + 样式 → `message-types.md` 新增 ROUND_RESULT/ROUND_CONTINUE 协议 & flow；`DOCUMENT_MAP.md` 新增 3.3.3 round-commentator 映射 + 4.2 roundResult 字段 + 4.3 弹窗 UI；`TODO.md` 新增 R1-R6 已完成任务 |
| 2026-06-26 | ✨ **LLM 调试面板**: 新增 `debug-logger.ts`/`debug-view.ts/html` → `DOCUMENT_MAP.md` 3.5 节 + 反向索引；`index.ts` 新增 5 条 `/debug/` 路由 → 新增 3.9 节；`handler.ts` 新增 `pendingGenerations` 预生成去重 → `DOCUMENT_MAP.md` 3.2 节 + 反向索引；`debug-scenarios.md` 新增场景 6（LLM 调用调试） |
| 2026-06-26 | ♻️ **LLM 调试日志去重与 ID 持久化**: `debug-logger.ts` 新增 `resumeNextId()` + `readFromFile()` 按 ID 去重 → `debug-scenarios.md` 补充日志持久化机制；`.env` 补 `LLM_MODEL_TRAIN`/`LLM_MODEL_SUGGEST` → `.env.example` 已同步；`training/index.scss` 遮罩进度条溢出修复（纯视觉，不需文档同步） |
| 2026-06-26 | ✨ **猫头像素材**: 首页猫切换栏和主卡片的 🐱 emoji 替换为 5 张 `CatFaceIcon*.png` 素材；`config/index.ts` 新增 `cats/` copy pattern；`global.d.ts` 新增图片类型声明 |
| 2026-06-26 | ✨ **猫决策展示系统**: 新增 `llm-reason-generator.ts` / `player-intervention-recorder.ts` / `human-decision-wrapper.ts` → DOCUMENT_MAP.md 新增 3.3.1-3.3.3 节；CatRecommendation 组件 → 新增 4.4 节；`message-types.md` CAT_RECOMMENDATION/CAT_PLAYER_CHOICE/CAT_RECOMMENDATION_PROGRESS 协议；`training-protocol.md` 3.10/3.11 节干预数据+决策流程；`component-spec.md` CatRecommendation 组件规格；`page-structure.md` store 映射+导航流；`.env.example` LLM_MODEL_REASON；`deepseek-api-reference.md` 模型表+环境变量表；`TODO.md` 完整 Phase 3 |
| 2026-06-26 | 🎨 **三墩展示顺序约束**: UI 中三墩统一为 头墩→中墩→尾墩 顺序 → `design-guidelines.md` 新增 §6 约束 + 遍历写法；`component-spec.md` CatRecommendation 补充顺序说明 |
| 2026-06-26 | 📖 **术语表 + 术语统一**: 新增 `terminology.md` 术语表；`比赛→对局`（cat-manager.ts/player-data.md/game-engine.md）；`筹码→罐头`（debug-scenarios.md/docs/README.md）；`等级→段位`（i18n/strings.ts/cat-api.md）；`猫猫→猫咪`（i18n/strings.ts）；`战略→策略`（training/README.md） |
| 2026-06-26 | ♻️ **CatManager 缓存架构重构**: `cat-manager.ts` 由全量加载改为按需懒加载（ensureCatInCache）→ `player-data.md` 新增 运行时缓存 节；`index.ts` 移除 `loadFromDB()` 启动加载；`handler.ts` GET_CATS 优化不走缓存；`logger.ts` 修复 ESM `__dirname` → `DOCUMENT_MAP.md` 新增 3.4 节 lib/ 映射 |
| 2026-06-27 | ✨ **回合结果弹窗 UI 调整**: 猫点评拆分为"总结"（名次与牌型之间）+ "建议"（牌型之后）两段布局；按钮文字"继续下一回合" → "继续摸"；点评气泡 `line-height` 1.5 → 1.35 → `message-types.md` 回合结束流程同步按钮文字 |
| 2026-06-29 | ♻️ **喜达成统计重构**: XiStats 从 `achieved/actualRate/expectedRate` 改为 `achieved/potential/successRate`；新增 `hasTripleFlushPotential()` 花色分布检测；UI 显示"喜达成 X 次 / 有潜力 Y 次（成功 Z%）" → `training-design-v2.md` 喜敏锐度公式/假脱机/测试场景同步更新 |
| 2026-06-29 | 🗑️ **训练页 UI 精简**: 删除版本历史/前提条件/训练技巧 3 个区块；关键时刻合并快速建议（全量 chip + 新增「其他建议」兜底区） → `page-structure.md` 驯猫节同步；`component-spec.md` 删除 TemplateGrid 行；`training-design-v2.md` 假脱机删除版本历史按钮 |
| 2026-06-29 | ✨ **训练建议预加载流程**: `game/index.tsx` 点击"从此局训练"弹出加载遮罩，等 LLM 建议就绪再跳转驯猫页 → `page-structure.md` 导航流 + 对局页特性同步更新 |
| 2026-06-30 | 📦 **VP 公式扩展 + 竞争模式评分**: `expected-cans.ts` 新增中段项 `4·vp·q(1-q)` + 竞争模式 `q_comp = q^5` + `getCompetitiveCans()` 导出；`arranger.ts` 切换竞争模式评分；`gateway.ts` prompt 公式更新；`game-constants.md` 新增 VP_MID_ALPHA/COMPETITIVE_K + 性格 5→3 修正；`game-engine.md` 新增排墩评分节 → DOCUMENT_MAP.md §2.3/§5 映射更新 |
| 2026-06-30 | 🐎 **田忌赛马规则增强 (Layer 1)**: `arranger.ts` 新增 `pursueTianji` action（尾墩弱时自动加分 ≤2.0）+ `tianjiOpportunity`/`backPercentile < N` 条件；`gateway.ts`/`cat-api.md`/`training-protocol.md` 同步 |
| 2026-06-30 | 🔍 **赛后田忌检测器 (Phase B)**: `tianji-detector.ts` 新增——赛后枚举 1680 种排列，用对手实际牌型评分，发现猫错过的更优排列，注入训练上下文；`handler.ts` 赛后自动调用 + 训练时注入信号；`cat-api.md` 新增附录 A |
| 2026-06-30 | ✨ **四猫入场动画**: MATCH_FOUND 后逐只展示 4 只猫的卡片+进场语（玩家猫→对手①→②→③，左右交替滑入），全部展示完暂停 2.5s 自动过渡到匹配大厅；`game/index.tsx` 新增 EntranceAnimation + `game/index.scss` 新增 8 组 @keyframes → DOCUMENT_MAP.md §4.3 映射更新；`page-structure.md` 导航流同步；`component-spec.md` 新增 EntranceAnimation 组件说明 |
| 2026-06-30 | 🧠 **田忌赛马 LLM 提示词增强 + 响应校验**: `gateway.ts`——(1) system prompt 新增「田忌赛马信号解读」章节；(2) `buildUserMessage` 修复：从发废弃字段改为发完整当前策略(vp/rules/specialHandBonus)；(3) `applyConstraints` 新增 condition 正则白名单(14种)/action 精确白名单(10种)/去重/specialHandBonus 截断[-5,12]；(4) `defaultAdjustment` 新增田忌意图检测，消除与保尾墩关键词的冲突；新增 `scripts/simulate-tianji.ts`、`scripts/simulate-training.ts` 模拟测试脚本 → DOCUMENT_MAP.md §3.5 映射更新 |
| 2026-06-30 | 🗑️ **删除五维系统 + 训练结果页重构 + diff 扩展规则明细**: `CatDimensions`/`INITIAL_DIMENSIONS`/`updateDimensions()`/`RadarChart` 全部删除；训练结果页移除五维/模拟测试/训练报告/继续训练按钮，新增规则明细展示；`StrategyDiff` + `TrainResultPayload.diff` 新增 `addedRules`/`removedRules` 字段 → DOCUMENT_MAP.md §1.2/§3.3/§3.7/§4.5 映射更新 |
| 2026-06-30 | 🔬 **摆排调试面板**: 新增 `debug-arrange.ts/html`（`/debug/arrange` 双栏调试面板 + `/debug/api/arrange-*` 数据 API + 📋 复制功能）；`arranger.ts` 新增 4 个日志节点（start/scored/masked/final）；`cat-manager.ts` 新增前后日志；`07-debugging.md` 新增 `arranger` 模块映射表；→ DOCUMENT_MAP.md 新增 §3.10 + 反向索引；`logging.md` 新增 `arranger.ndjson`；`debug-scenarios.md` 新增场景 8 |
| 2026-07-01 | 🔧 **复盘/训练术语梳理**: `game/index.tsx` — `trainingLoading`/`trainingError`/`_trainingGameId`/`_trainingReqSeq`/`_trainingTimeout` → `reviewLoading`/`reviewError`/`_reviewReqGameId`/`_reviewReqSeq`/`_reviewReqTimeout`；SCSS 类名 `train-overlay`/`train-step` → `review-overlay`/`review-step`；动画名 `trainOverlay*` → `reviewOverlay*`；`terminology.md` 新增「复盘」/「训练结果」词条；`message-types.md` TRAINING_SUGGESTIONS 补充 `review?` 字段说明；`page-structure.md` game 页补充 `reviewLoading`/`reviewError` store 映射、修正加载遮罩描述；DOCUMENT_MAP.md §4.3 修正"training 页复盘面板"→"suggestion 页复盘面板" → §4.3/§1.3 映射更新 |
| 2026-07-01 | 🔧 **摆排调试面板复制格式对齐日志**: `debug-arrange.html` 复制内容由 `♠A` 符号格式改为 `14spade` rank+suit 格式，逗号分隔，`.toFixed(2)` 精度，三墩顺序 back→middle→front，明细匹配 `arrange: final` 的 `top1Breakdown` 格式 |
| 2026-06-30 | 🎨 **对局结束界面优化**: 标题"对局中"→"对局结束 · 第X名"；结算卡片新增渐变顶线/名次 pill badge/统计 chip/排名行高亮；移除 `getCatSummary` 方法 + 猫总结语区块；移除 `#GAME-3` 游戏 ID 显示 |
| 2026-07-01 | ✨ **赛后复盘系统**: `game-reviewer.ts` 新增——调度 TianjiDetector + LLM 猫语评语 + 模板降级；`TrainingSuggestionsPayload` 新增 `review?: GameReviewData` 字段；`handler.ts` 整局模式追加复盘生成；`training/index.tsx` 新增复盘面板（实际 vs 最优排列对比 + 猫语气泡） → DOCUMENT_MAP.md 新增 §2.8 映射 + 反向索引 |
| 2026-07-01 | ✨ **CatRecommendation 动效升级**: 三方向弹入（左右中）、单张牌发牌动画（`card-deal`）、背景♠♥♣♦粒子漂浮（`particle-drift`）、默认列光晕呼吸（`default-ring`）、就绪提示弹簧弹入（`ready-pop`）→ `component-spec.md` CatRecommendation 节更新候选列入场/努力动画/关键帧描述；`design-system.md` Animation Inventory 同步 |
| 2026-07-01 | ✨ **AI 段位技能系统设计 + 强度模拟**: 新增 4 种 AI 技能（黑桃A/百搭花色2/多张/癞子）；1000 局蒙特卡洛模拟产出 ΔE 和排名分布；`game-engine.md` 新增 AI 段位技能系统节；`game-constants.md` 新增技能定义+模拟数据表；`terminology.md` 新增「技能」词条；`DOCUMENT_MAP.md` 新增 §2.9 skill-evaluator 映射 + 反向索引 |
| 2026-07-02 | 🧹 **钻石/王者技能实现 + 段位阈值去重**: 新增钻石·多张(`arrangeWithMultiDraw`) + 王者·癞子(`arrangeWithWildcard`)技能实现；`RANK_THRESHOLDS` 代码统一为 SSOT，docs 中 4 处段位门槛表移除数字改为引用代码常量 → `game-engine.md` §段位门槛、`game-constants.md` §段位、`database-schema.md` §段位阈值、`game-rules.md` §段位系统 |
| 2026-07-02 | 🐎 **孙武点评算法修正**: `tianji-detector.ts` `detectRound()` 的 `hand` 来源从 `round.cards`（发牌阶段牌，可能含技能多发牌）改为 `finalArrangement` 三墩展平（玩家实际摆的9张牌）→ 确保点评不依赖段位技能逻辑；新增 `[TIANJI]` 运行时日志 → `cat-api.md` §附录 A.1 检测流程同步；`suggestion/index.tsx` 实际摆法区域新增卡牌花色+点数渲染 |
| 2026-07-02 | 🖼️ **猫背景素材系统**: `bg-assets.ts` → `bg/` 3 种性格各 5 张，入场/全页随机背景 + `n_151.png` 孙武点评 + `n_152.png` 复盘遮罩 → `image-assets.md` 新建 + DOCUMENT_MAP.md §4.3.1 映射 + 反向索引更新 |
| 2026-07-02 | 🎨 **`--bg-card` 半透明化**: `app.scss` — `#FFFFFF` → `rgba(255,255,255,0.7)`，面板半透明后背景图可隐约透出；`design-system.md`/`design-guidelines.md` 色值同步更新 |
| 2026-07-02 | ✨ **排行榜面板重构**: `RankingsPanel/index.tsx` 加回 `import './index.scss'`（修复样式不加载根因）；新增 `gamesPlayed` 字段支持胜率展示；紧凑单行布局（去除 personality emoji、段位 5 色、🥇🥈🥉奖牌、`你` 标签、翻页胶囊按钮、右侧间距 56px、每页 10 条）→ DOCUMENT_MAP.md 新增 §4.5 映射 |
| 2026-07-03 | 🧠 **开场白 + 回合点评 LLM prompt 增加段位技能信息**: `match-intro-generator.ts` system prompt 增加段位技能段落，`CatForIntro` 新增 skills 字段；`round-commentator.ts` system prompt 增加对手技能分析段落，`CommentaryInput.opponents` 新增 tier/skills 字段；`handler.ts` 构建 intro/commentary 数据时传入 skills；`deepseek-api-reference.md` 补齐 intro/monologue/narrative source 配置 → DOCUMENT_MAP.md 新增 §3.3.5 映射 + §3.3.3/§3.2 同步要点更新 |
| 2026-07-06 | 🧩 **消除模式移植**: 从 NinKing 移植消除模式（5×5 网格交换消除）作为第二玩法。新增 `clean-controller.ts`/`clean-deck.ts` 逻辑层、`CleanGrid`/`CleanScorePanel` 组件、`clean-game` 页面；新建 `clean-mode.md` 玩法文档；更新 `page-structure.md`/`component-spec.md`/`terminology.md`；DOCUMENT_MAP.md 新增 §4.6-4.9 映射 + 反向索引
| 2026-07-06 | ♻️ **消除模式弃牌堆回收 + 文档修正 3×3→5×5**: `CleanDeck` 新增 `discardPile`/`discard()`/`recycleDiscard()`/`draw()` 自动回收；`removeMatches` 返回被移除的牌；`clean-mode.md` 更新 3×3→5×5 + 补牌规则节；`component-spec.md`/`page-structure.md`/`terminology.md`/`README.md` 同步 3×3→5×5
| 2026-07-07 | ✨ **UI 效果框架选型 + LottieAnimation 组件**: `design-system.md` 新增 §13 UI Frameworks & Effects Toolkit（NutUI/Lottie/CSS动效/音效/撒花/路线图）；新增 §4.3.2 LottieAnimation 映射 + §4.3.3 audio.ts 映射 + 反向索引；DOCUMENT_MAP.md §4.0 同步要点更新
| 2026-07-08 | ✨ **消除模式倒计时盲消机制**: `clean-controller.ts` 新增 `initFadeTimers`/`decrementFadeTimers`；`CleanGrid` 新增 `fadeTimers` prop + 三级渐淡/盲牌样式；`clean-game` 页集成倒计时逻辑 → `clean-mode.md` 新增 §2.5 倒计时盲消机制节 + 端口导出更新；`component-spec.md` CleanGrid props/倒计时视觉状态节更新: 所有 8 页面 Button/Tag 替换为 NutUI + 全局 `.nut-button`/`.nut-tag` 主题覆盖；CatAvatar 改用 LottieAnimation 组件，删除 `h5-lottie.ts` 单例；`component-spec.md` 新增 NutUI 集成节 + CatAvatar 组件条目；`design-system.md` §10.4/§13.7 同步 NutUI 覆盖率/路线图进度；DOCUMENT_MAP.md 新增 §4.3.4 CatAvatar + §4.3.5 NutUI 全局覆盖映射 + 反向索引
| 2026-07-08 | ♻️ **消除模式 code review 重构**: `clean-game/index.tsx` 从 1012 行降至 676 行 — 拆分 `CleanGameBoard` 内容组件 + 4 个 `CleanResultPanel` 结果弹窗 + `resolveChain`/`finalizeSwap` 逻辑方法提取 → `component-spec.md` 新增 CleanGameBoard + CleanResultPanel 节；DOCUMENT_MAP.md 新增 §4.10-4.11 映射 + 反向索引
| 2026-07-08 | ♻️ **消除模式代码精简**: `index.tsx` 676→633 行 — 提取 `clean-helpers.ts`（sleep/LevelResult/cleanMatchTypeToSfx）+ `clean-animation.ts`（calcEnchantFlightPos）+ 清理未使用的 rankLabel/Rank/Button/Text 导入 → DOCUMENT_MAP.md 新增 §4.12-4.13 映射 + 反向索引
| 2026-07-09 | 🧪 **Matt Pocock Skills 体系改进 (13项)**: `code-review` 双Agent并行 / `implement-feature` Phase 0+ADR / `CONTEXT.md` / `which-skill` / `tdd`+测试(hand3 21+arranger 6) / `handoff` / `caveman` / `.claude/adr/` / `prd`+`issues`命令 / `skills-index.md` / `session-context.sh` 精简 / `07-debugging.md` 六步流程 / `06-testing.md` 更新 → DOCUMENT_MAP.md 新增 §2.10/§7.2-7.11 + 反向索引更新
| 2026-07-09 | 🎨 **消除模式分数滚动 + 进度条特效**: 新增 `animateScore` 方法（rAF + easeOutExpo，0.4s 滚动）；新增追逐光 `::after` 光晕 + 分段渐变色 + 首次达标过载闪烁；新增 `clean-game-methods.ts` 链式动画辅助文件；`CleanGameBoard` 新增 `scoreBarOverload` prop → DOCUMENT_MAP.md 新增 §4.14 映射 + 反向索引 + 变更记录
| 2026-07-09 | 🎯 **消除模式 ∞ 链标题 + 组合 Combo Bonus**: `getChainMultiplier` 无上限 / `CHAIN_TITLES` 8 级命名（Chain Master→Chain God）/ `detectComboBonus` 4 种触发（双重炸弹/准同花顺/五色同辉/五连绝世）/ 大字弹窗 + 金色徽标 + 屏幕震动 → DOCUMENT_MAP.md §4.6/§4.9 映射更新
| 2026-07-09 | ⏱ **消除模式过劳值加班系统 Phase 1**: 达标后弹加班选择/过劳值状态栏/加班基金累积/手动收工 vs 过劳倒下（40% 损耗）/ 加班猫粮 ↔ 可用次数联动 → DOCUMENT_MAP.md §4.6/§4.9/§4.10 映射更新
| 2026-07-09 | 🖼️ **消除模式卡牌改用标准全彩PNG**: `CleanCardImage` 从「褪色纹理+文字覆盖」改为直接展示标准全彩卡牌素材；使用 webpack `require()` asset 模块替代纯字符串 URL 以正确输出构建后的 asset URL；源码 `src/assets/images/cards/standard/` 存放 52+6 张卡牌 PNG → DOCUMENT_MAP.md 新增 §4.8 CleanCardImage 映射 + 反向索引；`component-spec.md` 新增 CleanCardImage 节；`design-guidelines.md` §11.1 补充消除模式全彩PNG说明
| 2026-07-09 | 🐛 **加班期间提前退休检查缺失修复**: `finalizeSwap` 优先级3（加班中）和优先级2（过劳倒下）+ `handleOvertimeEnd`（手动收工）缺失 `lifetimeEarnedSwaps >= SWAP_WIN_THRESHOLD` 检查；修复合三处逻辑使加班猫粮转换后的累计数也能触发提前退休 → `clean-mode.md` §4.2 补充说明 + §4.4 流程更新
| 2026-07-10 | 🏆 **消除模式退休排行榜**: 新增 `clean_retirements` 表（复合主键 `(cat_id, retire_type)` 覆盖更新）；新增 `POST /api/clean/retire` + `GET /api/leaderboard` API；新增 `pages/leaderboard/` 排行榜页面（提前退休/光荣退休两组排名）；首页新增入口按钮；`game/index.tsx` 退休时自动提交 → DOCUMENT_MAP.md 新增 §4.17 + §3.7 同步要点更新 + 反向索引 |
| 2026-07-10 | 🎨 **首页 UI 改造**: 排行榜改为右上角按钮 + LeaderboardModal 弹窗（替代页面导航）；新增 8 组 CSS 关键帧动效（catGlow/crownBounce/btnGlow/avatarFloat/bgDrift/personalityShimmer/rankGlow/rankIcon）；性格面板美化去 emoji + 渐变流动背景；背景图独立图层 + transform 微漂移；DOCUMENT_MAP.md §4.17 更新为 LeaderboardModal 映射 + 新增 §4.18 首页动效映射；`page-structure.md` 首页节新增弹窗/动效说明；`component-spec.md` 新增 LeaderboardModal 组件规格 |
| 2026-07-10 | 🎲 **消除模式 Roguelike 设计方案**（方案阶段）: 完成设计文档 `clean-mode-roguelike.md`；更新 TODO.md Phase 10 精简方案（废弃 Boss/双重货币/路线图等 7 项，新增 6 元素系统）；更新 `clean-mode.md` §七 扩展方向；更新 `terminology.md` §七 Roguelike 术语；DOCUMENT_MAP.md 新增映射 |
| 2026-07-11 | 🎯 **地雷 💣 视觉标记 + Boss 横幅合并 + A-2-3 算顺子**: `CleanGrid` 新增 `mineCardIds` prop，地雷牌右上角显示 💣 图标（`04-ui/component-spec.md` CleanGrid props 同步）；`CleanGameBoard` 删除独立 boss-banner 元素，Boss 名称嵌入顶栏标题 `{name} VS {bossSkill.name}`（`04-ui/component-spec.md` 布局结构同步）；`checkStraight()` 新增 A-2-3 低点顺支持（`02-gameplay/clean-mode.md` 顺子表同步）；设计文档 `boss-skills-design.md` 补充地雷视觉标记说明 |
| 2026-07-11 | 🎨 **登录页背景图片 + 遮罩 + 浮动特效**: `login/index.tsx` 新增 n_152.png 全屏背景图层 + 渐变遮罩 + 8 个浮动粒子（✦🐾♥）；`login/index.scss` 新增 bgDrift/particle-rise/particle-drift 动画，替换旧 float-up 动画；`design-guidelines.md` §13.2 动画清单同步更新；DOCUMENT_MAP.md §4.5 新增 design-guidelines 映射 |
| 2026-07-11 | ♻️ **事件统一方案：取消挑战卡二选一，30 事件统一关间决策**: `ChallengeChoice/` 整组件删除；`clean-controller.ts` 删除 `ChallengeCard`/`generateChallengeCards`/`CHALLENGE_CARD_POOL`；新增 `BossAffinityTag`/`AffinityProfile`/`BossRollContext`/`calcTotalAffinity()`/`PERSONALITY_BASE_AFFINITY`/健康/基金/表现偏移函数；`rollBossSkill()` 改为多因素加权；新增 `LifeEvent`/`EventOption`/`EventEffect`/`EventResource` 事件类型；`event-data.ts` 新建 30 事件数据；`clean-game/index.tsx` 移除挑战卡状态/逻辑，新增事件选择流 + `usedBossIds` 追踪；`clean-mode-roguelike.md` 同步更新 → DOCUMENT_MAP.md §4.6/§4.10 更新 + 新增 §4.10.5 + 反向索引更新 |
| 2026-07-11 | ⚖️ **加班基金→猫粮改为 log 递减兑换公式**: 移除 `OVERTIME_GOLD_CAP` 硬上限，新增 `calcGoldFromFund(fund)` 使用 `5×ln(f/500+1)` log 公式。低基金收益略降，高基金收益大幅衰减，防止一波链直接退休。HUD 实时显示猫粮预估值。→ `clean-mode.md` §七 端口导出新增 `calcGoldFromFund` |
| 2026-07-13 | 🔧 **Nginx 静态文件 404 保护 + deploy-aliyun skill 优化**: `deploy/nginx.conf` 新增 `location ~* \.(js|css|...)$ { try_files $uri =404; }` 防止缺失 JS chunk 被 index.html 冒充导致白屏；服务器 `/etc/nginx/sites-enabled/` 双配置同步更新；`.claude/skills/deploy-aliyun/skill.md` 全面优化——新增 chunk 清理机制、缺失 chunk 404 验证、故障排查专节、nginx 配置文档重写；`docs/08-ops/deployment.md` 新增「Nginx 静态资源 404 保护」文档节 → DOCUMENT_MAP.md §5.1 映射同步 + 变更记录 |
| 2026-07-13 | 🌐 **i18n 国际化系统（JSON + 类型生成）**: 新增 `locales/zh-CN.json`（400 键全量文案）/`en.json`（英文翻译填空）/`context.tsx`（I18nProvider + useT + tPure）/`scripts/generate-i18n-types.ts`（JSON→TS 类型自动生成）/`index.ts` 公共导出；`strings.ts` 改为兼容层（内部使用新系统）；`app.tsx` 包裹 I18nProvider；`package.json` 新增 `i18n:gen` 脚本集成到 build 流程 → DOCUMENT_MAP.md 新增 §4.19 映射 + 反向索引；`docs/06-development/i18n-design.md` 设计文档 |
| 2026-07-13 | 🧹 **7 个技能框架化重构（框架+项目特色分离）**: `review-plan` / `code-review` / `implement-feature` / `update-docs` / `smoke-test` / `tdd` / `changelog-generator` 从混合内容重构为「框架部分(§1-§3)通用不改 + 项目特色部分(§4-§5)迁移替换」结构 → DOCUMENT_MAP.md 新增 §7.13-§7.26 技能映射 + 反向索引更新 |
| 2026-07-13 | 🎨 **Boss 技能棋盘 emoji 统一 + 描述拆分 + 名称缩写**: `CleanGrid` 新增 `obstaclePositions`/`bossSkillId` prop，所有 Boss 效果统一 24px emoji 右上角显示；`CleanGameBoard` 新增 `desc` 字段（≤5字玩法描述）替代 `description` 用于头栏；zh-CN/EN 15 个 Boss 名缩至 ≤3 字；`--seal-clear` 透明面板统一 `blur(6px)`；gradient 条统一 4px；事件 30 项选项全部 ≤3 字；`startNewLevel()` 修复草台班附魔牌落到盲牌问题 → `component-spec.md` CleanGrid/CleanGameBoard 节同步更新 |
| 2026-07-14 | 🎨 **过关回顾动画 UI 翻新 + LevelCompletePanel LLM 动态文案**: 去掉 Phase 1 标题展示，直接进入电报打字动画；背景改为暖色渐变+光晕+浮动 emoji；电报容器改为毛玻璃卡片+珊瑚顶条；广播正文升级为 22px 大字；光标改为珊瑚色。`broadcast-generator.ts` 改为 JSON 结构化返回（broadcast/joySubtitle）；提示词提取到 `docs/09-training/broadcast-prompt.md`。`LevelCompletePanel` 去掉硬编码 8 句副标题和 8 句效率彩蛋，改由 LLM 一次性生成。→ DOCUMENT_MAP.md 新增 §3.3.6 broadcast-generator 映射 + §4.6/§4.12/§3.9 同步要点更新；`component-spec.md` 新增过关回顾动画节；`clean-mode.md` §4.2 更新；`broadcast-prompt.md` 新建 |
| 2026-07-14 | 📰 **打工猫通讯社提示词丰富：原子化输入 + 加班/健康/神器数据**: `broadcast-prompt.md` System 人设丰满化、拆分 identity mapping 到 User 段、输入原子化（加班轮数/疲劳度/加班猫粮/过劳倒下、健康值、剩余猫粮、神器数量均独立传递）；`BroadcastContext` 新增 9 个字段；`fillTemplate()` 去掉 `overtimeInfo` 组合字符串改为逐字段替换；客户端发送 `overtime.*` 全部 4 个维度 → DOCUMENT_MAP.md §3.3.6/§3.9 同步要点更新 |
| 2026-07-14 | ✨ **失败/燃尽 LLM 文案生成**: 新建 `gameover-generator.ts` + `gameover-prompt.md`；新增 `POST /api/clean/gameover-text` 端点；GameOverPanel/BurnoutPanel 新增 `llmSubtitle` prop，LLM 文本优先于硬编码数组 → DOCUMENT_MAP.md 新增 §3.3.7 映射 + §3.9/§4.12 同步要点更新 + 反向索引 |
| 2026-07-14 | 🎨 **顶栏条件显示**: 加班模式隐藏左右两侧（性格头像/交换次数），只保留中间标题 `{name} VS {bossSkill.name}`；正常游戏左中右全显 → DOCUMENT_MAP.md §4.11 同步要点更新 |
| 2026-07-14 | 🏷️ **术语统一：余粮→猫粮，交换次数(资源名)→猫粮**: 全项目 38 处"余粮"替换为"猫粮"；`zh-CN.json` 角色特性/神器文案中资源名"交换"替换为"猫粮"；`terminology.md` 标准术语"交换次数"改为"猫粮"（❌ 移至不使用列） → `terminology.md` §七 同步更新 + 变更记录 |
| 2026-07-16 | 💎 **副业基金→猫粮换算翻新 + 总结面板视觉升级**: `calcGoldFromFund` 从 `3×ln(f/1500+1)` log 公式改为线性 `max(1, floor(f/150))`，典型副业回报从 0-6→5-30 猫粮；`OvertimeSummaryPanel` 新增金币旋转入场动画 + 数字滚动 + 金色渐变文字 + 闪烁星芒粒子；`clean-mode.md` 公式描述同步更新；→ `clean-mode.md` §七 端口导出 → DOCUMENT_MAP 变更记录 |
| 2026-07-16 | 🔧 **副业基金→猫粮改回对数递减（线性太慷慨）**: `calcGoldFromFund` 从线性 `max(1, floor(f/150))` 改回对数递减 `floor(4×ln(f/800+1))`，典型副业回报从 20-53 回到 6-9 猫粮，单次上限 ~16 🪙；`clean-mode.md` 公式描述同步更新；→ `clean-mode.md` §七 端口导出 → DOCUMENT_MAP 变更记录 |
| 2026-07-15 | 🎨 **消除模式加班→副业叙事统一**: 全项目用户可见"加班"替换为"副业"/freelance（i18n中英/LLM提示词/UI组件内联/文档）；加班叙事文案同步更新为副业叙事（燃尽"卒于工位→卒于副业"、提前退休"社保→自由到账"、遗物发现"闲置办公室→闲置角落"）；蓝牙耳机🎧替换为名片夹🪪人脉变现逻辑 → DOCUMENT_MAP.md §4.17 组件描述同步更新 |
| 2026-07-15 | 🐛 **版本更新流程修复：构造函数检测 + UpdateBanner 遮盖修复**: `packages/client/src/pages/index/index.tsx` — `poker-updating` 检测移至构造函数（消除首次渲染闪屏），面板最短展示 1.2s，底部新增 30 秒提示；`app.tsx` — version-checker 的 `onUpdate` 回调增加 `sessionStorage` 检测，刷新后不弹出 UpdateBanner 遮住进度面板 → DOCUMENT_MAP.md §4.18/§4.9.2 同步要点更新；`page-structure.md` 新增版本更新流程一节 |
| 2026-07-15 | 🎨 **Boss 介绍毛玻璃卡片更透**: `BossIntroOverlay/index.scss` 白底 `0.45→0.15`，模糊 `16px→12px` |
| 2026-07-14 | 🐛 **消除模式两个 bug 修复**: (1) WS 重连清空 store.myCat 导致排行榜提交静默跳过——缓存 catId 到组件挂载时修复；(2) 第 2 关打字动画卡死——`this.typeInterval` 跨关残留导致 `beginTyping` 被跳过——在 `handleOvertimeChoice` 新增清除残留定时器修复。→ `.claude/rules/07-debugging.md` 新增已知故障模式 8、9 |
| 2026-07-14 | 🗑️ **GameOverPanel 统计精简**: 移除连击/附魔/消除效率三项统计 + 不再需要的 props（maxComboLevel/totalEnchantCleared/usedSwaps）→ `04-ui/component-spec.md` GameOverPanel 职责描述更新 |
| 2026-07-15 | ✨ **首页猫展示优化 + 性格得分倍率 + cleanStats 修复**: (1) `index/index.tsx` `PERSONALITIES` 新增 `archetype`/`keyMechanics` 字段，个性区展示定位标签+机制行+胜率；(2) `clean-controller.ts` `PERSONALITY_CLEAN_PARAMS` 新增 `scoreMultiplier`（稳重×0.8/机灵×1.0/大胆×1.2），`prepareChainWave` 应用得分倍率；(3) `clean-game/index.tsx` 新增 `submitCleanScore()` 方法，游戏结束三场景调用 → DOCUMENT_MAP.md §4.18/§4.10/§4.6 映射更新 |
| 2026-07-14 | 🔧 **LeaderboardModal 裸 px 修复 + 字体 lint 脚本 + deploy 预检**: `LeaderboardModal/index.scss` 退役标签/排行信息从裸 `10px`/`11px` 改为 `var(--font-mini)`；新增 `scripts/lint-font-size.sh` 检查文本字号裸 px；`package.json` 更新 `lint:font-size` + 新增 `lint:font-size:strict`；`.claude/skills/deploy-aliyun/skill.md` 加入 lint 预检步骤 + 确认清单项；`app.scss` 拆分 `:root, page` 为独立选择器以确保 `selectorBlackList` 生效 → `.claude/rules/03-mobile.md` 构建时检查节更新为实际脚本名 |
| 2026-07-14 | ✨ **消除模式排行榜提交逻辑优化**: `clean-db.ts` `submitLeaderboard` 改为"只更新更好记录，不比旧记录好则跳过"；`clean-game/index.tsx` 每过一关（Priority 4）自动提交，手动退出也提交兜底 → `database-schema.md` 新增 `clean_leaderboard` 表结构 |
| 2026-07-15 | 🎨 **版本更新弹窗居中 + 大字 + 刷新后分步加载进度**: `UpdateBanner/index.tsx` 从底部窄条改为居中弹窗（半透明遮罩 + 大白卡 + 48px 图标 + 18px 字 + 通栏大按钮）；`index.tsx` 新增 `updateStage`/`updateVisible` 状态 + `UPDATE_STAGES` 三步进度面板（📦下载资源→🔗连接服务器→📂载入数据），仅检测到 `poker-updating` 标志时显示；`index.scss` 新增 `&__update-progress-*` 样式组 → DOCUMENT_MAP.md §4.9.2/§4.18 映射更新
| 2026-07-15 | 📦 **settings.local.json 跟踪 + 用户记忆合并到 .claude/memory/ + SETUP_MACHINE.md**: `.gitignore` 移除 `.claude/settings.local.json` 排除（git 强制跟踪 78 条权限 allow 规则）；`~/.claude/projects/.../memory/` 的 24 条用户记忆合并到 `.claude/memory/`；新增 `docs/SETUP_MACHINE.md` 新机初始化指南（全局配置模板 + 插件清单 + 验证步骤）→ DOCUMENT_MAP.md 新增 §7.27/§7.28 映射 + 反向索引更新
| 2026-07-15 | 🏷️ **打工神器→摸鱼神器：全项目术语统一**: 代码注释/设计文档/玩家文案/术语表/ TODO 中所有"打工神器"替换为"摸鱼神器"（i18n `relicBar`/`relicSummaryTitle` 同步更新）；英文代码标识符 `relic` 不变 → `terminology.md` §八 新增变更记录 + `relics-design.md`/`clean-mode-roguelike.md`/`component-spec.md`/`TODO.md`/DOCUMENT_MAP 全部同步 |
| 2026-07-15 | 🔑 **加班→副业：i18n 键名 rename + 代码注释同步**: `overtimeBadge`→`freelanceBadge`、`overtimeModal`→`freelanceModal`、`overtimeHud`→`freelanceHud`（zh-CN.json/en.json + 组件引用同步）；代码注释中残留"加班"全部替换为"副业"（clean-controller/clean-game/relic-data/broadcast-generator/gameover-generator 等）；TS 代码 string literal `'加班'` 保留不变 → `terminology.md` §八 新增变更记录
| 2026-07-15 | 🛟 **折叠床→舒适圈 重命名**: 折叠床🪑改为舒适圈🛟（中文名/英文 Comfort Zone + 图标+发现文案同步更新）；效果不变。涉及文件: `relic-data.ts`/`zh-CN.json`/`en.json`/`clean-mode-roguelike.md`/`relics-design.md`/`relic-bar-visual-enhancement.md` → DOCUMENT_MAP §4.2 神器列表同步
| 2026-07-15 | 🗑️ **首页在线状态移除 + 挑战池改为弹窗**: hero 栏在线状态（● 在线/○ 离线）移除；挑战池从底部内联展开改为左上角 🔥 按钮 + overlay 居中弹窗（点击遮罩层关闭）；`version-checker.ts` 开发模式跳过版本检测（`process.env.NODE_ENV !== 'production'` 时 return empty function） → `page-structure.md` 首页节更新；DOCUMENT_MAP §4.2.1/§4.18/新增 §4.17.11 映射更新
| 2026-07-16 | 🎨 **挑战池弹窗 UI 美化**: 弹窗标题改为"如果能重来 我想做李白"并居中；面板内部重复标题删除；移除 🕐 时间信息；四项 stat（头像·名/🏆/🚩/🎂）`flex:1` 等分宽度，头像·名 `flex:2` 放宽；字号全部改为 CSS 变量（防 pxtransform 减半）；卡片 fade-up 延迟入场 + skeleton shimmer；`border-bottom` 替为 `box-shadow`；关闭/按钮 `scale(0.96)` 按动反馈 → `page-structure.md` 挑战池描述更新；DOCUMENT_MAP §4.17.11/§4.18/日期戳同步
| 2026-07-16 | 🧰 **摸鱼神器系统性调整**: 10→13 件（新增🧣暖宝宝🛡️/🎤直播间🔥/🏃跑步机🧠）；3→5 槽位；发现概率 30%→50%；数值/归属全面调整（📝卖身契+1→+3 🫖保温杯+50→+100 📈炒股屏→副业限定 📋复写纸→正常倍率-1 等）；性格得分倍率调幅（稳重 0.8→**0.7**、大胆 1.2→**1.5**）→ `relic-data.ts`/`clean-game/index.tsx`/`clean-controller.ts` 代码同步；`clean-mode-roguelike.md`/`relics-design.md`/`clean-mode.md` 文档同步；DOCUMENT_MAP §4.10.6/§4.10/日期戳更新
| 2026-07-16 | ❤️ **健康系统平衡大修**: `HEALTH_RECOVER_NORMAL` 8→12 + 恢复公式从 `current/max` 改为 `missing/max`（缺越多回越多）；新增 `HEALTH_WAVE_COST_NORMAL=1`（正常每波扣 1 血，健康不再是摆设）；`HEALTH_OVERTIME_ENTRY_COST` 15→10；取消附魔禁用（`isHealthSkillDisabled` 始终 false）；猝死检查改为全波次通用（不限副业）→ `clean-controller.ts`/`clean-game/index.tsx` 代码同步；`clean-mode.md` §五 全章更新；DOCUMENT_MAP 变更记录
| 2026-07-16 | 🎨 **消除模式副业基金值数字滚动动画 + OvertimeHud 美化**: 新增 animateFundScore 方法（rAF+easeOutExpo，与 animateScore 共用 animateNumber 工具）；OvertimeHud 按钮触控区合规 + CSS 项目 token 化 + 基金/黄金拆分显示；Code Review 修复 5 项（DRY animateNumber 提取/竞态保护/scrollbar 去重/fundPulse timer 移除/基金颜色 SCSS 变量化）→ DOCUMENT_MAP.md §4.17.7 映射更新 + component-spec.md 新增 OvertimeHud 规格节 |
| 2026-07-17 | ✨ **附魔牌系统重构 — 抽象 + 5 种新附魔**: 新增 `clean-enchant.ts` 模块，定义 6 种附魔类型（金/绿/红/黑/蓝/多彩）；支持多张附魔同时在场；红/黑/蓝清场 + 连锁效果 + 多彩刷牌；绿色回血；金色保持猫粮奖励；`no_enchant` Boss 完全禁用所有附魔；`pickEnchanted`/`isEnchantedEliminated` 迁移到 `clean-enchant.ts`；`CleanGrid`/`CleanGameBoard` props 改为多张制 + 不同辉光颜色 → DOCUMENT_MAP §4.10.7 新增 clean-enchant 映射 + §4.10/§4.11/§4.15/component-spec.md 更新 |
| 2026-07-17 | 🔧 **附魔牌三重 Bug 修复 + 视觉改进**: (1) 附魔消失不再出现——`resolveChain` 链消后自动补充至目标数量（复写纸=3，否则=1）；(2) 绿色回血被波次扣血抵消——改为循环外一次性加，不再是 ±0；(3) RAINBOW 不自生——`pickEnchants` 新增 `excludeTypes` 参数；视觉：`ENCHANT_GLOW_INTENSITY` 分类型辉光亮度补偿（黑色 0.55→0.90）→ DOCUMENT_MAP §4.10.7/§4.6 同步要点更新 + 反向索引更新 |
| 2026-07-17 | 🎨 **附魔牌选取逻辑优化 + 3 套动画系统**: (1) `pickEnchants` 按 fadeTimer 降序排序——优先放在能留最久的牌上；(2) 颜色匹配——红色附魔→红卡，黑色附魔→黑卡，无匹配花色时 re-roll；(3) 6 种附魔各自独立 idle 调皮动画（纯 CSS infinite 替代全局定时器）；(4) 6 种附魔各自独立消失动画（爆燃/叶子飘落/水波纹/彩虹 prism 等）→ DOCUMENT_MAP §4.10.7/§4.7/§4.15 同步 + `clean-mode.md` 新增 §四 附魔动画系统 + `component-spec.md` CleanGrid 动画表更新 |
| 2026-07-17 | 📖 **事件效果系统文档化**: `clean-mode.md` 新增 §5.5 关间事件效果系统——三种 scope 类型（instant/next/perm）、next buff 链路（scoreMult/chainOff）、存档兼容性；DOCUMENT_MAP.md §4.10.5 新增 `clean-mode.md` 映射 |
| 2026-07-17 | 🎬 **消除动画波次感增强**: 连锁消的每波次增加戏剧停顿（Lv1-Lv2=500ms, Lv3-Lv4=700ms, Lv5+=1000ms），combo 标题可被玩家感知；`playChainWave` 高亮/消除阶段按连击等级动态加长（高亮 Lv1=700ms→Lv4+=1600ms，消除 Lv1=450ms→Lv4+=900ms）；CSS 动画增强——`matchHighlight` 加入 scale 弹动、`matchRemoved` 加入旋转、`cardFall`/`cardEnter` 弹性路径加长；附魔消失动画整体延长 30~50%。→ `clean-game-methods.ts`/`CleanGrid/index.scss`/`component-spec.md` 动画时序表更新
| 2026-07-17 | 🔥 **match-highlight 爆发增强 + 持续呼吸**: 爆发峰值 scale 1.04→1.15，拆为双动画——`matchHighlightBurst`(0.5s 一次性脉冲) + `matchHighlightBreathe`(1.4s 循环呼吸)；波次间戏剧停顿 500/700/1000→300/500/800 → `CleanGrid/index.scss`/`clean-game/index.tsx`/`component-spec.md`/`clean-mode.md` 同步 |
| 2026-07-17 | 🎯 **摸鱼神器飘字补漏 + 工位镜盲牌修复 + RelicBar 脉冲优化**: 暖宝宝/跑步机补齐 `addRelicToast`（🌿+2❤️ / 🏃+1❤️-50）；工位镜正面效果"盲牌始终可见花色数字"修复——CleanGrid 新增 `hasGlassesRelic` prop 控制 `isBlind`/`faceDown`；RelicBar 脉冲升级——单次弹跳(0.4s) → 级联错开双弹跳(0.65s, 间隔120ms) → DOCUMENT_MAP.md/component-spec.md 同步更新 | |

| 2026-07-20 | 🎯 **消除模式消消乐化**——16关×3回合（2普通+1Boss），每回合固定5次交换可累积，达标自动结束；删除健康值/加班/事件/神器/性格/Roguelike风格/Boss加权抽选/通讯社打字动画/挑战系统；绿色附魔移除；服务端删除退休/挑战相关表和API；排行榜仅保留highest_level→high_score→best_chain排序 |
