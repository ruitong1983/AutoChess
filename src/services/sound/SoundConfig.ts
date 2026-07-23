// ─── 音效系统配置 ───
// 定义所有 SFX 名称、BGM 曲目和对应的音频文件路径

// ===== 类型定义 =====

/** 所有音效名称（TypeScript 类型保障） */
export type SoundName =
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

  | 'phase.dayAdvance' | 'phase.gameOver' | 'phase.achievement' | 'phase.prepare'

/** BGM 曲目名称（仅循环背景音乐，短事件用 SFX） */
export type BGMTrack =
  | 'menu' | 'shop_am' | 'shop_pm' | 'battle'

/** 单音效配置 */
export interface SoundConfigEntry {
  /** 相对于 public/ 的音频文件路径 */
  src: string
  /** 音量 0-1 */
  volume: number
  /** 所属分类（用于分组控制） */
  category: 'ui' | 'card' | 'shop' | 'battle' | 'phase'
  /** 播放优先级（高优先级打断低） */
  priority: 1 | 2 | 3 | 4
  /** 是否允许同时播放多个实例 */
  allowOverlap?: boolean
  /** 最大并发实例数 */
  maxInstances?: number
}

/** BGM 配置 */
export interface BGMConfigEntry {
  src: string
  volume: number
  loop: boolean
}

// ===== SFX 配置 =====

export const SFX_CONFIG: Record<SoundName, SoundConfigEntry> = {
  // ── UI 交互 ──
  'ui.click':         { src: '/assets/audio/sfx/ui/click.mp3',         volume: 0.4,  category: 'ui',     priority: 4, allowOverlap: true },
  'ui.panelOpen':     { src: '/assets/audio/sfx/ui/panelOpen.mp3',     volume: 0.35, category: 'ui',     priority: 4 },
  'ui.panelClose':    { src: '/assets/audio/sfx/ui/panelClose.mp3',    volume: 0.3,  category: 'ui',     priority: 4 },
  'ui.toast':         { src: '/assets/audio/sfx/ui/toast.mp3',         volume: 0.4,  category: 'ui',     priority: 4 },
  'ui.error':         { src: '/assets/audio/sfx/ui/error.mp3',         volume: 0.5,  category: 'ui',     priority: 4 },
  'ui.shortcut':      { src: '/assets/audio/sfx/ui/shortcut.mp3',      volume: 0.3,  category: 'ui',     priority: 4, allowOverlap: true },
  'ui.pause':         { src: '/assets/audio/sfx/ui/pause.mp3',         volume: 0.25, category: 'ui',     priority: 4 },
  'ui.resume':        { src: '/assets/audio/sfx/ui/resume.mp3',        volume: 0.25, category: 'ui',     priority: 4 },

  // ── 卡牌操作 ──
  'card.select':      { src: '/assets/audio/sfx/card/select.mp3',      volume: 0.35, category: 'card',   priority: 3 },
  'card.deselect':    { src: '/assets/audio/sfx/card/deselect.mp3',    volume: 0.3,  category: 'card',   priority: 3 },
  'card.pickup':      { src: '/assets/audio/sfx/card/pickup.mp3',      volume: 0.3,  category: 'card',   priority: 3 },
  'card.place':       { src: '/assets/audio/sfx/card/place.mp3',       volume: 0.3,  category: 'card',   priority: 3 },
  'card.swap':        { src: '/assets/audio/sfx/card/swap.mp3',        volume: 0.35, category: 'card',   priority: 3 },
  'card.merge':       { src: '/assets/audio/sfx/card/merge.mp3',       volume: 0.45, category: 'card',   priority: 3 },
  'card.upgrade':     { src: '/assets/audio/sfx/card/upgrade.mp3',     volume: 0.5,  category: 'card',   priority: 3 },
  'card.hover':       { src: '/assets/audio/sfx/card/hover.mp3',       volume: 0.15, category: 'card',   priority: 4, allowOverlap: true },

  // ── 商店操作 ──
  'shop.select':      { src: '/assets/audio/sfx/shop/select.mp3',      volume: 0.45, category: 'shop',   priority: 3 },
  'shop.buy':         { src: '/assets/audio/sfx/shop/buy.mp3',         volume: 0.4,  category: 'shop',   priority: 3 },
  'shop.sell':        { src: '/assets/audio/sfx/shop/sell.mp3',        volume: 0.4,  category: 'shop',   priority: 3 },
  'shop.refresh':     { src: '/assets/audio/sfx/shop/refresh.mp3',     volume: 0.4,  category: 'shop',   priority: 3 },
  'shop.extract':     { src: '/assets/audio/sfx/shop/extract.mp3',     volume: 0.45, category: 'shop',   priority: 3 },
  'shop.fuse':        { src: '/assets/audio/sfx/shop/fuse.mp3',        volume: 0.45, category: 'shop',   priority: 3 },
  'shop.cannotAfford':{ src: '/assets/audio/sfx/shop/cannotAfford.mp3',volume: 0.35, category: 'shop',   priority: 3 },
  'shop.leave':       { src: '/assets/audio/sfx/shop/leave.mp3',       volume: 0.3,  category: 'shop',   priority: 3 },
  'shop.resultClaim': { src: '/assets/audio/sfx/shop/resultClaim.mp3', volume: 0.4,  category: 'shop',   priority: 3 },

  // ── 战斗触发行 ──
  'battle.start':     { src: '/assets/audio/sfx/battle/start.mp3',     volume: 0.5,  category: 'battle', priority: 2 },
  'battle.cdReady':   { src: '/assets/audio/sfx/battle/cdReady.mp3',   volume: 0.25, category: 'battle', priority: 4, allowOverlap: true },
  'battle.cardTrigger':{ src: '/assets/audio/sfx/battle/cardTrigger.mp3', volume: 0.35, category: 'battle', priority: 4, maxInstances: 3 },
  'battle.attack':    { src: '/assets/audio/sfx/battle/attack.mp3',    volume: 0.45, category: 'battle', priority: 3, maxInstances: 3 },
  'battle.heal':      { src: '/assets/audio/sfx/battle/heal.mp3',      volume: 0.4,  category: 'battle', priority: 3, maxInstances: 2 },
  'battle.shield':    { src: '/assets/audio/sfx/battle/shield.mp3',    volume: 0.35, category: 'battle', priority: 3, maxInstances: 2 },
  'battle.dot':       { src: '/assets/audio/sfx/battle/dot.mp3',       volume: 0.35, category: 'battle', priority: 3, maxInstances: 2 },
  'battle.hit':       { src: '/assets/audio/sfx/battle/hit.mp3',       volume: 0.45, category: 'battle', priority: 3, maxInstances: 3 },
  'battle.bigHit':    { src: '/assets/audio/sfx/battle/bigHit.mp3',    volume: 0.6,  category: 'battle', priority: 2 },
  'battle.killShot':  { src: '/assets/audio/sfx/battle/killShot.mp3',  volume: 0.7,  category: 'battle', priority: 1 },
  'battle.fatigue':   { src: '/assets/audio/sfx/battle/fatigue.mp3',   volume: 0.5,  category: 'battle', priority: 2 },
  'battle.victory':   { src: '/assets/audio/sfx/battle/victory.mp3',   volume: 0.6,  category: 'battle', priority: 2 },
  'battle.defeat':    { src: '/assets/audio/sfx/battle/defeat.mp3',    volume: 0.5,  category: 'battle', priority: 2 },

  // ── 系统/阶段 ──
  'phase.dayAdvance': { src: '/assets/audio/sfx/phase/dayAdvance.mp3', volume: 0.45, category: 'phase',  priority: 3 },
  'phase.gameOver':   { src: '/assets/audio/sfx/phase/gameOver.mp3',   volume: 0.6,  category: 'phase',  priority: 1 },
  'phase.achievement':{ src: '/assets/audio/sfx/phase/achievement.mp3', volume: 0.7,  category: 'phase',  priority: 1 },
  'phase.prepare':    { src: '/assets/audio/sfx/phase/prepare.mp3',       volume: 0.5,  category: 'phase',  priority: 2 },
}

// ===== BGM 配置 =====

export const BGM_CONFIG: Record<BGMTrack, BGMConfigEntry> = {
  'menu':         { src: '/assets/audio/bgm/menu.mp3',          volume: 0.5,  loop: true },
  'shop_am':      { src: '/assets/audio/bgm/shop_am.mp3',       volume: 0.45, loop: true },
  'shop_pm':      { src: '/assets/audio/bgm/shop_pm.mp3',       volume: 0.45, loop: true },
  'battle':       { src: '/assets/audio/bgm/battle.mp3',        volume: 0.55, loop: true },
}

// ===== 阶段 → BGM 映射（基础映射，不分时段） =====
export const PHASE_BGM_MAP: Record<string, BGMTrack> = {
  'shop-choice':  'shop_am',
  'shop':         'shop_am',
  'battle':       'battle',
}

// ===== 分时 BGM 解析 =====
// 根据 eventsRemaining 自动选择上午/下午/夜晚对应的 BGM
// eventsRemaining: 2=上午, 1=下午, 0=夜晚
export function resolvePhaseBGM(phase: string, eventsRemaining?: number): BGMTrack | null {
  // 商店阶段按剩余事件数区分上午/下午
  if (phase === 'shop-choice' || phase === 'shop') {
    if (eventsRemaining !== undefined) {
      if (eventsRemaining >= 2) return 'shop_am'
      if (eventsRemaining === 1) return 'shop_pm'
    }
    return 'shop_am' // fallback
  }
  // preparation 用 SFX，无 BGM
  if (phase === 'preparation') return null
  // 其他阶段走基础映射
  return PHASE_BGM_MAP[phase] ?? 'menu'
}

// ===== 辅助函数 =====

/** 获取所有 SoundName */
export function getAllSoundNames(): SoundName[] {
  return Object.keys(SFX_CONFIG) as SoundName[]
}

/** 获取指定分类的所有 SoundName */
export function getSoundsByCategory(category: SoundConfigEntry['category']): SoundName[] {
  return getAllSoundNames().filter(n => SFX_CONFIG[n].category === category)
}

/** 验证一个字符串是否为有效的 SoundName */
export function isValidSoundName(name: string): name is SoundName {
  return name in SFX_CONFIG
}
