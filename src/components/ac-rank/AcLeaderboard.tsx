/**
 * 🏆 天梯排行榜弹窗
 *
 * 显示前 100 名玩家的段位和 ELO 积分。
 * Apple HIG 毛玻璃弹窗，springIn 动画。
 */
import { useEffect, useState } from 'react';
import { fetchLeaderboard, type LeaderboardEntry } from '../../services/api.js';
import './AcLeaderboard.scss';

interface AcLeaderboardProps {
  playerId?: string;
  onClose: () => void;
}

export function AcLeaderboard({ playerId, onClose }: AcLeaderboardProps) {
  const [rankings, setRankings] = useState<LeaderboardEntry[]>([]);
  const [playerRank, setPlayerRank] = useState<{ rank: number; elo: number; tier: string; level: number } | null>(null);
  const [totalPlayers, setTotalPlayers] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    loadLeaderboard();
  }, []);

  // Escape 关闭
  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handler);
    return () => window.removeEventListener('keydown', handler);
  }, [onClose]);

  async function loadLeaderboard() {
    setLoading(true);
    setError(null);
    try {
      const data = await fetchLeaderboard(playerId);
      setRankings(data.rankings);
      setPlayerRank(data.playerRank);
      setTotalPlayers(data.totalPlayers);
    } catch {
      setError('加载排行榜失败');
    } finally {
      setLoading(false);
    }
  }

  function getTierIcon(tier: string): string {
    const icons: Record<string, string> = {
      BRONZE: '🥉', SILVER: '🥈', GOLD: '🥇', DIAMOND: '💎', LEGEND: '🏆',
    };
    return icons[tier] ?? '🏅';
  }

  function getTierDisplay(tier: string, level: number): string {
    const names: Record<string, string> = {
      BRONZE: '青铜', SILVER: '白银', GOLD: '黄金', DIAMOND: '钻石', LEGEND: '传说',
    };
    if (tier === 'LEGEND') return names.LEGEND;
    return `${names[tier]} ${level}`;
  }

  function formatStreak(streak: number): string {
    if (streak >= 3) return `🔥${streak}`;
    if (streak <= -3) return `❄️${Math.abs(streak)}`;
    return '-';
  }

  return (
    <div className="ac-leaderboard-overlay" onClick={onClose}>
      <div className="ac-leaderboard" onClick={(e) => e.stopPropagation()}>
        <div className="ac-leaderboard__header">
          <h2 className="ac-leaderboard__title">🏆 天梯排行榜</h2>
          <span className="ac-leaderboard__total">共 {totalPlayers} 名玩家</span>
          <button className="ac-leaderboard__close" onClick={onClose}>✕</button>
        </div>

        {loading && <div className="ac-leaderboard__loading">加载中...</div>}

        {error && (
          <div className="ac-leaderboard__error">
            <p>{error}</p>
            <button className="ac-btn" onClick={loadLeaderboard}>重试</button>
          </div>
        )}

        {!loading && !error && (
          <>
            {playerRank && (
              <div className="ac-leaderboard__myrank">
                <span className="ac-leaderboard__myrank-label">我的排名</span>
                <span className="ac-leaderboard__myrank-number">#{playerRank.rank}</span>
                <span className="ac-leaderboard__myrank-tier">{getTierIcon(playerRank.tier)} {getTierDisplay(playerRank.tier, playerRank.level)}</span>
                <span className="ac-leaderboard__myrank-elo">{playerRank.elo} 分</span>
              </div>
            )}

            <div className="ac-leaderboard__list">
              <div className="ac-leaderboard__row ac-leaderboard__row--header">
                <span className="ac-leaderboard__col-rank">#</span>
                <span className="ac-leaderboard__col-player">玩家</span>
                <span className="ac-leaderboard__col-tier">段位</span>
                <span className="ac-leaderboard__col-elo">ELO</span>
                <span className="ac-leaderboard__col-stats">胜/负</span>
                <span className="ac-leaderboard__col-streak">连胜</span>
              </div>
              {rankings.map((entry) => (
                <div
                  key={entry.playerId}
                  className={`ac-leaderboard__row ${entry.playerId === playerId ? 'is-me' : ''} ${entry.rank <= 3 ? 'is-top' : ''}`}
                >
                  <span className="ac-leaderboard__col-rank">{entry.rank <= 3 ? ['🥇', '🥈', '🥉'][entry.rank - 1] : `#${entry.rank}`}</span>
                  <span className="ac-leaderboard__col-player">{entry.playerId.replace(/^bot_/, '🤖 ').replace(/_/, ' ')}</span>
                  <span className="ac-leaderboard__col-tier">{getTierIcon(entry.tier)} {getTierDisplay(entry.tier, entry.level)}</span>
                  <span className="ac-leaderboard__col-elo">{entry.elo}</span>
                  <span className="ac-leaderboard__col-stats">{entry.wins}/{entry.losses}</span>
                  <span className="ac-leaderboard__col-streak">{formatStreak(entry.streak)}</span>
                </div>
              ))}
              {rankings.length === 0 && (
                <div className="ac-leaderboard__empty">暂无排名数据</div>
              )}
            </div>
          </>
        )}
      </div>
    </div>
  );
}
