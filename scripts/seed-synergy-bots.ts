/**
 * 自走棋扑克模式 — 流派 Bot 数据播种脚本
 *
 * 为每个流派（12 个）生成 6 组 Bot（获胜天 10-15），
 * 每组含从第 1 天到获胜天的完整快照序列。
 *
 * 运行方式:
 *   npx tsx scripts/seed-synergy-bots.ts
 *
 * 效果:
 *   1. 清除所有旧的 Bot 快照和玩家记录（通用 Bot 会在服务启动时重建）
 *   2. 生成所有流派的流派 Bot 快照
 *   3. 写入数据库
 */
import { initAcTables, AcSnapshotDB, AcBotPlayerDB } from '../src/server/db/ac-db.js';
import { generateAllSynergyBots, getSynergyTemplates, countSynergyBots } from '../src/server/bot-generator-synergy.js';

// ─── 主流程 ──────────────────────────────────────────

function main(): void {
  console.log('═══════════════════════════════════════════');
  console.log('  流派 Bot 数据播种开始');
  console.log('═══════════════════════════════════════════');

  // 1. 确保表已创建
  initAcTables();
  console.log('✓ 数据库表已就绪');

  // 2. 清除所有旧 Bot 数据（通用 Bot 由 initSnapshotService 在服务启动时重建）
  AcSnapshotDB.deleteAllBotSnapshots();
  AcBotPlayerDB.deleteAll();
  console.log('✓ 已清除所有旧 Bot 数据');

  // 3. 生成数据
  console.log('\n📊 流派数据概览:');
  const templateCounts = countSynergyBots();
  const templates = getSynergyTemplates();

  // 打印所有流派总览
  for (const t of templates) {
    const info = templateCounts[t.id];
    if (info) {
      console.log(`  ${t.icon} ${t.name} (${t.id}): ${info.bots} bots × ~${Math.round(info.days / info.bots)}天 = ${info.days} 个快照`);
    }
  }

  const allSnapshots = generateAllSynergyBots();
  console.log(`\n✓ 生成了 ${allSnapshots.length} 个快照`);

  // 4. 写入 Bot 玩家记录
  const playerIds = new Set(allSnapshots.map(s => s.playerId));
  for (const playerId of playerIds) {
    // 从第一个快照获取英雄名
    const firstSnapshot = allSnapshots.find(s => s.playerId === playerId);
    AcBotPlayerDB.upsert({
      id: playerId,
      botName: firstSnapshot?.heroName ?? playerId,
      seed: playerId.split('').reduce((acc, c) => acc + c.charCodeAt(0), 0),
    });
  }
  console.log(`✓ 已写入 ${playerIds.size} 个 Bot 玩家记录`);

  // 5. 写入快照
  const dbRows = allSnapshots.map(s => ({
    id: s.id,
    playerId: s.playerId,
    day: s.day,
    handCards: s.handCards,
    warehouseCards: s.warehouseCards,
    heroName: s.heroName,
    isBot: true,
    heroId: s.heroId ?? null,
  }));

  AcSnapshotDB.bulkInsert(dbRows);
  console.log(`✓ 已写入 ${dbRows.length} 个快照到数据库`);

  // 6. 打印验证信息
  console.log('\n🔍 验证摘要:');

  // 按天统计每个天的 Bot 快照数
  const byDay = new Map<number, number>();
  for (const s of allSnapshots) {
    byDay.set(s.day, (byDay.get(s.day) ?? 0) + 1);
  }

  const botCount = templates.length * 6; // 12流派 × 6 Bot/流派 = 72 Bot
  console.log(`  总 Bot 数: ${botCount}（12 流派 × 6 获胜天）`);
  console.log(`  总快照数: ${allSnapshots.length}`);
  console.log(`  预期每天: 1-10天=72, 11天=60, 12天=48, 13天=36, 14天=24, 15天=12`);
  console.log(`  实际按天分布:`);
  for (let day = 1; day <= 15; day++) {
    const count = byDay.get(day) ?? 0;
    // 只有 winDay >= day 的 Bot 才有该天的快照
    // winDay ∈ [10,15]，所以 day≤10 → 全部72; day=11 → 5×12=60; ...
    const alivePerSynergy = day <= 10 ? 6 : Math.max(0, 16 - day);
    const expected = templates.length * alivePerSynergy;
    const status = count === expected ? '✓' : '✗';
    console.log(`    ${status} Day ${day.toString().padStart(2)}: ${count.toString().padStart(4)} 快照 (期望 ${expected})`);
  }

  console.log('\n═══════════════════════════════════════════');
  console.log('  ✅ 播种完成!');
  console.log('═══════════════════════════════════════════');
}

main();
