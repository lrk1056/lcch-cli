"use strict";
/**
 * 导出模块测试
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
const path = __importStar(require("path"));
const os = __importStar(require("os"));
const export_1 = require("./export");
// 模拟 fs-extra
const mockPathExists = jest.fn();
const mockReadFile = jest.fn();
const mockReaddir = jest.fn();
const mockWriteFile = jest.fn();
const mockEnsureDir = jest.fn();
jest.mock('fs-extra', () => ({
    pathExists: (...args) => mockPathExists(...args),
    readFile: (...args) => mockReadFile(...args),
    readdir: (...args) => mockReaddir(...args),
    writeFile: (...args) => mockWriteFile(...args),
    ensureDir: (...args) => mockEnsureDir(...args),
}));
describe('export 模块测试', () => {
    describe('generateExportFileName', () => {
        test('应为 JSON 格式生成正确的文件名', () => {
            const result = (0, export_1.generateExportFileName)('/test/project', 'json', new Set());
            expect(result).toBe('project-sessions.json');
        });
        test('应为 Markdown 格式生成正确的文件名', () => {
            const result = (0, export_1.generateExportFileName)('/test/project', 'markdown', new Set());
            expect(result).toBe('project-sessions.md');
        });
        test('应为 HTML 格式生成正确的文件名', () => {
            const result = (0, export_1.generateExportFileName)('/test/project', 'html', new Set());
            expect(result).toBe('project-sessions.html');
        });
        test('应为 text 格式生成正确的文件名', () => {
            const result = (0, export_1.generateExportFileName)('/test/project', 'text', new Set());
            expect(result).toBe('project-sessions.txt');
        });
        test('应处理文件名冲突', () => {
            const usedNames = new Set(['project-sessions.json']);
            const result = (0, export_1.generateExportFileName)('/test/project', 'json', usedNames);
            expect(result).toBe('project-1-sessions.json');
        });
    });
    describe('formatFileSize', () => {
        test('应正确格式化字节', () => {
            expect((0, export_1.formatFileSize)(500)).toBe('500 B');
        });
        test('应正确格式化 KB', () => {
            expect((0, export_1.formatFileSize)(1024)).toBe('1 KB');
        });
        test('应正确格式化 MB', () => {
            expect((0, export_1.formatFileSize)(1024 * 1024)).toBe('1 MB');
        });
        test('应正确格式化 GB', () => {
            expect((0, export_1.formatFileSize)(1024 * 1024 * 1024)).toBe('1 GB');
        });
        test('应正确处理大数值', () => {
            expect((0, export_1.formatFileSize)(2048)).toBe('2 KB');
        });
    });
    describe('readSessionMessages', () => {
        beforeEach(() => {
            jest.clearAllMocks();
        });
        test('文件不存在时应返回空数组', async () => {
            mockPathExists.mockResolvedValueOnce(false);
            const result = await (0, export_1.readSessionMessages)('/test/project', 'session1');
            expect(result).toEqual([]);
        });
        test('应正确解析 JSONL 格式的消息', async () => {
            const jsonlContent = JSON.stringify({
                type: 'message',
                message: { role: 'user', content: [{ type: 'text', text: 'Hello' }] },
            }) + '\n' +
                JSON.stringify({
                    type: 'message',
                    message: { role: 'assistant', content: [{ type: 'text', text: 'Hi there!' }] },
                });
            mockPathExists.mockResolvedValueOnce(true);
            mockReadFile.mockResolvedValueOnce(jsonlContent);
            const result = await (0, export_1.readSessionMessages)('/test/project', 'session1');
            expect(result).toHaveLength(2);
            expect(result[0].message?.role).toBe('user');
            expect(result[1].message?.role).toBe('assistant');
        });
        test('应处理空的 JSONL 内容', async () => {
            mockPathExists.mockResolvedValueOnce(true);
            mockReadFile.mockResolvedValueOnce('');
            const result = await (0, export_1.readSessionMessages)('/test/project', 'session1');
            expect(result).toEqual([]);
        });
        test('应忽略解析失败的行', async () => {
            const jsonlContent = JSON.stringify({
                type: 'message',
                message: { role: 'user', content: [{ type: 'text', text: 'Hello' }] },
            }) + '\n' +
                'invalid json line\n' +
                JSON.stringify({
                    type: 'message',
                    message: { role: 'assistant', content: [{ type: 'text', text: 'Hi!' }] },
                });
            mockPathExists.mockResolvedValueOnce(true);
            mockReadFile.mockResolvedValueOnce(jsonlContent);
            const result = await (0, export_1.readSessionMessages)('/test/project', 'session1');
            // 应该跳过无效的行，只保留2条有效消息
            expect(result).toHaveLength(2);
        });
    });
    describe('readProjectSessions', () => {
        beforeEach(() => {
            jest.clearAllMocks();
        });
        test('项目目录不存在时应返回空数组', async () => {
            mockPathExists.mockResolvedValueOnce(false);
            const result = await (0, export_1.readProjectSessions)('/test/nonexistent');
            expect(result).toEqual([]);
        });
        test('应正确读取项目会话', async () => {
            const mockDir = path.join(os.homedir(), '.claude', 'projects', '-Users-test-project');
            // 模拟带文件类型的目录条目
            const mockEntries = [
                { isFile: () => true, name: 'session1.jsonl' },
                { isFile: () => true, name: 'session2.jsonl' },
                { isFile: () => false, name: 'other.txt' },
            ];
            const session1Content = JSON.stringify({
                type: 'message',
                message: { role: 'user', content: [{ type: 'text', text: 'Hello' }] },
            }) + '\n';
            const session2Content = JSON.stringify({
                type: 'message',
                message: { role: 'assistant', content: [{ type: 'text', text: 'Hi' }] },
            }) + '\n';
            mockPathExists
                .mockResolvedValueOnce(true) // 项目目录存在
                .mockResolvedValueOnce(true) // session1.jsonl 存在
                .mockResolvedValueOnce(true); // session2.jsonl 存在
            mockReaddir.mockResolvedValueOnce(mockEntries);
            mockReadFile
                .mockResolvedValueOnce(session1Content)
                .mockResolvedValueOnce(session2Content);
            const result = await (0, export_1.readProjectSessions)('/Users/test/project');
            expect(result).toHaveLength(2);
            expect(result[0].sessionId).toBe('session1');
            expect(result[1].sessionId).toBe('session2');
        });
    });
});
//# sourceMappingURL=export.test.js.map