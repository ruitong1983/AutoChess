# Feature: 塔罗牌 3D 抽卡页（Three.js / WebGL）

## 需求契约（Requirement Contract）

- feature: 基于 Three.js/WebGL 的塔罗牌 3D 抽卡网页，4 张卡牌展示 PBR 材质 + 交互特效
- user: end-user
- successCriteria:
  - 页面标题「塔罗牌」顶部居中；4 张卡牌竖直单列、水平居中，卡宽固定 240px、高随原图比例
  - 初始全展示卡背；点击/触屏/键盘 1-4 触发平滑翻面展示正面全套 PBR
  - 鼠标移动时暖色点光源顺滑跟随；卡牌朝鼠标方向轻微倾斜（与翻面动画独立）
  - 正面法线/粗糙度/高度图各司其职；高度图仅做光标附近局部像素凸起位移，不做整体缩放
  - 光照受限避免曝光过曝
  - 全局背景图固定视口、不随滚动；仅纵向滚动、禁横向滚动
  - 「重新洗牌」按钮恢复全部卡背
  - 素材严格读取现存文件；无外网 CDN；仅本地 HTTP 运行
- boundaryConditions:
  - empty: 贴图缺失 → 自动套用引擎默认纹理兜底，页面不崩溃
  - error: 图片加载失败 → onerror 走默认纹理；页面不白屏
  - edgeCases:
    - 快速连续点击同一张卡 → 翻面动画幂等（目标值翻转，不抖动）
    - 触屏设备无 mousemove → 倾斜/光照用最后指针位置，不报错
    - 视口高度不足以显示 4 张 → 纵向滚动，画布随内容流动
    - 键盘 1-4 与翻面状态去重（已在正面则翻回背面）
- impactAreas: ['frontend', 'assets']
- simplestApproach: 独立 tarot.html（Vite 处理入口）+ 本地 three 依赖 + 自写 ShaderMaterial，正交相机做像素级 240px 布局
- rejectScope:
  - 不接入 React 路由 / 不改造现有游戏页面
  - 不新增、修改、压缩、删除任何原图资源
  - 不引入外网 CDN / 不新增后端 API

## 方案契约（Plan Contract）

### 影响范围
- [x] 前端/组件（独立 HTML + three 场景）
- [x] 素材（只读取现存 PBR 贴图，零新增）
- [x] 构建配置（vite 增加 tarot.html 入口）
- [ ] 类型定义 / 引擎层 / 后端 API / 文档（无）

### 素材映射（全部已确认存在）
| 用途 | 路径（实际文件） |
|------|-----------------|
| 牌面 1-4（clean=albedo） | `assets/images/CatFaceIcons/pbr/CatFaceIcon{1,10,25,43}_{albedo,normal,roughness,height}.png` |
| 卡背（全套 PBR） | `assets/images/cards/pbr/Card_back_01_{albedo,normal,roughness,height}.png` |
| 全局背景 | `assets/images/bg/n_151.png` |
| 兜底默认 | 程序生成 1×1 DataTexture（法线(128,128,255) / 粗糙度0.6 / 高度0.5 / 颜色中灰） |

### 实现步骤
| # | 领域 | 标题 | 描述 | 文件 | 依赖 |
|---|------|------|------|------|------|
| 1 | 依赖 | 安装 three + 配置构建入口 | npm i three（已完成）；vite.config build.rollupOptions.input 增加 tarot.html | package.json, vite.config.ts | - |
| 2 | 前端 | 页面骨架 + CSS | 标题「塔罗牌」、固定背景、画布容器、洗牌按钮；仅纵滚/禁横滚；Apple HIG 玻璃按钮 | tarot.html | 1 |
| 3 | 前端 | 素材加载器 | loadTex(url, fallback)：onerror 生成默认 DataTexture；sRGB/线性纹理区分；加缓存破坏参数 | tarot.html | 2 |
| 4 | 前端 | 3D 场景与布局 | 正交相机 + 世界单位=CSS px；4 卡 mesh（宽240、高随比例）；resize 像素比处理；列居中 | tarot.html | 2,3 |
| 5 | 前端 | 自写 ShaderMaterial | albedo/normal/roughness/height 采样；光标局部高度位移；暖色点光跟随 + 环境光；Blinn-Phong 高光(粗糙度)；ACES tonemap + gamma；防过曝 | tarot.html | 4 |
| 6 | 前端 | 交互 | 指针翻面(双面材质数组前/背)；键盘 1-4；鼠标→光照位置+倾斜(与翻面Y独立叠加)；洗牌复位；rAF 平滑 | tarot.html | 5 |

### 验证方案
| 类型 | 描述 | 命令 |
|------|------|------|
| build | vite 打包 tarot.html，验证 three 模块解析 | npm run build |
| typecheck | TS 全量（页面为 JS 不影响） | npm run typecheck |
| manual | 浏览器打开 /tarot.html：翻面/光照跟随/倾斜/高度位移/键盘/洗牌/背景固定/无横滚/Console 无错 | - |
| e2e | 跳过：独立纯视觉页面，无业务断言价值 | 注明原因 |

### 风险点
| 风险 | 缓解 |
|------|------|
| three 0.185 API 变更（colorSpace 等） | 用 LinearSRGB 手动纹理 + 自写 gamma，不依赖内置 colorSpace 对 ShaderMaterial 的自动转换 |
| 法线贴图 Y 符号与物体空间不一致 | 着色器 N=(nx,−ny,nz)，实现后目检，反了就翻转 |
| Vite 对根目录 tarot.html 的模块转换 | 加入 build input 验证打包；dev 下 curl 确认 200 |
| 浏览器缓存旧贴图 | 加载 URL 加 `?v=` 缓存破坏 |
| 触屏设备 | 指针事件统一处理；无 mousemove 时用最后位置 |

## 验证契约（Verification Contract）

| 项 | 结果 | 说明 |
|----|------|------|
| typecheck | ✅ 通过 | tsc --noEmit 无错误 |
| build | ✅ 通过 | dist/client/tarot.html + assets/tarot-*.js (514KB 含 three) |
| e2e（playwright 无头） | ✅ 通过 | 4 卡渲染/初始背面/悬停+光源/点击翻面/键盘2/洗牌复位/Console 零错误 |
| manual（截图） | ✅ 画面有内容 | 1280×900 截图 avg RGB 暖色 + 高方差，非空白 |
| 着色器编译 | ✅ 无报错 | Console 无 shader error 即编译通过 |
| 画布透明化 | ✅ 中央透出背景 | 修复：WebGL 默认不透明黑清屏遮挡固定背景；改 alpha:true + setClearColor(0,0,0,0)。中央列像素平均 RGB 185/141/81 |
| THREE.Clock 弃用 | ✅ 已换 Timer | three r185 弃用 Clock，改 THREE.Timer（update + getDelta） |
| v4 卡背 uniform 同步 | ✅ 无头实测 | 悬停背面卡：backHover=1、UV 镜像（0.79↔0.21）、uFlip ±1；`verify-tarot-fixes.mjs` |
| v4 过曝克制 | ✅ 无头实测 | 悬停正面卡，卡片区域过亮(>235)占比 0.00% |
| v4 降级路径 | ✅ 无头实测 | `?fallback` 走 MeshStandardMaterial，4 卡渲染、Console 零错误 |

## 审查契约（Review Contract）

### 需求对照
| 需求点 | 状态 |
|--------|------|
| 标题「塔罗牌」顶部居中 | ✅ |
| 4 卡竖直单列水平居中，卡宽 240px | ✅ 正交相机像素级 |
| 初始全背面，点击/触屏/键盘 1-4 翻面 | ✅ 无头实测 |
| 暖色点光源顺滑跟随鼠标 | ✅ lightCur 阻尼跟随 |
| 卡牌朝鼠标轻微倾斜，与翻面独立 | ✅ group(倾斜)+mesh(翻面) 双层 |
| 法线/粗糙度/高度各司其职 | ✅ ShaderMaterial |
| 高度图仅光标附近局部凸起位移 | ✅ 高斯衰减 UV 位移 |
| 光照防过曝 | ✅ ACES tonemap |
| 背景固定视口、仅纵滚禁横滚 | ✅ background:fixed + overflow-x:hidden |
| 重新洗牌按钮 | ✅ |
| 素材缺失兜底默认纹理 | ✅ FALLBACK DataTexture |
| 无 CDN / 仅本地 HTTP | ✅ 本地 three + Vite |
| 零新增/修改原图 | ✅ 只读现存贴图 |

### 待办/说明
- [x] v4 光影与卡背修复：正/背面 uniform 同步（初始全卡背时光源/位移在可见卡背上生效）；固定补充光让法线凹凸整卡可见；背面位移 `uFlip=-1` 反向 + UV 水平镜像；uHeightScale 8→10。实测卡片区域过亮占比 0%（克制），无过曝
- [ ] 如需加入构建产物之外的 npm script（如 dev 直接开 tarot），可后续加
- docs 同步：不涉及游戏机制/数值/API，无需改 docs/design.md（独立展示页）

readyToCommit: ✅
