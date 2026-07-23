#!/usr/bin/env node
/**
 * 释放指定端口的占用进程
 * 用于避免 EADDRINUSE / ENOBUFS 错误
 *
 * 用法: node scripts/free-port.mjs [port]
 * 默认释放 3001
 */

import { execSync } from 'node:child_process';

const PORT = parseInt(process.argv[2] || '3001', 10);

try {
  if (process.platform === 'win32') {
    // Windows: netstat + taskkill
    const output = execSync(
      `netstat -ano | findstr ":${PORT} " | findstr LISTEN`,
      { encoding: 'utf8', timeout: 3000 }
    );
    const lines = output.trim().split('\n').filter(Boolean);
    for (const line of lines) {
      const parts = line.trim().split(/\s+/);
      const pid = parts[parts.length - 1];
      if (pid && pid !== '0') {
        execSync(`taskkill /F /PID ${pid}`, { timeout: 3000 });
        console.log(`[free-port] ✅ Killed PID ${pid} on port ${PORT}`);
      }
    }
  } else {
    // macOS/Linux: lsof + kill
    const output = execSync(
      `lsof -ti :${PORT} 2>/dev/null`,
      { encoding: 'utf8', timeout: 3000 }
    );
    const pids = output.trim().split('\n').filter(Boolean);
    for (const pid of pids) {
      execSync(`kill -9 ${pid}`, { timeout: 3000 });
      console.log(`[free-port] ✅ Killed PID ${pid} on port ${PORT}`);
    }
  }
} catch {
  // 没有进程占用端口 — 这是预期情况，什么也不用做
}

process.exit(0);
