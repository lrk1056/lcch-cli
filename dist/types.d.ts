/**
 * Claude 配置类型定义
 */
/**
 * 单个项目的配置信息
 */
export interface ProjectConfig {
    allowedTools: string[];
    mcpContextUris: string[];
    mcpServers: Record<string, unknown>;
    enabledMcpjsonServers: string[];
    disabledMcpjsonServers: string[];
    hasTrustDialogAccepted: boolean;
    projectOnboardingSeenCount: number;
    hasClaudeMdExternalIncludesApproved: boolean;
    hasClaudeMdExternalIncludesWarningShown: boolean;
    hasCompletedProjectOnboarding?: boolean;
    exampleFiles?: string[];
    exampleFilesGeneratedAt?: number;
    lastCost: number;
    lastAPIDuration: number;
    lastAPIDurationWithoutRetries: number;
    lastToolDuration: number;
    lastDuration: number;
    lastLinesAdded: number;
    lastLinesRemoved: number;
    lastTotalInputTokens: number;
    lastTotalOutputTokens: number;
    lastTotalCacheCreationInputTokens: number;
    lastTotalCacheReadInputTokens: number;
    lastTotalWebSearchRequests: number;
    lastFpsAverage?: number;
    lastFpsLow1Pct?: number;
    lastModelUsage: Record<string, unknown>;
    lastSessionId: string;
    lastSessionMetrics: Record<string, unknown>;
}
/**
 * Claude 配置文件的根结构
 */
export interface ClaudeConfig {
    numStartups: number;
    installMethod: string;
    tipsHistory: Record<string, number>;
    promptQueueUseCount: number;
    mcpServers: Record<string, unknown>;
    hasCompletedOnboarding: boolean;
    firstStartTime: string;
    opusProMigrationComplete?: boolean;
    sonnet1m45MigrationComplete?: boolean;
    userID: string;
    clientDataCache: {
        data: unknown;
        timestamp: number;
    };
    cachedChromeExtensionInstalled: boolean;
    projects: Record<string, ProjectConfig>;
    lastReleaseNotesSeen?: string;
    officialMarketplaceAutoInstallAttempted?: boolean;
    officialMarketplaceAutoInstalled?: boolean;
    changelogLastFetched?: number;
    toolUsage?: Record<string, {
        usageCount: number;
        lastUsedAt: number;
    }>;
    skillUsage?: Record<string, {
        usageCount: number;
        lastUsedAt: number;
    }>;
    githubRepoPaths?: Record<string, string[]>;
    showSpinnerTree?: boolean;
    lastPlanModeUse?: number;
    opus1mMergeNoticeSeenCount?: number;
    deepLinkTerminal?: string;
    migrationVersion?: number;
    companion?: {
        name: string;
        personality: string;
        hatchedAt: number;
    };
}
/**
 * 扫描结果
 */
export interface ScanResult {
    /** 有效项目列表 */
    validProjects: string[];
    /** 无效项目列表 */
    invalidProjects: string[];
    /** 总项目数 */
    totalCount: number;
    /** 有效项目数 */
    validCount: number;
    /** 无效项目数 */
    invalidCount: number;
}
/**
 * 备份文件信息
 */
export interface BackupInfo {
    filename: string;
    path: string;
    createdAt: Date;
    size: number;
}
/**
 * 内容类型 - 消息内容块的类型
 */
export type ContentType = 'text' | 'tool_use' | 'tool_result' | 'thinking';
/**
 * 导出选项 - 控制导出哪些数据
 */
export interface ExportOptions {
    /** 要导出的会话ID列表（空数组表示全部） */
    sessions: string[];
    /** 要导出的角色列表（空数组表示全部） */
    roles: ('user' | 'assistant')[];
    /** 要导出的内容类型列表（空数组表示全部） */
    contentTypes: ContentType[];
}
/**
 * 备份目标类型
 */
export type BackupTarget = 'config' | 'settings';
//# sourceMappingURL=types.d.ts.map