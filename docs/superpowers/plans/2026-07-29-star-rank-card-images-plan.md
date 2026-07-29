# 星级卡牌图片差异化 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 用程序化生成的星级边框图片替代纯 CSS 区分卡牌星级

**Architecture:** 依赖 Sharp 脚本将原图 + SVG 边框合成为 4 星级变体 PNG，检入 git。前端加载 URL 增加 rank 参数指向对应变体。

**Tech Stack:** Node.js Sharp, TypeScript, React

## Global Constraints

- 不改卡面原图（只叠加边框 SVG）
- 所有生成文件检入 git，不依赖 CI/CD
- 图片加载失败回退文本渲染不受影响
- 不引入新运行时依赖（Sharp 仅 devDependency）

---

### Task 1: 全量生成所有卡牌星级变体

**Files:**
- Run: `node scripts/generate-ranked-cards.mjs` (no args = full gen)
- Output: `public/assets/images/cards_ranked/*.png` (208 files)
- Output: `public/assets/images/cards_extracted_ranked/*.png` (208 files)

- [ ] **Step 1: 执行全量生成**

```bash
cd "E:\01 Code\AutoChess" && node scripts/generate-ranked-cards.mjs
```

Expected: 处理 52 张 HD 卡 + 52 张 Pixel 卡，各输出 208 文件，总计 416 文件。

- [ ] **Step 2: 验证文件完整性**

```bash
ls public/assets/images/cards_ranked/ | wc -l  # 应输出 208
ls public/assets/images/cards_extracted_ranked/ | wc -l  # 应输出 208
```

---

### Task 2: 更新 `asset-preloader.ts` — 支持 rank 参数

**Files:**
- Modify: `src/services/asset-preloader.ts`

**Interfaces:**
- Consumes: `AcRank` enum (from `src/types/card.ts`)
- Produces: `getPixelCardUrl(num, suit, rank?)`, `getHdCardUrl(num, suit, rank?)`, rank 化预加载路径

- [ ] **Step 1: 新增 rank 化 URL 生成函数**

在 `BASE_PIXEL` / `BASE_HD` 常量之后添加：

```typescript
const BASE_PIXEL_RANKED = '/assets/images/cards_extracted_ranked';
const BASE_HD_RANKED = '/assets/images/cards_ranked';
```

修改 `getPixelCardUrl` 和 `getHdCardUrl` 签名，可选 rank 参数：

```typescript
export function getPixelCardUrl(num: string, suit: string, rank?: number): string {
  const base = rank ? BASE_PIXEL_RANKED : BASE_PIXEL;
  const suffix = rank ? `_r${rank}` : '';
  return `${base}/${num}_${suit}${suffix}.png`;
}

export function getHdCardUrl(num: string, suit: string, rank?: number): string {
  const base = rank ? BASE_HD_RANKED : BASE_HD;
  const suffix = rank ? `_r${rank}` : '';
  return `${base}/${num}_${suit}${suffix}.png`;
}
```

- [ ] **Step 2: 新增 rank 化预加载路径**

在 `ALL_CARD_PATHS` 和 `PIXEL_CARD_PATHS` 之后，添加 rank 化路径：

```typescript
// HD rank 化路径 (3 套边框 × 52 张, r1 复用原图不单独预加载)
const HD_RANKED_PATHS: string[] = [];
for (const num of NUM_KEYS) {
  for (const suit of SUIT_KEYS) {
    for (const rank of [2, 4, 8]) {
      HD_RANKED_PATHS.push(`${BASE_HD_RANKED}/${num}_${suit}_r${rank}.png`);
    }
  }
}

// Pixel rank 化路径
const PIXEL_RANKED_PATHS: string[] = [];
for (const num of NUM_KEYS) {
  for (const suit of SUIT_KEYS) {
    for (const rank of [2, 4, 8]) {
      PIXEL_RANKED_PATHS.push(`${BASE_PIXEL_RANKED}/${num}_${suit}_r${rank}.png`);
    }
  }
}
```

更新总路径数组：

```typescript
const ALL_IMAGE_PATHS = [...ALL_CARD_PATHS, ...PIXEL_CARD_PATHS, ...HD_RANKED_PATHS, ...PIXEL_RANKED_PATHS];
```

注意：Iron (r=1) 复用原图，不单独预加载 r1 路径。

---

### Task 3: 更新 `AcCardSlot.tsx` — 传入 rank 到图片 URL

**Files:**
- Modify: `src/components/ac-card/AcCardSlot.tsx`

**Interfaces:**
- Consumes: `getPixelCardUrl(num, suit, rank)`, `getHdCardUrl(num, suit, rank)` from asset-preloader
- `card.rank` from AcCard prop

- [ ] **Step 1: 修改 `useCardImageUrl` 钩子传入 rank**

```typescript
function useCardImageUrl(card: AcCard): [string | null, () => void] {
  const [usePixel, setUsePixel] = useState(true);
  const numStr = numToStr(card.number);
  const suitStr = suitToPlural(card.suit);
  const url = usePixel
    ? getPixelCardUrl(numStr, suitStr, card.rank)
    : getHdCardUrl(numStr, suitStr, card.rank);
  const fallback = () => setUsePixel(false);
  return [url, fallback];
}
```

- [ ] **Step 2: 调整 CSS 星级边框辉光**

CSS 星级边框效果适度减弱（因为图片本身已带边框）。编辑 `AcCardSlot.scss`：

将 `.ac-card--rank-silver` 中的边框阴影从 0 0 28px 减为 0 0 14px：
```scss
.ac-card--rank-silver {
  border: 2px solid rgba(220, 225, 235, 0.55);
  box-shadow:
    0 0 12px rgba(210, 210, 220, 0.35),
    0 0 14px rgba(210, 210, 220, 0.12),    // 28→14
    inset 0 0 20px rgba(210, 210, 220, 0.08);
}
```

将 `.ac-card--rank-gold` 的辉光减弱：
```scss
.ac-card--rank-gold {
  border-color: rgba(251, 191, 36, 0.55);
  box-shadow:
    0 0 10px rgba(251, 191, 36, 0.50),
    0 0 14px rgba(251, 191, 36, 0.12),    // 24→14
    inset 0 0 20px rgba(251, 191, 36, 0.08);
}
```

将 `.ac-card--rank-rainbow` 的动画辉光减弱为静态微光：
```scss
.ac-card--rank-rainbow {
  border-color: rgba(219, 39, 119, 0.5);   // 固定红紫色，不动画
  box-shadow:
    0 0 8px rgba(219, 39, 119, 0.4),
    0 0 16px rgba(219, 39, 119, 0.15),
    inset 0 0 10px rgba(219, 39, 119, 0.06);
}
```

---

### Task 4: 更新 `AcBattleAnimator.tsx`

**Files:**
- Modify: `src/components/ac-battle/AcBattleAnimator.tsx`

- [ ] **Step 1: 修改 `getCardImageUrl` 函数传入 rank**

```typescript
function getCardImageUrl(card: AcCard): string {
  return getHdCardUrl(numToStr(card.number), suitToPlural(card.suit), card.rank);
}
```

---

### Task 5: 更新测试

**Files:**
- Modify: `src/components/ac-card/AcCardSlot.test.tsx`

- [ ] **Step 1: 更新 URL 断言**

将原断言 `'/assets/images/cards_extracted/A_spades.png'` 更新为包含 rank 参数：
```typescript
expect(img.getAttribute('src')).toBe('/assets/images/cards_extracted_ranked/A_spades_r4.png');
```

- [ ] **Step 2: 运行组件测试**

```bash
npm run test:components
```

Expected: 所有测试通过

---

### Task 6: 添加 npm scripts

**Files:**
- Modify: `package.json`

- [ ] **Step 1: 在 scripts 中添加生成命令**

```json
"generate:cards": "node scripts/generate-ranked-cards.mjs",
"generate:cards:samples": "node scripts/generate-ranked-cards.mjs --samples"
```

---

### Task 7: 提交代码

- [ ] **Step 1: 生成完整 416 文件**

```bash
node scripts/generate-ranked-cards.mjs
```

- [ ] **Step 2: 运行验证**

```bash
npm run typecheck
npm run test:components
```

- [ ] **Step 3: 提交**

```bash
git add -A
git commit -m "feat(card): add star-rank differentiated card images

- Generate 4-rank card variants via Sharp+Svg border overlay
- Silver: 6px silver gradient border
- Gold: 6px gold gradient border
- Rainbow: 6px red-purple gradient border
- Update asset-preloader with rank-aware URL functions
- Integrate rank param into AcCardSlot and AcBattleAnimator
- Reduce CSS border effects (images now carry rank info)
- Update component tests

Co-Authored-By: Claude <noreply@anthropic.com>"
```
