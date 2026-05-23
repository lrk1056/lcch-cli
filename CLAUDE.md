# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## 项目概述

LCCH (Claude Code Helper) 是一款管理 Claude Code 配置 (`~/.claude.json`) 的 CLI 工具，使用 TypeScript 开发，基于 commander 解析命令行参数，inquirer 处理交互式提示，chalk 实现彩色终端输出。

## 开发命令

```bash
npm install              # 安装依赖
npm run build            # 编译 TypeScript 到 dist/（CommonJS）
npm run dev              # ts-node 直接运行 src/index.ts（开发调试）
npm run lint             # ESLint 代码检查
npm test                 # 运行全部测试（jest + ts-jest）
npx jest <pattern>       # 运行单个测试文件或匹配模式（如 scanner）
npm link                 # 全局链接以便本地测试 lcch 命令
npm publish              # 自动触发 prepublishOnly（先 build 再发布）
```

发布到 npm 时，`files` 字段限定只打包 `dist/**/*.js`，`.d.ts`、`.map`、测试文件均不会进入包内。

## 架构

模块按职责分层，`index.ts` 为薄编排层，具体逻辑下沉到三个核心模块：

- **`src/scanner.ts`** — 核心数据层。负责所有对 `~/.claude.json`、Claude 缓存目录和 `settings.json` 的读取、解析与统计计算。导出的函数被 `index.ts`、`backup.ts` 广泛依赖。包含项目扫描、会话历史读取、MCP/Hooks 收集（含 `.mcp.json` 文件扫描）、缓存信息获取、敏感信息扫描等。
- **`src/backup.ts`** — 备份操作层。管理 `~/.lcch/backups/config/` 和 `~/.lcch/backups/settings/` 中的备份文件，提供创建、列出、恢复、删除功能。恢复前会自动创建 `*.backup_auto_before_restore` 固定名称的覆盖式备份。
- **`src/export.ts`** — 导出操作层。读取项目 resume JSONL 文件，按交互式选择的条件（会话、角色、内容类型）导出为 JSON / Markdown / HTML / Text 格式。相对独立，不依赖 backup。
- **`src/types.ts`** — 共享类型契约。定义 `ClaudeConfig`、`ProjectConfig`、`ScanResult`、`BackupTarget`、`ExportOptions` 等接口，被所有模块导入。
- **`src/index.ts`** — CLI 入口与编排层。使用 commander 注册所有子命令，调用 inquirer 处理交互选择，负责终端输出格式化和用户确认流程。本身不实现数据操作逻辑。

测试文件与源码同目录，命名 `*.test.ts`，使用 jest + ts-jest 运行。`tsconfig.json` 的 `exclude` 已排除测试文件，但 `dist/` 中的历史残留 `.test.js` 不影响 npm 打包（`files` 字段过滤）。

## 数据与路径约定

开发时需要了解的文件系统约定：

- Claude 主配置：`~/.claude.json`
- 全局设置：`~/.claude/settings.json`
- 项目级设置：`<project>/.claude/settings.json`
- 项目级本地设置：`<project>/.claude/settings.local.json`（包含 `enableAllProjectMcpServers`、`enabledMcpjsonServers` 等）
- 项目级 MCP 定义：`<project>/.mcp.json`（Claude Code 支持的项目级 MCP 服务器配置文件，格式为 `{ "mcpServers": { ... } }`）
- 会话历史：`~/.claude/history.jsonl`
- Resume 会话：`~/.claude/projects/<normalized-path>/<session-id>.jsonl`
- 项目提示词：`~/.claude/projects/<normalized-path>/prompts/`
- LCCH 备份：`~/.lcch/backups/config/`（.claude.json）、`~/.lcch/backups/settings/`（settings.json）

**路径标准化规则**：项目路径中的 `/` 被替换为 `-`，例如 `/Users/lrk/project` → `-Users-lrk-project`。该逻辑在 scanner 中多处使用，涉及 resume 文件定位和项目缓存目录扫描时需注意。

**MCP 服务器数据来源**：项目级 MCP 服务器可能来自两处——`~/.claude.json` 中 `projects[path].mcpServers`（写入配置的），以及项目目录下的 `.mcp.json` 文件。`getAllMcpServersWithFiles` 函数会合并这两处数据。

**备份命名**：
- 手动备份：`.claude.json.backup.<timestamp>` / `settings.json.backup.<timestamp>`
- 恢复前自动备份：固定名称 `*.backup_auto_before_restore`，每次恢复会覆盖上一次自动备份

**敏感信息扫描**：`scan-secrets` 命令扫描 Claude 配置、项目缓存和会话历史中的密钥/令牌。`--mask` 模式会在项目缓存目录内执行掩码替换，并为每个被修改文件创建同级的 `.backup.<timestamp>` 文件级备份。

> 完整 CLI 用法参考 README.md，不要在 CLAUDE.md 中重复罗列命令选项。
