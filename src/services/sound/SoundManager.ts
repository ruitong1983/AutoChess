// ─── SoundManager ───
// Howler.js 音效引擎封装核心单例
// SFX: 独立 Howl 实例 + 实例池管理
// BGM: 独立 Howl 实例，支持 crossfade

import { Howl, Howler } from 'howler'
import {
  type SoundName,
  type BGMTrack,
  SFX_CONFIG,
  BGM_CONFIG,
} from './SoundConfig.ts'

// ===== 常量 =====

const STORAGE_KEY = 'ac_audio_settings'
const DEFAULT_SFX_VOLUME = 0.8
const DEFAULT_BGM_VOLUME = 0.5
const BGM_FADE_OUT_MS = 500
const BGM_FADE_IN_MS = 1000

// ===== 存储类型 =====

interface AudioSettings {
  sfxVolume: number
  bgmVolume: number
  muted: boolean
}

/** Howl 实例池条目 */
interface HowlEntry {
  howl: Howl
  /** 当前活跃播放 ID 集合 */
  activeIds: Set<number>
}

// ===== SoundManager =====

export class SoundManager {
  private static _initialized = false
  private static _sfxPool = new Map<SoundName, HowlEntry>()
  private static _currentBGM: BGMTrack | null = null
  private static _bgmHowl: Howl | null = null
  private static _settings: AudioSettings = {
    sfxVolume: DEFAULT_SFX_VOLUME,
    bgmVolume: DEFAULT_BGM_VOLUME,
    muted: false,
  }

  // ===== 生命周期 =====

  /** 初始化：加载设置 + 预创建 Howl 实例 */
  static init(): void {
    if (SoundManager._initialized) return
    SoundManager._loadSettings()
    SoundManager._preloadSFX()
    SoundManager._initialized = true
  }

  /** 是否已初始化 */
  static isReady(): boolean {
    return SoundManager._initialized
  }

  /** 释放所有音频资源 */
  static destroy(): void {
    SoundManager.stopAll()
    SoundManager.stopBGM(0)
    SoundManager._sfxPool.forEach(entry => entry.howl.unload())
    SoundManager._sfxPool.clear()
    SoundManager._initialized = false
  }

  // ===== SFX 播放 =====

  /**
   * 播放指定音效
   * @returns Howler ID 或 null（未就绪/已静音/并发限制）
   */
  static play(name: SoundName, options?: {
    volume?: number
    rate?: number
    delay?: number
  }): number | null {
    if (!SoundManager._initialized) return null
    if (SoundManager._settings.muted) return null

    const entry = SoundManager._sfxPool.get(name)
    if (!entry) return null

    const config = SFX_CONFIG[name]
    const maxInstances = config.maxInstances ?? 3

    // 并发限制
    if (entry.activeIds.size >= maxInstances) return null

    const vol = (options?.volume ?? config.volume) * SoundManager._settings.sfxVolume

    // 延迟播放
    if (options?.delay && options.delay > 0) {
      setTimeout(() => {
        SoundManager._playEntry(entry, vol, options?.rate)
      }, options.delay)
      return null
    }

    return SoundManager._playEntry(entry, vol, options?.rate)
  }

  /**
   * 从列表中随机选一个播放（增加听觉变化）
   */
  static playRandom(
    names: SoundName[],
    options?: { volume?: number; rate?: { min: number; max: number } },
  ): number | null {
    if (!names.length) return null
    const idx = Math.floor(Math.random() * names.length)
    const name = names[idx]
    const rate = options?.rate
      ? options.rate.min + Math.random() * (options.rate.max - options.rate.min)
      : undefined
    return SoundManager.play(name, { volume: options?.volume, rate })
  }

  /** 停止指定音效 */
  static stop(soundId: number): void {
    SoundManager._sfxPool.forEach(entry => {
      if (entry.activeIds.has(soundId)) {
        entry.howl.stop(soundId)
        entry.activeIds.delete(soundId)
      }
    })
  }

  /** 停止所有 SFX */
  static stopAll(): void {
    SoundManager._sfxPool.forEach(entry => {
      entry.activeIds.forEach(id => entry.howl.stop(id))
      entry.activeIds.clear()
    })
  }

  /** 播放速率 */
  static setRate(soundId: number, rate: number): void {
    SoundManager._sfxPool.forEach(entry => {
      if (entry.activeIds.has(soundId)) {
        entry.howl.rate(rate, soundId)
      }
    })
  }

  /** 淡出并停止 */
  static fadeOut(soundId: number, durationMs: number): void {
    SoundManager._sfxPool.forEach(entry => {
      if (entry.activeIds.has(soundId)) {
        const currentVol = entry.howl.volume(soundId) as number
        entry.howl.fade(currentVol, 0, durationMs, soundId)
        setTimeout(() => {
          entry.howl.stop(soundId)
          entry.activeIds.delete(soundId)
        }, durationMs)
      }
    })
  }

  // ===== BGM 控制 =====

  /** 播放或切换到指定 BGM（自动 crossfade） */
  static playBGM(track: BGMTrack, options?: {
    volume?: number
    fadeIn?: number
  }): void {
    if (track === SoundManager._currentBGM && SoundManager._bgmHowl?.playing()) return
    SoundManager._crossfadeBGM(
      track,
      BGM_FADE_OUT_MS,
      options?.fadeIn ?? BGM_FADE_IN_MS,
      options?.volume,
    )
  }

  /** 显式 crossfade BGM */
  static crossfadeBGM(
    track: BGMTrack,
    fadeOutMs: number = BGM_FADE_OUT_MS,
    fadeInMs: number = BGM_FADE_IN_MS,
  ): void {
    SoundManager._crossfadeBGM(track, fadeOutMs, fadeInMs)
  }

  /** 停止 BGM */
  static stopBGM(fadeOutMs: number = BGM_FADE_OUT_MS): void {
    const howl = SoundManager._bgmHowl
    if (!howl) return

    const bgmVol = SoundManager._settings.bgmVolume
    howl.fade(bgmVol, 0, fadeOutMs)
    setTimeout(() => {
      howl.stop()
    }, fadeOutMs + 50)

    SoundManager._currentBGM = null
    SoundManager._bgmHowl = null
  }

  static getCurrentBGM(): BGMTrack | null {
    return SoundManager._currentBGM
  }

  static isBGMPlaying(): boolean {
    return SoundManager._bgmHowl?.playing() ?? false
  }

  // ===== 音量控制 =====

  static setSFXVolume(vol: number): void {
    SoundManager._settings.sfxVolume = Math.max(0, Math.min(1, vol))
    // 更新所有已有 Howl 实例的音量
    SoundManager._sfxPool.forEach((entry, name) => {
      entry.howl.volume(SFX_CONFIG[name].volume * SoundManager._settings.sfxVolume)
    })
    SoundManager._saveSettings()
  }

  static setBGMVolume(vol: number): void {
    SoundManager._settings.bgmVolume = Math.max(0, Math.min(1, vol))
    if (SoundManager._bgmHowl) {
      SoundManager._bgmHowl.volume(SoundManager._settings.bgmVolume)
    }
    SoundManager._saveSettings()
  }

  static getSFXVolume(): number {
    return SoundManager._settings.sfxVolume
  }

  static getBGMVolume(): number {
    return SoundManager._settings.bgmVolume
  }

  /** 全局静音 */
  static muteAll(): void {
    SoundManager._settings.muted = true
    Howler.mute(true)
    SoundManager._saveSettings()
  }

  static unmuteAll(): void {
    SoundManager._settings.muted = false
    Howler.mute(false)
    SoundManager._saveSettings()
  }

  static isMutedAll(): boolean {
    return SoundManager._settings.muted
  }

  // ===== 私有方法 =====

  /** 预创建所有 SFX 的 Howl 实例 */
  private static _preloadSFX(): void {
    for (const [name, config] of Object.entries(SFX_CONFIG)) {
      const entry = SoundManager._createEntry(name as SoundName, config)
      SoundManager._sfxPool.set(name as SoundName, entry)
    }
  }

  /** 创建一个 HowlEntry */
  private static _createEntry(_name: SoundName, config: typeof SFX_CONFIG[SoundName]): HowlEntry {
    const entry: HowlEntry = { howl: null as unknown as Howl, activeIds: new Set() }
    const initialVol = config.volume * SoundManager._settings.sfxVolume
    const howl = new Howl({
      src: [config.src],
      volume: initialVol,
      format: ['mp3'],
      onplay: (id) => { entry.activeIds.add(id) },
      onend: (id) => { entry.activeIds.delete(id) },
      onstop: (id) => { entry.activeIds.delete(id) },
      onloaderror: () => { /* 静默失败 — 音效缺失不阻塞游戏 */ },
    })
    entry.howl = howl
    return entry
  }

  /** 执行 Howl.play 并管理活跃 ID */
  private static _playEntry(entry: HowlEntry, volume: number, rate?: number): number | null {
    const id = entry.howl.play()
    if (id === undefined || id === null) return null

    entry.howl.volume(volume, id)
    if (rate !== undefined) {
      entry.howl.rate(rate, id)
    }
    return id
  }

  /** BGM 切换（带 crossfade） */
  private static _crossfadeBGM(
    track: BGMTrack,
    fadeOutMs: number,
    fadeInMs: number,
    volumeOverride?: number,
  ): void {
    const config = BGM_CONFIG[track]
    if (!config) return

    // 同轨跳过
    if (track === SoundManager._currentBGM && SoundManager._bgmHowl?.playing()) return

    const oldHowl = SoundManager._bgmHowl
    const newVol = (volumeOverride ?? config.volume) * SoundManager._settings.bgmVolume

    // 创建新 BGM Howl（全部 BGM 均为循环曲目）
    const newHowl = new Howl({
      src: [config.src],
      volume: 0,
      loop: config.loop,
      format: ['mp3'],
      onloaderror: () => { /* 静默失败 */ },
    })

    newHowl.play()
    newHowl.fade(0, newVol, fadeInMs)

    SoundManager._bgmHowl = newHowl
    SoundManager._currentBGM = track

    // 淡出旧的 BGM
    if (oldHowl) {
      const oldId = oldHowl.play()
      const oldVol = oldHowl.volume(oldId) as number
      oldHowl.fade(oldVol, 0, fadeOutMs, oldId)
      setTimeout(() => {
        oldHowl.stop()
        oldHowl.unload()
      }, fadeOutMs + 100)
    }
  }

  /** 从 localStorage 加载设置 */
  private static _loadSettings(): void {
    try {
      const raw = localStorage.getItem(STORAGE_KEY)
      if (raw) {
        const data = JSON.parse(raw) as AudioSettings
        SoundManager._settings = {
          sfxVolume: typeof data.sfxVolume === 'number' ? data.sfxVolume : DEFAULT_SFX_VOLUME,
          bgmVolume: typeof data.bgmVolume === 'number' ? data.bgmVolume : DEFAULT_BGM_VOLUME,
          muted: typeof data.muted === 'boolean' ? data.muted : false,
        }
        if (SoundManager._settings.muted) {
          Howler.mute(true)
        }
      }
    } catch {
      // 忽略加载错误，使用默认值
    }
  }

  /** 保存设置到 localStorage */
  private static _saveSettings(): void {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(SoundManager._settings))
    } catch {
      // 忽略写入错误
    }
  }
}
