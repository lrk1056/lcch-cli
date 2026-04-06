/**
 * 扫描器模块 - 负责检测无效项目
 */

import * as fs from 'fs-extra';
import * as path from 'path';
import * as os from 'os';
import chalk from 'chalk';
import { ClaudeConfig, ScanResult, ProjectConfig } from './types';

/**
 * 获取 Claude 配置文件路径
 */
export function getConfigPath(): string {
  return path.join(os.homedir(), '.claude.json');
}

/**
 * 读取 Claude 配置文件
 */
export async function readConfig(): Promise<ClaudeConfig> {
  const configPath = getConfigPath();

  if (!await fs.pathExists(configPath)) {
    throw new Error(`配置文件不存在: ${configPath}`);
  }

  const content = await fs.readFile(configPath, 'utf-8');
  return JSON.parse(content) as ClaudeConfig;
}

/**
 * 写入 Claude 配置文件
 */
export async function writeConfig(config: ClaudeConfig): Promise<void> {
  const configPath = getConfigPath();
  await fs.writeFile(configPath, JSON.stringify(config, null, 2));
}

/**
 * 扫描项目，检查路径是否存在
 */
export async function scanProjects(config: ClaudeConfig): Promise<ScanResult> {
  const projects = Object.keys(config.projects);
  const validProjects: string[] = [];
  const invalidProjects: string[] = [];

  for (const projectPath of projects) {
    // 处理路径中的 ~ 符号
    const expandedPath = projectPath.replace(/^~/, os.homedir());

    if (await fs.pathExists(expandedPath)) {
      validProjects.push(projectPath);
    } else {
      invalidProjects.push(projectPath);
    }
  }

  return {
    validProjects,
    invalidProjects,
    totalCount: projects.length,
    validCount: validProjects.length,
    invalidCount: invalidProjects.length,
  };
}

/**
 * 获取项目的详细信息
 */
export function getProjectInfo(config: ClaudeConfig, projectPath: string): ProjectConfig | undefined {
  return config.projects[projectPath];
}

/**
 * 从配置中删除项目
 */
export function removeProjects(config: ClaudeConfig, projectPaths: string[]): void {
  for (const projectPath of projectPaths) {
    delete config.projects[projectPath];
  }
}

/**
 * 构建项目树结构
 */
export function buildProjectTree(projectPaths: string[]): Map<string, any> {
  const tree = new Map<string, any>();

  for (const projectPath of projectPaths) {
    // 统一使用 / 作为分隔符，并分割路径
    const normalizedPath = projectPath.replace(/\\/g, '/');
    const parts = normalizedPath.split('/').filter(p => p);

    if (parts.length === 0) continue;

    let current = tree;

    for (let i = 0; i < parts.length; i++) {
      const part = parts[i];
      const isLast = i === parts.length - 1;

      if (isLast) {
        // 最后一个部分是项目名
        current.set(part, { _isLeaf: true, _fullPath: projectPath });
      } else {
        // 中间部分是目录
        if (!current.has(part)) {
          current.set(part, new Map<string, any>());
        }
        const nextLevel = current.get(part);
        if (nextLevel instanceof Map) {
          current = nextLevel;
        }
      }
    }
  }

  return tree;
}

/**
 * 打印项目树
 */
export function printProjectTree(
  tree: Map<string, any>,
  prefix: string = '',
  isLast: boolean = true,
  validProjects: Set<string> = new Set(),
  invalidProjects: Set<string> = new Set()
): void {
  const entries = Array.from(tree.entries());

  for (let i = 0; i < entries.length; i++) {
    const [name, value] = entries[i];
    const isLastItem = i === entries.length - 1;
    const connector = isLastItem ? '└── ' : '├── ';
    const childPrefix = isLastItem ? '    ' : '│   ';

    if (value && typeof value === 'object' && value._isLeaf) {
      // 叶子节点（项目）
      const isValid = validProjects.has(value._fullPath);
      const isInvalid = invalidProjects.has(value._fullPath);
      if (isValid) {
        console.log(`${prefix}${connector}${name} ${chalk.green('✓')}`);
      } else if (isInvalid) {
        console.log(`${prefix}${connector}${name} ${chalk.red('✗')}`);
      } else {
        console.log(`${prefix}${connector}${name}`);
      }
    } else if (value instanceof Map) {
      // 目录节点
      console.log(`${prefix}${connector}${chalk.blue(name)}`);
      printProjectTree(value, prefix + childPrefix, isLastItem, validProjects, invalidProjects);
    }
  }
}

/**
 * 格式化日期
 */
export function formatDate(date: Date): string {
  return date.toLocaleString('zh-CN', {
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  });
}
