#!/usr/bin/env node
"use strict";
/**
 * LCCH - Claude Code Helper
 * 管理 Claude Code 配置的 CLI 工具
 *
 * 使用方式: lcch <command> [options]
 */
var __createBinding = (this && this.__createBinding) || (Object.create ? (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    var desc = Object.getOwnPropertyDescriptor(m, k);
    if (!desc || ("get" in desc ? !m.__esModule : desc.writable || desc.configurable)) {
      desc = { enumerable: true, get: function() { return m[k]; } };
    }
    Object.defineProperty(o, k2, desc);
}) : (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    o[k2] = m[k];
}));
var __setModuleDefault = (this && this.__setModuleDefault) || (Object.create ? (function(o, v) {
    Object.defineProperty(o, "default", { enumerable: true, value: v });
}) : function(o, v) {
    o["default"] = v;
});
var __importStar = (this && this.__importStar) || (function () {
    var ownKeys = function(o) {
        ownKeys = Object.getOwnPropertyNames || function (o) {
            var ar = [];
            for (var k in o) if (Object.prototype.hasOwnProperty.call(o, k)) ar[ar.length] = k;
            return ar;
        };
        return ownKeys(o);
    };
    return function (mod) {
        if (mod && mod.__esModule) return mod;
        var result = {};
        if (mod != null) for (var k = ownKeys(mod), i = 0; i < k.length; i++) if (k[i] !== "default") __createBinding(result, mod, k[i]);
        __setModuleDefault(result, mod);
        return result;
    };
})();
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const commander_1 = require("commander");
const chalk_1 = __importDefault(require("chalk"));
const inquirer_1 = __importDefault(require("inquirer"));
const path = __importStar(require("path"));
const fs = __importStar(require("fs-extra"));
const os = __importStar(require("os"));
const scanner_1 = require("./scanner");
const backup_1 = require("./backup");
const version = '1.0.0';
// ============================================================
// 主程序配置
// ============================================================
commander_1.program
    .name('lcch')
    .description('Claude Code Helper - 管理 Claude Code 配置的 CLI 工具')
    .version(version, '-v, --version', '显示版本号')
    .usage('<command> [options]')
    .addHelpText('after', `
${chalk_1.default.bold('示例:')}
  ${chalk_1.default.cyan('lcch projects scan')}           扫描无效项目
  ${chalk_1.default.cyan('lcch projects clean')}          清理无效项目
  ${chalk_1.default.cyan('lcch projects list')}           列出所有项目
  ${chalk_1.default.cyan('lcch backup_config list')}       列出备份
  ${chalk_1.default.cyan('lcch backup_config create')}     手动创建备份
  ${chalk_1.default.cyan('lcch config path')}             显示配置文件路径
`);
// ============================================================
// projects 子命令 - 项目管理
// ============================================================
const projectsCmd = commander_1.program
    .command('projects')
    .description('管理 Claude Code 项目');
// lcch projects scan - 扫描无效项目
projectsCmd
    .command('scan')
    .description('扫描并显示无效项目')
    .action(async () => {
    try {
        const spinner = createSpinner('正在扫描项目...');
        spinner.start();
        const config = await (0, scanner_1.readConfig)();
        const result = await (0, scanner_1.scanProjects)(config);
        spinner.stop();
        printScanResult(result);
    }
    catch (error) {
        console.error(chalk_1.default.red(`错误: ${error.message}`));
        process.exit(1);
    }
});
// lcch projects list - 列出所有项目
projectsCmd
    .command('list')
    .description('列出所有项目')
    .option('-v, --verbose', '显示详细信息', false)
    .option('-t, --tree', '以树形结构显示', false)
    .action(async (options) => {
    try {
        const config = await (0, scanner_1.readConfig)();
        const result = await (0, scanner_1.scanProjects)(config);
        if (options.tree) {
            // 树形结构显示
            console.log(chalk_1.default.bold(`\n共 ${result.totalCount} 个项目:\n`));
            const allProjects = [...result.validProjects, ...result.invalidProjects];
            const tree = (0, scanner_1.buildProjectTree)(allProjects);
            const validSet = new Set(result.validProjects);
            const invalidSet = new Set(result.invalidProjects);
            (0, scanner_1.printProjectTree)(tree, '', true, validSet, invalidSet);
            console.log();
            printSummary(result);
            return;
        }
        console.log(chalk_1.default.bold(`\n共 ${result.totalCount} 个项目:\n`));
        // 显示有效项目
        if (result.validProjects.length > 0) {
            console.log(chalk_1.default.green.bold('有效项目:'));
            for (const projectPath of result.validProjects) {
                const info = (0, scanner_1.getProjectInfo)(config, projectPath);
                console.log(`  ${chalk_1.default.green('✓')} ${projectPath}`);
                if (options.verbose && info) {
                    console.log(`    最后会话: ${info.lastSessionId || 'N/A'}`);
                    console.log(`    花费: $${info.lastCost?.toFixed(4) || 0}`);
                }
            }
            console.log();
        }
        // 显示无效项目
        if (result.invalidProjects.length > 0) {
            console.log(chalk_1.default.red.bold('无效项目（路径不存在）:'));
            for (const projectPath of result.invalidProjects) {
                const info = (0, scanner_1.getProjectInfo)(config, projectPath);
                console.log(`  ${chalk_1.default.red('✗')} ${projectPath}`);
                if (options.verbose && info) {
                    console.log(`    最后会话: ${info.lastSessionId || 'N/A'}`);
                    console.log(`    花费: $${info.lastCost?.toFixed(4) || 0}`);
                }
            }
            console.log();
        }
        printSummary(result);
    }
    catch (error) {
        console.error(chalk_1.default.red(`错误: ${error.message}`));
        process.exit(1);
    }
});
// lcch projects clean - 清理无效项目
projectsCmd
    .command('clean')
    .description('清理无效项目')
    .option('-d, --dry-run', '预览模式，不实际删除', false)
    .option('-f, --force', '强制清理，不提示确认', false)
    .option('-a, --all', '清理所有无效项目（默认行为）', false)
    .action(async (options) => {
    try {
        const config = await (0, scanner_1.readConfig)();
        const result = await (0, scanner_1.scanProjects)(config);
        if (result.invalidProjects.length === 0) {
            console.log(chalk_1.default.green('没有发现无效项目，无需清理！'));
            return;
        }
        printScanResult(result);
        if (options.dryRun) {
            console.log(chalk_1.default.yellow('\n【预览模式】以上项目将被删除（实际未执行）'));
            return;
        }
        let projectsToDelete;
        if (options.force) {
            // 强制模式：直接删除所有无效项目
            projectsToDelete = result.invalidProjects;
        }
        else if (options.all) {
            // 删除所有，但需要确认
            projectsToDelete = result.invalidProjects;
            const { confirm } = await inquirer_1.default.prompt([{
                    type: 'confirm',
                    name: 'confirm',
                    message: chalk_1.default.red(`确认删除所有 ${projectsToDelete.length} 个无效项目？`),
                    default: false,
                }]);
            if (!confirm) {
                console.log(chalk_1.default.yellow('操作已取消'));
                return;
            }
        }
        else {
            // 交互式选择要删除的项目
            const { selectedProjects } = await inquirer_1.default.prompt([{
                    type: 'checkbox',
                    name: 'selectedProjects',
                    message: '选择要删除的无效项目（空格选择，回车确认，a 全选）:',
                    choices: result.invalidProjects.map(p => ({
                        name: p,
                        value: p,
                        checked: false,
                    })),
                    pageSize: 20,
                }]);
            if (selectedProjects.length === 0) {
                console.log(chalk_1.default.yellow('未选择任何项目，操作已取消'));
                return;
            }
            projectsToDelete = selectedProjects;
            // 确认删除
            const { confirm } = await inquirer_1.default.prompt([{
                    type: 'confirm',
                    name: 'confirm',
                    message: chalk_1.default.red(`确认删除选中的 ${projectsToDelete.length} 个项目？`),
                    default: false,
                }]);
            if (!confirm) {
                console.log(chalk_1.default.yellow('操作已取消'));
                return;
            }
        }
        // 创建备份
        const backupPath = await (0, backup_1.createBackup)();
        console.log(chalk_1.default.green(`\n✓ 已创建备份: ${path.basename(backupPath)}`));
        console.log(chalk_1.default.gray(`  恢复命令: lcch backup_config restore ${path.basename(backupPath)}`));
        // 执行删除
        (0, scanner_1.removeProjects)(config, projectsToDelete);
        await (0, scanner_1.writeConfig)(config);
        console.log(chalk_1.default.green(`✓ 成功清理 ${projectsToDelete.length} 个项目！`));
        console.log(chalk_1.default.gray(`  恢复命令: lcch backup_config restore ${path.basename(backupPath)}`));
        console.log(chalk_1.default.gray(`  剩余 ${result.totalCount - projectsToDelete.length} 个项目`));
    }
    catch (error) {
        console.error(chalk_1.default.red(`错误: ${error.message}`));
        process.exit(1);
    }
});
// ============================================================
// backup 子命令 - 备份管理
// ============================================================
const backupCmd = commander_1.program
    .command('backup_config')
    .description('管理 Claude Code 配置备份');
// lcch backup_config list - 列出备份
backupCmd
    .command('list')
    .description('列出所有备份文件')
    .action(async () => {
    try {
        const backups = await (0, backup_1.listBackups)();
        if (backups.length === 0) {
            console.log(chalk_1.default.yellow('没有找到备份文件'));
            return;
        }
        console.log(chalk_1.default.bold(`\n共 ${backups.length} 个备份文件:\n`));
        backups.forEach((backup, index) => {
            console.log(`${index + 1}. ${chalk_1.default.cyan(backup.filename)}`);
            console.log(`   ${chalk_1.default.gray('创建时间:')} ${(0, scanner_1.formatDate)(backup.createdAt)}`);
            console.log(`   ${chalk_1.default.gray('大小:')} ${(0, backup_1.formatFileSize)(backup.size)}`);
            console.log();
        });
    }
    catch (error) {
        console.error(chalk_1.default.red(`错误: ${error.message}`));
        process.exit(1);
    }
});
// lcch backup_config create - 手动创建备份
backupCmd
    .command('create')
    .description('手动创建配置备份')
    .action(async () => {
    try {
        const spinner = createSpinner('正在创建备份...');
        spinner.start();
        const backupPath = await (0, backup_1.createBackup)();
        spinner.stop();
        console.log(chalk_1.default.green(`✓ 备份已创建: ${path.basename(backupPath)}`));
        console.log(chalk_1.default.gray(`  完整路径: ${backupPath}`));
    }
    catch (error) {
        console.error(chalk_1.default.red(`错误: ${error.message}`));
        process.exit(1);
    }
});
// lcch backup_config restore - 恢复备份
backupCmd
    .command('restore [file]')
    .description('恢复配置备份')
    .option('-f, --force', '强制恢复，不提示确认', false)
    .action(async (file, options) => {
    try {
        let backupPath;
        if (file) {
            // 使用指定的文件
            if (path.isAbsolute(file)) {
                backupPath = file;
            }
            else {
                // 如果在 .lcch/backups 目录中，直接引用
                const backupDir = path.join(os.homedir(), '.lcch', 'backups');
                backupPath = path.join(backupDir, file);
            }
        }
        else {
            // 交互式选择
            const backups = await (0, backup_1.listBackups)();
            if (backups.length === 0) {
                console.log(chalk_1.default.yellow('没有找到备份文件'));
                return;
            }
            const { selectedBackup } = await inquirer_1.default.prompt([{
                    type: 'list',
                    name: 'selectedBackup',
                    message: '选择要恢复的备份:',
                    choices: backups.map(b => ({
                        name: `${b.filename} (${(0, scanner_1.formatDate)(b.createdAt)}, ${(0, backup_1.formatFileSize)(b.size)})`,
                        value: b.path,
                    })),
                }]);
            backupPath = selectedBackup;
        }
        if (!await fs.pathExists(backupPath)) {
            console.error(chalk_1.default.red(`备份文件不存在: ${backupPath}`));
            process.exit(1);
        }
        if (!options.force) {
            const { confirm } = await inquirer_1.default.prompt([{
                    type: 'confirm',
                    name: 'confirm',
                    message: chalk_1.default.yellow(`确认从 ${path.basename(backupPath)} 恢复配置？`),
                    default: false,
                }]);
            if (!confirm) {
                console.log(chalk_1.default.yellow('操作已取消'));
                return;
            }
        }
        await (0, backup_1.restoreBackup)(backupPath);
        console.log(chalk_1.default.green(`✓ 配置已成功恢复！`));
        console.log(chalk_1.default.gray(`  提示: 如需恢复，可使用 lcch backup_config restore`));
    }
    catch (error) {
        console.error(chalk_1.default.red(`错误: ${error.message}`));
        process.exit(1);
    }
});
// lcch backup_config delete - 删除备份
backupCmd
    .command('delete [file]')
    .description('删除备份文件')
    .action(async (file) => {
    try {
        let backupPath;
        if (file) {
            if (path.isAbsolute(file)) {
                backupPath = file;
            }
            else {
                // 如果在 .lcch/backups 目录中，直接引用
                const backupDir = path.join(os.homedir(), '.lcch', 'backups');
                backupPath = path.join(backupDir, file);
            }
            const { confirm } = await inquirer_1.default.prompt([{
                    type: 'confirm',
                    name: 'confirm',
                    message: `确认删除 ${path.basename(backupPath)}？`,
                    default: false,
                }]);
            if (!confirm) {
                console.log(chalk_1.default.yellow('操作已取消'));
                return;
            }
            await (0, backup_1.deleteBackup)(backupPath);
            console.log(chalk_1.default.green('✓ 备份已删除'));
            console.log(chalk_1.default.gray(`  提示: 如需恢复，可使用 lcch backup_config restore`));
        }
        else {
            // 交互式选择多个
            const backups = await (0, backup_1.listBackups)();
            if (backups.length === 0) {
                console.log(chalk_1.default.yellow('没有找到备份文件'));
                return;
            }
            const { selectedBackups } = await inquirer_1.default.prompt([{
                    type: 'checkbox',
                    name: 'selectedBackups',
                    message: '选择要删除的备份（空格选择，回车确认）:',
                    choices: backups.map(b => ({
                        name: `${b.filename} (${(0, scanner_1.formatDate)(b.createdAt)})`,
                        value: b.path,
                    })),
                }]);
            if (selectedBackups.length === 0) {
                console.log(chalk_1.default.yellow('未选择任何备份'));
                return;
            }
            const { confirm } = await inquirer_1.default.prompt([{
                    type: 'confirm',
                    name: 'confirm',
                    message: chalk_1.default.red(`确认删除选中的 ${selectedBackups.length} 个备份？`),
                    default: false,
                }]);
            if (!confirm) {
                console.log(chalk_1.default.yellow('操作已取消'));
                return;
            }
            for (const bp of selectedBackups) {
                await (0, backup_1.deleteBackup)(bp);
            }
            console.log(chalk_1.default.green(`✓ 已删除 ${selectedBackups.length} 个备份`));
            console.log(chalk_1.default.gray(`  提示: 如需恢复，可使用 lcch backup_config restore`));
        }
    }
    catch (error) {
        console.error(chalk_1.default.red(`错误: ${error.message}`));
        process.exit(1);
    }
});
// ============================================================
// config 子命令 - 配置管理
// ============================================================
const configCmd = commander_1.program
    .command('config')
    .description('查看 Claude Code 配置信息');
// lcch config path - 显示配置文件路径
configCmd
    .command('path')
    .description('显示配置文件路径')
    .action(() => {
    const configPath = (0, scanner_1.getConfigPath)();
    console.log(chalk_1.default.bold('配置文件路径:'));
    console.log(`  ${configPath}`);
    if (fs.existsSync(configPath)) {
        const stats = fs.statSync(configPath);
        console.log(chalk_1.default.gray(`\n文件大小: ${(0, backup_1.formatFileSize)(stats.size)}`));
        console.log(chalk_1.default.gray(`修改时间: ${(0, scanner_1.formatDate)(stats.mtime)}`));
    }
    else {
        console.log(chalk_1.default.yellow('\n配置文件不存在'));
    }
});
// lcch config stats - 显示配置统计
configCmd
    .command('stats')
    .description('显示配置统计信息')
    .action(async () => {
    try {
        const config = await (0, scanner_1.readConfig)();
        const result = await (0, scanner_1.scanProjects)(config);
        console.log(chalk_1.default.bold('\n配置统计:\n'));
        console.log(`  总项目数:     ${result.totalCount}`);
        console.log(chalk_1.default.green(`  有效项目:     ${result.validCount}`));
        console.log(chalk_1.default.red(`  无效项目:     ${result.invalidCount}`));
        console.log(`  MCP 服务器:   ${Object.keys(config.mcpServers || {}).length}`);
        console.log(`  启动次数:     ${config.numStartups || 0}`);
        if (config.firstStartTime) {
            console.log(`  首次启动:     ${(0, scanner_1.formatDate)(new Date(config.firstStartTime))}`);
        }
    }
    catch (error) {
        console.error(chalk_1.default.red(`错误: ${error.message}`));
        process.exit(1);
    }
});
function createSpinner(text) {
    let spinner = null;
    const frames = ['⠋', '⠙', '⠹', '⠸', '⠼', '⠴', '⠦', '⠧', '⠇', '⠏'];
    let index = 0;
    return {
        start: () => {
            process.stdout.write(`${frames[0]} ${text}`);
            spinner = setInterval(() => {
                index = (index + 1) % frames.length;
                process.stdout.write(`\r${frames[index]} ${text}`);
            }, 80);
        },
        stop: () => {
            if (spinner) {
                clearInterval(spinner);
                process.stdout.write(`\r✓ ${text}\n`);
            }
        },
    };
}
function printScanResult(result) {
    console.log(chalk_1.default.bold('\n扫描结果:'));
    console.log(`  总项目数: ${result.totalCount}`);
    console.log(chalk_1.default.green(`  有效项目: ${result.validCount}`));
    console.log(chalk_1.default.red(`  无效项目: ${result.invalidCount}`));
    if (result.invalidProjects.length > 0) {
        console.log(chalk_1.default.red.bold('\n无效项目列表:'));
        result.invalidProjects.forEach((project, index) => {
            console.log(`  ${index + 1}. ${chalk_1.default.red(project)}`);
        });
    }
}
function printSummary(result) {
    console.log(chalk_1.default.bold('\n汇总:'));
    console.log(`  ${chalk_1.default.green('✓')} 有效: ${result.validCount}`);
    console.log(`  ${chalk_1.default.red('✗')} 无效: ${result.invalidCount}`);
    console.log(`  总计: ${result.totalCount}`);
    if (result.invalidCount > 0) {
        console.log(chalk_1.default.yellow(`\n提示: 使用 ${chalk_1.default.cyan('lcch projects clean')} 清理无效项目`));
    }
}
// 运行程序
commander_1.program.parse();
//# sourceMappingURL=index.js.map