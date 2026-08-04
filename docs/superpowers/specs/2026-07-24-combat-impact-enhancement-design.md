# 战斗打击感增强 — 有害命中特效设计

> 日期：2026-07-24
> 范围：ATTACK / DOT 命中英雄面板时的打击感强化
> 前提：投射物飞行动效已具备（双层次尾迹 + 示踪弹 + 抛物线弧线）

---

## 问题概述

当前有害（♠ ATTACK / ♣ DOT）命中英雄面板时，打击感不足。根因分析：

1. **命中特效尺寸太小** — 闪光 60px、星爆 50px、扫切环 70px，在 1920×1080 屏幕上占比过小
2. **英雄面板自身不"受伤"** — 面板边框/背景没有受击反应，只有 HP 条变化
3. **效果层次扁平** — 所有特效同时触发，没有"冲击→爆炸→碎片"的时间递进
4. **粒子散不开** — 散落范围 25-45px，视觉上像原地冒烟
5. **攻击来源方向未被利用** — 命中效果不体现"从哪打来"的空间关系

---

## 设计概览

```
层次一: 命中特效 ×3 放大 + 时间递进
层次二: 英雄面板受击反应（边框闪烁 + 方向性位移 + HP overshoot）
层次三: 方向性冲击（方向覆盖层 + 冲击环 + 分层屏幕效果）
```

---

## 层次一：命中特效 ×3 放大 + 时间递进

### 1.1 特效尺寸调整

| CSS 特效 | 当前尺寸 | 调整后 | 倍数 |
|----------|---------|--------|------|
| `ac-hit-flash`（命中闪光） | 60×60px | **180×180px** | ×3 |
| `ac-hit-starburst`（星爆） | 50×50px | **150×150px** | ×3 |
| `ac-hit-slash`（♠ 扫切环） | 70×70px | **200×200px** | ×3 |
| `ac-slash-trail`（♠ 扫切线） | 最宽 140px | **最宽 300px** | ×2+ |
| `ac-hit-fire`（♣ 火焰爆燃） | 50×50px | **160×160px** | ×3 |
| `ac-hit-shield`（护盾 — 不变） | 48×48px | 不变 | — |
| `ac-hit-heal-wave`（治疗 — 不变） | 50×50px | 不变 | — |

### 1.2 暴击增强

所有 `is-critical` 版本在放大基础上额外加强：

- 暴击闪光：180px → **280px**（暴击额外 +55%）
- 暴击星爆：150px → **240px**
- 暴击扫切环：200px → **300px**
- 暴击闪烁：opacity 从 0.8 提升到 1.0，持续时间延 50%

### 1.3 时间递进（重新安排命中时间线）

所有效果不再同时触发，改为分层时间线：

```
T+0ms    冲击覆盖层（全屏方向性闪白/红）— 已存在，加强
T+0ms    Hit-Stop 开始（100ms/大伤害 120ms/致命一击 160ms）
T+0ms    命中闪光 ac-hit-flash（180px，0.2s 迅速淡出）
T+15ms   类型专属特效（♠ 扫切环 200px、♣ 火焰 160px）
T+30ms   星爆 ac-hit-starburst（150px 旋转展开 0.3s）
T+50ms   粒子散开（范围扩大至 80-150px）
T+80ms   面板边框闪烁（见层次二）
T+100ms  Hit-Stop 结束
T+100ms  伤害浮字 + HP 条跳动
```

### 1.4 CSS 实现要点

```scss
.ac-hit-flash {
  width: 180px;
  height: 180px;
  // 原 60px
  animation: anim-hit-flash 0.25s ease-out forwards;

  &.is-critical {
    width: 280px;
    height: 280px;
    // 原 100px
  }
}

.ac-hit-starburst {
  width: 150px;
  height: 150px;
  // 原 50px
  animation: anim-star-burst 0.35s ease-out forwards;
  // 略慢于 flash 以便产生层次

  &.is-critical {
    width: 240px;
    height: 240px;
  }
}
```

---

## 层次二：英雄面板受击反应

### 2.1 面板边框冲击闪烁

通过 `ac-battle-panel` 新增 `::before` 覆盖层实现：

```scss
.ac-battle-panel.is-hit {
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
  }
}

@keyframes anim-panel-hit {
  0%   { opacity: 0.5; }
  60%  { opacity: 0.2; }
  100% { opacity: 0; }
}
```

暴击时使用金色调：
```scss
.ac-battle-panel.is-hit-critical {
  &::before {
    background: radial-gradient(ellipse at center,
      rgba($cl-gold, 0.5) 0%,
      rgba($cl-attack, 0.2) 40%,
      transparent 70%);
    animation: anim-panel-hit 0.4s ease-out forwards;
  }
}
```

#### 触发方式

在 `AcBattleAnimator.tsx` 的 `onHit` 回调中，在 `spawnHitEffect` 之后添加：

```typescript
// 面板受击闪烁
const hitPanel = sourceSide === 'player' ? oppPanelRef.current : playerPanelRef.current;
if (hitPanel) {
  hitPanel.classList.add(isBigHit || isKillShot ? 'is-hit-critical' : 'is-hit');
  setTimeout(() => {
    hitPanel.classList.remove('is-hit', 'is-hit-critical');
  }, 400);
}
```

### 2.2 方向性面板位移

取代当前的 `screenShake(attackedPanel)`（仅替换面板抖动部分，不涉及全局屏幕震动），改为方向性 GSAP 位移：

```typescript
// 攻击来自下方 → 面板向下位移 8px → 弹性恢复
// 攻击来自上方 → 面板向上位移 8px → 弹性恢复
const dir = sourceSide === 'player' ? 1 : -1; // 玩家攻对手=下, 对手攻玩家=上
const shiftPx = isKillShot ? 14 : isBigHit ? 10 : 8;

gsap.fromTo(attackedPanel,
  { y: 0 },
  {
    y: dir * shiftPx,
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

与面板闪烁同步触发，共同营造"挨打"感。

### 2.3 HP 条 overshoot 跳动

大伤害（≥80）时 HP 数值先超过最终值再回弹，模拟"打过头"的冲击感：

```
当前值 100 → 大伤害 45 → 
旧: 100 → 55 (instantly)
新: 100 → 50 (弹到 50 然后回弹到 55 最终值)
```

具体 overshoot 量 = `damage × 0.1`（额外多降伤害的 10%，0.1s 后回归真实值）。

通过修改 `ghostPlayerHp` 的 GSAP tween 目标值实现：
- Phase 1 (0-0.1s): ghost = `finalHp - overshoot`
- Phase 2 (0.1-0.4s): `gsap.to(ghost, finalHp)` 弹性归位

---

## 层次三：方向性冲击

### 3.1 方向性冲击覆盖层

当前 `ac-impact-flash` 是全屏径向渐变。改为方向性渐变：

```scss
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
```

暴击时通过 `is-critical` 增强 opacity。

### 3.2 冲击环扩展（新增 CSS）

在命中点生成一个快速膨胀的环形：

```scss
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
  border: 3px solid var(--ring-color, rgba(255, 255, 255, 0.6));
  box-shadow: 0 0 20px var(--ring-color, rgba(255, 255, 255, 0.3));
  transform: translate(-50%, -50%);
  animation: anim-impact-ring 0.3s ease-out forwards;
}
```

在 `spawnHitEffect` 中 ATTACK/DOT 类型命中时新增此元素。

### 3.3 分层屏幕效果

| 伤害等级 | 触发的屏幕效果 |
|---------|---------------|
| 任何伤害 > 0 | 屏幕边缘极淡红色 vignette（0.15s） |
| 大伤害 ≥ 80 | 当前红框效果，增强至 0.5s，更亮 |
| 致命一击 | 红框 + 上下 8% 黑边 letterbox（8% of viewport height，0.3s 展开→保持 0.5s→1s 收回） |

Letterbox 实现：

```typescript
// 创建上下两条黑边
const topBar = document.createElement('div');
const bottomBar = document.createElement('div');
// ... 样式 fixed, 黑色, 8% 高度
// GSAP: 0 → 8% height in 0.3s → 保持 0.5s → 收回
```

---

## 改动文件清单

| 文件 | 改动内容 |
|------|---------|
| `AcBattleAnimator.scss` | 命中特效尺寸调整 (6 处)、新增面板闪烁类、冲击环 keyframes、方向性覆盖层渐变、letterbox 样式 |
| `AcBattleAnimator.tsx` | `onHit` 回调新增面板闪烁触发、方向性位移替代 shake、冲击环生成、letterbox 生成、HP overshoot 逻辑 |
| `_hit-effects.scss` (如拆分) | 或直接在现有文件修改 |

---

## 成功标准

1. ATTACK/DOT 命中时英雄面板有明显"挨打"反应
2. 特效从命中点扩散到面板周围，不挤在小区域
3. 各效果有时间层次，不是一锅粥
4. 方向性覆盖层让玩家感知攻击从哪里来
5. 暴击/大伤害/致命一击有递进的视觉强度
