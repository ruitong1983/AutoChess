/**
 * 自走棋扑克模式 — Bot 快照生成器
 *
 * 为冷启动和匹配兜底生成预制 Bot 数据。
 * 每个 Bot 有完整 10 天流程，使用种子随机确保确定性。
 * Bot 起始 9 张牌，但快照根据天数只取前 N 张：
 *   第 1 天 → 5 张，第 2 天 → 7 张，第 3 天起 → 9 张
 */
import type { AcCard, AcNumber } from '../types/card.js';
import { AcSuit, AcRank } from '../types/card.js';
import type { AcSnapshot } from '../types/snapshot.js';
import { rollRank } from './shop-generator.js';

// ─── Bot 英雄池 ──────────────────────────────────────

const BOT_HERO_IDS = ['samurai', 'fatty', 'shopkeep'] as const;

// ─── Bot 名称池 ──────────────────────────────────────

export const BOT_NAMES = [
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
const ALL_NUMBERS: readonly AcNumber[] = [2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14];

/** 生成一张随机卡牌（所有数值 2-14 等概率，已取消费用体系） */
function randomCard(rng: SeededRandom, day: number): AcCard {
  const rank = rollRank(day, rng);
  const suit = rng.pick(ALL_SUITS);
  const number = rng.pick(ALL_NUMBERS);
  const id = `${suit}-${number}-${rng.nextInt(1000, 9999)}`;
  return { id, suit, number, rank };
}


/**
 * 根据天数计算可用棋盘槽位
 * 与前端 getMaxSlots 一致
 */
function getMaxSlots(day: number): number {
  if (day >= 3) return 9;
  if (day === 2) return 7;
  return 5;
}

/** 生成起始池 9 张手牌（Bot 完整卡池，所有数值等概率） */
function generateStartingHand(rng: SeededRandom): AcCard[] {
  const cards: AcCard[] = [];
  const usedKeys = new Set<string>();
  while (cards.length < 9) {
    const suit = rng.pick(ALL_SUITS);
    const number = rng.pick(ALL_NUMBERS);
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
 * 为单个 Bot 生成快照（默认 15 天，覆盖超过 10 天的场景）
 */
export function generateBotDaySnapshots(
  botIndex: number,
  dayCount: number = 15,
): AcSnapshot[] {
  const baseSeed = 100000 + botIndex * 7777;
  const rng = new SeededRandom(baseSeed);
  const botName = BOT_NAMES[botIndex % BOT_NAMES.length];
  const snapshots: AcSnapshot[] = [];

  let handCards = generateStartingHand(rng);
  let warehouse: AcCard[] = [];

  for (let day = 1; day <= dayCount; day++) {
    const maxSlots = getMaxSlots(day);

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

    // 按分值降序排列，只取当前天数可用的槽位数
    const sortedHand = [...handCards].sort((a, b) => cardScore(b) - cardScore(a));
    const activeHand = sortedHand.slice(0, maxSlots);

    const randomHeroId = BOT_HERO_IDS[rng.nextInt(0, BOT_HERO_IDS.length - 1)];

    const snapshot: AcSnapshot = {
      id: `bot-${botIndex}-day-${day}`,
      playerId: `bot_${botIndex}`,
      day,
      handCards: activeHand,
      warehouseCards: [...warehouse],
      heroName: botName,
      isBot: true,
      createdAt: Date.now(),
      heroId: randomHeroId,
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
