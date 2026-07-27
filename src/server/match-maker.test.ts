import { describe, it, mock } from 'node:test';
import assert from 'node:assert/strict';
import { AcSnapshotDB } from './db/ac-db.js';
import type { AcSnapshotRow } from './db/ac-db.js';
import { findMatch, clearMatchHistory } from './match-maker.js';

function makeRow(overrides: Partial<AcSnapshotRow> = {}): AcSnapshotRow {
  return {
    id: `snap-${overrides.id ?? `r${Math.random()}`}`,
    player_id: overrides.player_id ?? 'player-default',
    hero_name: overrides.hero_name ?? 'TestHero',
    day: overrides.day ?? 5,
    hand_cards: overrides.hand_cards ?? JSON.stringify([
      { id: 'h2', suit: 'heart', number: 2, rank: 1 },
    ]),
    warehouse: overrides.warehouse ?? '[]',
    is_bot: overrides.is_bot ?? 0,
    created_at: overrides.created_at ?? Date.now(),
    hero_id: overrides.hero_id ?? null,
  };
}

describe('findMatch', () => {
  it('returns matched:true when real snapshots are available', () => {
    clearMatchHistory();
    mock.method(AcSnapshotDB, 'getRealByDay', () => [
      makeRow({ id: 'real-1', player_id: 'other-player', hero_name: 'Alice' }),
    ]);
    mock.method(AcSnapshotDB, 'getBotByDay', () => []);

    const result = findMatch('my-player', 5);
    mock.restoreAll();
    assert.equal(result.matched, true);
    assert.ok(result.opponent.id.startsWith('snap-real-'));
    assert.equal(result.opponent.isBot, false);
  });

  it('excludes own snapshots', () => {
    clearMatchHistory();
    let calledWith = '';
    mock.method(AcSnapshotDB, 'getRealByDay', (_day: number, playerId: string) => {
      calledWith = playerId;
      return [];
    });
    mock.method(AcSnapshotDB, 'getBotByDay', () => []);

    findMatch('my-player', 5);
    mock.restoreAll();
    assert.equal(calledWith, 'my-player');
  });

  it('falls back to bot when no real snapshots available', () => {
    clearMatchHistory();
    mock.method(AcSnapshotDB, 'getRealByDay', () => []);
    mock.method(AcSnapshotDB, 'getBotByDay', () => [
      makeRow({ id: 'bot-1', player_id: 'bot-1', is_bot: 1, hero_name: 'BotAlice' }),
    ]);

    const result = findMatch('my-player', 5);
    mock.restoreAll();
    assert.equal(result.matched, true);
    assert.equal(result.opponent.isBot, true);
  });

  it('returns matched:false when no snapshots at all', () => {
    clearMatchHistory();
    mock.method(AcSnapshotDB, 'getRealByDay', () => []);
    mock.method(AcSnapshotDB, 'getBotByDay', () => []);

    const result = findMatch('my-player', 5);
    mock.restoreAll();
    assert.equal(result.matched, false);
  });

  it('does not match the same snapshot twice in a row', () => {
    clearMatchHistory();
    const snapshots = [
      makeRow({ id: 'only-one', player_id: 'other', hero_name: 'OnlyOne' }),
    ];
    mock.method(AcSnapshotDB, 'getRealByDay', () => snapshots);
    mock.method(AcSnapshotDB, 'getBotByDay', () => []);

    const first = findMatch('my-player', 5);
    assert.equal(first.matched, true);

    const second = findMatch('my-player', 5);
    mock.restoreAll();
    assert.equal(second.matched, false);
  });

  it('handles corrupted JSON in hand_cards gracefully', () => {
    clearMatchHistory();
    mock.method(AcSnapshotDB, 'getRealByDay', () => [
      makeRow({ id: 'corrupted', player_id: 'other', hand_cards: '{invalid json!!!}' }),
      makeRow({ id: 'valid', player_id: 'other2', hero_name: 'Valid' }),
    ]);
    mock.method(AcSnapshotDB, 'getBotByDay', () => []);

    const result = findMatch('my-player', 5);
    mock.restoreAll();
    assert.equal(result.matched, true);
    assert.equal(result.opponent.id, 'snap-valid');
  });

  it('handles empty hand_cards array gracefully', () => {
    clearMatchHistory();
    mock.method(AcSnapshotDB, 'getRealByDay', () => [
      makeRow({ id: 'empty-cards', player_id: 'other', hand_cards: '[]' }),
    ]);
    mock.method(AcSnapshotDB, 'getBotByDay', () => []);

    const result = findMatch('my-player', 5);
    mock.restoreAll();
    assert.equal(result.matched, true);
    assert.equal(result.opponent.handCards.length, 0);
  });

  it('limits recent matches and does not crash', () => {
    clearMatchHistory();
    const snapshots = Array.from({ length: 25 }, (_, i) =>
      makeRow({ id: `s${i}`, player_id: `other-${i}`, hero_name: `Hero${i}` })
    );
    mock.method(AcSnapshotDB, 'getRealByDay', () => snapshots);
    mock.method(AcSnapshotDB, 'getBotByDay', () => []);

    for (let i = 0; i < 25; i++) {
      const result = findMatch('lru-player', 5);
      if (i < 20) assert.equal(result.matched, true, `match ${i} should succeed`);
    }

    const afterEviction = findMatch('lru-player', 5);
    mock.restoreAll();
    assert.ok(typeof afterEviction.matched === 'boolean',
      'LRU eviction should not crash');
  });
});
