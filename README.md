# LCCH - Claude Code Helper

管理 Claude Code 配置 (`~/.claude.json`) 的 CLI 工具。

## 安装

```bash
# 通过 npm 安装
npm install -g lcch-cli

# 验证安装
lcch --version
```

## 快速开始

安装完成后，使用以下命令查看可用命令：

```bash
lcch --help
```

## 场景一：浏览项目与会话

刚安装完，想先看看自己有哪些项目，各项目状态如何。

### 查看项目列表

```bash
lcch projects list
```

输出示例：

```
📂 项目列表

✓ 有效项目 (3)
  ├─ /Users/lrk/workspace/my-project
  ├─ /Users/lrk/workspace/another-project
  └─ /Users/lrk/workspace/lcch-cli

✗ 无效项目 (2)
  ├─ /Users/lrk/old-project (目录不存在)
  └─ /Users/lrk/deleted-app (目录不存在)
```

- ✓ 绿色：有效项目（目录存在且在配置中）
- ✗ 品红：无效项目（配置中存在但目录已删除）

### 树形结构展示

如果项目较多且有嵌套目录关系，使用树形视图：

```bash
lcch projects list --tree
```

输出示例（已截断）：

```
📂 项目树形结构

/Users/lrk/workspace/
├── my-project/
│   ├── child-project/
│   └── temp/
├── another-project/
│   └── module-a/
└── lcch-cli/
    └── docs/
```

### 带统计的详细列表

查看每个项目的花费、Token、工具使用等详细统计：

```bash
lcch projects list --verbose
```

输出示例（已截断）：

```
📊 项目详细统计（按花费排序）

✓ 有效项目
  [1] /Users/lrk/workspace/my-project
      花费: $12.50 | Resume: 5 | 会话: 23 | MCP: 2 | Skills: 3

  [2] /Users/lrk/workspace/another-project
      花费: $8.20 | Resume: 2 | 会话: 15 | MCP: 1 | Skills: 1

✗ 无效项目
  [3] /Users/lrk/deleted-app
      (目录不存在)
```

💡 **提示**：使用 `--filter valid|invalid|orphaned|all` 可按项目状态过滤。

### 查看会话历史

查看所有项目的会话历史记录：

```bash
lcch projects list --sessions
```

输出示例：

```
💬 会话历史

✓ 有效项目会话 (23)
  /Users/lrk/workspace/my-project
    ├─ 2025-01-15 14:30 → 2025-01-15 16:45 (2h15m)
    └─ 2025-01-16 09:00 → 2025-01-16 12:30 (3h30m)

✗ 无效项目会话 (5)
  /Users/lrk/deleted-app
    ├─ 2024-12-01 10:00 → 2024-12-01 11:00 (1h)
    └─ 2024-12-05 14:00 → 2024-12-05 15:30 (1h30m)

⚠ 孤立会话 (3)
  （有会话记录但无对应项目）
    ├─ session-abc123 (2025-01-10)
    ├─ session-def456 (2025-01-12)
    └─ session-ghi789 (2025-01-14)
```

### 查看 Resume 历史

Resume 是 Claude Code 的会话续话功能，可查看所有项目的 resume 记录：

```bash
lcch projects list --resume
```

输出示例（已截断）：

```
📜 Resume 历史

✓ 有效项目 Resume (7)
  /Users/lrk/workspace/my-project
    ├─ 6a26982c-...-093cf (创建: 2025-01-15 14:30 → 最后: 2025-01-16 12:30)
    │   消息数: 45 | 大小: 2.1MB | 压缩: 3次
    └─ 8b37191d-...-a4d5e (创建: 2025-01-10 → 最后: 2025-01-12)
        消息数: 28 | 大小: 1.3MB | 压缩: 1次

✗ 无效项目 Resume (2)
  /Users/lrk/old-project
    └─ 1c48293e-...-b6f7a (目录不存在)
```

💡 **提示**：`lcch project <path>` 可查看单个项目的详细信息。
