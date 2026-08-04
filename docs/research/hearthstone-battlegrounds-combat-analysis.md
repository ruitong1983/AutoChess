# ⚔️ 炉石传说酒馆战棋战斗动效分析 — 借鉴点评估

> **研究日期:** 2026-07-23
> **研究目的:** 深入分析炉石传说战棋模式的战斗动效设计，评估对本项目（扑克自走棋）可借鉴的设计模式和技术实现
> **研究方法:** 多人信息源交叉验证（Hearthstone Wiki / Fireplace / Blizzard 论坛 / GDC 演讲 / 社区分析 / 技术逆向工程）+ 自身代码比对
> **当前版本:** Phase 2 + 研究驱动 Phase 3 已实现

---

## 一、核心架构对比

### 1.1 服务器端确定性 + 客户端回放架构

**炉石战棋:**
战斗的全部数学结果在开始前由服务端预先计算出，客户端仅播放预计算结果的动画回放。玩家断线重连可以跳过战斗直接看结果。架构上是典型的"两栈分离"：
- **服务端逻辑栈** — 确定性模拟，Command Pattern，深度优先触发解析
- **客户端动画栈** — 纯视觉回放，独立于逻辑时间线

**我们目前:**
`battle-resolver.ts` 已经是纯函数式确定性模拟，生成 `BattleEvent[]` 和 `StateSnapshot[]`；`AcBattleAnimator` 基于事件时间线播放。**架构上已对齐。**

**借鉴点:**
| 概念 | 炉石做法 | 我们当前 | 可改进 |
|------|---------|---------|-------|
| 预计算 | 服务端完全预计算 | ✅ 纯函数预计算 events[] | — |
| 动画队列 | 客户端独立动画栈 | ✅ RAF 时间线 | 可增加动画队列管理（多命中排队） |
| 断线跳过 | 断线直接跳过战斗 | N/A（离线 PvP） | 可增加"跳过回放直接看结果"按钮 |
| 动态加速 | 慢速设备/FPS低时缩短动画 | ❌ 固定速度 | 可增加 FPS 自适应速度 |

### 1.2 死亡处理机制

**炉石战棋关键模式:**
```
每段同时触发事件结束后 → 
  1. Aura Update (Health/Attack) 
  2. Death Processing (移除 ≤0 HP，按上场顺序排序)
  3. Aura Update (Other，如瑞文/奥金尼)
```
- 所有效果在同阶段内**同时**结算，而非逐个顺序结算
- 0HP 以下的随从在效果窗口期内**仍然存在于场上**，其光环仍然生效
- 死亡随从**批量移除**后，亡语逐个入队处理
- 这一设计创造了"随从死而复生"的感觉，是死亡结算的核心美学

**我们目前:**
`battle-resolver.ts` 的 CD 时间线驱动方式与炉石不同：我们的战斗是按 CD 时间线逐个触发，同类事件可能在同一时间点批量处理。死亡是即时的（HP ≤ 0 即移除），没有"效果窗口"概念。

**借鉴点:**
```
📌 高价值改进：批量死亡处理窗口
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
当前 stateSnapshot 仅在各事件发生后记录最终状态。
增加"效果窗口期"的概念 → 在某个时间窗口内累积所有伤害，
窗口结束时批量应用 → 视觉上可以看到"大数字合并"的效果强化。
```

---

## 二、攻击顺序与节奏控制

### 2.1 攻击序列模式

| 维度 | 炉石战棋 | 本项目 |
|------|---------|-------|
| 出手顺序 | 左→右轮转（先手=随从多/随机） | CD 满自动触发（牌面数值决定频率） |
| 目标选择 | 随机（有嘲讽则强制嘲讽） | 💡 目前是随机选择对方非空格 |
| 同时触发 | 左→右交替，天然错开 | 多卡 CD 同时满 → 同时触发 |
| 新加入单位 | 插队到左→右轮转 | N/A（场上永久 9 张） |

**借鉴点:**
```
📌 关键启发：瀑布式出手
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
炉石的左→右轮转天然保证了出手不会扎堆。
我们已经实现了 slot × 8ms 瀑布错帧来缓解"同时触发"问题，
但可以更进一步：

1. 当多张牌的 CD 同时满时，插入"攻击队列"概念
   → 按 slot 顺序排队释放（而非同时飞弹）
   → 每卡间隔 100-150ms，制造"轮流出招"感

2. 增强当前错帧系统
   → 当前 8ms × slot 跨度仅 64ms（太短，肉眼几乎不可感知）
   → 调整为 50ms × slot → 跨度 400ms，肉眼清晰可见的出手顺序
```

### 2.2 战斗节奏缩放

**炉石教训:**
战斗动画时间直接占用商店时间（共享倒计时时钟）。长动画战斗（亡语连锁/跳蛙/全自动）会导致玩家失去大量购物时间。

**Blizzard 的解决方式（跳蛙补丁）:**
1. **渐进加速** — 战斗后期动画自动加速（重复亡语在第一次展示完整动画，后续加速）
2. **一次性动画** — "你知道那是什么了，所以加速"（同一个亡语后续不再完整播放）
3. **FPS 自适应** — 低帧率设备自动缩短/跳过部分动画
4. **终端技减速** — 战斗结束时暂时减速突出最后时刻

**我们目前:**
离线 PvP（快照对战），商店时间和战斗时间是独立的——理论上不存在"战斗占用商店时间"的问题。但战斗观看体验的节奏感仍然重要。

**借鉴点:**
```
📌 高价值改进：自适应节奏系统
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
炉石"一次性动画"概念非常适合我们：

1. 重复触发降级
   → 同一张卡在同一次战斗中第二次触发时
   → 飞弹动画缩短 50%（0.3s → 0.15s）
   → 粒子数量减半
   → 第三次开始仅显示数字，跳过飞弹

2. 战斗后期自动增速
   → 战斗进行到后 50%（按 totalTime 算）
   → 整体动画速度 ×1.25
   → 后 25% → ×1.5

3. 终端技仍保持慢动作（已在实现中 ✓）
```

---

## 三、视觉特效与"打感"系统

### 3.1 Hit-Stop 打击停顿

| 维度 | 炉石战棋 | 本项目 |
|------|---------|-------|
| 机制 | 帧冻结 + 冲击闪光 | ✅ 已实现 RAF pauseTotalRef |
| 普通攻击 | ~2-3 帧 (33-50ms) | ✅ 100ms |
| 大伤害 | ~4-6 帧 | ✅ 120ms |
| 致命一击 | ~8-10 帧 + 慢动作 | ✅ 160ms + 0.2x slowmo |
| 冲击覆盖层 | 全屏闪白/红 | ✅ ac-impact-flash |
| 音效同步 | 帧精准触发 | ✅ SoundManager.play |

**✅ 本项目在 Hit-Stop 层面已达到甚至超过炉石标准。**

### 3.2 VFX 分层设计（GDC 演讲启发）

**炉石 VFX 团队的设计法则（Hadidjah Chamberlain, GDC VFX Bootcamp）:**

1. **形状语言** — 尖锐形状 = 伤害/危险；柔和形状 = 治疗/安全
   → ✅ 我们已有：♠菱形 / ♥波形 / ♦六边形 / ♣火焰弹 — 完全对齐

2. **色彩身份** — 每个职业/类型分配有限色板，不多用色
   → ✅ 我们已有：♥粉 / ♦金 / ♠紫蓝 / ♣薄荷 — 每个花色独立色板

3. **时值区分** — 即使是相同颜色和形状，快节奏=伤害，慢节奏=治疗
   → △ 我们可以强化：♠攻击飞弹 0.2s 快速弧线 vs ♥治疗 0.5s 缓升弧线

4. **灰度对比检测** — 将屏幕转为灰度检查：最重要的效果应有最高对比度
   → 🆕 **新提议**：开发时可用灰度模式自检战斗可读性

5. **强度曲线规划** — 提前设计 VFX 的强度-时间曲线
   → 🆕 **新提议**：为每个效果类型设计明确的强度曲线

### 3.3 现有特效差距分析

| 特效维度 | 炉石战棋 | 我们已有 | 差距 |
|---------|---------|---------|------|
| 命中闪光 | ✅ 径向渐变白闪 | ✅ ac-hit-flash | 一致 |
| 星爆 | ✅ 五角星形 | ✅ ac-hit-starburst | 一致 |
| 类型专属命中 | 效果一致 | ✅ ♠扫切/♥星尘/♦六边/♣火星 | 一致 |
| 粒子系统 | 池化/200上限 | ✅ MAX_PARTICLES=60 / GSAP | 池化方案待优化 |
| 死亡动画 | 随从崩塌/消散 | ❌ 无（直接消失） | **缺失** |
| 弹道抛物线 | 多种曲线 | ✅ GSAP arc 弧形 | 一致 |
| 屏幕震动 | Perlin噪声衰减 | ✅ gsap.fromTo 锯齿波 | **可升级** |
| Squash形变 | ✅ 物理弹性 | ✅ GSAP 三阶段弹性 | 一致 |
| 晕轮/鬼影残留 | 伤害残留条 | ✅ ghost HP bar | 一致 |
| 卡牌翻转入场 | 可选 | ✅ GSAP 入场序列 | 一致 |

---

## 四、关键借鉴点详细评估

以下按 P0-P3 优先级排列，评估每个借鉴点在项目中的实施价值与难度。

### P0: 死亡消散动画 🔥🔥🔥

**当前状态:** 卡牌 HP ≤ 0 时直接从战场上消失，无过渡动画。

**炉石做法:** 
- 随从死亡时有一个明确的"崩塌→变灰→消失"动画（~0.5s）
- 死亡同时产生对应粒子效果
- 如果是亡语触发，死亡动画完成后才生成后续效果

**我们的实现可行方案:**
```tsx
// 在 AcBattleAnimator.tsx 的 state 中跟踪"正在死亡"的卡牌
interface DeathEntry {
  cardId: string;
  side: 'player' | 'opponent';
  slotIdx: number;
  startTime: number;    // 死亡时间点
  duration: number;     // 死亡动画持续时间（0.4s）
}

// 渲染时：如果卡牌在当前 time 进入"死亡窗口"
// 1. 添加 .is-dying CSS class
// 2. GSAP timeline: brightness→0.3 → grayscale→1 → opacity→0 → scale→0.8
// 3. 死亡粒子喷射（类似当前 spawnParticles）
// 4. 动画完成后卡片占位符从 null 变为真正的空槽

// CSS 关键帧（简单实现）:
@keyframes anim-card-death {
  0%   { filter: brightness(1); transform: scale(1); }
  40%  { filter: brightness(0.4) grayscale(0.6); transform: scale(0.9); }
  70%  { filter: brightness(0.2) grayscale(1); opacity: 0.6; }
  100% { filter: brightness(0) grayscale(1); opacity: 0; transform: scale(0.7); }
}
```

**估计工作:** ~80 行代码（含 CSS）+ 状态管理修改  
**文件影响:** AcBattleAnimator.tsx + AcBattleAnimator.scss

---

### P0: 自适应战斗速度 🏃

**当前状态:** 固定播放速度，无论战斗长短和事件密度。

**炉石做法:**
- 渐进加速：战斗前段正常速度，中段 1.25×，后段 1.5×
- 重复触发的效果一次动画后加速（一次性动画原则）
- 致命一击时刻恢复慢动作

**实现方案:**
```tsx
// 在 animate() RAF 循环中添加速度因子
const speedFactorRef = useRef(1);
const totalEvents = events.length;
const eventDensity = totalEvents / totalTime;

// 自适应逻辑
useEffect(() => {
  if (currentTime > totalTime * 0.75) {
    speedFactorRef.current = 1.5;  // 后 25% 加速
  } else if (currentTime > totalTime * 0.5) {
    speedFactorRef.current = 1.25; // 后 50% 加速
  }
  
  // 重复触发检测
  if (isRepeatedTrigger(ev)) {
    // 缩短投射物/粒子动画
  }
}, [currentTime]);

// RAF 循环中调整 simTime 推进速度
const adjustedElapsed = (rawElapsed - pauseTotalRef.current) * speedFactorRef.current;
```

**估计工作:** ~60 行代码  
**文件影响:** AcBattleAnimator.tsx 主循环

---

### P0: 战斗回放跳过按钮 ⏭️

**当前状态:** 战斗必须完整观看直到 onComplete 回调。

**炉石做法:** 无官方跳过按钮（社区长期请求），但断线重连自动跳过。社区反馈明确支持跳过功能。

**实现方案:**
```tsx
// 在 AcBattleAnimator 中添加跳过按钮
const [skipped, setSkipped] = useState(false);

// 跳过时直接将 currentTime 跳到 totalTime
const handleSkip = useCallback(() => {
  setSkipped(true);
  setCurrentTime(totalTime);
  // 清理所有正在进行的 GSAP 动画
  gsap.killTweensOf('*');
  // 立即触发 onComplete
  setTimeout(() => onComplete(), 100);
}, [totalTime, onComplete]);

// 在 VS 分隔区域渲染跳过按钮
{currentTime < totalTime && (
  <button className="ac-battle__skip-btn" onClick={handleSkip}>
    ⏭ 跳过回放
  </button>
)}
```

**估计工作:** ~30 行代码  
**文件影响:** AcBattleAnimator.tsx + 少量样式

---

### P1: Perlin 噪声屏幕震动 🎯

**当前状态:** 使用 GSAP `fromTo` 锯齿波反复切换 `x` 值，效果单薄。

**先进方案（炉石/动作游戏标准）:**
```
Perlin 噪声震动 = 更自然的地震模拟
- trauma 值（0-1）伤害越大 trauma 越高
- trauma 随时间指数衰减
- 每帧按 trauma 采样 Perlin 噪声计算 offset
``` 

**实现方案:**
```tsx
// 简化的指数衰减震动管理器
function useAdvancedShake() {
  const traumaRef = useRef(0);
  
  // 添加震动（按伤害大小）
  const addTrauma = useCallback((amount: number) => {
    traumaRef.current = Math.min(1, traumaRef.current + amount);
  }, []);
  
  // 每帧在 RAF 中调用
  const getShakeOffset = useCallback((deltaTime: number) => {
    // 指数衰减
    traumaRef.current *= Math.pow(0.9, deltaTime * 60);
    if (traumaRef.current < 0.001) traumaRef.current = 0;
    
    // 采样噪声（用简单正弦组合模拟）
    const t = performance.now() / 1000;
    const intensity = traumaRef.current * traumaRef.current; // 平方使直觉更强
    return {
      x: (Math.sin(t * 37) * 0.5 + Math.sin(t * 73) * 0.3) * 8 * intensity,
      y: (Math.cos(t * 41) * 0.5 + Math.cos(t * 67) * 0.3) * 6 * intensity,
    };
  }, []);
  
  return { addTrauma, getShakeOffset };
}
```

**估计工作:** ~50 行代码  
**文件影响:** AcBattleAnimator.tsx（替换 screenShake 函数）

---

### P1: 对象池系统 🗃️

**当前状态:** 每次触发都创建新的 DOM 粒子元素，`setTimeout` 兜底清理。

**炉石做法:** 使用对象池系统，飞行物/粒子在创建时从池中获取，用完归还，避免 GC。

**适用性评估:**
- 我们的粒子数少（MAX_PARTICLES=60），触发频率低（CD 数秒一次）
- 当前直接创建 DOM + GSAP + setTimeout 清理的方式在 PC 上完全可以接受
- 移动端如果未来需要才值得优化

**结论:** ⏸️ **暂不实施。** PC 优先 + 粒子量小的前提下收益有限。保留为未来的性能优化项。

---

### P1: 卡牌"死亡"灰度渐变 🎨

**当前状态:** 无死亡动画，HP ≤ 0 直接消失。

**炉石做法:** 随从死亡时变灰→崩塌→消散。

**我们的简化实现（利用现有 slot 结构）:**
```scss
@keyframes anim-card-defeat {
  0%   { filter: brightness(1) grayscale(0); transform: scale(1); opacity: 1; }
  30%  { filter: brightness(1.5) grayscale(0.3); transform: scale(1.05); }  // 被击中闪白
  60%  { filter: brightness(0.5) grayscale(0.8); transform: scale(0.9); opacity: 0.7; }
  100% { filter: brightness(0.2) grayscale(1); transform: scale(0.6) rotate(5deg); opacity: 0; }
}

.ac-animator__slot.is-dying {
  animation: anim-card-defeat 0.5s ease-out forwards;
  pointer-events: none;
}
```

**估计工作:** ~40 行 CSS + ~30 行 TS  
**文件影响:** AcBattleAnimator.scss + AcBattleAnimator.tsx

---

### P2: 一次性动画原则（重复降级）🔄

**当前状态:** 每张卡每次触发都是完整动画流程。

**炉石做法（2026 Mitchell Loewen 访谈）:**
"你在第一次看到某个效果时需要有完整的视觉展示——但之后，你知道那是什么了。"
同一个亡语/触发在第一次后加速或直接跳过完整动画。

**实现方案:**
```tsx
// 跟踪每张卡的触发次数
const triggerCountRef = useRef(new Map<string, number>());

function getAnimationTier(cardId: string): 'full' | 'reduced' | 'minimal' {
  const count = triggerCountRef.current.get(cardId) ?? 0;
  if (count === 0) return 'full';
  if (count === 1) return 'reduced';
  return 'minimal';
}

// 在每个事件的触发处理中
const tier = getAnimationTier(ev.cardId);
triggerCountRef.current.set(ev.cardId, (triggerCountRef.current.get(ev.cardId) ?? 0) + 1);

if (tier === 'full') {
  // 完整飞弹 + 粒子 + hit-stop
} else if (tier === 'reduced') {
  // 仅投掷物（无粒子）+ 较短 hit-stop
  // 飞弹速度 2×
} else {
  // 仅数字弹出（无飞弹）+ 无 hit-stop
}
```

**估计工作:** ~100 行代码  
**文件影响:** AcBattleAnimator.tsx 事件处理循环 + 状态跟踪

---

### P2: 战斗入场格言/特效 📜

**当前状态:** 战场直接以卡牌弹射入场 + VS 文字渐入。

**炉石做法:** 战斗开始时英雄头像展示+台词（1-2s），烘托对决氛围。

**我们的实现方案（轻量版）:**
```
📌 概念：花色宣言横幅
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
战斗开始时，在 VS 区域展示一句随机花色格言（0.8s 停留）：
- ♠ 攻击: "先发制人!" / "以攻为守!"
- ♥ 治疗: "生生不息!" / "治愈之力!"
- ♦ 护盾: "坚不可摧!" / "固若金汤!"
- ♣ DoT: "烈焰焚身!" / "灰飞烟灭!"
(根据玩家场上最多的花色触发)
```

**估计工作:** ~50 行代码  
**文件影响:** AcBattleAnimator.tsx + AcBattleAnimator.scss

---

### P2: 伤害数字个性化（合并层级优化）🔢

**当前状态:** 合并后的伤害数字（`.is-batched`）变大 + 边框 + 阴影。

**炉石做法:** 大数字伴随：
1. 弹出时在目标位置产生一个冲击波纹
2. 数字颜色根据伤害类型有独特的字体样式
3. 暴击/克制数字有额外闪烁效果

**我们可以增强的:**
```scss
// 在现有 .is-batched 基础上增加"合并层级"视觉差异
.ac-animator__float {
  // 合并 2 次：常规大号
  &.is-batched-2 { /* 现有样式 */ }
  // 合并 3-4 次：更大 + 光晕脉冲
  &.is-batched-3 {
    font-size: clamp(1.2rem, 1.6vw, 1.6rem);
    animation: anim-batched-float-3 0.9s var(--spring) forwards;
    box-shadow: 0 0 20px var(--float-color), 0 0 40px var(--float-color);
  }
  // 合并 5+ 次：全屏警示（极罕见）
  &.is-batched-max {
    font-size: clamp(1.6rem, 2vw, 2.2rem);
    border: 2px solid var(--color-gold);
    // 屏幕边缘红框 + 慢镜头
  }
}
```

**估计工作:** ~40 行 CSS + ~30 行 TS  
**文件影响:** AcBattleAnimator.scss + AcBattleAnimator.tsx

---

## 五、架构级启示

### 5.1 两栈分离（逻辑 vs 动画）

炉石的"服务端逻辑栈 + 客户端动画栈"模式验证了我们的设计方向。但可以在以下方面加强：

| 当前做法 | 改进建议 |
|---------|---------|
| `events[]` 与动画处理混合在同一个 useEffect | 将动画队列抽离为独立模块（`AnimationQueue.ts`） |
| `processedRef` Set 手动管理已处理事件 | 使用队列索引指针，更简洁 |
| HP 状态和视觉效果混在同一个 RAF 循环 | 逻辑时间线独立渲染时间线 |

### 5.2 死亡处理窗口

炉石最精妙的设计之一是"效果窗口期"——在这个窗口内，已经"死亡"的单位仍然存在并产生效果。这创造了:
- 视觉上的"同时死亡"效果（数个单位同时倒下）
- 策略深度（死亡顺序影响结果）

我们的 `battle-resolver.ts` 目前是逐事件顺序处理，没有窗口概念。

**长远架构改进建议:**
```ts
// 将 BattleEvent 处理改为"时间片"模型
interface TimeSlice {
  time: number;
  events: BattleEvent[];              // 同时发生的所有事件
  preState: StateSnapshot;            // 处理前的状态
  postState: StateSnapshot;           // 窗口关闭后的状态
  dyingCards: { cardId: string; side: string }[];  // 在此窗口死亡的角色
}
```

### 5.3 移动端自适应（未来）

炉石在移动端通过 FPS 降级自动缩短动画。虽然我们目前是 PC 优先，但架构上可以"留钩子":

```tsx
// 未来在 AcBattleAnimator 顶部添加：
const deviceTier = useMemo(() => {
  // 根据硬件能力选择动画等级
  return 'high' | 'medium' | 'low';
}, []);
```

---

## 六、差距汇总：我们缺失的高价值特性

| 特性 | 优先级 | 复杂度 | 当前状态 | 可借鉴实现 |
|------|--------|--------|---------|-----------|
| 死亡消散动画 | P0 | 低 | ❌ 无 | CSS keyframes + GSAP |
| 自适应战斗速度 | P0 | 中 | ❌ 固定速度 | speedFactor ref |
| 跳过回放按钮 | P0 | 低 | ❌ 不能跳过 | Button → setTime(totalTime) |
| Perlin 噪声震动 | P1 | 中 | ⚠️ 简版锯齿波 | 指数衰减 + 噪声采样 |
| 一次性动画（重复降级） | P2 | 中 | ❌ 每次完整 | triggerCount ref |
| 死亡灰度渐变 | P1 | 低 | ❌ 无 | CSS filter grayscale |
| 伤害数字层级增强 | P2 | 低 | ⚠️ 仅有合并 | 多层光晕 + 冲击波纹 |
| 对象池（粒子） | ⏸️ | 中 | ⚠️ 创建/删除 | 当前 PC 下够用 |
| 战斗入场格言 | P2 | 低 | ❌ 无 | 花色横幅 0.8s |
| 中文字体像素风格 | P3 | 低 | ⚠️ 部分实现 | 像素字体仅用于数字，中文保持系统字 |
| "效果窗口期"死亡 | 远期 | 高 | ❌ 无 | 架构级改动 |

---

## 七、实施路线图

```
Phase 4 (建议顺序 — 每次一个完整可交付)
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

Sprint 1: 死亡体验 (P0)
  ├─ 死亡消散动画 (CSS keyframes, 0.4s)
  ├─ 死亡灰度渐变 (grayscale + brightness)
  └─ 死亡粒子喷射（复用 spawnParticles）

Sprint 2: 节奏控制 (P0)  
  ├─ 自适应速度 (speedFactor: 1→1.25→1.5)
  ├─ 跳过回放按钮
  └─ 一次性动画降级 (triggerCount)

Sprint 3: 震动升级 (P1)
  ├─ Perlin 噪声系统替换 screenShake
  └─ 全局 + 面板双震动轨道

Sprint 4: 效果增强 (P2)
  ├─ 伤害数字层级增强 (3-tier batched)
  ├─ 战斗入场格言 (花色宣言)
  └─ 中文字体像素调味统一检查

Sprint 5 (远期): 架构打磨
  ├─ 动画队列独立模块 (AnimationQueue.ts)
  ├─ 效果窗口期死亡处理
  └─ 移动端自适应预留
```

---

## 八、Sources

| # | 来源 | 类型 | 引用内容 |
|---|------|------|---------|
| 1 | [Hearthstone Wiki — Battlegrounds](https://hearthstone.fandom.com/wiki/Battlegrounds) | Primary | 完整战斗规则 |
| 2 | [Fireplace 项目 — 攻击解析管道](https://github.com/jleclanche/fireplace/wiki/Combat) | Technical spec | PROPOSED_ATTACKER 两阶段提交 |
| 3 | [Blizzard 论坛 — 死亡批处理与同时死亡](https://eu.forums.blizzard.com/en/hearthstone/t/battlegrounds-minions-with-0-health-come-back-to-life/3343) | 官方社区 | 事件窗口期内 0HP 随从光环仍生效 |
| 4 | [Hearthstone Advanced Rulebook](https://hearthstone.fandom.com/wiki/Advanced_rulebook) | 技术文档 | 队列 + 阶段系统，深度优先触发 |
| 5 | [GameDev.tv — 两栈架构分析](https://community.gamedev.tv/t/tabletop-design/53747) | 逆向分析 | 服务端确定性 + 客户端动画回放 |
| 6 | [GDC VFX Bootcamp — Hadidjah Chamberlain (Blizzard)](https://gdcvault.com/play/1023943/) | GDC 演讲 | VFX 形状语言/色彩身份/时值区分 |
| 7 | [GDC 2025 — VFX Storytelling: How Hearthstone Breathes Life](https://dev.schedule.gdconf.com/session/vfx-storytelling-how-hearthstone-breathes-life-into-hundreds-of-cards/908026) | GDC 演讲 | 传说卡牌动画设计哲学 |
| 8 | [GDC 2014 — Hearthstone: 10 Rules of Great Design](https://80.lv/articles/hearthstone-10-rules-of-great-design/) | GDC 演讲 | 快速迭代/情感回报/精简设计 |
| 9 | [ScreenRant — Mitchell Loewen 2026 访谈](https://screenrant.com/hearthstone-battlegrounds-blizzard-interview-2026/) | 开发者访谈 | 自动缩放速度/一次性动画/批量视觉 |
| 10 | [Icy Veins — 跳蛙补丁/动画问题热修复](https://www.icy-veins.com/forums/topic/48805-hotfix-coming-for-battlegrounds-animation-issues/) | 补丁分析 | 渐进加速 + 终端减速 |
| 11 | [Rock Paper Shotgun — BG is Descartes, but with exploding wolves](https://www.rockpapershotgun.com/hearthstone-battlegrounds-the-mind-body-problem-but-with-exploding-wolves) | 游戏评论 | 确定性战斗的观看心理 |
| 12 | [Game Developer — Why Hearthstone devs wanted to make an auto battler](https://www.gamedeveloper.com/design/why-the-i-hearthstone-i-devs-wanted-to-make-an-auto-battler) | 开发者访谈 | Mike Donais / Conor Kou 设计哲学 |
| 13 | [HearthSim Bug Tracker — Aura/Death Processing Order](https://github.com/HearthSim/hs-bugs/issues/106) | 引擎文档 | Aura Update → Death → Aura Update 三步骤 |
| 14 | [Wayline — Making Combat Feel Impactful](https://www.wayline.io/blog/making-combat-feel-impactful) | 教程 | 分层战斗反馈（震动+粒子+音效同步）|
| 15 | [GamineAI — 20 Free Combat Feel Resources (2026)](https://gamineai.com/resources/20-free-combat-feel-and-juice-resources-hitstop-screenshake-vfx-timing-2026-edition) | 资源合集 | Hit-Stop/屏幕震动/VFX 时值 |
| 16 | [GitHub — Camera Trauma System](https://github.com/raduacg/game-mechanics-optimizations/blob/main/97_camera_trauma.md) | 技术实现 | Perlin噪声震动 + 指数衰减 |
| 17 | [GitHub — Particle Sync System](https://github.com/raduacg/game-mechanics-optimizations/blob/main/98_particle_sync.md) | 技术实现 | 帧精确粒子触发的对象池方案 |
| 18 | [炉石传说中文维基 — 酒馆战棋](https://hearthstone.fandom.com/zh/wiki/%E9%85%92%E9%A6%86%E6%88%98%E6%A3%8B) | 中文参考 | 攻击流程/嘲讽/亡语的详细规则 |
| 19 | [知乎/B站 — 酒馆战棋个人拆解练习](https://www.bilibili.com/opus/985273567978455045) | 社区分析 | "体系-流派-连携"三层结构 |
| 20 | [Blizzard 论坛 — BG 战斗太快/动画占用商店时间](https://us.forums.blizzard.com/en/hearthstone/t/battlegrounds-move-really-fast/143204/6) | 玩家反馈 | 战斗动画占用商店时间负反馈循环 |

---

## 九、已确认：以下特性我们已领先 🏆

| 特性 | 炉石战棋 | 本项目 |
|------|---------|-------|
| Hit-Stop 打击停顿 | ✅ 有（帧冻结） | ✅ ✅ 差异化100/120/160ms + 冲击层 |
| 花色差异化命中特效 | ❌ 通用命中效果 | ✅ ♠扫切 ♥星尘 ♦六边 ♣火星 |
| 星级视觉差异化 | ❌ 只有身材变化 | ✅ wind-up/弹丸/粒子/风压随星级缩放 |
| 伤害数字合并 | ⚠️ 未明确实现 | ✅ 0.4s 窗口批量合并 |
| 瀑布错帧 | ❌ 左→右天然错开但无时序偏移 | ✅ slot × 8ms 微偏移 |
| 战后逐卡统计 | ❌ 无 | ✅ AcBattleSettlement 面板 |
| 预计算战斗 + 回放 | ✅ 服务端全预计算 | ✅ 纯函数 + RAF 时间线 |
| HP Ghost 残留条 | ⚠️ 无明确双层 HP | ✅ ghost HP 0.5s 延迟收缩 |
| Squash/stretch | ✅ 物理形变 | ✅ GSAP 三阶段弹性 + 亮度脉冲 |
| 屏幕边缘红框（大伤害） | ❌ 无 | ✅ 大伤害 ≥80 时红框闪烁 |
| Wind-up 蓄力前摇 | ⚠️ 部分随从有 | ✅ 星级差异化阈值 + 脉冲 |
| DoT 燃烧环 | ❌ 无 | ✅ 持续旋转燃烧环 |
| 终结技慢动作 | ✅ 慢镜头 | ✅ 0.2× 慢放 + 金色横幅 |
| 屏幕震动 | ✅ 有 | ⚠️ 现有为简版锯齿波，可升级 Perlin噪声 |
