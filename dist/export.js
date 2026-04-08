"use strict";
/**
 * 会话导出模块 - 负责导出项目会话到文件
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
exports.readSessionMessages = readSessionMessages;
exports.readProjectSessions = readProjectSessions;
exports.generateExportFileName = generateExportFileName;
exports.exportProjectSessions = exportProjectSessions;
exports.getDefaultOutputDir = getDefaultOutputDir;
exports.formatFileSize = formatFileSize;
const fs = __importStar(require("fs-extra"));
const path = __importStar(require("path"));
const os = __importStar(require("os"));
/**
 * 读取单个会话的消息
 */
async function readSessionMessages(projectPath, sessionId) {
    const normalizedPath = projectPath.replace(/\//g, '-');
    const filePath = path.join(os.homedir(), '.claude', 'projects', normalizedPath, `${sessionId}.jsonl`);
    if (!await fs.pathExists(filePath)) {
        return [];
    }
    const content = await fs.readFile(filePath, 'utf-8');
    const lines = content.trim().split('\n').filter(line => line.trim());
    const messages = [];
    for (const line of lines) {
        try {
            const record = JSON.parse(line);
            messages.push(record);
        }
        catch {
            // 忽略解析失败的行
        }
    }
    return messages;
}
/**
 * 读取项目的所有会话
 */
async function readProjectSessions(projectPath) {
    const normalizedPath = projectPath.replace(/\//g, '-');
    const projectDir = path.join(os.homedir(), '.claude', 'projects', normalizedPath);
    if (!await fs.pathExists(projectDir)) {
        return [];
    }
    const entries = await fs.readdir(projectDir, { withFileTypes: true });
    const sessions = [];
    for (const entry of entries) {
        if (entry.isFile() && entry.name.endsWith('.jsonl')) {
            const sessionId = entry.name.replace('.jsonl', '');
            const messages = await readSessionMessages(projectPath, sessionId);
            if (messages.length > 0) {
                sessions.push({ sessionId, messages });
            }
        }
    }
    // 按会话ID排序
    sessions.sort((a, b) => a.sessionId.localeCompare(b.sessionId));
    return sessions;
}
/**
 * 生成唯一的导出文件名
 */
function generateExportFileName(projectPath, format, usedNames) {
    const baseName = path.basename(projectPath);
    const ext = format === 'json' ? 'json' : format === 'text' ? 'txt' : 'md';
    const suffix = '-sessions';
    let fileName = `${baseName}${suffix}.${ext}`;
    if (!usedNames.has(fileName)) {
        usedNames.add(fileName);
        return fileName;
    }
    let counter = 1;
    while (usedNames.has(`${baseName}-${counter}${suffix}.${ext}`)) {
        counter++;
    }
    fileName = `${baseName}-${counter}${suffix}.${ext}`;
    usedNames.add(fileName);
    return fileName;
}
/**
 * 格式化日期时间
 */
function formatDateTime(timestamp) {
    if (!timestamp)
        return '未知时间';
    const date = new Date(timestamp);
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
 * 提取消息文本内容
 */
function extractMessageText(content) {
    if (!content)
        return '';
    if (typeof content === 'string') {
        return content;
    }
    if (Array.isArray(content)) {
        return content
            .map((item) => {
            if (typeof item === 'string')
                return item;
            if (item && typeof item === 'object') {
                const obj = item;
                // 处理 text 类型
                if (obj.type === 'text' && obj.text) {
                    return String(obj.text);
                }
                // 处理 tool_use 类型
                if (obj.type === 'tool_use') {
                    const toolName = obj.name || '未知工具';
                    const toolInput = obj.input || {};
                    const toolInputStr = JSON.stringify(toolInput, null, 2);
                    return `🔧 使用工具: ${toolName}\n参数:\n${toolInputStr}`;
                }
                // 处理 tool_result 类型
                if (obj.type === 'tool_result') {
                    const toolContent = obj.content;
                    const toolError = obj.is_error ? '❌ 错误' : '';
                    if (typeof toolContent === 'string') {
                        return `${toolError ? toolError + '\n' : ''}📋 工具结果:\n${toolContent}`;
                    }
                    else if (toolContent) {
                        return `${toolError ? toolError + '\n' : ''}📋 工具结果:\n${JSON.stringify(toolContent, null, 2)}`;
                    }
                    return `${toolError || '📋 工具结果'}`;
                }
                // 处理 thinking 类型
                if (obj.type === 'thinking') {
                    const thinking = obj.thinking || '';
                    const signature = obj.signature || '';
                    let result = '💭 思考过程';
                    if (thinking) {
                        result += `:\n${thinking}`;
                    }
                    return result;
                }
                // 处理 redacted_thinking 类型
                if (obj.type === 'redacted_thinking') {
                    return '🔒 [思考内容已隐藏]';
                }
                // 处理 file_history_snapshot 类型
                if (obj.type === 'file-history-snapshot') {
                    return '📸 文件历史快照';
                }
                // 处理其他带 text 字段的类型
                if (obj.text) {
                    return String(obj.text);
                }
                // 处理带 name 字段的类型
                if (obj.name) {
                    return `[${obj.name}]`;
                }
                // 默认返回类型名
                if (obj.type) {
                    return `[${obj.type}]`;
                }
            }
            return '';
        })
            .filter(Boolean)
            .join('\n');
    }
    if (typeof content === 'object' && content !== null) {
        const obj = content;
        if (obj.text)
            return String(obj.text);
        if (obj.type) {
            // 对单个对象也进行类型处理
            if (obj.type === 'tool_use') {
                return `🔧 使用工具: ${obj.name || '未知工具'}`;
            }
            if (obj.type === 'tool_result') {
                return '📋 工具结果';
            }
            return `[${obj.type}]`;
        }
    }
    return String(content);
}
/**
 * 转换为 JSON 格式
 */
function convertToJson(projectPath, sessions) {
    const exportData = {
        projectPath,
        exportedAt: new Date().toISOString(),
        sessionCount: sessions.length,
        sessions: sessions.map(session => ({
            sessionId: session.sessionId,
            messageCount: session.messages.length,
            messages: session.messages,
        })),
    };
    return JSON.stringify(exportData, null, 2);
}
/**
 * 转换为 Markdown 格式
 */
function convertToMarkdown(projectPath, sessions) {
    const projectName = path.basename(projectPath);
    const exportedAt = formatDateTime(new Date().toISOString());
    let md = `# ${projectName} 会话导出\n\n`;
    md += `**项目路径**: ${projectPath}\n\n`;
    md += `**导出时间**: ${exportedAt}\n\n`;
    md += `**会话数量**: ${sessions.length}\n\n`;
    md += `---\n\n`;
    for (let i = 0; i < sessions.length; i++) {
        const session = sessions[i];
        const isLastSession = i === sessions.length - 1;
        md += `## Session ${i + 1}: ${session.sessionId}\n\n`;
        // 计算会话时间范围
        const timestamps = session.messages
            .map(m => m.timestamp)
            .filter(Boolean)
            .map(t => new Date(t).getTime());
        if (timestamps.length > 0) {
            const minTime = Math.min(...timestamps);
            const maxTime = Math.max(...timestamps);
            md += `**会话时间**: ${formatDateTime(minTime)} - ${formatDateTime(maxTime)}\n\n`;
            md += `**消息数量**: ${session.messages.length}\n\n`;
        }
        // 写入消息
        for (const message of session.messages) {
            const time = formatDateTime(message.timestamp);
            const role = message.message?.role === 'user' ? 'User' : 'Assistant';
            md += `### ${time} - ${role}\n\n`;
            const content = message.message?.content;
            if (content) {
                const text = extractMessageText(content);
                if (text) {
                    // 如果是代码块，保持格式
                    md += `${text}\n\n`;
                }
            }
            // 显示其他字段信息（如果有）
            if (message.type && message.type !== 'message') {
                md += `*类型: ${message.type}*\n\n`;
            }
        }
        if (!isLastSession) {
            md += `---\n\n`;
        }
    }
    return md;
}
/**
 * 转换为纯文本格式（优雅版，使用 Unicode 符号）
 */
function convertToText(projectPath, sessions) {
    const projectName = path.basename(projectPath);
    const exportedAt = formatDateTime(new Date().toISOString());
    const totalMessages = sessions.reduce((sum, s) => sum + s.messages.length, 0);
    // 计算标题宽度（中文字符算2个宽度）
    const titleWidth = Math.max(60, projectName.length * 2 + 4);
    let text = '';
    // 顶部装饰线
    text += '═'.repeat(titleWidth) + '\n';
    text += `📁 ${projectName}\n`;
    text += '═'.repeat(titleWidth) + '\n\n';
    // 项目信息
    text += `📂 ${projectPath}\n`;
    text += `📅 导出时间: ${exportedAt}\n`;
    text += `💬 ${sessions.length} 个会话, ${totalMessages} 条消息\n\n`;
    // 分隔线
    text += '─'.repeat(titleWidth) + '\n\n';
    for (let i = 0; i < sessions.length; i++) {
        const session = sessions[i];
        const isLastSession = i === sessions.length - 1;
        // 会话标题
        text += `🔷 会话 ${i + 1} │ ${session.sessionId}\n`;
        // 计算会话时间范围
        const timestamps = session.messages
            .map(m => m.timestamp)
            .filter(Boolean)
            .map(t => new Date(t).getTime());
        if (timestamps.length > 0) {
            const minTime = Math.min(...timestamps);
            const maxTime = Math.max(...timestamps);
            const minTimeStr = formatDateTime(minTime);
            const maxTimeStr = formatDateTime(maxTime);
            // 提取时间部分
            const minTimeOnly = minTimeStr.split(' ')[1] || minTimeStr;
            const maxTimeOnly = maxTimeStr.split(' ')[1] || maxTimeStr;
            text += `   🕐 ${minTimeStr} ~ ${maxTimeOnly} │ ${session.messages.length} 条消息\n`;
        }
        text += '\n';
        text += '─'.repeat(titleWidth) + '\n\n';
        // 写入消息
        for (let j = 0; j < session.messages.length; j++) {
            const message = session.messages[j];
            const time = formatDateTime(message.timestamp);
            const timeOnly = time.split(' ')[1] || time;
            const isUser = message.message?.role === 'user';
            const role = isUser ? '用户' : '助手';
            const icon = isUser ? '👤' : '🤖';
            // 消息标题行
            text += `${icon} ${role} ${timeOnly}\n`;
            // 消息内容
            const content = message.message?.content;
            if (content) {
                const msgText = extractMessageText(content);
                if (msgText) {
                    // 对消息内容进行换行处理，保持缩进
                    const lines = msgText.split('\n');
                    for (const line of lines) {
                        // 空行也要保留缩进
                        text += `   ${line}\n`;
                    }
                }
            }
            text += '\n';
            // 显示其他字段信息（如果有）
            if (message.type && message.type !== 'message') {
                text += `   📌 类型: ${message.type}\n\n`;
            }
        }
        // 会话分隔线
        if (!isLastSession) {
            text += '═'.repeat(titleWidth) + '\n\n';
        }
    }
    // 底部装饰线
    text += '═'.repeat(titleWidth) + '\n';
    return text;
}
/**
 * 导出单个项目的会话
 */
async function exportProjectSessions(projectPath, format, outputDir, usedNames) {
    // 读取项目的所有会话
    const sessions = await readProjectSessions(projectPath);
    if (sessions.length === 0) {
        return null;
    }
    // 生成文件名
    const fileName = generateExportFileName(projectPath, format, usedNames);
    const fullPath = path.join(outputDir, fileName);
    // 生成导出内容
    let content;
    let messageCount = 0;
    if (format === 'json') {
        content = convertToJson(projectPath, sessions);
        messageCount = sessions.reduce((sum, s) => sum + s.messages.length, 0);
    }
    else if (format === 'text') {
        content = convertToText(projectPath, sessions);
        messageCount = sessions.reduce((sum, s) => sum + s.messages.length, 0);
    }
    else {
        content = convertToMarkdown(projectPath, sessions);
        messageCount = sessions.reduce((sum, s) => sum + s.messages.length, 0);
    }
    // 写入文件
    await fs.writeFile(fullPath, content, 'utf-8');
    return {
        projectPath,
        fileName,
        fullPath,
        sessionCount: sessions.length,
        messageCount,
    };
}
/**
 * 获取默认输出目录
 */
function getDefaultOutputDir() {
    return path.join(os.homedir(), 'Desktop', 'lcch-exports');
}
/**
 * 格式化文件大小
 */
function formatFileSize(bytes) {
    if (bytes === 0)
        return '0 B';
    const k = 1024;
    const sizes = ['B', 'KB', 'MB', 'GB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
}
//# sourceMappingURL=export.js.map