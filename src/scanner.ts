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
 * 获取 Claude settings 文件路径（全局）
 */
export function getSettingsPath(): string {
  return path.join(os.homedir(), '.claude', 'settings.json');
}

/**
 * 获取项目级 settings 文件路径
 */
export function getProjectSettingsPath(projectPath: string): string {
  return path.join(projectPath, '.claude', 'settings.json');
}

/**
 * 读取指定路径的 settings 文件
 */
export async function readSettingsAt(settingsPath: string): Promise<Record<string, unknown> | null> {
  if (!await fs.pathExists(settingsPath)) {
    return null;
  }

  const content = await fs.readFile(settingsPath, 'utf-8');
  return JSON.parse(content) as Record<string, unknown>;
}

/**
 * 读取 Claude settings 文件（全局）
 */
export async function readSettings(): Promise<Record<string, unknown> | null> {
  const settingsPath = getSettingsPath();
  return readSettingsAt(settingsPath);
}

/**
 * Hook 信息（带作用范围）
 */
export interface HookInfo {
  event: string;
  matcher?: string;
  type: string;
  command?: string;
  index: number;
  scope: 'global' | 'project';
  projectPath?: string;
}

/**
 * 获取所有 hooks（全局 + 项目级）
 */
export async function getAllHooksWithScope(config: ClaudeConfig): Promise<HookInfo[]> {
  const hookInfos: HookInfo[] = [];

  // 读取全局 hooks
  const globalSettings = await readSettings();
  if (globalSettings && globalSettings.hooks) {
    const hooks = globalSettings.hooks as Record<string, Array<{
      matcher?: string;
      hooks: Array<{
        type: string;
        command?: string;
      }>;
    }>>;

    for (const [event, hookList] of Object.entries(hooks)) {
      if (!Array.isArray(hookList)) continue;

      for (let i = 0; i < hookList.length; i++) {
        const hookGroup = hookList[i];
        if (!hookGroup.hooks || !Array.isArray(hookGroup.hooks)) continue;

        for (const hook of hookGroup.hooks) {
          hookInfos.push({
            event,
            matcher: hookGroup.matcher,
            type: hook.type,
            command: hook.command,
            index: i,
            scope: 'global',
          });
        }
      }
    }
  }

  // 读取项目级 hooks
  for (const projectPath of Object.keys(config.projects)) {
    const expandedPath = projectPath.replace(/^~/, os.homedir());
    const projectSettingsPath = getProjectSettingsPath(expandedPath);
    const projectSettings = await readSettingsAt(projectSettingsPath);

    if (projectSettings && projectSettings.hooks) {
      const hooks = projectSettings.hooks as Record<string, Array<{
        matcher?: string;
        hooks: Array<{
          type: string;
          command?: string;
        }>;
      }>>;

      for (const [event, hookList] of Object.entries(hooks)) {
        if (!Array.isArray(hookList)) continue;

        for (let i = 0; i < hookList.length; i++) {
          const hookGroup = hookList[i];
          if (!hookGroup.hooks || !Array.isArray(hookGroup.hooks)) continue;

          for (const hook of hookGroup.hooks) {
            hookInfos.push({
              event,
              matcher: hookGroup.matcher,
              type: hook.type,
              command: hook.command,
              index: i,
              scope: 'project',
              projectPath,
            });
          }
        }
      }
    }
  }

  return hookInfos;
}

/**
 * 按作用范围分组 hooks
 */
export function groupHooksByScope(hooks: HookInfo[]): {
  global: HookInfo[];
  project: Map<string, HookInfo[]>;
} {
  const global: HookInfo[] = [];
  const project = new Map<string, HookInfo[]>();

  for (const hook of hooks) {
    if (hook.scope === 'global') {
      global.push(hook);
    } else if (hook.scope === 'project' && hook.projectPath) {
      const list = project.get(hook.projectPath) || [];
      list.push(hook);
      project.set(hook.projectPath, list);
    }
  }

  return { global, project };
}

/**
 * 按事件分组 hooks
 */
export function groupHooksByEvent(hooks: HookInfo[]): Map<string, HookInfo[]> {
  const groups = new Map<string, HookInfo[]>();

  for (const hook of hooks) {
    const list = groups.get(hook.event) || [];
    list.push(hook);
    groups.set(hook.event, list);
  }

  return groups;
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
      console.log(`${prefix}${connector}${chalk.white(name)}`);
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
 * 扫描所有孤立的 resume 目录（不在 config 中的项目）
 * @param configProjects config 中的项目路径集合
 * @returns 孤立的 resume 信息列表
 */
export async function getOrphanedResumes(configProjects: Set<string>): Promise<Array<{
  normalizedPath: string;
  resumes: ResumeInfo[];
}>> {
  const projectsDir = path.join(os.homedir(), '.claude', 'projects');

  if (!await fs.pathExists(projectsDir)) {
    return [];
  }

  // 将 config 中的项目路径转换为 normalized 形式
  const normalizedConfigProjects = new Set<string>();
  for (const projectPath of configProjects) {
    normalizedConfigProjects.add(projectPath.replace(/\//g, '-'));
  }

  const entries = await fs.readdir(projectsDir, { withFileTypes: true });
  const orphanedResumes: Array<{
    normalizedPath: string;
    resumes: ResumeInfo[];
  }> = [];

  for (const entry of entries) {
    if (!entry.isDirectory()) {
      continue;
    }

    const normalizedPath = entry.name;

    // 如果这个 normalized path 不在 config 中，则是孤立的
    if (!normalizedConfigProjects.has(normalizedPath)) {
      const projectDir = path.join(projectsDir, normalizedPath);
      const resumeInfos = await scanResumesInDir(projectDir);
      if (resumeInfos.length > 0) {
        orphanedResumes.push({
          normalizedPath,
          resumes: resumeInfos,
        });
      }
    }
  }

  return orphanedResumes;
}

/**
 * 扫描指定目录中的 resume 文件
 */
async function scanResumesInDir(dirPath: string): Promise<ResumeInfo[]> {
  if (!await fs.pathExists(dirPath)) {
    return [];
  }

  const entries = await fs.readdir(dirPath, { withFileTypes: true });
  const resumeInfos: ResumeInfo[] = [];

  for (const entry of entries) {
    if (!entry.isFile() || !entry.name.endsWith('.jsonl')) {
      continue;
    }

    const sessionId = entry.name.replace('.jsonl', '');
    const filePath = path.join(dirPath, entry.name);
    const stats = await fs.stat(filePath);

    const content = await fs.readFile(filePath, 'utf-8');
    const lines = content.trim().split('\n').filter(line => line.trim());

    let messageCount = 0;
    let compactCount = 0;
    let lastActivity = stats.mtime;

    for (const line of lines) {
      try {
        const record = JSON.parse(line);
        if (record.type === 'message' && record.message) {
          messageCount++;
        }
        if (record.type === 'compact') {
          compactCount++;
        }
        if (record.timestamp) {
          const timestamp = new Date(record.timestamp);
          if (timestamp > lastActivity) {
            lastActivity = timestamp;
          }
        }
      } catch {
        // 跳过解析错误的行
      }
    }

    resumeInfos.push({
      sessionId,
      createdAt: stats.birthtime,
      lastActivity,
      messageCount,
      compactCount,
      fileSize: stats.size,
    });
  }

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

export interface McpServerInfo {
  name: string;
  config: Record<string, unknown>;
  scope: 'global' | 'project';
  projectPath?: string;
}

/**
 * 获取所有 MCP 服务器信息
 */
export function getAllMcpServers(config: ClaudeConfig): McpServerInfo[] {
  const mcpServers: McpServerInfo[] = [];

  // 全局 MCP 服务器
  if (config.mcpServers) {
    for (const [name, serverConfig] of Object.entries(config.mcpServers)) {
      mcpServers.push({
        name,
        config: serverConfig as Record<string, unknown>,
        scope: 'global',
      });
    }
  }

  // 项目级 MCP 服务器
  for (const [projectPath, projectConfig] of Object.entries(config.projects)) {
    if (projectConfig.mcpServers) {
      for (const [name, serverConfig] of Object.entries(projectConfig.mcpServers)) {
        mcpServers.push({
          name,
          config: serverConfig as Record<string, unknown>,
          scope: 'project',
          projectPath,
        });
      }
    }
  }

  return mcpServers;
}

/**
 * 按范围分组 MCP 服务器
 */
export function groupMcpServersByScope(mcpServers: McpServerInfo[]): {
  global: McpServerInfo[];
  project: Map<string, McpServerInfo[]>;
} {
  const global: McpServerInfo[] = [];
  const project = new Map<string, McpServerInfo[]>();

  for (const server of mcpServers) {
    if (server.scope === 'global') {
      global.push(server);
    } else if (server.scope === 'project' && server.projectPath) {
      const list = project.get(server.projectPath) || [];
      list.push(server);
      project.set(server.projectPath, list);
    }
  }

  return { global, project };
}

export interface SessionStatsByCategory {
  valid: number;
  invalid: number;
  orphaned: number;
}

export interface ResumeStatsByCategory {
  valid: number;
  invalid: number;
  orphaned: number;
}

/**
 * 获取全局统计信息
 */
export interface GlobalStats {
  // 会话统计（总计和分类）
  totalSessionHistory: number;
  sessionHistoryByCategory: SessionStatsByCategory;
  totalResumeSessions: number;
  resumeSessionsByCategory: ResumeStatsByCategory;

  // 费用统计
  totalCost: number;
  avgCostPerProject: number;
  costByCategory: {
    valid: number;
    invalid: number;
  };

  // Token 统计
  totalInputTokens: number;
  totalOutputTokens: number;
  totalCacheCreationTokens: number;
  totalCacheReadTokens: number;

  // 工具统计
  totalToolUsage: number;
  totalSkillUsage: number;
  toolDetails: Array<{ name: string; count: number; lastUsedAt: number }>;
  skillDetails: Array<{ name: string; count: number; lastUsedAt: number }>;

  // 时间统计
  usageDays: number;
  lastActivity?: Date;

  // GitHub 统计
  totalGithubRepos: number;

  // 其他
  companionInfo?: {
    name: string;
    personality: string;
    hatchedAt: Date;
  };
}

/**
 * 计算全局统计信息
 */
export async function calculateGlobalStats(config: ClaudeConfig): Promise<GlobalStats> {
  // 获取配置中的所有项目路径
  const configProjects = new Set(Object.keys(config.projects));

  // 会话历史统计
  const sessions = await readSessionHistory();
  const totalSessionHistory = sessions.length;

  // 按项目状态分类统计会话历史
  const sessionHistoryByCategory: SessionStatsByCategory = {
    valid: 0,
    invalid: 0,
    orphaned: 0,
  };

  for (const session of sessions) {
    const projectPath = session.project;
    if (!projectPath) {
      sessionHistoryByCategory.orphaned++;
      continue;
    }

    if (configProjects.has(projectPath)) {
      // 项目在配置中，需要检查路径是否有效
      const expandedPath = projectPath.replace(/^~/, os.homedir());
      if (await fs.pathExists(expandedPath)) {
        sessionHistoryByCategory.valid++;
      } else {
        sessionHistoryByCategory.invalid++;
      }
    } else {
      // 项目不在配置中（孤立会话）
      sessionHistoryByCategory.orphaned++;
    }
  }

  // Resume 会话统计
  let totalResumeSessions = 0;
  const resumeSessionsByCategory: ResumeStatsByCategory = {
    valid: 0,
    invalid: 0,
    orphaned: 0,
  };

  const projectsDir = path.join(os.homedir(), '.claude', 'projects');
  if (await fs.pathExists(projectsDir)) {
    const projectDirs = await fs.readdir(projectsDir, { withFileTypes: true });
    for (const dir of projectDirs) {
      if (dir.isDirectory()) {
        // 将目录名还原为项目路径（Claude 使用 - 替换 /）
        // 例如: -Users-lrk-workspace-project -> /Users/lrk/workspace/project
        const normalizedPath = dir.name.replace(/-/g, '/');
        // 检查是否是有效项目
        let category: 'valid' | 'invalid' | 'orphaned';
        if (configProjects.has(normalizedPath)) {
          if (await fs.pathExists(normalizedPath)) {
            category = 'valid';
          } else {
            category = 'invalid';
          }
        } else {
          category = 'orphaned';
        }

        const projectDir = path.join(projectsDir, dir.name);
        const files = await fs.readdir(projectDir);
        const resumeCount = files.filter(f => f.endsWith('.jsonl')).length;
        totalResumeSessions += resumeCount;
        resumeSessionsByCategory[category] += resumeCount;
      }
    }
  }

  // 费用统计（按项目状态分类）
  let totalCost = 0;
  let validCost = 0;
  let invalidCost = 0;
  let totalInputTokens = 0;
  let totalOutputTokens = 0;
  let totalCacheCreationTokens = 0;
  let totalCacheReadTokens = 0;
  let lastActivity: Date | undefined;

  for (const [projectPath, projectConfig] of Object.entries(config.projects)) {
    const cost = projectConfig.lastCost || 0;
    totalCost += cost;

    // 判断项目状态并累加到相应分类
    const expandedPath = projectPath.replace(/^~/, os.homedir());
    if (await fs.pathExists(expandedPath)) {
      validCost += cost;
    } else {
      invalidCost += cost;
    }

    totalInputTokens += projectConfig.lastTotalInputTokens || 0;
    totalOutputTokens += projectConfig.lastTotalOutputTokens || 0;
    totalCacheCreationTokens += projectConfig.lastTotalCacheCreationInputTokens || 0;
    totalCacheReadTokens += projectConfig.lastTotalCacheReadInputTokens || 0;

    // 获取最后活动时间
    const metrics = projectConfig.lastSessionMetrics as Record<string, unknown> | undefined;
    if (metrics?.timestamp) {
      const activityTime = new Date(metrics.timestamp as string);
      if (!lastActivity || activityTime > lastActivity) {
        lastActivity = activityTime;
      }
    }
  }

  const projectCount = Object.keys(config.projects).length;

  // 工具使用统计
  const toolUsage = config.toolUsage || {};
  const totalToolUsage = Object.values(toolUsage).reduce(
    (sum, usage) => sum + (usage.usageCount || 0), 0
  );
  const toolDetails = Object.entries(toolUsage)
    .map(([name, usage]) => ({
      name,
      count: usage.usageCount || 0,
      lastUsedAt: usage.lastUsedAt || 0,
    }))
    .sort((a, b) => b.count - a.count);

  const skillUsage = config.skillUsage || {};
  const totalSkillUsage = Object.values(skillUsage).reduce(
    (sum, usage) => sum + (usage.usageCount || 0), 0
  );
  const skillDetails = Object.entries(skillUsage)
    .map(([name, usage]) => ({
      name,
      count: usage.usageCount || 0,
      lastUsedAt: usage.lastUsedAt || 0,
    }))
    .sort((a, b) => b.count - a.count);

  // 时间统计
  let usageDays = 0;
  if (config.firstStartTime) {
    const firstStart = new Date(config.firstStartTime);
    const now = new Date();
    usageDays = Math.floor((now.getTime() - firstStart.getTime()) / (1000 * 60 * 60 * 24));
  }

  // GitHub 统计
  const totalGithubRepos = Object.values(config.githubRepoPaths || {}).reduce(
    (sum, repos) => sum + repos.length, 0
  );

  // Companion 信息
  let companionInfo: GlobalStats['companionInfo'] | undefined;
  if (config.companion) {
    companionInfo = {
      name: config.companion.name,
      personality: config.companion.personality,
      hatchedAt: new Date(config.companion.hatchedAt),
    };
  }

  return {
    totalSessionHistory,
    sessionHistoryByCategory,
    totalResumeSessions,
    resumeSessionsByCategory,
    totalCost,
    avgCostPerProject: projectCount > 0 ? totalCost / projectCount : 0,
    costByCategory: {
      valid: validCost,
      invalid: invalidCost,
    },
    totalInputTokens,
    totalOutputTokens,
    totalCacheCreationTokens,
    totalCacheReadTokens,
    totalToolUsage,
    totalSkillUsage,
    toolDetails,
    skillDetails,
    usageDays,
    lastActivity,
    totalGithubRepos,
    companionInfo,
  };
}
