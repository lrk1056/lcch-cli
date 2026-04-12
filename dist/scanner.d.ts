/**
 * 扫描器模块 - 负责检测无效项目
 */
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
export declare function getConfigPath(): string;
/**
 * 读取 Claude 配置文件
 */
export declare function readConfig(): Promise<ClaudeConfig>;
/**
 * 写入 Claude 配置文件
 */
export declare function writeConfig(config: ClaudeConfig): Promise<void>;
/**
 * 获取 Claude settings 文件路径（全局）
 */
export declare function getSettingsPath(): string;
/**
 * 获取项目级 settings 文件路径
 */
export declare function getProjectSettingsPath(projectPath: string): string;
/**
 * 读取指定路径的 settings 文件
 */
export declare function readSettingsAt(settingsPath: string): Promise<Record<string, unknown> | null>;
/**
 * 读取 Claude settings 文件（全局）
 */
export declare function readSettings(): Promise<Record<string, unknown> | null>;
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
export declare function getAllHooksWithScope(config: ClaudeConfig): Promise<HookInfo[]>;
/**
 * 按作用范围分组 hooks
 */
export declare function groupHooksByScope(hooks: HookInfo[]): {
    global: HookInfo[];
    project: Map<string, HookInfo[]>;
};
/**
 * 按事件分组 hooks
 */
export declare function groupHooksByEvent(hooks: HookInfo[]): Map<string, HookInfo[]>;
/**
 * 扫描项目，检查路径是否存在
 */
export declare function scanProjects(config: ClaudeConfig): Promise<ScanResult>;
/**
 * 获取项目的详细信息
 */
export declare function getProjectInfo(config: ClaudeConfig, projectPath: string): ProjectConfig | undefined;
/**
 * 从配置中删除项目
 */
export declare function removeProjects(config: ClaudeConfig, projectPaths: string[]): void;
/**
 * 构建项目树结构
 */
export declare function buildProjectTree(projectPaths: string[]): Map<string, any>;
/**
 * 打印项目树
 */
export declare function printProjectTree(tree: Map<string, any>, prefix?: string, isLast?: boolean, validProjects?: Set<string>, invalidProjects?: Set<string>): void;
/**
 * 格式化日期
 */
export declare function formatDate(date: Date): string;
/**
 * 格式化相对时间（如：2小时前）
 */
export declare function formatRelativeTime(timestamp: number): string;
/**
 * 读取会话历史
 */
export declare function readSessionHistory(): Promise<SessionHistory[]>;
/**
 * 删除指定会话
 * @param sessionIds 要删除的会话ID列表
 * @returns 实际删除的会话数量
 */
export declare function deleteSessions(sessionIds: Set<string>): Promise<number>;
/**
 * 按项目分组会话
 */
export declare function groupSessionsByProject(sessions: SessionHistory[]): Map<string, SessionHistory[]>;
/**
 * 截断文本到指定长度
 */
export declare function truncateText(text: string, maxLength: number): string;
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
export declare function getProjectResumeInfo(projectPath: string): Promise<ResumeInfo[]>;
/**
 * 扫描所有孤立的 resume 目录（不在 config 中的项目）
 * @param configProjects config 中的项目路径集合
 * @returns 孤立的 resume 信息列表
 */
export declare function getOrphanedResumes(configProjects: Set<string>): Promise<Array<{
    normalizedPath: string;
    resumes: ResumeInfo[];
}>>;
/**
 * 删除指定 resume 会话文件
 * @param projectPath 项目路径
 * @param sessionIds 要删除的会话ID列表
 * @returns 实际删除的文件数量
 */
export declare function deleteProjectResumes(projectPath: string, sessionIds: Set<string>): Promise<number>;
export interface McpServerInfo {
    name: string;
    config: Record<string, unknown>;
    scope: 'global' | 'project';
    projectPath?: string;
}
/**
 * 获取所有 MCP 服务器信息
 */
export declare function getAllMcpServers(config: ClaudeConfig): McpServerInfo[];
/**
 * 按范围分组 MCP 服务器
 */
export declare function groupMcpServersByScope(mcpServers: McpServerInfo[]): {
    global: McpServerInfo[];
    project: Map<string, McpServerInfo[]>;
};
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
    totalSessionHistory: number;
    sessionHistoryByCategory: SessionStatsByCategory;
    totalResumeSessions: number;
    resumeSessionsByCategory: ResumeStatsByCategory;
    totalCost: number;
    avgCostPerProject: number;
    costByCategory: {
        valid: number;
        invalid: number;
    };
    totalInputTokens: number;
    totalOutputTokens: number;
    totalCacheCreationTokens: number;
    totalCacheReadTokens: number;
    totalToolUsage: number;
    totalSkillUsage: number;
    toolDetails: Array<{
        name: string;
        count: number;
        lastUsedAt: number;
    }>;
    skillDetails: Array<{
        name: string;
        count: number;
        lastUsedAt: number;
    }>;
    usageDays: number;
    lastActivity?: Date;
    totalGithubRepos: number;
    companionInfo?: {
        name: string;
        personality: string;
        hatchedAt: Date;
    };
}
/**
 * 计算全局统计信息
 */
export declare function calculateGlobalStats(config: ClaudeConfig): Promise<GlobalStats>;
/**
 * 缓存信息类型
 */
export interface CacheInfo {
    name: string;
    description: string;
    path: string;
    fileCount: number;
    totalSize: number;
    lastModified?: Date;
}
/**
 * API Prompt 缓存统计
 */
export interface PromptCacheStats {
    cacheReadInputTokens: number;
    cacheCreationInputTokens: number;
    modelUsage: Record<string, {
        inputTokens: number;
        outputTokens: number;
        cacheReadInputTokens: number;
        cacheCreationInputTokens: number;
        costUSD: number;
    }>;
}
/**
 * 获取各类缓存信息
 */
export declare function getCacheInfo(): Promise<CacheInfo[]>;
/**
 * 获取 API Prompt 缓存统计
 */
export declare function getPromptCacheStats(): Promise<PromptCacheStats | null>;
/**
 * 扫描到的密钥信息
 */
export interface SecretFinding {
    type: string;
    description: string;
    path: string;
    line?: number;
    context: string;
    masked: string;
    originalSecret: string;
    fullMatch: string;
}
/**
 * 扫描缓存目录中的密钥
 */
export declare function scanCacheSecrets(): Promise<SecretFinding[]>;
/**
 * 项目敏感信息扫描结果
 */
export interface ProjectSecretFinding extends SecretFinding {
    replacement: string;
}
/**
 * 单个文件的备份信息
 */
export interface FileBackupInfo {
    originalPath: string;
    backupPath: string;
}
/**
 * 掩码项目敏感信息的结果
 */
export interface MaskProjectResult {
    projectPath: string;
    backups: FileBackupInfo[];
    findings: ProjectSecretFinding[];
    filesModified: string[];
    totalReplacements: number;
}
/**
 * 扫描项目缓存目录中的敏感信息（~/.claude/projects/<normalized-path>/）
 * 使用与 scanCacheSecrets 相同的扫描规则
 * @param normalizedPath 项目规范化路径（如 "-Users-lrk-project"）
 * @returns 敏感信息发现列表
 */
export declare function scanProjectCacheSecrets(normalizedPath: string): Promise<SecretFinding[]>;
/**
 * 获取所有项目缓存目录（包括孤立的）
 * @returns 所有规范化路径列表
 */
export declare function getAllProjectCacheDirs(): Promise<string[]>;
/**
 * 扫描项目目录中的敏感信息（真实项目目录）
 * 使用与 scanCacheSecrets 相同的扫描规则
 */
export declare function scanProjectSecrets(projectPath: string): Promise<ProjectSecretFinding[]>;
/**
 * 执行敏感信息掩码替换
 * 只在包含敏感信息的文件旁边创建备份（aaa.jsonl.backup.时间戳）
 */
export declare function maskProjectSecrets(projectPath: string, findings: ProjectSecretFinding[]): Promise<MaskProjectResult>;
//# sourceMappingURL=scanner.d.ts.map