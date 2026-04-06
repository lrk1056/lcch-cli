/**
 * 备份管理模块 - 负责备份和恢复
 */

import * as fs from 'fs-extra';
import * as path from 'path';
import * as os from 'os';
import { BackupInfo } from './types';
import { getConfigPath } from './scanner';

/**
 * 获取 LCCH 配置目录
 */
function getLcchDir(): string {
  return path.join(os.homedir(), '.lcch');
}

/**
 * 获取备份目录
 */
function getBackupDir(): string {
  return path.join(getLcchDir(), 'backups');
}

/**
 * 确保备份目录存在
 */
async function ensureBackupDir(): Promise<void> {
  const backupDir = getBackupDir();
  await fs.ensureDir(backupDir);
}

/**
 * 生成备份文件名
 */
function generateBackupFilename(): string {
  const timestamp = Date.now();
  return `claude_config_backup.${timestamp}`;
}

/**
 * 创建备份
 */
export async function createBackup(): Promise<string> {
  const configPath = getConfigPath();
  await ensureBackupDir();

  const backupDir = getBackupDir();
  const backupFilename = generateBackupFilename();
  const backupPath = path.join(backupDir, backupFilename);

  await fs.copy(configPath, backupPath);
  return backupPath;
}

/**
 * 列出所有备份
 */
export async function listBackups(): Promise<BackupInfo[]> {
  const backupDir = getBackupDir();

  if (!await fs.pathExists(backupDir)) {
    return [];
  }

  const files = await fs.readdir(backupDir);

  const backups: BackupInfo[] = [];

  for (const filename of files) {
    // 匹配备份文件名格式
    if (filename.startsWith('claude_config_backup.') || filename.startsWith('claude_config_backup_auto_before_restore.')) {
      const backupPath = path.join(backupDir, filename);
      const stats = await fs.stat(backupPath);

      backups.push({
        filename,
        path: backupPath,
        createdAt: stats.mtime,
        size: stats.size,
      });
    }
  }

  // 按创建时间排序（最新的在前）
  return backups.sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime());
}

/**
 * 恢复备份
 */
export async function restoreBackup(backupPath: string): Promise<void> {
  if (!await fs.pathExists(backupPath)) {
    throw new Error(`备份文件不存在: ${backupPath}`);
  }

  const configPath = getConfigPath();
  await ensureBackupDir();

  // 先创建当前配置的备份（以防万一）
  const backupDir = getBackupDir();
  const autoBackupFilename = `claude_config_backup_auto_before_restore.${Date.now()}`;
  const autoBackupPath = path.join(backupDir, autoBackupFilename);
  await fs.copy(configPath, autoBackupPath);

  // 恢复备份
  await fs.copy(backupPath, configPath);
}

/**
 * 删除备份
 */
export async function deleteBackup(backupPath: string): Promise<void> {
  if (!await fs.pathExists(backupPath)) {
    throw new Error(`备份文件不存在: ${backupPath}`);
  }

  await fs.remove(backupPath);
}

/**
 * 格式化文件大小
 */
export function formatFileSize(bytes: number): string {
  const units = ['B', 'KB', 'MB', 'GB'];
  let size = bytes;
  let unitIndex = 0;

  while (size >= 1024 && unitIndex < units.length - 1) {
    size /= 1024;
    unitIndex++;
  }

  return `${size.toFixed(2)} ${units[unitIndex]}`;
}
