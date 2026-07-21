/**
 * 自走棋扑克模式 — Bot 快照生成器
 *
 * 为冷启动和匹配兜底生成预制 Bot 数据。
 * 每个 Bot 有完整 10 天流程，使用种子随机确保确定性。
 * Bot 起始 9 张牌（新设计）。
 */
import type { AcCard } from '../types/card.js';
import { AcSuit, AcRank, COST_RANGES } from '../types/card.js';
import type { AcSnapshot } from '../types/snapshot.js';

// ─── Bot 名称池 ──────────────────────────────────────

const BOT_NAMES = [
  '喵小棋', '牌佬张三', '李师傅', '王百万',
  '赌神阿强', '桌游老陈', '扑克小林', 'QueenS',
  'RiverRat', 'BluffMaster', 'CallStation', 'LuckyDog',
  'AutoBot01', 'AlphaPoker', 'CardCounter', 'FishPlayer',
];

// ─── 纯函数随机工具 ──────────────────────────────────

class SeededRandom {
  private seed: number;
  constructor(seed: number) {
    this.seed = seed % 2147483647;
    if (this.seed <= 0) this.seed += 2147483646;
  }
  next(): number {
    this.seed = (this.seed * 16807) % 2147483647;
    return (this.seed - 1) / 2147483646;
  }
  nextInt(min: number, max: number): number {
    return Math.floor(this.next() * (max - min + 1)) + min;
  }
  pick<T>(arr: readonly T[]): T { return arr[this.nextInt(0, arr.length - 1)]; }
  shuffle<T>(arr: T[]): T[] {
    const result = [...arr];
    for (let i = result.length - 1; i > 0; i--) {
      const j = this.nextInt(0, i);
      [result[i], result[j]] = [result[j], result[i]];
    }
    return result;
  }
}

// ─── 卡牌生成 ────────────────────────────────────────

const ALL_SUITS: readonly AcSuit[] = [AcSuit.HEART, AcSuit.DIAMOND, AcSuit.SPADE, AcSuit.CLUB];

/** 生成一张随机卡牌 */
function randomCard(rng: SeededRandom, day: number): AcCard {
  const rank = rollRankByDay(rng, day);
  const suit = rng.pick(ALL_SUITS);
  // 低天数偏向低费用
  const maxCost = day <= 3 ? 2 : (day <= 5 ? 3 : (day <= 7 ? 4 : 5));
  const cost = rng.nextInt(1, maxCost) as 1 | 2 | 3 | 4 | 5;
  const numbers = COST_RANGES[cost];
  const number = rng.pick(numbers);
  const id = `${suit}-${number}-${rng.nextInt(1000, 9999)}`;
  return { id, suit, number, rank };
}

function rollRankByDay(rng: SeededRandom, day: number): AcRank {
  if (day <= 2) return rng.next() < 0.85 ? AcRank.IRON : AcRank.SILVER;
  if (day <= 4) return rng.next() < 0.6 ? AcRank.IRON : (rng.next() < 0.5 ? AcRank.SILVER : AcRank.GOLD);
  if (day <= 6) return rng.next() < 0.3 ? AcRank.IRON : (rng.next() < 0.5 ? AcRank.SILVER : (rng.next() < 0.5 ? AcRank.GOLD : AcRank.RAINBOW));
  return rng.next() < 0.15 ? AcRank.IRON : (rng.next() < 0.5 ? AcRank.SILVER : (rng.next() < 0.4 ? AcRank.GOLD : AcRank.RAINBOW));
}

/** 生成起始 9 张手牌 */
function generateStartingHand(rng: SeededRandom): AcCard[] {
  const cards: AcCard[] = [];
  const usedKeys = new Set<string>();
  while (cards.length < 9) {
    const suit = rng.pick(ALL_SUITS);
    const cost = 1; // Bot 起始牌全 1 费
    const numbers = COST_RANGES[cost];
    const number = rng.pick(numbers);
    const key = `${suit}-${number}`;
    if (!usedKeys.has(key)) {
      usedKeys.add(key);
      cards.push({ id: key, suit, number, rank: AcRank.IRON });
    }
  }
  return cards;
}

/** 牌的分值（用于 Bot 贪心决策）*/
function cardScore(card: AcCard): number {
  return card.number * card.rank;
}

// ─── Bot 快照生成 ────────────────────────────────────

/**
 * 为单个 Bot 生成完整的 10 天快照
 */
export function generateBotDaySnapshots(
  botIndex: number,
  dayCount: number = 10,
): AcSnapshot[] {
  const baseSeed = 100000 + botIndex * 7777;
  const rng = new SeededRandom(baseSeed);
  const botName = BOT_NAMES[botIndex % BOT_NAMES.length];
  const snapshots: AcSnapshot[] = [];

  let handCards = generateStartingHand(rng);
  let warehouse: AcCard[] = [];

  for (let day = 1; day <= dayCount; day++) {
    // 商店购买：Bot 随机买牌，替换低分牌
    if (day >= 2) {
      const buyCount = rng.nextInt(0, Math.min(2, 5 - warehouse.length));
      for (let i = 0; i < buyCount; i++) {
        const newCard = randomCard(rng, day);
        // 找出手牌中最低分的牌替换
        const lowestIdx = handCards.reduce((worst, c, idx) =>
          cardScore(c) < cardScore(handCards[worst]) ? idx : worst, 0);
        if (cardScore(newCard) > cardScore(handCards[lowestIdx])) {
          warehouse.push(handCards[lowestIdx]);
          handCards[lowestIdx] = newCard;
        }
      }
    }

    // 模拟战斗：~60% 胜率
    const won = rng.next() < 0.6;
    if (won && day > 1) {
      const prize = randomCard(rng, day);
      if (handCards.length + warehouse.length < 13) {
        warehouse.push(prize);
      }
    }

    // 按分值降序排列手牌
    const sortedHand = [...handCards].sort((a, b) => cardScore(b) - cardScore(a));

    const snapshot: AcSnapshot = {
      id: `bot-${botIndex}-day-${day}`,
      playerId: `bot_${botIndex}`,
      day,
      handCards: sortedHand,
      warehouseCards: [...warehouse],
      heroName: botName,
      isBot: true,
      createdAt: Date.now(),
    };
    snapshots.push(snapshot);
  }

  return snapshots;
}

/**
 * 生成一批 Bot 的所有天数快照
 */
export function generateBotPool(count: number = 10): AcSnapshot[] {
  const all: AcSnapshot[] = [];
  for (let i = 0; i < count; i++) {
    const botSnapshots = generateBotDaySnapshots(i);
    all.push(...botSnapshots);
  }
  return all;
}

/**
 * 获取指定天数的可用 Bot 快照
 */
export function getBotSnapshotsForDay(pool: AcSnapshot[], day: number): AcSnapshot[] {
  return pool.filter(s => s.day === day && s.isBot);
}
