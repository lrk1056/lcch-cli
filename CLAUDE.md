# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## 项目概述

LCCH (Claude Code Helper) - 管理 Claude Code 配置 (`~/.claude.json`) 的 CLI 工具。

## 常用命令

### 开发
```bash
npm install          # 安装依赖
npm run build        # 编译 TypeScript
npm run dev <cmd>    # 开发运行（ts-node）
```

### 测试 CLI
```bash
# 编译后测试
node dist/index.js <command>

# 或使用 npm link 全局安装后
lcch <command>
```

## CLI 命令参考

```bash
lcch projects list              # 列出所有项目
lcch projects scan              # 扫描无效项目
lcch projects clean --dry-run   # 预览清理
lcch projects clean             # 执行清理

lcch backup list                # 列出备份
lcch backup create              # 创建备份
lcch backup restore             # 交互式恢复

lcch config path                # 配置文件路径
lcch config stats               # 配置统计
```

## 代码架构

### 项目结构
```
src/
├── index.ts      # CLI 入口，Commander 命令定义
├── scanner.ts    # 核心逻辑：读取/扫描/修改 claude.json
├── backup.ts     # 备份管理：创建/列出/恢复/删除
└── types.ts      # TypeScript 类型定义
```

### 关键模块职责

**scanner.ts**: 核心扫描逻辑
- `getConfigPath()`: 返回 `~/.claude.json` 路径
- `readConfig()`: 读取并解析配置
- `scanProjects()`: 遍历 projects，用 `fs.pathExists()` 检查路径有效性
- `removeProjects()`: 从配置中删除指定项目
- `writeConfig()`: 写回配置文件

**backup.ts**: 备份管理
- 备份命名格式: `.claude.json.backup.<timestamp>`
- 存储位置: `os.homedir()`
- `restoreBackup()`: 自动创建当前配置备份后再恢复

**index.ts**: CLI 界面
- 使用 Commander.js 实现两级命令结构
- 使用 inquirer.js 实现交互式选择
- 使用 chalk 进行彩色输出

### 数据流

```
用户命令 → index.ts → scanner.ts/backup.ts → fs-extra → ~/.claude.json
                ↓
            inquirer (交互确认)
```

## 依赖说明

- **commander**: CLI 框架，处理命令解析
- **inquirer**: 交互式提示
- **chalk**: 终端颜色输出
- **fs-extra**: Promise 风格的文件操作

## 注意事项

- 配置文件始终操作 `~/.claude.json`
- 清理操作前会自动创建备份
- 备份恢复时会先自动备份当前配置
- 命令不支持简写，必须使用完整命令名
