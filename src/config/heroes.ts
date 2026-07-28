/**
 * ♟️ 自走棋扑克模式 — 英雄配置（SSOT）
 *
 * 所有英雄的元数据在此定义，其他组件通过此文件导入。
 * 新增英雄时只需在此添加一条记录。
 */
import type { HeroId } from '../types/card.js';

export interface HeroInfo {
  name: string;
  imageUrl: string;
  title: string;
}

export const HEROES: Record<Exclude<HeroId, null>, HeroInfo> = {
  samurai: {
    name: '剑客猫',
    imageUrl: '/assets/images/CatFaceIcons/CatFaceIcon11.png',
    title: '胜者愈强',
  },
  fatty: {
    name: '胖橘猫',
    imageUrl: '/assets/images/CatFaceIcons/CatFaceIcon38.png',
    title: '铁壁',
  },
  shopkeep: {
    name: '掌柜猫',
    imageUrl: '/assets/images/CatFaceIcons/CatFaceIcon26.png',
    title: '薄利多销',
  },
};

/** 英雄 ID → CatFaceIcon URL（战斗组件用） */
export const HERO_AVATAR_URLS: Record<Exclude<HeroId, null>, string> = {
  samurai: HEROES.samurai.imageUrl,
  fatty: HEROES.fatty.imageUrl,
  shopkeep: HEROES.shopkeep.imageUrl,
};
