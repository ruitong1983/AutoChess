---
name: deploy
description: 部署更新 — 自动构建并部署到阿里云服务器。用户说 "部署" / "发布" / "上线" / "更新服务器" 时触发。
---

# 部署 · Skill

> 🎯 **本项目的部署目标固定为阿里云服务器**，详情见 `deploy-aliyun` skill。

## 核心原则

**每次部署以 dev 分支最新版本为准。** 无论本地是否有未提交修改，服务器上始终拉取 dev 最新 HEAD 进行构建部署。

## 触发条件

以下情况**必须**触发 `deploy-aliyun` skill：
- 用户说 "部署" / "发布" / "上线" / "update server"
- 用户说 "部署阿里云" / "推送到服务器" / "更新线上" / "发版"
- 用户说 "deploy" / "release"

> 👉 请直接调用 **`deploy-aliyun`** skill 执行部署。

## 部署流程概述

```
本地代码 → git push → SSH 连服务器 → git pull →
npm run build:server && npm run build → systemctl restart autochess → 健康检查 ✅
```

详细步骤见 `.claude/skills/deploy-aliyun/SKILL.md`

## 配置

服务器信息在 `deploy/server.env`：
- 服务器: `120.26.77.29`
- 用户: `admin`
- 路径: `/var/www/autochess`
- 域名: `pokercat.cn`（原消消乐域名，已切换为自走棋）
