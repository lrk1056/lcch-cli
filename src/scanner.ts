/**
 * 扫描器模块 - 负责检测无效项目
 */

import * as fs from 'fs-extra';
import * as path from 'path';
import * as os from 'os';
import chalk from 'chalk';
import { ClaudeConfig, ScanResult, ProjectConfig } from './types';

/**
 * 会话历史记录
 */
export interface SessionHistory {
  display: string;
  timestamp: number;
  project: string;
  sessionId: string;
}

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

/**
 * 格式化相对时间（如：2小时前）
 */
export function formatRelativeTime(timestamp: number): string {
  const now = Date.now();
  const diff = now - timestamp;

  const minute = 60 * 1000;
  const hour = 60 * minute;
  const day = 24 * hour;

  if (diff < minute) {
    return '刚刚';
  } else if (diff < hour) {
    return `${Math.floor(diff / minute)}分钟前`;
  } else if (diff < day) {
    return `${Math.floor(diff / hour)}小时前`;
  } else if (diff < 7 * day) {
    return `${Math.floor(diff / day)}天前`;
  } else {
    return formatDate(new Date(timestamp));
  }
}

/**
 * 读取会话历史
 */
export async function readSessionHistory(): Promise<SessionHistory[]> {
  const historyPath = path.join(os.homedir(), '.claude', 'history.jsonl');

  if (!await fs.pathExists(historyPath)) {
    return [];
  }

  const content = await fs.readFile(historyPath, 'utf-8');
  const lines = content.trim().split('\n').filter(line => line.trim());

  const sessions: SessionHistory[] = [];
  for (const line of lines) {
    try {
      const record = JSON.parse(line);
      if (record.project && record.sessionId) {
        sessions.push({
          display: record.display || '',
          timestamp: record.timestamp || 0,
          project: record.project,
          sessionId: record.sessionId,
        });
      }
    } catch {
      // 忽略解析失败的行
    }
  }

  return sessions;
}

/**
 * 删除指定会话
 * @param sessionIds 要删除的会话ID列表
 * @returns 实际删除的会话数量
 */
export async function deleteSessions(sessionIds: Set<string>): Promise<number> {
  const historyPath = path.join(os.homedir(), '.claude', 'history.jsonl');

  if (!await fs.pathExists(historyPath)) {
    return 0;
  }

  const content = await fs.readFile(historyPath, 'utf-8');
  const lines = content.trim().split('\n').filter(line => line.trim());

  const remainingLines: string[] = [];
  let deletedCount = 0;

  for (const line of lines) {
    try {
      const record = JSON.parse(line);
      if (record.sessionId && sessionIds.has(record.sessionId)) {
        deletedCount++;
      } else {
        remainingLines.push(line);
      }
    } catch {
      // 保留解析失败的行
      remainingLines.push(line);
    }
  }

  // 写回文件
  await fs.writeFile(historyPath, remainingLines.join('\n') + (remainingLines.length > 0 ? '\n' : ''));

  return deletedCount;
}

/**
 * 按项目分组会话
 */
export function groupSessionsByProject(sessions: SessionHistory[]): Map<string, SessionHistory[]> {
  const groups = new Map<string, SessionHistory[]>();

  for (const session of sessions) {
    const list = groups.get(session.project) || [];
    list.push(session);
    groups.set(session.project, list);
  }

  // 对每个项目的会话按时间倒序排列
  for (const [projectPath, list] of groups) {
    list.sort((a, b) => b.timestamp - a.timestamp);
    groups.set(projectPath, list);
  }

  return groups;
}

/**
 * 截断文本到指定长度
 */
export function truncateText(text: string, maxLength: number): string {
  if (text.length <= maxLength) {
    return text;
  }
  return text.substring(0, maxLength - 3) + '...';
}

/**
 * Resume 记录信息
 */
export interface ResumeInfo {
  sessionId: string;
  createdAt: Date;
  messageCount: number;
  compactCount: number;
  lastActivity: Date;
  fileSize: number;
}

/**
 * 获取项目的 resume 信息
 * 扫描 ~/.claude/projects/<project-path>/<session-id>.jsonl 文件
 */
export async function getProjectResumeInfo(projectPath: string): Promise<ResumeInfo[]> {
  const projectsDir = path.join(os.homedir(), '.claude', 'projects');

  // 将项目路径转换为目录名（Claude Code 使用的格式）
  // 例如: /Users/lrk/workspace/project -> -Users-lrk-workspace-project
  const normalizedPath = projectPath.replace(/\//g, '-');
  const projectDir = path.join(projectsDir, normalizedPath);

  if (!await fs.pathExists(projectDir)) {
    return [];
  }

  const entries = await fs.readdir(projectDir, { withFileTypes: true });
  const resumeInfos: ResumeInfo[] = [];

  for (const entry of entries) {
    // 只处理 .jsonl 文件
    if (!entry.isFile() || !entry.name.endsWith('.jsonl')) {
      continue;
    }

    const sessionId = entry.name.replace('.jsonl', '');
    const filePath = path.join(projectDir, entry.name);
    const stats = await fs.stat(filePath);

    // 读取文件内容统计信息
    const content = await fs.readFile(filePath, 'utf-8');
    const lines = content.trim().split('\n').filter(line => line.trim());

    let messageCount = 0;
    let compactCount = 0;
    let lastActivity = stats.mtime;

    for (const line of lines) {
      try {
        const record = JSON.parse(line);
        messageCount++;

        // 检测 compact_boundary 记录
        if (record.subtype === 'compact_boundary' || record.type === 'compact_boundary') {
          compactCount++;
        }

        // 获取最后活动时间
        if (record.timestamp) {
          const recordTime = new Date(record.timestamp);
          if (recordTime > lastActivity) {
            lastActivity = recordTime;
          }
        }
      } catch {
        // 忽略解析失败的行
      }
    }

    resumeInfos.push({
      sessionId,
      createdAt: stats.birthtime || stats.ctime,
      messageCount,
      compactCount,
      lastActivity,
      fileSize: stats.size,
    });
  }

  // 按最后活动时间倒序排列
  return resumeInfos.sort((a, b) => b.lastActivity.getTime() - a.lastActivity.getTime());
}

/**
 * 删除指定 resume 会话文件
 * @param projectPath 项目路径
 * @param sessionIds 要删除的会话ID列表
 * @returns 实际删除的文件数量
 */
export async function deleteProjectResumes(projectPath: string, sessionIds: Set<string>): Promise<number> {
  const projectsDir = path.join(os.homedir(), '.claude', 'projects');
  const normalizedPath = projectPath.replace(/\//g, '-');
  const projectDir = path.join(projectsDir, normalizedPath);

  if (!await fs.pathExists(projectDir)) {
    return 0;
  }

  let deletedCount = 0;

  for (const sessionId of sessionIds) {
    const filePath = path.join(projectDir, `${sessionId}.jsonl`);
    if (await fs.pathExists(filePath)) {
      await fs.remove(filePath);
      deletedCount++;
    }
  }

  // 如果目录为空，删除目录
  const remainingFiles = await fs.readdir(projectDir);
  if (remainingFiles.length === 0) {
    await fs.remove(projectDir);
  }

  return deletedCount;
}
