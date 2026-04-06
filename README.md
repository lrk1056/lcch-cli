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

# 显示详细信息
lcch projects list --verbose

# 扫描无效项目
lcch projects scan

# 预览清理（不实际删除）
lcch projects clean --dry-run

# 交互式选择删除（支持多选，二次确认）
lcch projects clean

# 删除所有无效项目（需要确认）
lcch projects clean --all

# 强制删除所有无效项目（不确认）
lcch projects clean --force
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

### 配置信息

```bash
# 显示配置文件路径
lcch config path

# 显示配置统计
lcch config stats
```

## 示例

```bash
# 查看所有项目（树形结构）
lcch projects list --tree

# 扫描并选择性清理无效项目
lcch projects scan
lcch projects clean             # 交互式选择，二次确认

# 删除所有无效项目（带确认）
lcch projects clean --all

# 预览清理效果
lcch projects clean --dry-run

# 创建备份
lcch backup_config create

# 列出备份
lcch backup_config list

# 恢复指定备份
lcch backup_config restore claude_config_backup.1234567890

# 查看配置统计
lcch config stats
```

## 注意事项

- `lcch projects list --tree` 以树形结构显示项目层级关系
- `lcch projects clean` 默认使用交互式选择，支持多选和二次确认
- `--force` 会跳过所有确认直接删除，请谨慎使用
- 清理前会自动创建备份，可通过 `lcch backup_config restore` 恢复
- 备份文件存储在 `~/.lcch/backups/` 目录中
- 备份文件名格式：`claude_config_backup.<timestamp>`
