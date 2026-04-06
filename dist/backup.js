"use strict";
/**
 * 备份管理模块 - 负责备份和恢复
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
exports.createBackup = createBackup;
exports.listBackups = listBackups;
exports.restoreBackup = restoreBackup;
exports.deleteBackup = deleteBackup;
exports.formatFileSize = formatFileSize;
const fs = __importStar(require("fs-extra"));
const path = __importStar(require("path"));
const os = __importStar(require("os"));
const scanner_1 = require("./scanner");
/**
 * 获取 LCCH 配置目录
 */
function getLcchDir() {
    return path.join(os.homedir(), '.lcch');
}
/**
 * 获取备份目录
 */
function getBackupDir() {
    return path.join(getLcchDir(), 'backups');
}
/**
 * 确保备份目录存在
 */
async function ensureBackupDir() {
    const backupDir = getBackupDir();
    await fs.ensureDir(backupDir);
}
/**
 * 生成备份文件名
 */
function generateBackupFilename() {
    const timestamp = Date.now();
    return `claude_config_backup.${timestamp}`;
}
/**
 * 创建备份
 */
async function createBackup() {
    const configPath = (0, scanner_1.getConfigPath)();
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
async function listBackups() {
    const backupDir = getBackupDir();
    if (!await fs.pathExists(backupDir)) {
        return [];
    }
    const files = await fs.readdir(backupDir);
    const backups = [];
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
async function restoreBackup(backupPath) {
    if (!await fs.pathExists(backupPath)) {
        throw new Error(`备份文件不存在: ${backupPath}`);
    }
    const configPath = (0, scanner_1.getConfigPath)();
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
async function deleteBackup(backupPath) {
    if (!await fs.pathExists(backupPath)) {
        throw new Error(`备份文件不存在: ${backupPath}`);
    }
    await fs.remove(backupPath);
}
/**
 * 格式化文件大小
 */
function formatFileSize(bytes) {
    const units = ['B', 'KB', 'MB', 'GB'];
    let size = bytes;
    let unitIndex = 0;
    while (size >= 1024 && unitIndex < units.length - 1) {
        size /= 1024;
        unitIndex++;
    }
    return `${size.toFixed(2)} ${units[unitIndex]}`;
}
//# sourceMappingURL=backup.js.map