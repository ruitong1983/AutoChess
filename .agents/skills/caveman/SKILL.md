---
name: caveman
description: Ultra-compressed communication mode — ~75% token savings for complex game logic discussions. Use when analyzing complex formulas, state machines, or algorithm logic and you want to cut verbosity.
---

# Caveman · PokerCat 压缩模式

大幅减少 token 消耗的压缩沟通格式。适合分析排墩公式、状态机流转、结算逻辑等复杂场景。

---

## 压缩规则

### 1. 移除所有格式化工序
- 无 Markdown 表格（除非数据必须）
- 无代码块围栏（` ``` `）
- 无加粗/斜体/列表嵌套

### 2. 领域缩写

| 缩写 | 含义 |
|------|------|
| G | game (对局) |
| R | round (回合) |
| H | hand (手牌) |
| T | tier (墩) — FT/MT/BT = 头/中/尾 |
| HT | HandType3 (牌型) |
| C | Cat (猫) |
| P | Player (玩家) |
| WS | WebSocket |
| E | Engine |
| VP | variancePreference |
| SHB | specialHandBonus |
| CL | cans (罐头) |
| Pct | percentile (百分位) |
| WSMsg | WebSocket 消息 |

### 3. 压缩格式示例

```
正常模式:
"排墩引擎接收 13 张牌，枚举所有可能的三墩排列（头墩 3 张、中墩 5 张、尾墩 5 张），
共 C(13,3) × C(10,5) = 72072 种排列方式。"

Caveman:
arrange: input 13cards → enum FT(3)/MT(5)/BT(5) = 72072 ways
```

```
正常模式:
"expectedCans 的计算公式是 E = -3 + 3q + 6q³，其中 q 是手牌的百分位排名。
在竞争模式下，q 被替换为 q_comp = q^5，使得弱牌的期望值更低。"

Caveman:
E = -3 + 3q + 6q³ | q=Pct(score)
comp: q_comp=q^5 → weak↓
```

```
正常模式:
"三墩结算规则：先对三家对手各墩独立排名，按排名分配罐头。
头墩排名第1/+6, 第2/-1, 第3/-2, 第4/-3。"

Caveman:
FT settle: rank 1/2/3/4 → +6/-1/-2/-3
sum FT+MT+BT = R total cans
```

### 4. 状态机压缩

```
正常模式:
"游戏状态机有以下几个状态：空闲（idle）、匹配中（matching）、进行中（in_game）、
结算中（result），分别对应..."

Caveman:
GS: idle → matching → in_game → result
```

---

## 使用场景

| 场景 | 节省 |
|------|------|
| 分析排墩评分公式 | ~80% |
| 讨论 WS 消息流程 | ~70% |
| 审阅状态机流转 | ~75% |
| 分析结算逻辑 | ~70% |
| 比较策略参数影响 | ~75% |

## 退出压缩模式

- 说 `/full` 或 "恢复正常" 退出压缩模式
- 所有 AI 输出恢复为正常格式
