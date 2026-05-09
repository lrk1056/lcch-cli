# README 重写设计

## 目标

将现有 README.md 从"命令参考手册"改写为"场景驱动的操作手册"，面向 npm 安装后的终端用户。保留原有信息密度，但重组为更符合学习曲线的叙事结构，并在末尾附命令大全索引表。

## 当前问题

- 429 行的命令罗列，新用户难以快速找到"我该怎么做"
- 命令与参数混在一起，缺乏场景上下文
- 安全扫描部分信息量过大，喧宾夺主
- 没有体现实际运行效果（输出示例）

## 新结构

### 1. 安装与快速开始（~30 行）

```
# 安装
npm install -g lcch-cli

# 验证
lcch --version
```

一句话说明工具用途：管理 Claude Code 配置、会话和缓存数据的 CLI 助手。

### 2. 场景一：浏览项目与会话（~60 行）

场景描述：刚安装完，想先看看自己有哪些项目，各项目状态如何。

分步：
1. `lcch projects list` — 基础列表，认识有效/无效项目
2. `lcch projects list --tree` — 树形层级，适合项目多且有嵌套的情况
3. `lcch projects list --verbose` — 带统计的详细列表（花费、resume 数、会话数、MCP 数等）
4. `lcch projects list --sessions` — 查看会话历史，按有效/无效/孤立分类
5. `lcch projects list --resume` — 查看 resume 历史记录

附真实输出示例（含颜色标注说明，如 ✓ 绿色=有效，✗ 品红=无效，⚠ 黄色=孤立）。

提示：
- `--filter valid|invalid|orphaned|all` 可过滤显示
- 支持相对路径和 `~` 符号

### 3. 场景二：清理无用数据（~50 行）

场景描述：发现有无效项目或过多 resume，需要清理释放空间。

分步：
1. `lcch projects clean` — 交互式多选清理无效项目
2. `lcch projects clean --all` — 清理所有无效项目（带确认）
3. `lcch projects clean --force` — 强制清理，无确认
4. `lcch projects list --resume --delete-resumes` — 查看 resume 并删除选中项
5. `lcch project <path> --sessions --delete-sessions` — 删除特定项目的会话历史

提示：
- 清理前会自动创建配置备份
- `--delete-resumes` 的交互流程：选择项目阶段（有效/无效/孤立，孤立默认全选）→ 选择 resume（默认全选）→ 二次确认

### 4. 场景三：备份与恢复配置（~50 行）

场景描述：在修改配置或清理数据前，先备份以防万一；或从旧备份恢复。

分步：
1. `lcch backup_config create` — 交互式多选，默认同时备份 .claude.json 和 settings.json
2. `lcch backup_config create --target config` — 只备份 .claude.json
3. `lcch backup_config list` — 按类型分组显示备份
4. `lcch backup_config list --target config` — 只显示 config 备份
5. `lcch backup_config restore` — 交互式单选恢复
6. `lcch backup_config restore .claude.json.backup.1234567890` — 直接恢复指定备份
7. `lcch backup_config delete` — 交互式多选删除（按类型分组）
8. `lcch backup_config delete .claude.json.backup.1234567890` — 直接删除指定备份

提示：
- 恢复前会自动创建 `*.backup_auto_before_restore` 覆盖式备份
- 备份文件存储在 `~/.lcch/backups/config/` 和 `~/.lcch/backups/settings/`

### 5. 场景四：导出会话记录（~50 行）

场景描述：需要将某项目的会话导出为文件，用于存档或分享。

分步：
1. `lcch projects export` — 交互式选择：项目 → 会话（按时间）→ 角色（用户/助手）→ 内容类型（text/tool_use/tool_result/thinking）
2. `lcch projects export --format text --output-dir ./exports` — 指定格式和输出目录

支持的格式：json | markdown | html | text

提示：
- 默认导出到 `~/Desktop/lcch-exports`
- 交互式流程中可精确筛选要导出的内容

### 6. 场景五：安全扫描（~60 行）

场景描述：担心缓存中残留了 API 密钥等敏感信息，需要扫描并处理。

分步：
1. `lcch scan-secrets` — 扫描所有缓存位置，显示发现的敏感信息（按类型分组）
2. `lcch scan-secrets --show` — 显示完整密钥内容（仅供调试，谨慎使用）
3. `lcch scan-secrets --mask` — 交互式选择项目，自动掩码替换敏感信息
4. `lcch scan-secrets --mask --restore <项目目录>` — 恢复项目的所有掩码备份
5. `lcch scan-secrets --backup` — 列出所有掩码备份信息

扫描位置：settings.json、projects/、history.jsonl、session-env/

提示：
- 自动排除示例值（xxx、placeholder、test 等），减少误报
- `--mask` 会为每个被修改的文件创建 `.backup.<timestamp>` 备份
- 支持格式：.json, .jsonc, .jsonl, .env, .yaml, .yml, .toml, .txt, .md, .ts, .js, .sh

### 7. 场景六：查看配置统计与缓存（~40 行）

场景描述：想全局了解自己的 Claude Code 使用情况。

分步：
1. `lcch config stats` — 显示完整统计（项目、会话、费用、Token、工具、Skill、GitHub、时间、用户信息、AI 伴侣等）
2. `lcch config path` — 显示配置文件路径
3. `lcch cache` — 查看各类缓存信息和 API Prompt 缓存统计
4. `lcch cache --json` — JSON 格式输出

### 8. 场景七：管理 MCP 和 Hooks（~40 行）

场景描述：查看已配置的 MCP 服务器和 Hooks。

分步：
1. `lcch mcp list` — 列出所有 MCP 服务器（按全局/项目级分类）
2. `lcch mcp info` — 交互式选择查看详细配置
3. `lcch mcp info --show` — 显示敏感信息（环境变量完整值）
4. `lcch hooks list` — 列出所有 Hooks（按全局/项目级分类，命令完整显示不截断）

提示：
- `mcp info` 默认模糊化敏感信息（key/token/secret/password/auth/_pass），只显示前4位

### 9. 命令大全索引表（~80 行）

按模块分组，表格列：命令、常用参数、适用场景、说明。

| 模块 | 命令 | 常用参数 | 适用场景 | 说明 |
|------|------|----------|----------|------|
| projects | `lcch projects list` | `--tree`, `--verbose`, `--sessions`, `--resume`, `--filter <type>` | 浏览所有项目 | 支持多种展示模式 |
| projects | `lcch projects clean` | `--all`, `--force` | 清理无效项目 | 交互式或批量清理 |
| projects | `lcch projects export` | `--format`, `--output-dir` | 导出会话记录 | 支持 json/markdown/html/text |
| project | `lcch project <path>` | `--sessions`, `--resume`, `--delete-sessions` | 查看单个项目 | 支持相对路径和 `~` |
| backup_config | `lcch backup_config create` | `--target config\|settings` | 创建配置备份 | 默认同时备份两种配置 |
| backup_config | `lcch backup_config list` | `--target config\|settings` | 查看备份列表 | 按类型分组显示 |
| backup_config | `lcch backup_config restore` | `[filename]` | 恢复配置 | 支持交互式或直接指定 |
| backup_config | `lcch backup_config delete` | `[filename]` | 删除备份 | 支持交互式或直接指定 |
| mcp | `lcch mcp list` | — | 查看 MCP 服务器 | 按全局/项目级分类 |
| mcp | `lcch mcp info` | `--show` | 查看 MCP 详情 | `--show` 显示敏感信息 |
| hooks | `lcch hooks list` | — | 查看 Hooks | 按全局/项目级分类 |
| config | `lcch config stats` | — | 查看使用统计 | Token、费用、工具、Skill 等 |
| config | `lcch config path` | — | 查看配置路径 | 显示 .claude.json 路径 |
| cache | `lcch cache` | `--json` | 查看缓存信息 | 含 API Prompt 缓存统计 |
| scan-secrets | `lcch scan-secrets` | `--show`, `--json` | 扫描敏感信息 | 扫描缓存中的密钥/令牌 |
| scan-secrets | `lcch scan-secrets --mask` | `--restore <path>` | 掩码替换敏感信息 | 自动创建文件级备份 |
| scan-secrets | `lcch scan-secrets --backup` | — | 查看掩码备份 | 列出所有项目备份信息 |

## 输出示例风格

所有场景中的终端输出示例遵循以下规范：
- 使用代码块（```bash ... ```）包裹
- 保留颜色和 emoji（如 ✓/✗/⚠、📂/💰/🔢 等）
- 示例数据应看起来真实（使用常见的项目路径如 `/Users/lrk/workspace/...`）
- 对过长输出可适当截断，用 `...` 表示，但需在说明中提示"输出已截断"

## 不重复的内容

以下信息不再在 README 中重复，指向 CLAUDE.md：
- 内部架构（scanner.ts/backup.ts/export.ts 的职责）
- 开发命令（build/dev/test/link）
- 详细的密钥检测类型列表（保留扫描位置说明，但具体的检测模式表格移至命令大全表或省略）

## 自检

- [x] 无 TBD/TODO/占位符
- [x] 场景编号连续，无遗漏（7 个场景覆盖所有主要功能）
- [x] 命令大全表覆盖 README 中提到的所有命令
- [x] 不引入 README 中不存在的新功能
- [x] 输出示例风格一致
