// src/server/elo-engine.ts

export type RankTier = 'BRONZE' | 'SILVER' | 'GOLD' | 'DIAMOND' | 'LEGEND';

export const TIER_CONFIG: Record<RankTier, { min: number; levels: number }> = {
  BRONZE:   { min: 0,    levels: 5 },
  SILVER:   { min: 500,  levels: 5 },
  GOLD:     { min: 1000, levels: 5 },
  DIAMOND:  { min: 1500, levels: 5 },
  LEGEND:   { min: 2000, levels: 1 },
};

export const TIER_NAMES: Record<RankTier, string> = {
  BRONZE:   '青铜',
  SILVER:   '白银',
  GOLD:     '黄金',
  DIAMOND:  '钻石',
  LEGEND:   '传说',
};

export interface RankInfo {
  elo: number;
  tier: RankTier;
  level: number;
}

export interface EloChangeResult {
  oldElo: number;
  newElo: number;
  change: number;
}

/**
 * 根据 ELO 计算期望胜率
 * E_A = 1 / (1 + 10^((R_B - R_A) / 400))
 */
export function expectedScore(playerElo: number, opponentElo: number): number {
  return 1 / (1 + Math.pow(10, (opponentElo - playerElo) / 400));
}

/**
 * 计算 ELO 变动
 * R' = R + K × (S - E)
 * K = 32（标准），对战 Bot 时 K = 16
 * result: 1=胜, 0.5=平, 0=负
 * 返回值四舍五入到最接近的整数
 */
export function computeEloChange(
  playerElo: number,
  opponentElo: number,
  result: 'win' | 'loss' | 'draw',
  isBot: boolean = false,
): EloChangeResult {
  const k = isBot ? 16 : 32;
  const s = result === 'win' ? 1 : result === 'draw' ? 0.5 : 0;
  const e = expectedScore(playerElo, opponentElo);
  const change = Math.round(k * (s - e));
  const newElo = Math.max(0, playerElo + change); // 不低于 0
  return { oldElo: playerElo, newElo, change };
}

/** 每个段位的最低 ELO 保护值 */
export const TIER_MINS: Record<RankTier, number> = {
  BRONZE: 0,
  SILVER: 500,
  GOLD: 1000,
  DIAMOND: 1500,
  LEGEND: 2000,
};

/**
 * 应用段位保护 — 不掉到段位最低分以下
 * 例如：白银 5（505 ELO）输后不会跌到 500 以下（青铜区）
 * 但段位内的正常掉分不受影响
 */
export function applyTierFloor(elo: number, currentTier: RankTier): number {
  return Math.max(TIER_MINS[currentTier], elo);
}

/**
 * ELO → 段位 + 子段
 * 青铜 5: 0-99, 青铜 4: 100-199, …, 传说: 2000+
 */
export function eloToRank(elo: number): RankInfo {
  if (elo >= TIER_CONFIG.LEGEND.min) {
    return { elo, tier: 'LEGEND', level: 1 };
  }
  for (const tier of ['DIAMOND', 'GOLD', 'SILVER', 'BRONZE'] as RankTier[]) {
    const config = TIER_CONFIG[tier];
    if (elo >= config.min) {
      const offset = elo - config.min;
      const level = Math.max(1, config.levels - Math.floor(offset / 100));
      return { elo, tier, level: Math.min(config.levels, level) };
    }
  }
  return { elo, tier: 'BRONZE', level: 5 };
}

/**
 * 整局游戏结算 ELO 变动
 *
 * 胜利（通关 10 天）：大涨分 +50~+80，剩余 HP 越多加成越高
 * 败北（HP 归零）：扣分 -30~-10，存活越久扣越少
 */
export function computeGameEloChange(
  playerElo: number,
  result: 'win' | 'loss',
  daysSurvived: number,
  _totalWins: number,
  finalHp: number,
): EloChangeResult {
  if (result === 'win') {
    // 通关：基础 +50 + 剩余 HP 加成（每 10HP +1，上限 +30）
    const hpBonus = Math.min(30, Math.floor(finalHp / 10));
    const change = 50 + hpBonus;
    const newElo = Math.max(0, playerElo + change);
    return { oldElo: playerElo, newElo, change };
  } else {
    // 败北：存活天数越多扣分越少
    // Day 1 → -30, Day 5 → -15, Day 9+ → -10
    const change = -Math.max(10, 40 - daysSurvived * 3);
    const newElo = Math.max(0, playerElo + change);
    return { oldElo: playerElo, newElo, change };
  }
}

/**
 * 段位显示文本
 * e.g. "黄金 3", "传说", "青铜 5"
 */
export function eloToDisplay(rank: RankInfo): string {
  const name = TIER_NAMES[rank.tier];
  if (rank.tier === 'LEGEND') return name;
  return `${name} ${rank.level}`;
}
