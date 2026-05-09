# CLAUDE.md

此文件为 Claude Code (claude.ai/code) 在本项目中提供操作指南。

## 项目概述

LCCH (Claude Code Helper) 是一款用于管理 Claude Code 配置 (`~/.claude.json`) 的 CLI 工具。提供项目管理、配置备份恢复、MCP 服务器和 Hooks 列表查看、使用统计等功能。

## 开发命令

```bash
npm install          # 安装依赖
npm run build        # 编译 TypeScript 到 JavaScript（输出到 dist/）
npm run dev          # 通过 ts-node 运行 CLI（开发模式）
npm run lint         # 代码检查
npm test             # 运行测试
npm test -- <pattern>  # 运行匹配模式的测试（如 -- scanner）
npm link             # 全局链接以便测试
```

## 架构

CLI 使用 commander 解析命令行参数，inquirer 处理交互式提示。

- **src/index.ts** - 主 CLI 入口点，定义所有命令并处理用户交互。使用 chalk 实现彩色终端输出。
- **src/scanner.ts** - 核心扫描和数据获取逻辑。读取 Claude 配置、扫描项目、读取会话/resume 历史、从 settings.json 获取 MCP 服务器和 Hooks，提供统计计算。
- **src/backup.ts** - 备份管理模块，在 `~/.lcch/backups/config/` 和 `~/.lcch/backups/settings/` 中创建、列出、恢复和删除配置备份。支持 `.claude.json` 和 `settings.json` 两种目标。
- **src/export.ts** - 会话导出模块，将项目会话导出为 JSON、Markdown、HTML（交互式）或纯文本格式。
- **src/types.ts** - TypeScript 类型定义，包括 ClaudeConfig、ProjectConfig、ScanResult、BackupInfo 等。

## 关键命令

- `lcch projects list [--tree|--tree-verbose|--verbose|--sessions|--resume]` - 列出所有项目及其各种显示选项
  - `--filter <valid|invalid|orphaned|all>` - 按状态过滤项目/会话/resume
  - `--delete-resumes` - 删除选中的 resume（与 `--resume` 配合使用，交互式流程：选择项目 → 选择 resume → 确认删除）
- `lcch projects clean [--force|--all]` - 清理无效项目（交互式或强制）
- `lcch projects export [--format json|markdown|html|text] [--output-dir <dir>]` - 导出会话到文件
  - 交互式选择：选择项目、会话（按时间）、角色（用户/助手）、内容类型（text/tool_use/tool_result/thinking）
- `lcch project <path> [--sessions|--resume]` - 显示单个项目信息、会话或 resume
  - `--delete-sessions` - 删除会话历史记录（与 `--sessions` 配合使用）
- `lcch backup_config [list|create|restore|delete]` - 管理配置备份
  - `create` - 交互式多选，默认同时备份 `.claude.json` 和 `settings.json`，`--target config|settings` 直接指定
  - `list` - 按类型分组显示（config / settings），`--target` 过滤
  - `restore` - 交互式单选（平铺混合），支持 `restore <filename>` 直接恢复
  - `delete` - 交互式多选（按类型分组），支持 `delete <filename>` 直接删除
  - 自动备份（恢复前）：固定名称 `*.backup_auto_before_restore`，覆盖旧备份
- `lcch mcp list` - 列出所有 MCP 服务器（全局 + 项目级）
- `lcch mcp info [--show]` - 查看 MCP 服务器详细配置（交互式选择，--show 显示敏感信息）
- `lcch hooks list` - 列出所有 Hooks（全局 + 项目级）
- `lcch config [path|stats]` - 显示配置路径或详细统计（Token、费用、工具使用等）
- `lcch cache [--json]` - 查看 Claude Code 缓存信息（stats-cache、file-history、paste-cache、shell-snapshots、session-env 等）
- `lcch scan-secrets [--json|--show]` - 扫描缓存中的敏感信息（API 密钥、令牌、密钥等）
  - 扫描范围：settings.json、projects/、history.jsonl、session-env/
  - 检测类型：Anthropic/OpenAI/GitHub/AWS 密钥、JWT、Bearer 令牌、数据库 URL、私钥等
- `lcch scan-secrets --mask` - 交互式选择项目并掩码替换敏感信息，自动创建文件级备份
- `lcch scan-secrets --backup` - 列出所有掩码备份信息

## 数据位置

- Claude 配置：`~/.claude.json`
- Claude 设置（全局）：`~/.claude/settings.json`
- 项目设置：`<project>/.claude/settings.json`
- 会话历史：`~/.claude/history.jsonl`
- Resume 会话：`~/.claude/projects/<normalized-path>/<session-id>.jsonl`
  - 路径标准化：`/Users/lrk/project` → `-Users-lrk-project`（将 `/` 替换为 `-`）
- 项目提示词：`~/.claude/projects/<normalized-path>/prompts/`
- LCCH 备份：`~/.lcch/backups/config/`（.claude.json）、`~/.lcch/backups/settings/`（settings.json）