---
name: implement-feature
description: 功能开发标准工作流 — 5 阶段契约式管道。每个阶段的输出是结构化契约，下一阶段严格按契约执行。
---

# implement-feature · 契约式开发管道

## 核心设计

```

Phase 0: 需求澄清 ❓     →  Requirement Contract  ←  gate: 契约完整
Phase 2: 方案设计 📝     →  Plan Contract         ←  gate: 契约审核通过
Phase 3: 增量实现 🔨     →  Implementation Contract ←  gate: 类型检查通过
Phase 4: 全面验证 ✅     →  Verification Contract  ←  gate: 全部验证通过
Phase 5: 最终审查 👀     →  Review Contract       ←  gate: 可提交
```

**关键原则：** 每个阶段的输出是结构化的 **契约（Contract）**，下一阶段严格按契约执行。契约不完整/不通过则退回上一阶段。

---

# §1 契约定义

## 1.1 需求契约（Requirement Contract）

Phase 0 产出。必须在进入 Phase 2 前确认完整。

```typescript
interface RequirementContract {
  feature: string;                    // 功能名称（一句话）
  user: 'end-user' | 'developer' | 'internal';
  successCriteria: string[];          // 可验证的行为指标
  boundaryConditions: {
    empty: string;                    // 空状态行为
    error: string;                    // 异常/超时行为
    edgeCases: string[];              // 边界条件列表
  };
  impactAreas: Array<                 // 影响层面
    'types' | 'engine' | 'frontend' | 'backend-api' | 'docs' | 'assets'
  >;
  simplestApproach: string;           // 最简方案描述
  rejectScope: string[];              // 明确排除的范围
}
```

## 1.2 方案契约（Plan Contract）

Phase 2 产出。包含可执行的实现步骤，每步标注文件清单。

```typescript
interface PlanContract {
  feature: string;
  impactScope: {
    types: boolean;            // 新增类型/常量?
    engine: boolean;           // 引擎层（纯函数）改动?
    frontend: boolean;         // UI/组件改动?
    backendApi: boolean;       // 后端 API/路由改动?
    docs: boolean;             // 文档需同步?
    assets: boolean;           // 素材需新增?
  };
  docChanges: Array<{          // 文档影响清单
    doc: string;               // 文档路径
    changeSummary: string;     // 改动要点
  }>;
  implementationSteps: Array<{
    step: number;
    area: string;              // 所属领域
    title: string;             // 步骤标题
    description: string;       // 具体做什么
    files: string[];           // 涉及文件（相对路径）
    dependsOn: number[];       // 依赖的步骤序号
  }>;
  verificationPlan: Array<{
    type: 'typecheck' | 'build' | 'test' | 'e2e' | 'manual';
    description: string;
    command?: string;          // 验证命令
  }>;
  riskPoints: Array<{
    risk: string;
    mitigation: string;
  }>;
}
```

## 1.3 实现契约（Implementation Contract）

Phase 3 产出。每完成一个模块记录检查点。

```typescript
interface ImplementationContract {
  checkpoints: Array<{
    step: number;              // 对应方案契约的 step
    module: string;            // 模块名称
    changes: string;           // 关键改动摘要
    files: string[];           // 实际改动的文件
    status: 'done' | 'blocked' | 'skipped';
    blockReason?: string;      // 阻塞原因
  }>;
  typeCheckPassed: boolean;
  typeCheckErrors?: string[];  // 如未通过，列出错误
}
```

## 1.4 验证契约（Verification Contract）

Phase 4 产出。

```typescript
interface VerificationContract {
  typeCheck: {
    passed: boolean;
    errors?: string[];
  };
  build: {
    passed: boolean;
    output?: string;
  };
  tests: {
    backend: { passed: boolean; total: number; failed: number };
    components: { passed: boolean; total: number; failed: number };
  };
  e2e: {
    passed: boolean;
    skipped: boolean;          // 合理时可跳过
    note: string;
  };
  manualChecks: Array<{
    check: string;
    passed: boolean;
  }>;
}
```

## 1.5 审查契约（Review Contract）

Phase 5 产出。最终可提交性判定。

```typescript
interface ReviewContract {
  allChecksPassed: boolean;
  outstandingIssues: Array<{
    issue: string;
    severity: '🔴' | '🟡' | '🟢';
    file?: string;
  }>;
  docsSynced: boolean;
  /** 未同步的文档列表 */
  pendingDocs: string[];
  readyToCommit: boolean;
  summary: string;             // 一段话总结
}
```

---

# §2 阶段流程

## Phase 0: 需求追问 ❓ → 产出需求契约

动手写方案之前，按以下顺序逐一澄清。**一次只问一个问题。**

### 追问列表

#### Q1：这个功能的最终用户是谁？
- [ ] 终端用户（游戏体验）
- [ ] 开发者/运维（调试工具）
- [ ] 系统内部（无需用户感知）

#### Q2：成功的具体标准是什么？（Goal-Driven）
- [ ] 可验证的行为指标（"点击 X 后看到 Y"）
- [ ] 技术指标（"API 响应 < 200ms"）
- [ ] 无明确定义（标记为需澄清）

#### Q3：已知的边界条件有哪些？
- **空状态：** 没有数据时显示什么？
- **错误态：** 网络超时/数据异常怎么处理？
- **极限情况：** 快速连续点击？卡牌数量边界？

#### Q4：这个改动对系统的哪些层面有影响？
- [ ] 类型/常量层
- [ ] 游戏引擎层（纯函数）
- [ ] UI/状态管理层
- [ ] 纯 UI，不涉及后端

#### Q5：有没有更简单的方案？
- 能否用更少的代码实现同样的效果？
- 是否需要新依赖？

### ✅ 产出物：需求契约

将以上答案整理为 `RequirementContract` 格式，写入 `task_plan.md` 头部。

**关卡（Gate）：** 需求契约的所有字段必须非空。边界条件至少覆盖空/错误/极限三项。不完整则继续追问。

---

## Phase 2: 方案设计 📝 → 产出方案契约

在 `task_plan.md` 中，在需求契约下方，编写方案契约。

### 模板结构

```markdown
# Feature: <功能名称>

## 需求契约
<!-- 结构化填写，保持 JSON 风格 -->
- feature: ""
- user: ""
- successCriteria: []
- boundaryConditions: { empty: "", error: "", edgeCases: [] }
- impactAreas: []
- simplestApproach: ""
- rejectScope: []

## 方案契约

### 影响范围
- [ ] 类型定义
- [ ] 引擎层（纯函数）
- [ ] 前端/组件
- [ ] 后端 API/路由
- [ ] 文档
- [ ] 素材

### 文档影响
| 文档 | 改动要点 |
|------|---------|
| docs/design.md | ... |

### 实现步骤
| # | 领域 | 标题 | 描述 | 涉及文件 | 依赖 |
|---|------|------|------|---------|------|
| 1 | types | ... | ... | [文件] | - |

### 验证方案
| 类型 | 描述 | 命令 |
|------|------|------|
| typecheck | 类型检查 | npm run typecheck |

### 风险点
| 风险 | 缓解措施 |
|------|---------|
| ... | ... |
```

### ✅ 产出物：方案契约

**关卡（Gate）：** 方案契约必须经过评审（调用 `review-plan` skill 或人工确认）。评审未通过则修改后重新提交。

---

## Phase 3: 增量实现 🔨 → 产出实现契约

### 核心原则

1. **类型先行（Type-First）** — 先定义类型，再写实现
2. **按步骤执行** — 严格按方案契约的 implementationSteps 顺序
3. **每完成一步记录** — 更新实现契约的 checkpoints

### 实现顺序

```
类型定义 (types/) → 后端引擎 (pure functions) → 前端组件 (React + Zustand)
```

### 编译验证（每完成一个 step）

```bash
npm run typecheck
```

### ✅ 产出物：实现契约

每完成一个步骤，追加一个 checkpoint：

```
✅ 检查点 N：<模块名称>
   步骤 #: <对应方案契约的 step>
   做了什么：<关键改动摘要>
   改了哪些文件：<文件列表>
   状态：done
```

**关卡（Gate）：** 所有步骤必须完成或明确标记 skipped。类型检查必须通过（`typeCheckPassed: true`）。未通过则回溯修复。

---

## Phase 4: 全面验证 ✅ → 产出验证契约

### 验证命令

```bash
# 1. 类型检查
npm run typecheck

# 2. 前端构建
npm run build

# 3. 服务端测试
npm test

# 4. 组件测试
npm run test:components

# 5. E2E 测试（如果改动涉及 UI 流程）
# npm run test:e2e
```

### 手动检查项

- [ ] 在浏览器中确认功能按预期工作
- [ ] 检查 Console 无错误日志
- [ ] 网络请求正常无 4xx/5xx
- [ ] 响应式 / 布局无明显异常

### ✅ 产出物：验证契约

将每项验证结果写入 `task_plan.md` 的验证契约部分。

**关卡（Gate）：** 类型检查 + 构建 + 后端测试 + 组件测试 **必须全部通过**。E2E 测试可根据改动范围决定是否跳过（在契约中注明原因）。有一项不通过则退回修复。

---

## Phase 5: 最终审查 👀 → 产出审查契约

### 审查清单

- [ ] 类型检查通过（`npm run typecheck`）
- [ ] 前端构建通过（`npm run build`）
- [ ] 服务端测试通过（`npm test`）
- [ ] 组件测试通过（`npm run test:components`）
- [ ] **PC 优先**：所有新组件使用 `clamp()` 尺寸，三栏布局适配
- [ ] **Apple HIG**：新面板用毛玻璃（`--glass-bg` + `backdrop-filter`）
- [ ] **Apple HIG**：动画用 `var(--spring)`，不用 `ease`/`ease-in-out`
- [ ] **Apple HIG**：阴影用 `var(--elevation-N)`，不手写 box-shadow
- [ ] **DESIGN.md token 合规**：所有颜色/字号/间距值取自 DESIGN.md token 表，非 AI 猜测
- [ ] **DESIGN.md 三同步**：改 token 时已确认 DESIGN.md ↔ global.scss ↔ design-preview.html 一致
- [ ] **图片优先**：卡牌使用 `public/assets/images/cards/*.png` 素材
- [ ] 无 `any` / `@ts-ignore`
- [ ] 枚举 switch 有 `assertNever` 穷举守卫
- [ ] `import type` 分离纯类型引用
- [ ] 引擎纯函数无副作用
- [ ] 操作防抖已应用（`useGameAction` 覆盖关键操作）
- [ ] 卡牌素材预加载已考虑（新增卡牌时更新 `asset-preloader.ts`）
- [ ] 文档已同步（`docs/design.md` 或其他相关文档）
- [ ] E2E 测试已运行且通过

### ✅ 产出物：审查契约

**关卡（Gate）：** `allChecksPassed && readyToCommit` 为 true 才可提交。有任何 🔴 问题未解决则不可提交。

---

# §3 审阅报告格式（Phase 5 输出）

```markdown
## 功能实现报告：[功能名称]

### 契约追踪
| 契约 | 状态 | 备注 |
|------|------|------|
| 需求契约 | ✅ 通过 | |
| 方案契约 | ✅ 通过 | |
| 实现契约 | ✅ 完成 | N 个检查点 |
| 验证契约 | ✅ 全部通过 | 类型/构建/测试 |
| 审查契约 | ✅ 可提交 | |

### 改动摘要
- 新增文件：N 个
- 修改文件：N 个
- 删除文件：N 个

### 验证结果
- 类型检查: ✅
- 构建: ✅
- 后端测试: N/N 通过
- 组件测试: N/N 通过
- E2E 测试: N/N 通过

### 文档同步
- [x] docs/design.md — 已更新

### 待办事项（可后续跟进）
- [ ] ...
```

---

# §4 快速参考

## 关键命令

| 命令 | 说明 |
|------|------|
| `npm run dev` | 启动前端 Vite (端口 3000) |
| `npm run dev:server` | 启动后端 Express (端口 3001) |
| `npm run dev:all` | 前后端同时启动 |
| `npm test` | 服务端测试 |
| `npm run test:components` | 前端组件测试（vitest）|
| `npm run test:e2e` | Playwright E2E 测试 |
| `npm run typecheck` | 全量类型检查 |
| `npm run build` | 构建前端 |

## 目录结构参考

```
src/
  types/              # 类型定义（优先）
  server/             # 引擎纯函数 + 路由
  stores/             # Zustand 状态管理
  components/         # UI 组件（按业务子目录）
  hooks/              # React Hooks
  services/           # API 服务层 + 工具
```

## 契约管道速查

```
Phase 0 ──→ RequirementContract ──→ gate: 契约完整
    ↓
Phase 2 ──→ PlanContract ──→ gate: 方案评审通过
    ↓
Phase 3 ──→ ImplementationContract ──→ gate: typeCheckPassed
    ↓
Phase 4 ──→ VerificationContract ──→ gate: 全部验证通过
    ↓
Phase 5 ──→ ReviewContract ──→ gate: readyToCommit
    ↓
    🎉 Done!
```
