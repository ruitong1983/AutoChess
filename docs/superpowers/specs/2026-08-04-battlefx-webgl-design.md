# ♟️ BattleFX WebGL 动效优化 — 设计文档

> **日期**：2026-08-04 ｜ **状态**：✅ 已实施 ｜ **关联**：`docs/design.md`、`DESIGN.md`、`tarot-main.js`（Three.js 技术验证原型）

## 0. 背景与目标

游戏前端 `src/` 目前**零 WebGL**——`three@0.185.1` 已安装未接入，全部动效依赖 DOM+GSAP+CSS keyframes。现有战斗特效存在三处瓶颈：

1. **粒子数量受限**：`AcBattleAnimator.tsx` 的 `MAX_PARTICLES=60`，DOM 建销 + GC 压力在 1080p 上观感稀疏
2. **全 2D 无立体光效**：投射物/粒子/命中特效都是 CSS transform 平面运动
3. **视觉语言不统一**：像素卡/像素字体/星级像素边框是硬边像素风，但战斗特效是圆点柔光/径向渐变/blur（`AcBattleAnimator.scss`），风格割裂

**目标**：引入 Three.js 作为战斗特效 WebGL 渲染层，将战斗特效升级为**硬边像素风格**（与像素卡同频）+ 高密度 GPU 粒子 + 自走棋扑克专属"酷炫"组合特效。

### 决策记录

| # | 决策 | 选择 | 依据 |
|---|------|------|------|
| D1 | 覆盖范围 | **战斗特效 WebGL 化**，卡牌保持 DOM+GSAP | 风险最低、收益最大；卡牌 UI（CD 水位/星级/拖拽）不适合 WebGL |
| D2 | 视觉方向 | **像素保持**（硬边、色板锁定、posterize） | 项目 Pixel Candy 主题；现有柔光特效是割裂源 |
| D3 | 架构 | **方案 A：单体渲染器服务 + 命令式 API** | 对齐 SoundManager/RankParticleSystem 单例模式；React 零重渲染 |
| D4 | 像素画布 | **`setPixelRatio(1)` + `image-rendering: pixelated`**，粒子 snap 整数 CSS px | 与像素卡（低分上采样，texel≈2-4px）同一像素网格 |
| D5 | 酷炫增强包 | **全收 K1/K3/K4/K5**（纯前端，无引擎改动） | 见 §5 |

## 1. 架构总览

### 1.1 新模块

```
src/services/battle-fx/                    ← 新模块（对齐 SoundManager 单例模式）
├─ BattleFxRenderer.ts   单例：WebGLRenderer + Scene + OrthographicCamera + 渲染循环
│                         命令式 API：
│                         projectile() / burst() / flash() / ring()
│                         / slash() / healWave() / hexShield() / burnRing()
│                         / spectrumBeam() / windowSalvo() / pixelShatter() / noiseVignette()
│                         / setTimeScale() / attach() / detach() / clear()
│                         readonly enabled: boolean
├─ ProjectilePool.ts     投射物池（≤24 billboard quad，CPU 推进，onHit 回调）
├─ ParticleSystem.ts     GPU 粒子系统（THREE.Points ×1，shader 驱动生命周期，池上限 4096）
├─ params.ts             纯函数：spawn 参数生成（速度/颜色/寿命/形状分布）
├─ palette.ts            纯函数：Pixel Candy 色板映射 + posterize 量化
├─ shaders.ts            像素风 ShaderMaterial 工厂（各特效变体）
├─ types.ts              命令参数类型（FxProjectile / FxBurst / FxRing / FxFlash ...）
└─ index.ts              单例导出 + __BATTLEFX__ 调试钩子
```

### 1.2 集成方式（AcBattleAnimator 改动最小化）

战斗动画器的**事件循环原样保留**——它仍计算 sourcePos/targetPos、Slot 错帧、Hit-Stop、慢动作、伤害合并。仅两处改动：

1. 三个 spawn 函数改为分支调用（WebGL 可用时走 fx，否则走现有 DOM 特效兜底）：

```ts
// AcBattleAnimator.tsx 改动示意
if (fx.enabled) {
  fx.projectile({ from, to, type, rank, slotDelay, isKillShot, onHit }); // onHit 内保留 SoundManager
  fx.burst({ x, y, type, count: particleCount, critical });
} else {
  fireProjectile(...); spawnParticles(...); spawnHitEffect(...); // 现有代码不变
}
```

2. 战斗时钟每帧同步时间缩放（Hit-Stop / 慢动作）：

```ts
// 渲染器按此缩放 dt，粒子与 DOM 卡牌动作完全同步冻结/慢放
fx.setTimeScale(isHitStop ? 0 : slowMoRef.current?.factor ?? 1);
```

### 1.3 渲染器内部结构

```
BattleFxRenderer
├─ WebGLRenderer({ alpha: true })          // 透明清屏，DOM 卡牌透出
├─ Scene + OrthographicCamera              // 世界单位 = CSS px
├─ ProjectilePool  (≤24 quad, CPU 推进)
├─ ParticleSystem   (Points ×1, GPU 仿真)
├─ 专用 mesh：ring / hex / spectrum 等     // 少数特效用专用几何 + shader
├─ rAF 循环：activeCount===0 时跳过渲染
└─ attach(canvas) / detach() / clear()    // 幂等，React 管理 <canvas> 生命周期
```

## 2. 渲染管线（像素保真）

### 2.1 相机与坐标

- `OrthographicCamera`，容器中心为原点：`camera.left=-W/2, right=W/2, top=H/2, bottom=-H/2`（复用 `tarot-main.js` 坐标法）
- `ResizeObserver` 监听 `.ac-animator__fx-container` → 更新相机与 renderer size
- 坐标映射 `domToWorld(x, y) → { x-W/2, -(y-H/2) }`：现有 `getCardCenter/getHeroPanelCenter` 容器相对坐标直接喂入，**不改命中判定逻辑**

### 2.2 画布与像素网格（D4）

- 一个透明 `<canvas>` 绝对定位于 fx-container 内
- **`renderer.setPixelRatio(1)`**：backing store = CSS px，`image-rendering: pixelated` 上采样——与像素卡同一像素网格
- **粒子位置/尺寸 snap 到整数 CSS px**：发射时 `Math.round()`，杜绝半像素模糊
- `gl_FragCoord` 取整，`gl_PointSize` 以 CSS px 计

### 2.3 渲染循环与时间同步

- 渲染器持有唯一 rAF；`activeCount === 0` 时跳过渲染（省 GPU）；战斗结束 `clear()` 后停
- `uTime` 按 `dt × timeScale` 累积；Hit-Stop 时 `timeScale=0` → 粒子冻结，与 DOM 完全同步
- prefers-reduced-motion 时完全不驱动（调用方已门控）

### 2.4 降级链（对齐 tarot 哲学）

1. `WebGLRenderer` 构造失败 → `fx.enabled=false` → 走现有 DOM 特效
2. shader 编译错误（`renderer.debug.onShaderError`，tarot 同款）→ 同上
3. prefers-reduced-motion → 不调用 fx
4. **现有 DOM 特效代码永久保留为兜底**，且 spawn 参数与 fx 共享 `params.ts`，避免两套视觉漂移

## 3. 特效迁移目录

> **原则**：所有「几何/粒子类」特效 → WebGL；所有「文字/UI 类」特效 → 留在 DOM。

| 现有 DOM 特效 | 处理 | WebGL 实现 | 像素形状 |
|---|---|---|---|
| `fireProjectile` 投射物 | ✅ 迁移 | ProjectilePool billboard quad，顶点着色器弧线（复用 `calcArcY` 数学） | ♠快弧旋转方块 / ♥柔弧心形 / ♦六边形 / ♣旋转短条 |
| `spawnParticles` 粒子 | ✅ 迁移 | GPU 粒子，60→300-800/次，critical ×2 | 花色硬边形状（♠菱形 / ♥方块 / ♦小方块 / ♣短条火星） |
| flash 闪光 | ✅ 迁移 | 硬边星形/方形，posterize 2 阶 | 方形 + 内缩星形 |
| slash 扫切 | ✅ 迁移 | 着色器像素斜线/菱形 | clip-path 同款菱形 |
| heal wave + sparkle | ✅ 迁移 | 像素波浪圆环 + 上升星尘（并入 burst） | 阶梯量化圆环 |
| shield hex + 碎片 | ✅ 迁移 | 六边形框架 + 顶点旋转碎片（shader 自旋+重力） | 硬边六边形 |
| impact ring | ✅ 迁移 | 硬边像素环（posterize 环形渐变） | 半径阶梯量化（抖动锯齿） |
| fire burst + ember | ✅ 迁移 | 火星升腾粒子（shader 重力） | 短条/方块 |
| burn ring（DoT 环绕）| ✅ 迁移 | 环绕卡牌的旋转像素环（映射 slot→世界坐标） | **NES 色带循环** + 阶梯量化 |
| starburst emoji 💥 | ⛔ 留 DOM | — | emoji 是字符渲染，WebGL sprite 化收益低 |
| hero-float 伤害飘字 | ⛔ 留 DOM | — | WebGL 无字体引擎 |
| 屏幕震动 / 面板受击 / HP overshoot | ⛔ 留 DOM | — | 作用于战斗容器，canvas 随之动 |
| CD 水位 / 星级辉光 / 蓄力 | ⛔ 留 DOM | — | 卡牌 UI 层 |

## 4. 像素 Shader 规范（D2）

所有特效 ShaderMaterial 遵循统一像素规范：

1. **硬边**：无 alpha 渐变过渡；`gl_FragCoord` 取整；sprite 为纯色块
2. **色板锁定**：颜色在发射层由 `palette.ts` 映射为 DESIGN.md §1 的 8 色 token（`suit-heart #ff7a8a` / `suit-diamond #60a5fa` / `suit-spade #1c1c2a` / `suit-club #34d399` / `battle-attack/heal/shield/dot` 同源），shader 内不再产生任意色
3. **posterize + Bayer 抖动**：亮度过渡用 2-3 bit 阶梯 + `bayer4x4` 抖动代替渐变（复古像素关键手法）
4. **RGB 像素错位**：critical 命中时 R/B 通道偏移 1-2px（复古 CRT 味）
5. **NES 色带循环**：烧环/彩虹光谱用色相步进色带而非连续渐变

## 5. 酷炫增强包（D5）

### K1 — 窗口齐射爆发（纯前端，引擎零改动）
- 从现有事件流按 5-window 分组：同 window ≥3 张卡在 0.3s 内触发 → 窗口中心叠加像素齐射爆发 + 金色扫光
- 让玩家感知"阵型配合"，是扑克玩法可视化的核心加分
- 检测逻辑为纯函数放 `params.ts`，可单测

### K3 — 致命一击像素碎裂
- killShot Hit-Stop 冻结帧时，英雄面板区域爆出黑色像素碎块（WebGL 覆盖层 + shader 物理飞散），配合已有 letterbox 电影感

### K4 — 疲劳像素噪点 + 暗角
- 疲劳模式时 WebGL 叠加红色静态像素噪点 + 像素暗角（边缘阶梯变暗），强化危险信息
- 与现有疲劳倒计时 DOM 逻辑并存

### K5 — ★★★★ 彩虹光谱柱
- 彩虹卡触发时，硬边色带垂直扫过卡位（posterize 色带，非柔光），超越现有 DOM 光谱扫描

## 6. 生命周期

- **挂载**：React `<canvas>` 渲染后 `BattleFxRenderer.attach(canvasEl)`（幂等）
- **卸载**：`fx.clear()`（kill 全部特效）→ `fx.detach()` → `renderer.dispose()` 释放 geometry/material/context
- **React 18 StrictMode**：attach/detach 幂等（已持有 canvas 则复用，双跑安全）
- **窗口 resize**：ResizeObserver → renderer.setSize + camera.updateProjectionMatrix

## 7. 性能预算

| 项 | 预算 | 说明 |
|---|---|---|
| 投射物池 | ≤24 quad | CPU 推进琐碎 |
| 粒子池 | 4096 | 单 draw，GPU 仿真；满则环形覆盖最旧 |
| draw calls | ≤4 | 粒子 Points ×1 + 专用 mesh ×3 |
| 像素比 | 1（`setPixelRatio(1)`） | 像素风低分上采样 |
| 目标 | 1080p 60fps | 空态跳过渲染 |
| 清理 | 特效元素 shader 内 self-discard | 无 DOM 残留 |

## 8. 测试与验证

### 单测（vitest，`battle-fx/*.test.ts`）
- `palette.ts`：token 映射、posterize 量化边界
- `params.ts`：spawn 参数分布、K1 窗口齐射检测逻辑、效果→shader 参数映射
- 纯函数为主，不启动 WebGL

### 集成/调试钩子（对齐 `tarot-main.js` 的 `__TAROT__`）
```ts
window.__BATTLEFX__ = {
  enabled, particleCount, projectileCount, activeEffects,
  timeScale, drawCalls, poolUsage,  // 供 E2E 断言 Hit-Stop 冻结 / 粒子生成
};
```

### E2E
- 现有 13 个 Playwright 用例必须全绿（Chromium 内置 SwiftShader，battle 将真实走 fx WebGL 路径；**组件测试**在 jsdom 无 WebGL → `fx.enabled=false` 走 DOM 路径，`AcBattleAnimator.test.ts` 不受影响）
- 新增：battle 期间断言 `__BATTLEFX__.particleCount() > 0`
- 新增：`?fxFallback` 强制降级路径用例（断言 `fx.enabled=false` 且 DOM 特效仍生成）
- 新增：Hit-Stop 期间断言 `__BATTLEFX__.timeScale === 0`（时间冻结同步验证）

## 9. 实施阶段

| 阶段 | 内容 | 验收 |
|---|---|---|
| **P0 骨架** | 单例 + 画布挂载/卸载 + 正交相机 + resize + 循环 + `enabled` 检测 + 降级链 | 打开战斗，空透明画布无报错；`__BATTLEFX__.enabled` 正确 |
| **P1 投射物** | ProjectilePool + 迁移 `fireProjectile`（弧线/花色/rank 缩放/killShot 慢/onHit→音效/错帧/timeScale 冻结） | 投射物视觉与 DOM 版对照一致；Hit-Stop 冻结同步 |
| **P2 粒子核心** | ParticleSystem + burst/flash/ring + `params.ts`/`palette.ts` 共享化，迁移 `spawnParticles` 及命中几何类 | 2048 粒子 60fps；像素硬边无半像素 |
| **P3 花色专属 + 酷炫包** | slash/healWave/hexShield/fire + burnRing + K1/K3/K4/K5 | 全部特效像素化；酷炫包生效 |
| **P4 全链路验收** | `__BATTLEFX__` 断言、reduced-motion、降级路径、性能、E2E 全绿、`verify-all:e2e` | 全绿 + 文档同步（`update-docs`） |

## 10. 风险与对策

| 风险 | 对策 |
|---|---|
| WebGL 不可用 / shader 失败 | 永久 DOM 特效兜底 + `enabled` 检测 |
| 坐标对齐偏差 | 世界单位=CSS px + ResizeObserver + 与 DOM 特效对照验收 |
| timeScale 同步错位 | `setTimeScale` 接口 + `__BATTLEFX__.timeScale` 断言 |
| 高粒子性能 | 单 draw + 池上限 4096 + 空态跳帧 |
| 降级双路径视觉漂移 | `params.ts` 共享 spawn 参数，DOM 与 fx 同一分布 |
| emoji/文字无法 WebGL | 留 DOM（文字/emoji 是 UI 层） |
| React 18 StrictMode 双跑 | attach/detach 幂等 |

## 11. 非目标（YAGNI）

- ❌ 卡牌 3D 化（D1 排除）
- ❌ 商店/棋盘/仓库/英雄选择场景的 3D 化
- ❌ 牌型类型化大招（K2，需引擎 emit 牌型事件，改引擎红线，标为未来项）
- ❌ Bloom / 柔光 / 后处理全屏泛光（与像素风冲突）
- ❌ 3D 背景（`bg/pbr` 素材留作未来背景实验）
