---
name: handoff
description: Generate a structured session handoff document for session boundary crossing. Use when wrapping up a session, switching to a different task, or when the user asks "记一下当前进度" / "生成交接文档" / "handoff".
---

# Handoff · PokerCat 会话交接

在 session 结束时生成交接文档，确保下一个 session 或另一个 Agent 能快速恢复上下文。

---

## 执行流程

### Step 1：收集上下文

```bash
git branch --show-current         # 当前分支
git status --porcelain            # 未提交文件
git log --oneline -5              # 最近的 5 个 commit
```

### Step 2：生成交接报告

输出以下内容到 `.claude/handoff-latest.md`：

```markdown
# Handoff: [日期] [Session 主题]

## Git 状态
- **分支:** dev
- **未提交:** N 个文件
- **最近 commit:** [hash] [message]

## 进行中的任务
- [ ] [任务 1] — 完成到哪一步，剩余什么
- [ ] [任务 2] — 完成到哪一步，剩余什么

## 当前待决策问题
1. [问题 1] — [上下文 / 等待什么]
2. [问题 2] — [上下文 / 等待什么]

## 关键文件变更
| 文件 | 改动类型 | 说明 |
|------|---------|------|
| `path/to/file.ts` | 新增/修改/删除 | 做了什么 |

## 未完成的步骤
- [ ] 需要继续的事项
- [ ] 需要验证的事项

## 附件
- 如果有 task_plan.md 或 ADR 引用，加入链接
```

### Step 3：清理

```bash
# 如果已生成 handoff 文件
git add .claude/handoff-latest.md
```

---

## 注意事项

- **不要写入敏感信息**（API key、数据库密码等）
- **保持简洁** — 交接文档的目的是让下一个 session 快速恢复上下文，不是事无巨细的日志
- **未完成的任务** 必须标注"剩余步骤"而非只说"做到一半"
- **待决策问题** 必须包含上下文 + 等待什么（等待用户回复？等待构建结果？）
- **下次 session 开始时** 自动检查 `.claude/handoff-latest.md` 是否存在，存在则提示恢复
