/**
 * 备份模块测试
 */

import * as path from 'path';
import { BackupInfo } from './types';
import {
  listBackups,
  createBackup,
  restoreBackup,
  deleteBackup,
  formatFileSize,
  getBackupTargetFromFilename,
  getConfigSourcePath,
} from './backup';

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
  ensureDir: (...args: unknown[]) => mockEnsureDir(...args),
  pathExists: (...args: unknown[]) => mockPathExists(...args),
  copy: (...args: unknown[]) => mockCopy(...args),
  readdir: (...args: unknown[]) => mockReaddir(...args),
  stat: (...args: unknown[]) => mockStat(...args),
  remove: (...args: unknown[]) => mockRemove(...args),
}));

jest.mock('./scanner', () => ({
  getConfigPath: jest.fn().mockReturnValue('/home/user/.claude.json'),
}));

describe('backup 模块测试', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockPathExists.mockResolvedValue(true);
    mockReaddir.mockResolvedValue([]);
  });

  describe('formatFileSize', () => {
    test('应正确格式化字节', () => {
      expect(formatFileSize(500)).toBe('500.00 B');
    });

    test('应正确格式化 KB', () => {
      expect(formatFileSize(1024)).toBe('1.00 KB');
    });

    test('应正确格式化 MB', () => {
      expect(formatFileSize(1024 * 1024)).toBe('1.00 MB');
    });

    test('应正确格式化 GB', () => {
      expect(formatFileSize(1024 * 1024 * 1024)).toBe('1.00 GB');
    });
  });

  describe('getBackupTargetFromFilename', () => {
    test('应正确识别 config 类型', () => {
      expect(getBackupTargetFromFilename('.claude.json.backup.123')).toBe('config');
      expect(getBackupTargetFromFilename('.claude.json.backup_auto_before_restore')).toBe('config');
    });

    test('应正确识别 settings 类型', () => {
      expect(getBackupTargetFromFilename('settings.json.backup.123')).toBe('settings');
      expect(getBackupTargetFromFilename('settings.json.backup_auto_before_restore')).toBe('settings');
    });

    test('无法识别时应抛出错误', () => {
      expect(() => getBackupTargetFromFilename('unknown.txt')).toThrow('无法从文件名推断备份类型');
    });
  });

  describe('getConfigSourcePath', () => {
    test('config 应返回 .claude.json 路径', () => {
      expect(getConfigSourcePath('config')).toBe('/home/user/.claude.json');
    });

    test('settings 应返回 settings.json 路径', () => {
      expect(getConfigSourcePath('settings')).toContain('settings.json');
    });
  });

  describe('createBackup', () => {
    test('应成功创建 config 备份', async () => {
      mockCopy.mockResolvedValueOnce(undefined);

      const result = await createBackup('config');

      expect(result).toContain('.claude.json.backup.');
      expect(mockEnsureDir).toHaveBeenCalled();
      expect(mockCopy).toHaveBeenCalled();
    });

    test('应成功创建 settings 备份', async () => {
      mockCopy.mockResolvedValueOnce(undefined);

      const result = await createBackup('settings');

      expect(result).toContain('settings.json.backup.');
      expect(mockEnsureDir).toHaveBeenCalled();
      expect(mockCopy).toHaveBeenCalled();
    });
  });

  describe('listBackups', () => {
    test('备份目录不存在时应返回空数组', async () => {
      mockPathExists.mockResolvedValue(false);

      const result = await listBackups();

      expect(result).toEqual([]);
    });

    test('应跨目录列出所有备份并按时间倒序', async () => {
      mockReaddir
        .mockResolvedValueOnce([
          '.claude.json.backup.1704067200000',
          'other_file.txt',
        ])
        .mockResolvedValueOnce([
          'settings.json.backup.1704153600000',
        ]);

      mockStat
        .mockResolvedValueOnce({ mtime: new Date(1704067200000), size: 1024 })
        .mockResolvedValueOnce({ mtime: new Date(1704153600000), size: 2048 });

      const result = await listBackups();

      expect(result).toHaveLength(2);
      expect(result[0].filename).toBe('settings.json.backup.1704153600000');
      expect(result[0].target).toBe('settings');
      expect(result[1].filename).toBe('.claude.json.backup.1704067200000');
      expect(result[1].target).toBe('config');
    });

    test('应包含自动备份文件', async () => {
      mockReaddir
        .mockResolvedValueOnce([
          '.claude.json.backup_auto_before_restore',
        ])
        .mockResolvedValueOnce([]);

      mockStat.mockResolvedValue({
        mtime: new Date(1704067200000),
        size: 1024,
      });

      const result = await listBackups();

      expect(result).toHaveLength(1);
      expect(result[0].filename).toBe('.claude.json.backup_auto_before_restore');
      expect(result[0].target).toBe('config');
    });
  });

  describe('restoreBackup', () => {
    test('备份文件不存在时应抛出错误', async () => {
      mockPathExists.mockResolvedValueOnce(false);

      await expect(restoreBackup('/nonexistent/backup')).rejects.toThrow('备份文件不存在');
    });

    test('恢复 config 时应创建固定名称自动备份并恢复', async () => {
      mockPathExists.mockResolvedValue(true);
      mockCopy.mockResolvedValue(undefined);

      await restoreBackup('/home/user/.lcch/backups/config/.claude.json.backup.123');

      expect(mockCopy).toHaveBeenCalledTimes(2);
      expect(mockCopy).toHaveBeenNthCalledWith(
        1,
        '/home/user/.claude.json',
        expect.stringContaining('.claude.json.backup_auto_before_restore')
      );
    });

    test('恢复 settings 时应创建固定名称自动备份并恢复', async () => {
      mockPathExists.mockResolvedValue(true);
      mockCopy.mockResolvedValue(undefined);

      await restoreBackup('/home/user/.lcch/backups/settings/settings.json.backup.123');

      expect(mockCopy).toHaveBeenCalledTimes(2);
      expect(mockCopy).toHaveBeenNthCalledWith(
        1,
        expect.stringContaining('settings.json'),
        expect.stringContaining('settings.json.backup_auto_before_restore')
      );
    });
  });

  describe('deleteBackup', () => {
    test('备份文件不存在时应抛出错误', async () => {
      mockPathExists.mockResolvedValueOnce(false);

      await expect(deleteBackup('/nonexistent/backup')).rejects.toThrow('备份文件不存在');
    });

    test('应成功删除备份', async () => {
      mockPathExists.mockResolvedValue(true);
      mockRemove.mockResolvedValue(undefined);

      await deleteBackup('/path/to/backup');

      expect(mockRemove).toHaveBeenCalledWith('/path/to/backup');
    });
  });
});
