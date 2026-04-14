/**
 * 验证模块测试
 */

import * as os from 'os';
import { ClaudeConfig } from './types';
import { scanProjects } from './scanner';

// 模拟 fs.pathExists
const mockPathExists = jest.fn();
jest.mock('fs-extra', () => ({
  pathExists: (...args: unknown[]) => mockPathExists(...args),
}));

describe('scanProjects 验证模块', () => {
  // 测试用的基础配置
  const baseConfig: ClaudeConfig = {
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
    const config: ClaudeConfig = {
      ...baseConfig,
      projects: {
        '/Users/test/project1': { allowedTools: [], mcpContextUris: [], mcpServers: {}, enabledMcpjsonServers: [], disabledMcpjsonServers: [], hasTrustDialogAccepted: false, projectOnboardingSeenCount: 0, hasClaudeMdExternalIncludesApproved: false, hasClaudeMdExternalIncludesWarningShown: false, lastCost: 0, lastAPIDuration: 0, lastAPIDurationWithoutRetries: 0, lastToolDuration: 0, lastDuration: 0, lastLinesAdded: 0, lastLinesRemoved: 0, lastTotalInputTokens: 0, lastTotalOutputTokens: 0, lastTotalCacheCreationInputTokens: 0, lastTotalCacheReadInputTokens: 0, lastTotalWebSearchRequests: 0, lastModelUsage: {}, lastSessionId: '', lastSessionMetrics: {} },
        '/Users/test/project2': { allowedTools: [], mcpContextUris: [], mcpServers: {}, enabledMcpjsonServers: [], disabledMcpjsonServers: [], hasTrustDialogAccepted: false, projectOnboardingSeenCount: 0, hasClaudeMdExternalIncludesApproved: false, hasClaudeMdExternalIncludesWarningShown: false, lastCost: 0, lastAPIDuration: 0, lastAPIDurationWithoutRetries: 0, lastToolDuration: 0, lastDuration: 0, lastLinesAdded: 0, lastLinesRemoved: 0, lastTotalInputTokens: 0, lastTotalOutputTokens: 0, lastTotalCacheCreationInputTokens: 0, lastTotalCacheReadInputTokens: 0, lastTotalWebSearchRequests: 0, lastModelUsage: {}, lastSessionId: '', lastSessionMetrics: {} },
      },
    };

    const result = await scanProjects(config);

    expect(result.validProjects).toHaveLength(2);
    expect(result.invalidProjects).toHaveLength(0);
    expect(result.validCount).toBe(2);
    expect(result.invalidCount).toBe(0);
    expect(result.totalCount).toBe(2);
  });

  test('应正确识别不存在的项目为无效', async () => {
    const config: ClaudeConfig = {
      ...baseConfig,
      projects: {
        '/Users/test/nonexistent': { allowedTools: [], mcpContextUris: [], mcpServers: {}, enabledMcpjsonServers: [], disabledMcpjsonServers: [], hasTrustDialogAccepted: false, projectOnboardingSeenCount: 0, hasClaudeMdExternalIncludesApproved: false, hasClaudeMdExternalIncludesWarningShown: false, lastCost: 0, lastAPIDuration: 0, lastAPIDurationWithoutRetries: 0, lastToolDuration: 0, lastDuration: 0, lastLinesAdded: 0, lastLinesRemoved: 0, lastTotalInputTokens: 0, lastTotalOutputTokens: 0, lastTotalCacheCreationInputTokens: 0, lastTotalCacheReadInputTokens: 0, lastTotalWebSearchRequests: 0, lastModelUsage: {}, lastSessionId: '', lastSessionMetrics: {} },
      },
    };

    // 模拟项目路径不存在
    mockPathExists.mockResolvedValue(false);

    const result = await scanProjects(config);

    expect(result.validProjects).toHaveLength(0);
    expect(result.invalidProjects).toHaveLength(1);
    expect(result.validCount).toBe(0);
    expect(result.invalidCount).toBe(1);
  });

  test('应正确混合有效和无效项目', async () => {
    const config: ClaudeConfig = {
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
      .mockResolvedValueOnce(true)   // valid1 存在
      .mockResolvedValueOnce(false)  // invalid1 不存在
      .mockResolvedValueOnce(true)   // valid2 存在
      .mockResolvedValueOnce(false); // invalid2 不存在

    const result = await scanProjects(config);

    expect(result.validProjects).toHaveLength(2);
    expect(result.invalidProjects).toHaveLength(2);
    expect(result.totalCount).toBe(4);
  });

  test('应正确处理空项目列表', async () => {
    const config: ClaudeConfig = {
      ...baseConfig,
      projects: {},
    };

    const result = await scanProjects(config);

    expect(result.validProjects).toHaveLength(0);
    expect(result.invalidProjects).toHaveLength(0);
    expect(result.totalCount).toBe(0);
    expect(result.validCount).toBe(0);
    expect(result.invalidCount).toBe(0);
  });

  test('应正确展开 ~ 路径为家目录', async () => {
    const config: ClaudeConfig = {
      ...baseConfig,
      projects: {
        '~/myproject': { allowedTools: [], mcpContextUris: [], mcpServers: {}, enabledMcpjsonServers: [], disabledMcpjsonServers: [], hasTrustDialogAccepted: false, projectOnboardingSeenCount: 0, hasClaudeMdExternalIncludesApproved: false, hasClaudeMdExternalIncludesWarningShown: false, lastCost: 0, lastAPIDuration: 0, lastAPIDurationWithoutRetries: 0, lastToolDuration: 0, lastDuration: 0, lastLinesAdded: 0, lastLinesRemoved: 0, lastTotalInputTokens: 0, lastTotalOutputTokens: 0, lastTotalCacheCreationInputTokens: 0, lastTotalCacheReadInputTokens: 0, lastTotalWebSearchRequests: 0, lastModelUsage: {}, lastSessionId: '', lastSessionMetrics: {} },
      },
    };

    await scanProjects(config);

    // 验证 pathExists 被调用时传入的路径包含家目录
    expect(mockPathExists).toHaveBeenCalledWith(
      expect.stringMatching(new RegExp(process.env.HOME || os.homedir(), 'i'))
    );
  });
});