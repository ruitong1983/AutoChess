/**
 * ♟️ 星级卡牌 GSAP 粒子系统
 *
 * 为不同星级卡牌创建对应的 GSAP 粒子动效：
 * - ★ 无
 * - ★★ light sweep 光晕缓扫
 * - ★★★ 金色微尘浮升
 * - ★★★★ 彩色粒子 + 光谱扫描 + 辉光脉动
 *
 * 单例，全局粒子数上限 120。
 */
import gsap from 'gsap';
import { AcRank } from '../types/card.js';

// ─── DOM 元素创建 ──────────────────────────────────────

function createParticleElement(color: string, size: number = 3): HTMLDivElement {
  const el = document.createElement('div');
  el.className = 'ac-rank-particle';
  el.style.setProperty('--color', color);
  el.style.setProperty('--size', `${size}px`);
  el.style.width = `var(--size, ${size}px)`;
  el.style.height = `var(--size, ${size}px)`;
  el.style.background = color;
  return el;
}

function createSweepElement(): HTMLDivElement {
  const el = document.createElement('div');
  el.className = 'ac-rank-sweep';
  return el;
}

function createScanElement(): HTMLDivElement {
  const el = document.createElement('div');
  el.className = 'ac-rank-scan';
  return el;
}

// ─── 颜色辅助 ──────────────────────────────────────────

function randomHSL(): string {
  return `hsl(${Math.random() * 360}, 80%, 65%)`;
}

const GOLD = '#fbbf24';

// ─── 主类 ──────────────────────────────────────────────

export class RankParticleSystem {
  private particleSet = new Set<HTMLElement>();
  private readonly MAX_PARTICLES = 120;
  private reducedMotion = false;
  private activeTimelines = new WeakMap<HTMLElement, gsap.core.Timeline>();

  constructor() {
    this.reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  }

  /** 是否为指定星级创建粒子效果 */
  createParticles(cardEl: HTMLElement, rank: AcRank): void {
    if (this.reducedMotion || rank <= AcRank.IRON) return;

    // 先销毁已有
    this.destroyParticles(cardEl);

    let tl: gsap.core.Timeline | null = null;

    switch (rank) {
      case AcRank.SILVER:
        tl = this.createLightSweep(cardEl);
        break;
      case AcRank.GOLD:
        tl = this.createGoldParticles(cardEl);
        break;
      case AcRank.RAINBOW:
        tl = this.createRainbowParticles(cardEl);
        break;
    }

    if (tl) {
      this.activeTimelines.set(cardEl, tl);
    }
  }

  /** 销毁卡牌上的粒子 */
  destroyParticles(cardEl: HTMLElement): void {
    const tl = this.activeTimelines.get(cardEl);
    if (tl) {
      tl.kill();
      this.activeTimelines.delete(cardEl);
    }

    // 清理 DOM 粒子 + 从 Set 移除
    const selectors = '.ac-rank-particle, .ac-rank-sweep, .ac-rank-scan';
    const particles = cardEl.querySelectorAll<HTMLElement>(selectors);
    particles.forEach(p => {
      this.particleSet.delete(p);
      p.remove();
    });
  }

  /** 检查粒子池是否还有容量 */
  private canSpawn(count: number = 1): boolean {
    return this.particleSet.size + count <= this.MAX_PARTICLES;
  }

  // ── ★★ 光晕缓扫 ──────────────────────────────────────

  private createLightSweep(cardEl: HTMLElement): gsap.core.Timeline {
    const sweep = createSweepElement();
    cardEl.appendChild(sweep);
    this.particleSet.add(sweep);

    const tl = gsap.timeline({ repeat: -1, repeatDelay: 2.0 });
    tl.set(sweep, { x: '-120%', opacity: 0 });
    tl.to(sweep, { opacity: 0.4, duration: 0.27, ease: 'none' }, 0);
    tl.to(sweep, { opacity: 0, duration: 0.26, ease: 'none' }, 0.54);
    tl.to(sweep, {
      x: '220%',
      duration: 0.8,
      ease: 'power2.inOut',
    }, 0);
    return tl;
  }

  // ── ★★★ 金色微尘 ─────────────────────────────────────

  private createGoldParticles(cardEl: HTMLElement): gsap.core.Timeline {
    const COUNT = 7;
    const tl = gsap.timeline({ repeat: -1 });

    for (let i = 0; i < COUNT; i++) {
      if (!this.canSpawn()) break;
      const p = createParticleElement(GOLD, 2 + Math.random() * 2);
      p.style.left = `${15 + Math.random() * 70}%`;
      p.style.bottom = '4px';
      cardEl.appendChild(p);
      this.particleSet.add(p);

      const driftX = (Math.random() - 0.5) * 24; // ±12px
      const riseY = 30 + Math.random() * 20;     // 30-50px
      const duration = 0.8 + Math.random() * 0.6; // 0.8-1.4s

      tl.to(p, {
        x: driftX,
        y: -riseY,
        opacity: 0,
        scale: 0.3,
        duration,
        ease: 'power1.out',
        delay: Math.random() * 0.5,
      }, i * 0.12); // 交错 0.12s
    }

    return tl;
  }

  // ── ★★★★ 彩色粒子 + 光谱扫描 ─────────────────────────

  private createRainbowParticles(cardEl: HTMLElement): gsap.core.Timeline {
    const COUNT = 14;
    const tl = gsap.timeline({ repeat: -1 });

    // 彩色粒子
    for (let i = 0; i < COUNT; i++) {
      if (!this.canSpawn()) break;
      const p = createParticleElement(randomHSL(), 3 + Math.random() * 2);
      p.style.left = `${10 + Math.random() * 80}%`;
      p.style.bottom = '2px';
      cardEl.appendChild(p);
      this.particleSet.add(p);

      const driftX = (Math.random() - 0.5) * 36; // ±18px
      const riseY = 35 + Math.random() * 25;
      const duration = 1.0 + Math.random() * 0.8;

      tl.to(p, {
        x: driftX,
        y: -riseY,
        opacity: 0,
        scale: 0.2,
        duration,
        ease: 'power1.out',
        delay: Math.random() * 0.6,
      }, i * 0.08);
    }

    // 光谱扫描线
    const scan = createScanElement();
    cardEl.appendChild(scan);
    this.particleSet.add(scan);

    tl.to(scan, {
      y: '110%',
      opacity: 0.15,
      duration: 1.5,
      ease: 'sine.inOut',
    }, 0);

    tl.to(scan, {
      opacity: 0,
      duration: 0.1,
    }, 1.5);

    // 辉光脉动（复用 rank-glow 样式）
    tl.to(cardEl, {
      boxShadow: '0 0 20px rgba(255,122,138,0.3), 0 0 40px rgba(192,132,252,0.2)',
      duration: 1.0,
      ease: 'sine.inOut',
      yoyo: true,
      repeat: 1,
    }, 0);

    return tl;
  }
}

/** 全局单例 */
export const rankParticleSystem = new RankParticleSystem();
