---
name: star-rank-card-images
description: 通过构建脚本自动生成星级变体卡面图片，替代纯 CSS 边框区分星级
metadata:
  type: spec
  status: draft
---

# ♟️ 星级卡牌图片差异化方案

> 日期：2026-07-29
> 状态：设计稿 · 待实现

## 1. 动机

当前卡牌四星级（Iron/Silver/Gold/Rainbow）的区分仅依赖 CSS 边框、辉光和徽章，视觉区分度不足。用户反馈「边框效果看不太出来」。本方案通过 **生成不同图片文件** 来实现星级区分，让每张卡牌的星级身份嵌入素材本身。

## 2. 设计目标

- 每张卡牌每个星级加载不同的 PNG 图片
- 不改卡面原图，只叠加程序化生成的边框
- 保持原图质量，不引入额外手工素材
- 构建脚本自动化，一次运行生成全部 205 张变体

## 3. 实现方案

### 3.1 工具链

- **Sharp** (Node.js 原生图片处理库) — 读取原图、SVG 边框合成、输出 PNG
- `scripts/generate-ranked-cards.mjs` — 生成脚本

### 3.2 目录结构

```
public/assets/images/
├── cards/                          ← 原始 HD 卡 (52 张 + 6 牌背) 不变
│   ├── A_spades.png
│   └── ...
├── cards_extracted/                ← 原始像素卡 (52 张) 不变
│   ├── A_spades.png
│   └── ...
├── cards_ranked/                   ← 脚本产出 HD 星级变体 (52×4=208 张)
│   ├── A_spades_r1.png             ★ Iron（ = 原图拷贝）
│   ├── A_spades_r2.png             ★★ Silver
│   ├── A_spades_r4.png             ★★★ Gold
│   ├── A_spades_r8.png             ★★★★ Rainbow
│   └── ...
└── cards_extracted_ranked/         ← 脚本产出像素星级变体
    ├── A_spades_r1.png
    └── ...
```

**命名规则**: `{数值}_{花色}_r{rank值}.png`，rank 值对应 `AcRank` 枚举（1/2/4/8）。

### 3.3 各星级视觉效果

| 星级 | 边框效果 | 实现方式 |
|------|---------|---------|
| ★ Iron | 无边框（原图拷贝） | `copyFileSync` |
| ★★ Silver | 6px 银白金属渐变边框 | SVG linearGradient #eef2f6→#c0c8d4→#a8b2c0→#dce0e8 |
| ★★★ Gold | 6px 暖金渐变边框 | SVG linearGradient #fde68a→#d97706→#b45309→#f59e0b |
| ★★★★ Rainbow | 6px 红紫色渐变边框 | SVG linearGradient #f472b6→#ec4899→#db2777→#be185d |

所有星级均不修改卡面，仅叠加边框 SVG（通过 Sharp `composite` + `Buffer.from(svg)`）。

### 3.4 构建集成

```json
{
  "scripts": {
    "generate:cards": "node scripts/generate-ranked-cards.mjs",
    "generate:cards:samples": "node scripts/generate-ranked-cards.mjs --samples"
  }
}
```

生成的文件**检入 git**，新开发者克隆后直接可用，不依赖构建时生成。仅当原图文件更新时手动运行 `npm run generate:cards`。

### 3.5 增量生成

脚本会检测 `outDir` 中是否已存在目标文件，若存在则跳过（通过 `existsSync` 检查）。仅生成缺失或源图更新的文件。

## 4. 前端代码改动

### 4.1 `src/services/asset-preloader.ts`

**新增函数**:
```typescript
function getRankedCardUrl(num: string, suit: string, rank: number): string
```

返回 `cards_extracted_ranked/{num}_{suit}_r{rank}.png`。

**新增预加载路径**: 将 `cards_extracted_ranked/` 和 `cards_ranked/` 下的所有路径加入预加载清单。

**修改 `getPixelCardUrl`/`getHdCardUrl`**: 可选参数 `rank`，当提供时返回星级变体路径。

### 4.2 `src/components/ac-card/AcCardSlot.tsx`

`useCardImageUrl` 钩子传入 `card.rank`:
```typescript
const url = usePixel
  ? getPixelCardUrl(numStr, suitStr, card.rank)
  : getHdCardUrl(numStr, suitStr, card.rank);
```

**CSS 调整**: 保留星级 badge 和粒子效果作为辅助视觉，边框辉光效果适度减弱避免冲突。

### 4.3 `src/components/ac-battle/AcBattleAnimator.tsx`

`getCardImageUrl` 传入 `card.rank`:
```typescript
function getCardImageUrl(card: AcCard): string {
  return getHdCardUrl(numToStr(card.number), suitToPlural(card.suit), card.rank);
}
```

### 4.4 测试更新

`AcCardSlot.test.tsx` 中的 URL 断言需要从:
```
'/assets/images/cards_extracted/A_spades.png'
```
更新为:
```
'/assets/images/cards_extracted_ranked/A_spades_r4.png'
```
（r4 是测试用例中 AcRank.GOLD 的 rank 值）

## 5. 回退策略

- 图片加载失败 → 文本回退（现有机制不变）
- 若 `getRankedCardUrl` 返回的图片不可用，降级到对应的无星级原图
- 所有生成文件检入 git，不依赖 CI/CD 流程

## 6. 未涉及的范围

- 不改变战斗逻辑、游戏状态机、API
- 不改变 Card entity 数据结构
- 不引入新的外部依赖（Sharp 已锁定为 devDependency）
- 牌背图片（Card_back_01~06）不做星级变体
- HD 卡星级变体暂不接入代码（当前代码以像素卡为首选），仅生成素材备用

## 7. 验收条件

- [x] 5 张样卡效果经用户确认
- [ ] `npm run generate:cards` 产出全部 208 张变体
- [ ] 棋盘上不同星级牌加载正确图片
- [ ] 战斗动画中不同星级牌加载正确图片
- [ ] 图片加载失败回退文本渲染不受影响
- [ ] 组件测试通过
