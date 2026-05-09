/**
 * 备份管理模块 - 负责备份和恢复
 */
import { BackupInfo, BackupTarget } from './types';
export interface BackupItem extends BackupInfo {
    target: BackupTarget;
}
export declare function getConfigSourcePath(target: BackupTarget): string;
export declare function getBackupTargetFromFilename(filename: string): BackupTarget;
export declare function createBackup(target: BackupTarget): Promise<string>;
export declare function listBackups(): Promise<BackupItem[]>;
export declare function restoreBackup(backupPath: string): Promise<void>;
export declare function deleteBackup(backupPath: string): Promise<void>;
export declare function formatFileSize(bytes: number): string;
//# sourceMappingURL=backup.d.ts.map