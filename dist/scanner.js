"use strict";
/**
 * 扫描器模块 - 负责检测无效项目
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
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.getConfigPath = getConfigPath;
exports.readConfig = readConfig;
exports.writeConfig = writeConfig;
exports.scanProjects = scanProjects;
exports.getProjectInfo = getProjectInfo;
exports.removeProjects = removeProjects;
exports.buildProjectTree = buildProjectTree;
exports.printProjectTree = printProjectTree;
exports.formatDate = formatDate;
exports.formatRelativeTime = formatRelativeTime;
exports.readSessionHistory = readSessionHistory;
exports.deleteSessions = deleteSessions;
exports.groupSessionsByProject = groupSessionsByProject;
exports.truncateText = truncateText;
exports.getProjectResumeInfo = getProjectResumeInfo;
exports.deleteProjectResumes = deleteProjectResumes;
const fs = __importStar(require("fs-extra"));
const path = __importStar(require("path"));
const os = __importStar(require("os"));
const chalk_1 = __importDefault(require("chalk"));
/**
 * 获取 Claude 配置文件路径
 */
function getConfigPath() {
    return path.join(os.homedir(), '.claude.json');
}
/**
 * 读取 Claude 配置文件
 */
async function readConfig() {
    const configPath = getConfigPath();
    if (!await fs.pathExists(configPath)) {
        throw new Error(`配置文件不存在: ${configPath}`);
    }
    const content = await fs.readFile(configPath, 'utf-8');
    return JSON.parse(content);
}
/**
 * 写入 Claude 配置文件
 */
async function writeConfig(config) {
    const configPath = getConfigPath();
    await fs.writeFile(configPath, JSON.stringify(config, null, 2));
}
/**
 * 扫描项目，检查路径是否存在
 */
async function scanProjects(config) {
    const projects = Object.keys(config.projects);
    const validProjects = [];
    const invalidProjects = [];
    for (const projectPath of projects) {
        // 处理路径中的 ~ 符号
        const expandedPath = projectPath.replace(/^~/, os.homedir());
        if (await fs.pathExists(expandedPath)) {
            validProjects.push(projectPath);
        }
        else {
            invalidProjects.push(projectPath);
        }
    }
    return {
        validProjects,
        invalidProjects,
        totalCount: projects.length,
        validCount: validProjects.length,
        invalidCount: invalidProjects.length,
    };
}
/**
 * 获取项目的详细信息
 */
function getProjectInfo(config, projectPath) {
    return config.projects[projectPath];
}
/**
 * 从配置中删除项目
 */
function removeProjects(config, projectPaths) {
    for (const projectPath of projectPaths) {
        delete config.projects[projectPath];
    }
}
/**
 * 构建项目树结构
 */
function buildProjectTree(projectPaths) {
    const tree = new Map();
    for (const projectPath of projectPaths) {
        // 统一使用 / 作为分隔符，并分割路径
        const normalizedPath = projectPath.replace(/\\/g, '/');
        const parts = normalizedPath.split('/').filter(p => p);
        if (parts.length === 0)
            continue;
        let current = tree;
        for (let i = 0; i < parts.length; i++) {
            const part = parts[i];
            const isLast = i === parts.length - 1;
            if (isLast) {
                // 最后一个部分是项目名
                current.set(part, { _isLeaf: true, _fullPath: projectPath });
            }
            else {
                // 中间部分是目录
                if (!current.has(part)) {
                    current.set(part, new Map());
                }
                const nextLevel = current.get(part);
                if (nextLevel instanceof Map) {
                    current = nextLevel;
                }
            }
        }
    }
    return tree;
}
/**
 * 打印项目树
 */
function printProjectTree(tree, prefix = '', isLast = true, validProjects = new Set(), invalidProjects = new Set()) {
    const entries = Array.from(tree.entries());
    for (let i = 0; i < entries.length; i++) {
        const [name, value] = entries[i];
        const isLastItem = i === entries.length - 1;
        const connector = isLastItem ? '└── ' : '├── ';
        const childPrefix = isLastItem ? '    ' : '│   ';
        if (value && typeof value === 'object' && value._isLeaf) {
            // 叶子节点（项目）
            const isValid = validProjects.has(value._fullPath);
            const isInvalid = invalidProjects.has(value._fullPath);
            if (isValid) {
                console.log(`${prefix}${connector}${name} ${chalk_1.default.green('✓')}`);
            }
            else if (isInvalid) {
                console.log(`${prefix}${connector}${name} ${chalk_1.default.red('✗')}`);
            }
            else {
                console.log(`${prefix}${connector}${name}`);
            }
        }
        else if (value instanceof Map) {
            // 目录节点
            console.log(`${prefix}${connector}${chalk_1.default.blue(name)}`);
            printProjectTree(value, prefix + childPrefix, isLastItem, validProjects, invalidProjects);
        }
    }
}
/**
 * 格式化日期
 */
function formatDate(date) {
    return date.toLocaleString('zh-CN', {
        year: 'numeric',
        month: '2-digit',
        day: '2-digit',
        hour: '2-digit',
        minute: '2-digit',
        second: '2-digit',
    });
}
/**
 * 格式化相对时间（如：2小时前）
 */
function formatRelativeTime(timestamp) {
    const now = Date.now();
    const diff = now - timestamp;
    const minute = 60 * 1000;
    const hour = 60 * minute;
    const day = 24 * hour;
    if (diff < minute) {
        return '刚刚';
    }
    else if (diff < hour) {
        return `${Math.floor(diff / minute)}分钟前`;
    }
    else if (diff < day) {
        return `${Math.floor(diff / hour)}小时前`;
    }
    else if (diff < 7 * day) {
        return `${Math.floor(diff / day)}天前`;
    }
    else {
        return formatDate(new Date(timestamp));
    }
}
/**
 * 读取会话历史
 */
async function readSessionHistory() {
    const historyPath = path.join(os.homedir(), '.claude', 'history.jsonl');
    if (!await fs.pathExists(historyPath)) {
        return [];
    }
    const content = await fs.readFile(historyPath, 'utf-8');
    const lines = content.trim().split('\n').filter(line => line.trim());
    const sessions = [];
    for (const line of lines) {
        try {
            const record = JSON.parse(line);
            if (record.project && record.sessionId) {
                sessions.push({
                    display: record.display || '',
                    timestamp: record.timestamp || 0,
                    project: record.project,
                    sessionId: record.sessionId,
                });
            }
        }
        catch {
            // 忽略解析失败的行
        }
    }
    return sessions;
}
/**
 * 删除指定会话
 * @param sessionIds 要删除的会话ID列表
 * @returns 实际删除的会话数量
 */
async function deleteSessions(sessionIds) {
    const historyPath = path.join(os.homedir(), '.claude', 'history.jsonl');
    if (!await fs.pathExists(historyPath)) {
        return 0;
    }
    const content = await fs.readFile(historyPath, 'utf-8');
    const lines = content.trim().split('\n').filter(line => line.trim());
    const remainingLines = [];
    let deletedCount = 0;
    for (const line of lines) {
        try {
            const record = JSON.parse(line);
            if (record.sessionId && sessionIds.has(record.sessionId)) {
                deletedCount++;
            }
            else {
                remainingLines.push(line);
            }
        }
        catch {
            // 保留解析失败的行
            remainingLines.push(line);
        }
    }
    // 写回文件
    await fs.writeFile(historyPath, remainingLines.join('\n') + (remainingLines.length > 0 ? '\n' : ''));
    return deletedCount;
}
/**
 * 按项目分组会话
 */
function groupSessionsByProject(sessions) {
    const groups = new Map();
    for (const session of sessions) {
        const list = groups.get(session.project) || [];
        list.push(session);
        groups.set(session.project, list);
    }
    // 对每个项目的会话按时间倒序排列
    for (const [projectPath, list] of groups) {
        list.sort((a, b) => b.timestamp - a.timestamp);
        groups.set(projectPath, list);
    }
    return groups;
}
/**
 * 截断文本到指定长度
 */
function truncateText(text, maxLength) {
    if (text.length <= maxLength) {
        return text;
    }
    return text.substring(0, maxLength - 3) + '...';
}
/**
 * 获取项目的 resume 信息
 * 扫描 ~/.claude/projects/<project-path>/<session-id>.jsonl 文件
 */
async function getProjectResumeInfo(projectPath) {
    const projectsDir = path.join(os.homedir(), '.claude', 'projects');
    // 将项目路径转换为目录名（Claude Code 使用的格式）
    // 例如: /Users/lrk/workspace/project -> -Users-lrk-workspace-project
    const normalizedPath = projectPath.replace(/\//g, '-');
    const projectDir = path.join(projectsDir, normalizedPath);
    if (!await fs.pathExists(projectDir)) {
        return [];
    }
    const entries = await fs.readdir(projectDir, { withFileTypes: true });
    const resumeInfos = [];
    for (const entry of entries) {
        // 只处理 .jsonl 文件
        if (!entry.isFile() || !entry.name.endsWith('.jsonl')) {
            continue;
        }
        const sessionId = entry.name.replace('.jsonl', '');
        const filePath = path.join(projectDir, entry.name);
        const stats = await fs.stat(filePath);
        // 读取文件内容统计信息
        const content = await fs.readFile(filePath, 'utf-8');
        const lines = content.trim().split('\n').filter(line => line.trim());
        let messageCount = 0;
        let compactCount = 0;
        let lastActivity = stats.mtime;
        for (const line of lines) {
            try {
                const record = JSON.parse(line);
                messageCount++;
                // 检测 compact_boundary 记录
                if (record.subtype === 'compact_boundary' || record.type === 'compact_boundary') {
                    compactCount++;
                }
                // 获取最后活动时间
                if (record.timestamp) {
                    const recordTime = new Date(record.timestamp);
                    if (recordTime > lastActivity) {
                        lastActivity = recordTime;
                    }
                }
            }
            catch {
                // 忽略解析失败的行
            }
        }
        resumeInfos.push({
            sessionId,
            createdAt: stats.birthtime || stats.ctime,
            messageCount,
            compactCount,
            lastActivity,
            fileSize: stats.size,
        });
    }
    // 按最后活动时间倒序排列
    return resumeInfos.sort((a, b) => b.lastActivity.getTime() - a.lastActivity.getTime());
}
/**
 * 删除指定 resume 会话文件
 * @param projectPath 项目路径
 * @param sessionIds 要删除的会话ID列表
 * @returns 实际删除的文件数量
 */
async function deleteProjectResumes(projectPath, sessionIds) {
    const projectsDir = path.join(os.homedir(), '.claude', 'projects');
    const normalizedPath = projectPath.replace(/\//g, '-');
    const projectDir = path.join(projectsDir, normalizedPath);
    if (!await fs.pathExists(projectDir)) {
        return 0;
    }
    let deletedCount = 0;
    for (const sessionId of sessionIds) {
        const filePath = path.join(projectDir, `${sessionId}.jsonl`);
        if (await fs.pathExists(filePath)) {
            await fs.remove(filePath);
            deletedCount++;
        }
    }
    // 如果目录为空，删除目录
    const remainingFiles = await fs.readdir(projectDir);
    if (remainingFiles.length === 0) {
        await fs.remove(projectDir);
    }
    return deletedCount;
}
//# sourceMappingURL=scanner.js.map