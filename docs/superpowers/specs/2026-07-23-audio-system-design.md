# 🎵 自走棋扑克模式 — 音效系统设计文档

> **实现日期**: 2026-07-23
> **技术栈**: Howler.js + Web Audio API
> **策略**: 代码先行，素材后补

---

## 📑 目录

1. [概要](#1-概要)
2. [技术方案](#2-技术方案)
3. [文件结构](#3-文件结构)
4. [SoundManager API](#4-soundmanager-api)
5. [SFX 音效清单](#5-sfx-音效清单)
6. [BGM 曲目与阶段映射](#6-bgm-曲目与阶段映射)
7. [音效分层与优先级设计](#7-音效分层与优先级设计)
8. [Sprite 合成指南](#8-sprite-合成指南给音频编辑者)
9. [代码插入点地图](#9-代码插入点地图)
10. [Autoplay 策略](#10-autoplay-策略)
11. [音量控制与持久化](#11-音量控制与持久化)
12. [实现阶段划分](#12-实现阶段划分)
13. [UI 设置面板变更](#13-ui-设置面板变更)
14. [测试策略](#14-测试策略)

---

## 1. 概要

为自走棋扑克模式添加完整的音效系统，涵盖：
- **SFX**: ~35 个短音效覆盖 UI 交互、卡牌操作、商店行为、战斗事件
- **BGM**: 7 首背景音乐随游戏阶段自动 crossfade 切换
- **控制**: SFX/BGM 独立音量控制、全局静音、localStorage 持久化

**核心原则**:
- 音效不阻塞游戏逻辑（fire-and-forget）
- 所有音效点都有 TypeScript 类型保障（SoundName 联合类型）
- 代码先到位，素材后续替换（提供占位生成方案）
- BGM 切换无感知（crossfade 500ms → 1000ms）

---

## 2. 技术方案

| 层次 | 技术 | 说明 |
|------|------|------|
| 音频引擎 | Howler.js 2.x | Sprite 模式管理 SFX，独立 Howl 实例管理 BGM |
| AudioContext | Web Audio API | 仅用于 autoplay 策略（resume/suspend） |
| 音频格式 | .mp3（主）+ .ogg（回退） | Howler.js 自动选择浏览器支持格式 |
| 打包策略 | SFX 按分类合并为 sprite | 减少 HTTP 请求数（4 个 sprite 文件） |
| BGM 策略 | 独立文件，loop 模式 | crossfade 切换不自带，手动实现 |

### Why Howler.js

| 需求 | Howler.js | 裸 Web Audio API | 其他库 |
|------|-----------|-----------------|--------|
| Sprite 管理 | ✅ 原生 | ❌ 手动 | 部分支持 |
| 多格式回退 | ✅ 自动 | ❌ 手动 | ✅ |
| 音量控制 | ✅ 每实例 + 全局 | ✅ 需封装 | ✅ |
| Fade 效果 | ✅ 原生 fade | ❌ 手动 | 部分 |
| 浏览器兼容 | ✅ 统一 | ❌ 各异 | ✅ |
| 包大小 | ~10KB gzip | 0 | ~5-30KB |

---

## 3. 文件结构

```
src/services/sound/
├── SoundManager.ts         # 核心单例 (Howler.js 封装)
├── SoundConfig.ts          # 音效/BGM 定义、分类、路径
├── useSound.ts             # React Hook（组件内快捷调用）
└── subscribeSound.ts       # Zustand store 订阅器（状态→音效自动映射）

public/assets/audio/
├── sfx/
│   ├── ui.mp3 / ui.ogg          # UI 交互音效 sprite
│   ├── card.mp3 / card.ogg      # 卡牌操作音效 sprite
│   └── shop.mp3 / shop.ogg      # 商店音效 sprite
├── battle/
│   ├── triggers.mp3 / .ogg      # 战斗触发/技能音效 sprite
│   └── impacts.mp3 / .ogg       # 命中/暴击/终结音效 sprite
└── bgm/
    ├── menu.mp3 / .ogg
    ├── shop.mp3 / .ogg
    ├── preparation.mp3 / .ogg
    ├── battle.mp3 / .ogg
    ├── victory.mp3 / .ogg
    ├── defeat.mp3 / .ogg
    └── gameover.mp3 / .ogg
```

---

## 4. SoundManager API

### 类型定义

```typescript
// ─── 所有音效名称（TypeScript 类型保障）───
type SoundName =
  | 'ui.click' | 'ui.panelOpen' | 'ui.panelClose'
  | 'ui.toast' | 'ui.error' | 'ui.shortcut'
  | 'ui.pause' | 'ui.resume'

  | 'card.select' | 'card.deselect' | 'card.pickup'
  | 'card.place' | 'card.swap' | 'card.merge'
  | 'card.upgrade' | 'card.hover'

  | 'shop.select' | 'shop.buy' | 'shop.sell'
  | 'shop.refresh' | 'shop.extract' | 'shop.fuse'
  | 'shop.cannotAfford' | 'shop.leave' | 'shop.resultClaim'

  | 'battle.start' | 'battle.cdReady' | 'battle.cardTrigger'
  | 'battle.attack' | 'battle.heal' | 'battle.shield' | 'battle.dot'
  | 'battle.hit' | 'battle.bigHit' | 'battle.killShot'
  | 'battle.fatigue' | 'battle.victory' | 'battle.defeat'

  | 'phase.dayAdvance' | 'phase.gameOver' | 'phase.achievement'

type BGMTrack =
  | 'menu' | 'shop' | 'preparation' | 'battle'
  | 'victory' | 'defeat' | 'gameover'
```

### 完整 API

```typescript
export class SoundManager {
  // ─── 生命周期 ───
  static init(): Promise<void>
  // 加载所有 sprite 和 BGM。需要在首次用户交互后调用（autoplay 策略）
  // 如果 AudioContext 被 suspend，自动尝试 resume
  // 加载完成后设置初始音量（从 localStorage 读取）

  static isReady(): boolean
  // 返回初始化是否完成

  // ─── SFX ───
  static play(name: SoundName, options?: {
    volume?: number      // 0-1，默认 sprite 配置值
    rate?: number        // 播放速率 0.5-2.0（变调用）
    delay?: number       // 延迟播放（ms）
  }): number | null
  // 播放命名音效，返回 Howler ID（可用于 stop）
  // 返回 null 表示 SoundManager 未就绪

  static playRandom(names: SoundName[], options?: {
    volume?: number
    rate?: RateRange     // { min: number, max: number } 随机速率
  }): number | null
  // 从列表中随机选一个播放，增加听觉变化

  static stop(soundId: number): void
  static stopAll(): void

  // ─── BGM ───
  static playBGM(track: BGMTrack, options?: {
    volume?: number
    fadeIn?: number      // 淡入时长 ms，默认 1000
  }): void
  // 播放 BGM。如果同轨在播 → 跳过
  // 如果不同轨在播 → 自动 crossfade

  static crossfadeBGM(
    track: BGMTrack,
    fadeOutMs?: number,  // 默认 500
    fadeInMs?: number    // 默认 1000
  ): void
  // 显式 crossfade：当前 BGM fadeOut → 新 BGM fadeIn

  static stopBGM(fadeOutMs?: number): void
  // 停止 BGM（可选淡出）

  static getCurrentBGM(): BGMTrack | null
  static isBGMPlaying(): boolean

  // ─── 音量控制 ───
  static setSFXVolume(vol: number): void
  // 设置所有 SFX 音量（0-1），持久化到 localStorage

  static setBGMVolume(vol: number): void
  // 设置 BGM 音量（0-1），持久化到 localStorage

  static getSFXVolume(): number
  static getBGMVolume(): number

  static muteAll(): void
  static unmuteAll(): void
  static isMutedAll(): boolean
  // 全局静音开关。注意 BGM 和 SFX 独立静音位

  // ─── 高级 ───
  static setRate(soundId: number, rate: number): void
  static fadeOut(soundId: number, duration: number): void
  static getSoundDuration(name: SoundName): number
}
```

### 使用示例

```typescript
// 命令式（任何地方）
SoundManager.play('shop.buy');
SoundManager.playRandom(['battle.hit', 'battle.hit', 'battle.hit'], { rate: { min: 0.9, max: 1.1 } });
SoundManager.crossfadeBGM('battle', 800, 1500);

// React Hook（组件内）
const play = useSound();
play('ui.click');
```

---

## 5. SFX 音效清单

> **🎧 素材挑选指南：** 以下表格中「听觉描述」「材质」「搜索关键词」三列是给音效设计师/素材挑选者的核心指引。
> 所有音效均以 **.mp3 (128kbps+)** + **.ogg (q5)** 双格式提供，采样率 44100Hz，16bit。
> 搜索推荐平台：freesound.org / OpenGameArt.org / Mixkit.co / ZapSplat.com

### 5.1 UI 交互 (sprite: `ui`)

| 音效名 | 时长 | 音量 | 变调 | 听觉描述 | 材质/质感 | 搜索关键词 | 触发点 | 作用 |
|--------|------|------|------|---------|-----------|-----------|--------|------|
| `ui.click` | ~100ms | 0.4 | 无 | 短促清脆的"滴"声，干净利落，无尾音 | 数字合成/薄膜 | `ui click short` `button tap clean` `micro click` | 所有按钮 onClick | 基础交互确认 |
| `ui.panelOpen` | ~250ms | 0.35 | 无 | 轻柔的"呼"声，带轻微混响拓展，像面板从远处滑入 | 风噪/合成铺垫 | `whoosh open` `panel slide` `soft reveal` | ConfirmModal/AcCardDetail/AcSettings 出现 | 层次过渡感 |
| `ui.panelClose` | ~150ms | 0.3 | 无 | 短促的"噗"收束声，比 open 短一半，干净结束 | 气塞/阻尼 | `whoosh close` `panel dismiss` `soft thud` | 同上关闭时 | 关闭反馈 |
| `ui.toast` | ~350ms | 0.4 | 无 | 轻快的"叮咚"两声，像消息通知，上扬收尾 | 金属/玻璃 | `notification chime` `positive ding` `success bell` | store.toast 非 null | 成功通知 |
| `ui.error` | ~400ms | 0.5 | 无 | 低沉的"崩"声，带轻微失真或嗡鸣，警示感 | 合成贝司/电器 | `error buzz` `negative alert` `deny sound` | store.error 非 null | 错误警示 |
| `ui.shortcut` | ~80ms | 0.3 | 无 | 极短的"咔"声，快到几乎不可察觉，仅给触感反馈 | 机械微动 | `key press` `switch click` `tick micro` | 键盘快捷键触发 | 操作确认 |
| `ui.pause` | ~200ms | 0.25 | 下降(0.8x) | 音调下滑的"咻..."声，像能量消退，提示暂停 | 合成下滑音 | `power down` `suspense whoosh down` `pause tone` | visibility hidden | 暂停感 |
| `ui.resume` | ~200ms | 0.25 | 上升(1.2x) | 音调上扬的"咻↑"声，像能量恢复，提示继续 | 合成上升音 | `power up` `resume whoosh up` `unpause` | visibility visible | 恢复感 |

### 5.2 卡牌操作 (sprite: `card`)

| 音效名 | 时长 | 音量 | 变调 | 听觉描述 | 材质/质感 | 搜索关键词 | 触发点 | 作用 |
|--------|------|------|------|---------|-----------|-----------|--------|------|
| `card.select` | ~100ms | 0.35 | 轻微上浮(1.05x) | 短促上扬的"叮"声，暗示选中提升 | 玻璃/水晶 | `card select` `crystal ping` `menu choose` | card click (选中) | 选中确认 |
| `card.deselect` | ~80ms | 0.3 | 轻微下沉(0.95x) | 更短更低的"嗒"声，表示取消释放 | 木质/塑料 | `card deselect` `soft tap` `release click` | 同牌再次点击 | 取消确认 |
| `card.pickup` | ~120ms | 0.3 | 随机 ±5% | 轻微吸附感的"咻"声，像从桌面拿起卡片 | 纸板/塑料片 | `card pick up` `sliding card` `quick whoosh` | dragStart | 拿牌手感 |
| `card.place` | ~100ms | 0.3 | 随机 ±5% | 轻微的"啪"落桌声，比 pickup 更实 | 纸板/桌面 | `card place down` `paper lay` `soft drop` | drop/swapHandCards | 放牌手感 |
| `card.swap` | ~150ms | 0.35 | 随机 ±5% | 两张牌交叉滑过的"唰"声，比 pickup/place 更快 | 纸牌/光滑表面 | `card shuffle` `swap cards` `quick slide` | swapHandCards | 换位反馈 |
| `card.merge` | ~300ms | 0.45 | 上升(1.0→1.15) | 能量聚集的嗡声，逐渐升高，预示合成即将完成 | 魔法/能量 | `magic merge` `power combine` `energy build up` | mergeCards 前 | 合成启动 |
| `card.upgrade` | ~500ms | 0.5 | 星级关联(★=c4, ★★=e4, ★★★=g4, ★★★★=c5) | 辉煌的上升琶音或钟声，星级越高音越高越丰富 | 金属/管钟 | `level up chime` `upgrade fanfare` `achievement ring` | mergeCards 成功后 | 星级提升 |
| `card.hover` | ~50ms | 0.15 | 无 | 几乎听不到的极轻"呲"声，仅给手感，可忽略 | 细微摩擦 | `micro hover` `cursor light` | mouseEnter（极轻柔） | 悬停细微信号 |

### 5.3 商店操作 (sprite: `shop`)

| 音效名 | 时长 | 音量 | 变调 | 听觉描述 | 材质/质感 | 搜索关键词 | 触发点 | 作用 |
|--------|------|------|------|---------|-----------|-----------|--------|------|
| `shop.select` | ~250ms | 0.45 | 无 | 翻牌揭晓的"唰啦"声，带轻微上扬的期待感，像翻开一张大牌 | 纸牌/卡纸 | `card flip` `reveal sound` `tarot card turn` | 选店点击（翻牌动画时） | 揭晓感 |
| `shop.buy` | ~200ms | 0.4 | 无 | 交易确认的"叮-嗑"两声，金币支付 + 获得物品 | 金属+纸盒 | `coin spend` `purchase confirm` `cash register ding` | buyCard | 交易确认 |
| `shop.sell` | ~250ms | 0.4 | 上升(1.0→1.1) | 金币落入钱袋的"哗啦"声，上扬表示收益 | 金属硬币 | `coin drop` `money gain` `cash jingle` | sellCard（金币声） | 收益反馈 |
| `shop.refresh` | ~300ms | 0.4 | 无 | 洗牌/重排的"唰唰唰"快速摩擦声，暗示随机刷新 | 纸牌/塑料 | `card shuffle` `randomize` `deck shuffle` | refreshShop（洗牌） | 刷新期待 |
| `shop.extract` | ~350ms | 0.45 | 下降(1.0→0.85) | 分裂撕开的"哧啦"声，像一张纸被撕成两半，音调下降 | 纸张撕裂 | `paper rip` `split sound` `tear apart` | handleExtract | 分裂效果 |
| `shop.fuse` | ~400ms | 0.45 | 上升(0.9→1.1) | 两物融合的"嗡...叮"声，先是能量汇聚然后升华 | 魔法能量/炼金 | `fusion sound` `combine magic` `merge energy` | handleFuse | 合并效果 |
| `shop.cannotAfford` | ~200ms | 0.35 | 下降(0.9x) | 短促低沉的"嘟嘟"拒绝声，像错误操作反馈 | 电子/合成 | `error deny` `cannot afford` `negative buzz` | 金币不足时 click | 拒绝反馈 |
| `shop.leave` | ~200ms | 0.3 | 无 | 关门"咔嗒"声或卷帘门拉下的声音，轻柔收尾 | 木质/金属门 | `door close` `shop leave` `exit sound` | leaveShop | 阶段结束 |
| `shop.resultClaim` | ~200ms | 0.4 | 上升(1.05x) | 领取奖励的"叮铃"悦耳声，轻盈上扬 | 玻璃/铃铛 | `claim reward` `collect item` `bonus ding` | 萃取/融合领取 | 奖励感 |

### 5.4 战斗触发 (sprite: `triggers`)

| 音效名 | 时长 | 音量 | 变调 | 听觉描述 | 材质/质感 | 搜索关键词 | 触发点 | 作用 |
|--------|------|------|------|---------|-----------|-----------|--------|------|
| `battle.start` | ~500ms | 0.5 | 无 | 战斗开始的号角/锣声，带混响，有"战斗开幕"的仪式感 | 铜管/锣 | `battle start` `fight fanfare` `epic begin` | VS 画面出现 / 卡牌入场 | 战斗开场 |
| `battle.cdReady` | ~80ms | 0.25 | 随机 ±10% | 极短的"嘀"提示声，像秒表到点，轻到不打扰 | 电子滴答 | `cooldown ready` `timer beep` `ability ready` | CD 转满瞬间 | 蓄能提示 |
| `battle.cardTrigger` | ~150ms | 0.35 | 随机 ±10% | 能量释放的"嘭"短促声，像弓弦放开 | 合成/张力释放 | `ability trigger` `power release` `cast sound` | 卡牌触发脉冲 | 行动开始 |
| `battle.attack` | ~200ms | 0.45 | 随机 ±10% | 锋利的"唰-嚓"金属切割声，♠黑色花色的锐利感 | 金属刀剑 | `sword slash` `blade swing` `sharp attack` | spade/attack 触发 | ♠攻击标识 |
| `battle.heal` | ~250ms | 0.4 | 上升(1.0→1.15) | 温暖上升的"铃..."声，像光点汇集，♥红色花色的治愈感 | 水晶/光 | `heal magic` `holy light` `restore chime` | heart/heal 触发 | ♥治疗标识 |
| `battle.shield` | ~200ms | 0.35 | 中性 | 厚重坚实的"嗡"低沉声，像能量盾展开，♦方块花色的守护感 | 能量场/金属 | `shield activate` `barrier sound` `defense up` | diamond/shield 触发 | ♦护盾标识 |
| `battle.dot` | ~150ms | 0.35 | 低沉(0.85x) | 嘶嘶燃烧的"嗞..."声，♣梅花花色的持续性伤害感 | 火焰/腐蚀 | `fire burn` `poison tick` `dot damage` | club/dot 触发 | ♣DoT 标识 |

### 5.5 战斗命中 (sprite: `impacts`)

| 音效名 | 时长 | 音量 | 变调 | 听觉描述 | 材质/质感 | 搜索关键词 | 触发点 | 作用 |
|--------|------|------|------|---------|-----------|-----------|--------|------|
| `battle.hit` | ~200ms | 0.45 | 随机 ±15% | 沉重的"嘭-咔"打击声，带短暂残响，击中肉/甲的感觉 | 皮革/沙袋 | `punch impact` `hit thud` `combat strike` | 投射物命中 | 打击感 |
| `battle.bigHit` | ~400ms | 0.6 | 无 | 震撼的"轰隆"炸裂声，带低频轰鸣和玻璃破碎感 | 爆炸/重物 | `heavy impact` `explosion` `powerful hit` | damage > 80 | 震撼感 |
| `battle.killShot` | ~800ms | 0.7 | 无 | 终结技的"咚锵——"长鸣，先是沉重撞击然后回荡 | 锣+爆炸 | `finish blow` `kill shot` `final strike epic` | 致命一击 | 高潮 |
| `battle.fatigue` | ~500ms | 0.5 | 下降(1.0→0.7) | 心跳监护仪报警声"嘀-嘀-嘀"逐渐放缓，紧迫+衰竭感 | 电子/心电 | `fatigue warning` `heart monitor` `time running out` | 疲劳模式启动 | 紧迫感 |
| `battle.victory` | ~1000ms | 0.6 | 无 | 胜利号角/凯旋曲片段，辉煌上扬，带合唱或管弦质感 | 铜管/管弦 | `victory fanfare` `triumph` `win jingle` | 战斗玩家胜 | 结果情绪 |
| `battle.defeat` | ~800ms | 0.5 | 下降(0.85x) | 低沉的"呜..."长音下行，像落幕或失败的主题变奏 | 大提琴/合成 | `defeat sound` `fail tone` `sad game over` | 战斗玩家败 | 结果情绪 |

### 5.6 系统/阶段

| 音效名 | 时长 | 音量 | 变调 | 听觉描述 | 材质/质感 | 搜索关键词 | 触发点 | 作用 |
|--------|------|------|------|---------|-----------|-----------|--------|------|
| `phase.dayAdvance` | ~400ms | 0.45 | 上升(1.0→1.12) | 日历翻页的"唰-叮"声，翻过一页+新一天到达提示 | 纸张+铃铛 | `day advance` `next day` `calendar turn` | advanceDay | 新一天期待 |
| `phase.gameOver` | ~1200ms | 0.6 | 下降(1.0→0.6) | 沉重的低沉长鸣，缓慢衰减到寂静，像生命烛火熄灭 | 大提琴/低频 | `game over` `death toll` `final bell` | phase=gameover | 终结感 |
| `phase.achievement` | ~1500ms | 0.7 | 无 | 辉煌的凯旋号角+钟声齐鸣，10胜通关的荣耀时刻 | 管弦+钟 | `achievement unlocked` `victory fanfare` `triumph` | isVictory=true | 荣耀感 |

### 5.7 音效引用关系图

```
                    ┌──── ui.click ──── 所有按钮（基础反馈）
                    ├── ui.panelOpen ── 弹窗出现（层次过渡）
           ┌── UI ──┼── ui.toast ───── 成功通知
           │        └── ui.error ───── 错误警示
           │
           │        ┌── card.select ── 选中（清脆叮声）
           │        ├── card.pickup ── 拖拽拿起（吸附感）
SFX 系统 ──┼── 卡牌 ─┼── card.place ── 放置（落桌声）
           │        ├── card.swap ──── 换位（滑过声）
           │        ├── card.merge ─── 合成启动（能量汇聚）
           │        └── card.upgrade ─ 星级提升（钟声，音高=星级）
           │
           │        ┌── shop.select ────── 翻牌揭晓
           │        ├── shop.buy ───────── 购买（叮-嗑）
           │        ├── shop.sell ──────── 出售（金币哗啦）
           ├── 商店 ─┼── shop.refresh ──── 刷新（洗牌声）
           │        ├── shop.extract ───── 萃取（撕裂声）
           │        ├── shop.fuse ──────── 融合（能量嗡→叮）
           │        └── shop.cannotAfford─ 拒绝（嘟嘟低音）
           │
           │        ┌── battle.start ─────── 开场号角
           │        ├── battle.cdReady ───── CD满（极短滴）
           │        ├── battle.cardTrigger ─ 触发（能量释放）
           ├── 战斗 ─┼── battle.{attack|heal|shield|dot} ─ 四花色标识
           │        ├── battle.hit ───────── 命中（嘭-咔）
           │        ├── battle.bigHit ────── 大伤害（轰隆）
           │        ├── battle.killShot ──── 终结（咚锵长鸣）
           │        ├── battle.fatigue ───── 疲劳（心跳报警）
           │        └── battle.{victory|defeat} ─ 胜负情绪
           │
           └── 系统 ── phase.{dayAdvance|gameOver|achievement}
```

### 5.8 音效分组与潜在素材复用

| 组 | 包含音效 | 可共用素材 | 说明 |
|----|---------|-----------|------|
| 确认组 | `ui.click` + `card.select` + `ui.shortcut` | 同一个短促"叮"的音高变体 | 三者都是确认反馈，可从一个素材衍生 |
| 面板组 | `ui.panelOpen` + `ui.panelClose` | 同一个"呼"声的正放/倒放 | open 是正播，close 是倒播或缩短版 |
| 开放/关闭组 | `shop.leave` + `ui.panelClose` | 共用关闭素材 | 都是关闭/离开语义 |
| 金币组 | `shop.buy` + `shop.sell` | 同一串金币声的不同片段 | buy 用起手部分，sell 用拖尾部分 |
| 魔法组 | `card.merge` + `card.upgrade` + `shop.fuse` | 能量类素材拼接 | 三者都是能量/魔法类，可共享底层嗡声 |
| 冲击组 | `battle.hit` + `battle.bigHit` + `battle.killShot` | 同一打击素材的不同强度 | hit 用单层，bigHit 叠加低频，killShot 叠加混响 |
| 花色组 | `battle.{attack,heal,shield,dot}` | 通用触发声 + 各花色独特叠层 | 共享底层 trigger，叠加不同频率的共振层 |

---

## 6. BGM 曲目与阶段映射

### 6.1 曲目表

> **🎧 素材挑选指南：** 搜索 BGM 建议使用关键词格式 `"genre" + "background music" + "loop"`（如需循环版）。
> 推荐平台：OpenGameArt.org / Incompetech.com / Pixabay Music / StreamBeats by Harris Heller
> BGM 要求：.mp3 (192kbps+) + .ogg (q8+)，44100Hz，16bit，立体声。

| 曲目名 | 风格参考 | 情绪 | 乐器配置 | BPM | 调式参考 | 段落结构 | 时长参考 | Loop | 参考曲目 |
|--------|---------|------|---------|-----|---------|---------|---------|------|---------|
| `menu` | 神秘/悬疑 | 期待、未知 | 合成器 pads、钢琴、低音 drone、环境音效 | 70-80 | C 小调 | Intro(4s) → Main(30s) → Outro(2s) → loop | ~60s | ✅ | 《巫师3》菜单音乐、《Hearthstone》主界面 |
| `shop` | 轻快/爵士 | 放松、选择感 | 爵士钢琴/电钢琴、轻鼓刷、walking bass、偶尔 vibraphone | 90-110 | F 大调 | Intro(8s) → Section A(32s) → Section B(16s) → Section A(32s) → loop head | ~90s | ✅ | 《Persona 5》商店音乐、《动物森友会》白天主题 |
| `preparation` | 紧张/电子 | 策略、蓄势待发 | 合成器 arp、电子鼓、sub bass、glitch 效果 | 100-120 | D 小调 | Build-up(8s) → Main(24s) → Drop(8s) → Main(24s) → loop | ~60s | ✅ | 《Into the Breach》备战、《XCOM》策略界面 |
| `battle` | 激烈/节奏快 | 战斗、紧迫 | 电吉他/合成器 lead、重鼓、orc hit、pulsing bass | 130-150 | E 小调 | Intro(4s) → Main(32s) → Bridge(16s) → Main(32s) → loop | ~90s | ✅ | 《Slay the Spire》战斗、《节奏地牢》战斗 |
| `victory` | 凯旋/管弦 | 辉煌、胜利 | 铜管合奏、定音鼓、弦乐、竖琴 glissando | 无固定 | C 大调 | Fanfare(6s) → Main(12s) → Coda(8s) → 渐弱结束 | ~30s | ❌(单次) | 《最终幻想》胜利曲、《Hearthstone》胜利 |
| `defeat` | 低沉/钢琴 | 反思、低沉 | 独奏钢琴、大提琴、环境混响、微弱弦乐 pad | 无固定 | A 小调 | 长音 decay(4s) → Melancholy theme(12s) → fade out(8s) | ~30s | ❌(单次) | 《黑暗之魂》死亡、《巫师3》失败 |
| `gameover` | 悲壮/合成 | 终结、失落 | 低频合成器 drone、钢琴和弦、钟声 toll、风声 | 50-60 | C# 小调 | Bell toll(4s) → Drone(16s) → Theme(16s) → fade loop | ~45s | ✅ | 《Hades》死亡界面、《以撒的结合》game over |

### 6.2 阶段 → BGM 映射

| 游戏阶段 | BGM | 切换方式 | 特殊逻辑 |
|---------|-----|---------|---------|
| 登录/注册页 | `menu` | playBGM | — |
| `phase: 'shop-choice'` | `shop` | crossfadeBGM(shop) | 从其他阶段进入时 crossfade |
| `phase: 'shop'` | `shop` | **不切换**（延续 shop-choice） | 同轨跳过 |
| `phase: 'preparation'` | `preparation` | crossfadeBGM(preparation) | 备战阶段 BGM |
| `battlePhase: 'loading'` | → `battle` | crossfadeBGM(battle) | VS 画面时渐入 battle BGM |
| `battlePhase: 'replaying'` | `battle` | **不切换**（延续 loading） | — |
| `battlePhase: 'settle'` + win | `victory` | crossfadeBGM(victory) | 胜利曲播放完后 → shop |
| `battlePhase: 'settle'` + lose | `defeat` | crossfadeBGM(defeat) | 失败曲播放完后 → shop |
| `phase: 'gameover'` | `gameover` | crossfadeBGM(gameover) | 终结音乐循环 |
| `isVictory = true` | `victory` | crossfadeBGM(victory) | 通关特别变奏 |

### 6.3 BGM 切换实现规则

```
playBGM(track):
  1. if track === currentTrack AND isPlaying → 跳过（去重）
  2. if currentTrack !== null → fadeOut 当前（500ms）
  3. 创建新 Howl 实例，设置 volume=0 → play() → fadeIn(1000ms) 到目标音量
  4. 更新 currentTrack = track

crossfadeBGM(track, fadeOutMs=500, fadeInMs=1000):
  同 playBGM，但 fadeOut/fadeIn 时长可自定义
```

### 6.4 胜利/失败曲播放完毕回调

```
victory 和 defeat 播放完毕后 → 自动回到 shop BGM
实现：Howler onend 回调 → crossfadeBGM('shop', 500, 1000)
```

---

---

## 7. 音效分层与优先级设计

### 7.1 同时播放规则

战斗和 UI 中多个音效可能同时触发。按优先级层级决定谁能播放：

| 优先级 | 层级 | 允许的同时播放数 | 包含音效 | 说明 |
|--------|------|----------------|---------|------|
| 🥇 **最高** | 游戏关键事件 | 1（独占） | `battle.killShot` `phase.achievement` `phase.gameOver` | 关键事件打断下层，上层播完下层继续 |
| 🥈 **高** | 战斗核心 | 2 | `battle.start` `battle.bigHit` `battle.victory` `battle.defeat` `battle.fatigue` | 可同时存在 2 个，互不打断 |
| 🥉 **中** | 操作反馈 | 3 | `shop.*` `card.*` `battle.hit` `battle.{attack,heal,shield,dot}` | 快速触发/释放，新音效可短暂重叠 |
| 📢 **低** | UI 基础 | 4 | `ui.*` `battle.cdReady` `battle.cardTrigger` | 背景级，被高层音效自动 duck（侧链压缩感） |

BattleAnimator 中每帧可能触发多个 `battle.cardTrigger` + `battle.attack`，需通过优先级控制并发数。

### 7.2 BGM 与 SFX 的 Ducking 规则

| 场景 | BGM 行为 | SFX 行为 | 说明 |
|------|---------|---------|------|
| 正常游戏 | BGM 播放 100% | SFX 叠在 BGM 上 | 正常混合 |
| 结算/通关 | BGM fadeOut 到 30% | 胜利/失败音效 100% | BGM 降低让 SFX 突出 |
| Game Over | BGM 保持 100% | gameOver SFX 叠上 | 悲壮感最大化 |
| 疲劳模式 | BGM 降低到 40% + 低频衰减 | fatigue 音效 100% + 心跳层 | 紧迫感 |

### 7.3 卡片触发时的音效组合

当一张卡牌触发时，理论上同时播放 **花色音效 + cardTrigger 音效**。实际处理：

```
战斗触发音效组合:
  battle.cardTrigger（通用触发层，低音量 0.25）
  + 
  battle.{attack|heal|shield|dot}（花色标识层，主音量 0.35-0.45）
  =
  合并听觉：触发脉冲 + 花色辨识

空间位置: 两个音效都从卡牌所在方位的声道发出（Howler stereo pan）
```

---

## 8. Sprite 合成指南（给音频编辑者）

### 8.1 Sprite 文件的时间线布局

每个 sprite 文件 = 一个长音频文件，按时间偏移切割为多个短音效。

```
ui.mp3 时间线布局（总长约 2.5s）:
┌──────────────────────────────────────────────────────┐
│ click │ panelOpen │ panelClose │ toast │ error │ ... │
│0  100 │ 200   450 │ 550    750 │ 800  1150 │ 1250 │
└──────────────────────────────────────────────────────┘
   ↑       ↑           ↑           ↑          ↑
  100ms   250ms       200ms      350ms      400ms
```

### 8.2 各 Sprite 文件时长分配

| Sprite 文件 | 音效数 | 总时长预估 | 建议静音间隔 | 布局说明 |
|-------------|--------|-----------|-------------|---------|
| `ui.mp3` | 8 个 | ~2.5s | 各音效间留 50ms 空白 | 按使用频率排序：click → panelOpen → panelClose → toast → error → shortcut → pause → resume |
| `card.mp3` | 8 个 | ~2.0s | 50ms | select → deselect → pickup → place → swap → merge → upgrade → hover |
| `shop.mp3` | 9 个 | ~3.0s | 50ms | select → buy → sell → refresh → extract → fuse → cannotAfford → leave → resultClaim |
| `triggers.mp3` | 7 个 | ~2.0s | 60ms | start → cdReady → cardTrigger → attack → heal → shield → dot |
| `impacts.mp3` | 6 个 | ~4.5s | 100ms | hit → bigHit → killShot → fatigue → victory → defeat |

### 8.3 音频编辑规范

| 项目 | 要求 |
|------|------|
| 格式 | .wav 源文件编辑 → 导出 .mp3 (320kbps CBR) + .ogg (q5) |
| 采样率 | 44100Hz |
| 位深 | 16bit |
| 声道 | 单声道（SFX）/ 立体声（BGM） |
| 响度归一化 | SFX: -14 LUFS (integrated), BGM: -16 LUFS |
| 淡入淡出 | 每个音效切片头尾加 3-5ms 淡入淡出（防爆音） |
| 降噪 | 背景噪音底噪 ≤ -60dB |
| 裁剪精度 | 起始偏移误差 < 2ms（对应 88 个采样点） |

### 8.4 Sprite 制作步骤

1. 收集所有单个音效文件 (.wav)
2. 按 Sonic Visualiser / Audacity 检查每个音效的精确起止时间
3. 拼接为长音频文件，音效间留 50-100ms 静音间隔
4. 导出为 .mp3 + .ogg
5. 记录每个音效的起始偏移（ms）和持续时长（ms）→ 填入 SoundConfig.ts
6. 用测试工具验证：`SoundManager.play('xxx')` 能精确对齐

---

## 9. 代码插入点地图

### 7.1 新文件

| 文件 | 行数估计 | 说明 |
|------|---------|------|
| `src/services/sound/SoundManager.ts` | ~250 | 核心引擎 |
| `src/services/sound/SoundConfig.ts` | ~150 | 所有 sprite/BGM 配置 |
| `src/services/sound/useSound.ts` | ~30 | React hook |
| `src/services/sound/subscribeSound.ts` | ~80 | Zustand 订阅器 |

### 7.2 现有文件修改

| 文件 | 修改类型 | 插入点数量 |
|------|---------|-----------|
| `src/pages/Game.tsx` | 添加 import + 7 处调用 + 2 个 useEffect | **9 处** |
| `src/components/ac-battle/AcBattleAnimator.tsx` | 添加 import + 6 处调用 | **6 处** |
| `src/components/ac-shop/AcShopPanel.tsx` | 添加 import + 8 处调用 | **8 处** |
| `src/components/ac-card/AcCardSlot.tsx` | 添加 import + 4 处调用 | **4 处** |
| `src/components/ac-card/AcConfirmModal.tsx` | 添加 import + 3 处调用 | **3 处** |
| `src/components/ac-card/AcCardDetail.tsx` | 添加 import + 1 处 useEffect | **1 处** |
| `src/components/ac-settings/AcSettingsPanel.tsx` | 添加音量控制 UI | **1 处结构修改** |
| `src/components/ac-battle/AcBattleResult.tsx` | 添加 import + 2 处调用 | **2 处** |
| `src/components/ac-warehouse/AcWarehousePanel.tsx` | 添加 import + 1 处调用 | **1 处** |
| `src/hooks/useVisibility.ts` | 添加 pause/resume 音效 | **1 处** |
| 总计 | — | **~36 处** |

### 7.3 详细代码插入点

#### `src/pages/Game.tsx`

| 行参考 | 插入内容 | 位置 |
|--------|---------|------|
| 导入区 | `import { SoundManager } from '../services/sound/SoundManager.js';` | 文件顶部 |
| ~317 | `SoundManager.crossfadeBGM('shop');` | 存档检测 useEffect 初始化后 |
| ~150 | `SoundManager.play('shop.select');` → `SoundManager.crossfadeBGM('shop');` | handleSelectShop |
| ~329 | `SoundManager.crossfadeBGM('battle');` → `SoundManager.play('battle.start');` | handleStartBattle 第一行 |
| ~395 | 根据 select/deselect/swap 分别 `SoundManager.play('card.*')` | handleCardClick |
| ~407 | `SoundManager.play('card.merge');` | handleMerge 成功时 |
| ~420 | `SoundManager.play('phase.dayAdvance');` → `SoundManager.crossfadeBGM('shop');` | handleNextDay |
| 新增 useEffect | 监听 `battlePhase: 'settle'` 触发 victory/defeat 音效 | 战斗结算检测 |
| 新增 useEffect | 监听 `isVictory` 触发 achievement | 通关检测 |

#### `src/components/ac-battle/AcBattleAnimator.tsx`

| 行参考 | 插入内容 | 位置 |
|--------|---------|------|
| 导入区 | `import { SoundManager } from '../../services/sound/SoundManager.js';` | 文件顶部 |
| ~614 | `SoundManager.play('battle.start');` | GSAP 入场动画后 |
| ~650 | 根据 suit 映射 `SoundManager.play('battle.attack/heal/shield/dot')` + `battle.cardTrigger` | fireTrigger 函数 |
| ~994 | `SoundManager.play('battle.cardTrigger');` | fireProjectile 发射时 |
| ~1000-1003 | killShot/bigHit/hit 条件分支 | onHit 回调 |
| ~895 | `SoundManager.play('battle.fatigue');` | 疲劳事件 |
| ~700 | `SoundManager.play('battle.victory' / 'battle.defeat')` | 庆祝动画 |

#### `src/components/ac-shop/AcShopPanel.tsx`

| 行参考 | 插入内容 | 位置 |
|--------|---------|------|
| 导入区 | `import { useSound } from '../../services/sound/useSound.js';` | 文件顶部 |
| ~304 | `play('shop.select');` | 选店 onClick |
| ~593 | `play('shop.buy')` / `play('shop.cannotAfford')` | 购买 onClick 条件分支 |
| ~564 | `play('shop.refresh');` | 刷新 onClick |
| ~571 | `play('shop.leave');` | 离开 onClick |
| ~278 | `play('shop.extract');` | handleDoExtract |
| ~282 | `play('shop.fuse');` | handleDoFuse |
| ~522 | `play('shop.resultClaim');` | 结果卡领取 onClick |
| ~222 | `play('shop.sell');` | handleDrop（出售） |

#### `src/components/ac-card/AcCardSlot.tsx`

| 行参考 | 插入内容 | 位置 |
|--------|---------|------|
| 导入区 | `import { SoundManager } from '../../services/sound/SoundManager.js';` | 文件顶部 |
| ~100 | `SoundManager.play('card.hover');` | handleMouseEnter |
| ~125 | `SoundManager.play('card.pickup');` | onDragStart |
| ~128 | `SoundManager.play('card.place');` | onDrop |

---

## 10. Autoplay 策略

现代浏览器限制自动播放音频（Autoplay Policy）。处理方案：

### 8.1 初始化流程

```
应用加载 → SoundManager.init() 被调用
  └→ AudioContext 状态检查
      ├─ 'running' → 加载所有音频（桌面端通常可以通过）
      ├─ 'suspended' → 设置标志 pendingInit，在首次用户交互时 resume
      └─ 'closed' → 重新创建 AudioContext
```

### 8.2 首交互激活

```typescript
// 在 App.tsx 或 Game.tsx 的根 useEffect 中
useEffect(() => {
  const activate = () => {
    SoundManager.init().catch(console.warn);
    document.removeEventListener('click', activate);
    document.removeEventListener('touchstart', activate);
    document.removeEventListener('keydown', activate);
  };
  document.addEventListener('click', activate);
  document.addEventListener('touchstart', activate);
  document.addEventListener('keydown', activate);
  return () => {
    document.removeEventListener('click', activate);
    document.removeEventListener('touchstart', activate);
    document.removeEventListener('keydown', activate);
  };
}, []);
```

### 8.3 降级行为

如果 AudioContext 始终无法 resume：
- `SoundManager.isReady()` 返回 `false`
- `play()` 调用静默失败（返回 null）
- 游戏完全可玩，无音效

---

## 11. 音量控制与持久化

### 9.1 localStorage 存储

```typescript
const STORAGE_KEY = 'ac_audio_settings';

interface AudioSettings {
  sfxVolume: number;     // 0-1, 默认 0.8
  bgmVolume: number;     // 0-1, 默认 0.5
  muted: boolean;        // 默认 false
}
```

### 9.2 UI 控制（AcSettingsPanel 变更）

在 `AcSettingsPanel` 中新增：

```
┌─ 设置 ──────────────────────┐
│  ⌨️ 快捷键                   │
│  (现有快捷键列表)             │
│                              │
│  🔈 音效                      │
│  ─────●────────────────── 80% │  ← SFX 音量滑块
│  ──●──────────────────── 50% │  ← BGM 音量滑块（更低调）
│  [🔊 静音]                    │  ← 全局静音开关按钮
│                              │
│  ℹ️ 版本信息                  │
└──────────────────────────────┘
```

### 9.3 音量滑块实现

```typescript
// AcSettingsPanel.tsx 新增
const [sfxVol, setSfxVol] = useState(SoundManager.getSFXVolume());
const [bgmVol, setBgmVol] = useState(SoundManager.getBGMVolume());
const [muted, setMuted] = useState(SoundManager.isMutedAll());

// 滑块 onChange:
SoundManager.setSFXVolume(newVal);
// 或
SoundManager.setBGMVolume(newVal);

// 静音按钮:
if (muted) SoundManager.unmuteAll();
else SoundManager.muteAll();
```

---

## 12. 实现阶段划分

### Phase 0: 基础设施（~2h）

| 任务 | 产出 | 验收标准 |
|------|------|---------|
| 安装 Howler.js | `npm install howler @types/howler` | package.json 有 howler |
| 创建 SoundConfig.ts | 所有 SoundName/BGMTrack 类型 + sprite 配置 | 类型定义完整 |
| 创建 SoundManager.ts | init/play/stop + BGM API + 音量控制 | 单元测试通过 |
| 创建 useSound.ts | React hook 包装 | 组件内可调用 |

### Phase 1: BGM 系统（~1.5h）

| 任务 | 产出 | 验收标准 |
|------|------|---------|
| crossfade 实现 | playBGM/crossfadeBGM/stopBGM | BGM 切换无卡顿 |
| 阶段映射 | subscribeSound.ts 中 phase→BGM 映射 | 阶段切换自动切歌 |
| 胜利/失败回调 | victory/defeat 播完→回 shop BGM | 自动回落 |

### Phase 2: UI/卡牌/商店音效（~3h）

| 任务 | 产出 | 验收标准 |
|------|------|---------|
| Game.tsx 插入 | 9 处音效调用 | 操作有反馈 |
| ShopPanel 插入 | 8 处音效调用 | 购买/出售/萃取/融合有音效 |
| CardSlot 插入 | 4 处音效调用 | 选取/拖拽有音效 |
| ConfirmModal/CardDetail 插入 | 4 处音效调用 | 面板打开有关闭感 |
| subscribeSound.ts | error/toast/state 自动音效 | 错误/通知有音效 |

### Phase 3: 战斗音效（~3h）

| 任务 | 产出 | 验收标准 |
|------|------|---------|
| BattleAnimator 插入 | 6 处音效调用 | 命中/触发/终结有音效 |
| 花色音效映射 | suit→sound 映射表 | ♠♥♦♣音效不同 |
| 变调系统 | rate 随机化 | 同音效重复不单调 |

### Phase 4: 设置面板（~1h）

| 任务 | 产出 | 验收标准 |
|------|------|---------|
| 音量滑块 | SFX/BGM 各一个 range input | 拖动改变音量 |
| 静音开关 | 按钮切换所有音效 | 静音/取消静音有效 |
| localStorage 持久化 | 刷新保留设置 | 音量设置持久化 |

### Phase 5: 占位音效与素材替换（~2h + 素材时间）

| 任务 | 产出 | 验收标准 |
|------|------|---------|
| 生成占位音效 | 使用 Web Audio API 生成简单哔哔/噪声代替 | 所有音效点可听到 |
| 素材替换指南 | 文档说明每首音效的预期效果和时长 | 素材方可按文档制作 |

---

## 13. UI 设置面板变更

### `src/components/ac-settings/AcSettingsPanel.tsx`

**结构变更：**

```
现有:
├─ 快捷键说明
└─ 版本信息

变更为:
├─ 快捷键说明
├─ 🔈 音效设置（新增 section）
│  ├─ SFX 音量: [━━━━●━━━━━] 80%
│  ├─ BGM 音量: [━━━●━━━━━━] 50%
│  └─ [🔊 静音] / [🔇 已静音] 按钮
└─ 版本信息
```

**新增样式：**

```scss
// AcSettingsPanel.scss 新增
.ac-settings__volume {
  margin: 12px 0;
  
  label {
    display: flex;
    align-items: center;
    gap: 8px;
    font-size: 14px;
  }

  input[type="range"] {
    flex: 1;
    height: 4px;
    appearance: none;
    background: var(--glass-border);
    border-radius: 2px;
    
    &::-webkit-slider-thumb {
      appearance: none;
      width: 16px;
      height: 16px;
      border-radius: 50%;
      background: var(--color-accent);
      cursor: pointer;
    }
  }
}
```

---

## 14. 测试策略

### 12.1 单元测试

| 测试 | 文件 | 内容 |
|------|------|------|
| SoundManager init | `SoundManager.test.ts` | 初始化状态、isReady |
| SoundManager play | `SoundManager.test.ts` | play 返回 id、stop 有效 |
| SoundManager BGM | `SoundManager.test.ts` | 同轨去重、crossfade 切换 |
| Volume persistence | `SoundManager.test.ts` | localStorage 读写 |
| SoundConfig integrity | `SoundConfig.test.ts` | 所有 SoundName 在 sprite 中有定义 |

### 12.2 人工验证清单

```
Phase 0: 控制台执行 SoundManager.play('ui.click') → 听到声音 ✅
Phase 1: 游戏从开始到通关，每个阶段 BGM 正确切换 ✅
Phase 2: 每个可交互元素点击都有对应音效 ✅
Phase 3: 战斗每个事件类型都有对应音效 ✅
Phase 4: 拖动滑块音量变化 → localStorage 保存 → 刷新保留 ✅
Phase 5: 所有 35+ 音效点都能听到（允许占位音效）✅
```

### 12.3 占位音效生成方案

在缺乏真实素材时，使用 Web Audio API 生成简单波形：

```typescript
// 占位生成器（SoundManager 内部）
function generatePlaceholder(name: SoundName): AudioBuffer {
  const ctx = SoundManager._audioCtx;
  const duration = SFX_CONFIG[name].duration || 200;
  const buffer = ctx.createBuffer(1, ctx.sampleRate * duration / 1000, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  
  for (let i = 0; i < data.length; i++) {
    const t = i / ctx.sampleRate;
    const freq = name.includes('error') ? 200 : 
                 name.includes('victory') ? 523 : 
                 name.includes('defeat') ? 220 : 440;
    data[i] = Math.sin(2 * Math.PI * freq * t) * Math.max(0, 1 - t / (duration / 1000));
  }
  return buffer;
}
```

---

## 附录：素材替换指南

当获取到真实音效素材时，按以下步骤替换：

### 素材文件要求

| 文件 | 格式 | 采样率 | 比特率 |
|------|------|--------|--------|
| SFX sprite | .mp3 (128k+) + .ogg (q5+) | 44100Hz | 16bit |
| BGM | .mp3 (192k+) + .ogg (q8+) | 44100Hz | 16bit |
| BGM 时长 | loop 曲目 30-120s | — | — |

### Sprite 时间点更新

编辑 `SoundConfig.ts` 中对应 sprite 的 `start` 和 `duration` 值（毫秒）：

```typescript
// 示例：替换 ui sprite
sprite: {
  click:       [0, 120],      // 替换前 [0, 150]
  panelOpen:   [180, 280],    // 替换前 [200, 300]
  // ...
}
```

### 音量微调

如果真实素材音量不合适，在 `SoundConfig.ts` 中调整 `volume` 字段（不重新编码素材）。
