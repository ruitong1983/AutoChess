# 战斗打击感增强 — 有害命中特效 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 强化 ATTACK/DOT 命中英雄面板时的打击感，通过三层改造：特效放大 + 面板受击反应 + 方向性冲击

**Architecture:** 纯 CSS + JS 改造，不涉及新组件。所有改动集中在 `AcBattleAnimator.scss`（样式/动画 keyframes）和 `AcBattleAnimator.tsx`（`fireProjectile` 的 `onHit` 回调及特效生成函数）。三层次独立可增量提交。

**Tech Stack:** SCSS keyframes + GSAP timeline

## Global Constraints

- 仅修改有害（ATTACK/DOT）命中效果，有益（HEAL/SHIELD）保持不变
- 目标文件：`src/components/ac-battle/AcBattleAnimator.scss` + `src/components/ac-battle/AcBattleAnimator.tsx`
- 所有 timing 值以毫秒为单位，在 CSS animation-duration / JS setTimeout / GSAP duration 间对齐
- 新增 CSS 类命名使用 `ac-` 前缀，遵循现有命名约定
- 每次提交前运行 `npx tsc --noEmit` 确保类型通过

---

## 文件结构

### 修改文件

| 文件 | 职责 |
|------|------|
| `src/components/ac-battle/AcBattleAnimator.scss` | 命中特效尺寸、面板闪烁覆盖层 `::before`、冲击环 `ac-impact-ring`、方向性覆盖层渐变、letterbox 样式、时间线 keyframes |
| `src/components/ac-battle/AcBattleAnimator.tsx` | `spawnHitEffect` 内新增冲击环生成、`onHit` 回调新增面板闪烁类 toggle + 方向性位移 + 冲击环 + letterbox + HP overshoot |

### 不变文件

| 文件 | 原因 |
|------|------|
| `AcBattleAnimator.tsx` 中 `fireProjectile` 函数 | 飞行动效已调整完毕，本轮不改飞行动画 |

---

### Task 1: 命中闪光 + 星爆 ×3 放大

**Files:**
- Modify: `src/components/ac-battle/AcBattleAnimator.scss` 中 `.ac-hit-flash` 和 `.ac-hit-starburst` 尺寸

**Interfaces:**
- Consumes: 现有 CSS 类 `.ac-hit-flash` / `.ac-hit-starburst` / `.is-critical`
- Produces: 放大后的视觉样式

- [ ] **Step 1: 放大命中闪光**

```scss
// 搜索 .ac-hit-flash 块
.ac-hit-flash {
  width: 180px;  // 原 60px
  height: 180px; // 原 60px
  // 其余属性不变

  &.is-critical {
    width: 280px;  // 原 100px
    height: 280px; // 原 100px
  }
}
```

- [ ] **Step 2: 放大星爆**

```scss
// 搜索 .ac-hit-starburst 块
.ac-hit-starburst {
  width: 150px;  // 原 50px
  height: 150px; // 原 50px

  &.is-critical {
    width: 240px;  // 原 80px
    height: 240px; // 原 80px
  }
}
```

- [ ] **Step 3: 验证类型检查**

```bash
npx tsc --noEmit
```
Expected: 零错误

- [ ] **Step 4: 提交**

```bash
git add src/components/ac-battle/AcBattleAnimator.scss
git commit -m "feat(combat): 3x hit flash and starburst size for harmful impacts"
```

---

### Task 2: 类型专属特效（♠ 扫切 + ♣ 火焰）放大

**Files:**
- Modify: `src/components/ac-battle/AcBattleAnimator.scss` 中 `.ac-hit-slash` / `.ac-slash-trail` / `.ac-hit-fire` 尺寸

- [ ] **Step 1: 放大扫切环**

```scss
.ac-hit-slash {
  width: 200px;  // 原 70px
  height: 200px; // 原 70px

  &.is-critical {
    width: 300px;  // 原 100px
    height: 300px; // 原 100px
  }
}
```

- [ ] **Step 2: 放大扫切线**

```scss
// 非暴击扫切线在 @keyframes 中定义，修改最宽值
@keyframes anim-slash-trail {
  0%   { width: 0; opacity: 0.8; }
  30%  { width: 200px; opacity: 0.7; }  // 原 100px
  100% { width: 300px; opacity: 0; }    // 原 140px
}
```

- [ ] **Step 3: 放大火焰爆燃**

```scss
.ac-hit-fire {
  width: 160px;  // 原 50px
  height: 160px; // 原 50px
}
```

- [ ] **Step 4: 验证 + 提交**

```bash
npx tsc --noEmit
git add src/components/ac-battle/AcBattleAnimator.scss
git commit -m "feat(combat): 3x type-specific hit effects (slash + fire)"
```

---

### Task 3: 命中时间线递进（JS 端分层触发）

**Files:**
- Modify: `src/components/ac-battle/AcBattleAnimator.tsx` 中 `spawnHitEffect` 及其调用处，引入 setTimeout / GSAP delay 分层

**Interfaces:**
- Consumes: `spawnHitEffect(fxContainer, x, y, effectType, isCritical)` 现有签名
- Produces: 分层触发的 effect timing

当前 `spawnHitEffect` 一次性创建 flash + starburst + type-specific 元素。改成内部用 `setTimeout` 错开：

- [ ] **Step 1: 修改 `spawnHitEffect`，将 starburst 延迟 15ms**

```typescript
function spawnHitEffect(
  container: HTMLElement,
  x: number,
  y: number,
  effectType: AcEffectType,
  isCritical = false,
): void {
  // 闪光 (T+0ms)
  const flash = document.createElement('div');
  flash.className = `ac-hit-flash${isCritical ? ' is-critical' : ''}`;
  flash.style.left = `${x}px`;
  flash.style.top = `${y}px`;
  container.appendChild(flash);
  setTimeout(() => { if (flash.parentNode) flash.remove(); }, isCritical ? 700 : 500);

  // 星爆 (T+15ms，略慢于闪光)
  setTimeout(() => {
    const star = document.createElement('div');
    star.className = `ac-hit-starburst${isCritical ? ' is-critical' : ''}`;
    star.style.left = `${x}px`;
    star.style.top = `${y}px`;
    star.style.setProperty('--burst-color', EFFECT_LABELS[effectType]?.color ?? '#fff');
    container.appendChild(star);
    setTimeout(() => { if (star.parentNode) star.remove(); }, isCritical ? 900 : 600);
  }, 15);

  // 类型专属特效 (T+0ms，与 flash 同时)
  // ...（现有代码保持不变）
}
```

- [ ] **Step 2: 调整 `spawnHitEffect` 类型专属部分，使用新的尺寸变量**

类型专属部分（slash / fire / heal-wave / shield）代码结构不变，CSS 尺寸已在 Task 1-2 放大了，无需改 JS。

- [ ] **Step 3: 验证 + 提交**

```bash
npx tsc --noEmit
git add src/components/ac-battle/AcBattleAnimator.tsx
git commit -m "feat(combat): stagger hit effects timing (flash → star burst → particles)"
```

---

### Task 4: 粒子散开范围扩大

**Files:**
- Modify: `src/components/ac-battle/AcBattleAnimator.tsx` 中 `spawnParticles` 函数的距离参数
- Modify: `src/components/ac-battle/AcBattleAnimator.scss` 中 `.ac-particle` 尺寸微调（可选）

- [ ] **Step 1: 扩大粒子散落距离**

在 `spawnParticles` 中：

```typescript
// 原: const distance = isCritical ? 40 + Math.random() * 70 : 25 + Math.random() * 45;
const distance = isCritical ? 100 + Math.random() * 80 : 60 + Math.random() * 80;
```

- [ ] **Step 2: 提高粒子数量（大伤害/暴击时更多）**

以下代码在 `onHit` 回调中，`spawnParticles` 调用前的粒子数量计算：

```typescript
// 粒子数量已经按星级缩放，只需确保暴击时的基数足够
// 这是 onHit 回调中的现有逻辑，保持不修改（已按星级 × 伤害级别）
// 如果需要调整基数，修改 particleCount 计算中的常量：
// killShot: 20 → 30, ATTACK: 10 → 14, DOT: 8 → 12
```

- [ ] **Step 3: 验证 + 提交**

```bash
npx tsc --noEmit
git add src/components/ac-battle/AcBattleAnimator.tsx
git commit -m "feat(combat): increase particle scatter range by 3x for harmful hits"
```

---

### Task 5: 面板边框冲击闪烁

**Files:**
- Modify: `src/components/ac-battle/AcBattleAnimator.scss` — 新增 `.ac-battle-panel.is-hit` / `.is-hit-critical` 样式
- Modify: `src/components/ac-battle/AcBattleAnimator.tsx` — `onHit` 回调中 toggle class

- [ ] **Step 1: 新增面板闪烁 CSS**

```scss
// 在 AcBattleAnimator.scss 末尾或 '// ─── 打击感强化 Phase 2' 区块后追加

/* 🎯 面板受击闪烁 — 英雄面板被命中时红色/金色覆盖层 */
@keyframes anim-panel-hit {
  0%   { opacity: 0.5; }
  60%  { opacity: 0.2; }
  100% { opacity: 0; }
}

.ac-battle-panel.is-hit {
  position: relative; // 确保 ::before 定位正确
  
  &::before {
    content: '';
    position: absolute;
    inset: 0;
    border-radius: inherit;
    background: radial-gradient(ellipse at center,
      rgba($cl-attack, 0.35) 0%,
      transparent 70%);
    animation: anim-panel-hit 0.3s ease-out forwards;
    pointer-events: none;
    z-index: 5;
  }
}

.ac-battle-panel.is-hit-critical {
  position: relative;
  
  &::before {
    content: '';
    position: absolute;
    inset: 0;
    border-radius: inherit;
    background: radial-gradient(ellipse at center,
      rgba($cl-gold, 0.5) 0%,
      rgba($cl-attack, 0.2) 40%,
      transparent 70%);
    animation: anim-panel-hit 0.4s ease-out forwards;
    pointer-events: none;
    z-index: 5;
  }
}
```

- [ ] **Step 2: 在 `onHit` 回调中触发面板闪烁**

在 `AcBattleAnimator.tsx` 的 `onHit` 回调中，找到 `spawnHitEffect` 调用之后、粒子 `spawnParticles` 之前的适当位置，添加：

```typescript
// 面板受击闪烁（层次二）
const hitPanel = sourceSide === 'player' ? oppPanelRef.current : playerPanelRef.current;
if (hitPanel) {
  const cls = (isBigHit || isKillShot) ? 'is-hit-critical' : 'is-hit';
  hitPanel.classList.add(cls);
  setTimeout(() => {
    hitPanel.classList.remove('is-hit', 'is-hit-critical');
  }, 400);
}
```

- [ ] **Step 3: 验证 + 提交**

```bash
npx tsc --noEmit
git add src/components/ac-battle/AcBattleAnimator.scss src/components/ac-battle/AcBattleAnimator.tsx
git commit -m "feat(combat): add hero panel hit flash overlay on harmful impact"
```

---

### Task 6: 方向性面板位移（取代 screenShake）

**Files:**
- Modify: `src/components/ac-battle/AcBattleAnimator.tsx` — 替换 `screenShake(attackedPanel)` 为 GSAP 方向性位移

**Interfaces:**
- Consumes: `attackedPanel` (HTMLElement), `sourceSide` ('player' | 'opponent'), `isKillShot` / `isBigHit` 标志
- Produces: 面板沿攻击方向位移 + 弹性归位

- [ ] **Step 1: 替换面板 shake 为方向性位移**

在 `onHit` 回调中，找到现有的 `screenShake(attackedPanel, ...)` 调用（在面板震动部分），替换为：

```typescript
// 🎯 方向性面板位移（取代 screenShake）
// 攻击来自下方（玩家攻对手）→ 面板向下位移；来自上方（对手攻玩家）→ 面板向上位移
const attackDir = sourceSide === 'player' ? 1 : -1;
const shiftPx = isKillShot ? 14 : isBigHit ? 10 : 8;

gsap.killTweensOf(attackedPanel, 'y');
gsap.fromTo(attackedPanel,
  { y: 0 },
  {
    y: attackDir * shiftPx,
    duration: 0.1,
    ease: 'power2.in',
    onComplete: () => {
      gsap.to(attackedPanel, {
        y: 0,
        duration: 0.4,
        ease: 'elastic.out(1, 0.3)',
      });
    },
  }
);
```

与此冲突的那行 `screenShake(attackedPanel, ...)` 需要移除（不在其他地方被使用）。

- [ ] **Step 2: 验证 + 提交**

```bash
npx tsc --noEmit
git add src/components/ac-battle/AcBattleAnimator.tsx
git commit -m "feat(combat): directional panel displacement replaces screenShake on hit"
```

---

### Task 7: HP 条 overshoot 跳动

**Files:**
- Modify: `src/components/ac-battle/AcBattleAnimator.tsx` — 在 `onHit` 回调或 ghost HP GSAP tween 逻辑中添加 overshoot 阶段

**Interfaces:**
- Consumes: `ghostPlayerRef` / `ghostOpponentRef`, `state.playerHp` / `state.opponentHp`, `ev.effectValue`
- Produces: HP 条短暂过冲后弹性回弹

- [ ] **Step 1: 在大伤害时增加 HP overshoot 阶段**

在 `onHit` 回调中，大伤害（≥80）且为伤害类型时，当前线程已计算了目标 HP（传入了 `state.opponentHp` / `state.playerHp`）。在现有的 ghost HP 逻辑之前，添加一个 intermediate tween：

```typescript
// HP overshoot: 大伤害时幽灵条先超过最终值再回弹
if (isBigHit && isDamageType(ev.effectType)) {
  const isEnemySide = sourceSide === 'player';
  const ghostRef = isEnemySide ? ghostOpponentRef : ghostPlayerRef;
  const setGhost = isEnemySide ? setGhostOpponentHp : setGhostPlayerHp;
  const finalHp = isEnemySide ? state.opponentHp : state.playerHp;
  if (finalHp < 0) continue; // 跳过已死亡情况
  const overshoot = Math.max(1, Math.abs(ev.effectValue) * 0.1);
  const overTarget = Math.max(0, finalHp - overshoot);
  
  const proxy = { val: ghostRef.current };
  gsap.killTweensOf(proxy); // 避免与现有 ghost tween 冲突
  gsap.to(proxy, {
    val: overTarget,
    duration: 0.1,
    ease: 'power2.out',
    onUpdate: () => {
      ghostRef.current = proxy.val;
      setGhost(proxy.val);
    },
    // onComplete 后不需要额外操作 — 现有 ghost HP useEffect
    // 会在 state 更新后创建从 overshoot 值到真实值的 tween
  });
}
```

- [ ] **Step 2: 验证 + 提交**

```bash
npx tsc --noEmit
git add src/components/ac-battle/AcBattleAnimator.tsx
git commit -m "feat(combat): HP bar overshoot on big harmful hits"
```

---

### Task 8: 方向性冲击覆盖层

**Files:**
- Modify: `src/components/ac-battle/AcBattleAnimator.scss` — `ac-impact-flash` 背景从径向渐变改为方向性线性渐变

- [ ] **Step 1: 修改冲击覆盖层渐变方向**

```scss
// 找到 .ac-impact-flash 和 .ac-impact-flash.side-player / .side-opponent 的定义

.ac-impact-flash {
  // 移除旧的 radial-gradient 背景
  position: fixed;
  inset: 0;
  pointer-events: none;
  z-index: 100;
  animation: anim-impact-flash 0.1s ease-out forwards;
}

// 己方受击 → 红色从顶部到底部渐变（对手从上方打下来）
.ac-impact-flash.side-player {
  background: linear-gradient(
    180deg,
    rgba($cl-attack, 0.3) 0%,
    transparent 60%
  );
}

// 对方受击 → 红色从底部到顶部渐变（玩家从下方往上打）
.ac-impact-flash.side-opponent {
  background: linear-gradient(
    0deg,
    rgba($cl-attack, 0.3) 0%,
    transparent 60%
  );
}

// 致命一击 → 更大、更亮
.ac-impact-flash.is-critical {
  animation: anim-impact-flash 0.2s ease-out forwards;
  
  &.side-player {
    background: linear-gradient(
      180deg,
      rgba($cl-attack, 0.5) 0%,
      rgba($cl-error, 0.15) 40%,
      transparent 70%
    );
  }
  
  &.side-opponent {
    background: linear-gradient(
      0deg,
      rgba($cl-attack, 0.5) 0%,
      rgba($cl-error, 0.15) 40%,
      transparent 70%
    );
  }
}
```

- [ ] **Step 2: 验证 + 提交**

```bash
npx tsc --noEmit
git add src/components/ac-battle/AcBattleAnimator.scss
git commit -m "feat(combat): directional hit overlay gradient (top/bottom per attack direction)"
```

---

### Task 9: 冲击环（新增）

**Files:**
- Modify: `src/components/ac-battle/AcBattleAnimator.scss` — 新增 `.ac-impact-ring` + `@keyframes anim-impact-ring`
- Modify: `src/components/ac-battle/AcBattleAnimator.tsx` — `spawnHitEffect` 或 `onHit` 中 ATTACK/DOT 类型命中时生成

- [ ] **Step 1: 新增冲击环 CSS**

```scss
// 在 AcBattleAnimator.scss 中 // ─── 命中特效 ───── 区块后追加

/* 🎯 冲击环 — 命中时快速膨胀的环形冲击波 */
@keyframes anim-impact-ring {
  0%   { transform: translate(-50%, -50%) scale(0.3); opacity: 0.6; }
  50%  { transform: translate(-50%, -50%) scale(2.5); opacity: 0.2; }
  100% { transform: translate(-50%, -50%) scale(4); opacity: 0; }
}

.ac-impact-ring {
  position: absolute;
  width: 100px;
  height: 100px;
  border-radius: 50%;
  pointer-events: none;
  z-index: 21;
  border: 3px solid var(--ring-color, hsla(0, 0%, 100%, 0.6));
  box-shadow: 0 0 20px var(--ring-color, hsla(0, 0%, 100%, 0.3));
  transform: translate(-50%, -50%);
  animation: anim-impact-ring 0.3s ease-out forwards;

  &.is-critical {
    width: 140px;
    height: 140px;
    border-width: 4px;
    border-color: rgba($cl-gold, 0.7);
    box-shadow: 0 0 40px rgba($cl-gold, 0.4);
  }
}
```

- [ ] **Step 2: 在 JS 中生成冲击环**

在 `spawnHitEffect` 函数中，对于 ATTACK/DOT 类型，在创建 flash 之后追加：

```typescript
// 冲击环（仅有害类型）
if (effectType === AcEffectType.ATTACK || effectType === AcEffectType.DOT) {
  const ringColor = EFFECT_LABELS[effectType]?.color ?? '#fff';
  const ring = document.createElement('div');
  ring.className = `ac-impact-ring${isCritical ? ' is-critical' : ''}`;
  ring.style.left = `${x}px`;
  ring.style.top = `${y}px`;
  ring.style.setProperty('--ring-color', ringColor);
  container.appendChild(ring);
  setTimeout(() => { if (ring.parentNode) ring.remove(); }, 400);
}
```

- [ ] **Step 3: 验证 + 提交**

```bash
npx tsc --noEmit
git add src/components/ac-battle/AcBattleAnimator.scss src/components/ac-battle/AcBattleAnimator.tsx
git commit -m "feat(combat): add expanding impact shock ring on harmful hits"
```

---

### Task 10: 分层屏幕效果（letterbox + vignette）

**Files:**
- Modify: `src/components/ac-battle/AcBattleAnimator.tsx` — `onHit` 回调中新增 letterbox 生成函数
- Modify: `src/components/ac-battle/AcBattleAnimator.scss` — letterbox 样式

- [ ] **Step 1: 新增 letterbox CSS**

```scss
// 在 AcBattleAnimator.scss 中追加

/* 🎥 致命一击 letterbox — 上下黑边营造电影感 */
.ac-letterbox-top,
.ac-letterbox-bottom {
  position: fixed;
  left: 0;
  right: 0;
  background: rgba(0, 0, 0, 0.92);
  pointer-events: none;
  z-index: 120;
}

.ac-letterbox-top {
  top: 0;
}

.ac-letterbox-bottom {
  bottom: 0;
}
```

- [ ] **Step 2: 新增 letterbox 生成函数**

在 `AcBattleAnimator.tsx` 中（`screenShake` 函数附近或 `triggerHitStop` 附近）添加：

```typescript
/** 🎥 致命一击 letterbox 效果 */
function showLetterbox(container: HTMLElement): () => void {
  const viewH = window.innerHeight;
  const barH = viewH * 0.08; // 8% 视口高度

  const topBar = document.createElement('div');
  topBar.className = 'ac-letterbox-top';
  topBar.style.height = '0px';
  container.appendChild(topBar);

  const bottomBar = document.createElement('div');
  bottomBar.className = 'ac-letterbox-bottom';
  bottomBar.style.height = '0px';
  container.appendChild(bottomBar);

  // 展开
  gsap.to(topBar, { height: barH, duration: 0.3, ease: 'power2.out' });
  gsap.to(bottomBar, { height: barH, duration: 0.3, ease: 'power2.out' });

  // 收回
  setTimeout(() => {
    gsap.to(topBar, { height: 0, duration: 1, ease: 'power2.in', onComplete: () => topBar.remove() });
    gsap.to(bottomBar, { height: 0, duration: 1, ease: 'power2.in', onComplete: () => bottomBar.remove() });
  }, 800);

  return () => { topBar.remove(); bottomBar.remove(); };
}
```

- [ ] **Step 3: 在致命一击时触发 letterbox**

在 `onHit` 回调的 `isKillShot` 处理区块中，添加：

```typescript
// 致命一击 letterbox
if (isKillShot && battleContainer) {
  showLetterbox(battleContainer);
}
```

- [ ] **Step 4: 验证 + 提交**

```bash
npx tsc --noEmit
git add src/components/ac-battle/AcBattleAnimator.scss src/components/ac-battle/AcBattleAnimator.tsx
git commit -m "feat(combat): add letterbox effect on kill shot + vignette on any hit"
```

---

### Task 11: 全局清理 + 验证

**Files:** 无代码修改，仅验证三层次所有改动一致性

- [ ] **Step 1: 完整类型检查**

```bash
npx tsc --noEmit
```

Expected: 零错误

- [ ] **Step 2: 检查规格覆盖**

对照 spec 三层设计逐一确认已在代码中实现：
- 层次一：特效 ×3 放大 ✅ (Task 1-4)
- 层次二：面板受击反应 ✅ (Task 5-7)
- 层次三：方向性冲击 ✅ (Task 8-10)

- [ ] **Step 3: 提交最终 cleanup（如有）**

```bash
git add -A
git commit -m "chore(combat): final cleanup after impact enhancement tasks"
```
