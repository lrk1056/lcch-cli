# LCCH - Claude Code Helper

管理 Claude Code 配置 (`~/.claude.json`) 的 CLI 工具。

## 安装

```bash
npm install
npm run build

# 可选: 全局安装
npm link
```

## 使用

```bash
lcch <command> [subcommand] [options]
```

## 命令

### 项目管理

```bash
# 列出所有项目（平铺列表）
lcch projects list

# 以树形结构显示项目
lcch projects list --tree

# 以树形结构显示（详细统计信息）
lcch projects list --tree-verbose

# 以列表形式显示详细统计信息
lcch projects list --verbose

# 显示会话历史（分类显示有效/无效/孤立会话）
lcch projects list --sessions

# 显示所有项目的 resume 历史（按有效/无效分类）
lcch projects list --resume

# 删除选中的 resume（需配合 --resume 使用）
lcch projects list --resume --delete-resumes

# 交互式选择删除（支持多选，二次确认）
lcch projects clean

# 删除所有无效项目（需要确认）
lcch projects clean --all

# 强制删除所有无效项目（不确认）
lcch projects clean --force

# 导出项目会话（交互式选择项目和格式）
lcch projects export

# 导出为指定格式（json|markdown|text）
lcch projects export --format text

# 指定输出目录导出
lcch projects export --output-dir ./exports
```

### 单个项目管理

```bash
# 显示项目基本信息
lcch project <path>

# 显示该项目的所有会话历史
lcch project <path> --sessions

# 删除选中的会话（需配合 --sessions 使用）
lcch project <path> --sessions --delete-sessions

# 显示该项目的 resume 历史记录
lcch project <path> --resume

# 同时显示 resume 和会话历史
lcch project <path> --resume --sessions
```

### 备份管理

备份文件按类型存储：
- `.claude.json` 备份：`~/.lcch/backups/config/`
- `settings.json` 备份：`~/.lcch/backups/settings/`

文件名格式：
- `.claude.json.backup.<timestamp>` / `settings.json.backup.<timestamp>` — 手动备份
- `.claude.json.backup_auto_before_restore` / `settings.json.backup_auto_before_restore` — 恢复前自动备份（固定名称，覆盖旧备份）

```bash
# 列出所有备份（按类型分组显示）
lcch backup_config list

# 只列出 config 备份
lcch backup_config list --target config

# 交互式创建备份（默认同时备份 .claude.json 和 settings.json）
lcch backup_config create

# 只备份 .claude.json
lcch backup_config create --target config

# 只备份 settings.json
lcch backup_config create --target settings

# 交互式选择恢复
lcch backup_config restore

# 直接恢复指定备份
lcch backup_config restore .claude.json.backup.1234567890
lcch backup_config restore settings.json.backup.1234567890

# 交互式选择删除
lcch backup_config delete

# 直接删除指定备份
lcch backup_config delete .claude.json.backup.1234567890
```

### MCP 服务器管理

```bash
# 列出所有 MCP 服务器（按全局/项目级分类显示）
lcch mcp list

# 查看 MCP 服务器详细配置（交互式选择）
lcch mcp info

# 查看 MCP 服务器详细配置并显示敏感信息
lcch mcp info --show
```

`lcch mcp info` 显示选中服务器的详细配置：
- 服务器名称、作用范围（全局/项目级）
- 项目路径（如果是项目级）
- 类型、命令、参数列表
- 环境变量（敏感信息如 key/token/password/_pass 会自动模糊化）
- URL、超时设置、自动批准状态、启用/禁用状态
- 其他配置项

**注意**：敏感信息（包含 `key`、`token`、`secret`、`password`、`auth` 或以 `_pass` 结尾的键）默认只显示前4个字符。使用 `--show` 选项显示完整值。

### Hooks 管理

```bash
# 列出所有 hooks（按全局/项目级分类显示）
lcch hooks list
```

### 配置信息

```bash
# 显示配置文件路径
lcch config path

# 显示详细统计信息
lcch config stats
```

`lcch config stats` 输出内容包括：
- 📁 **项目**: 总数、有效/无效数量、MCP 服务器数
- 💬 **会话**: 历史会话数、Resume 会话数（均按有效项目✓、无效项目✗、无头项目⚠分类）、启动次数
- 💰 **费用**: 总花费、平均每项目花费、按有效/无效项目分类费用
- 🔢 **Token**: 输入/输出/缓存创建/缓存读取 Tokens
- 🛠️ **工具**: 工具调用次数、具体工具使用详情（前10个）
- ✨ **Skill**: Skill 使用次数、具体 Skill 使用详情（前10个）
- 🔗 **GitHub**: 关联仓库数
- ⏱️ **时间**: 使用天数、首次启动时间、最后活动时间
- 👤 **用户**: 用户 ID、安装方式
- 🥚 **AI 伴侣**: 名字、性格、孵化时间（如果有）

### 缓存管理

```bash
# 查看所有缓存信息
lcch cache

# 以 JSON 格式输出
lcch cache --json
```

`lcch cache` 显示 Claude Code 的本地缓存信息，包括：

| 缓存类型 | 路径 | 说明 |
|---------|------|------|
| stats-cache | `~/.claude/stats-cache.json` | 使用统计缓存（每日活动、Token 消耗、会话统计等） |
| file-history | `~/.claude/file-history/` | 文件修改历史版本缓存 |
| paste-cache | `~/.claude/paste-cache/` | 粘贴内容临时缓存 |
| shell-snapshots | `~/.claude/shell-snapshots/` | Shell 环境快照缓存 |
| cache | `~/.claude/cache/` | 通用缓存目录（更新日志等） |
| session-env | `~/.claude/session-env/` | 会话环境变量缓存 |

同时显示 API Prompt 缓存统计（缓存读取/创建 Tokens、缓存命中率）。

### 安全扫描

```bash
# 扫描缓存中的敏感信息
lcch scan-secrets

# 显示完整密钥（不安全，仅供调试）
lcch scan-secrets --show

# 扫描项目中的敏感信息并交互式掩码替换
lcch scan-secrets --mask

# 恢复项目备份（恢复项目下所有备份文件）
lcch scan-secrets --mask --restore ~/.claude/projects/<项目目录>

# 列出所有掩码备份
lcch scan-secrets --backup
```

`lcch scan-secrets --mask` 功能说明：
- 交互式选择要扫描的项目（按有效/无效/孤立项目分组显示）
- 项目列表显示真实路径和对应的 `.claude/projects` 缓存路径
- 有效项目（绿色）✓、无效项目（品红）✗、孤立项目（黄色）⚠
- 扫描完成后显示敏感信息类型分布
- 显示涉及文件列表（仅展示）
- 确认后自动替换项目下所有敏感信息
- 自动创建文件级备份（每个被修改的文件会创建 `.backup.<timestamp>` 备份）
- 支持通过 `--mask --restore <项目目录>` 恢复项目所有备份

`lcch scan-secrets --show` 输出说明：
- 只显示匹配的敏感信息本身，不包含上下文干扰
- 密钥显示完整内容，方便查看和复制

`lcch scan-secrets --backup` 功能说明：
- 显示所有项目的掩码备份统计信息
- 按项目分组显示备份列表
- 标记有效/无效项目状态
- 显示备份时间、文件大小等详细信息
- 提供恢复命令提示

`lcch scan-secrets --mask` 功能特性：

| 特性 | 说明 |
|------|------|
| 扫描范围 | `~/.claude/projects/<项目缓存目录>/` 下的所有支持格式文件 |
| 项目分组 | 有效项目（绿色）、无效项目（品红）、孤立项目（黄色） |
| 备份位置 | 原文件同级目录（`.backup.<timestamp>`） |
| 备份格式 | 每个文件独立的 `.backup.<timestamp>` 文件 |
| 替换规则 | 保留前4位，其余用 `****` 替代 |
| 项目级恢复 | `--restore <项目目录>` 恢复项目下所有备份 |
| 备份列表 | `--backup` 列出所有项目备份信息 |

支持的文件格式：`.json`, `.jsonc`, `.jsonl`, `.env`, `.yaml`, `.yml`, `.toml`, `.txt`, `.md`, `.ts`, `.js`, `.sh`

**检测的密钥类型：**

| 类型 | 说明 | 检测模式 |
|------|------|----------|
| Anthropic API Key | Anthropic/Claude API 密钥 | `sk-*` |
| OpenAI API Key | OpenAI API 密钥 | `sk-*` |
| GitHub Token | GitHub 访问令牌 | `ghp_*`, `gho_*`, `github_pat_*` |
| AWS Access Key | AWS 访问密钥 | `AKIA*` |
| AWS Secret Key | AWS 秘密密钥 | 40位Base64字符串 |
| Bearer Token | Bearer 认证令牌（含 JWT） | `Bearer <token>`, `eyJ*.**` |
| Database URL | 数据库连接字符串 | `mongodb://`, `postgres://`, `redis://` |
| Slack Token | Slack 访问令牌 | `xoxb-*` |
| Stripe API Key | Stripe 支付密钥 | `sk_live_*`, `pk_live_*` |
| API Key | 通用 API 密钥 | `*_API_KEY`, `*_APIKEY` |
| Private Key | 私钥文件 | `-----BEGIN PRIVATE KEY-----` |

**排除的示例值（避免误报）：**
- 占位符：`xxx`, `xxxx`, `placeholder`, `your_key_here`
- 示例关键字：`example`, `sample`, `test`, `demo`, `mock`, `fake`
- 通用值：`token`, `key`, `secret`, `password`, `abc`
- 标准 JWT 示例：`eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...`
- 测试密钥：`sk-test-*`, `Bearer token`, `token456`
- 模糊化内容：包含 `****` 或纯星号的值

**扫描位置：**
- `~/.claude/settings.json` - 全局设置
- `~/.claude/settings.json.bak` - 备份文件
- `~/.claude/projects/` - 项目会话数据
- `~/.claude/history.jsonl` - 历史会话记录
- `~/.claude/session-env/` - 会话环境变量

**输出示例：**

```
🔍 正在扫描缓存中的敏感信息...

⚠️ 发现 125 处敏感信息:

  🔑 Anthropic API Key (1 处)
     📄 ~/.claude/settings.json
       ├─ 匹配: sk-s********************cf91
       │  条数: 1
       │  行号: 3

  🔑 Bearer Token (94 处)
     📄 ~/.claude/projects/.../6a26982c-...-093cf.jsonl
       ├─ 匹配: Authorization: Bearer eyJh********************lSDQ
       │  条数: 22
       │  行号: 1175, 1180, 1185, 1244, 1262, 1341, 1354, 1362, 1363
       └─ 匹配: eyjhbgcioijiuzi1niisinr5cci6ikpxvcj9...
          条数: 5
          行号: 1366, 1809, 1945, 2081, 2160

  🔑 API Key (30 处)
     📄 ~/.claude/projects/.../79558259-...-d33a87c.jsonl
       └─ 匹配: AIza********************gPLY
          条数: 30
          行号: 962, 1157, 1210, 1256, 1302, ...

─────────────────────────────────────
  安全建议
─────────────────────────────────────
  1. 定期清理会话历史和 resume 数据
  2. 定期轮换 API 密钥
─────────────────────────────────────
```

**输出说明：**
- 敏感信息按类型分组显示（Anthropic API Key、Bearer Token、API Key 等）
- 同一文件中相同的敏感信息合并显示，行号以列表形式展示
- 默认显示模糊化的密钥（前4位和后4位，中间用 `*` 代替）
- 使用 `--show` 选项可查看完整内容（谨慎使用）
- 匹配内容、条数、行号纵向对齐显示，便于阅读

## 示例

```bash
# 查看所有项目（树形结构）
lcch projects list --tree

# 查看所有项目的会话历史（分类显示）
lcch projects list --sessions

# 查看所有项目的 resume 历史并删除选中的
lcch projects list --resume
lcch projects list --resume --delete-resumes

# 交互式选择清理无效项目
lcch projects clean

# 删除所有无效项目（带确认）
lcch projects clean --all

# 查看单个项目信息
lcch project /Users/lrk/workspace/my-project

# 查看单个项目的会话历史并删除选中的会话
lcch project /Users/lrk/workspace/my-project --sessions --delete-sessions

# 查看单个项目的 resume 历史
lcch project /Users/lrk/workspace/my-project --resume

# 导出项目会话（交互式选择）
lcch projects export

# 导出为文本格式到指定目录
lcch projects export --format text --output-dir ./exports

# 创建备份
lcch backup_config create

# 列出备份
lcch backup_config list

# 恢复指定备份
lcch backup_config restore .claude.json.backup.1234567890
lcch backup_config restore settings.json.backup.1234567890

# 删除指定备份
lcch backup_config delete .claude.json.backup.1234567890

# 列出所有 MCP 服务器
lcch mcp list

# 查看 MCP 服务器详情（交互式选择）
lcch mcp info

# 查看 MCP 服务器详情（显示敏感信息）
lcch mcp info --show

# 列出所有 hooks
lcch hooks list

# 查看配置统计
lcch config stats

# 查看缓存信息
lcch cache
lcch cache --json

# 扫描缓存中的敏感信息
lcch scan-secrets
lcch scan-secrets --show
```

## 注意事项

- `lcch projects list --tree` 以树形结构显示项目层级关系
- `lcch projects list --tree-verbose` 以树形结构显示，并显示每个项目的花费、Resume数、会话数、MCP数、Skills数、Hooks数、磁盘占用等统计信息
- `lcch projects list --verbose` 以列表形式显示详细统计信息（按花费排序，按有效/无效分组，完整路径）
- `lcch projects list --sessions` 分类显示有效项目（✓）、无效项目（✗）和孤立会话（⚠）
- `lcch projects list --resume` 分类显示所有项目的 resume 历史，一行显示：会话ID、创建时间→最后活动时间、消息数、磁盘大小、压缩次数
- `lcch projects list --resume --delete-resumes` 删除 resume 的交互流程：
  1. 显示项目汇总（有效/无效/孤立项目统计）
  2. 选择项目阶段：有效/无效项目默认不选中，孤立项目默认全选，按类型颜色区分（✓有效/✗无效/⚠孤立）
  3. 选择 resume 阶段：显示完整路径、Session ID、最后活动时间、消息数、文件大小，默认全选
  4. 确认删除：二次确认后执行删除
- 支持 `--filter valid|invalid|orphaned|all` 过滤项目类型
- `lcch projects clean` 默认使用交互式选择，支持多选和二次确认
- `--force` 会跳过所有确认直接删除，请谨慎使用
- 清理前会自动创建备份，可通过 `lcch backup_config restore` 恢复
- 备份文件按类型存储在 `~/.lcch/backups/config/` 和 `~/.lcch/backups/settings/` 目录中
- 备份文件名格式：`.claude.json.backup.<timestamp>` / `settings.json.backup.<timestamp>`
- `lcch project <path>` 支持相对路径和 `~` 符号（如 `lcch project ~/workspace/project`）
- `lcch mcp list` 按全局/项目级分类显示 MCP 服务器
- `lcch mcp info` 交互式查看 MCP 服务器详细配置
- `lcch hooks list` 按全局/项目级分类显示 hooks，命令内容完整显示不截断
- `lcch projects export` 支持导出会话为 JSON/Markdown/HTML/Text 格式，支持交互式选择：项目、会话（按时间排序）、角色（用户/助手）、内容类型（文本/工具调用/工具结果/思考过程），默认导出全部数据，内容完整保留不截断
- 导出默认保存到 `~/Desktop/lcch-exports`，可使用 `--output-dir` 指定目录
- `lcch scan-secrets` 扫描缓存中的敏感信息，输出按文件分组，相同敏感信息合并显示
- `lcch scan-secrets --mask` 扫描项目缓存目录中的敏感信息，交互式掩码替换，自动创建文件级备份
- `lcch scan-secrets --mask` 中项目按有效（绿色）/无效（品红）/孤立（黄色）分组显示
- `lcch scan-secrets --mask --restore <项目目录>` 恢复项目下所有备份文件
- `lcch scan-secrets --backup` 列出所有项目的掩码备份信息
- 敏感信息扫描会自动排除示例值（如 `xxx`, `placeholder`, `eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9`）以减少误报
