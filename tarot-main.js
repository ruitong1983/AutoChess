// tarot-main.js — 塔罗牌 3D 抽卡页主逻辑（独立模块文件，Vite 处理）
import * as THREE from 'three';

/* ============================================================
 * 素材配置 —— 全部读取项目现存文件，缺失自动兜底
 * 注：需求文档的 "clean" 即项目管线输出的 _albedo 贴图
 * ============================================================ */
const VER = 'v4';
const P = (dir, stem, kind) => `/assets/images/${dir}/${stem}_${kind}.png?v=${VER}`;

/* 素材配置 —— 4 张塔罗牌正面取自 bg/pbr（需求文档：clean 即管线输出的 _albedo）
 * 每张卡配套 albedo/normal/roughness/height 四类 PBR 贴图，全部为项目现存文件 */
const FRONTS = [
  { title:'Ⅰ 命运', stem:'n_002' },
  { title:'Ⅱ 智慧', stem:'n_051' },
  { title:'Ⅲ 力量', stem:'n_104' },
  { title:'Ⅳ 星愿', stem:'n_151' },
];
const BACK_STEM = 'Card_back_01';
const DIR_FRONT = 'bg/pbr';
const DIR_CARD  = 'cards/pbr';

function texSet(dir, stem){
  return {
    clean:     P(dir, stem, 'albedo'),
    normal:    P(dir, stem, 'normal'),
    roughness: P(dir, stem, 'roughness'),
    height:    P(dir, stem, 'height'),
  };
}

/* ---------- 兜底纹理（贴图缺失/加载失败时自动套用） ---------- */
function fallbackTex(r, g, b){
  const t = new THREE.DataTexture(new Uint8Array([r,g,b,255]), 1, 1);
  t.needsUpdate = true;
  return t;
}
const FALLBACK = {
  clean:     () => fallbackTex(188,180,190),   // 中灰
  normal:    () => fallbackTex(128,128,255),   // 平坦法线
  roughness: () => fallbackTex(153,153,153),   // ≈0.6
  height:    () => fallbackTex(128,128,128),   // 0.5 → 无位移
};

function loadMap(url, kind){
  return new Promise((res)=>{
    new THREE.TextureLoader().load(
      url,
      (t)=>{ t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping; res(t); },
      undefined,
      ()=>{ res(FALLBACK[kind]()); }          // onerror → 默认纹理兜底
    );
  });
}

/* ============================================================
 * 着色器 —— 自写 PBR：albedo/法线/粗糙度/高度 + 光标局部高度位移
 *           + 暖色点光跟随 + Blinn-Phong + ACES 防过曝
 * ============================================================ */
const VERT = /* glsl */`
  precision highp float;
  uniform sampler2D uHeight;      // 高度图：真实顶点位移
  uniform vec2  uMouseUV;         // 光标在卡面 UV 空间位置
  uniform float uHover;           // 0/1 是否悬停
  uniform float uHeightScale;     // 位移强度（世界像素）
  uniform float uFlip;            // 正面 +1 / 背面 -1（背面 mesh 绕 Y 旋转 PI，需反向才朝相机凸起）
  varying vec2 vUv;
  varying vec3 vWorldPos;
  varying vec3 vN0;
  varying vec3 vN1;
  varying vec3 vN2;
  void main(){
    vUv = uv;
    // 高度图：光标附近局部真实顶点位移（高斯衰减），非整卡缩放
    float h = texture2D(uHeight, uv).r;
    vec2 dv = uv - uMouseUV;
    float g = exp(-dot(dv, dv) * 160.0);
    vec3 pos = position;
    pos.z += (h - 0.5) * uHeightScale * g * uHover * uFlip;
    vec4 wp = modelMatrix * vec4(pos, 1.0);
    vWorldPos = wp.xyz;
    mat3 nm = mat3(normalMatrix);
    vN0 = nm[0]; vN1 = nm[1]; vN2 = nm[2];
    gl_Position = projectionMatrix * viewMatrix * wp;
  }
`;

const FRAG = /* glsl */`
  precision highp float;
  precision highp sampler2D;   // 必须显式声明，否则部分 GPU/ANGLE 驱动编译失败
  uniform sampler2D uClean;
  uniform sampler2D uNormal;
  uniform sampler2D uRough;
  uniform vec3  uLightPos;
  uniform vec3  uLightColor;
  varying vec2 vUv;
  varying vec3 vWorldPos;
  varying vec3 vN0;
  varying vec3 vN1;
  varying vec3 vN2;

  vec3 aces(vec3 x){
    return clamp((x*(2.51*x+0.03))/(x*(2.43*x+0.59)+0.14), 0.0, 1.0);
  }

  void main(){
    // 采样（clean 手动 sRGB→线性；法线 G 翻转到物体空间 Y 朝上）
    vec3 alb = pow(texture2D(uClean, vUv).rgb, vec3(2.2));
    vec3 nm  = texture2D(uNormal, vUv).xyz * 2.0 - 1.0;
    vec3 N   = normalize(vec3(nm.x, -nm.y, nm.z));
    // 粗糙度：整体偏哑光（下限 0.5），保留区域光泽差异
    float rough = mix(0.5, 1.0, clamp(texture2D(uRough, vUv).r, 0.0, 1.0));

    // 光照（世界空间）
    vec3 Nw = normalize(mat3(vN0, vN1, vN2) * N);
    vec3 V  = normalize(vec3(0.0, 0.0, 12.0) - vWorldPos);
    vec3 L  = normalize(uLightPos - vWorldPos);
    float diff = max(dot(Nw, L), 0.0);
    vec3 Hv = normalize(L + V);
    float spec = pow(max(dot(Nw, Hv), 0.0), mix(12.0, 120.0, 1.0 - rough)) * (1.0 - rough);
    float dist = length(uLightPos - vWorldPos);
    float att = 1.0 / (1.0 + dist*dist / 320000.0);

    // 固定补充光（左上 30°）：让法线细节凹凸的明暗变化整卡可见，强度克制
    vec3 Lfill = normalize(vec3(0.5, 0.8, 1.0));
    float diffFill = max(dot(Nw, Lfill), 0.0);

    // 亮度克制：环境光充足（未悬停也清晰），diffuse+补充光+spec 合计上限防泛白
    vec3 color = alb * (0.40 + diff * att * 0.50 + diffFill * 0.22)
               + uLightColor * spec * att * 0.5;
    color = aces(color);                 // 防过曝
    color = pow(color, vec3(1.0/2.2));   // gamma 输出
    gl_FragColor = vec4(color, 1.0);
  }
`;

function makeMat(tex){
  return new THREE.ShaderMaterial({
    uniforms: {
      uClean:      { value: tex.clean },
      uNormal:     { value: tex.normal },
      uRough:      { value: tex.roughness },
      uHeight:     { value: tex.height },
      uLightPos:   { value: new THREE.Vector3(0, 0, 6) },
      uLightColor: { value: new THREE.Vector3(1.0, 0.84, 0.62) },
      uMouseUV:    { value: new THREE.Vector2(-1, -1) },
      uHover:      { value: 0 },
      uFlip:       { value: 1 },        // 正面 +1；背面绕 Y 旋转 PI 后置 -1（凸起朝相机）
      uHeightScale:{ value: 10 },       // 真实顶点位移强度（世界像素，局部高斯衰减）
    },
    vertexShader: VERT,
    fragmentShader: FRAG,
  });
}

/* ============================================================
 * 场景 / 相机 / 布局（正交相机：世界单位 = CSS px，240px 定宽）
 * ============================================================ */
const canvas = document.getElementById('cardCanvas');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.setClearColor(0x000000, 0);   // 透明清屏：让固定背景图透出，避免画布黑色遮挡

/* 着色器错误捕获 + 自动降级：
 * three 的 shader 编译错误走 console.error / onShaderError，不触发 window.onerror，
 * 因此真实 GPU 上失败时页面会静默无卡。这里捕获并降级为 MeshStandardMaterial。 */
let shaderBroken = false;
let fellBack = false;
let fallbackDirLight = null;
const FORCE_FALLBACK = typeof location !== 'undefined' && new URLSearchParams(location.search).has('fallback');

if (renderer.debug && renderer.debug.onShaderError !== undefined){
  renderer.debug.onShaderError = (gl, program) => {
    shaderBroken = true;
    let log = '';
    try { log = gl.getProgramInfoLog(program) || ''; } catch (e) {}
    window.showTarotError('GPU 着色器错误 → 已切换标准材质降级渲染\n' + log.slice(0, 400));
  };
}
const _origConsoleError = console.error.bind(console);
console.error = (...args) => {
  _origConsoleError(...args);
  const s = args.map(a => (typeof a === 'string') ? a : (a instanceof Error ? a.message : String(a))).join(' ');
  if (/shader|program|link/i.test(s)) window.showTarotError('Shader 日志: ' + s.slice(0, 300));
};

function fallbackToStandard(){
  if (fellBack) return;
  fellBack = true;
  console.warn('[tarot] 自定义着色器不可用，降级为 MeshStandardMaterial');
  scene.add(new THREE.AmbientLight(0xffffff, 0.55));
  const dir = new THREE.DirectionalLight(0xffd9a0, 1.7);
  dir.position.set(0, 0, 300);
  fallbackDirLight = dir;
  scene.add(dir);
  for (const c of cards){
    const f = new THREE.MeshStandardMaterial({
      map: c.frontTex.clean, normalMap: c.frontTex.normal, roughnessMap: c.frontTex.roughness,
      metalness: 0, roughness: 0.62, side: THREE.FrontSide,
    });
    const b = new THREE.MeshStandardMaterial({
      map: c.backTex.clean, normalMap: c.backTex.normal, roughnessMap: c.backTex.roughness,
      metalness: 0, roughness: 0.62, side: THREE.FrontSide,
    });
    c.mesh.material = f;                 // 正面 mesh
    c.backMesh.material = b;             // 背面 mesh（rotation.y=PI 朝 -z）
  }
  window.__tarotFallback = true;
}

const scene = new THREE.Scene();
const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.1, 100);
camera.position.set(0, 0, 12);

const CARD_W = 240;                 // 固定卡宽（CSS px = 世界单位，需求固定 240px）
let CARD_H = 336;                   // 高度跟随原图比例（500×700 → 1.4:1 → 240×336），init 内按实际贴图自适应
const GAP = 64;
const SIDE = 92;
const PAD = 26;
let CARD_YS = [600, 200, -200, -600];   // init 内按 CARD_H 重算

/* ============================================================
 * 卡牌构建：外层 group(倾斜) → 内层 flip(翻面) → 正/背两个 mesh
 * 注意：PlaneGeometry + 材质数组 [front, back] 在 three.js 中只有
 * material[0] 生效、背面材质永不渲染（Plane 无默认 group），
 * 会导致翻面后整个卡牌被 FrontSide 剔除而消失。
 * 正确做法：正面 mesh 朝 +z + 背面 mesh 朝 -z 背靠背，双 FrontSide。
 * ============================================================ */
async function buildCard(frontTex, backTex, yPos){
  // 细分几何体：高度图做「真实顶点位移」需要足够顶点密度（每格约 5px）
  const segX = Math.max(8, Math.round(CARD_W / 5));
  const segY = Math.max(8, Math.round(CARD_H / 5));
  const geo = new THREE.PlaneGeometry(1, 1, segX, segY);
  const front = makeMat(frontTex); front.side = THREE.FrontSide; front.uniforms.uFlip.value =  1;
  const back  = makeMat(backTex);  back.side  = THREE.FrontSide; back.uniforms.uFlip.value  = -1;

  const frontMesh = new THREE.Mesh(geo, front);
  frontMesh.scale.set(CARD_W, CARD_H, 1);
  frontMesh.position.z = 0.5;           // 微偏移避免 z-fighting

  const backMesh = new THREE.Mesh(geo, back);
  backMesh.scale.set(CARD_W, CARD_H, 1);
  backMesh.rotation.y = Math.PI;        // 背面朝 -z
  backMesh.position.z = -0.5;

  const flip = new THREE.Group();       // 翻面轴在卡中心
  flip.add(frontMesh, backMesh);
  flip.rotation.y = Math.PI;            // 初始展示背面

  const group = new THREE.Group();
  group.position.set(0, yPos, 0);
  group.add(flip);
  scene.add(group);

  return { group, flip, mesh: frontMesh, backMesh, front, back, frontTex, backTex, state:{ flipY: Math.PI, target: Math.PI, tiltX:0, tiltY:0 } };
}

/* ============================================================
 * 素材加载 + 卡牌实例化
 * ============================================================ */
const lightCur = new THREE.Vector3(0, 0, 6);
const lightTarget = new THREE.Vector3(0, 0, 6);

let cards = [];
let W = 0, H = 0;

async function init(){
  const backTex = {};
  for (const k of ['clean','normal','roughness','height'])
    backTex[k] = await loadMap(texSet(DIR_CARD, BACK_STEM)[k], k);

  // 先加载全部正面贴图组，取第一张 albedo 的原始尺寸计算高宽比（需求：高度跟随原图比例自适应）
  const frontTexs = [];
  for (let i = 0; i < FRONTS.length; i++){
    const ft = {};
    for (const k of ['clean','normal','roughness','height'])
      ft[k] = await loadMap(texSet(DIR_FRONT, FRONTS[i].stem)[k], k);
    frontTexs.push(ft);
  }

  const img = frontTexs[0].clean.image;
  const iw = img ? (img.naturalWidth || img.width) : 0;
  const ih = img ? (img.naturalHeight || img.height) : 0;
  if (iw > 0 && ih > 0){
    CARD_H = Math.round(CARD_W * ih / iw);   // 需求：高度跟随原图比例自适应（500×700 → 240×336）
  }
  const step = CARD_H + GAP;
  CARD_YS = [step * 1.5, step * 0.5, -step * 0.5, -step * 1.5];

  for (let i = 0; i < frontTexs.length; i++)
    cards.push(await buildCard(frontTexs[i], backTex, CARD_YS[i]));

  layout();
  requestAnimationFrame(animate);
}

function layout(){
  const w = CARD_W + SIDE * 2;
  const h = CARD_H * 4 + GAP * 3 + PAD * 2;   // 高度随内容，超出视口则纵向滚动
  W = w; H = h;
  renderer.setSize(w, h, false);
  canvas.style.width = w + 'px';
  canvas.style.height = h + 'px';
  camera.left = -w/2; camera.right = w/2;
  camera.top = h/2; camera.bottom = -h/2;
  camera.updateProjectionMatrix();
}

/* ---------- 鼠标 / 指针 ---------- */
let cursorWorld = { x: 0, y: 0 };   // 世界坐标（画布内）
let hoverIndex = -1;

function toWorld(e){
  const r = canvas.getBoundingClientRect();
  const cx = e.clientX - r.left;
  const cy = e.clientY - r.top;
  return { x: cx - W/2, y: -(cy - H/2) };
}

canvas.addEventListener('pointermove', (e)=>{
  cursorWorld = toWorld(e);
});
canvas.addEventListener('pointerleave', ()=>{
  hoverIndex = -1;
  cursorWorld = { x: 0, y: 0 };
});
canvas.addEventListener('pointerdown', (e)=>{
  const p = toWorld(e);
  for (let i = 0; i < cards.length; i++){
    const cy = CARD_YS[i];
    if (Math.abs(p.x) <= CARD_W/2 && p.y >= cy - CARD_H/2 && p.y <= cy + CARD_H/2){
      toggleCard(i); break;
    }
  }
});

function toggleCard(i){
  const c = cards[i];
  c.state.target = c.state.target === Math.PI ? 0 : Math.PI;
}

/* ---------- 键盘 1-4 ---------- */
window.addEventListener('keydown', (e)=>{
  const n = parseInt(e.key, 10);
  if (n >= 1 && n <= 4) toggleCard(n - 1);
});

/* ---------- 重新洗牌 ---------- */
document.getElementById('reshuffle').addEventListener('click', ()=>{
  cards.forEach(c => { c.state.target = Math.PI; });
});

/* ---------- 动画主循环 ---------- */
const timer = new THREE.Timer();
function animate(){
  requestAnimationFrame(animate);
  if (FORCE_FALLBACK || shaderBroken) fallbackToStandard();
  timer.update();
  const dt = Math.min(timer.getDelta(), 0.05);
  const damp = 1 - Math.exp(-8 * dt);          // 平滑系数

  // 光源顺滑跟随鼠标
  lightCur.x += (lightTarget.x - lightCur.x) * damp;
  lightCur.y += (lightTarget.y - lightCur.y) * damp;
  lightCur.z += (lightTarget.z - lightCur.z) * damp;

  // 逐卡更新
  hoverIndex = -1;
  for (let i = 0; i < cards.length; i++){
    const c = cards[i];
    const s = c.state;
    const cy = CARD_YS[i];

    // 悬停判定（含光源跟随）
    const onCard = Math.abs(cursorWorld.x) <= CARD_W/2 && cursorWorld.y >= cy - CARD_H/2 && cursorWorld.y <= cy + CARD_H/2;
    if (onCard) hoverIndex = i;

    // 倾斜目标：朝鼠标方向，强度随与卡中心距离高斯衰减
    const dx = cursorWorld.x - 0;
    const dy = cursorWorld.y - cy;
    const d = Math.sqrt(dx*dx + dy*dy);
    const inten = Math.exp(-(d*d) / (240*240));
    const tX = THREE.MathUtils.clamp(-dy * 0.0006, -0.12, 0.12) * inten;
    const tY = THREE.MathUtils.clamp( dx * 0.0006, -0.12, 0.12) * inten;
    s.tiltX += (tX - s.tiltX) * damp;
    s.tiltY += (tY - s.tiltY) * damp;

    // 翻面（与倾斜独立）
    s.flipY += (s.target - s.flipY) * damp;

    c.group.rotation.x = s.tiltX;
    c.group.rotation.y = s.tiltY;
    c.flip.rotation.y = s.flipY;

    // 材质 uniform：正/背面同步跟随光源；悬停卡做局部高度位移（背面绕 Y 旋转，UV 水平镜像）
    if (onCard){
      const u = (cursorWorld.x + CARD_W/2) / CARD_W;
      const v = (cy + CARD_H/2 - cursorWorld.y) / CARD_H;
      for (const m of [c.front, c.back]){
        m.uniforms.uLightPos.value.copy(lightCur);
        m.uniforms.uHover.value = 1;
        m.uniforms.uMouseUV.value.set(m === c.back ? 1 - u : u, v);
      }
    } else {
      for (const m of [c.front, c.back]){
        m.uniforms.uLightPos.value.copy(lightCur);
        m.uniforms.uHover.value = 0;
      }
    }
  }

  // 光源目标 = 光标世界位置（卡面略前方）
  lightTarget.set(cursorWorld.x, cursorWorld.y, 6);
  if (fellBack && fallbackDirLight) fallbackDirLight.position.set(lightCur.x, lightCur.y, 300);

  renderer.render(scene, camera);
}

window.addEventListener('resize', layout);
try { init(); } catch (err) { window.showTarotError('初始化失败: ' + (err && err.message ? err.message : String(err))); }

/* 调试钩子：供自动化验证读取渲染状态（不影响正常使用） */
window.__TAROT__ = {
  count: () => cards.length,
  size: () => ({ w: W, h: H }),
  cardState: () => cards.map(c => ({ flip: c.state.flipY, target: c.state.target })),
  hover: () => hoverIndex,
  light: () => ({ x: lightCur.x, y: lightCur.y, z: lightCur.z }),
  uniforms: () => cards.map(c => ({
    hover: c.front.uniforms.uHover.value,
    mouseUV: [c.front.uniforms.uMouseUV.value.x, c.front.uniforms.uMouseUV.value.y],
    heightScale: c.front.uniforms.uHeightScale.value,
    roughOn: !!c.front.uniforms.uRough.value.image,
    backHover: c.back.uniforms.uHover.value,
    backMouseUV: [c.back.uniforms.uMouseUV.value.x, c.back.uniforms.uMouseUV.value.y],
    backFlip: c.back.uniforms.uFlip.value,
    frontFlip: c.front.uniforms.uFlip.value,
  })),
};

/* 模块执行完成的标记：由页面内置经典脚本的兜底定时器检测 */
window.__tarotModuleLoaded = true;
