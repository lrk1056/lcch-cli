/**
 * 备份管理模块 - 负责备份和恢复
 */
import { BackupInfo } from './types';
/**
 * 创建备份
 */
export declare function createBackup(): Promise<string>;
/**
 * 列出所有备份
 */
export declare function listBackups(): Promise<BackupInfo[]>;
/**
 * 恢复备份
 */
export declare function restoreBackup(backupPath: string): Promise<void>;
/**
 * 删除备份
 */
export declare function deleteBackup(backupPath: string): Promise<void>;
/**
 * 格式化文件大小
 */
export declare function formatFileSize(bytes: number): string;
//# sourceMappingURL=backup.d.ts.map