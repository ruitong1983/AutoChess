/**
 * ♟️ BattleFX — GPU 粒子系统
 *
 * 单 THREE.Points + 共享 BufferAttribute，环形缓冲覆盖最旧批次。
 * 顶点着色器按 aType 求轨迹，age 越界 → gl_PointSize=0（不绘制）。
 * 像素规范：硬边方块、posterize 颜色、无渐变。
 */
import * as THREE from 'three';

export const MAX_PARTICLES = 4096;

export interface ParticleSeed {
  origin: [number, number, number];
  velocity: [number, number, number];
  color: [number, number, number];
  size: number;    // CSS px（整数）
  life: number;    // s
  type: number;    // 0 radial / 1 gravity / 2 ring / 3 flash
}

// 顶点着色器：type 0 径向减速 / 1 重力下落 / 2 环形膨胀 / 3 静态闪光
const VERT = /* glsl */`
  precision highp float;
  attribute vec3 aOrigin;
  attribute vec3 aVelocity;
  attribute vec3 aColor;
  attribute float aSize;
  attribute float aBirth;
  attribute float aLife;
  attribute float aType;
  uniform float uTime;
  varying vec3 vColor;
  void main() {
    float age = uTime - aBirth;
    if (age < 0.0 || age > aLife) {
      gl_PointSize = 0.0;
      vColor = vec3(0.0);
      gl_Position = vec4(0.0, 0.0, -999.0, 1.0);
      return;
    }
    float lf = age / aLife;
    vColor = aColor;
    vec3 pos;
    if (aType < 0.5) {
      pos = aOrigin + aVelocity * age * (1.0 - 0.5 * lf);
    } else if (aType < 1.5) {
      pos = aOrigin + aVelocity * age + vec3(0.0, -140.0 * age * age, 0.0);
    } else if (aType < 2.5) {
      pos = aOrigin + vec3(normalize(aVelocity.xy), 0.0) * aVelocity.z * age;
    } else {
      pos = aOrigin;
    }
    vec4 mv = modelViewMatrix * vec4(pos, 1.0);
    gl_Position = projectionMatrix * mv;
    gl_PointSize = aSize * (1.0 - 0.4 * lf);
  }
`;

const FRAG = /* glsl */`
  precision highp float;
  varying vec3 vColor;
  void main() {
    gl_FragColor = vec4(vColor, 1.0);   // 硬边方块：无 alpha 渐变
  }
`;

export class ParticleSystem {
  readonly points: THREE.Points;
  private geo: THREE.BufferGeometry;
  private mat: THREE.ShaderMaterial;
  private cursor = 0;
  private slots: { birth: number; life: number }[] = [];
  private _uTime = 0;

  constructor(scene: THREE.Scene) {
    this.geo = new THREE.BufferGeometry();
    const n = MAX_PARTICLES;
    this.geo.setAttribute('aOrigin', new THREE.BufferAttribute(new Float32Array(n * 3), 3));
    this.geo.setAttribute('aVelocity', new THREE.BufferAttribute(new Float32Array(n * 3), 3));
    this.geo.setAttribute('aColor', new THREE.BufferAttribute(new Float32Array(n * 3), 3));
    this.geo.setAttribute('aSize', new THREE.BufferAttribute(new Float32Array(n), 1));
    this.geo.setAttribute('aBirth', new THREE.BufferAttribute(new Float32Array(n), 1));
    this.geo.setAttribute('aLife', new THREE.BufferAttribute(new Float32Array(n), 1));
    this.geo.setAttribute('aType', new THREE.BufferAttribute(new Float32Array(n), 1));
    this.geo.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 0, 0), 2000);
    this.mat = new THREE.ShaderMaterial({
      uniforms: { uTime: { value: 0 } },   // 必须显式声明，否则 this.mat.uniforms.uTime 为 undefined
      vertexShader: VERT,
      fragmentShader: FRAG,
      transparent: true,
      depthWrite: false,
    });
    this.points = new THREE.Points(this.geo, this.mat);
    this.points.frustumCulled = false;
    for (let i = 0; i < n; i++) this.slots.push({ birth: -9999, life: 1 });
    scene.add(this.points);
  }

  /** 发射一批粒子（环形覆盖最旧） */
  emit(list: ParticleSeed[]): void {
    if (list.length === 0) return;
    const attrs = this.geo.attributes;
    for (const seed of list) {
      const i = this.cursor;
      this.cursor = (this.cursor + 1) % MAX_PARTICLES;
      attrs.aOrigin.array.set(seed.origin, i * 3);
      attrs.aVelocity.array.set(seed.velocity, i * 3);
      attrs.aColor.array.set(seed.color, i * 3);
      attrs.aSize.array[i] = seed.size;
      attrs.aBirth.array[i] = this._uTime;
      attrs.aLife.array[i] = seed.life;
      attrs.aType.array[i] = seed.type;
      this.slots[i] = { birth: this._uTime, life: seed.life };
    }
    attrs.aOrigin.needsUpdate = true;
    attrs.aVelocity.needsUpdate = true;
    attrs.aColor.needsUpdate = true;
    attrs.aSize.needsUpdate = true;
    attrs.aBirth.needsUpdate = true;
    attrs.aLife.needsUpdate = true;
    attrs.aType.needsUpdate = true;
  }

  /** 推进仿真时间（外部已按 timeScale 缩放 dt） */
  tick(dt: number): void {
    this._uTime += dt;
    (this.mat.uniforms as unknown as { uTime: { value: number } }).uTime.value = this._uTime;
  }

  clear(): void {
    this._uTime = 0;
    (this.mat.uniforms as unknown as { uTime: { value: number } }).uTime.value = 0;
  }

  /** 释放 GPU 资源并从场景移除（detach 时调用，防跨战斗累积） */
  dispose(): void {
    this.points.parent?.remove(this.points);
    this.geo.dispose();
    this.mat.dispose();
  }

  /** 当前存活粒子数（供 __BATTLEFX__ 断言） */
  get live(): number {
    let n = 0;
    for (const s of this.slots) {
      if (this._uTime - s.birth >= 0 && this._uTime - s.birth < s.life) n++;
    }
    return n;
  }
}
