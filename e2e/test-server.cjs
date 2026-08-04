/**
 * AutoChess E2E 云端测试辅助 — 极简静态 + /api 代理服务器
 *
 * 用途：在阿里云服务器上以隔离端口 serve 生产构建 dist/client，
 *      并把 /api 请求代理到隔离后端（独立 e2e.db），模拟线上 nginx 行为。
 *      从而「不污染生产库」地跑完整 E2E 套件验证生产构建。
 *
 * 用法：node e2e/test-server.cjs <distRoot> <apiTargetPort> <listenPort>
 *   node e2e/test-server.cjs dist/client 3101 3100
 */
const http = require('http');
const fs = require('fs');
const path = require('path');

const ROOT = path.resolve(process.argv[2] || 'dist/client');
const API_TARGET = `http://localhost:${process.argv[3] || 3101}`;
const PORT = Number(process.argv[4] || 3100);

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json',
  '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg',
  '.svg': 'image/svg+xml', '.gif': 'image/gif', '.ico': 'image/x-icon',
  '.webp': 'image/webp', '.woff': 'font/woff', '.woff2': 'font/woff2',
  '.ttf': 'font/ttf', '.eot': 'application/vnd.ms-fontobject',
  '.mp3': 'audio/mpeg', '.wav': 'audio/wav',
};

http.createServer((req, res) => {
  const url = new URL(req.url, 'http://localhost');

  // /api 代理到隔离后端（保留方法/请求体/Authorization 头）
  if (url.pathname.startsWith('/api/') || url.pathname === '/api/health') {
    const proxy = http.request(
      {
        host: 'localhost',
        port: Number(process.argv[3] || 3101),
        path: url.pathname + url.search,
        method: req.method,
        headers: req.headers,
      },
      (pres) => {
        res.writeHead(pres.statusCode, pres.headers);
        pres.pipe(res);
      },
    );
    proxy.on('error', (e) => {
      res.writeHead(502, { 'Content-Type': 'text/plain' });
      res.end('proxy error: ' + e.message);
    });
    req.pipe(proxy);
    return;
  }

  // 静态文件（SPA fallback → index.html）
  let filePath = path.join(ROOT, decodeURIComponent(url.pathname));
  if (url.pathname.endsWith('/')) filePath = path.join(filePath, 'index.html');
  fs.stat(filePath, (err, st) => {
    if (!err && st.isFile()) {
      res.writeHead(200, {
        'Content-Type': MIME[path.extname(filePath).toLowerCase()] || 'application/octet-stream',
        'Cache-Control': 'no-cache',
      });
      fs.createReadStream(filePath).pipe(res);
    } else {
      fs.readFile(path.join(ROOT, 'index.html'), (e2, buf) => {
        if (e2) {
          res.writeHead(500, { 'Content-Type': 'text/plain' });
          res.end('no index.html in ' + ROOT);
          return;
        }
        res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-cache' });
        res.end(buf);
      });
    }
  });
}).listen(PORT, () => {
  console.log(`E2E 测试前端 http://localhost:${PORT}  root=${ROOT}  api→${API_TARGET}`);
});
