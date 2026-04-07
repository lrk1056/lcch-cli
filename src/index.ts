#!/usr/bin/env node

/**
 * LCCH - Claude Code Helper
 * 管理 Claude Code 配置的 CLI 工具
 *
 * 使用方式: lcch <command> [options]
 */

import { program } from 'commander';
import chalk from 'chalk';
import inquirer from 'inquirer';
import * as path from 'path';
import * as fs from 'fs-extra';
import * as os from 'os';
import {
  readConfig,
  writeConfig,
  scanProjects,
  getConfigPath,
  removeProjects,
  getProjectInfo,
  formatDate,
  buildProjectTree,
  printProjectTree,
  readSessionHistory,
  groupSessionsByProject,
  formatRelativeTime,
  truncateText,
  deleteSessions,
  getProjectResumeInfo,
  deleteProjectResumes,
  calculateGlobalStats,
  getAllMcpServers,
  groupMcpServersByScope,
  getAllHooksWithScope,
  groupHooksByScope,
} from './scanner';
import {
  createBackup,
  listBackups,
  restoreBackup,
  deleteBackup,
  formatFileSize,
} from './backup';
import type { ScanResult } from './types';
import type { SessionHistory } from './scanner';

/**
 * 打印项目会话历史（按有效/无效分类）
 */
async function printProjectSessions(config: any, result: ScanResult): Promise<void> {
  const sessions = await readSessionHistory();
  const sessionsByProject = groupSessionsByProject(sessions);

  // 扫描孤立会话（有session但没有project）
  const allSessionProjects = new Set(sessionsByProject.keys());
  const configProjects = new Set([...result.validProjects, ...result.invalidProjects]);
  const orphanedProjects: string[] = [];

  for (const projectPath of allSessionProjects) {
    if (!configProjects.has(projectPath)) {
      orphanedProjects.push(projectPath);
    }
  }

  // 按有效/无效分类
  const validSet = new Set(result.validProjects);

  // 打印有效项目的会话
  if (result.validProjects.length > 0) {
    console.log(chalk.green.bold(`\n✓ 有效项目 (${result.validProjects.length} 个):\n`));

    const sortedValid = [...result.validProjects].sort();
    for (const projectPath of sortedValid) {
      const projectSessions = sessionsByProject.get(projectPath) || [];
      printProjectSessionDetail(projectPath, true, projectSessions);
    }
  }

  // 打印无效项目的会话
  if (result.invalidProjects.length > 0) {
    console.log(chalk.red.bold(`\n✗ 无效项目 (${result.invalidProjects.length} 个):\n`));

    const sortedInvalid = [...result.invalidProjects].sort();
    for (const projectPath of sortedInvalid) {
      const projectSessions = sessionsByProject.get(projectPath) || [];
      printProjectSessionDetail(projectPath, false, projectSessions);
    }
  }

  // 打印孤立会话
  if (orphanedProjects.length > 0) {
    console.log(chalk.yellow.bold(`\n⚠ 孤立会话 (${orphanedProjects.length} 个 - 有记录但无配置):\n`));

    const sortedOrphaned = orphanedProjects.sort();
    for (const projectPath of sortedOrphaned) {
      const projectSessions = sessionsByProject.get(projectPath) || [];
      printProjectSessionDetail(projectPath, null, projectSessions);
    }
  }

  // 汇总
  console.log(chalk.bold('\n会话汇总:'));
  console.log(`  ${chalk.green('有效项目')}: ${result.validProjects.length}`);
  console.log(`  ${chalk.red('无效项目')}: ${result.invalidProjects.length}`);
  console.log(`  ${chalk.yellow('孤立会话')}: ${orphanedProjects.length}`);
  console.log(`  总计: ${result.totalCount + orphanedProjects.length}`);
}

/**
 * 打印单个项目的会话详情
 */
function printProjectSessionDetail(
  projectPath: string,
  isValid: boolean | null,
  projectSessions: SessionHistory[]
): void {
  // 项目标题
  let statusIcon: string;
  let pathColor: (text: string) => string;

  if (isValid === true) {
    statusIcon = chalk.green('✓');
    pathColor = chalk.white;
  } else if (isValid === false) {
    statusIcon = chalk.red('✗');
    pathColor = chalk.gray;
  } else {
    statusIcon = chalk.yellow('⚠');
    pathColor = chalk.yellow;
  }

  const sessionCount = projectSessions.length;
  const countStr = sessionCount > 0 ? chalk.gray(`(${sessionCount} 条记录)`) : chalk.gray('(无记录)');

  console.log(`${statusIcon} ${pathColor(chalk.bold(projectPath))} ${countStr}`);

  // 显示会话记录（最多显示最近10条）
  if (projectSessions.length > 0) {
    const displaySessions = projectSessions.slice(0, 10);
    for (let i = 0; i < displaySessions.length; i++) {
      const session = displaySessions[i];
      const isLast = i === displaySessions.length - 1;
      const connector = isLast ? '└── ' : '├── ';
      const timeStr = chalk.gray(`[${formatRelativeTime(session.timestamp)}]`);
      const sessionIdStr = chalk.cyan(`[${session.sessionId}]`);
      const content = truncateText(session.display || '(空)', 50);
      console.log(`    ${connector}${timeStr} ${sessionIdStr} ${content}`);
    }

    // 如果还有更多，显示省略提示
    if (projectSessions.length > 10) {
      console.log(`    └── ${chalk.gray(`... 还有 ${projectSessions.length - 10} 条记录`)}`);
    }
  }

  console.log();
}

/**
 * 打印所有项目的 resume 历史（按有效/无效分类）
 */
async function printProjectResumes(config: any, result: ScanResult, allowDelete: boolean = false): Promise<void> {
  const validSet = new Set(result.validProjects);
  const allResumes: Array<{
    projectPath: string;
    isValid: boolean;
    resumes: Awaited<ReturnType<typeof getProjectResumeInfo>>;
  }> = [];

  // 收集所有项目的 resume 信息
  for (const projectPath of [...result.validProjects, ...result.invalidProjects]) {
    const resumes = await getProjectResumeInfo(projectPath);
    if (resumes.length > 0) {
      allResumes.push({
        projectPath,
        isValid: validSet.has(projectPath),
        resumes,
      });
    }
  }

  if (allResumes.length === 0) {
    console.log(chalk.yellow('\n没有找到任何 resume 记录'));
    return;
  }

  // 按有效/无效分类显示
  const validResumes = allResumes.filter(r => r.isValid);
  const invalidResumes = allResumes.filter(r => !r.isValid);

  const allResumeChoices: Array<{
    name: string;
    value: { projectPath: string; sessionId: string };
    checked: boolean;
  }> = [];

  // 打印有效项目的 resume
  if (validResumes.length > 0) {
    console.log(chalk.green.bold(`\n✓ 有效项目 (${validResumes.length} 个):\n`));

    for (const { projectPath, resumes } of validResumes) {
      console.log(`${chalk.green('✓')} ${chalk.bold(projectPath)} ${chalk.gray(`(${resumes.length} 个 resume)`)}`);

      resumes.forEach((resume, index) => {
        const isLast = index === resumes.length - 1;
        const connector = isLast ? '└── ' : '├── ';
        const sessionIdStr = chalk.cyan(`[${resume.sessionId}]`);
        const createdStr = chalk.gray(`创建: ${formatRelativeTime(resume.createdAt.getTime())}`);
        const lastActivityStr = chalk.gray(`最后活动: ${formatRelativeTime(resume.lastActivity.getTime())}`);
        const messagesStr = chalk.yellow(`${resume.messageCount} 条消息`);
        const compactStr = resume.compactCount > 0 ? chalk.magenta(` (${resume.compactCount} 次压缩)`) : '';
        const sizeStr = chalk.gray(formatFileSize(resume.fileSize));

        console.log(`    ${connector}${sessionIdStr}`);
        console.log(`        ${createdStr} | ${lastActivityStr}`);
        console.log(`        ${messagesStr}${compactStr} | ${sizeStr}`);

        // 添加到删除选项
        allResumeChoices.push({
          name: `${projectPath} - [${resume.sessionId}] (${formatRelativeTime(resume.lastActivity.getTime())})`,
          value: { projectPath, sessionId: resume.sessionId },
          checked: false,
        });
      });
      console.log();
    }
  }

  // 打印无效项目的 resume
  if (invalidResumes.length > 0) {
    console.log(chalk.red.bold(`\n✗ 无效项目 (${invalidResumes.length} 个):\n`));

    for (const { projectPath, resumes } of invalidResumes) {
      console.log(`${chalk.red('✗')} ${chalk.gray(chalk.bold(projectPath))} ${chalk.gray(`(${resumes.length} 个 resume)`)}`);

      resumes.forEach((resume, index) => {
        const isLast = index === resumes.length - 1;
        const connector = isLast ? '└── ' : '├── ';
        const sessionIdStr = chalk.cyan(`[${resume.sessionId}]`);
        const createdStr = chalk.gray(`创建: ${formatRelativeTime(resume.createdAt.getTime())}`);
        const lastActivityStr = chalk.gray(`最后活动: ${formatRelativeTime(resume.lastActivity.getTime())}`);
        const messagesStr = chalk.yellow(`${resume.messageCount} 条消息`);
        const compactStr = resume.compactCount > 0 ? chalk.magenta(` (${resume.compactCount} 次压缩)`) : '';
        const sizeStr = chalk.gray(formatFileSize(resume.fileSize));

        console.log(`    ${connector}${sessionIdStr}`);
        console.log(`        ${createdStr} | ${lastActivityStr}`);
        console.log(`        ${messagesStr}${compactStr} | ${sizeStr}`);

        // 添加到删除选项（默认选中无效项目的 resume）
        allResumeChoices.push({
          name: `${chalk.gray(projectPath)} - [${resume.sessionId}] (${formatRelativeTime(resume.lastActivity.getTime())})`,
          value: { projectPath, sessionId: resume.sessionId },
          checked: true,
        });
      });
      console.log();
    }
  }

  // 汇总
  const totalResumes = allResumes.reduce((sum, r) => sum + r.resumes.length, 0);
  console.log(chalk.bold('Resume 汇总:'));
  console.log(`  ${chalk.green('有效项目')}: ${validResumes.length} 个项目, ${validResumes.reduce((sum, r) => sum + r.resumes.length, 0)} 个 resume`);
  console.log(`  ${chalk.red('无效项目')}: ${invalidResumes.length} 个项目, ${invalidResumes.reduce((sum, r) => sum + r.resumes.length, 0)} 个 resume`);
  console.log(`  总计: ${totalResumes} 个 resume`);

  // 如果允许删除，提供删除功能
  if (allowDelete && allResumeChoices.length > 0) {
    console.log();
    const { selectedResumes } = await inquirer.prompt([{
      type: 'checkbox',
      name: 'selectedResumes',
      message: '选择要删除的 resume（空格选择，回车确认）:',
      choices: allResumeChoices,
      pageSize: 20,
    }]);

    if (selectedResumes.length === 0) {
      console.log(chalk.yellow('未选择任何 resume，操作已取消'));
      return;
    }

    const { confirm } = await inquirer.prompt([{
      type: 'confirm',
      name: 'confirm',
      message: chalk.red(`确认删除选中的 ${selectedResumes.length} 个 resume？`),
      default: false,
    }]);

    if (!confirm) {
      console.log(chalk.yellow('操作已取消'));
      return;
    }

    // 按项目分组删除
    const deleteByProject = new Map<string, Set<string>>();
    for (const { projectPath, sessionId } of selectedResumes) {
      const set = deleteByProject.get(projectPath) || new Set<string>();
      set.add(sessionId);
      deleteByProject.set(projectPath, set);
    }

    let totalDeleted = 0;
    for (const [projectPath, sessionIds] of deleteByProject) {
      const deleted = await deleteProjectResumes(projectPath, sessionIds);
      totalDeleted += deleted;
    }

    console.log(chalk.green(`✓ 成功删除 ${totalDeleted} 个 resume！`));
  }
}

const version = '1.0.0';

// ============================================================
// 主程序配置
// ============================================================

program
  .name('lcch')
  .description('Claude Code Helper - 管理 Claude Code 配置的 CLI 工具')
  .version(version, '--version', '显示版本号')
  .usage('<command> [options]')
  .addHelpText('after', `
${chalk.bold('示例:')}
  ${chalk.cyan('lcch projects clean')}          清理无效项目
  ${chalk.cyan('lcch projects list')}           列出所有项目
  ${chalk.cyan('lcch backup_config list')}       列出备份
  ${chalk.cyan('lcch backup_config create')}     手动创建备份
  ${chalk.cyan('lcch config path')}             显示配置文件路径
  ${chalk.cyan('lcch mcp list')}                列出所有 MCP 服务器
  ${chalk.cyan('lcch hooks list')}              列出所有 hooks
`);

// ============================================================
// projects 子命令 - 项目管理
// ============================================================
const projectsCmd = program
  .command('projects')
  .description('管理 Claude Code 项目');

// lcch projects list - 列出所有项目
projectsCmd
  .command('list')
  .description('列出所有项目')
  .option('--tree', '以树形结构显示', false)
  .option('--sessions', '显示每个项目的会话历史', false)
  .option('--resume', '显示每个项目的 resume 历史', false)
  .option('--delete-resumes', '删除选中的 resume（需配合 --resume 使用）', false)
  .option('--cost', '显示每个项目的使用成本和 Token 统计', false)
  .option('--tree-verbose', '以树形结构显示，并显示详细统计信息', false)
  .option('--verbose', '以列表形式显示详细统计信息', false)
  .action(async (options) => {
    try {
      const config = await readConfig();
      const result = await scanProjects(config);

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
        console.log(chalk.bold(`\n共 ${result.totalCount} 个项目:\n`));

        const allProjects = [...result.validProjects, ...result.invalidProjects];
        const tree = buildProjectTree(allProjects);
        const validSet = new Set(result.validProjects);
        const invalidSet = new Set(result.invalidProjects);

        printProjectTree(tree, '', true, validSet, invalidSet);
        console.log();
        printSummary(result);
        return;
      }

      if (options.treeVerbose) {
        // 树形结构显示（详细信息）
        await printProjectTreeVerbose(config, result);
        return;
      }

      if (options.verbose) {
        // 列表显示（详细信息）
        await printProjectListVerbose(config, result);
        return;
      }

      if (options.cost) {
        // 显示成本和 Token 统计
        await printProjectCosts(config, result);
        return;
      }

      console.log(chalk.bold(`\n共 ${result.totalCount} 个项目:\n`));

      // 显示有效项目
      if (result.validProjects.length > 0) {
        console.log(chalk.green.bold('有效项目:'));
        for (const projectPath of result.validProjects) {
          const info = getProjectInfo(config, projectPath);
          console.log(`  ${chalk.green('✓')} ${projectPath}`);
        }
        console.log();
      }

      // 显示无效项目
      if (result.invalidProjects.length > 0) {
        console.log(chalk.red.bold('无效项目（路径不存在）:'));
        for (const projectPath of result.invalidProjects) {
          const info = getProjectInfo(config, projectPath);
          console.log(`  ${chalk.red('✗')} ${projectPath}`);
        }
        console.log();
      }

      printSummary(result);

    } catch (error) {
      console.error(chalk.red(`错误: ${(error as Error).message}`));
      process.exit(1);
    }
  });

// lcch projects clean - 清理无效项目
projectsCmd
  .command('clean')
  .description('清理无效项目')
  .option('--force', '强制清理，不提示确认', false)
  .option('--all', '清理所有无效项目（默认行为）', false)
  .action(async (options) => {
    try {
      const config = await readConfig();
      const result = await scanProjects(config);

      if (result.invalidProjects.length === 0) {
        console.log(chalk.green('没有发现无效项目，无需清理！'));
        return;
      }

      printScanResult(result);

      let projectsToDelete: string[];

      if (options.force) {
        // 强制模式：直接删除所有无效项目
        projectsToDelete = result.invalidProjects;
      } else if (options.all) {
        // 删除所有，但需要确认
        projectsToDelete = result.invalidProjects;

        const { confirm } = await inquirer.prompt([{
          type: 'confirm',
          name: 'confirm',
          message: chalk.red(`确认删除所有 ${projectsToDelete.length} 个无效项目？`),
          default: false,
        }]);

        if (!confirm) {
          console.log(chalk.yellow('操作已取消'));
          return;
        }
      } else {
        // 交互式选择要删除的项目
        const { selectedProjects } = await inquirer.prompt([{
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
          console.log(chalk.yellow('未选择任何项目，操作已取消'));
          return;
        }

        projectsToDelete = selectedProjects;

        // 确认删除
        const { confirm } = await inquirer.prompt([{
          type: 'confirm',
          name: 'confirm',
          message: chalk.red(`确认删除选中的 ${projectsToDelete.length} 个项目？`),
          default: false,
        }]);

        if (!confirm) {
          console.log(chalk.yellow('操作已取消'));
          return;
        }
      }

      // 创建备份
      const backupPath = await createBackup();
      console.log(chalk.green(`\n✓ 已创建备份: ${path.basename(backupPath)}`));
      console.log(chalk.gray(`  恢复命令: lcch backup_config restore ${path.basename(backupPath)}`));

      // 执行删除
      removeProjects(config, projectsToDelete);
      await writeConfig(config);

      console.log(chalk.green(`✓ 成功清理 ${projectsToDelete.length} 个项目！`));
      console.log(chalk.gray(`  恢复命令: lcch backup_config restore ${path.basename(backupPath)}`));
      console.log(chalk.gray(`  剩余 ${result.totalCount - projectsToDelete.length} 个项目`));

    } catch (error) {
      console.error(chalk.red(`错误: ${(error as Error).message}`));
      process.exit(1);
    }
  });

// ============================================================
// backup 子命令 - 备份管理
// ============================================================
const backupCmd = program
  .command('backup_config')
  .description('管理 Claude Code 配置备份');

// lcch backup_config list - 列出备份
backupCmd
  .command('list')
  .description('列出所有备份文件')
  .action(async () => {
    try {
      const backups = await listBackups();

      if (backups.length === 0) {
        console.log(chalk.yellow('没有找到备份文件'));
        return;
      }

      console.log(chalk.bold(`\n共 ${backups.length} 个备份文件:\n`));

      backups.forEach((backup, index) => {
        console.log(`${index + 1}. ${chalk.cyan(backup.filename)}`);
        console.log(`   ${chalk.gray('创建时间:')} ${formatDate(backup.createdAt)}`);
        console.log(`   ${chalk.gray('大小:')} ${formatFileSize(backup.size)}`);
        console.log();
      });

    } catch (error) {
      console.error(chalk.red(`错误: ${(error as Error).message}`));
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

      const backupPath = await createBackup();

      spinner.stop();

      console.log(chalk.green(`✓ 备份已创建: ${path.basename(backupPath)}`));
      console.log(chalk.gray(`  完整路径: ${backupPath}`));

    } catch (error) {
      console.error(chalk.red(`错误: ${(error as Error).message}`));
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
      let backupPath: string;

      if (file) {
        // 使用指定的文件
        if (path.isAbsolute(file)) {
          backupPath = file;
        } else {
          // 如果在 .lcch/backups 目录中，直接引用
          const backupDir = path.join(os.homedir(), '.lcch', 'backups');
          backupPath = path.join(backupDir, file);
        }
      } else {
        // 交互式选择
        const backups = await listBackups();

        if (backups.length === 0) {
          console.log(chalk.yellow('没有找到备份文件'));
          return;
        }

        const { selectedBackup } = await inquirer.prompt([{
          type: 'list',
          name: 'selectedBackup',
          message: '选择要恢复的备份:',
          choices: backups.map(b => ({
            name: `${b.filename} (${formatDate(b.createdAt)}, ${formatFileSize(b.size)})`,
            value: b.path,
          })),
        }]);

        backupPath = selectedBackup;
      }

      if (!await fs.pathExists(backupPath)) {
        console.error(chalk.red(`备份文件不存在: ${backupPath}`));
        process.exit(1);
      }

      if (!options.force) {
        const { confirm } = await inquirer.prompt([{
          type: 'confirm',
          name: 'confirm',
          message: chalk.yellow(`确认从 ${path.basename(backupPath)} 恢复配置？`),
          default: false,
        }]);

        if (!confirm) {
          console.log(chalk.yellow('操作已取消'));
          return;
        }
      }

      await restoreBackup(backupPath);
      console.log(chalk.green(`✓ 配置已成功恢复！`));
      console.log(chalk.gray(`  提示: 如需恢复，可使用 lcch backup_config restore`));

    } catch (error) {
      console.error(chalk.red(`错误: ${(error as Error).message}`));
      process.exit(1);
    }
  });

// lcch backup_config delete - 删除备份
backupCmd
  .command('delete [file]')
  .description('删除备份文件')
  .action(async (file) => {
    try {
      let backupPath: string;

      if (file) {
        if (path.isAbsolute(file)) {
          backupPath = file;
        } else {
          // 如果在 .lcch/backups 目录中，直接引用
          const backupDir = path.join(os.homedir(), '.lcch', 'backups');
          backupPath = path.join(backupDir, file);
        }

        const { confirm } = await inquirer.prompt([{
          type: 'confirm',
          name: 'confirm',
          message: `确认删除 ${path.basename(backupPath)}？`,
          default: false,
        }]);

        if (!confirm) {
          console.log(chalk.yellow('操作已取消'));
          return;
        }

        await deleteBackup(backupPath);
      console.log(chalk.green('✓ 备份已删除'));
      console.log(chalk.gray(`  提示: 如需恢复，可使用 lcch backup_config restore`));
      } else {
        // 交互式选择多个
        const backups = await listBackups();

        if (backups.length === 0) {
          console.log(chalk.yellow('没有找到备份文件'));
          return;
        }

        const { selectedBackups } = await inquirer.prompt([{
          type: 'checkbox',
          name: 'selectedBackups',
          message: '选择要删除的备份（空格选择，回车确认）:',
          choices: backups.map(b => ({
            name: `${b.filename} (${formatDate(b.createdAt)})`,
            value: b.path,
          })),
        }]);

        if (selectedBackups.length === 0) {
          console.log(chalk.yellow('未选择任何备份'));
          return;
        }

        const { confirm } = await inquirer.prompt([{
          type: 'confirm',
          name: 'confirm',
          message: chalk.red(`确认删除选中的 ${selectedBackups.length} 个备份？`),
          default: false,
        }]);

        if (!confirm) {
          console.log(chalk.yellow('操作已取消'));
          return;
        }

        for (const bp of selectedBackups) {
          await deleteBackup(bp);
        }
      console.log(chalk.green(`✓ 已删除 ${selectedBackups.length} 个备份`));
      console.log(chalk.gray(`  提示: 如需恢复，可使用 lcch backup_config restore`));
      }

    } catch (error) {
      console.error(chalk.red(`错误: ${(error as Error).message}`));
      process.exit(1);
    }
  });

// ============================================================
// hooks 子命令 - Hooks 管理
// ============================================================
const hooksCmd = program
  .command('hooks')
  .description('管理 Claude Code Hooks');

// lcch hooks list - 列出所有 hooks
hooksCmd
  .command('list')
  .description('列出所有 hooks')
  .action(async () => {
    try {
      const config = await readConfig();
      const hooks = await getAllHooksWithScope(config);

      if (hooks.length === 0) {
        console.log(chalk.yellow('\n没有找到任何 hooks'));
        return;
      }

      const { global, project } = groupHooksByScope(hooks);

      console.log(chalk.bold(`\n共 ${hooks.length} 个 hooks:\n`));

      // 显示全局 hooks
      if (global.length > 0) {
        const globalByEvent = new Map<string, typeof global>();
        for (const hook of global) {
          const list = globalByEvent.get(hook.event) || [];
          list.push(hook);
          globalByEvent.set(hook.event, list);
        }

        console.log(chalk.blue.bold('🌍 全局 Hooks:\n'));

        for (const [event, eventHooks] of globalByEvent) {
          console.log(chalk.blue.bold(`  📌 ${event}`));
          console.log(chalk.gray(`     (${eventHooks.length} 个 hook)\n`));

          for (let i = 0; i < eventHooks.length; i++) {
            const hook = eventHooks[i];
            const isLast = i === eventHooks.length - 1;
            const connector = isLast ? '└── ' : '├── ';

            console.log(`     ${connector}${chalk.cyan(`[${hook.type}]`)}`);

            if (hook.matcher) {
              console.log(`         ${chalk.gray('匹配器:')} ${hook.matcher}`);
            }

            if (hook.command) {
              const cmd = hook.command.length > 60 ? hook.command.substring(0, 60) + '...' : hook.command;
              console.log(`         ${chalk.gray('命令:')} ${cmd}`);
            }
          }
          console.log();
        }
      }

      // 显示项目级 hooks
      if (project.size > 0) {
        console.log(chalk.green.bold('📁 项目级 Hooks:\n'));

        for (const [projectPath, projectHooks] of project) {
          const projectHooksByEvent = new Map<string, typeof projectHooks>();
          for (const hook of projectHooks) {
            const list = projectHooksByEvent.get(hook.event) || [];
            list.push(hook);
            projectHooksByEvent.set(hook.event, list);
          }

          console.log(chalk.green(`  ✓ ${chalk.bold(projectPath)}`));
          console.log(chalk.gray(`    (${projectHooks.length} 个 hook)\n`));

          for (const [event, eventHooks] of projectHooksByEvent) {
            console.log(chalk.blue.bold(`    📌 ${event}`));
            console.log(chalk.gray(`       (${eventHooks.length} 个 hook)\n`));

            for (let i = 0; i < eventHooks.length; i++) {
              const hook = eventHooks[i];
              const isLast = i === eventHooks.length - 1;
              const connector = isLast ? '└── ' : '├── ';

              console.log(`       ${connector}${chalk.cyan(`[${hook.type}]`)}`);

              if (hook.matcher) {
                console.log(`           ${chalk.gray('匹配器:')} ${hook.matcher}`);
              }

              if (hook.command) {
                const cmd = hook.command.length > 60 ? hook.command.substring(0, 60) + '...' : hook.command;
                console.log(`           ${chalk.gray('命令:')} ${cmd}`);
              }
            }
            console.log();
          }
        }
      }

      // 汇总
      console.log(chalk.bold('汇总:'));
      console.log(`  ${chalk.blue('全局:')} ${global.length} 个`);
      console.log(`  ${chalk.green('项目级:')} ${project.size} 个项目，${hooks.length - global.length} 个 hooks`);
      console.log();

    } catch (error) {
      console.error(chalk.red(`错误: ${(error as Error).message}`));
      process.exit(1);
    }
  });

// ============================================================
// config 子命令 - 配置管理
// ============================================================
const configCmd = program
  .command('config')
  .description('查看 Claude Code 配置信息');

// lcch config path - 显示配置文件路径
configCmd
  .command('path')
  .description('显示配置文件路径')
  .action(() => {
    const configPath = getConfigPath();
    console.log(chalk.bold('配置文件路径:'));
    console.log(`  ${configPath}`);

    if (fs.existsSync(configPath)) {
      const stats = fs.statSync(configPath);
      console.log(chalk.gray(`\n文件大小: ${formatFileSize(stats.size)}`));
      console.log(chalk.gray(`修改时间: ${formatDate(stats.mtime)}`));
    } else {
      console.log(chalk.yellow('\n配置文件不存在'));
    }
  });

// lcch config stats - 显示配置统计
configCmd
  .command('stats')
  .description('显示配置统计信息')
  .action(async () => {
    try {
      const config = await readConfig();
      const result = await scanProjects(config);
      const stats = await calculateGlobalStats(config);

      console.log(chalk.bold('\n📊 配置统计\n'));

      // 项目统计
      console.log(chalk.bold('📁 项目:'));
      console.log(`  总项目数:     ${result.totalCount}`);
      console.log(chalk.green(`  有效项目:     ${result.validCount}`));
      console.log(chalk.red(`  无效项目:     ${result.invalidCount}`));
      console.log(`  MCP 服务器:   ${Object.keys(config.mcpServers || {}).length}`);
      console.log();

      // 会话统计
      console.log(chalk.bold('💬 会话:'));
      console.log(`  历史会话总计: ${chalk.cyan(stats.totalSessionHistory.toString())} 条`);
      console.log(`    ${chalk.green('✓ 有效项目:')}   ${formatNumber(stats.sessionHistoryByCategory.valid)} 条`);
      console.log(`    ${chalk.red('✗ 无效项目:')}   ${formatNumber(stats.sessionHistoryByCategory.invalid)} 条`);
      console.log(`    ${chalk.yellow('⚠ 无头项目:')}   ${formatNumber(stats.sessionHistoryByCategory.orphaned)} 条`);
      console.log();
      console.log(`  Resume 总计:  ${chalk.cyan(stats.totalResumeSessions.toString())} 个`);
      console.log(`    ${chalk.green('✓ 有效项目:')}   ${formatNumber(stats.resumeSessionsByCategory.valid)} 个`);
      console.log(`    ${chalk.red('✗ 无效项目:')}   ${formatNumber(stats.resumeSessionsByCategory.invalid)} 个`);
      console.log(`    ${chalk.yellow('⚠ 无头项目:')}   ${formatNumber(stats.resumeSessionsByCategory.orphaned)} 个`);
      console.log(`  启动次数:     ${config.numStartups || 0}`);
      console.log();

      // 费用统计
      console.log(chalk.bold('💰 费用:'));
      console.log(`  总花费:       ${chalk.yellow('$' + stats.totalCost.toFixed(4))}`);
      if (result.totalCount > 0) {
        console.log(`  平均/项目:    ${chalk.gray('$' + stats.avgCostPerProject.toFixed(4))}`);
      }
      console.log(chalk.gray('  按项目分类:'));
      console.log(`    ${chalk.green('✓ 有效项目:')}   $${stats.costByCategory.valid.toFixed(4)}`);
      console.log(`    ${chalk.red('✗ 无效项目:')}   $${stats.costByCategory.invalid.toFixed(4)}`);
      console.log();
      console.log();

      // Token 统计
      console.log(chalk.bold('🔢 Token 使用:'));
      console.log(`  输入 Tokens:        ${chalk.cyan(formatNumber(stats.totalInputTokens))}`);
      console.log(`  输出 Tokens:        ${chalk.cyan(formatNumber(stats.totalOutputTokens))}`);
      console.log(`  缓存创建 Tokens:    ${chalk.cyan(formatNumber(stats.totalCacheCreationTokens))}`);
      console.log(`  缓存读取 Tokens:    ${chalk.cyan(formatNumber(stats.totalCacheReadTokens))}`);
      console.log();

      // 工具使用统计
      console.log(chalk.bold('🛠️ 工具使用:'));
      console.log(`  工具调用总计: ${chalk.cyan(formatNumber(stats.totalToolUsage))} 次`);
      if (stats.toolDetails.length > 0) {
        console.log(chalk.gray('  详细列表:'));
        stats.toolDetails.slice(0, 10).forEach((tool, index) => {
          const isLast = index === Math.min(stats.toolDetails.length - 1, 9);
          const connector = isLast ? '└── ' : '├── ';
          const name = tool.name;
          const count = chalk.cyan(`${formatNumber(tool.count)} 次`);
          const lastUsed = chalk.gray(`[${formatRelativeTime(tool.lastUsedAt)}]`);
          console.log(`      ${connector}${name} ${count} ${lastUsed}`);
        });
        if (stats.toolDetails.length > 10) {
          console.log(`      └── ${chalk.gray(`... 还有 ${stats.toolDetails.length - 10} 个工具`)}`);
        }
      }
      console.log();

      // Skill 使用统计
      console.log(chalk.bold('✨ Skill 使用:'));
      console.log(`  Skill 调用总计: ${chalk.cyan(formatNumber(stats.totalSkillUsage))} 次`);
      if (stats.skillDetails.length > 0) {
        console.log(chalk.gray('  详细列表:'));
        stats.skillDetails.slice(0, 10).forEach((skill, index) => {
          const isLast = index === Math.min(stats.skillDetails.length - 1, 9);
          const connector = isLast ? '└── ' : '├── ';
          const name = skill.name;
          const count = chalk.cyan(`${formatNumber(skill.count)} 次`);
          const lastUsed = chalk.gray(`[${formatRelativeTime(skill.lastUsedAt)}]`);
          console.log(`      ${connector}${name} ${count} ${lastUsed}`);
        });
        if (stats.skillDetails.length > 10) {
          console.log(`      └── ${chalk.gray(`... 还有 ${stats.skillDetails.length - 10} 个 Skill`)}`);
        }
      }
      console.log();

      // GitHub 统计
      console.log(chalk.bold('🔗 GitHub:'));
      console.log(`  关联仓库:     ${chalk.cyan(stats.totalGithubRepos.toString())} 个`);
      console.log();

      // 时间统计
      console.log(chalk.bold('⏱️ 时间:'));
      console.log(`  使用天数:     ${chalk.cyan(stats.usageDays.toString())} 天`);
      if (config.firstStartTime) {
        console.log(`  首次启动:     ${formatDate(new Date(config.firstStartTime))}`);
      }
      if (stats.lastActivity) {
        console.log(`  最后活动:     ${formatRelativeTime(stats.lastActivity.getTime())}`);
      }
      console.log();

      // 用户信息
      console.log(chalk.bold('👤 用户:'));
      console.log(`  用户 ID:      ${config.userID || 'N/A'}`);
      console.log(`  安装方式:     ${config.installMethod || 'N/A'}`);

      // AI 伴侣信息
      if (stats.companionInfo) {
        console.log();
        console.log(chalk.bold('🥚 AI 伴侣:'));
        console.log(`  名字:         ${chalk.magenta(stats.companionInfo.name)}`);
        console.log(`  性格:         ${stats.companionInfo.personality}`);
        console.log(`  孵化时间:     ${formatRelativeTime(stats.companionInfo.hatchedAt.getTime())}`);
      }

      console.log();

    } catch (error) {
      console.error(chalk.red(`错误: ${(error as Error).message}`));
      process.exit(1);
    }
  });

// ============================================================
// mcp 子命令 - MCP 服务器管理
// ============================================================
const mcpCmd = program
  .command('mcp')
  .description('管理 MCP 服务器');

// lcch mcp list - 列出所有 MCP 服务器
mcpCmd
  .command('list')
  .description('列出所有 MCP 服务器')
  .action(async () => {
    try {
      const config = await readConfig();
      const mcpServers = getAllMcpServers(config);
      const { global, project } = groupMcpServersByScope(mcpServers);

      if (mcpServers.length === 0) {
        console.log(chalk.yellow('\n没有找到 MCP 服务器'));
        return;
      }

      console.log(chalk.bold(`\n共 ${mcpServers.length} 个 MCP 服务器:\n`));

      // 显示全局 MCP 服务器
      if (global.length > 0) {
        console.log(chalk.blue.bold('全局 MCP 服务器:'));
        for (const server of global) {
          console.log(`  ${chalk.cyan('•')} ${chalk.bold(server.name)}`);
          if (server.config.type) {
            console.log(`    ${chalk.gray('类型:')} ${server.config.type}`);
          }
          if (server.config.command) {
            console.log(`    ${chalk.gray('命令:')} ${server.config.command}`);
          }
        }
        console.log();
      }

      // 显示项目级 MCP 服务器
      if (project.size > 0) {
        console.log(chalk.green.bold('项目级 MCP 服务器:'));
        for (const [projectPath, servers] of project) {
          console.log(`  ${chalk.green('✓')} ${chalk.bold(projectPath)} ${chalk.gray(`(${servers.length} 个)`)}`);
          for (const server of servers) {
            console.log(`    ${chalk.cyan('•')} ${server.name}`);
            if (server.config.type) {
              console.log(`      ${chalk.gray('类型:')} ${server.config.type}`);
            }
            if (server.config.command) {
              console.log(`      ${chalk.gray('命令:')} ${server.config.command}`);
            }
          }
        }
        console.log();
      }

      // 汇总
      console.log(chalk.bold('汇总:'));
      console.log(`  ${chalk.blue('全局:')} ${global.length} 个`);
      console.log(`  ${chalk.green('项目级:')} ${project.size} 个项目，${mcpServers.length - global.length} 个服务器`);
      console.log();

    } catch (error) {
      console.error(chalk.red(`错误: ${(error as Error).message}`));
      process.exit(1);
    }
  });

// ============================================================
// project 子命令 - 单个项目管理
// ============================================================
const projectCmd = program
  .command('project <path>')
  .description('管理单个 Claude Code 项目')
  .option('--sessions', '显示该项目的所有会话', false)
  .option('--delete-sessions', '删除选中的会话（需配合 --sessions 使用）', false)
  .option('--resume', '显示该项目的 resume 历史记录', false)
  .action(async (projectPath: string, options) => {
    try {
      const config = await readConfig();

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
      console.log(chalk.bold('\n项目信息:'));
      console.log(`  路径: ${absolutePath}`);
      console.log(`  状态: ${isValid ? chalk.green('有效') : chalk.red('无效')}`);

      if (projectConfig) {
        console.log(`  最后会话: ${projectConfig.lastSessionId || 'N/A'}`);
        console.log(`  花费: $${projectConfig.lastCost?.toFixed(4) || 0}`);
      } else {
        console.log(`  配置状态: ${chalk.yellow('未在 claude.json 中注册')}`);
      }

      // 如果指定了 --resume，显示 resume 历史
      if (options.resume) {
        const resumeInfos = await getProjectResumeInfo(absolutePath);

        console.log(chalk.bold(`\nResume 历史 (${resumeInfos.length} 个会话):\n`));

        if (resumeInfos.length === 0) {
          console.log(chalk.gray('  无 resume 记录'));
        } else {
          resumeInfos.forEach((info, index) => {
            const isLast = index === resumeInfos.length - 1;
            const connector = isLast ? '└── ' : '├── ';
            const sessionIdStr = chalk.cyan(`[${info.sessionId}]`);
            const createdStr = chalk.gray(`创建: ${formatRelativeTime(info.createdAt.getTime())}`);
            const lastActivityStr = chalk.gray(`最后活动: ${formatRelativeTime(info.lastActivity.getTime())}`);
            const messagesStr = chalk.yellow(`${info.messageCount} 条消息`);
            const compactStr = info.compactCount > 0 ? chalk.magenta(` (${info.compactCount} 次压缩)`) : '';
            const sizeStr = chalk.gray(formatFileSize(info.fileSize));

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
        const sessions = await readSessionHistory();
        const sessionsByProject = groupSessionsByProject(sessions);
        const projectSessions = sessionsByProject.get(absolutePath) || [];

        console.log(chalk.bold(`\n会话历史 (${projectSessions.length} 条):\n`));

        if (projectSessions.length === 0) {
          console.log(chalk.gray('  无会话记录'));
          return;
        }

        // 显示所有会话
        projectSessions.forEach((session, index) => {
          const isLast = index === projectSessions.length - 1;
          const connector = isLast ? '└── ' : '├── ';
          const timeStr = chalk.gray(`[${formatRelativeTime(session.timestamp)}]`);
          const sessionIdStr = chalk.cyan(`[${session.sessionId}]`);
          const content = truncateText(session.display || '(空)', 50);
          console.log(`  ${connector}${timeStr} ${sessionIdStr} ${content}`);
        });

      // 如果指定了 --delete-sessions，删除选中的会话
        if (options.deleteSessions) {
          console.log();
          const { selectedSessions } = await inquirer.prompt([{
            type: 'checkbox',
            name: 'selectedSessions',
            message: '选择要删除的会话（空格选择，回车确认）:',
            choices: projectSessions.map(s => ({
              name: `[${formatRelativeTime(s.timestamp)}] ${truncateText(s.display || '(空)', 40)}`,
              value: s.sessionId,
            })),
            pageSize: 20,
          }]);

          if (selectedSessions.length === 0) {
            console.log(chalk.yellow('未选择任何会话，操作已取消'));
            return;
          }

          const { confirm } = await inquirer.prompt([{
            type: 'confirm',
            name: 'confirm',
            message: chalk.red(`确认删除选中的 ${selectedSessions.length} 条会话记录？`),
            default: false,
          }]);

          if (!confirm) {
            console.log(chalk.yellow('操作已取消'));
            return;
          }

          const deletedCount = await deleteSessions(new Set(selectedSessions));
          console.log(chalk.green(`✓ 成功删除 ${deletedCount} 条会话记录！`));
        }
      }

      console.log();
    } catch (error) {
      console.error(chalk.red(`错误: ${(error as Error).message}`));
      process.exit(1);
    }
  });

// ============================================================
// 工具函数
// ============================================================

interface Spinner {
  start: () => void;
  stop: () => void;
}

function createSpinner(text: string): Spinner {
  let spinner: ReturnType<typeof setInterval> | null = null;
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

function printScanResult(result: ScanResult): void {
  console.log(chalk.bold('\n扫描结果:'));
  console.log(`  总项目数: ${result.totalCount}`);
  console.log(chalk.green(`  有效项目: ${result.validCount}`));
  console.log(chalk.red(`  无效项目: ${result.invalidCount}`));

  if (result.invalidProjects.length > 0) {
    console.log(chalk.red.bold('\n无效项目列表:'));
    result.invalidProjects.forEach((project, index) => {
      console.log(`  ${index + 1}. ${chalk.red(project)}`);
    });
  }
}

function printSummary(result: ScanResult): void {
  console.log(chalk.bold('\n汇总:'));
  console.log(`  ${chalk.green('✓')} 有效: ${result.validCount}`);
  console.log(`  ${chalk.red('✗')} 无效: ${result.invalidCount}`);
  console.log(`  总计: ${result.totalCount}`);

  if (result.invalidCount > 0) {
    console.log(chalk.yellow(`\n提示: 使用 ${chalk.cyan('lcch projects clean')} 清理无效项目`));
  }
}

/**
 * 项目详细统计信息
 */
interface ProjectStats {
  projectPath: string;
  isValid: boolean;
  cost: number;
  resumes: number;
  sessions: number;
  mcpServers: number;
  skills: number;
  hooks: number;
  diskUsage: number;
  inputTokens: number;
  outputTokens: number;
}

/**
 * 获取单个项目的详细统计信息
 */
async function getProjectStats(config: any, projectPath: string, isValid: boolean): Promise<ProjectStats> {
  const projectConfig = config.projects[projectPath];

  // 基础信息
  const stats: ProjectStats = {
    projectPath,
    isValid,
    cost: projectConfig?.lastCost || 0,
    resumes: 0,
    sessions: 0,
    mcpServers: projectConfig?.mcpServers ? Object.keys(projectConfig.mcpServers).length : 0,
    skills: 0,
    hooks: 0,
    diskUsage: 0,
    inputTokens: projectConfig?.lastTotalInputTokens || 0,
    outputTokens: projectConfig?.lastTotalOutputTokens || 0,
  };

  // 获取 resume 数量和磁盘占用
  const projectsDir = path.join(os.homedir(), '.claude', 'projects');
  const normalizedPath = projectPath.replace(/\//g, '-');
  const projectDir = path.join(projectsDir, normalizedPath);

  if (await fs.pathExists(projectDir)) {
    const entries = await fs.readdir(projectDir, { withFileTypes: true });
    stats.resumes = entries.filter(e => e.isFile() && e.name.endsWith('.jsonl')).length;

    // 计算磁盘占用
    let totalSize = 0;
    for (const entry of entries) {
      if (entry.isFile()) {
        const filePath = path.join(projectDir, entry.name);
        const fileStat = await fs.stat(filePath);
        totalSize += fileStat.size;
      }
    }
    stats.diskUsage = totalSize;
  }

  // 获取会话数量
  const historyPath = path.join(os.homedir(), '.claude', 'history.jsonl');
  if (await fs.pathExists(historyPath)) {
    const content = await fs.readFile(historyPath, 'utf-8');
    const lines = content.trim().split('\n').filter(line => line.trim());
    for (const line of lines) {
      try {
        const record = JSON.parse(line);
        if (record.project === projectPath) {
          stats.sessions++;
        }
      } catch {
        // 忽略
      }
    }
  }

  // 获取 skills 数量（从项目级 settings）
  const projectSettingsPath = path.join(projectPath, '.claude', 'settings.json');
  if (await fs.pathExists(projectSettingsPath)) {
    try {
      const settingsContent = await fs.readFile(projectSettingsPath, 'utf-8');
      const settings = JSON.parse(settingsContent);
      if (settings.skills) {
        stats.skills = Object.keys(settings.skills).length;
      }
      // 获取 hooks 数量
      if (settings.hooks) {
        let hookCount = 0;
        for (const eventHooks of Object.values(settings.hooks)) {
          if (Array.isArray(eventHooks)) {
            for (const hookGroup of eventHooks) {
              if (hookGroup.hooks && Array.isArray(hookGroup.hooks)) {
                hookCount += hookGroup.hooks.length;
              }
            }
          }
        }
        stats.hooks = hookCount;
      }
    } catch {
      // 忽略
    }
  }

  return stats;
}

/**
 * 打印项目树（详细信息）
 */
async function printProjectTreeVerbose(config: any, result: ScanResult): Promise<void> {
  const allProjects = [...result.validProjects, ...result.invalidProjects];

  if (allProjects.length === 0) {
    console.log(chalk.yellow('没有项目'));
    return;
  }

  console.log(chalk.bold(`\n共 ${result.totalCount} 个项目（详细信息）:\n`));

  // 收集所有项目的统计信息
  const projectStatsMap = new Map<string, ProjectStats>();
  const validSet = new Set(result.validProjects);
  const invalidSet = new Set(result.invalidProjects);

  // 批量收集统计信息
  for (const projectPath of allProjects) {
    const isValid = validSet.has(projectPath);
    const stats = await getProjectStats(config, projectPath, isValid);
    projectStatsMap.set(projectPath, stats);
  }

  // 构建树结构
  const tree = buildProjectTree(allProjects);

  // 打印树形结构
  printProjectTreeVerboseRecursive(tree, '', true, projectStatsMap, validSet, invalidSet);

  // 打印汇总
  printTreeVerboseSummary(projectStatsMap, result);
}

/**
 * 递归打印项目树（详细信息）
 */
function printProjectTreeVerboseRecursive(
  tree: Map<string, any>,
  prefix: string = '',
  isLast: boolean = true,
  projectStatsMap: Map<string, ProjectStats>,
  validProjects: Set<string>,
  invalidProjects: Set<string>
): void {
  const entries = Array.from(tree.entries());

  for (let i = 0; i < entries.length; i++) {
    const [name, value] = entries[i];
    const isLastItem = i === entries.length - 1;
    const connector = isLastItem ? '└── ' : '├── ';
    const childPrefix = isLastItem ? '    ' : '│   ';

    if (value && typeof value === 'object' && value._isLeaf) {
      // 叶子节点（项目）
      const fullPath = value._fullPath;
      const stats = projectStatsMap.get(fullPath);

      if (stats) {
        const statusIcon = stats.isValid ? chalk.green('✓') : chalk.red('✗');

        // 构建统计信息字符串（使用管道分隔）
        const statParts: string[] = [];

        // 花费
        const costStr = stats.cost > 0
          ? chalk.yellow(`花费: $${stats.cost.toFixed(2)}`)
          : chalk.gray('花费: $0.00');
        statParts.push(costStr);

        // Resume
        const resumeStr = stats.resumes > 0
          ? chalk.cyan(`Resume: ${stats.resumes}`)
          : chalk.gray('Resume: 0');
        statParts.push(resumeStr);

        // 会话
        const sessionStr = stats.sessions > 0
          ? chalk.cyan(`会话: ${stats.sessions}`)
          : chalk.gray('会话: 0');
        statParts.push(sessionStr);

        // MCP
        const mcpStr = stats.mcpServers > 0
          ? chalk.magenta(`MCP: ${stats.mcpServers}`)
          : chalk.gray('MCP: 0');
        statParts.push(mcpStr);

        // Skills
        const skillStr = stats.skills > 0
          ? chalk.green(`Skills: ${stats.skills}`)
          : chalk.gray('Skills: 0');
        statParts.push(skillStr);

        // Hooks
        const hooksStr = stats.hooks > 0
          ? chalk.magenta(`Hooks: ${stats.hooks}`)
          : chalk.gray('Hooks: 0');
        statParts.push(hooksStr);

        // 磁盘
        const diskStr = stats.diskUsage > 0
          ? chalk.yellow(`磁盘: ${formatFileSize(stats.diskUsage)}`)
          : chalk.gray('磁盘: 0 B');
        statParts.push(diskStr);

        console.log(`${prefix}${connector}${name} ${statusIcon}`);
        console.log(`${prefix}${childPrefix}  ${statParts.join(' | ')}`);
      }
    } else if (value instanceof Map) {
      // 目录节点
      console.log(`${prefix}${connector}${chalk.white(name)}`);
      printProjectTreeVerboseRecursive(value, prefix + childPrefix, isLastItem, projectStatsMap, validProjects, invalidProjects);
    }
  }
}

/**
 * 打印树形详细信息的汇总
 */
function printTreeVerboseSummary(projectStatsMap: Map<string, ProjectStats>, result: ScanResult): void {
  let totalCost = 0;
  let totalResumes = 0;
  let totalSessions = 0;
  let totalMcp = 0;
  let totalSkills = 0;
  let totalHooks = 0;
  let totalDisk = 0;

  for (const stats of projectStatsMap.values()) {
    totalCost += stats.cost;
    totalResumes += stats.resumes;
    totalSessions += stats.sessions;
    totalMcp += stats.mcpServers;
    totalSkills += stats.skills;
    totalHooks += stats.hooks;
    totalDisk += stats.diskUsage;
  }

  console.log();
  console.log(chalk.bold('─────────────────────────────────────'));
  console.log(chalk.bold('  汇总'));
  console.log(chalk.bold('─────────────────────────────────────'));
  console.log(`  ${chalk.green('✓')} 有效项目: ${result.validCount}`);
  console.log(`  ${chalk.red('✗')} 无效项目: ${result.invalidCount}`);
  console.log(`  ${chalk.yellow('花费:')} $${totalCost.toFixed(4)}`);
  console.log(`  ${chalk.cyan('Resume:')} ${totalResumes}`);
  console.log(`  ${chalk.cyan('会话:')} ${totalSessions}`);
  console.log(`  ${chalk.magenta('MCP:')} ${totalMcp}`);
  console.log(`  ${chalk.green('Skills:')} ${totalSkills}`);
  console.log(`  ${chalk.magenta('Hooks:')} ${totalHooks}`);
  console.log(`  ${chalk.yellow('磁盘:')} ${formatFileSize(totalDisk)}`);
  console.log(chalk.bold('─────────────────────────────────────'));
  console.log();
}

/**
 * 打印项目列表（详细信息）
 */
async function printProjectListVerbose(config: any, result: ScanResult): Promise<void> {
  const allProjects = [...result.validProjects, ...result.invalidProjects];

  if (allProjects.length === 0) {
    console.log(chalk.yellow('没有项目'));
    return;
  }

  console.log(chalk.bold(`\n共 ${result.totalCount} 个项目（详细信息）:\n`));

  // 收集所有项目的统计信息
  const projectStatsMap = new Map<string, ProjectStats>();
  const validSet = new Set(result.validProjects);
  const invalidSet = new Set(result.invalidProjects);

  // 批量收集统计信息
  for (const projectPath of allProjects) {
    const isValid = validSet.has(projectPath);
    const stats = await getProjectStats(config, projectPath, isValid);
    projectStatsMap.set(projectPath, stats);
  }

  // 按花费排序
  const sortedProjects = [...projectStatsMap.values()].sort((a, b) => b.cost - a.cost);

  // 按状态分组
  const validProjects = sortedProjects.filter(p => p.isValid);
  const invalidProjects = sortedProjects.filter(p => !p.isValid);

  // 打印有效项目
  if (validProjects.length > 0) {
    console.log(chalk.green.bold(`✓ 有效项目 (${validProjects.length}):`));

    for (const stats of validProjects) {
      const costStr = stats.cost > 0
        ? chalk.yellow(`花费: $${stats.cost.toFixed(2)}`)
        : chalk.gray('花费: $0.00');
      const resumeStr = stats.resumes > 0
        ? chalk.cyan(`Resume: ${stats.resumes}`)
        : chalk.gray('Resume: 0');
      const sessionStr = stats.sessions > 0
        ? chalk.cyan(`会话: ${stats.sessions}`)
        : chalk.gray('会话: 0');
      const mcpStr = stats.mcpServers > 0
        ? chalk.magenta(`MCP: ${stats.mcpServers}`)
        : chalk.gray('MCP: 0');
      const skillStr = stats.skills > 0
        ? chalk.green(`Skills: ${stats.skills}`)
        : chalk.gray('Skills: 0');
      const hooksStr = stats.hooks > 0
        ? chalk.magenta(`Hooks: ${stats.hooks}`)
        : chalk.gray('Hooks: 0');
      const diskStr = stats.diskUsage > 0
        ? chalk.yellow(`磁盘: ${formatFileSize(stats.diskUsage)}`)
        : chalk.gray('磁盘: 0 B');

      console.log(`  ${chalk.green('✓')} ${chalk.white(stats.projectPath)}`);
      console.log(`      ${[costStr, resumeStr, sessionStr, mcpStr, skillStr, hooksStr, diskStr].join(' | ')}`);
    }
    console.log();
  }

  // 打印无效项目
  if (invalidProjects.length > 0) {
    console.log(chalk.red.bold(`✗ 无效项目 (${invalidProjects.length}):`));

    for (const stats of invalidProjects) {
      const costStr = stats.cost > 0
        ? chalk.yellow(`花费: $${stats.cost.toFixed(2)}`)
        : chalk.gray('花费: $0.00');
      const resumeStr = stats.resumes > 0
        ? chalk.cyan(`Resume: ${stats.resumes}`)
        : chalk.gray('Resume: 0');
      const sessionStr = stats.sessions > 0
        ? chalk.cyan(`会话: ${stats.sessions}`)
        : chalk.gray('会话: 0');
      const mcpStr = stats.mcpServers > 0
        ? chalk.magenta(`MCP: ${stats.mcpServers}`)
        : chalk.gray('MCP: 0');
      const skillStr = stats.skills > 0
        ? chalk.green(`Skills: ${stats.skills}`)
        : chalk.gray('Skills: 0');
      const hooksStr = stats.hooks > 0
        ? chalk.magenta(`Hooks: ${stats.hooks}`)
        : chalk.gray('Hooks: 0');
      const diskStr = stats.diskUsage > 0
        ? chalk.yellow(`磁盘: ${formatFileSize(stats.diskUsage)}`)
        : chalk.gray('磁盘: 0 B');

      console.log(`  ${chalk.red('✗')} ${chalk.gray(stats.projectPath)}`);
      console.log(`      ${[costStr, resumeStr, sessionStr, mcpStr, skillStr, hooksStr, diskStr].join(' | ')}`);
    }
    console.log();
  }

  // 打印汇总
  printTreeVerboseSummary(projectStatsMap, result);
}

/**
 * 打印项目成本和 Token 统计
 */
async function printProjectCosts(config: any, result: ScanResult): Promise<void> {
  const allProjects = [...result.validProjects, ...result.invalidProjects];

  if (allProjects.length === 0) {
    console.log(chalk.yellow('没有项目'));
    return;
  }

  // 汇总统计
  let totalCost = 0;
  let totalInputTokens = 0;
  let totalOutputTokens = 0;
  let totalCacheCreation = 0;
  let totalCacheRead = 0;
  let totalLinesAdded = 0;
  let totalLinesRemoved = 0;

  console.log(chalk.bold(`\n共 ${result.totalCount} 个项目成本统计:\n`));

  // 显示有效项目
  if (result.validProjects.length > 0) {
    console.log(chalk.green.bold('有效项目:'));

    const sortedValid = [...result.validProjects].sort((a, b) => {
      const costA = config.projects[a]?.lastCost || 0;
      const costB = config.projects[b]?.lastCost || 0;
      return costB - costA;
    });

    for (const projectPath of sortedValid) {
      const info = config.projects[projectPath];
      if (!info) continue;

      const cost = info.lastCost || 0;
      const inputTokens = info.lastTotalInputTokens || 0;
      const outputTokens = info.lastTotalOutputTokens || 0;
      const cacheCreation = info.lastTotalCacheCreationInputTokens || 0;
      const cacheRead = info.lastTotalCacheReadInputTokens || 0;
      const linesAdded = info.lastLinesAdded || 0;
      const linesRemoved = info.lastLinesRemoved || 0;
      const sessionId = info.lastSessionId || 'N/A';

      totalCost += cost;
      totalInputTokens += inputTokens;
      totalOutputTokens += outputTokens;
      totalCacheCreation += cacheCreation;
      totalCacheRead += cacheRead;
      totalLinesAdded += linesAdded;
      totalLinesRemoved += linesRemoved;

      console.log(`  ${chalk.green('✓')} ${chalk.bold(projectPath)}`);
      console.log(`      💰 花费: ${chalk.yellow('$' + cost.toFixed(4))}`);
      console.log(`      🔢 Tokens: ${chalk.cyan('输入:')}${formatNumber(inputTokens)} | ${chalk.cyan('输出:')}${formatNumber(outputTokens)}`);
      console.log(`      💾 缓存: ${chalk.cyan('创建:')}${formatNumber(cacheCreation)} | ${chalk.cyan('读取:')}${formatNumber(cacheRead)}`);
      console.log(`      📝 代码: ${chalk.green('+' + linesAdded)} | ${chalk.red('-' + linesRemoved)}`);
      console.log(`      🆔 最近会话: ${chalk.gray(sessionId)}`);
      console.log();
    }
  }

  // 显示无效项目
  if (result.invalidProjects.length > 0) {
    console.log(chalk.red.bold('无效项目:'));

    const sortedInvalid = [...result.invalidProjects].sort((a, b) => {
      const costA = config.projects[a]?.lastCost || 0;
      const costB = config.projects[b]?.lastCost || 0;
      return costB - costA;
    });

    for (const projectPath of sortedInvalid) {
      const info = config.projects[projectPath];
      if (!info) continue;

      const cost = info.lastCost || 0;
      const inputTokens = info.lastTotalInputTokens || 0;
      const outputTokens = info.lastTotalOutputTokens || 0;
      const cacheCreation = info.lastTotalCacheCreationInputTokens || 0;
      const cacheRead = info.lastTotalCacheReadInputTokens || 0;
      const linesAdded = info.lastLinesAdded || 0;
      const linesRemoved = info.lastLinesRemoved || 0;
      const sessionId = info.lastSessionId || 'N/A';

      totalCost += cost;
      totalInputTokens += inputTokens;
      totalOutputTokens += outputTokens;
      totalCacheCreation += cacheCreation;
      totalCacheRead += cacheRead;
      totalLinesAdded += linesAdded;
      totalLinesRemoved += linesRemoved;

      console.log(`  ${chalk.red('✗')} ${chalk.gray(projectPath)}`);
      console.log(`      ${chalk.gray('💰 花费: $' + cost.toFixed(4))}`);
      console.log(`      ${chalk.gray('🔢 Tokens: 输入:' + formatNumber(inputTokens) + ' | 输出:' + formatNumber(outputTokens))}`);
      console.log(`      ${chalk.gray('💾 缓存: 创建:' + formatNumber(cacheCreation) + ' | 读取:' + formatNumber(cacheRead))}`);
      console.log(`      ${chalk.gray('📝 代码: +' + linesAdded + ' | -' + linesRemoved)}`);
      console.log(`      ${chalk.gray('🆔 会话: ' + sessionId)}`);
      console.log();
    }
  }

  // 打印汇总
  console.log(chalk.bold('─────────────────────────────────────'));
  console.log(chalk.bold('  汇总'));
  console.log(chalk.bold('─────────────────────────────────────'));
  console.log(`  ${chalk.yellow('💰 总花费:')} $${totalCost.toFixed(4)}`);
  console.log(`  ${chalk.cyan('🔢 输入 Tokens:')} ${chalk.cyan(formatNumber(totalInputTokens))}`);
  console.log(`  ${chalk.cyan('🔢 输出 Tokens:')} ${chalk.cyan(formatNumber(totalOutputTokens))}`);
  console.log(`  ${chalk.cyan('💾 缓存创建:')} ${chalk.cyan(formatNumber(totalCacheCreation))}`);
  console.log(`  ${chalk.cyan('💾 缓存读取:')} ${chalk.cyan(formatNumber(totalCacheRead))}`);
  console.log(`  ${chalk.green('📝 新增代码:')} ${chalk.green(formatNumber(totalLinesAdded))} 行`);
  console.log(`  ${chalk.red('📝 删除代码:')} ${chalk.red(formatNumber(totalLinesRemoved))} 行`);
  console.log(chalk.bold('─────────────────────────────────────'));
  console.log();
}

/**
 * 格式化数字（添加千分位分隔符）
 */
function formatNumber(num: number): string {
  if (num === 0) return '0';
  if (num < 1000) return num.toString();
  return num.toLocaleString('zh-CN');
}

// 运行程序
program.parse();
