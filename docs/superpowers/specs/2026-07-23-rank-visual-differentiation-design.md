# 🌟 星级卡牌视觉区分度设计

> 让 ★ 黑铁 → ★★★★ 彩虹每级在卡牌本体上有显著视觉差异

## 1. 概述

### 1.1 目标

在不改动卡面 PNG 素材、不改动组件架构的前提下，为 4 个星级（铁/银/金/虹）增加**边框差异化 + 卡面叠加光效 + GSAP 粒子动态**三维视觉区分，让玩家一眼能识别卡牌星级。

### 1.2 设计原则

- **渐进增强**：★ 铁无额外动效 → ★★★★ 虹最华丽，每级递增
- **零素材依赖**：全部使用 CSS + GSAP 实现，不新增图片/SVG 文件
- **性能可降级**：`prefers-reduced-motion` 时回退静态 CSS 边框
- **与现有体系兼容**：保留 `glow-iron/silver/gold/rainbow` CSS 类不变，在其之上叠加

## 2. 每级视觉规范

### 2.1 ★ 铁 (AcRank.IRON = 1)

| 维度 | 设计 |
|------|------|
| **边框** | 暗灰 1px `outline: 1px solid rgba(150,150,150,0.3)` + 现有 `glow-iron` box-shadow |
| **卡面光效** | 无 |
| **GSAP 粒子** | 无 |

> 铁是最低星级，保持朴素，不产生任何额外渲染开销。

### 2.2 ★★ 银 (AcRank.SILVER = 2)

| 维度 | 设计 |
|------|------|
| **边框** | 双层银框：`outline: 1px solid rgba(200,200,200,0.5)` + `box-shadow: 0 0 6px rgba(192,192,192,0.6)`，上边缘 `linear-gradient(180deg, rgba(255,255,255,0.15), transparent)` 模拟金属高光 |
| **卡面光效** | `::after` 伪元素半透明光晕层，白色斜角渐变 |
| **GSAP 动态** | 光晕缓扫（light sweep）：一个亮条从卡面左下到右上扫过，~2s 循环，`repeatDelay: 1.5s` |

### 2.3 ★★★ 金 (AcRank.GOLD = 4)

| 维度 | 设计 |
|------|------|
| **边框** | 金色 2px 边框 + `drop-shadow(0 0 8px #fbbf24)` + `linear-gradient(135deg, #b8860b, #fbbf24, #b8860b)` 渐变金属感 |
| **卡面光效** | `::after` 半透明金色辉光层，`radial-gradient(ellipse at 50% 80%, rgba(251,191,36,0.08), transparent 70%)` |
| **GSAP 动态** | 6-8 粒金色微尘从卡底浮升，随机水平偏移 ±12px，随机起始延迟 0.6-1.5s，上升 30-50px 后淡出，循环 |

### 2.4 ★★★★ 虹 (AcRank.RAINBOW = 8)

| 维度 | 设计 |
|------|------|
| **边框** | `border-image` 彩虹渐变 + `@property --angle` + `@keyframes` 色相位移 3s 循环：`conic-gradient(from var(--angle), #ff7a8a, #fbbf24, #34d399, #818cf8, #ff7a8a)` |
| **卡面光效** | `::before` 彩色光谱扫描层 + `::after` 呼吸光晕，`animation` 脉动 2s ease-in-out infinite |
| **GSAP 动态** | 12-16 彩色粒子（随机 HSL 色相）+ 光谱扫描线（从卡顶扫到底）+ 辉光脉动，全部循环 |

## 3. 技术架构

### 3.1 新增文件

`src/services/rank-particle-system.ts`

单例服务，封装所有星级相关的 GSAP 粒子动效：

```typescript
class RankParticleSystem {
  private particleCount: number = 0;
  private readonly MAX_PARTICLES = 120;

  /** 为指定卡牌创建星级粒子效果 */
  createParticles(cardEl: HTMLElement, rank: AcRank): GSAPTimeline | null;

  /** 销毁卡牌上的粒子 */
  destroyParticles(cardEl: HTMLElement): void;

  /** 银级：创建光晕缓扫 */
  private createLightSweep(cardEl: HTMLElement): GSAPTimeline;

  /** 金级：创建浮升粒子 */
  private createGoldParticles(cardEl: HTMLElement): GSAPTimeline;

  /** 虹级：创建彩色粒子 + 光谱扫描 */
  private createRainbowParticles(cardEl: HTMLElement): GSAPTimeline;

  /** 检查粒子池是否已满 */
  private canSpawn(): boolean;
}

export const rankParticleSystem = new RankParticleSystem();
```

### 3.2 修改文件

| 文件 | 改动 |
|------|------|
| `src/components/ac-card/AcCardSlot.tsx` | 引入 `rankParticleSystem`，`useEffect` 在 `card.rank` 变化时调用 `createParticles/destroyParticles` |
| `src/components/ac-card/AcCardSlot.scss` | +80 行：`.ac-card--rank-{iron/silver/gold/rainbow}` CSS 边框类 + `border-image` + `::after` 光晕层 + `.ac-rank-particle` 基础样式 + `@property --angle` + `@keyframes` |
| `DESIGN.md` | §1.7 补全新星级视觉效果规范 |

### 3.3 零改动文件

- `src/types/card.ts` — 星级枚举不变
- `src/server/battle-resolver.ts` — 不涉及战斗逻辑
- `src/stores/useAutoChessStore.ts` — 不涉及游戏状态
- `src/pages/Game.tsx` — 不涉及页面编排
- `package.json` — GSAP 已安装

## 4. 粒子生命周期

### 4.1 创建时机

`AcCardSlot` 组件挂载时，根据 `card.rank` 启动对应粒子：
- ★ 铁 → 不启动
- ★★ 银 → `createLightSweep()`
- ★★★ 金 → `createGoldParticles()`
- ★★★★ 虹 → `createRainbowParticles()`

依赖数组 `[card.rank]`，升级时自动重建。

### 4.2 销毁时机

- 组件 `unmount` → `destroyParticles(cardEl)`
- `card.rank` 变化 → 先 destroy 再 create
- 粒子移出 DOM → 自动停止关联动画

### 4.3 性能管理

| 机制 | 说明 |
|------|------|
| 粒子池上限 | 全局 `particleCount ≤ MAX_PARTICLES(120)` |
| 自动 GC | `destroyParticles` 清除所有关联 GSAP tween |
| 降级 | `prefers-reduced-motion: reduce` 时跳过所有 GSAP，仅保留静态 CSS 边框 |
| 可见范围 | 仅棋盘/仓库/商店中的卡牌启粒子，`AcCardDetail` 不启 |

## 5. CSS 边框实现

### 5.1 彩虹边框（@property + conic-gradient）

使用 CSS `@property` 注册自定义属性 `--angle` 以实现真正的色相过渡动画：

```scss
@property --angle {
  syntax: '<angle>';
  initial-value: 0deg;
  inherits: false;
}

.ac-card--rank-rainbow {
  outline: 2px solid transparent;
  border-image: conic-gradient(
    from var(--angle, 0deg),
    #ff7a8a, #fbbf24, #34d399, #818cf8, #ff7a8a
  ) 1;
  animation: rainbow-angle 3s linear infinite;
}

@keyframes rainbow-angle {
  to { --angle: 360deg; }
}
```

### 5.2 金色浮雕边框

```scss
.ac-card--rank-gold {
  outline: 2px solid #fbbf24;
  outline-offset: -1px;
  box-shadow:
    0 0 8px rgba(251, 191, 36, 0.4),
    inset 0 0 12px rgba(251, 191, 36, 0.06);
  &::before {
    content: '';
    position: absolute;
    inset: -2px;
    border-radius: inherit;
    background: linear-gradient(135deg, #b8860b, #fbbf24, #b8860b);
    z-index: -1;
    mask: linear-gradient(#fff 0 0) content-box, linear-gradient(#fff 0 0);
    mask-composite: exclude;
    -webkit-mask-composite: xor;
    padding: 2px;
  }
}
```

### 5.3 银色高光框

```scss
.ac-card--rank-silver {
  outline: 1px solid rgba(200, 200, 200, 0.5);
  box-shadow: 0 0 6px rgba(192, 192, 192, 0.4);
  &::before {
    content: '';
    position: absolute;
    top: 0; left: 0; right: 0;
    height: 40%;
    background: linear-gradient(180deg,
      rgba(255, 255, 255, 0.12),
      transparent);
    pointer-events: none;
    border-radius: inherit;
    z-index: 2;
  }
}
```

## 6. 粒子元素定义

每个 GSAP 粒子是一个独立 `<div>` 元素：

```html
<div class="ac-rank-particle" style="
  --px: 10px;
  --py: -30px;
  --color: #fbbf24;
  --size: 3px;
"></div>
```

```scss
.ac-rank-particle {
  position: absolute;
  width: var(--size, 3px);
  height: var(--size, 3px);
  border-radius: 50%;
  background: var(--color, #fbbf24);
  pointer-events: none;
  z-index: 5;
  will-change: transform, opacity;
  bottom: 0;
  left: 50%;
}
```

GSAP 动画每个粒子独立驱动：

```typescript
gsap.to(particleEl, {
  x: `+=${driftX}`,
  y: `-=${riseDistance}`,
  opacity: 0,
  duration: 0.8 + Math.random() * 0.6,
  ease: 'power1.out',
  delay: Math.random() * 0.5,
});
```

## 7. AcCardSlot.tsx 修改要点

在现有组件中增加 `useEffect`：

```typescript
// 星级粒子效果
useEffect(() => {
  const el = divRef.current;
  if (!el || !card) return;

  rankParticleSystem.createParticles(el, card.rank);
  return () => { rankParticleSystem.destroyParticles(el); };
}, [card?.rank]);
```

并将 `RANK_CLASS` 扩展为新 CSS 类名映射：

```typescript
const RANK_CLASS = {
  [AcRank.IRON]: 'glow-iron',
  [AcRank.SILVER]: 'glow-silver ac-card--rank-silver',
  [AcRank.GOLD]: 'glow-gold ac-card--rank-gold',
  [AcRank.RAINBOW]: 'glow-rainbow ac-card--rank-rainbow',
} as const;
```

## 8. 测试策略

| 测试类型 | 内容 |
|---------|------|
| **视觉确认** | 手动在 GalleryPage 中放置 4 张不同星级卡牌，肉眼确认视觉差异 |
| **GSAP 调用测试** | 单元测试验证 `createParticles` 按星级返回正确的 timeline |
| **降级测试** | `matchMedia('(prefers-reduced-motion: reduce)')` 时确认无 GSAP 报错 |
| **内存泄漏** | 组件反复 mount/unmount，确认无残留粒子元素 |

## 9. 未来扩展

- 粒子数可配置（设置面板 → 性能模式）
- 金色/虹色粒子路径可升级为 SVG 星形/菱形
- 卡牌出售/合成时可触发粒子爆散（复用现有粒子系统）
