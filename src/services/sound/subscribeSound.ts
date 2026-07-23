// ─── subscribeSound ───
// Zustand store 订阅器：状态变化 → 自动播放音效
// 通过 useAutoChessStore.subscribe 监听特定字段变化

import { SoundManager } from './SoundManager.ts'
import { resolvePhaseBGM } from './SoundConfig.ts'

interface StoreState {
  phase?: string
  battlePhase?: string
  toast?: string | null
  error?: string | null
  isVictory?: boolean
  eventsRemaining?: number
  phaseData?: {
    isVictory?: boolean
    [key: string]: unknown
  }
}

/**
 * 设置自动音效订阅
 * 在 Game.tsx 的 useEffect 中调用一次
 */
export function subscribeToStoreSounds(
  _getState: () => StoreState,
  subscribe: (listener: (state: StoreState, prevState: StoreState) => void) => () => void,
): () => void {
  return subscribe((state, prevState) => {
    // ── 错误提示音 ──
    if (state.error && state.error !== prevState.error) {
      SoundManager.play('ui.error')
    }

    // ── 成功提示音 ──
    if (state.toast && state.toast !== prevState.toast) {
      SoundManager.play('ui.toast')
    }

    // ── 阶段变化音效 + BGM（分时） ──
    if (state.phase && state.phase !== prevState.phase) {
      // 根据 phase + eventsRemaining 自动选择上午/下午/夜晚 BGM
      const bgmTrack = resolvePhaseBGM(state.phase, state.eventsRemaining)
      if (bgmTrack) {
        SoundManager.playBGM(bgmTrack)
      }

      switch (state.phase) {
        case 'shop-choice':
        case 'shop':
          SoundManager.play('shop.leave')
          break
        case 'preparation':
          SoundManager.play('phase.prepare')
          break
        case 'gameover':
          SoundManager.play('phase.gameOver')
          break
      }
    }

    // ── 战斗阶段变化 ──
    if (state.battlePhase && state.battlePhase !== prevState.battlePhase) {
      switch (state.battlePhase) {
        case 'loading':
          SoundManager.play('battle.start')
          break
        case 'settle':
          // victory/defeat 由 BattleAnimator 触发
          break
      }
    }

    // ── 通关检测 ──
    if (state.isVictory && state.isVictory !== prevState.isVictory) {
      SoundManager.play('phase.achievement')
    }
    if (state.phaseData?.isVictory && state.phaseData.isVictory !== prevState.phaseData?.isVictory) {
      SoundManager.play('phase.achievement')
    }
  })
}
