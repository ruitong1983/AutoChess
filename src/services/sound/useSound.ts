// ─── useSound ───
// React Hook 封装 SoundManager.play，组件内快捷调用

import { useCallback } from 'react'
import { type SoundName } from './SoundConfig.ts'
import { SoundManager } from './SoundManager.ts'

export function useSound() {
  const play = useCallback((name: SoundName, options?: {
    volume?: number
    rate?: number
    delay?: number
  }) => {
    return SoundManager.play(name, options)
  }, [])

  const playRandom = useCallback((names: SoundName[], options?: {
    volume?: number
    rate?: { min: number; max: number }
  }) => {
    return SoundManager.playRandom(names, options)
  }, [])

  return { play, playRandom }
}
