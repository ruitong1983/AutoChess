/**
 * ♟️ BattleFX — 全屏/条带 overlay 特效
 * K4 全屏像素噪点+暗角 quad、K5 光谱色带 quad。
 * 纯函数部分（段色/噪点参数）独立于 WebGL，可单测。
 */
import * as THREE from 'three';

export interface BeamSegment { color: [number, number, number]; y: number; }

/** 彩虹光谱 N 段（posterize 量化）— 供 K5 shader 使用 */
export function beamSegments(n: number): BeamSegment[] {
  const hues = [0, 60, 120, 180, 240, 300];
  const segs: BeamSegment[] = [];
  for (let i = 0; i < n; i++) {
    const hue = hues[i % hues.length];
    // HSL→RGB 简化：只用红黄绿青蓝紫六色
    const rgb = (() => {
      const h = hue / 360;
      const s = 0.8, l = 0.55;
      const q = l < 0.5 ? l * (1 + s) : l + s - l * s;
      const p = 2 * l - q;
      const f = (t: number) => {
        let tt = ((t % 1) + 1) % 1;
        if (tt < 1 / 6) return p + (q - p) * 6 * tt;
        if (tt < 1 / 2) return q;
        if (tt < 2 / 3) return p + (q - p) * (2 / 3 - tt) * 6;
        return p;
      };
      return [Math.round(f(h + 1 / 3) * 255), Math.round(f(h) * 255), Math.round(f(h - 1 / 3) * 255)];
    })();
    segs.push({ color: rgb as [number, number, number], y: i / n });
  }
  return segs;
}

export interface NoiseParams { active: boolean; strength: number; tint: [number, number, number]; }

/** K4 疲劳噪点参数 */
export function noiseParams(active: boolean, tint: [number, number, number] = [200, 60, 60]): NoiseParams {
  return { active, strength: active ? 0.35 : 0, tint };
}

// ─── quad 工厂（仅在 WebGL 就绪时调用）────────────────────

/**
 * 全屏 overlay quad（K4 噪点+暗角）。
 * 顶点 shader 直接映射 NDC（不经 modelView/projection）→ 2×2 quad 恰铺满全屏。
 * `_renderer` 保留签名（调用方 BattleFxRenderer 传入），仅用于对齐工厂语义。
 */
export function createFullScreenQuad(_renderer: THREE.WebGLRenderer): THREE.Mesh {
  const geo = new THREE.PlaneGeometry(2, 2);
  const uniforms: Record<string, THREE.IUniform> = {
    uTint: { value: new THREE.Color(0xffffff) },
    uStrength: { value: 0 },
    uTime: { value: 0 },
    uW: { value: 1 },
    uH: { value: 1 },
  };
  const mat = new THREE.ShaderMaterial({
    vertexShader: VS,
    fragmentShader: FS_NOISE,
    uniforms,
    transparent: true,
    depthWrite: false,
  });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.frustumCulled = false;
  mesh.renderOrder = 1000;
  return mesh;
}

/** 色带 quad（K5）— 宽为容器宽，高为 1/5 容器高，纵向扫过 */
export function createBeamQuad(): { mesh: THREE.Mesh; uniforms: Record<string, THREE.IUniform> } {
  const geo = new THREE.PlaneGeometry(1, 1);
  const uniforms: Record<string, THREE.IUniform> = {
    uTime: { value: 0 },
    uSegments: { value: 6 },
    uActive: { value: 0 },
    // 真彩虹：6 个色相由 beam() 从 beamSegments() 写入（uColors[6]）
    uColors: { value: Array.from({ length: 6 }, () => new THREE.Vector3()) },
  };
  const mat = new THREE.ShaderMaterial({
    vertexShader: VS_BEAM,
    fragmentShader: FS_BEAM,
    uniforms,
    transparent: true,
    depthWrite: false,
  });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.renderOrder = 999;
  return { mesh, uniforms };
}

// 全屏噪点 quad：NDC 直出（不经 modelView/projection）→ 2×2 quad 恰铺满全屏
const VS = /* glsl */`
  void main() {
    gl_Position = vec4(position.xy, 0.0, 1.0);
  }
`;

// 色带 quad：变换 VS —— position/scale 生效，光束可锚定到具体卡列；
// vUv 传入 FS，色带扫动相对 quad 本身（随 mesh 位置移动）
const VS_BEAM = /* glsl */`
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position.xy, 0.0, 1.0);
  }
`;

const FS_NOISE = /* glsl */`
  precision highp float;
  uniform vec3 uTint;
  uniform float uStrength;
  uniform float uTime;
  uniform float uW; uniform float uH;
  void main() {
    vec2 frag = gl_FragCoord.xy;
    // 哈希噪点（整数坐标 → 稳定像素噪点）
    float h = fract(sin(dot(frag, vec2(12.9898, 78.233))) * 43758.5453);
    vec3 n = uTint * h * uStrength;
    // 像素暗角：距中心距离 → 阶梯变暗（posterize 3 阶）
    vec2 uv = gl_FragCoord.xy / vec2(uW, uH);
    float d = length(uv - 0.5) * 1.6;
    float vg = floor(clamp(d, 0.0, 1.0) * 3.0) / 3.0;
    gl_FragColor = vec4(n - vg * 0.25, uStrength);
  }
`;

const FS_BEAM = /* glsl */`
  precision highp float;
  uniform float uTime;
  uniform float uSegments;
  uniform float uActive;
  uniform vec3 uColors[6];
  varying vec2 vUv;
  void main() {
    if (uActive < 0.5) discard;
    // 纵向扫过：扫动相对 quad 自身（vUv.y 0→1），随 mesh 位置/尺寸移动
    float y = fract(vUv.y - uTime * 1.5);
    // 分带（真彩虹）：按段取 uColors 色相（segs.length ≤ 6；非彩虹用前 3 色）
    int idx = int(floor(y * uSegments)) % 6;
    vec3 c = uColors[idx];
    float band = smoothstep(0.0, 0.05, 1.0 - abs(fract(y * uSegments) - 0.5) * 2.0);
    gl_FragColor = vec4(c * band, 0.5 * band);
  }
`;
