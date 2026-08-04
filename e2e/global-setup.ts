/**
 * ♟️ AutoChess — Playwright global setup
 *
 * 为 E2E 准备独立的测试数据库 data/e2e.db（webServer 通过 DB_PATH 使用）：
 *   1. 播种真人风格 Bot（病梅/毒芽…，is_bot=0 伪装真人，走真人快照池）
 *   2. 清除一切历史测试残留（快照 / ELO / 存档），只保留下 real-* 伪装 Bot
 *
 * 隔离原因：匹配器优先选「真人快照」，而 ELO 只在整局结束时结算（+50~80），
 * 上一轮测试的胜者快照会落进新玩家 ELO[0,200] 带，被匹配到后新玩家连败出局
 * （10 天真实战斗 E2E flaky 的根因）。独立库 + 播种后本轮只面对 Bot。
 */
import { execSync } from 'node:child_process';
import path from 'node:path';
import Database from 'better-sqlite3';

export default function globalSetup(): void {
  const e2eDb = path.resolve('data', 'e2e.db');
  process.env.DB_PATH = e2eDb;

  // 1. 播种真人风格 Bot（幂等：INSERT OR REPLACE 同 id）
  execSync('npx tsx scripts/seed-real-bots.ts', {
    cwd: path.resolve('.'),
    stdio: 'inherit',
    env: { ...process.env, DB_PATH: e2eDb },
  });

  // 2. 清除历史测试用户残留（保留下 real-* 伪装 Bot 和 ac_bot_players）
  const db = new Database(e2eDb);
  try {
    db.pragma('foreign_keys = OFF');
    db.exec(`
      DELETE FROM ac_saves      WHERE player_id NOT LIKE 'real-%';
      DELETE FROM ac_player_elo WHERE player_id NOT LIKE 'real-%';
      DELETE FROM ac_snapshots  WHERE player_id NOT LIKE 'real-%';
    `);
  } finally {
    db.close();
  }
}
