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

备份文件存储在 `~/.lcch/backups/` 目录中，文件名为 `claude_config_backup.<timestamp>`。

```bash
# 列出备份
lcch backup_config list

# 创建备份
lcch backup_config create

# 恢复备份（交互式选择）
lcch backup_config restore

# 恢复指定备份（按文件名）
lcch backup_config restore claude_config_backup.1234567890

# 删除备份（交互式选择）
lcch backup_config delete

# 删除指定备份（按文件名）
lcch backup_config delete claude_config_backup.1234567890
```

### MCP 服务器管理

```bash
# 列出所有 MCP 服务器（按全局/项目级分类显示）
lcch mcp list
```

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
lcch backup_config restore claude_config_backup.1234567890

# 删除指定备份
lcch backup_config delete claude_config_backup.1234567890

# 列出所有 MCP 服务器
lcch mcp list

# 列出所有 hooks
lcch hooks list

# 查看配置统计
lcch config stats
```

## 注意事项

- `lcch projects list --tree` 以树形结构显示项目层级关系
- `lcch projects list --tree-verbose` 以树形结构显示，并显示每个项目的花费、Resume数、会话数、MCP数、Skills数、Hooks数、磁盘占用等统计信息
- `lcch projects list --verbose` 以列表形式显示详细统计信息（按花费排序，按有效/无效分组，完整路径）
- `lcch projects list --sessions` 分类显示有效项目（✓）、无效项目（✗）和孤立会话（⚠）
- `lcch projects list --resume` 分类显示所有项目的 resume 历史，支持 `--delete-resumes` 删除选中项
- `lcch projects clean` 默认使用交互式选择，支持多选和二次确认
- `--force` 会跳过所有确认直接删除，请谨慎使用
- 清理前会自动创建备份，可通过 `lcch backup_config restore` 恢复
- 备份文件存储在 `~/.lcch/backups/` 目录中
- 备份文件名格式：`claude_config_backup.<timestamp>`
- `lcch project <path>` 支持相对路径和 `~` 符号（如 `lcch project ~/workspace/project`）
- `lcch mcp list` 按全局/项目级分类显示 MCP 服务器
- `lcch hooks list` 按全局/项目级分类显示 hooks
- `lcch projects export` 支持导出会话为 JSON/Markdown/HTML/Text 格式，支持交互式选择：项目、会话（按时间排序）、角色（用户/助手）、内容类型（文本/工具调用/工具结果/思考过程），默认导出全部数据，内容完整保留不截断
- 导出默认保存到 `~/Desktop/lcch-exports`，可使用 `--output-dir` 指定目录
