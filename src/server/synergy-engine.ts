/**
 * 自走棋扑克模式 — 流派引擎
 *
 * 纯函数。输入 9 张手牌 → 计算流派激活状态。
 */
import { AcSuit as S } from '../types/card.js';
import { AcHandType } from '../types/golem.js';
import type { SynergyDef, SynergyCondition, SynergyState, SynergyTierState, HandRankHook } from '../types/synergy.js';
import type { AcCard } from '../types/card.js';
import { evaluateWindows } from './hand-evaluator.js';
import type { WindowResult } from '../types/golem.js';

// ─── 星级转数值 ────────────────────────────────

export function rankToNumber(rank: number): number {
  if (rank >= 8) return 8;
  if (rank >= 4) return 4;
  if (rank >= 2) return 2;
  return 1;
}

// ─── 10 套流派定义 ─────────────────────────────

export const SYNERGY_DEFINITIONS: SynergyDef[] = [
  // ① ♥ 永恒之心
  {
    id: 'heart-eternal', name: '永恒之心', icon: '♥',
    condition: { type: 'suit', suit: S.HEART, required: [2, 4, 6] },
    tiers: [
      { tier: 1, required: 2, effectLabel: (s) => `全体治疗 +${s * 3}%`,
        handRankHooks: [{ handType: AcHandType.ONE_PAIR, effectId: 'heal_target+1', description: () => '治疗目标+1', requiresTierActive: true }] },
      { tier: 2, required: 4, effectLabel: (s) => `溢出治疗 ${s * 2}% → 护盾`,
        handRankHooks: [{ handType: AcHandType.FLUSH, effectId: 'overflow_x1.5', description: () => '转化率×1.5', requiresTierActive: true }] },
      { tier: 3, required: 6, effectLabel: (s) => `每8s全体回复 ${(3 + s * 0.5).toFixed(1)} HP`,
        handRankHooks: [
          { handType: AcHandType.STRAIGHT_FLUSH, effectId: 'tick_interval_6s', description: () => '间隔降至6s', requiresTierActive: true },
          { handType: AcHandType.ROYAL_FLUSH, effectId: 'clean_dot_on_tick', description: () => '回复清DoT', requiresTierActive: true },
        ] },
    ],
    aceBreak: { suit: S.HEART, description: '治疗可暴击(1.5-3倍)' },
    tags: ['🏥回复', '🛡️持久', '大后期'],
  },
  // ② ♠ 暗影刺杀
  {
    id: 'spade-assassin', name: '暗影刺杀', icon: '♠',
    condition: { type: 'suit', suit: S.SPADE, required: [2, 4, 6] },
    tiers: [
      { tier: 1, required: 2, effectLabel: (s) => `全体攻击 +${s * 3}%`,
        handRankHooks: [{ handType: AcHandType.ONE_PAIR, effectId: 'atk+5%', description: () => '攻击再+5%', requiresTierActive: true }] },
      { tier: 2, required: 4, effectLabel: (s) => `击杀 ${30 + s}% 概率刷新CD`,
        handRankHooks: [{ handType: AcHandType.FLUSH, effectId: 'refresh+10%', description: () => '刷新概率+10%', requiresTierActive: true }] },
      { tier: 3, required: 6, effectLabel: (s) => `攻击 ${(10 + s * 0.5).toFixed(1)}% 概率双倍`,
        handRankHooks: [
          { handType: AcHandType.FOUR_OF_A_KIND, effectId: 'double+15%', description: () => '双倍概率+15%', requiresTierActive: true },
          { handType: AcHandType.STRAIGHT_FLUSH, effectId: 'triple_damage', description: () => '三倍攻击', requiresTierActive: true },
        ] },
    ],
    aceBreak: { suit: S.SPADE, description: '20%概率斩杀HP<15%目标' },
    tags: ['🗡️爆发', '⚡连杀', '中期'],
  },
  // ③ ♦ 不破金盾
  {
    id: 'diamond-bulwark', name: '不破金盾', icon: '♦',
    condition: { type: 'suit', suit: S.DIAMOND, required: [2, 4, 6] },
    tiers: [
      { tier: 1, required: 2, effectLabel: (s) => `全体护盾 +${s * 3}%`,
        handRankHooks: [{ handType: AcHandType.ONE_PAIR, effectId: 'shield+5%', description: () => '护盾再+5%', requiresTierActive: true }] },
      { tier: 2, required: 4, effectLabel: (s) => `开场获得 ${10 + s * 2} 护盾`,
        handRankHooks: [{ handType: AcHandType.FLUSH, effectId: 'opening_shield_x1.5', description: () => '开场盾×1.5', requiresTierActive: true }] },
      { tier: 3, required: 6, effectLabel: (s) => `护盾击破反伤 ${(15 + s * 0.5).toFixed(1)}%`,
        handRankHooks: [
          { handType: AcHandType.FULL_HOUSE, effectId: 'retal_x1.5', description: () => '反伤×1.5', requiresTierActive: true },
          { handType: AcHandType.FOUR_OF_A_KIND, effectId: 'stun_on_break', description: () => '击破眩晕攻击者1s', requiresTierActive: true },
        ] },
    ],
    aceBreak: { suit: S.DIAMOND, description: '盾不衰减，击破时眩晕攻击者1.5s' },
    tags: ['🛡️防守', '🔄反伤', '中后期'],
  },
  // ④ ♣ 瘟疫之源
  {
    id: 'plague-source', name: '瘟疫之源', icon: '♣',
    condition: { type: 'suit', suit: S.CLUB, required: [2, 4, 6] },
    tiers: [
      { tier: 1, required: 2, effectLabel: (s) => `DoT伤害 +${s * 3}%`,
        handRankHooks: [{ handType: AcHandType.ONE_PAIR, effectId: 'dot_stack+1', description: () => '层数上限+1', requiresTierActive: true }] },
      { tier: 2, required: 4, effectLabel: (s) => `DoT伤害额外 +${Math.floor(s * 0.2)}%`,
        handRankHooks: [{ handType: AcHandType.FLUSH, effectId: 'dot_extra_x2', description: () => '额外伤害翻倍', requiresTierActive: true }] },
      { tier: 3, required: 6, effectLabel: (s) => `每秒 ${(5 + s * 0.3).toFixed(1)}% 传染概率`,
        handRankHooks: [
          { handType: AcHandType.STRAIGHT_FLUSH, effectId: 'spread_x2', description: () => '传染概率翻倍', requiresTierActive: true },
          { handType: AcHandType.FOUR_OF_A_KIND, effectId: 'spread_skip_shield', description: () => '传染跳过有盾目标', requiresTierActive: true },
        ] },
    ],
    aceBreak: { suit: S.CLUB, description: '无限叠层，传染概率翻倍' },
    tags: ['☠️毒素', '🔄传染', '大后期'],
  },
  // ⑤ ♠♥ 嗜血狂战
  {
    id: 'bloodthirst', name: '嗜血狂战', icon: '⚔️',
    condition: { type: 'two_suit', suits: [S.SPADE, S.HEART], required: [2, 3, 4] },
    tiers: [
      { tier: 1, required: 2, effectLabel: (s) => `攻击 ${(20 + s * 0.5).toFixed(1)}% → 治疗`,
        handRankHooks: [{ handType: AcHandType.ONE_PAIR, effectId: 'convert+10%', description: () => '转化率+10%', requiresTierActive: true }] },
      { tier: 2, required: 3, effectLabel: (s) => `吸血率 +${s * 0.5}%`,
        handRankHooks: [{ handType: AcHandType.STRAIGHT, effectId: 'vamp_x1.5', description: () => '顺子卡吸血率×1.5', requiresTierActive: true }] },
      { tier: 3, required: 4, effectLabel: () => `溢出治疗 2:1 转为ATK`,
        handRankHooks: [
          { handType: AcHandType.FULL_HOUSE, effectId: 'convert_1:1', description: () => '溢出→ATK提升到1:1', requiresTierActive: true },
        ] },
    ],
    aceBreak: { suit: S.SPADE, description: '满穿确保吸血足额' },
    tags: ['⚔️进攻续航', '中期统治'],
  },
  // ⑥ ♦♣ 荆棘毒阵
  {
    id: 'thorn-poison', name: '荆棘毒阵', icon: '☠️',
    condition: { type: 'two_suit', suits: [S.DIAMOND, S.CLUB], required: [2, 3, 4] },
    tiers: [
      { tier: 1, required: 2, effectLabel: () => '受击挂1层DoT',
        handRankHooks: [{ handType: AcHandType.ONE_PAIR, effectId: 'retal_dot_2', description: () => '受击挂2层DoT', requiresTierActive: true }] },
      { tier: 2, required: 3, effectLabel: (s) => `反伤DoT +${s}%`,
        handRankHooks: [{ handType: AcHandType.TWO_PAIR, effectId: 'extra_dot_on_hit', description: () => '有盾友方受击给攻击者额外挂1层', requiresTierActive: true }] },
      { tier: 3, required: 4, effectLabel: () => '护盾击破时挂3层DoT',
        handRankHooks: [{ handType: AcHandType.STRAIGHT, effectId: 'break_dot_5', description: () => '盾破挂5层DoT', requiresTierActive: true }] },
    ],
    aceBreak: { suit: S.CLUB, description: '反毒永不消退' },
    tags: ['🛡️☠️防守反伤', '大后期'],
  },
  // ⑦ ♥♦ 圣盾永动
  {
    id: 'sacred-cycle', name: '圣盾永动', icon: '♻️',
    condition: { type: 'two_suit', suits: [S.HEART, S.DIAMOND], required: [2, 3, 4] },
    tiers: [
      { tier: 1, required: 2, effectLabel: () => 'HoT 20% → 护盾',
        handRankHooks: [{ handType: AcHandType.ONE_PAIR, effectId: 'convert_25%', description: () => '转化率提到25%', requiresTierActive: true }] },
      { tier: 2, required: 3, effectLabel: (s) => `转化率 +${s * 0.5}%`,
        handRankHooks: [{ handType: AcHandType.STRAIGHT, effectId: 'extra_2shield', description: () => '循环每跳额外+2盾', requiresTierActive: true }] },
      { tier: 3, required: 4, effectLabel: () => '护盾每吸收100伤害回5HP',
        handRankHooks: [
          { handType: AcHandType.FULL_HOUSE, effectId: 'heal_8per100', description: () => '回8HP/100伤害', requiresTierActive: true },
          { handType: AcHandType.FOUR_OF_A_KIND, effectId: 'shield_no_decay', description: () => '盾永不衰减', requiresTierActive: true },
        ] },
    ],
    aceBreak: { suit: S.DIAMOND, description: '永久盾→循环成立' },
    tags: ['♻️永动机', 'Day8+发力'],
  },
  // ⑧ ♠♣ 黑死病
  {
    id: 'black-death', name: '黑死病', icon: '💀',
    condition: { type: 'two_suit', suits: [S.SPADE, S.CLUB], required: [2, 3, 4] },
    tiers: [
      { tier: 1, required: 2, effectLabel: () => '攻击刷新DoT持续时间',
        handRankHooks: [{ handType: AcHandType.ONE_PAIR, effectId: 'refresh+2s', description: () => '刷新+2s', requiresTierActive: true }] },
      { tier: 2, required: 3, effectLabel: () => '攻击额外挂1层DoT',
        handRankHooks: [{ handType: AcHandType.STRAIGHT, effectId: 'dot_on_hit_x2', description: () => '挂2层DoT', requiresTierActive: true }] },
      { tier: 3, required: 4, effectLabel: () => '每层DoT使攻击+5%',
        handRankHooks: [{ handType: AcHandType.FOUR_OF_A_KIND, effectId: 'atk_per_dot+10%', description: () => '每层+10%', requiresTierActive: true }] },
    ],
    aceBreak: { suit: S.CLUB, description: '无限叠层+永不消退' },
    tags: ['🗡️☠️锁定击杀', '中期压制'],
  },
  // ⑨ ⚡ 疾风快攻
  {
    id: 'swift-rush', name: '疾风快攻', icon: '⚡',
    condition: { type: 'number_range', range: [2, 6], required: [4, 6, 9] },
    tiers: [
      { tier: 1, required: 4, effectLabel: (s) => `全队CD -${(s * 0.8).toFixed(1)}%`,
        handRankHooks: [{ handType: AcHandType.THREE_OF_A_KIND, effectId: 'cd-5%', description: () => 'CD再-5%', requiresTierActive: true }] },
      { tier: 2, required: 6, effectLabel: (s) => `CD -${(15 + s * 0.5).toFixed(1)}%，效果-10%`,
        handRankHooks: [
          { handType: AcHandType.FOUR_OF_A_KIND, effectId: 'cancel_penalty', description: () => '取消惩罚', requiresTierActive: true },
          { handType: AcHandType.FULL_HOUSE, effectId: 'penalty-5%', description: () => '惩罚降至-5%', requiresTierActive: true },
        ] },
      { tier: 3, required: 9, effectLabel: (s) => `CD -${(25 + s * 0.3).toFixed(1)}%，取消惩罚`,
        handRankHooks: [{ handType: AcHandType.FOUR_OF_A_KIND, effectId: 'cd-5%_t3', description: () => 'CD再-5%', requiresTierActive: true }] },
    ],
    tags: ['⚡高频率', '前期统治', '后期乏力'],
  },
  // ⑩ 💥 聚能重击
  {
    id: 'heavy-strike', name: '聚能重击', icon: '💥',
    condition: { type: 'number_range', range: [10, 14], required: [4, 6, 9] },
    tiers: [
      { tier: 1, required: 4, effectLabel: (s) => `首轮CD -${(15 + s * 0.5).toFixed(1)}%`,
        handRankHooks: [{ handType: AcHandType.ONE_PAIR, effectId: 'first_dmg+10%', description: () => '首轮伤害+10%', requiresTierActive: true }] },
      { tier: 2, required: 6, effectLabel: (s) => `首轮CD -${(25 + s * 0.3).toFixed(1)}%，伤害+30%`,
        handRankHooks: [
          { handType: AcHandType.TWO_PAIR, effectId: 'first_dmg+15%', description: () => '首轮再+15%', requiresTierActive: true },
          { handType: AcHandType.STRAIGHT, effectId: 'first_crit+15%', description: () => '首轮暴击率+15%', requiresTierActive: true },
        ] },
      { tier: 3, required: 9, effectLabel: () => '首轮双倍伤害，后续CD+15%',
        handRankHooks: [
          { handType: AcHandType.FOUR_OF_A_KIND, effectId: 'first_triple', description: () => '首轮三倍', requiresTierActive: true },
          { handType: AcHandType.STRAIGHT_FLUSH, effectId: 'remove_penalty', description: () => '后续CD惩罚取消', requiresTierActive: true },
        ] },
    ],
    aceBreak: { suit: S.SPADE, description: '满穿+双倍=首轮斩杀' },
    tags: ['💥一波流', '高风险', 'Day5+发力'],
  },
  // ⑪ 🧲 同频共振
  {
    id: 'resonance', name: '同频共振', icon: '🧲',
    condition: { type: 'resonance_chain', required: [1, 2, 3] },
    tiers: [
      { tier: 1, required: 1, effectLabel: (s) => `共享CD，强度+${(s * 2).toFixed(0)}%`,
        handRankHooks: [{ handType: AcHandType.ONE_PAIR, effectId: 'chain_dmg-15%', description: () => '衰减降至15%', requiresTierActive: true }] },
      { tier: 2, required: 2, effectLabel: (s) => `${(20 + s).toFixed(0)}% 跨链触发`,
        handRankHooks: [{ handType: AcHandType.FULL_HOUSE, effectId: 'chain_no_decay', description: () => '衰减取消', requiresTierActive: true }] },
      { tier: 3, required: 3, effectLabel: () => '全场共振(衰减30%)',
        handRankHooks: [{ handType: AcHandType.FOUR_OF_A_KIND, effectId: 'chain_full_effect', description: () => '本链满效传递', requiresTierActive: true }] },
    ],
    tags: ['🧲链接', '🔄共振', '反直觉'],
  },
  // ⑫ 🎯 孤注一掷
  {
    id: 'all-in', name: '孤注一掷', icon: '🎯',
    condition: { type: 'center_card', required: [1, 2, 3] },
    tiers: [
      { tier: 1, required: 1, effectLabel: (s) => `中心CD-15%，效果+${(s * 10).toFixed(0)}%`,
        handRankHooks: [{ handType: AcHandType.ONE_PAIR, effectId: 'center_effect+5%', description: () => '效果再+5%', requiresTierActive: true }] },
      { tier: 2, required: 2, effectLabel: () => '中心触发2次,邻牌CD+10%',
        handRankHooks: [{ handType: AcHandType.STRAIGHT, effectId: 'remove_adj_penalty', description: () => '邻牌CD惩罚取消', requiresTierActive: true }] },
      { tier: 3, required: 3, effectLabel: () => '中心Boss化(×3、无敌2s)',
        handRankHooks: [
          { handType: AcHandType.STRAIGHT_FLUSH, effectId: 'invincible_4s', description: () => '无敌延长至4s', requiresTierActive: true },
          { handType: AcHandType.ROYAL_FLUSH, effectId: 'first_hit_x5', description: () => '首次触发×5', requiresTierActive: true },
        ] },
    ],
    aceBreak: { suit: S.SPADE, description: '满穿+斩杀线20%' },
    tags: ['🎯聚焦', '💥高风险', '🃏养C位'],
  },
];

// ─── 牌型挂钩评估 ─────────────────────────────────

/**
 * 评估某个流派在当前窗口中是否有牌型挂钩激活
 */
function evaluateHandRankBonuses(
  def: SynergyDef,
  activeTier: number,
  windows: WindowResult[],
  totalStars: number,
): HandRankHook[] {
  if (windows.length === 0) return [];

  // 收集所有窗口中出现的牌型（去重）
  const handTypesInWindows = new Set<AcHandType>();
  for (const w of windows) {
    handTypesInWindows.add(w.handType);
  }

  const hooks: HandRankHook[] = [];

  for (const tierDef of def.tiers) {
    if (!tierDef.handRankHooks) continue;
    for (const hookDef of tierDef.handRankHooks) {
      const shouldCheck = hookDef.requiresTierActive ? activeTier >= tierDef.tier : true;
      const isActive = shouldCheck && handTypesInWindows.has(hookDef.handType);
      hooks.push({
        handType: hookDef.handType,
        description: hookDef.description(totalStars),
        effectId: hookDef.effectId,
        isActive,
      });
    }
  }

  return hooks;
}

// ─── 同频共振辅助 ─────────────────────────────────

interface ResonanceChain {
  indices: number[];
  number: number;
}

/** 查找相邻同数字链 */
export function findResonanceChains(cards: (AcCard | null)[]): ResonanceChain[] {
  const chains: ResonanceChain[] = [];
  let currentChain: number[] | null = null;
  let currentNumber = 0;

  for (let i = 0; i < 8; i++) {
    const a = cards[i];
    const b = cards[i + 1];
    if (a && b && a.number === b.number) {
      if (currentChain && a.number === currentNumber) {
        // 扩展到已有链
        if (!currentChain.includes(i)) currentChain.push(i);
        if (!currentChain.includes(i + 1)) currentChain.push(i + 1);
      } else {
        // 新链
        if (currentChain && currentChain.length >= 2) {
          chains.push({ indices: [...currentChain].sort(), number: currentNumber });
        }
        currentChain = [i, i + 1];
        currentNumber = a.number;
      }
    } else {
      if (currentChain && currentChain.length >= 2) {
        chains.push({ indices: [...currentChain].sort(), number: currentNumber });
      }
      currentChain = null;
      currentNumber = 0;
    }
  }
  if (currentChain && currentChain.length >= 2) {
    chains.push({ indices: [...currentChain].sort(), number: currentNumber });
  }

  return chains;
}

// ─── 孤注一掷辅助 ─────────────────────────────────

/**
 * 检查C位王牌条件
 * @returns 0=未满足, 1=T1, 2=T2, 3=T3
 */
export function checkAllInCondition(cards: (AcCard | null)[]): number {
  const center = cards[4];
  if (!center) return 0;

  const others = cards.filter((c, i): c is AcCard => c !== null && i !== 4);
  if (others.length === 0) return 3; // 只有中心牌→终极

  const maxOther = Math.max(...others.map(c => c.number));
  const sumOthers = others.reduce((s, c) => s + c.number, 0);

  if (center.number >= maxOther * 2 && center.number > sumOthers / 2) return 3; // T3
  if (center.number > sumOthers / 2) return 2; // T2
  if (center.number >= maxOther) return 1; // T1
  return 0;
}

/** 条件描述映射 */
export function describeCondition(cond: SynergyCondition): string {
  switch (cond.type) {
    case 'suit': return `场上${cond.suit}牌数量`;
    case 'two_suit': return `场上${cond.suits[0]}和${cond.suits[1]}各至少X张`;
    case 'number_range': return `场上数值${cond.range[0]}-${cond.range[1]}的牌数量`;
    case 'resonance_chain': return `相邻同数字链数量`;
    case 'center_card': return `中心牌数值条件`;
  }
}

/** 计算当前棋盘上的流派状态 */
export function calculateSynergies(handCards: (AcCard | null)[]): SynergyState[] {
  const cards = handCards.filter((c): c is AcCard => c !== null);
  if (cards.length === 0) return [];

  // 计算窗口牌型（所有流派共享）
  const windows = evaluateWindows(handCards);

  const result: SynergyState[] = [];

  for (const def of SYNERGY_DEFINITIONS) {
    let matchingCards: AcCard[] = [];
    const cond = def.condition;

    switch (cond.type) {
      case 'suit':
        matchingCards = cards.filter(c => c.suit === cond.suit);
        break;
      case 'two_suit':
        matchingCards = cards.filter(c => c.suit === cond.suits[0] || c.suit === cond.suits[1]);
        break;
      case 'number_range':
        matchingCards = cards.filter(c => c.number >= cond.range[0] && c.number <= cond.range[1]);
        break;
      case 'resonance_chain':
        matchingCards = cards; // all cards potentially in chains
        break;
      case 'center_card':
        // 使用 handCards[4] 直接取中心格，而非从 compacted cards 按索引过滤
        // 因为当中心格前有空位时，compacted 数组索引 4 不是真正的中心格
        matchingCards = handCards[4] ? [handCards[4] as AcCard] : [];
        break;
    }

    // 计算每次符合条件的牌的数量
    let perSuitCount: number | [number, number];
    let chainCount = 0;
    let allInTier = 0;
    // 缓存共振链结果（避免多次调用 findResonanceChains）
    let resonanceChains: ResonanceChain[] | null = null;

    switch (cond.type) {
      case 'two_suit':
        {
          const count0 = cards.filter(c => c.suit === cond.suits[0]).length;
          const count1 = cards.filter(c => c.suit === cond.suits[1]).length;
          perSuitCount = [count0, count1];
        }
        break;
      case 'resonance_chain':
        resonanceChains = findResonanceChains(handCards);
        chainCount = resonanceChains.length;
        perSuitCount = chainCount;
        break;
      case 'center_card':
        allInTier = checkAllInCondition(handCards);
        perSuitCount = allInTier;
        break;
      default:
        perSuitCount = matchingCards.length;
    }

    if ((cond.type === 'resonance_chain' && chainCount === 0) ||
        (cond.type === 'center_card' && allInTier === 0) ||
        (cond.type !== 'resonance_chain' && cond.type !== 'center_card' && matchingCards.length === 0)) {
      continue;
    }

    // 计算总星数（仅条件范围内）
    let totalStars: number;
    if (cond.type === 'resonance_chain') {
      // 链上牌的总星数（使用已缓存的 resonanceChains）
      const chains = resonanceChains ?? findResonanceChains(handCards);
      const chainIndices = new Set(chains.flatMap(ch => ch.indices));
      totalStars = 0;
      for (const idx of chainIndices) {
        const c = handCards[idx];
        if (c) totalStars += rankToNumber(c.rank);
      }
    } else if (cond.type === 'center_card') {
      const center = cards.find(c => c.id === handCards[4]?.id);
      totalStars = center ? rankToNumber(center.rank) : 0;
    } else {
      totalStars = matchingCards.reduce((sum, c) => sum + rankToNumber(c.rank), 0);
    }

    // 判断每层是否激活
    const tiers: SynergyTierState[] = [];
    let activeTier = 0;

    for (let i = 0; i < def.tiers.length; i++) {
      const tierDef = def.tiers[i];
      let current: number;

      if (cond.type === 'two_suit') {
        const [c0, c1] = perSuitCount as [number, number];
        current = Math.min(c0, c1);
      } else if (cond.type === 'resonance_chain') {
        current = chainCount;
      } else if (cond.type === 'center_card') {
        current = allInTier;
      } else {
        current = matchingCards.length;
      }

      const met = current >= tierDef.required;
      if (met) activeTier = tierDef.tier;

      tiers.push({
        tier: tierDef.tier,
        required: tierDef.required,
        current,
        met,
        effectLabel: tierDef.effectLabel(totalStars),
      });
    }

    // 检测是否持有 Ace 质变卡
    let hasAceBreak = false;
    if (def.aceBreak && activeTier >= def.tiers[def.tiers.length - 1].tier) {
      hasAceBreak = cards.some(
        c => c.suit === def.aceBreak!.suit && c.number === 14
      );
    }

    // 没有任何层阶激活则跳过
    if (activeTier === 0) continue;

    // 牌型挂钩评估
    const activeHandRankBonuses = evaluateHandRankBonuses(def, activeTier, windows, totalStars);
    const bonusCount = activeHandRankBonuses.filter(h => h.isActive).length;

    // 排序权重：激活Tier × 1000 + 挂钩数 × 100 + 完成率
    const highestRequired = def.tiers[def.tiers.length - 1].required;
    const totalCount: number = cond.type === 'two_suit'
      ? Math.max(...(perSuitCount as [number, number]))
      : cond.type === 'resonance_chain' ? chainCount
      : cond.type === 'center_card' ? allInTier
      : matchingCards.length;
    const completionRate = totalCount / highestRequired;
    const sortWeight = activeTier * 1000 + bonusCount * 100 + Math.round(completionRate * 100);

    result.push({
      id: def.id,
      name: def.name,
      icon: def.icon,
      conditionLabel: describeCondition(cond),
      tiers,
      activeTier,
      totalStars,
      hasAceBreak,
      tags: def.tags,
      activeHandRankBonuses,
      sortWeight,
    });
  }

  result.sort((a, b) => b.sortWeight - a.sortWeight);
  return result;
}

/** 给定星数，渲染层阶效果文字 */
export function formatSynergyEffect(def: SynergyDef, tierIdx: number, stars: number): string {
  const tier = def.tiers[tierIdx];
  if (!tier) return '';
  const label = tier.effectLabel(stars);
  return `${'●'.repeat(tier.tier)} ${label}`;
}
