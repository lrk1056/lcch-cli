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
/**
 * 打印项目会话历史（按有效/无效分类）
 */
async function printProjectSessions(config, result) {
    const sessions = await (0, scanner_1.readSessionHistory)();
    const sessionsByProject = (0, scanner_1.groupSessionsByProject)(sessions);
    // 扫描孤立会话（有session但没有project）
    const allSessionProjects = new Set(sessionsByProject.keys());
    const configProjects = new Set([...result.validProjects, ...result.invalidProjects]);
    const orphanedProjects = [];
    for (const projectPath of allSessionProjects) {
        if (!configProjects.has(projectPath)) {
            orphanedProjects.push(projectPath);
        }
    }
    // 按有效/无效分类
    const validSet = new Set(result.validProjects);
    // 打印有效项目的会话
    if (result.validProjects.length > 0) {
        console.log(chalk_1.default.green.bold(`\n✓ 有效项目 (${result.validProjects.length} 个):\n`));
        const sortedValid = [...result.validProjects].sort();
        for (const projectPath of sortedValid) {
            const projectSessions = sessionsByProject.get(projectPath) || [];
            printProjectSessionDetail(projectPath, true, projectSessions);
        }
    }
    // 打印无效项目的会话
    if (result.invalidProjects.length > 0) {
        console.log(chalk_1.default.red.bold(`\n✗ 无效项目 (${result.invalidProjects.length} 个):\n`));
        const sortedInvalid = [...result.invalidProjects].sort();
        for (const projectPath of sortedInvalid) {
            const projectSessions = sessionsByProject.get(projectPath) || [];
            printProjectSessionDetail(projectPath, false, projectSessions);
        }
    }
    // 打印孤立会话
    if (orphanedProjects.length > 0) {
        console.log(chalk_1.default.yellow.bold(`\n⚠ 孤立会话 (${orphanedProjects.length} 个 - 有记录但无配置):\n`));
        const sortedOrphaned = orphanedProjects.sort();
        for (const projectPath of sortedOrphaned) {
            const projectSessions = sessionsByProject.get(projectPath) || [];
            printProjectSessionDetail(projectPath, null, projectSessions);
        }
    }
    // 汇总
    console.log(chalk_1.default.bold('\n会话汇总:'));
    console.log(`  ${chalk_1.default.green('有效项目')}: ${result.validProjects.length}`);
    console.log(`  ${chalk_1.default.red('无效项目')}: ${result.invalidProjects.length}`);
    console.log(`  ${chalk_1.default.yellow('孤立会话')}: ${orphanedProjects.length}`);
    console.log(`  总计: ${result.totalCount + orphanedProjects.length}`);
}
/**
 * 打印单个项目的会话详情
 */
function printProjectSessionDetail(projectPath, isValid, projectSessions) {
    // 项目标题
    let statusIcon;
    let pathColor;
    if (isValid === true) {
        statusIcon = chalk_1.default.green('✓');
        pathColor = chalk_1.default.white;
    }
    else if (isValid === false) {
        statusIcon = chalk_1.default.red('✗');
        pathColor = chalk_1.default.gray;
    }
    else {
        statusIcon = chalk_1.default.yellow('⚠');
        pathColor = chalk_1.default.yellow;
    }
    const sessionCount = projectSessions.length;
    const countStr = sessionCount > 0 ? chalk_1.default.gray(`(${sessionCount} 条记录)`) : chalk_1.default.gray('(无记录)');
    console.log(`${statusIcon} ${pathColor(chalk_1.default.bold(projectPath))} ${countStr}`);
    // 显示会话记录（最多显示最近10条）
    if (projectSessions.length > 0) {
        const displaySessions = projectSessions.slice(0, 10);
        for (let i = 0; i < displaySessions.length; i++) {
            const session = displaySessions[i];
            const isLast = i === displaySessions.length - 1;
            const connector = isLast ? '└── ' : '├── ';
            const timeStr = chalk_1.default.gray(`[${(0, scanner_1.formatRelativeTime)(session.timestamp)}]`);
            const sessionIdStr = chalk_1.default.cyan(`[${session.sessionId}]`);
            const content = (0, scanner_1.truncateText)(session.display || '(空)', 50);
            console.log(`    ${connector}${timeStr} ${sessionIdStr} ${content}`);
        }
        // 如果还有更多，显示省略提示
        if (projectSessions.length > 10) {
            console.log(`    └── ${chalk_1.default.gray(`... 还有 ${projectSessions.length - 10} 条记录`)}`);
        }
    }
    console.log();
}
/**
 * 打印所有项目的 resume 历史（按有效/无效分类）
 */
async function printProjectResumes(config, result, allowDelete = false) {
    const validSet = new Set(result.validProjects);
    const allResumes = [];
    // 收集所有项目的 resume 信息
    for (const projectPath of [...result.validProjects, ...result.invalidProjects]) {
        const resumes = await (0, scanner_1.getProjectResumeInfo)(projectPath);
        if (resumes.length > 0) {
            allResumes.push({
                projectPath,
                isValid: validSet.has(projectPath),
                resumes,
            });
        }
    }
    if (allResumes.length === 0) {
        console.log(chalk_1.default.yellow('\n没有找到任何 resume 记录'));
        return;
    }
    // 按有效/无效分类显示
    const validResumes = allResumes.filter(r => r.isValid);
    const invalidResumes = allResumes.filter(r => !r.isValid);
    const allResumeChoices = [];
    // 打印有效项目的 resume
    if (validResumes.length > 0) {
        console.log(chalk_1.default.green.bold(`\n✓ 有效项目 (${validResumes.length} 个):\n`));
        for (const { projectPath, resumes } of validResumes) {
            console.log(`${chalk_1.default.green('✓')} ${chalk_1.default.bold(projectPath)} ${chalk_1.default.gray(`(${resumes.length} 个 resume)`)}`);
            resumes.forEach((resume, index) => {
                const isLast = index === resumes.length - 1;
                const connector = isLast ? '└── ' : '├── ';
                const sessionIdStr = chalk_1.default.cyan(`[${resume.sessionId}]`);
                const createdStr = chalk_1.default.gray(`创建: ${(0, scanner_1.formatRelativeTime)(resume.createdAt.getTime())}`);
                const lastActivityStr = chalk_1.default.gray(`最后活动: ${(0, scanner_1.formatRelativeTime)(resume.lastActivity.getTime())}`);
                const messagesStr = chalk_1.default.yellow(`${resume.messageCount} 条消息`);
                const compactStr = resume.compactCount > 0 ? chalk_1.default.magenta(` (${resume.compactCount} 次压缩)`) : '';
                const sizeStr = chalk_1.default.gray((0, backup_1.formatFileSize)(resume.fileSize));
                console.log(`    ${connector}${sessionIdStr}`);
                console.log(`        ${createdStr} | ${lastActivityStr}`);
                console.log(`        ${messagesStr}${compactStr} | ${sizeStr}`);
                // 添加到删除选项
                allResumeChoices.push({
                    name: `${projectPath} - [${resume.sessionId}] (${(0, scanner_1.formatRelativeTime)(resume.lastActivity.getTime())})`,
                    value: { projectPath, sessionId: resume.sessionId },
                    checked: false,
                });
            });
            console.log();
        }
    }
    // 打印无效项目的 resume
    if (invalidResumes.length > 0) {
        console.log(chalk_1.default.red.bold(`\n✗ 无效项目 (${invalidResumes.length} 个):\n`));
        for (const { projectPath, resumes } of invalidResumes) {
            console.log(`${chalk_1.default.red('✗')} ${chalk_1.default.gray(chalk_1.default.bold(projectPath))} ${chalk_1.default.gray(`(${resumes.length} 个 resume)`)}`);
            resumes.forEach((resume, index) => {
                const isLast = index === resumes.length - 1;
                const connector = isLast ? '└── ' : '├── ';
                const sessionIdStr = chalk_1.default.cyan(`[${resume.sessionId}]`);
                const createdStr = chalk_1.default.gray(`创建: ${(0, scanner_1.formatRelativeTime)(resume.createdAt.getTime())}`);
                const lastActivityStr = chalk_1.default.gray(`最后活动: ${(0, scanner_1.formatRelativeTime)(resume.lastActivity.getTime())}`);
                const messagesStr = chalk_1.default.yellow(`${resume.messageCount} 条消息`);
                const compactStr = resume.compactCount > 0 ? chalk_1.default.magenta(` (${resume.compactCount} 次压缩)`) : '';
                const sizeStr = chalk_1.default.gray((0, backup_1.formatFileSize)(resume.fileSize));
                console.log(`    ${connector}${sessionIdStr}`);
                console.log(`        ${createdStr} | ${lastActivityStr}`);
                console.log(`        ${messagesStr}${compactStr} | ${sizeStr}`);
                // 添加到删除选项（默认选中无效项目的 resume）
                allResumeChoices.push({
                    name: `${chalk_1.default.gray(projectPath)} - [${resume.sessionId}] (${(0, scanner_1.formatRelativeTime)(resume.lastActivity.getTime())})`,
                    value: { projectPath, sessionId: resume.sessionId },
                    checked: true,
                });
            });
            console.log();
        }
    }
    // 汇总
    const totalResumes = allResumes.reduce((sum, r) => sum + r.resumes.length, 0);
    console.log(chalk_1.default.bold('Resume 汇总:'));
    console.log(`  ${chalk_1.default.green('有效项目')}: ${validResumes.length} 个项目, ${validResumes.reduce((sum, r) => sum + r.resumes.length, 0)} 个 resume`);
    console.log(`  ${chalk_1.default.red('无效项目')}: ${invalidResumes.length} 个项目, ${invalidResumes.reduce((sum, r) => sum + r.resumes.length, 0)} 个 resume`);
    console.log(`  总计: ${totalResumes} 个 resume`);
    // 如果允许删除，提供删除功能
    if (allowDelete && allResumeChoices.length > 0) {
        console.log();
        const { selectedResumes } = await inquirer_1.default.prompt([{
                type: 'checkbox',
                name: 'selectedResumes',
                message: '选择要删除的 resume（空格选择，回车确认）:',
                choices: allResumeChoices,
                pageSize: 20,
            }]);
        if (selectedResumes.length === 0) {
            console.log(chalk_1.default.yellow('未选择任何 resume，操作已取消'));
            return;
        }
        const { confirm } = await inquirer_1.default.prompt([{
                type: 'confirm',
                name: 'confirm',
                message: chalk_1.default.red(`确认删除选中的 ${selectedResumes.length} 个 resume？`),
                default: false,
            }]);
        if (!confirm) {
            console.log(chalk_1.default.yellow('操作已取消'));
            return;
        }
        // 按项目分组删除
        const deleteByProject = new Map();
        for (const { projectPath, sessionId } of selectedResumes) {
            const set = deleteByProject.get(projectPath) || new Set();
            set.add(sessionId);
            deleteByProject.set(projectPath, set);
        }
        let totalDeleted = 0;
        for (const [projectPath, sessionIds] of deleteByProject) {
            const deleted = await (0, scanner_1.deleteProjectResumes)(projectPath, sessionIds);
            totalDeleted += deleted;
        }
        console.log(chalk_1.default.green(`✓ 成功删除 ${totalDeleted} 个 resume！`));
    }
}
const version = '1.0.0';
// ============================================================
// 主程序配置
// ============================================================
commander_1.program
    .name('lcch')
    .description('Claude Code Helper - 管理 Claude Code 配置的 CLI 工具')
    .version(version, '--version', '显示版本号')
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
    .option('--verbose', '显示详细信息', false)
    .option('--tree', '以树形结构显示', false)
    .option('--sessions', '显示每个项目的会话历史', false)
    .option('--resume', '显示每个项目的 resume 历史', false)
    .option('--delete-resumes', '删除选中的 resume（需配合 --resume 使用）', false)
    .action(async (options) => {
    try {
        const config = await (0, scanner_1.readConfig)();
        const result = await (0, scanner_1.scanProjects)(config);
        if (options.sessions) {
            // 显示会话历史
            await printProjectSessions(config, result);
            return;
        }
        if (options.resume) {
            // 显示 resume 历史
            await printProjectResumes(config, result, options.deleteResumes);
            return;
        }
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
    .option('--dry-run', '预览模式，不实际删除', false)
    .option('--force', '强制清理，不提示确认', false)
    .option('--all', '清理所有无效项目（默认行为）', false)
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
    .option('--force', '强制恢复，不提示确认', false)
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
// ============================================================
// project 子命令 - 单个项目管理
// ============================================================
const projectCmd = commander_1.program
    .command('project <path>')
    .description('管理单个 Claude Code 项目')
    .option('--sessions', '显示该项目的所有会话', false)
    .option('--delete-sessions', '删除选中的会话（需配合 --sessions 使用）', false)
    .option('--resume', '显示该项目的 resume 历史记录', false)
    .action(async (projectPath, options) => {
    try {
        const config = await (0, scanner_1.readConfig)();
        // 标准化路径（处理 ~ 符号）
        const expandedPath = projectPath.startsWith('~')
            ? path.join(os.homedir(), projectPath.slice(1))
            : projectPath;
        const absolutePath = path.resolve(expandedPath);
        // 检查路径是否存在
        const isValid = await fs.pathExists(absolutePath);
        // 获取项目的配置信息（如果存在）
        const projectConfig = config.projects[absolutePath];
        // 显示项目基本信息
        console.log(chalk_1.default.bold('\n项目信息:'));
        console.log(`  路径: ${absolutePath}`);
        console.log(`  状态: ${isValid ? chalk_1.default.green('有效') : chalk_1.default.red('无效')}`);
        if (projectConfig) {
            console.log(`  最后会话: ${projectConfig.lastSessionId || 'N/A'}`);
            console.log(`  花费: $${projectConfig.lastCost?.toFixed(4) || 0}`);
        }
        else {
            console.log(`  配置状态: ${chalk_1.default.yellow('未在 claude.json 中注册')}`);
        }
        // 如果指定了 --resume，显示 resume 历史
        if (options.resume) {
            const resumeInfos = await (0, scanner_1.getProjectResumeInfo)(absolutePath);
            console.log(chalk_1.default.bold(`\nResume 历史 (${resumeInfos.length} 个会话):\n`));
            if (resumeInfos.length === 0) {
                console.log(chalk_1.default.gray('  无 resume 记录'));
            }
            else {
                resumeInfos.forEach((info, index) => {
                    const isLast = index === resumeInfos.length - 1;
                    const connector = isLast ? '└── ' : '├── ';
                    const sessionIdStr = chalk_1.default.cyan(`[${info.sessionId}]`);
                    const createdStr = chalk_1.default.gray(`创建: ${(0, scanner_1.formatRelativeTime)(info.createdAt.getTime())}`);
                    const lastActivityStr = chalk_1.default.gray(`最后活动: ${(0, scanner_1.formatRelativeTime)(info.lastActivity.getTime())}`);
                    const messagesStr = chalk_1.default.yellow(`${info.messageCount} 条消息`);
                    const compactStr = info.compactCount > 0 ? chalk_1.default.magenta(` (${info.compactCount} 次压缩)`) : '';
                    const sizeStr = chalk_1.default.gray((0, backup_1.formatFileSize)(info.fileSize));
                    console.log(`  ${connector}${sessionIdStr}`);
                    console.log(`      ${createdStr}`);
                    console.log(`      ${lastActivityStr}`);
                    console.log(`      ${messagesStr}${compactStr} | ${sizeStr}`);
                });
            }
            console.log();
        }
        // 如果指定了 --sessions，显示会话历史
        if (options.sessions) {
            const sessions = await (0, scanner_1.readSessionHistory)();
            const sessionsByProject = (0, scanner_1.groupSessionsByProject)(sessions);
            const projectSessions = sessionsByProject.get(absolutePath) || [];
            console.log(chalk_1.default.bold(`\n会话历史 (${projectSessions.length} 条):\n`));
            if (projectSessions.length === 0) {
                console.log(chalk_1.default.gray('  无会话记录'));
                return;
            }
            // 显示所有会话
            projectSessions.forEach((session, index) => {
                const isLast = index === projectSessions.length - 1;
                const connector = isLast ? '└── ' : '├── ';
                const timeStr = chalk_1.default.gray(`[${(0, scanner_1.formatRelativeTime)(session.timestamp)}]`);
                const sessionIdStr = chalk_1.default.cyan(`[${session.sessionId}]`);
                const content = (0, scanner_1.truncateText)(session.display || '(空)', 50);
                console.log(`  ${connector}${timeStr} ${sessionIdStr} ${content}`);
            });
            // 如果指定了 --delete-sessions，删除选中的会话
            if (options.deleteSessions) {
                console.log();
                const { selectedSessions } = await inquirer_1.default.prompt([{
                        type: 'checkbox',
                        name: 'selectedSessions',
                        message: '选择要删除的会话（空格选择，回车确认）:',
                        choices: projectSessions.map(s => ({
                            name: `[${(0, scanner_1.formatRelativeTime)(s.timestamp)}] ${(0, scanner_1.truncateText)(s.display || '(空)', 40)}`,
                            value: s.sessionId,
                        })),
                        pageSize: 20,
                    }]);
                if (selectedSessions.length === 0) {
                    console.log(chalk_1.default.yellow('未选择任何会话，操作已取消'));
                    return;
                }
                const { confirm } = await inquirer_1.default.prompt([{
                        type: 'confirm',
                        name: 'confirm',
                        message: chalk_1.default.red(`确认删除选中的 ${selectedSessions.length} 条会话记录？`),
                        default: false,
                    }]);
                if (!confirm) {
                    console.log(chalk_1.default.yellow('操作已取消'));
                    return;
                }
                const deletedCount = await (0, scanner_1.deleteSessions)(new Set(selectedSessions));
                console.log(chalk_1.default.green(`✓ 成功删除 ${deletedCount} 条会话记录！`));
            }
        }
        console.log();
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