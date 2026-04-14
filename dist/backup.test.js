"use strict";
/**
 * 备份模块测试
 */
Object.defineProperty(exports, "__esModule", { value: true });
const backup_1 = require("./backup");
// 模拟各个 fs 函数
const mockEnsureDir = jest.fn().mockResolvedValue(undefined);
const mockPathExists = jest.fn().mockResolvedValue(true);
const mockCopy = jest.fn().mockResolvedValue(undefined);
const mockReaddir = jest.fn().mockResolvedValue([]);
const mockStat = jest.fn().mockResolvedValue({
    mtime: new Date('2024-01-01'),
    size: 1024,
});
const mockRemove = jest.fn().mockResolvedValue(undefined);
jest.mock('fs-extra', () => ({
    ensureDir: (...args) => mockEnsureDir(...args),
    pathExists: (...args) => mockPathExists(...args),
    copy: (...args) => mockCopy(...args),
    readdir: (...args) => mockReaddir(...args),
    stat: (...args) => mockStat(...args),
    remove: (...args) => mockRemove(...args),
}));
jest.mock('./scanner', () => ({
    getConfigPath: jest.fn().mockReturnValue('/home/user/.claude.json'),
}));
describe('backup 模块测试', () => {
    describe('formatFileSize', () => {
        test('应正确格式化字节', () => {
            expect((0, backup_1.formatFileSize)(500)).toBe('500.00 B');
        });
        test('应正确格式化 KB', () => {
            expect((0, backup_1.formatFileSize)(1024)).toBe('1.00 KB');
        });
        test('应正确格式化 MB', () => {
            expect((0, backup_1.formatFileSize)(1024 * 1024)).toBe('1.00 MB');
        });
        test('应正确格式化 GB', () => {
            expect((0, backup_1.formatFileSize)(1024 * 1024 * 1024)).toBe('1.00 GB');
        });
        test('应正确处理大数值', () => {
            expect((0, backup_1.formatFileSize)(2048)).toBe('2.00 KB');
        });
    });
    describe('listBackups', () => {
        beforeEach(() => {
            jest.clearAllMocks();
            // 重置默认 mock 行为
            mockPathExists.mockResolvedValue(true);
            mockReaddir.mockResolvedValue([]);
        });
        test('备份目录不存在时应返回空数组', async () => {
            mockPathExists.mockResolvedValueOnce(false);
            const result = await (0, backup_1.listBackups)();
            expect(result).toEqual([]);
        });
        test('应正确列出备份文件并按时间倒序', async () => {
            const mockFiles = [
                'claude_config_backup.1704067200000',
                'claude_config_backup.1704153600000',
                'other_file.txt',
            ];
            // 模拟不同文件有不同的 mtime（时间戳大的更新）
            mockStat
                .mockResolvedValueOnce({ mtime: new Date(1704067200000), size: 1024 })
                .mockResolvedValueOnce({ mtime: new Date(1704153600000), size: 2048 });
            mockReaddir.mockResolvedValueOnce(mockFiles);
            const result = await (0, backup_1.listBackups)();
            // 应过滤掉非备份文件，结果应按时间倒序（最新的在前）
            expect(result).toHaveLength(2);
            // 时间戳 1704153600000 > 1704067200000，所以第一个应该是 1704153600000
            expect(result[0].filename).toBe('claude_config_backup.1704153600000');
        });
        test('应包含自动备份文件', async () => {
            const mockFiles = [
                'claude_config_backup_auto_before_restore.1704067200000',
            ];
            mockStat.mockImplementation(() => Promise.resolve({
                mtime: new Date(1704067200000),
                size: 1024,
            }));
            mockReaddir.mockResolvedValueOnce(mockFiles);
            const result = await (0, backup_1.listBackups)();
            expect(result).toHaveLength(1);
            expect(result[0].filename).toBe('claude_config_backup_auto_before_restore.1704067200000');
        });
    });
    describe('createBackup', () => {
        beforeEach(() => {
            jest.clearAllMocks();
        });
        test('应成功创建备份', async () => {
            mockCopy.mockResolvedValueOnce(undefined);
            const result = await (0, backup_1.createBackup)();
            expect(result).toContain('claude_config_backup.');
            expect(mockEnsureDir).toHaveBeenCalled();
            expect(mockCopy).toHaveBeenCalled();
        });
    });
    describe('restoreBackup', () => {
        beforeEach(() => {
            jest.clearAllMocks();
        });
        test('备份文件不存在时应抛出错误', async () => {
            mockPathExists.mockResolvedValueOnce(false);
            await expect((0, backup_1.restoreBackup)('/nonexistent/backup')).rejects.toThrow('备份文件不存在');
        });
        test('应成功恢复备份', async () => {
            mockPathExists.mockResolvedValue(true);
            mockCopy.mockResolvedValue(undefined);
            await (0, backup_1.restoreBackup)('/path/to/backup');
            // 应创建自动备份并恢复
            expect(mockCopy).toHaveBeenCalledTimes(2);
        });
    });
    describe('deleteBackup', () => {
        beforeEach(() => {
            jest.clearAllMocks();
        });
        test('备份文件不存在时应抛出错误', async () => {
            mockPathExists.mockResolvedValueOnce(false);
            await expect((0, backup_1.deleteBackup)('/nonexistent/backup')).rejects.toThrow('备份文件不存在');
        });
        test('应成功删除备份', async () => {
            mockPathExists.mockResolvedValue(true);
            mockRemove.mockResolvedValue(undefined);
            await (0, backup_1.deleteBackup)('/path/to/backup');
            expect(mockRemove).toHaveBeenCalledWith('/path/to/backup');
        });
    });
});
// 辅助函数：用于解析路径
function basename(p) {
    return p.split('/').pop() || '';
}
//# sourceMappingURL=backup.test.js.map