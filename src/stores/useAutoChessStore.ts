/**
 * 自走棋扑克模式 — Zustand 状态管理
 *
 * handCards 固定 9 槽数组，(AcCard | null)[]，null = 空位。
 * 每个索引对应棋盘上固定位置，拖到哪个 slot 卡牌就落在哪里。
 */
import { create } from 'zustand';
import type { AcCard, ShopItem, AcSnapshot, HandCard } from '../types/index.js';
import { getCost } from '../types/card.js';

// ─── 状态类型 ────────────────────────────────────────

export interface AutoChessState {
  currentDay: number;
  playerHp: number;
  gold: number;
  isAlive: boolean;
  hasSave: boolean;

  /** 固定 9 槽，null = 空位 */
  handCards: HandCard[];
  warehouseCards: AcCard[];

  shopItems: ShopItem[] | null;

  opponent: AcSnapshot | null;
  battleWinner: 'player' | 'opponent' | null;
  battleRounds: number;
  /** 战斗结束时双方的剩余 HP（供 HP 进度条展示） */
  battlePlayerHp: number;
  battleOpponentHp: number;

  phase: 'shop' | 'match' | 'battle' | 'result' | 'gameover';
  loading: boolean;
  error: string | null;
  /** 通知提示（绿色成功 toast，区别于 error） */
  toast: string | null;

  selectedHandIdx: number | null;

  // Actions
  resetGame: () => void;
  setHandCards: (cards: HandCard[]) => void;
  swapHandCards: (idx1: number, idx2: number) => void;
  moveToWarehouse: (handIdx: number) => void;
  moveToHand: (warehouseIdx: number) => void;
  moveFromWarehouseToPosition: (warehouseIdx: number, handPosition: number) => void;
  setShopItems: (items: ShopItem[]) => void;
  buyCard: (itemIdx: number) => boolean;
  /** 购买并强制放入仓库（拖拽到仓库落点） */
  buyCardToWarehouse: (itemIdx: number) => boolean;
  /** 购买并插入到手牌指定位置（拖拽指定落点） */
  buyCardToPosition: (itemIdx: number, handPosition: number) => boolean;
  sellCard: (idx: number, fromWarehouse: boolean) => void;
  discardCard: (idx: number, fromWarehouse: boolean) => void;
  setOpponent: (opponent: AcSnapshot) => void;
  setBattleResult: (winner: 'player' | 'opponent', rounds: number, playerHp: number, opponentHp: number) => void;
  setPhase: (phase: AutoChessState['phase']) => void;
  setLoading: (loading: boolean) => void;
  setError: (error: string | null) => void;
  setToast: (toast: string | null) => void;
  advanceDay: () => void;
  setSelectedHandIdx: (idx: number | null) => void;

  // 合成
  mergeCards: (idx1: number, idx2: number) => boolean;

  // 存档
  saveToLocal: () => void;
  loadFromLocal: () => boolean;
}

/** 手牌中非空卡牌数量 */
export function handCardCount(cards: HandCard[]): number {
  return cards.filter(Boolean).length;
}

/** 找到第一个空位索引，无空位返回 -1 */
export function findEmptySlot(cards: HandCard[]): number {
  return cards.findIndex(c => c === null);
}

// ─── 初始状态 ────────────────────────────────────────

const INITIAL_STATE = {
  currentDay: 1,
  playerHp: 20,
  gold: 30,
  isAlive: true,
  hasSave: false,
  handCards: Array(9).fill(null) as HandCard[],
  warehouseCards: [] as AcCard[],
  shopItems: null as ShopItem[] | null,
  opponent: null as AcSnapshot | null,
  battleWinner: null as 'player' | 'opponent' | null,
  battleRounds: 0,
  battlePlayerHp: 20,
  battleOpponentHp: 20,
  phase: 'shop' as AutoChessState['phase'],
  loading: false,
  error: null as string | null,
  toast: null as string | null,
  selectedHandIdx: null as number | null,
};

const SAVE_KEY = 'ac_save_data';

// ─── Store ───────────────────────────────────────────

export const useAutoChessStore = create<AutoChessState>((set, get) => ({
  ...INITIAL_STATE,

  resetGame: () => {
    localStorage.removeItem(SAVE_KEY);
    set({ ...INITIAL_STATE, handCards: Array(9).fill(null) as HandCard[] });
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
    if (warehouseCards.length >= 5) return;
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
    const { handCards, warehouseCards } = get();
    const emptyIdx = findEmptySlot(handCards);
    if (emptyIdx === -1) return; // 手牌已满
    const card = warehouseCards[warehouseIdx];
    if (!card) return;
    const newHand = [...handCards];
    newHand[emptyIdx] = card;
    set({
      warehouseCards: warehouseCards.filter((_, i) => i !== warehouseIdx),
      handCards: newHand,
    });
  },

  /** 从仓库移动到棋盘指定位置 */
  moveFromWarehouseToPosition: (warehouseIdx: number, handPosition: number) => {
    const { handCards, warehouseCards } = get();
    const card = warehouseCards[warehouseIdx];
    if (!card) return;
    const pos = Math.max(0, Math.min(handPosition, 8));
    // 目标位置已占用 → 与目标位置的牌交换（仓库牌上棋盘，棋盘牌进仓库）
    if (handCards[pos] !== null) {
      const boardCard = handCards[pos];
      const newHand = [...handCards];
      newHand[pos] = card;
      const newWarehouse = [...warehouseCards];
      newWarehouse[warehouseIdx] = boardCard;
      set({ handCards: newHand, warehouseCards: newWarehouse });
    } else {
      // 空位 → 直接放入
      const newHand = [...handCards];
      newHand[pos] = card;
      set({
        warehouseCards: warehouseCards.filter((_, i) => i !== warehouseIdx),
        handCards: newHand,
      });
    }
  },

  setShopItems: (items) => set({ shopItems: items }),

  buyCard: (itemIdx) => {
    const state = get();
    const { shopItems, gold, handCards, warehouseCards } = state;
    if (!shopItems) return false;
    const item = shopItems[itemIdx];
    if (!item) return false;
    if (gold < item.price) return false;

    const handFull = handCardCount(handCards) >= 9;
    const warehouseFull = warehouseCards.length >= 5;
    if (handFull && warehouseFull) {
      state.setError('无法购买：手牌和仓库已满，没有空间');
      return false;
    }

    const newShop = shopItems.filter((_, i) => i !== itemIdx);
    const emptyIdx = findEmptySlot(handCards);
    if (emptyIdx !== -1) {
      // 放入手牌第一个空位
      const newHand = [...handCards];
      newHand[emptyIdx] = item.card;
      set({ gold: gold - item.price, handCards: newHand, shopItems: newShop });
    } else {
      // 手牌满 → 仓库
      set({ gold: gold - item.price, warehouseCards: [...warehouseCards, item.card], shopItems: newShop });
    }
    return true;
  },

  /** 购买并强制放入仓库（仓库容量上限 5） */
  buyCardToWarehouse: (itemIdx) => {
    const { shopItems, gold, warehouseCards } = get();
    if (!shopItems) return false;
    const item = shopItems[itemIdx];
    if (!item) return false;
    if (gold < item.price) return false;
    if (warehouseCards.length >= 5) return false; // 仓库满

    set({
      gold: gold - item.price,
      warehouseCards: [...warehouseCards, item.card],
      shopItems: shopItems.filter((_, i) => i !== itemIdx),
    });
    return true;
  },

  buyCardToPosition: (itemIdx, handPosition) => {
    const { shopItems, gold, handCards, warehouseCards } = get();
    if (!shopItems) return false;
    const item = shopItems[itemIdx];
    if (!item) return false;
    if (gold < item.price) return false;
    if (handCardCount(handCards) + warehouseCards.length >= 13) return false;

    const pos = Math.max(0, Math.min(handPosition, 8)); // 钳位到 0-8

    if (handCards[pos] !== null) {
      // 目标位置已被占用 → 放入仓库
      set({
        gold: gold - item.price,
        shopItems: shopItems.filter((_, i) => i !== itemIdx),
        warehouseCards: [...warehouseCards, item.card],
      });
      return true;
    }

    // 空位 → 放入指定位置
    const newHand = [...handCards];
    newHand[pos] = item.card;
    set({
      gold: gold - item.price,
      shopItems: shopItems.filter((_, i) => i !== itemIdx),
      handCards: newHand,
    });
    return true;
  },

  sellCard: (idx, fromWarehouse) => {
    const { handCards, warehouseCards, gold } = get();
    const card = fromWarehouse ? warehouseCards[idx] : handCards[idx];
    if (!card) return;
    // 出售价 = cost × rank（即 floor(基准价 × 2 × rank / 2)）
    const price = getCost(card.number) * card.rank;
    if (fromWarehouse) {
      set({ warehouseCards: warehouseCards.filter((_, i) => i !== idx), gold: gold + price });
    } else {
      const newHand = [...handCards];
      newHand[idx] = null;
      set({ handCards: newHand, gold: gold + price });
    }
  },

  discardCard: (idx, fromWarehouse) => {
    if (fromWarehouse) {
      set({ warehouseCards: get().warehouseCards.filter((_, i) => i !== idx) });
    } else {
      const newHand = [...get().handCards];
      newHand[idx] = null;
      set({ handCards: newHand });
    }
  },

  setOpponent: (opponent) => set({ opponent }),
  setBattleResult: (winner, rounds, playerHp, opponentHp) =>
    set({ battleWinner: winner, battleRounds: rounds, battlePlayerHp: playerHp, battleOpponentHp: opponentHp }),
  setPhase: (phase) => set({ phase }),
  setLoading: (loading) => set({ loading }),
  setError: (error) => set({ error }),
  setToast: (toast) => set({ toast }),
  setSelectedHandIdx: (idx) => set({ selectedHandIdx: idx }),

  mergeCards: (idx1, idx2) => {
    const { handCards, gold } = get();
    const card1 = handCards[idx1];
    const card2 = handCards[idx2];
    if (!card1 || !card2) return false;
    if (card1.suit !== card2.suit || card1.number !== card2.number) return false;
    if (card1.rank !== card2.rank) return false;
    if (card1.rank >= 12) return false; // 彩虹不能再升

    const mergeCost = card1.rank === 1 ? 2 : (card1.rank === 3 ? 4 : 8);
    if (gold < mergeCost) return false;

    const newRank = card1.rank === 1 ? 3 : (card1.rank === 3 ? 6 : 12) as typeof card1.rank;
    const mergedCard: AcCard = { ...card1, id: `${card1.id}-merged`, rank: newRank };

    const newHand = [...handCards];
    newHand[idx1] = null;
    newHand[idx2] = null;
    // 合成牌放入第一个空位
    const emptyIdx = findEmptySlot(newHand);
    if (emptyIdx === -1) return false;
    newHand[emptyIdx] = mergedCard;

    set({
      handCards: newHand,
      gold: gold - mergeCost,
    });
    return true;
  },

  advanceDay: () => {
    const { currentDay, gold } = get();
    const nextDay = currentDay + 1;
    if (nextDay > 10) return;
    set({
      currentDay: nextDay,
      gold: gold + 10,
      phase: 'shop',
      shopItems: null,
      opponent: null,
      battleWinner: null,
      battleRounds: 0,
      battlePlayerHp: 20,
      battleOpponentHp: 20,
    });
  },

  saveToLocal: () => {
    const { currentDay, playerHp, gold, isAlive, handCards, warehouseCards } = get();
    const data = { currentDay, playerHp, gold, isAlive, handCards, warehouseCards };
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
      const handCards: HandCard[] = Array.from({ length: 9 }, (_, i) => loadedHand[i] ?? null);
      set({
        currentDay: data.currentDay,
        playerHp: data.playerHp,
        gold: data.gold,
        isAlive: data.isAlive,
        handCards,
        warehouseCards: data.warehouseCards ?? [],
        hasSave: true,
        phase: 'shop',
        selectedHandIdx: null,
      });
      return true;
    } catch {
      return false;
    }
  },
}));
