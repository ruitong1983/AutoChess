/**
 * ♟️ 自走棋扑克模式 — 战斗加载 / VS 画面（热血冲击版）
 *
 * 多阶段展开序列：
 *   闪白震屏 → 刀光斜斩 → 英雄横空 → VS 爆裂 → 余烬持续
 * 火焰气场 / 战吼文字 / 速度线 / 冲击波环
 */
import type { AcSnapshot } from '../../types/snapshot.js';
import type { HeroId } from '../../types/card.js';
import { HEROES, HERO_AVATAR_URLS } from '../../config/heroes.js';
import './AcBattleLoading.scss';

// ─── Props ─────────────────────────────────────

export interface AcBattleLoadingProps {
  playerName: string;
  opponent: AcSnapshot;
  /** 玩家所选英雄 ID（用于显示猫脸头像） */
  playerHeroId?: HeroId;
}

// ─── 组件 ─────────────────────────────────────

export function AcBattleLoading({
  playerName,
  opponent,
  playerHeroId,
}: AcBattleLoadingProps) {
  const playerHeroInfo = playerHeroId ? HEROES[playerHeroId] : null;
  const oppHeroId = opponent.heroId ?? null;
  const oppHeroInfo = oppHeroId ? HEROES[oppHeroId] : null;

  return (
    <div className="ac-battle-loading">
      {/* ── 阶段 0：闪白覆盖 ─────────────────── */}
      <div className="ac-battle-loading__flash" />

      {/* ── 阶段 1：刀光斜斩 ─────────────────── */}
      <div className="ac-battle-loading__slash ac-battle-loading__slash--1" />
      <div className="ac-battle-loading__slash ac-battle-loading__slash--2" />

      {/* ── 阶段 6：余烬火花 ─────────────────── */}
      <div className="ac-battle-loading__ember ac-battle-loading__ember--1" />
      <div className="ac-battle-loading__ember ac-battle-loading__ember--2" />
      <div className="ac-battle-loading__ember ac-battle-loading__ember--3" />
      <div className="ac-battle-loading__ember ac-battle-loading__ember--4" />
      <div className="ac-battle-loading__ember ac-battle-loading__ember--5" />
      <div className="ac-battle-loading__ember ac-battle-loading__ember--6" />
      <div className="ac-battle-loading__ember ac-battle-loading__ember--7" />
      <div className="ac-battle-loading__ember ac-battle-loading__ember--8" />

      {/* ── 阶段 3：VS 爆裂粒子 ──────────────── */}
      <div className="ac-battle-loading__spark ac-battle-loading__spark--1" />
      <div className="ac-battle-loading__spark ac-battle-loading__spark--2" />
      <div className="ac-battle-loading__spark ac-battle-loading__spark--3" />
      <div className="ac-battle-loading__spark ac-battle-loading__spark--4" />
      <div className="ac-battle-loading__spark ac-battle-loading__spark--5" />
      <div className="ac-battle-loading__spark ac-battle-loading__spark--6" />

      {/* ── 阶段 4：冲击波环 ─────────────────── */}
      <div className="ac-battle-loading__ring ac-battle-loading__ring--1" />
      <div className="ac-battle-loading__ring ac-battle-loading__ring--2" />
      <div className="ac-battle-loading__ring ac-battle-loading__ring--3" />

      {/* ── 阶段 2：玩家阵营 ———————————————— */}
      <div className="ac-battle-loading__side">
        {playerHeroId && HERO_AVATAR_URLS[playerHeroId] ? (
          <img
            className="ac-battle-loading__avatar"
            src={HERO_AVATAR_URLS[playerHeroId]}
            alt={playerName}
            draggable={false}
            onError={(e) => { (e.target as HTMLElement).style.display = 'none'; }}
          />
        ) : (
          <div className="ac-battle-loading__avatar ac-battle-loading__avatar--fallback">
            🟢
          </div>
        )}
        <div className="ac-battle-loading__info">
          <span className="ac-battle-loading__name">{playerName}</span>
          {playerHeroInfo && (
            <span className="ac-battle-loading__title">{playerHeroInfo.title}</span>
          )}
        </div>
      </div>

      {/* ── 阶段 3+7：VS + 战吼 ————————————— */}
      <div className="ac-battle-loading__center">
        <div className="ac-battle-loading__battle-cry">⚡FIGHT</div>
        <div className="ac-battle-loading__vs">VS</div>
        <div className="ac-battle-loading__dots">
          <span className="ac-battle-loading__dot" />
          <span className="ac-battle-loading__dot" />
          <span className="ac-battle-loading__dot" />
        </div>
      </div>

      {/* ── 阶段 2b：对手阵营 ———————————————— */}
      <div className="ac-battle-loading__side">
        {oppHeroId && HERO_AVATAR_URLS[oppHeroId] ? (
          <img
            className="ac-battle-loading__avatar"
            src={HERO_AVATAR_URLS[oppHeroId]}
            alt={opponent.heroName}
            draggable={false}
            onError={(e) => { (e.target as HTMLElement).style.display = 'none'; }}
          />
        ) : (
          <div className="ac-battle-loading__avatar ac-battle-loading__avatar--fallback">
            🔴
          </div>
        )}
        <div className="ac-battle-loading__info">
          <span className="ac-battle-loading__name">{opponent.heroName}</span>
          {oppHeroInfo && (
            <span className="ac-battle-loading__title">{oppHeroInfo.title}</span>
          )}
        </div>
        {opponent.isBot && <span className="ac-battle-loading__badge">BOT</span>}
      </div>
    </div>
  );
}
