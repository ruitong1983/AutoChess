#!/usr/bin/env node

/**
 * ♟️ AutoChess — 全局验证管道
 *
 * 按顺序执行所有验证步骤，失败即停止（fail-fast），
 * 输出格式与 implement-feature 的 VerificationContract 一致。
 *
 * 用法: node scripts/verify-all.mjs [--e2e] [--quick]
 *   --e2e   包括 E2E 测试（需要额外时间启动浏览器）
 *   --quick 跳过构建（仅 typecheck + test + test:components）
 */

// ─── 导入 ────────────────────────────────────────────

import { execSync } from 'node:child_process';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { mkdirSync, writeFileSync } from 'node:fs';

const __dirname = dirname(fileURLToPath(import.meta.url));
const ROOT = resolve(__dirname, '..');
const RUN_E2E = process.argv.includes('--e2e');
const QUICK = process.argv.includes('--quick');

// ─── 颜色工具 ───────────────────────────────────────

const RED = '\x1b[31m';
const GREEN = '\x1b[32m';
const YELLOW = '\x1b[33m';
const CYAN = '\x1b[36m';
const BOLD = '\x1b[1m';
const RESET = '\x1b[0m';

function ok(msg)   { return `${GREEN}✅ ${msg}${RESET}`; }
function fail(msg) { return `${RED}❌ ${msg}${RESET}`; }
function warn(msg) { return `${YELLOW}⚠️  ${msg}${RESET}`; }
function header(msg) { return `\n${CYAN}${BOLD}═══ ${msg} ═══${RESET}\n`; }

// ─── 运行器 ──────────────────────────────────────────

const results = [];

function runStep(name, command, opts = {}) {
  process.stdout.write(`  ${YELLOW}▶${RESET} ${name}... `);
  try {
    execSync(command, {
      cwd: ROOT,
      stdio: 'inherit',
      timeout: opts.timeout ?? 300_000,
      ...opts,
    });
    console.log(`\r  ${ok(name)}`);
    results.push({ name, passed: true });
    return true;
  } catch (e) {
    console.log(`\r  ${fail(name)}`);
    results.push({ name, passed: false, error: e.message });
    return false;
  }
}

// ─── 验证管道 ────────────────────────────────────────

console.log(`\n${BOLD}♟️  AutoChess 验证管道${RESET}`);
console.log(`   ${new Date().toISOString()}`);
console.log(`   工作目录: ${ROOT}`);
if (RUN_E2E) console.log(warn('  包含 E2E 测试（需要浏览器环境）'));
console.log('');

// Step 1: TypeScript 类型检查（--quick 模式下需要；非 quick 时 build 已含 tsc）
if (QUICK) {
  console.log(header('Phase 1: 类型检查'));
  if (!runStep('TypeScript 类型检查 (npm run typecheck)', 'npm run typecheck', {
    timeout: 120_000,
  })) { process.exit(1); }
} else {
  console.log(header('Phase 1: 类型检查'));
  console.log(`  ${ok('由 build 阶段中的 tsc 覆盖')}\n`);
  results.push({ name: 'TypeScript 类型检查 (由 build 覆盖)', passed: true });
}

// Step 2: 前端构建（--quick 模式下跳过）
if (!QUICK) {
  console.log(header('Phase 2: 前端构建'));
  if (!runStep('前端构建 (npm run build)', 'npm run build', {
    timeout: 120_000,
  })) { process.exit(1); }
} else {
  console.log(header('Phase 2: 前端构建'));
  console.log(`  ${warn('--quick 模式，跳过构建')}\n`);
  results.push({ name: '前端构建 (跳过)', passed: true });
}

// Step 3: 后端引擎测试
console.log(header('Phase 3: 后端引擎测试'));
if (!runStep('服务端测试 (npm test)', 'npm test', {
  timeout: 120_000,
})) { process.exit(1); }

// Step 4: 前端组件测试
console.log(header('Phase 4: 前端组件测试'));
if (!runStep('组件测试 (npm run test:components)', 'npm run test:components', {
  timeout: 120_000,
})) { process.exit(1); }

// Step 5: E2E 测试（可选）
if (RUN_E2E) {
  console.log(header('Phase 5: E2E 测试'));
  // E2E 套件（含 10 天流程用例 + BattleFX）现约 10 分钟，300s 不够 → 900s
  if (!runStep('Playwright E2E 测试 (npm run test:e2e)', 'npm run test:e2e', {
    timeout: 900_000,
  })) { process.exit(1); }
}

// ─── 报告 ────────────────────────────────────────────

const passed = results.filter(r => r.passed).length;
const total = results.length;
const allOk = results.every(r => r.passed);

console.log('');
console.log(header('📊 验证报告'));
console.log(`   结果: ${allOk ? ok('全部通过') : fail('存在失败项')}`);
console.log(`   通过: ${GREEN}${passed}/${total}${RESET}`);
results.forEach(r => {
  console.log(`   ${r.passed ? ok('') : fail('')} ${r.name}`);
});

// 写一份机器可读的验证报告（供 implement-feature 的 VerificationContract 使用）
const report = {
  timestamp: new Date().toISOString(),
  allPassed: allOk,
  steps: results.map(r => ({
    name: r.name,
    passed: r.passed,
    error: r.error ?? null,
  })),
};
mkdirSync(resolve(ROOT, 'dist'), { recursive: true });
writeFileSync(resolve(ROOT, 'dist', 'verify-report.json'), JSON.stringify(report, null, 2));

console.log(`\n   报告: dist/verify-report.json`);

if (!allOk) {
  console.error(`\n${RED}${BOLD}❌ 验证管道失败，请修复后重试。${RESET}`);
  process.exit(1);
}

console.log(`\n${GREEN}${BOLD}🎉 全部验证通过！${RESET}\n`);
