// src/server/elo-engine.test.ts
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  computeEloChange,
  eloToRank,
  expectedScore,
  computeGameEloChange,
} from './elo-engine.js';

void describe('expectedScore', () => {
  void it('同分时期望值 0.5', () => {
    const e = expectedScore(1000, 1000);
    assert.equal(e, 0.5);
  });
  void it('高 400 分时期望约 0.91', () => {
    const e = expectedScore(1400, 1000);
    assert(Math.abs(e - 0.909) < 0.01);
  });
});

void describe('computeEloChange', () => {
  void it('同分对战，胜者 +16', () => {
    const result = computeEloChange(1000, 1000, 'win');
    assert.equal(result.change, 16);
    assert.equal(result.newElo, 1016);
  });
  void it('同分对战，负者 -16', () => {
    const result = computeEloChange(1000, 1000, 'loss');
    assert.equal(result.change, -16);
    assert.equal(result.newElo, 984);
  });
  void it('同分对战，平局 ±0', () => {
    const result = computeEloChange(1000, 1000, 'draw');
    assert.equal(result.change, 0);
  });
  void it('低分胜高分得更多分', () => {
    const lowWin = computeEloChange(500, 1000, 'win');
    const highWin = computeEloChange(1000, 500, 'win');
    assert(lowWin.change > highWin.change);
  });
  void it('Bot 对战 K=16', () => {
    const result = computeEloChange(100, 0, 'win', true);
    assert.equal(result.change, 6);
    assert.equal(result.newElo, 106);
  });
  void it('Bot 对战负者扣分较少', () => {
    const result = computeEloChange(100, 0, 'loss', true);
    assert.equal(result.change, -10);
  });
  void it('不会低于 0（触发下限保护）', () => {
    const result = computeEloChange(1, 500, 'loss');
    // E_A = 1/(1+10^((500-1)/400)) ≈ 1/(1+10^1.2475) ≈ 1/18.68 ≈ 0.0535
    // change = round(32 * (0 - 0.0535)) = round(-1.71) = -2
    // newElo = max(0, 1 - 2) = 0
    assert.equal(result.newElo, 0);
    assert(result.change < 0);
  });
});

void describe('computeGameEloChange', () => {
  void it('通关胜利 +50（HP 300）', () => {
    const r = computeGameEloChange(1000, 'win', 10, 10, 300);
    // 基础 50 + HP 加成 min(30, 300/10=30) = 80
    assert.equal(r.change, 80);
    assert.equal(r.newElo, 1080);
  });
  void it('通关胜利 +50（HP 100）', () => {
    const r = computeGameEloChange(1000, 'win', 10, 10, 100);
    // 基础 50 + min(30, 100/10=10) = 60
    assert.equal(r.change, 60);
    assert.equal(r.newElo, 1060);
  });
  void it('通关胜利最低 +50（HP 0）', () => {
    const r = computeGameEloChange(1000, 'win', 10, 10, 0);
    assert.equal(r.change, 50);
    assert.equal(r.newElo, 1050);
  });
  void it('快速出局 -30（Day 3 死）', () => {
    const r = computeGameEloChange(1000, 'loss', 3, 2, 0);
    // 40 - 3*3 = 31, max(10, 31) = 31
    assert.equal(r.change, -31);
    assert.equal(r.newElo, 969);
  });
  void it('坚持到 Day 9 才死 -13', () => {
    const r = computeGameEloChange(1000, 'loss', 9, 5, 0);
    // 40 - 9*3 = 13, max(10, 13) = 13
    assert.equal(r.change, -13);
    assert.equal(r.newElo, 987);
  });
  void it('Day 10 败北保底 -10', () => {
    const r = computeGameEloChange(1000, 'loss', 10, 9, 0);
    // 40 - 10*3 = 10, max(10, 10) = 10
    assert.equal(r.change, -10);
    assert.equal(r.newElo, 990);
  });
  void it('不会低于 0', () => {
    const r = computeGameEloChange(3, 'loss', 1, 0, 0);
    // 40 - 1*3 = 37, -37 → newElo = max(0, 3-37) = 0
    assert.equal(r.newElo, 0);
  });
});

void describe('eloToRank', () => {
  void it('0 → 青铜 5', () => {
    const r = eloToRank(0);
    assert.equal(r.tier, 'BRONZE');
    assert.equal(r.level, 5);
  });
  void it('50 → 青铜 5', () => {
    const r = eloToRank(50);
    assert.equal(r.tier, 'BRONZE');
    assert.equal(r.level, 5);
  });
  void it('100 → 青铜 4', () => {
    const r = eloToRank(100);
    assert.equal(r.tier, 'BRONZE');
    assert.equal(r.level, 4);
  });
  void it('499 → 青铜 1', () => {
    const r = eloToRank(499);
    assert.equal(r.tier, 'BRONZE');
    assert.equal(r.level, 1);
  });
  void it('500 → 白银 5', () => {
    const r = eloToRank(500);
    assert.equal(r.tier, 'SILVER');
    assert.equal(r.level, 5);
  });
  void it('1250 → 黄金 3', () => {
    const r = eloToRank(1250);
    assert.equal(r.tier, 'GOLD');
    assert.equal(r.level, 3);
  });
  void it('2000 → 传说', () => {
    const r = eloToRank(2000);
    assert.equal(r.tier, 'LEGEND');
    assert.equal(r.level, 1);
  });
  void it('2500 → 传说', () => {
    const r = eloToRank(2500);
    assert.equal(r.tier, 'LEGEND');
    assert.equal(r.level, 1);
  });
});
