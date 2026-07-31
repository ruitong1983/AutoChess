/**
 * 自走棋扑克模式 — 流派引擎
 *
 * 纯函数。输入 9 张手牌 → 计算流派激活状态。
 */
import { AcSuit as S, AcRank } from '../types/card.js';
import type { SynergyDef, SynergyCondition, SynergyState, SynergyTierState } from '../types/synergy.js';
import type { AcCard } from '../types/card.js';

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
      { tier: 1, required: 2, effectLabel: (s) => `治疗量+${(s * 6).toFixed(0)}%；20%治疗量→额外伤害` },
      { tier: 2, required: 4, effectLabel: (s) => `治疗量+${(s * 6).toFixed(0)}%；35%治疗量→额外伤害；溢出治疗→护盾` },
      { tier: 3, required: 6, effectLabel: (s) => `治疗量+${(s * 6).toFixed(0)}%；50%治疗量→额外伤害；每4s回复` },
    ],
    aceBreak: { suit: S.HEART, description: '治疗可暴击(1.5-3倍)' },
    tags: ['🏥回复', '🛡️持久', '大后期'],
  },
  // ② ♠ 暗影刺杀
  {
    id: 'spade-assassin', name: '暗影刺杀', icon: '♠',
    condition: { type: 'suit', suit: S.SPADE, required: [2, 4, 6] },
    tiers: [
      { tier: 1, required: 2, effectLabel: (s) => `全体攻击 +${s * 5}%` },
      { tier: 2, required: 4, effectLabel: (s) => `攻击 ${30 + s}% 概率重置CD` },
      { tier: 3, required: 6, effectLabel: (s) => `攻击 ${(15 + s * 1).toFixed(1)}% 概率双倍` },
    ],
    aceBreak: { suit: S.SPADE, description: '20%概率斩杀HP<15%目标' },
    tags: ['🗡️爆发', '⚡连杀', '中期'],
  },
  // ③ ♦ 不破金盾
  {
    id: 'diamond-bulwark', name: '不破金盾', icon: '♦',
    condition: { type: 'suit', suit: S.DIAMOND, required: [2, 4, 6] },
    tiers: [
      { tier: 1, required: 2, effectLabel: (s) => `全体护盾 +${(s * 12).toFixed(0)}%` },
      { tier: 2, required: 4, effectLabel: (s) => `开场获得 ${40 + s * 7} 护盾` },
      { tier: 3, required: 6, effectLabel: (s) => `护盾击破反伤 ${(30 + s * 1.5).toFixed(1)}%` },
    ],
    aceBreak: { suit: S.DIAMOND, description: '护盾击破时眩晕攻击者1.5s' },
    tags: ['🛡️防守', '🔄反伤', '中后期'],
  },
  // ④ ♣ 瘟疫之源
  {
    id: 'plague-source', name: '瘟疫之源', icon: '♣',
    condition: { type: 'suit', suit: S.CLUB, required: [2, 4, 6] },
    tiers: [
      { tier: 1, required: 2, effectLabel: (s) => `DoT伤害 +${s * 3}%` },
      { tier: 2, required: 4, effectLabel: (_s) => `DoT持续 +3s` },
      { tier: 3, required: 6, effectLabel: (s) => `每秒 ${(5 + s * 0.3).toFixed(1)}% 传染概率` },
    ],
    aceBreak: { suit: S.CLUB, description: '传染概率翻倍；自身DoT永续' },
    tags: ['☠️毒素', '🔄传染', '大后期'],
  },
  // ⑤ ♠♥ 嗜血狂战
  {
    id: 'bloodthirst', name: '嗜血狂战', icon: '⚔️',
    condition: { type: 'two_suit', suits: [S.SPADE, S.HEART], required: [2, 3, 4] },
    tiers: [
      { tier: 1, required: 2, effectLabel: (s) => `攻击 ${(50 + s * 3).toFixed(1)}% → 治疗；受击回复5%伤害值` },
      { tier: 2, required: 3, effectLabel: (s) => `吸血率 +${(s * 4).toFixed(1)}%` },
      { tier: 3, required: 4, effectLabel: () => '溢出治疗 1:1 转为真实伤害' },
    ],
    aceBreak: { suit: S.SPADE, description: '满穿确保吸血足额' },
    tags: ['⚔️进攻续航', '中期统治'],
  },
  // ⑥ ♦♣ 荆棘毒阵
  {
    id: 'thorn-poison', name: '荆棘毒阵', icon: '☠️',
    condition: { type: 'two_suit', suits: [S.DIAMOND, S.CLUB], required: [2, 3, 4] },
    tiers: [
      { tier: 1, required: 2, effectLabel: () => '持盾时受击挂1层DoT' },
      { tier: 2, required: 3, effectLabel: (s) => `反伤DoT +${s}%` },
      { tier: 3, required: 4, effectLabel: () => '护盾击破时挂3层DoT' },
    ],
    aceBreak: { suit: S.CLUB, description: '反毒永不消退' },
    tags: ['🛡️☠️防守反伤', '大后期'],
  },
  // ⑦ ♥♦ 圣盾永动
  {
    id: 'sacred-cycle', name: '圣盾永动', icon: '♻️',
    condition: { type: 'two_suit', suits: [S.HEART, S.DIAMOND], required: [2, 3, 4] },
    tiers: [
      { tier: 1, required: 2, effectLabel: (_s) => 'HoT 65%→盾，每10盾 CD-1%(上限20%)' },
      { tier: 2, required: 3, effectLabel: (s) => `转化率+${(s * 2).toFixed(0)}%；每10盾 CD-1%(上限40%)` },
      { tier: 3, required: 4, effectLabel: (_s) => '每100吸收回12HP，每10盾 CD-1%(上限60%)' },
    ],
    aceBreak: { suit: S.DIAMOND, description: 'CDR上限提升至80%' },
    tags: ['♻️永动机', 'Day8+发力'],
  },
  // ⑧ ♠♣ 黑死病
  {
    id: 'black-death', name: '黑死病', icon: '💀',
    condition: { type: 'two_suit', suits: [S.SPADE, S.CLUB], required: [2, 3, 4] },
    tiers: [
      { tier: 1, required: 2, effectLabel: () => '攻击刷新DoT持续时间' },
      { tier: 2, required: 3, effectLabel: () => '攻击额外挂1层DoT' },
      { tier: 3, required: 4, effectLabel: () => '每层DoT使攻击+5%' },
    ],
    aceBreak: { suit: S.CLUB, description: 'DoT永不消退' },
    tags: ['🗡️☠️锁定击杀', '中期压制'],
  },
  // ⑨ ⚡ 疾风快攻
  {
    id: 'swift-rush', name: '疾风快攻', icon: '⚡',
    condition: { type: 'number_range', range: [2, 6], required: [2, 4, 6] },
    tiers: [
      { tier: 1, required: 2, effectLabel: () => '全队CD-10%，伤害-15%' },
      { tier: 2, required: 4, effectLabel: () => '全队CD-20%，伤害-20%' },
      { tier: 3, required: 6, effectLabel: () => '全队CD-25%，无伤害惩罚' },
    ],
    tags: ['⚡高频率'],
  },
  // ⑩ 💥 聚能重击
  {
    id: 'heavy-strike', name: '聚能重击', icon: '💥',
    condition: { type: 'number_range', range: [10, 14], required: [2, 4, 6] },
    tiers: [
      { tier: 1, required: 2, effectLabel: () => '首轮CD-15%，首轮伤害+50%' },
      { tier: 2, required: 4, effectLabel: () => '首轮CD-20%，首轮伤害+100%' },
      { tier: 3, required: 6, effectLabel: () => '首轮CD-25%，首轮伤害+200%，后续CD+20%' },
    ],
    tags: ['💥一波流'],
  },
  // ⑪ 🧲 同频共振
  {
    id: 'resonance', name: '同频共振', icon: '🧲',
    condition: { type: 'resonance_chain', required: [1, 2, 3] },
    tiers: [
      { tier: 1, required: 1, effectLabel: (s) => `链上牌触发强度 +${s * 2}%` },
      { tier: 2, required: 2, effectLabel: () => '50%概率触发另一链' },
      { tier: 3, required: 3, effectLabel: () => '全部链同时触发' },
    ],
    tags: ['🧲共振'],
  },
  // ⑫ 🎯 孤注一掷 — All-In 充能体系
  {
    id: 'all-in', name: '孤注一掷', icon: '🎯',
    condition: { type: 'center_card', required: [1, 2, 3] },
    tiers: [
      { tier: 1, required: 1, effectLabel: () => '相邻2张牌充能A(-1s CD)' },
      { tier: 2, required: 2, effectLabel: () => '最近4张牌充能A(-1s CD)' },
      { tier: 3, required: 3, effectLabel: () => '最近6张牌充能A(-1s CD)' },
    ],
    tags: ['🎯聚焦', '🃏养C位'],
  },
];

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
 * 检查All-In条件：场上恰好1张A，按A的星级返回层阶和充能数
 * @returns 0=未满足, 1=T1(★), 2=T2(★★), 3=T3(★★★/★★★★)
 */
export function checkAllInCondition(cards: (AcCard | null)[]): number {
  // 场上必须恰好1张A
  let aceCard: AcCard | null = null;
  let aceCount = 0;
  for (const c of cards) {
    if (c && c.number === 14) {
      aceCount++;
      aceCard = c;
    }
  }
  if (aceCount !== 1 || !aceCard) return 0;

  // 按星级定层阶（★起效）
  if (aceCard.rank >= AcRank.GOLD) return 3;     // ★★★ / ★★★★
  if (aceCard.rank >= AcRank.SILVER) return 2;   // ★★
  return 1; // ★
}

/** 🎯 孤注一掷: 根据A的rank返回每侧充能牌数 */
export function getAllInPerSide(rank: number): number {
  if (rank >= AcRank.RAINBOW) return 4; // ★★★★
  if (rank >= AcRank.GOLD) return 3;    // ★★★
  if (rank >= AcRank.SILVER) return 2;  // ★★
  return 1;                              // ★
}

/** 条件描述映射 */
export function describeCondition(cond: SynergyCondition): string {
  switch (cond.type) {
    case 'suit': return `场上${cond.suit}牌数量`;
    case 'two_suit': return `场上${cond.suits[0]}和${cond.suits[1]}各至少X张`;
    case 'number_range': return `场上数值${cond.range[0]}-${cond.range[1]}的牌数量`;
    case 'resonance_chain': return `相邻同数字链数量`;
    case 'center_card': return `场上唯一A`;
  }
}

/** 计算当前棋盘上的流派状态 */
export function calculateSynergies(handCards: (AcCard | null)[]): SynergyState[] {
  const cards = handCards.filter((c): c is AcCard => c !== null);
  if (cards.length === 0) return [];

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
      const aceOnBoard = cards.find(c => c.number === 14);
      totalStars = aceOnBoard ? rankToNumber(aceOnBoard.rank) : 0;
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

    // 排序权重：激活Tier × 1000 + 完成率
    const highestRequired = def.tiers[def.tiers.length - 1].required;
    const totalCount: number = cond.type === 'two_suit'
      ? Math.max(...(perSuitCount as [number, number]))
      : cond.type === 'resonance_chain' ? chainCount
      : cond.type === 'center_card' ? allInTier
      : matchingCards.length;
    const completionRate = totalCount / highestRequired;
    const sortWeight = activeTier * 1000 + Math.round(completionRate * 100);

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
      sortWeight,
    });
  }

  result.sort((a, b) => b.sortWeight - a.sortWeight);
  return result;
}
