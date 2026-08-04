/**
 * 自走棋扑克模式 — Zustand 状态管理
 *
 * handCards 固定 9 槽数组，(AcCard | null)[]，null = 空位。
 * 每个索引对应棋盘上固定位置，拖到哪个 slot 卡牌就落在哪里。
 */
import { create } from 'zustand';
import type { AcCard, ShopItem, AcSnapshot, HandCard, ShopType, EventChoiceResponse } from '../types/index.js';
import type { SynergyState } from '../types/synergy.js';
import { calculateSynergies } from '../server/synergy-engine.js';
import { AcRank, AcSuit } from '../types/card.js';
import type { HeroId } from '../types/card.js';
import type { UpdateEloResponse } from '../services/api.js';
import { gameLogger, formatCard } from '../services/GameLogger.js';

// ─── 状态类型 ────────────────────────────────────────

export interface AutoChessState {
  currentDay: number;
  playerHp: number;
  gold: number;
  isAlive: boolean;
  isVictory: boolean;
  totalWins: number;
  hasSave: boolean;

  /** 全局游戏种子（用于确定性复现） */
  gameSeed: number;

  /** 固定 9 槽，null = 空位 */
  handCards: HandCard[];
  warehouseCards: AcCard[];

  /** 商店商品列表（5 个固定位，售出后置 null 保留占位） */
  shopItems: (ShopItem | null)[] | null;

  /** 当前店类型（null=未选店，shop-choice 阶段） */
  shopType: ShopType | null;
  /** 今天是否已使用刷新机会 */
  hasRefreshedToday: boolean;
  /** 今日商店选项（选店模式展示用） */
  shopOptions: [ShopType, ShopType] | null;
  /** 事件选择（3 个混合槽位） */
  eventChoice: EventChoiceResponse | null;

  opponent: AcSnapshot | null;
  battleWinner: 'player' | 'opponent' | 'draw' | null;
  battleRounds: number;
  /** 战斗结束时双方的剩余 HP（供 HP 进度条展示） */
  battlePlayerHp: number;
  battleOpponentHp: number;

  /** 今日剩余事件次数（每天 2 次） */
  eventsRemaining: number;

  phase: 'shop-choice' | 'shop' | 'preparation' | 'gameover';
  loading: boolean;
  error: string | null;
  /** 通知提示（绿色成功 toast，区别于 error） */
  toast: string | null;

  selectedHandIdx: number | null;

  /** 所选英雄 ID（null=未选或旧存档） */
  heroId: HeroId;

  /** 当前激活的流派状态 */
  activeSynergies: SynergyState[];

  /** 玩家段位信息（更新 ELO 后设置） */
  playerRank: UpdateEloResponse | null;

  // Actions
  resetGame: () => void;
  setHandCards: (cards: HandCard[]) => void;
  swapHandCards: (idx1: number, idx2: number) => void;
  moveToWarehouse: (handIdx: number) => void;
  moveToHand: (warehouseIdx: number) => void;
  moveFromWarehouseToPosition: (warehouseIdx: number, handPosition: number) => void;
  setShopItems: (items: (ShopItem | null)[]) => void;
  buyCard: (itemIdx: number) => boolean;
  /** 购买并强制放入仓库（拖拽到仓库落点） */
  buyCardToWarehouse: (itemIdx: number) => boolean;
  /** 购买并插入到手牌指定位置（拖拽指定落点） */
  buyCardToPosition: (itemIdx: number, handPosition: number) => boolean;
  sellCard: (idx: number, fromWarehouse: boolean) => void;
  setOpponent: (opponent: AcSnapshot) => void;
  setBattleResult: (winner: 'player' | 'opponent' | 'draw', rounds: number, playerHp: number, opponentHp: number) => void;
  setPhase: (phase: AutoChessState['phase']) => void;
  setGold: (gold: number) => void;
  setPlayerHp: (hp: number) => void;
  setLoading: (loading: boolean) => void;
  setError: (error: string | null) => void;
  setToast: (toast: string | null) => void;
  advanceDay: () => void;
  incrementWins: () => void;
  setSelectedHandIdx: (idx: number | null) => void;
  setHeroId: (id: HeroId) => void;
  /** 剑客猫：每胜一场为所有未满星♠牌累积 +1 bonusAttack */
  applySamuraiBattleBonus: () => void;

  /** 设置玩家段位信息 */
  setPlayerRank: (rank: UpdateEloResponse | null) => void;

  // 合成
  setShopType: (type: ShopType | null) => void;
  setHasRefreshedToday: (val: boolean) => void;
  setShopOptions: (options: [ShopType, ShopType] | null) => void;
  setEventChoice: (choice: EventChoiceResponse | null) => void;
  /**
   * 添加一张卡牌到手中（事件奖励/免费获得），自动检查合并
   * 与 buyAndAutoMerge 的区别：无价格检查、无 shopItems 关联
   */
  addCardAndAutoMerge: (card: AcCard) => {
    success: boolean;
    merged: boolean;
    mergeSourceIdx?: number;
    mergeFromWarehouse?: boolean;
    mergeSourceWarehouseIdx?: number;
    placedIdx?: number;
    mergedIdx?: number;
    mergedToWarehouse?: boolean;
    mergedWarehouseIdx?: number;
    mergedCard?: AcCard;
  };

  /** 离开商店 → 进入备战状态 */
  leaveShop: () => void;
  /**
   * 消费一次事件次数（选事件或离开商店后调用）
   * 与 leaveShop 的区别：不重置 shopType/shopItems
   */
  consumeEvent: () => void;

  // 合成
  mergeCards: (idx1: number, idx2: number) => boolean;

  /**
   * 购买并自动合成：购买商店牌后，如果手牌或仓库存在匹配的同花色同数值同星级卡，自动合并升级
   * @returns 合并信息（用于前端动画）
   */
  buyAndAutoMerge: (itemIdx: number) => {
    success: boolean;
    merged: boolean;
    mergeSourceIdx?: number;      // 匹配卡在 handCards 中的索引（手牌来源时）
    mergeFromWarehouse?: boolean; // 匹配卡是否来自仓库
    mergeSourceWarehouseIdx?: number; // 匹配卡在仓库中的索引（仓库来源时）
    placedIdx?: number;           // 新购买卡牌在 handCards 中的索引
    mergedIdx?: number;           // 合成结果卡在 handCards 中的索引
    mergedToWarehouse?: boolean;  // 合成结果是否放入仓库
    mergedWarehouseIdx?: number;  // 合成结果在仓库中的索引
    mergedCard?: AcCard;          // 合成结果卡
  };

  // 存档
  saveToLocal: () => void;
  loadFromLocal: () => boolean;
  /** 存档到服务端 */
  saveToServer: () => Promise<void>;
  /** 从服务端读档 */
  loadFromServer: (playerId: string) => Promise<boolean>;
}

/** 手牌中非空卡牌数量 */
export function handCardCount(cards: HandCard[]): number {
  return cards.filter(Boolean).length;
}

/**
 * 根据天数计算可用的棋盘空位数
 * 第一天 5 个，第二天 7 个，第三天起 9 个满
 */
export function getMaxSlots(day: number): number {
  if (day >= 3) return 9;
  if (day === 2) return 7;
  return 5; // day === 1
}

/** 升星：IRON→SILVER→GOLD→RAINBOW，彩虹不能继续升级 */
function nextRank(rank: AcRank): AcRank | null {
  if (rank >= AcRank.RAINBOW) return null;
  if (rank >= AcRank.GOLD) return AcRank.RAINBOW;
  if (rank >= AcRank.SILVER) return AcRank.GOLD;
  return AcRank.SILVER;
}

/**
 * 在开放区间（居中段）内找第一个空位
 * 锁定槽位分布在两边，只有中间段可放牌
 */
export function findOpenSlot(cards: HandCard[], maxSlots: number): number {
  const { start, end } = getOpenRange(maxSlots);
  return cards.findIndex((c, i) => i >= start && i < end && c === null);
}

/**
 * 获取居中开放区间 [start, end)
 * 锁定槽位分布在两边，只有中间段可放牌
 */
export function getOpenRange(maxSlots: number): { start: number; end: number } {
  const lockedEachSide = (9 - maxSlots) / 2;
  return { start: lockedEachSide, end: lockedEachSide + maxSlots };
}

// ─── 初始状态 ────────────────────────────────────────

const INITIAL_STATE = {
  currentDay: 1,
  playerHp: 20,
  gold: 30,
  isAlive: true,
  isVictory: false,
  totalWins: 0,
  hasSave: false,
  handCards: Array(9).fill(null) as HandCard[],
  warehouseCards: [] as AcCard[],
  shopItems: null as (ShopItem | null)[] | null,
  shopType: null as ShopType | null,
  hasRefreshedToday: false,
  shopOptions: null as [ShopType, ShopType] | null,
  eventChoice: null as EventChoiceResponse | null,
  gameSeed: (Date.now() >>> 0),
  opponent: null as AcSnapshot | null,
  battleWinner: null as 'player' | 'opponent' | 'draw' | null,
  battleRounds: 0,
  battlePlayerHp: 300,
  battleOpponentHp: 300,
  phase: 'shop-choice' as AutoChessState['phase'],
  eventsRemaining: 2,
  loading: false,
  error: null as string | null,
  toast: null as string | null,
  selectedHandIdx: null as number | null,
  heroId: null as HeroId,
  activeSynergies: [] as SynergyState[],
  playerRank: null as UpdateEloResponse | null,
};

const SAVE_KEY = 'ac_save_data';

// ─── Store ───────────────────────────────────────────

export const useAutoChessStore = create<AutoChessState>((set, get) => ({
  ...INITIAL_STATE,

  resetGame: () => {
    const logBefore = gameLogger.captureState(get);
    localStorage.removeItem(SAVE_KEY);
    set({ ...INITIAL_STATE, handCards: Array(9).fill(null) as HandCard[], gameSeed: (Date.now() >>> 0) });
    gameLogger.log(
      'game:reset',
      '重置游戏',
      { lastDay: logBefore.day },
      logBefore,
      gameLogger.captureState(get),
    );
  },

  setHandCards: (cards) => set({ handCards: cards }),

  swapHandCards: (idx1, idx2) => {
    const cards = [...get().handCards];
    if (idx1 < 0 || idx1 >= 9 || idx2 < 0 || idx2 >= 9) return;
    [cards[idx1], cards[idx2]] = [cards[idx2], cards[idx1]];
    set({ handCards: cards });
  },

  moveToWarehouse: (handIdx) => {
    const { handCards, warehouseCards } = get();
    if (warehouseCards.length >= 3) return;
    const card = handCards[handIdx];
    if (!card) return;
    const newHand = [...handCards];
    newHand[handIdx] = null;
    set({
      handCards: newHand,
      warehouseCards: [...warehouseCards, card],
    });
  },

  moveToHand: (warehouseIdx) => {
    const { handCards, warehouseCards, currentDay } = get();
    const logBefore = gameLogger.captureState(get);
    const maxSlots = getMaxSlots(currentDay);
    // 只在开放区间内找空位（中间段）
    const emptyIdx = findOpenSlot(handCards, maxSlots);
    if (emptyIdx === -1) return; // 可用范围已满
    const card = warehouseCards[warehouseIdx];
    if (!card) return;
    const newHand = [...handCards];
    newHand[emptyIdx] = card;
    set({
      warehouseCards: warehouseCards.filter((_, i) => i !== warehouseIdx),
      handCards: newHand,
    });
    gameLogger.log(
      'card:moveToHand',
      `仓库 ${formatCard(card)} → 手牌`,
      { warehouseIdx, card: formatCard(card) },
      logBefore,
      gameLogger.captureState(get),
    );
  },

  /** 从仓库移动到棋盘指定位置 */
  moveFromWarehouseToPosition: (warehouseIdx: number, handPosition: number) => {
    const { handCards, warehouseCards, currentDay } = get();
    const logBefore = gameLogger.captureState(get);
    const card = warehouseCards[warehouseIdx];
    if (!card) return;
    const maxSlots = getMaxSlots(currentDay);
    const { start, end } = getOpenRange(maxSlots);
    if (handPosition < start || handPosition >= end) return; // 该位置尚未解锁
    const pos = Math.max(start, Math.min(handPosition, end - 1));
    // 目标位置已占用 → 与目标位置的牌交换（仓库牌上棋盘，棋盘牌进仓库）
    if (handCards[pos] !== null) {
      const boardCard = handCards[pos];
      const newHand = [...handCards];
      newHand[pos] = card;
      const newWarehouse = [...warehouseCards];
      newWarehouse[warehouseIdx] = boardCard;
      set({ handCards: newHand, warehouseCards: newWarehouse });
      gameLogger.log(
        'card:moveFromWarehouseToPosition',
        `仓库拖入棋盘 ${handPosition} 号位：${formatCard(card)}`,
        { warehouseIdx, position: handPosition, card: formatCard(card) },
        logBefore,
        gameLogger.captureState(get),
      );
    } else {
      // 空位 → 直接放入
      const newHand = [...handCards];
      newHand[pos] = card;
      set({
        warehouseCards: warehouseCards.filter((_, i) => i !== warehouseIdx),
        handCards: newHand,
      });
      gameLogger.log(
        'card:moveFromWarehouseToPosition',
        `仓库拖入棋盘 ${handPosition} 号位：${formatCard(card)}`,
        { warehouseIdx, position: handPosition, card: formatCard(card) },
        logBefore,
        gameLogger.captureState(get),
      );
    }
  },

  setShopItems: (items) => set({ shopItems: items }),

  buyCard: (itemIdx) => {
    const state = get();
    const { shopItems, gold, handCards, warehouseCards, currentDay } = state;
    if (!shopItems) return false;
    const item = shopItems[itemIdx];
    if (!item) return false;
    if (gold < item.price) return false;

    const maxSlots = getMaxSlots(currentDay);
    const handFull = handCardCount(handCards) >= maxSlots;
    const warehouseFull = warehouseCards.length >= 3;
    if (handFull && warehouseFull) {
      state.setError('无法购买：手牌和仓库已满，没有空间');
      return false;
    }

    const newShop = shopItems.map((item, i) => i === itemIdx ? null : item);
    const emptyIdx = findOpenSlot(handCards, maxSlots);
    if (emptyIdx !== -1) {
      // 放入开放区间第一个空位
      const newHand = [...handCards];
      newHand[emptyIdx] = item.card;
      set({ gold: gold - item.price, handCards: newHand, shopItems: newShop });
    } else {
      // 手牌满 → 仓库
      set({ gold: gold - item.price, warehouseCards: [...warehouseCards, item.card], shopItems: newShop });
    }
    return true;
  },

  /**
   * 购买并强制放入仓库（仓库容量上限 5）
   * 有意的设计决策：拖拽到仓库落点 = 强制入仓，不检查棋盘剩余空位。
   * 棋盘容量由 buyCard / buyCardToPosition 校验。
   */
  buyCardToWarehouse: (itemIdx) => {
    const state = get();
    const logBefore = gameLogger.captureState(get);
    const { shopItems, gold, warehouseCards } = state;
    if (!shopItems) return false;
    const item = shopItems[itemIdx];
    if (!item) return false;
    if (gold < item.price) return false;
    if (warehouseCards.length >= 3) return false; // 仓库满

    set({
      gold: gold - item.price,
      warehouseCards: [...warehouseCards, item.card],
      shopItems: shopItems.map((item, i) => i === itemIdx ? null : item),
    });

    gameLogger.log(
      'shop:buyToWarehouse',
      `拖拽购买 ${formatCard(item.card)} → 仓库`,
      { itemIdx, card: formatCard(item.card), price: item.price },
      logBefore,
      gameLogger.captureState(get),
    );
    return true;
  },

  /** 购买并插入到手牌指定位置（拖拽指定落点） */
  buyCardToPosition: (itemIdx, handPosition) => {
    const state = get();
    const logBefore = gameLogger.captureState(get);
    const { shopItems, gold, handCards, warehouseCards, currentDay } = state;
    if (!shopItems) return false;
    const shopItem = shopItems[itemIdx];
    if (!shopItem) return false;
    if (gold < shopItem.price) return false;
    if (handCardCount(handCards) + warehouseCards.length >= 13) return false;

    const card = shopItem.card;
    const price = shopItem.price;

    const maxSlots = getMaxSlots(currentDay);
    const { start, end } = getOpenRange(maxSlots);
    const pos = Math.max(start, Math.min(handPosition, end - 1)); // 钳位到开放区间

    if (handCards[pos] !== null) {
      // 目标位置已被占用 → 优先放入仓库，仓库满则找手牌空位
      if (warehouseCards.length < 3) {
        set({
          gold: gold - shopItem.price,
          shopItems: shopItems.map((shopItem, i) => i === itemIdx ? null : shopItem),
          warehouseCards: [...warehouseCards, shopItem.card],
        });
      } else {
        const emptyIdx = findOpenSlot(handCards, maxSlots);
        if (emptyIdx === -1) return false; // 真满了
        const newHand = [...handCards];
        newHand[emptyIdx] = shopItem.card;
        set({
          gold: gold - shopItem.price,
          shopItems: shopItems.map((shopItem, i) => i === itemIdx ? null : shopItem),
          handCards: newHand,
        });
      }
      gameLogger.log(
        'shop:buyToPosition',
        `拖拽购买 ${formatCard(card)} → 棋盘 ${handPosition} 号位`,
        { itemIdx, position: handPosition, card: formatCard(card), price },
        logBefore,
        gameLogger.captureState(get),
      );
      return true;
    }

    // 空位 → 放入指定位置
    const newHand = [...handCards];
    newHand[pos] = shopItem.card;
    set({
      gold: gold - shopItem.price,
      shopItems: shopItems.map((shopItem, i) => i === itemIdx ? null : shopItem),
      handCards: newHand,
    });
    gameLogger.log(
      'shop:buyToPosition',
      `拖拽购买 ${formatCard(card)} → 棋盘 ${handPosition} 号位`,
      { itemIdx, position: handPosition, card: formatCard(card), price },
      logBefore,
      gameLogger.captureState(get),
    );
    return true;
  },

  sellCard: (idx, fromWarehouse) => {
    const { handCards, warehouseCards, gold, heroId } = get();
    const card = fromWarehouse ? warehouseCards[idx] : handCards[idx];
    if (!card) return;
    // 出售价 = floor(统一基准价 × 星级倍率 / 2)
    // 统一基准价 3 金，黑铁★=1，白银★★=2，黄金★★★=4，彩虹★★★★=8
    const basePrice = Math.floor((3 * card.rank) / 2);
    const heroBonus = heroId === 'shopkeep' ? 1 : 0;
    const price = basePrice + heroBonus;
    if (fromWarehouse) {
      set({ warehouseCards: warehouseCards.filter((_, i) => i !== idx), gold: gold + price });
    } else {
      const newHand = [...handCards];
      newHand[idx] = null;
      set({ handCards: newHand, gold: gold + price });
    }
  },

  // discardCard was removed — use sellCard for gold refund or
  // direct setState for unconditional removal

  setOpponent: (opponent) => set({ opponent }),
  setBattleResult: (winner, rounds, playerHp, opponentHp) =>
    set({ battleWinner: winner, battleRounds: rounds, battlePlayerHp: playerHp, battleOpponentHp: opponentHp }),
  setPhase: (phase) => set({ phase }),
  setGold: (gold) => set({ gold }),
  setPlayerHp: (hp) => set({ playerHp: hp }),
  setLoading: (loading) => set({ loading }),
  setError: (error) => set({ error }),
  setToast: (toast) => set({ toast }),
  setSelectedHandIdx: (idx) => set({ selectedHandIdx: idx }),
  setHeroId: (id) => set({ heroId: id }),
  setPlayerRank: (rank) => set({ playerRank: rank }),

  applySamuraiBattleBonus: () => {
    const { handCards, warehouseCards } = get();
    const updatedHand = handCards.map(card => {
      if (card && card.suit === AcSuit.SPADE && card.rank < AcRank.RAINBOW) {
        const currentBonus = card.bonusAttack ?? 0;
        return { ...card, bonusAttack: currentBonus + 1 };
      }
      return card;
    });
    const updatedWarehouse = warehouseCards.map(card => {
      if (card && card.suit === AcSuit.SPADE && card.rank < AcRank.RAINBOW) {
        const currentBonus = card.bonusAttack ?? 0;
        return { ...card, bonusAttack: currentBonus + 1 };
      }
      return card;
    });
    set({ handCards: updatedHand, warehouseCards: updatedWarehouse });
  },

  setShopType: (type) => set({ shopType: type }),
  setHasRefreshedToday: (val) => set({ hasRefreshedToday: val }),
  setShopOptions: (options) => set({ shopOptions: options }),
  setEventChoice: (choice) => set({ eventChoice: choice }),

  leaveShop: () => {
    const { eventsRemaining } = get();
    const next = eventsRemaining - 1;
    if (next > 0) {
      // 还有剩余事件 → 回到事件选择（刷新机会重置，上下午各可刷新一次）
      set({
        phase: 'shop-choice' as AutoChessState['phase'],
        shopType: null,
        shopItems: null,
        eventsRemaining: next,
        hasRefreshedToday: false,
        // 清除旧事件选择：与 consumeEvent 对称，避免过渡动画期间闪现旧选项
        eventChoice: null,
      });
    } else {
      // 事件用完 → 进入备战
      set({
        phase: 'preparation' as AutoChessState['phase'],
        shopType: null,
        shopItems: null,
        eventsRemaining: 0,
        eventChoice: null,
      });
    }
  },

  /**
   * 消费一次事件次数（选事件或离开商店后调用）
   * 与 leaveShop 的区别：shop-choice 分支不重置 shopType/shopItems（事件流中本就为空）；
   * preparation 分支统一清空 shopType/shopItems/eventChoice，避免服务店 shopType 残留导致夜晚界面死锁
   */
  consumeEvent: () => {
    const { eventsRemaining } = get();
    const next = eventsRemaining - 1;
    if (next > 0) {
      set({
        phase: 'shop-choice' as AutoChessState['phase'],
        eventChoice: null,
        eventsRemaining: next,
        hasRefreshedToday: false,
      });
    } else {
      set({
        phase: 'preparation' as AutoChessState['phase'],
        shopType: null,
        shopItems: null,
        eventsRemaining: 0,
        eventChoice: null,
      });
    }
  },

  mergeCards: (idx1, idx2) => {
    const { handCards, currentDay } = get();
    const card1 = handCards[idx1];
    const card2 = handCards[idx2];
    if (!card1 || !card2) return false;
    if (card1.suit !== card2.suit || card1.number !== card2.number) return false;
    if (card1.rank !== card2.rank) return false;
    const newRank = nextRank(card1.rank);
    if (!newRank) return false; // 彩虹不能再升
    // 继承较大的 bonusAttack
    const maxBonus = Math.max(card1.bonusAttack ?? 0, card2.bonusAttack ?? 0);
    const mergedCard: AcCard = {
      ...card1,
      id: `${card1.id}-merged`,
      rank: newRank,
      bonusAttack: maxBonus > 0 ? maxBonus : undefined,
    };

    const newHand = [...handCards];
    newHand[idx1] = null;
    newHand[idx2] = null;
    // 合成牌放入开放区间内的第一个空位
    const maxSlots = getMaxSlots(currentDay);
    const emptyIdx = findOpenSlot(newHand, maxSlots);
    if (emptyIdx === -1) return false;
    newHand[emptyIdx] = mergedCard;

    set({
      handCards: newHand,
    });
    return true;
  },

  buyAndAutoMerge: (itemIdx) => {
    const state = get();
    const { shopItems, gold, handCards, warehouseCards, currentDay } = state;
    if (!shopItems) return { success: false, merged: false };
    const item = shopItems[itemIdx];
    if (!item) return { success: false, merged: false };
    if (gold < item.price) return { success: false, merged: false };

    const newCard = item.card;
    const maxSlots = getMaxSlots(currentDay);

    // 搜索匹配卡：先手牌，后仓库
    const matchIdx = handCards.findIndex(c =>
      c !== null
      && c.suit === newCard.suit
      && c.number === newCard.number
      && c.rank === newCard.rank
      && c.rank < AcRank.RAINBOW
    );

    let mergeFromWarehouse = false;
    let mergeWarehouseIdx = -1;

    if (matchIdx === -1) {
      // 手牌无匹配 → 检查仓库
      mergeWarehouseIdx = warehouseCards.findIndex(c =>
        c.suit === newCard.suit
        && c.number === newCard.number
        && c.rank === newCard.rank
        && c.rank < AcRank.RAINBOW
      );
      if (mergeWarehouseIdx !== -1) {
        mergeFromWarehouse = true;
      }
    }

    if (matchIdx === -1 && !mergeFromWarehouse) {
      // ── 无匹配卡 → 普通购买流程 ──────────────────────
      const handFull = handCardCount(handCards) >= maxSlots;
      const warehouseFull = warehouseCards.length >= 3;
      if (handFull && warehouseFull) {
        state.setError('无法购买：手牌和仓库已满，没有空间');
        return { success: false, merged: false };
      }

      const emptyIdx = findOpenSlot(handCards, maxSlots);
      if (emptyIdx !== -1) {
        const newHand = [...handCards];
        newHand[emptyIdx] = newCard;
        set({
          gold: gold - item.price,
          handCards: newHand,
          shopItems: shopItems.map((si, i) => i === itemIdx ? null : si),
        });
        return { success: true, merged: false, placedIdx: emptyIdx };
      } else {
        set({
          gold: gold - item.price,
          warehouseCards: [...warehouseCards, newCard],
          shopItems: shopItems.map((si, i) => i === itemIdx ? null : si),
        });
        return { success: true, merged: false };
      }
    }

    // ★ 自动合并逻辑 ────────────────────────────────────
    // 消费匹配卡 + 商店新卡 → 升星卡，净腾出 1 个槽位
    const matchingCard = mergeFromWarehouse
      ? warehouseCards[mergeWarehouseIdx]
      : handCards[matchIdx]!;
    const newRank = nextRank(matchingCard.rank);
    if (!newRank) return { success: false, merged: false };
    // 自动合成时继承较大的 bonusAttack
    const maxBonus = Math.max(matchingCard.bonusAttack ?? 0, newCard.bonusAttack ?? 0);
    const mergedCard: AcCard = {
      ...matchingCard,
      id: `${matchingCard.id}-merged-${Date.now()}`,
      rank: newRank,
      bonusAttack: maxBonus > 0 ? maxBonus : undefined,
    };

    if (mergeFromWarehouse) {
      // ── 仓库卡匹配合成 ──────────────────────────────
      // 合成结果始终放回仓库（在匹配卡被移除的位置插入）
      const newWarehouse = [...warehouseCards];
      newWarehouse.splice(mergeWarehouseIdx, 1); // 移除匹配卡
      newWarehouse.splice(mergeWarehouseIdx, 0, mergedCard); // 合成卡放在同一位置

      set({
        gold: gold - item.price,
        warehouseCards: newWarehouse,
        shopItems: shopItems.map((si, i) => i === itemIdx ? null : si),
      });

      return {
        success: true,
        merged: true,
        mergeFromWarehouse: true,
        mergeSourceWarehouseIdx: mergeWarehouseIdx,
        mergedToWarehouse: true,
        mergedWarehouseIdx: mergeWarehouseIdx,
        mergedCard,
      };
    }

    // ── 手牌卡匹配合成（原逻辑） ────────────────────────
    const newHand = [...handCards];
    newHand[matchIdx] = null;
    const mergedIdx = findOpenSlot(newHand, maxSlots);
    if (mergedIdx === -1) return { success: false, merged: false };
    newHand[mergedIdx] = mergedCard;

    set({
      gold: gold - item.price,
      handCards: newHand,
      shopItems: shopItems.map((si, i) => i === itemIdx ? null : si),
    });

    return {
      success: true,
      merged: true,
      mergeSourceIdx: matchIdx,
      placedIdx: matchIdx,
      mergedIdx,
      mergedCard,
    };
  },

  /**
   * 添加一张卡牌到手中（事件奖励/免费获得），自动检查合并
   * 与 buyAndAutoMerge 的区别：无价格检查、无 shopItems 关联
   */
  addCardAndAutoMerge: (newCard) => {
    const state = get();
    const { handCards, warehouseCards, currentDay } = state;
    const maxSlots = getMaxSlots(currentDay);

    // 搜索匹配卡：先手牌，后仓库
    const matchIdx = handCards.findIndex(c =>
      c !== null
      && c.suit === newCard.suit
      && c.number === newCard.number
      && c.rank === newCard.rank
      && c.rank < AcRank.RAINBOW
    );

    let mergeFromWarehouse = false;
    let mergeWarehouseIdx = -1;

    if (matchIdx === -1) {
      mergeWarehouseIdx = warehouseCards.findIndex(c =>
        c.suit === newCard.suit
        && c.number === newCard.number
        && c.rank === newCard.rank
        && c.rank < AcRank.RAINBOW
      );
      if (mergeWarehouseIdx !== -1) {
        mergeFromWarehouse = true;
      }
    }

    if (matchIdx === -1 && !mergeFromWarehouse) {
      // ── 无匹配卡 → 普通放置 ──────────────────────────
      const handFull = handCardCount(handCards) >= maxSlots;
      const warehouseFull = warehouseCards.length >= 3;
      if (handFull && warehouseFull) {
        state.setError('没有空位放置卡牌');
        return { success: false, merged: false };
      }

      const emptyIdx = findOpenSlot(handCards, maxSlots);
      if (emptyIdx !== -1) {
        const newHand = [...handCards];
        newHand[emptyIdx] = newCard;
        set({ handCards: newHand });
        return { success: true, merged: false, placedIdx: emptyIdx };
      } else {
        set({ warehouseCards: [...warehouseCards, newCard] });
        return { success: true, merged: false };
      }
    }

    // ★ 自动合并逻辑 ────────────────────────────────────
    const matchingCard = mergeFromWarehouse
      ? warehouseCards[mergeWarehouseIdx]
      : handCards[matchIdx]!;
    const newRank = nextRank(matchingCard.rank);
    if (!newRank) return { success: false, merged: false };

    const maxBonus = Math.max(matchingCard.bonusAttack ?? 0, newCard.bonusAttack ?? 0);
    const mergedCard: AcCard = {
      ...matchingCard,
      id: `${matchingCard.id}-merged-${Date.now()}`,
      rank: newRank,
      bonusAttack: maxBonus > 0 ? maxBonus : undefined,
    };

    if (mergeFromWarehouse) {
      const newWarehouse = [...warehouseCards];
      newWarehouse.splice(mergeWarehouseIdx, 1);
      newWarehouse.splice(mergeWarehouseIdx, 0, mergedCard);

      set({ warehouseCards: newWarehouse });

      return {
        success: true,
        merged: true,
        mergeFromWarehouse: true,
        mergeSourceWarehouseIdx: mergeWarehouseIdx,
        mergedToWarehouse: true,
        mergedWarehouseIdx: mergeWarehouseIdx,
        mergedCard,
      };
    }

    // ── 手牌卡匹配合成 ────────────────────────────────
    const newHand = [...handCards];
    newHand[matchIdx] = null;
    const mergedIdx = findOpenSlot(newHand, maxSlots);
    if (mergedIdx === -1) return { success: false, merged: false };
    newHand[mergedIdx] = mergedCard;

    set({ handCards: newHand });

    return {
      success: true,
      merged: true,
      mergeSourceIdx: matchIdx,
      placedIdx: matchIdx,
      mergedIdx,
      mergedCard,
    };
  },

  advanceDay: () => {
    const { currentDay, gold } = get();
    const nextDay = currentDay + 1;
    set({
      currentDay: nextDay,
      gold: gold + 10,
      phase: 'shop-choice' as AutoChessState['phase'],
      eventsRemaining: 2,
      shopItems: null,
      shopType: null,
      hasRefreshedToday: false,
      shopOptions: null,
      eventChoice: null,
      opponent: null,
      battleWinner: null,
      battleRounds: 0,
      battlePlayerHp: 300,
      battleOpponentHp: 300,
      // playerRank 保留不变
    });
  },

  incrementWins: () => {
    const { totalWins } = get();
    set({ totalWins: totalWins + 1 });
  },

  saveToLocal: () => {
    const { currentDay, playerHp, gold, isAlive, totalWins, handCards, warehouseCards, shopType, hasRefreshedToday, heroId, gameSeed } = get();
    const data = { currentDay, playerHp, gold, isAlive, totalWins, handCards, warehouseCards, shopType, hasRefreshedToday, heroId, gameSeed };
    localStorage.setItem(SAVE_KEY, JSON.stringify(data));
    set({ hasSave: true });
  },

  loadFromLocal: () => {
    try {
      const raw = localStorage.getItem(SAVE_KEY);
      if (!raw) return false;
      const data = JSON.parse(raw);
      // 保证 9 槽，兼容旧存档（旧数据是动态数组）
      const loadedHand: HandCard[] = data.handCards ?? [];
      let handCards: HandCard[] = Array.from({ length: 9 }, (_, i) => loadedHand[i] ?? null);
      let warehouseCards: AcCard[] = data.warehouseCards ?? [];

      // 迁移：如果锁定位上有牌，移到仓库或开放空位（兼容旧版本存档）
      const day = data.currentDay ?? 1;
      const maxSlots = getMaxSlots(day);
      const { start, end } = getOpenRange(maxSlots);
      for (let i = 0; i < 9; i++) {
        if (handCards[i] !== null && (i < start || i >= end)) {
          const card = handCards[i]!;
          handCards[i] = null;
          if (warehouseCards.length < 3) {
            warehouseCards.push(card);
          }
        }
      }

      set({
        currentDay: day,
        playerHp: data.playerHp,
        gold: data.gold,
        isAlive: data.isAlive,
        totalWins: data.totalWins ?? 0, // 兼容旧存档
        handCards,
        warehouseCards,
        shopType: data.shopType ?? null,
        hasRefreshedToday: data.hasRefreshedToday ?? false,
        heroId: data.heroId ?? null,
        gameSeed: data.gameSeed ?? (Date.now() >>> 0),
        hasSave: true,
        phase: 'shop-choice' as AutoChessState['phase'],
        selectedHandIdx: null,
      });
      return true;
    } catch {
      return false;
    }
  },

  saveToServer: async () => {
    const { currentDay, playerHp, gold, handCards, warehouseCards } = get();
    try {
      const { saveGame } = await import('../services/api.js');
      // playerId 先从 localStorage 取 token
      const token = localStorage.getItem('ac_token');
      const playerId = token ? JSON.parse(atob(token.split('.')[1])).id ?? 'anonymous' : 'anonymous';
      await saveGame({ playerId, currentDay, playerHp, gold, handCards, warehouseCards });
      set({ hasSave: true });
    } catch (err) {
      console.warn('[save] 服务端存档失败，降级到 localStorage', err);
      get().saveToLocal();
    }
  },

  loadFromServer: async (playerId: string) => {
    try {
      const { loadGame } = await import('../services/api.js');
      const data = await loadGame(playerId);
      // 保证 9 槽
      const loadedHand: HandCard[] = data.handCards ?? [];
      const handCards: HandCard[] = Array.from({ length: 9 }, (_, i) => loadedHand[i] ?? null);
      set({
        currentDay: data.currentDay,
        playerHp: data.playerHp,
        gold: data.gold,
        handCards,
        warehouseCards: data.warehouseCards ?? [],
        hasSave: true,
        phase: 'shop-choice' as AutoChessState['phase'],
        selectedHandIdx: null,
      });
      return true;
    } catch {
      return false;
    }
  },
}));

// ─── 流派自动重算 ───────────────────────────────────────
// 每次 handCards 变化时重新计算流派状态

useAutoChessStore.subscribe((state, prevState) => {
  if (state.handCards === prevState.handCards) return;
  const synergies = calculateSynergies(state.handCards);
  useAutoChessStore.setState({ activeSynergies: synergies });
});

