"use strict";
/**
 * 验证模块测试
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
Object.defineProperty(exports, "__esModule", { value: true });
const os = __importStar(require("os"));
const scanner_1 = require("./scanner");
// 模拟 fs.pathExists
const mockPathExists = jest.fn();
jest.mock('fs-extra', () => ({
    pathExists: (...args) => mockPathExists(...args),
}));
describe('scanProjects 验证模块', () => {
    // 测试用的基础配置
    const baseConfig = {
        numStartups: 0,
        installMethod: '',
        tipsHistory: {},
        promptQueueUseCount: 0,
        mcpServers: {},
        hasCompletedOnboarding: false,
        firstStartTime: '',
        userID: '',
        clientDataCache: { data: null, timestamp: 0 },
        cachedChromeExtensionInstalled: false,
        projects: {},
    };
    beforeEach(() => {
        jest.clearAllMocks();
        mockPathExists.mockResolvedValue(true); // 默认返回 true
    });
    test('应正确识别存在的项目为有效', async () => {
        const config = {
            ...baseConfig,
            projects: {
                '/Users/test/project1': { allowedTools: [], mcpContextUris: [], mcpServers: {}, enabledMcpjsonServers: [], disabledMcpjsonServers: [], hasTrustDialogAccepted: false, projectOnboardingSeenCount: 0, hasClaudeMdExternalIncludesApproved: false, hasClaudeMdExternalIncludesWarningShown: false, lastCost: 0, lastAPIDuration: 0, lastAPIDurationWithoutRetries: 0, lastToolDuration: 0, lastDuration: 0, lastLinesAdded: 0, lastLinesRemoved: 0, lastTotalInputTokens: 0, lastTotalOutputTokens: 0, lastTotalCacheCreationInputTokens: 0, lastTotalCacheReadInputTokens: 0, lastTotalWebSearchRequests: 0, lastModelUsage: {}, lastSessionId: '', lastSessionMetrics: {} },
                '/Users/test/project2': { allowedTools: [], mcpContextUris: [], mcpServers: {}, enabledMcpjsonServers: [], disabledMcpjsonServers: [], hasTrustDialogAccepted: false, projectOnboardingSeenCount: 0, hasClaudeMdExternalIncludesApproved: false, hasClaudeMdExternalIncludesWarningShown: false, lastCost: 0, lastAPIDuration: 0, lastAPIDurationWithoutRetries: 0, lastToolDuration: 0, lastDuration: 0, lastLinesAdded: 0, lastLinesRemoved: 0, lastTotalInputTokens: 0, lastTotalOutputTokens: 0, lastTotalCacheCreationInputTokens: 0, lastTotalCacheReadInputTokens: 0, lastTotalWebSearchRequests: 0, lastModelUsage: {}, lastSessionId: '', lastSessionMetrics: {} },
            },
        };
        const result = await (0, scanner_1.scanProjects)(config);
        expect(result.validProjects).toHaveLength(2);
        expect(result.invalidProjects).toHaveLength(0);
        expect(result.validCount).toBe(2);
        expect(result.invalidCount).toBe(0);
        expect(result.totalCount).toBe(2);
    });
    test('应正确识别不存在的项目为无效', async () => {
        const config = {
            ...baseConfig,
            projects: {
                '/Users/test/nonexistent': { allowedTools: [], mcpContextUris: [], mcpServers: {}, enabledMcpjsonServers: [], disabledMcpjsonServers: [], hasTrustDialogAccepted: false, projectOnboardingSeenCount: 0, hasClaudeMdExternalIncludesApproved: false, hasClaudeMdExternalIncludesWarningShown: false, lastCost: 0, lastAPIDuration: 0, lastAPIDurationWithoutRetries: 0, lastToolDuration: 0, lastDuration: 0, lastLinesAdded: 0, lastLinesRemoved: 0, lastTotalInputTokens: 0, lastTotalOutputTokens: 0, lastTotalCacheCreationInputTokens: 0, lastTotalCacheReadInputTokens: 0, lastTotalWebSearchRequests: 0, lastModelUsage: {}, lastSessionId: '', lastSessionMetrics: {} },
            },
        };
        // 模拟项目路径不存在
        mockPathExists.mockResolvedValue(false);
        const result = await (0, scanner_1.scanProjects)(config);
        expect(result.validProjects).toHaveLength(0);
        expect(result.invalidProjects).toHaveLength(1);
        expect(result.validCount).toBe(0);
        expect(result.invalidCount).toBe(1);
    });
    test('应正确混合有效和无效项目', async () => {
        const config = {
            ...baseConfig,
            projects: {
                '/Users/test/valid1': { allowedTools: [], mcpContextUris: [], mcpServers: {}, enabledMcpjsonServers: [], disabledMcpjsonServers: [], hasTrustDialogAccepted: false, projectOnboardingSeenCount: 0, hasClaudeMdExternalIncludesApproved: false, hasClaudeMdExternalIncludesWarningShown: false, lastCost: 0, lastAPIDuration: 0, lastAPIDurationWithoutRetries: 0, lastToolDuration: 0, lastDuration: 0, lastLinesAdded: 0, lastLinesRemoved: 0, lastTotalInputTokens: 0, lastTotalOutputTokens: 0, lastTotalCacheCreationInputTokens: 0, lastTotalCacheReadInputTokens: 0, lastTotalWebSearchRequests: 0, lastModelUsage: {}, lastSessionId: '', lastSessionMetrics: {} },
                '/Users/test/invalid1': { allowedTools: [], mcpContextUris: [], mcpServers: {}, enabledMcpjsonServers: [], disabledMcpjsonServers: [], hasTrustDialogAccepted: false, projectOnboardingSeenCount: 0, hasClaudeMdExternalIncludesApproved: false, hasClaudeMdExternalIncludesWarningShown: false, lastCost: 0, lastAPIDuration: 0, lastAPIDurationWithoutRetries: 0, lastToolDuration: 0, lastDuration: 0, lastLinesAdded: 0, lastLinesRemoved: 0, lastTotalInputTokens: 0, lastTotalOutputTokens: 0, lastTotalCacheCreationInputTokens: 0, lastTotalCacheReadInputTokens: 0, lastTotalWebSearchRequests: 0, lastModelUsage: {}, lastSessionId: '', lastSessionMetrics: {} },
                '/Users/test/valid2': { allowedTools: [], mcpContextUris: [], mcpServers: {}, enabledMcpjsonServers: [], disabledMcpjsonServers: [], hasTrustDialogAccepted: false, projectOnboardingSeenCount: 0, hasClaudeMdExternalIncludesApproved: false, hasClaudeMdExternalIncludesWarningShown: false, lastCost: 0, lastAPIDuration: 0, lastAPIDurationWithoutRetries: 0, lastToolDuration: 0, lastDuration: 0, lastLinesAdded: 0, lastLinesRemoved: 0, lastTotalInputTokens: 0, lastTotalOutputTokens: 0, lastTotalCacheCreationInputTokens: 0, lastTotalCacheReadInputTokens: 0, lastTotalWebSearchRequests: 0, lastModelUsage: {}, lastSessionId: '', lastSessionMetrics: {} },
                '/Users/test/invalid2': { allowedTools: [], mcpContextUris: [], mcpServers: {}, enabledMcpjsonServers: [], disabledMcpjsonServers: [], hasTrustDialogAccepted: false, projectOnboardingSeenCount: 0, hasClaudeMdExternalIncludesApproved: false, hasClaudeMdExternalIncludesWarningShown: false, lastCost: 0, lastAPIDuration: 0, lastAPIDurationWithoutRetries: 0, lastToolDuration: 0, lastDuration: 0, lastLinesAdded: 0, lastLinesRemoved: 0, lastTotalInputTokens: 0, lastTotalOutputTokens: 0, lastTotalCacheCreationInputTokens: 0, lastTotalCacheReadInputTokens: 0, lastTotalWebSearchRequests: 0, lastModelUsage: {}, lastSessionId: '', lastSessionMetrics: {} },
            },
        };
        // 根据调用顺序返回不同结果
        mockPathExists
            .mockResolvedValueOnce(true) // valid1 存在
            .mockResolvedValueOnce(false) // invalid1 不存在
            .mockResolvedValueOnce(true) // valid2 存在
            .mockResolvedValueOnce(false); // invalid2 不存在
        const result = await (0, scanner_1.scanProjects)(config);
        expect(result.validProjects).toHaveLength(2);
        expect(result.invalidProjects).toHaveLength(2);
        expect(result.totalCount).toBe(4);
    });
    test('应正确处理空项目列表', async () => {
        const config = {
            ...baseConfig,
            projects: {},
        };
        const result = await (0, scanner_1.scanProjects)(config);
        expect(result.validProjects).toHaveLength(0);
        expect(result.invalidProjects).toHaveLength(0);
        expect(result.totalCount).toBe(0);
        expect(result.validCount).toBe(0);
        expect(result.invalidCount).toBe(0);
    });
    test('应正确展开 ~ 路径为家目录', async () => {
        const config = {
            ...baseConfig,
            projects: {
                '~/myproject': { allowedTools: [], mcpContextUris: [], mcpServers: {}, enabledMcpjsonServers: [], disabledMcpjsonServers: [], hasTrustDialogAccepted: false, projectOnboardingSeenCount: 0, hasClaudeMdExternalIncludesApproved: false, hasClaudeMdExternalIncludesWarningShown: false, lastCost: 0, lastAPIDuration: 0, lastAPIDurationWithoutRetries: 0, lastToolDuration: 0, lastDuration: 0, lastLinesAdded: 0, lastLinesRemoved: 0, lastTotalInputTokens: 0, lastTotalOutputTokens: 0, lastTotalCacheCreationInputTokens: 0, lastTotalCacheReadInputTokens: 0, lastTotalWebSearchRequests: 0, lastModelUsage: {}, lastSessionId: '', lastSessionMetrics: {} },
            },
        };
        await (0, scanner_1.scanProjects)(config);
        // 验证 pathExists 被调用时传入的路径包含家目录
        expect(mockPathExists).toHaveBeenCalledWith(expect.stringMatching(new RegExp(process.env.HOME || os.homedir(), 'i')));
    });
});
//# sourceMappingURL=scanner.test.js.map