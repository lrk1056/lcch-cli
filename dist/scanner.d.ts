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
 * 删除指定 resume 会话文件
 * @param projectPath 项目路径
 * @param sessionIds 要删除的会话ID列表
 * @returns 实际删除的文件数量
 */
export declare function deleteProjectResumes(projectPath: string, sessionIds: Set<string>): Promise<number>;
//# sourceMappingURL=scanner.d.ts.map