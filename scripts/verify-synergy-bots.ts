/**
 * 验证流派 Bot 快照数据
 *
 * 验证每个流派的 Bot 快照是否能正确激活对应的流派。
 * 运行: npx tsx scripts/verify-synergy-bots.ts
 */
import Database from 'better-sqlite3';
import { calculateSynergies } from '../src/server/synergy-engine.js';
import type { AcCard } from '../src/types/card.js';

function verifyBot(cards: AcCard[]): string {
  const hand: (AcCard | null)[] = [];
  for (let i = 0; i < 9; i++) hand[i] = cards[i] ?? null;
  const syns = calculateSynergies(hand);
  const active = syns.filter(s => s.activeTier > 0);
  return active.map(s => `${s.icon}${s.name}(T${s.activeTier})`).join(', ');
}

function main(): void {
  const db = new Database('data/auto-chess.db');

  // Day 15 bots — strongest
  console.log('═══ Day 15 Bots (终极BOSS) ═══');
  const d15 = db.prepare('SELECT * FROM ac_snapshots WHERE day=15 AND is_bot=1 ORDER BY player_id').all() as any[];
  for (const row of d15) {
    const cards: AcCard[] = JSON.parse(row.hand_cards);
    const result = verifyBot(cards);
    const id: string = row.player_id;
    console.log(`  ${id.padEnd(45)} → ${result}`);
  }

  // Day 10 bots
  console.log('\n═══ Day 10 Bots (前期BOSS) ═══');
  const d10 = db.prepare('SELECT * FROM ac_snapshots WHERE day=10 AND is_bot=1 ORDER BY player_id').all() as any[];
  for (const row of d10) {
    const cards: AcCard[] = JSON.parse(row.hand_cards);
    const result = verifyBot(cards);
    const id: string = row.player_id;
    console.log(`  ${id.padEnd(45)} → ${result}`);
  }

  // Day 5 bots — mid progression
  console.log('\n═══ Day 5 Bots (中期过渡) ═══');
  const d5 = db.prepare('SELECT * FROM ac_snapshots WHERE day=5 AND is_bot=1 ORDER BY player_id').all() as any[];
  for (const row of d5) {
    const cards: AcCard[] = JSON.parse(row.hand_cards);
    const result = verifyBot(cards);
    const id: string = row.player_id;
    console.log(`  ${id.padEnd(45)} → ${result}`);
  }

  // Summary statistics
  console.log('\n═══ 数据统计 ═══');
  console.log(`  Bot 快照总数: ${(db.prepare('SELECT COUNT(*) as c FROM ac_snapshots WHERE is_bot=1').get() as any).c}`);
  console.log(`  Bot 玩家数: ${(db.prepare('SELECT COUNT(*) as c FROM ac_bot_players').get() as any).c}`);
  console.log(`  非Bot快照数: ${(db.prepare('SELECT COUNT(*) as c FROM ac_snapshots WHERE is_bot=0').get() as any).c}`);

  // Check per-day distribution
  const byDay = db.prepare('SELECT day, COUNT(*) as cnt FROM ac_snapshots WHERE is_bot=1 GROUP BY day ORDER BY day').all() as any[];
  console.log('  按天分布:');
  for (const row of byDay) {
    console.log(`    Day ${String(row.day).padStart(2)}: ${String(row.cnt).padStart(4)}`);
  }

  db.close();
}

main();
