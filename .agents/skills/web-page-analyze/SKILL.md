---
name: web-page-analyze
description: Fetch a web page URL via multi-strategy fallback, extract meaningful content, and produce a structured analysis (summary, key points, structure, claims, quality assessment). Use when user shares a URL and asks for analysis, summary, review, or discussion of a web page/article; also triggers on "分析这个页面", "看看这篇文章", "review this link".
---

# Web Page Analyze

## 执行流程

### Phase 1：多策略获取内容

尝试以下策略，按优先级顺序，任一成功即跳到 Phase 2：

---

**策略 A：WebFetch（主方案）**

```tool
WebFetch(url="<URL>", prompt="提取这篇文章的完整内容，包括标题、作者、所有段落文字、图片说明、关键数据、结论等所有信息。请尽可能完整地还原文章内容。")
```

- 适用于大多数公开网页
- 如果返回内容完整 → 跳到 Phase 2
- ⚠️ 已知被拦截：`mp.weixin.qq.com`、`zhuanlan.zhihu.com`、需登录页面 → 直接走策略 B

---

**策略 B：本地 curl 抓取（WebFetch 被拦截 / 域名不可达时）**

根据页面类型选择分支：

**B-wechat — 微信文章（mp.weixin.qq.com）：**

不用试 B1/B2，微信 HTML 正文被 JS 动态渲染，grep 和 sed 都难以稳定提取。
直接用 curl 下载完整 HTML，用 Node.js 精准解析：

```bash
# 1. 下载
curl -sL "<URL>" -H "User-Agent: Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36" -o ".claude/temp_page.html"
```

```bash
# 2. 写解析脚本
```
> 用 Write 工具创建文件 `.claude/temp_parse.mjs`，内容见下方模板。
> 用 Write 而非 shell heredoc 避免 Windows 引号转义问题。
```

**Node.js 解析模板（.claude/temp_parse.mjs）：**

```js
import { readFileSync, unlinkSync } from 'fs';
const html = readFileSync('.claude/temp_page.html', 'utf-8');

let m;

// 元信息
m = html.match(/<meta property="og:title" content="([^"]+)"/);
if (m) console.log('标题:', m[1]);

m = html.match(/<meta property="og:description" content="([^"]+)"/);
if (m) console.log('描述:', m[1]);

m = html.match(/id="js_author_name"[^>]*>([^<]+)</);
if (m) console.log('作者:', m[1].trim());

m = html.match(/<em[^>]*(?:id="post-date"|class="rich_media_meta_text")[^>]*>([^<]+)</);
if (m) console.log('发布时间:', m[1].trim());

// 正文容器提取（按优先级尝试多个 ID/Class）
const patterns = [
  /id="js_content"[^>]*>([\s\S]*?)<\/div>\s*<(?:script|div)/,
  /id="rich_media_content"[^>]*>([\s\S]*?)<\/div>\s*<(?:script|div)/,
  /<div class="rich_media_content[^"]*"[^>]*>([\s\S]*?)<\/div>\s*<(?:script|div)/,
  /id="article"[^>]*>([\s\S]*?)<\/div>\s*<(?:script|div)/,
  /id="content"[^>]*>([\s\S]*?)<\/div>\s*<(?:script|div)/,
  /id="post-content"[^>]*>([\s\S]*?)<\/div>\s*<(?:script|div)/,
  /id="article-content"[^>]*>([\s\S]*?)<\/div>\s*<(?:script|div)/,
  /id="main-content"[^>]*>([\s\S]*?)<\/div>\s*<(?:script|div)/,
];

const tags = [
  '<br\\s*/?>', '<p[^>]*>', '</p>', '<section[^>]*>', '</section>',
  '<div[^>]*>', '</div>', '<span[^>]*>', '</span>',
  '<h[1-6][^>]*>', '</h[1-6]>', '<li[^>]*>', '</li>',
  '<ul[^>]*>', '</ul>', '<ol[^>]*>', '</ol>',
  '<strong[^>]*>', '</strong>', '<blockquote[^>]*>', '</blockquote>',
];

function clean(txt) {
  for (const tag of tags) txt = txt.replace(new RegExp(tag, 'gi'), '\n');
  txt = txt.replace(/<[^>]+>/g, '');
  txt = txt.replace(/&nbsp;/g, ' ');
  txt = txt.replace(/&amp;/g, '&');
  txt = txt.replace(/&lt;/g, '<');
  txt = txt.replace(/&gt;/g, '>');
  txt = txt.replace(/&quot;/g, '"');
  txt = txt.replace(/&#39;/g, "'");
  txt = txt.replace(/&#34;/g, '"');
  txt = txt.replace(/&#13;/g, '\n');
  txt = txt.replace(/\n\s*\n/g, '\n\n');
  txt = txt.replace(/[ \t]+/g, ' ');
  txt = txt.replace(/\n{3,}/g, '\n\n');
  return txt.trim();
}

let found = false;
for (const re of patterns) {
  m = html.match(re);
  if (m) {
    console.log('\n=== 正文 ===');
    console.log(clean(m[1]));
    found = true;
    break;
  }
}

if (!found) console.log('CONTENT_NOT_FOUND');
console.log(`\n=== 页面大小: ${html.length} bytes ===`);

// 清理
try { unlinkSync('.claude/temp_page.html'); } catch(e) {}
try { unlinkSync('.claude/temp_parse.mjs'); } catch(e) {}
```

```bash
# 3. 运行
node .claude/temp_parse.mjs
```

**B-generic — 普通页面（非微信）：**

**B1 — 快速尝试（简单 HTML strip）：**

```
! curl -sL "<URL>" -H "User-Agent: Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36" | sed 's/<[^>]*>//g' | sed '/^$/d' | head -300
```

适用于正文直接在 HTML body 中的页面。
如果输出被大量 JS/CSS 淹没 → 走 B-generic Node.js（见下方）。

**B-generic Node.js 精确提取（B1 失败时）：**

如果 B1 输出混乱，用写文件 + Node.js 的方式，用正则或 cheerio 解析：

```bash
# 下载
! curl -sL "<URL>" -H "User-Agent: ..." -o ".claude/temp_page.html"
```

```
Write `.claude/temp_parse.mjs`，用类似 B-wechat 的模板，调整 patterns 数组为目标网站的内容容器。
```

```bash
# 运行
! node .claude/temp_parse.mjs
```

---

**策略 C：CAPTCHA / 反爬处理**

如果 curl 输出包含以下特征，说明页面触发了反爬验证：
- `captcha`, `verify`, `secitptpage`, `TCaptcha`
- 状态码 403/429/503
- HTML 中含有 `请完成安全验证`、`完成验证`

处理方式（按顺序尝试）：

```
# C1 — 移动端 User-Agent（最常见有效）
! curl -sL "<URL>" -H "User-Agent: Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15" -o ".claude/temp_page.html"

# C2 — 加 Cookie（从浏览器复制）
! curl -sL "<URL>" -H "User-Agent: ..." -H "Cookie: <从浏览器复制的Cookie>" -o ".claude/temp_page.html"

# C3 — 告诉用户手动粘贴
```

收到输出后 → 用 B-generic Node.js 或 B-wechat 模板解析。

---

**策略 D：搜索引擎检索备用来源**

如果以上都失败，搜索文章标题/URL 片段：

```tool
WebSearch(query="<文章特征词/URL片段> 文章")
```

看看是否有转载/快照（知乎、博客园、CSDN、掘金等）。如有可用的 → 抓取 → Phase 2。

---

**策略 E：请求用户粘贴内容**

如果全部失败，坦诚告知无法获取，请用户粘贴文章内容或关键段落。

---

### Phase 2：结构化分析

获取到内容后，按以下维度输出分析报告：

#### 1. 元信息
- **标题：**
- **作者/来源：**
- **发布时间：**
- **文章类型：** （技术/资讯/观点/教程/产品/商业分析/…）

#### 2. 核心摘要
用 3-5 句话概括文章核心内容，让读者不读原文也能理解大意。

#### 3. 关键要点
以列表形式提取文章的核心观点、论据、数据：
- 每个要点独立一行
- 数据/统计加粗标注
- 标注要点在原文中的大致位置

#### 4. 文章结构分析
描述作者的行文结构：

| 段落/章节 | 内容概要 | 作用 |
|-----------|---------|------|
| 引入段 | … | 背景/问题 |
| 主体 1 | … | 核心论证 |
| 主体 2 | … | 案例分析 |
| 结论段 | … | 总结/行动号召 |

#### 5. 关键数据与引用
- 列出文中所有重要数据、统计、引用来源
- 标注是否有可验证的来源链接（✅ 可验证 / ⚠️ 来源不明 / 🔗 有链接）

#### 6. 亮点与不足
| 维度 | 评价 |
|------|------|
| 论点清晰度 | ★~★★★★★ |
| 论据充分性 | ★~★★★★★ |
| 数据可信度 | ★~★★★★★ |
| 逻辑连贯性 | ★~★★★★★ |
| 可操作性 | ★~★★★★★ |

- **亮点：** 文章做得好的地方
- **不足/疑点：** 逻辑漏洞、数据存疑、遗漏的关键信息

#### 7. 延伸思考
- 这篇文章对读者的价值是什么？
- 有哪些值得进一步探究的问题？
- 与相关领域的其他观点有何对比？

---

### Phase 3：交互式追问（可选）

分析完成后，主动提供 2-3 个可深入的方向：

> 想进一步了解哪些方面？
> 1. [方向 A 的示例问题]
> 2. [方向 B 的示例问题]
> 3. [方向 C 的示例问题]

---

## 特化场景处理

### 微信文章（mp.weixin.qq.com）

- WebFetch 和 B1/B2 基本不可用，**默认路径：直接走 B-wechat Node.js 方案**
- 如果 curl 触发 CAPTCHA → 走策略 C
- 最终兜底：引导粘贴文字

### 知乎文章（zhuanlan.zhihu.com）

- WebFetch 经常被拦截
- 同样建议走 B-wechat 的 Node.js 方案（patterns 中加知乎的容器）
- 或尝试 WebSearch 找转载

### 需要登录的页面

- 告知用户该页面需要登录，无法直接抓取
- 建议粘贴关键内容

### PDF 文件

- 使用 `Read(file_path)` 读取本地 PDF，或 `WebFetch` 获取在线 PDF（支持 pages 参数）
- 分析报告同上

### 视频页面

- 提取页面描述文字 + 评论区要点
- 标注"此为页面摘要，非完整视频内容"

---

## 注意事项

- **不做未请求的深度调研：** 分析单篇文章就分析这篇文章，不要自动扩散到全网络调研（那是 `deep-research` 的事）
- **使用 Write 而非 shell heredoc 写脚本：** Windows 环境下，shell heredoc 的内联脚本容易因引号/编码问题失败（exit code 49）。**一律先用 Write 工具创建 `.mjs` 文件，再 `node` 执行。** 脚本末尾 `unlinkSync` 自清理。
- **优先用 Node.js 而非 Python：** 本项目的开发环境 Node.js 一定可用，Python 可能指向 Windows Store shim 导致异常
- **清理临时文件：** Node.js 脚本末尾用 `unlinkSync` 删除 `.claude/temp_page.html` 和 `.claude/temp_parse.mjs`
- **如实报告失败：** 如果内容获取不完整（只拿到部分文字、缺少图表数据），明确标注"内容可能不完整"
- **来源标注：** 每个分析报告末尾附带原文 URL
- **中文优先：** 输入中文 URL 时，分析报告用中文输出；输入英文 URL 默认中文报告，除非用户要求英文
- **不做内容审核之外的审查：** 分析文章的逻辑和论据，不是审查其"合规性"
