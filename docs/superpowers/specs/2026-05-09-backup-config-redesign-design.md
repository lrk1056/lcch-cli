# lcch backup_config 重构设计

## 背景

当前 `lcch backup_config` 只支持备份 `~/.claude.json` 单一文件。用户需要扩展为同时支持备份 `~/.claude/settings.json`，并改为交互式多选创建，list/delete 按类型分组显示。

## 目录结构

```text
~/.lcch/backups/
├── config/
│   ├── .claude.json.backup.1778294475452
│   └── .claude.json.backup_auto_before_restore
└── settings/
    ├── settings.json.backup.1778294475452
    └── settings.json.backup_auto_before_restore
```

## 文件名格式

| 类型 | 文件名 |
|------|--------|
| 主配置 | `.claude.json.backup.<timestamp>` |
| 主配置（自动备份） | `.claude.json.backup_auto_before_restore`（固定名称，覆盖旧备份） |
| Settings | `settings.json.backup.<timestamp>` |
| Settings（自动备份） | `settings.json.backup_auto_before_restore`（固定名称，覆盖旧备份） |

## 新增类型

```ts
type BackupTarget = 'config' | 'settings';
```

## 模块设计（src/backup.ts）

- `getBackupDir(target: BackupTarget)` — 返回 `backups/config/` 或 `backups/settings/`。
- `createBackup(target: BackupTarget)` — 为指定目标创建备份，内部确保目录存在，返回完整路径。
- `listBackups()` — 跨两个目录读取所有备份，每个文件附带类型标识，合并后按时间倒序返回。
- `restoreBackup(backupPath)` — 根据文件名前缀推断恢复目标（`.claude.json` → `~/.claude.json`，`settings.json` → `~/.claude/settings.json`）。恢复前先创建当前文件的自动备份。
- `deleteBackup(backupPath)` — 删除指定路径的备份。
- `getConfigSourcePath(target: BackupTarget)` — 辅助函数，返回目标对应的源文件路径。

## CLI 交互流程

### lcch backup_config create

交互式多选（checkbox），默认同时勾选两项：

```
✅ 选择要备份的文件（空格选择，回车确认）：
  [✓] ~/.claude.json
  [✓] ~/.claude/settings.json
→ 创建备份完成：
  ✓ .claude.json.backup.1778294475452
  ✓ settings.json.backup.1778294475452
```

支持 `--target config|settings` 参数直接指定，跳过交互。

### lcch backup_config list

按类型分组显示：

```
.claude.json 备份 (2个):
  1. .claude.json.backup.1778294475452      📅 2025-05-09  📦 15.2 KB
  2. .claude.json.backup_auto_before_restore  📅 2025-05-09  📦 15.1 KB（自动备份）

settings.json 备份 (1个):
  1. settings.json.backup.1778294475452     📅 2025-05-09  📦 2.1 KB
```

支持 `--target config|settings` 参数过滤。

### lcch backup_config restore

交互式单选（list），平铺显示所有备份（混合排序）：

```
选择要恢复的备份：
  1. .claude.json.backup.1778294475452 (主配置, 2025-05-09, 15.2 KB)
  2. settings.json.backup.1778294475452 (Settings, 2025-05-09, 2.1 KB)
...
→ 恢复前已创建自动备份: .claude.json.backup_auto_before_restore（覆盖旧备份）
→ 恢复完成
```

支持 `restore <filename>` 直接恢复：通过文件名前缀推断类型，去对应目录查找完整路径。

### lcch backup_config delete

交互式多选（checkbox），按类型分组：

```
.claude.json 备份:
  [ ] .claude.json.backup.1778294475452
  [✓] .claude.json.backup_auto_before_restore

settings.json 备份:
  [ ] settings.json.backup.1778294475452
```

支持 `delete <filename>` 直接删除：通过文件名前缀推断类型，去对应目录查找完整路径。

## 命令行参数汇总

| 命令 | 参数 | 说明 |
|------|------|------|
| `create` | 无 | 交互式多选，默认全选 |
| `create` | `--target config` | 只备份 `.claude.json` |
| `create` | `--target settings` | 只备份 `settings.json` |
| `list` | 无 | 列出所有，按类型分组 |
| `list` | `--target config` | 只列出 `.claude.json` 备份 |
| `list` | `--target settings` | 只列出 `settings.json` 备份 |
| `restore` | 无 | 交互式单选 |
| `restore` | `<filename>` | 直接恢复 |
| `restore` | `<filename> --force` | 强制恢复（不提示） |
| `delete` | 无 | 交互式多选，按类型分组 |
| `delete` | `<filename>` | 直接删除（需确认） |

## 影响范围

- `src/types.ts` — 新增 `BackupTarget` 类型
- `src/backup.ts` — 核心逻辑重构：目录区分、文件名格式、恢复源推断
- `src/index.ts` — CLI 命令交互流程全面更新：create 多选、list 分组、restore/delete 分组显示
- `src/backup.test.ts` — 测试重构
- `README.md` / `CLAUDE.md` — 文档更新

## 边界情况

- 如果某个目录不存在，list 时跳过该类型显示。
- `restore <filename>` 时如果文件名前缀无法匹配 `config` 或 `settings`，提示错误。
- 恢复前自动备份始终保存到对应类型的目录中。
- 直接删除/恢复时，若文件不存在，提示错误并退出。
- 恢复前的自动备份使用固定名称（无时间戳），每次恢复直接覆盖旧自动备份，每个类型始终只保留一份。
