# Feature: 取消商店刷新 1-5 费系统

## 需求契约

```yaml
feature: "取消商店刷新的 1-5 费系统"
user: "end-user"
successCriteria:
  - "商店卡牌生成不再使用费用等级，所有数值 2-14 等概率出现"
  - "商店售价仅基于星级，不再基于费用等级"
  - "卡牌 UI 不再显示费用标签 [cost]"
  - "Bot 生成器不再使用费用体系"
  - "战斗引擎和卡牌详情中移除 cost 字段"
  - "存档兼容旧数据（忽略废弃的 cost 字段）"
boundaryConditions:
  empty: "无空状态影响"
  error: "旧数据中的 cost 字段自动忽略，不报错"
  edgeCases:
    - "Bot 起始牌不再全 1 费，改为均匀随机"
    - "出售价需要重新计算（统一基准）"
    - "合成费（MERGE_COST）保持不变，是独立系统"
    - "存档兼容性：旧存档的 cost 字段会被 TypeScript 忽略"
impactAreas:
  - types
  - engine
  - frontend
  - docs
simplestApproach: |
  1. 删除 AcCost 类型及 getCost/COST_RANGES/AC_COST_NAMES
  2. 商店生成改为直接均匀随机选数值 (2-14)
  3. 售价公式改为：统一基准价 × 星级倍率
  4. UI 移除费用显示
  5. Bot 生成改为均匀随机选数值
  6. 战斗/卡牌详情移除 cost 字段
rejectScope:
  - "不改动星级系统（AcRank）"
  - "不改动合成费（MERGE_COST）"
  - "不改动花色/战斗效果系统"
  - "不改动手牌容量/渐进解锁"
```

## 方案契约

### 影响范围

- [x] 类型定义
- [x] 引擎层（纯函数）
- [x] 前端/组件
- [ ] 后端 API/路由（不变）
- [x] 文档
- [ ] 素材（不变）

### 关键决策

**统一基准价（黑铁★）：3 金币**

定价公式：
```
售价 = 统一基准价(3) × 星级倍率
    ★ 黑铁 = 3 × 1 = 3 金
    ★★ 白银 = 3 × 3 = 9 金
    ★★★ 黄金 = 3 × 6 = 18 金
    ★★★★ 彩虹 = 3 × 12 = 36 金

出售价 = floor(售价 / 2)
    ★ 黑铁 = 1 金
    ★★ 白银 = 4 金
    ★★★ 黄金 = 9 金
    ★★★★ 彩虹 = 18 金
```

**定义 `SHOP_BASE_PRICE = 3` 常量**在 `shop-generator.ts` 中，`store` 也引用同一常量。

### 文档影响

| 文档 | 改动要点 |
|------|---------|
| docs/design.md | 删除/替换所有费用相关章节（§1.3, §1.5, §5.2, §5.3, §5.4 中的费用引用） |

### 实现步骤

| # | 领域 | 标题 | 描述 | 涉及文件 | 依赖 |
|---|------|------|------|---------|------|
| 1 | types | 删除费用类型定义 | 删除 AcCost 类型、getCost()、AC_COST_NAMES、COST_RANGES；保留 MERGE_COST（合成费独立） | `src/types/card.ts` | - |
| 2 | engine | 重写商店生成器 | COST_WEIGHTS → 直接均匀随机选数值；calcCardPrice → 统一基准价×星级；新增 SHOP_BASE_PRICE 常量；删除 calcSellPrice | `src/server/shop-generator.ts` | 1 |
| 3 | engine | 重写 Bot 生成器 | randomCard 移除费用逻辑，改为均匀随机选数值；generateStartingHand 移除全1费逻辑 | `src/server/bot-generator.ts` | 1 |
| 4 | types | 移除 golem 中 cost 字段 | BattleCardState 中删除 cost: number | `src/types/golem.ts` | 1 |
| 5 | engine | 移除战斗引擎中 cost | battle-resolver 移除 getCost 引用和 CardState.cost 字段 | `src/server/battle-resolver.ts` | 1,4 |
| 6 | engine | 移除卡牌详情中 cost | cardDetailCalculator 删除 cost 字段和相关计算 | `src/utils/cardDetailCalculator.ts` | 1 |
| 7 | store | 修改出售价公式 | sellCard 中 `getCost(card.number) * card.rank` → 引入 SHOP_BASE_PRICE；移除 getCost import | `src/stores/useAutoChessStore.ts` | 1,2 |
| 8 | frontend | 移除卡牌费用显示 | AcCardSlot 移除 `[{cost}]` 显示、getCost 引用和 cost class | `src/components/ac-card/AcCardSlot.tsx` | 1 |
| 9 | frontend | 移除费用相关样式 | 删除 `.ac-card__cost` 相关样式 | `src/components/ac-card/AcCardSlot.scss` | 8 |
| 10 | docs | 更新设计文档 | 删除/替换费用体系全部内容 | `docs/design.md` | 全部 |

### 验证方案

| 类型 | 描述 | 命令 |
|------|------|------|
| typecheck | 类型检查 | npm run typecheck |
| build | 前端构建 | npm run build |
| test | 服务端测试 | npm test |
| components | 组件测试 | npm run test:components |

### 风险点

| 风险 | 缓解措施 |
|------|---------|
| 旧存档读取时引用了已删除的类型 | 存档 SaveData 不包含 AcCost 字段，纯类型层面移除不影响运行时 |
| 统一基准价 3 金可能太贵/太便宜 | 原 1 费黑铁 2 金现在变 3 金稍贵，但原 5 费黑铁 10 金变 3 金大幅降价，整体经济更宽松；可在后续调整 |
| Bot 战斗力可能变化 | Bot 之前有费用偏向（天数越高用高费），改为均匀随机后所有数值等概率，Bot 强度可能微调但整体影响有限 |
