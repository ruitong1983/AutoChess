import { useCallback } from 'react';
import type { HeroId } from '../../types/card.js';
import { useAutoChessStore } from '../../stores/useAutoChessStore.js';
import { HEROES } from '../../config/heroes.js';
import './AcHeroSelect.scss';

interface HeroOption {
  id: HeroId;
  name: string;
  imageUrl: string;
  title: string;
  desc: string;
  flavor: string;
  type: '⚔️ 进攻' | '🛡️ 防守' | '💰 运营';
}

const HERO_OPTIONS: HeroOption[] = [
  {
    id: 'samurai',
    name: HEROES.samurai.name,
    imageUrl: HEROES.samurai.imageUrl,
    title: HEROES.samurai.title,
    desc: '每胜一场，你的 ♠ 卡牌永久 +1 伤害',
    flavor: '伤痕是剑客的勋章。',
    type: '⚔️ 进攻',
  },
  {
    id: 'fatty',
    name: HEROES.fatty.name,
    imageUrl: HEROES.fatty.imageUrl,
    title: HEROES.fatty.title,
    desc: '你的 ♦ 卡牌 CD 减少 20%',
    flavor: '吃好睡好，护盾管饱。',
    type: '🛡️ 防守',
  },
  {
    id: 'shopkeep',
    name: HEROES.shopkeep.name,
    imageUrl: HEROES.shopkeep.imageUrl,
    title: HEROES.shopkeep.title,
    desc: '出售卡牌额外获得 1 金币',
    flavor: '每一枚金币，都有它的去处。',
    type: '💰 运营',
  },
];

export function AcHeroSelect() {
  const setHeroId = useAutoChessStore(s => s.setHeroId);

  const handleSelect = useCallback((id: HeroId) => {
    setHeroId(id);
  }, [setHeroId]);

  return (
    <div className="ac-hero-select">
      <div className="ac-hero-select__inner">
        <h1 className="ac-hero-select__title">🐾 选择你的猫英雄</h1>
        <p className="ac-hero-select__subtitle">每位英雄提供独特的全局被动，贯穿整局游戏</p>

        <div className="ac-hero-select__grid">
          {HERO_OPTIONS.map(hero => (
            <button
              key={hero.id}
              className="ac-hero-select__card"
              onClick={() => handleSelect(hero.id)}
            >
              <img
                className="ac-hero-select__icon"
                src={hero.imageUrl}
                alt={hero.name}
                draggable={false}
                onError={(e) => { (e.target as HTMLElement).style.display = 'none'; }}
              />
              <span className="ac-hero-select__name">{hero.name}</span>
              <span className="ac-hero-select__type">{hero.type}</span>
              <span className="ac-hero-select__title-text">{hero.title}</span>
              <span className="ac-hero-select__desc">{hero.desc}</span>
              <span className="ac-hero-select__flavor">&ldquo;{hero.flavor}&rdquo;</span>
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}
