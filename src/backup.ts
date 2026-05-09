/**
 * 备份管理模块 - 负责备份和恢复
 */

import * as fs from 'fs-extra';
import * as path from 'path';
import * as os from 'os';
import { BackupInfo, BackupTarget } from './types';
import { getConfigPath } from './scanner';

export interface BackupItem extends BackupInfo {
  target: BackupTarget;
}

function getLcchDir(): string {
  return path.join(os.homedir(), '.lcch');
}

function getBackupDir(target: BackupTarget): string {
  const subDir = target === 'config' ? 'config' : 'settings';
  return path.join(getLcchDir(), 'backups', subDir);
}

export function getConfigSourcePath(target: BackupTarget): string {
  if (target === 'config') {
    return getConfigPath();
  }
  return path.join(os.homedir(), '.claude', 'settings.json');
}

export function getBackupTargetFromFilename(filename: string): BackupTarget {
  if (filename.startsWith('.claude.json.')) return 'config';
  if (filename.startsWith('settings.json.')) return 'settings';
  throw new Error(`无法从文件名推断备份类型: ${filename}`);
}

function generateBackupFilename(target: BackupTarget): string {
  const timestamp = Date.now();
  if (target === 'config') {
    return `.claude.json.backup.${timestamp}`;
  }
  return `settings.json.backup.${timestamp}`;
}

export async function createBackup(target: BackupTarget): Promise<string> {
  const sourcePath = getConfigSourcePath(target);
  const backupDir = getBackupDir(target);
  await fs.ensureDir(backupDir);

  const backupFilename = generateBackupFilename(target);
  const backupPath = path.join(backupDir, backupFilename);

  await fs.copy(sourcePath, backupPath);
  return backupPath;
}

export async function listBackups(): Promise<BackupItem[]> {
  const allBackups: BackupItem[] = [];
  const targets: BackupTarget[] = ['config', 'settings'];

  for (const target of targets) {
    const backupDir = getBackupDir(target);

    if (!await fs.pathExists(backupDir)) {
      continue;
    }

    const files = await fs.readdir(backupDir);

    for (const filename of files) {
      if (
        filename.startsWith('.claude.json.backup.') ||
        filename.startsWith('settings.json.backup.')
      ) {
        const backupPath = path.join(backupDir, filename);
        const stats = await fs.stat(backupPath);

        allBackups.push({
          filename,
          path: backupPath,
          createdAt: stats.mtime,
          size: stats.size,
          target,
        });
      }
    }
  }

  return allBackups.sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime());
}

export async function restoreBackup(backupPath: string): Promise<void> {
  if (!await fs.pathExists(backupPath)) {
    throw new Error(`备份文件不存在: ${backupPath}`);
  }

  const filename = path.basename(backupPath);
  const target = getBackupTargetFromFilename(filename);
  const sourcePath = getConfigSourcePath(target);
  const backupDir = getBackupDir(target);

  const autoBackupFilename = target === 'config'
    ? '.claude.json.backup_auto_before_restore'
    : 'settings.json.backup_auto_before_restore';
  const autoBackupPath = path.join(backupDir, autoBackupFilename);
  await fs.copy(sourcePath, autoBackupPath);

  await fs.copy(backupPath, sourcePath);
}

export async function deleteBackup(backupPath: string): Promise<void> {
  if (!await fs.pathExists(backupPath)) {
    throw new Error(`备份文件不存在: ${backupPath}`);
  }

  await fs.remove(backupPath);
}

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
