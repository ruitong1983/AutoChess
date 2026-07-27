/**
 * 自走棋扑克模式 — 流派引擎
 *
 * 纯函数。输入 9 张手牌 → 计算流派激活状态。
 */
import { AcSuit as S } from '../types/card.js';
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
      { tier: 1, required: 2, effectLabel: (s) => `全体治疗 +${s * 3}%` },
      { tier: 2, required: 4, effectLabel: (s) => `溢出治疗 ${s * 2}% → 护盾` },
      { tier: 3, required: 6, effectLabel: (s) => `每8s全体回复 ${(3 + s * 0.5).toFixed(1)} HP` },
    ],
    aceBreak: { suit: S.HEART, description: '治疗可暴击(1.5-3倍)' },
    tags: ['🏥回复', '🛡️持久', '大后期'],
  },
  // ② ♠ 暗影刺杀
  {
    id: 'spade-assassin', name: '暗影刺杀', icon: '♠',
    condition: { type: 'suit', suit: S.SPADE, required: [2, 4, 6] },
    tiers: [
      { tier: 1, required: 2, effectLabel: (s) => `全体攻击 +${s * 3}%` },
      { tier: 2, required: 4, effectLabel: (s) => `击杀 ${30 + s}% 概率刷新CD` },
      { tier: 3, required: 6, effectLabel: (s) => `攻击 ${(10 + s * 0.5).toFixed(1)}% 概率双倍` },
    ],
    aceBreak: { suit: S.SPADE, description: '20%概率斩杀HP<15%目标' },
    tags: ['🗡️爆发', '⚡连杀', '中期'],
  },
  // ③ ♦ 不破金盾
  {
    id: 'diamond-bulwark', name: '不破金盾', icon: '♦',
    condition: { type: 'suit', suit: S.DIAMOND, required: [2, 4, 6] },
    tiers: [
      { tier: 1, required: 2, effectLabel: (s) => `全体护盾 +${s * 3}%` },
      { tier: 2, required: 4, effectLabel: (s) => `开场获得 ${10 + s * 2} 护盾` },
      { tier: 3, required: 6, effectLabel: (s) => `护盾击破反伤 ${(15 + s * 0.5).toFixed(1)}%` },
    ],
    aceBreak: { suit: S.DIAMOND, description: '盾不衰减，击破时眩晕攻击者1.5s' },
    tags: ['🛡️防守', '🔄反伤', '中后期'],
  },
  // ④ ♣ 瘟疫之源
  {
    id: 'plague-source', name: '瘟疫之源', icon: '♣',
    condition: { type: 'suit', suit: S.CLUB, required: [2, 4, 6] },
    tiers: [
      { tier: 1, required: 2, effectLabel: (s) => `DoT伤害 +${s * 3}%` },
      { tier: 2, required: 4, effectLabel: (s) => `DoT伤害额外 +${Math.floor(s * 0.2)}%` },
      { tier: 3, required: 6, effectLabel: (s) => `每秒 ${(5 + s * 0.3).toFixed(1)}% 传染概率` },
    ],
    aceBreak: { suit: S.CLUB, description: '无限叠层，传染概率翻倍' },
    tags: ['☠️毒素', '🔄传染', '大后期'],
  },
  // ⑤ ♠♥ 嗜血狂战
  {
    id: 'bloodthirst', name: '嗜血狂战', icon: '⚔️',
    condition: { type: 'two_suit', suits: [S.SPADE, S.HEART], required: [2, 3, 4] },
    tiers: [
      { tier: 1, required: 2, effectLabel: (s) => `攻击 ${(20 + s * 0.5).toFixed(1)}% → 治疗` },
      { tier: 2, required: 3, effectLabel: (s) => `吸血率 +${s * 0.5}%` },
      { tier: 3, required: 4, effectLabel: () => `溢出治疗 2:1 转为ATK` },
    ],
    aceBreak: { suit: S.SPADE, description: '满穿确保吸血足额' },
    tags: ['⚔️进攻续航', '中期统治'],
  },
  // ⑥ ♦♣ 荆棘毒阵
  {
    id: 'thorn-poison', name: '荆棘毒阵', icon: '☠️',
    condition: { type: 'two_suit', suits: [S.DIAMOND, S.CLUB], required: [2, 3, 4] },
    tiers: [
      { tier: 1, required: 2, effectLabel: () => '受击挂1层DoT' },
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
      { tier: 1, required: 2, effectLabel: () => 'HoT 20% → 护盾' },
      { tier: 2, required: 3, effectLabel: (s) => `转化率 +${s * 0.5}%` },
      { tier: 3, required: 4, effectLabel: () => '护盾每吸收100伤害回5HP' },
    ],
    aceBreak: { suit: S.DIAMOND, description: '永久盾→循环成立' },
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
    aceBreak: { suit: S.CLUB, description: '无限叠层+永不消退' },
    tags: ['🗡️☠️锁定击杀', '中期压制'],
  },
  // ⑨ ⚡ 疾风快攻
  {
    id: 'swift-rush', name: '疾风快攻', icon: '⚡',
    condition: { type: 'number_range', range: [2, 6], required: [4, 6, 9] },
    tiers: [
      { tier: 1, required: 4, effectLabel: (s) => `全队CD -${(s * 0.8).toFixed(1)}%` },
      { tier: 2, required: 6, effectLabel: (s) => `CD -${(15 + s * 0.5).toFixed(1)}%，效果-10%` },
      { tier: 3, required: 9, effectLabel: (s) => `CD -${(25 + s * 0.3).toFixed(1)}%，取消惩罚` },
    ],
    tags: ['⚡高频率', '前期统治', '后期乏力'],
  },
  // ⑩ 💥 聚能重击
  {
    id: 'heavy-strike', name: '聚能重击', icon: '💥',
    condition: { type: 'number_range', range: [10, 14], required: [4, 6, 9] },
    tiers: [
      { tier: 1, required: 4, effectLabel: (s) => `首轮CD -${(15 + s * 0.5).toFixed(1)}%` },
      { tier: 2, required: 6, effectLabel: (s) => `首轮CD -${(25 + s * 0.3).toFixed(1)}%，伤害+30%` },
      { tier: 3, required: 9, effectLabel: () => '首轮双倍伤害，后续CD+15%' },
    ],
    aceBreak: { suit: S.SPADE, description: '满穿+双倍=首轮斩杀' },
    tags: ['💥一波流', '高风险', 'Day5+发力'],
  },
];

/** 条件描述映射 */
export function describeCondition(cond: SynergyCondition): string {
  switch (cond.type) {
    case 'suit': return `场上${cond.suit}牌数量`;
    case 'two_suit': return `场上${cond.suits[0]}和${cond.suits[1]}各至少X张`;
    case 'number_range': return `场上数值${cond.range[0]}-${cond.range[1]}的牌数量`;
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
    }

    if (matchingCards.length === 0) continue;

    // 计算每次符合条件的牌的数量（用于"各至少X张"的双流派）
    let perSuitCount: number | [number, number];
    if (cond.type === 'two_suit') {
      const count0 = cards.filter(c => c.suit === cond.suits[0]).length;
      const count1 = cards.filter(c => c.suit === cond.suits[1]).length;
      perSuitCount = [count0, count1];
    } else {
      perSuitCount = matchingCards.length;
    }

    // 计算总星数（仅条件范围内）
    const totalStars = matchingCards.reduce((sum, c) => sum + rankToNumber(c.rank), 0);

    // 判断每层是否激活
    const tiers: SynergyTierState[] = [];
    let activeTier = 0;

    for (let i = 0; i < def.tiers.length; i++) {
      const tierDef = def.tiers[i];
      let current: number;

      if (cond.type === 'two_suit') {
        // 双色：需要两个花色分别达到数量
        const [c0, c1] = perSuitCount as [number, number];
        current = Math.min(c0, c1);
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

    // 排序权重：最高激活层阶 × 1000 + 完成率
    const highestRequired = def.tiers[def.tiers.length - 1].required;
    const totalCount = cond.type === 'two_suit'
      ? Math.max(...(perSuitCount as [number, number]))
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

  // 排序：已激活 > 高进度 > 低进度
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
