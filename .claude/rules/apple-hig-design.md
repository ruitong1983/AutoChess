# 🍎 Apple HIG 设计规则（自动生效）

此项目已集成 Apple Human Interface Guidelines 风格的视觉语言。
当你生成新的 UI 组件或修改现有样式时，必须遵循以下规则。

## 📐 CSS 变量体系

项目已定义完整的 Apple 风格 CSS 变量：

| 分类 | 变量 | 说明 |
|------|------|------|
| 毛玻璃 | `--glass-bg` | 面板半透明背景 (rgba(26,26,46,0.65)) |
| 毛玻璃 | `--glass-blur` | 标准模糊 24px |
| 毛玻璃 | `--glass-blur-heavy` | 强模糊 40px（弹窗） |
| 阴影 | `--elevation-1` ~ `--elevation-4` | 四级深度阴影 |
| 动画 | `--spring` | `cubic-bezier(0.32, 0.72, 0, 1)` |
| 动画 | `--spring-slow` | 慢速弹簧曲线 |
| 动画 | `--spring-bounce` | 弹性弹跳曲线 |
| 语义色 | `--color-success` | `#34c759`（Apple Green） |
| 语义色 | `--color-warning` | `#ff9f0a`（Apple Orange） |
| 语义色 | `--color-error` | `#ff453a`（Apple Red） |
| 语义色 | `--color-accent` | `#007aff`（Apple Blue） |

## 🎯 编码约束

### 1. 所有面板必须用毛玻璃
```scss
// ✅ 正确
.panel {
  background: var(--glass-bg);
  backdrop-filter: blur(var(--glass-blur));
  -webkit-backdrop-filter: blur(var(--glass-blur));
  border: 1px solid var(--glass-border);
}

// ❌ 错误：纯色填充
.panel {
  background: #1a1a2e;
}
```

### 2. 所有动画用 Apple Spring
```scss
// ✅ 正确
transition: all 0.35s var(--spring);

// ❌ 错误
transition: all 0.2s ease;
```

### 3. 弹窗出现用 springIn
```scss
// ✅ 正确
.modal {
  animation: springIn 0.35s var(--spring);
}
```

### 4. 阴影用 elevation 体系
```scss
// ✅ 正确
box-shadow: var(--elevation-3);

// ❌ 错误
box-shadow: 0 8px 24px rgba(0,0,0,0.5);
```

### 5. 字体栈
```scss
font-family: -apple-system, BlinkMacSystemFont, 'SF Pro Display', 'SF Pro Text',
  'Segoe UI', 'PingFang SC', 'Microsoft YaHei', sans-serif;
```

### 6. 按钮用 10px 圆角（Apple 风格）
```scss
border-radius: 10px; // 默认值，大按钮用 14px
```

### 7. 输入框 focus 态用光晕
```scss
&:focus {
  border-color: var(--color-primary);
  box-shadow: 0 0 0 3px rgba(233, 69, 96, 0.1);
}
```

## 🎨 视觉原则

- **Clarity**: 信息层级清晰，留白充足，不要堆砌元素
- **Deference**: 内容优先，UI 退后（毛玻璃让背景内容透出）
- **Depth**: 使用阴影和模糊区分层次，遵循 elevation 体系
- **Consistency**: 同类型组件用同一套变量和一 structure 

## 🚫 禁止

- 使用 `ease` / `ease-in-out` / `linear` 作为动画曲线（改用 `var(--spring)`）
- 使用纯色背景面板
- 手动写 shadow 值（改用 elevation 变量）
- 手写 8px 圆角按钮（改成 10px）
- 使用非系统字体
