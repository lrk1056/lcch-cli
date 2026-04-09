/**
 * 会话导出模块 - 负责导出项目会话到文件
 */
import { ExportOptions } from './types';
/**
 * 会话消息
 */
export interface SessionMessage {
    type: string;
    message?: {
        role: string;
        content: Array<{
            type: string;
            text?: string;
            [key: string]: unknown;
        }>;
    };
    timestamp?: string;
    uuid?: string;
    sessionId?: string;
    parentUuid?: string;
    isSidechain?: boolean;
    userType?: string;
}
/**
 * 项目会话
 */
export interface ProjectSession {
    sessionId: string;
    messages: SessionMessage[];
}
/**
 * 导出结果
 */
export interface ExportResult {
    projectPath: string;
    fileName: string;
    fullPath: string;
    sessionCount: number;
    messageCount: number;
}
/**
 * 读取单个会话的消息
 */
export declare function readSessionMessages(projectPath: string, sessionId: string): Promise<SessionMessage[]>;
/**
 * 读取项目的所有会话
 */
export declare function readProjectSessions(projectPath: string): Promise<ProjectSession[]>;
/**
 * 生成唯一的导出文件名
 */
export declare function generateExportFileName(projectPath: string, format: 'json' | 'markdown' | 'html' | 'text', usedNames: Set<string>): string;
/**
 * 导出单个项目的会话
 */
export declare function exportProjectSessions(projectPath: string, format: 'json' | 'markdown' | 'html' | 'text', outputDir: string, usedNames: Set<string>, options?: ExportOptions): Promise<ExportResult | null>;
/**
 * 获取默认输出目录
 */
export declare function getDefaultOutputDir(): string;
/**
 * 格式化文件大小
 */
export declare function formatFileSize(bytes: number): string;
//# sourceMappingURL=export.d.ts.map