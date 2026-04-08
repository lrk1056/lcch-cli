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
 * 将消息内容分类提取
 */
function categorizeMessageContent(content) {
    const result = {
        texts: [],
        toolUses: [],
        toolResults: [],
        thinkings: [],
        others: [],
    };
    if (!content)
        return result;
    const items = Array.isArray(content) ? content : [content];
    for (const item of items) {
        if (typeof item === 'string') {
            if (item.trim())
                result.texts.push(item);
            continue;
        }
        if (item && typeof item === 'object') {
            const obj = item;
            const type = obj.type;
            switch (type) {
                case 'text':
                    if (obj.text)
                        result.texts.push(String(obj.text));
                    break;
                case 'tool_use': {
                    const toolName = obj.name || '未知工具';
                    const toolInput = obj.input || {};
                    const toolId = obj.id ? ` (${String(obj.id).split(':').pop()})` : '';
                    result.toolUses.push(`🔧 ${toolName}${toolId}`);
                    if (Object.keys(toolInput).length > 0) {
                        const inputStr = JSON.stringify(toolInput, null, 2);
                        result.toolUses.push(...inputStr.split('\n'));
                    }
                    break;
                }
                case 'tool_result': {
                    const toolContent = obj.content;
                    const toolError = obj.is_error ? '❌ 错误' : '';
                    const toolId = obj.tool_use_id ? ` (${String(obj.tool_use_id).split(':').pop()})` : '';
                    const header = `📋 工具结果${toolId}${toolError ? ' ' + toolError : ''}`;
                    result.toolResults.push(header);
                    if (typeof toolContent === 'string' && toolContent) {
                        result.toolResults.push(...toolContent.split('\n'));
                    }
                    else if (toolContent) {
                        const contentStr = JSON.stringify(toolContent, null, 2);
                        result.toolResults.push(...contentStr.split('\n'));
                    }
                    break;
                }
                case 'thinking':
                    if (obj.thinking) {
                        result.thinkings.push('💭 思考过程');
                        result.thinkings.push(...String(obj.thinking).split('\n'));
                    }
                    break;
                case 'redacted_thinking':
                    result.thinkings.push('🔒 [思考内容已隐藏]');
                    break;
                case 'file_history_snapshot':
                    result.others.push('📸 文件历史快照');
                    break;
                default:
                    if (obj.text) {
                        result.texts.push(String(obj.text));
                    }
                    else if (type) {
                        result.others.push(`[${type}]`);
                    }
            }
        }
    }
    return result;
}
/**
 * 转换为纯文本格式（优雅版，使用 Unicode 符号，合并显示同一消息块）
 */
function convertToText(projectPath, sessions) {
    const projectName = path.basename(projectPath);
    const exportedAt = formatDateTime(new Date().toISOString());
    const totalMessages = sessions.reduce((sum, s) => sum + s.messages.length, 0);
    // 计算标题宽度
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
            const maxTimeOnly = maxTimeStr.split(' ')[1] || maxTimeStr;
            text += `   🕐 ${minTimeStr} ~ ${maxTimeOnly} │ ${session.messages.length} 条消息\n`;
        }
        text += '\n';
        text += '─'.repeat(titleWidth) + '\n\n';
        let currentBlock = null;
        const blocks = [];
        for (const message of session.messages) {
            const role = message.message?.role === 'user' ? 'user' : 'assistant';
            const time = formatDateTime(message.timestamp);
            const timeOnly = time.split(' ')[1] || time;
            if (!currentBlock || currentBlock.role !== role) {
                currentBlock = { role, time: timeOnly, messages: [] };
                blocks.push(currentBlock);
            }
            currentBlock.messages.push(message);
        }
        // 输出合并后的消息块
        for (let b = 0; b < blocks.length; b++) {
            const block = blocks[b];
            const isUser = block.role === 'user';
            const roleName = isUser ? '用户' : '助手';
            const icon = isUser ? '👤' : '🤖';
            // 消息块标题
            text += `${icon} ${roleName} ${block.time}\n`;
            // 收集各类内容
            const allTexts = [];
            const allToolUses = [];
            const allToolResults = [];
            const allThinkings = [];
            const allOthers = [];
            for (const message of block.messages) {
                const content = message.message?.content;
                if (content) {
                    const categorized = categorizeMessageContent(content);
                    allTexts.push(...categorized.texts);
                    allToolUses.push(...categorized.toolUses);
                    allToolResults.push(...categorized.toolResults);
                    allThinkings.push(...categorized.thinkings);
                    allOthers.push(...categorized.others);
                }
                // 收集其他类型信息
                if (message.type && message.type !== 'message') {
                    allOthers.push(`📌 类型: ${message.type}`);
                }
            }
            // 按顺序输出各类内容
            const contentWidth = titleWidth - 6;
            // 1. 思考过程
            if (allThinkings.length > 0) {
                text += `   ┌─💭 思考 ─${'─'.repeat(contentWidth - 8)}┐\n`;
                for (const line of allThinkings) {
                    const truncated = line.length > contentWidth - 4
                        ? line.substring(0, contentWidth - 7) + '...'
                        : line;
                    text += `   │ ${truncated.padEnd(contentWidth - 4)}│\n`;
                }
                text += `   └${'─'.repeat(contentWidth - 2)}┘\n\n`;
            }
            // 2. 文本内容
            if (allTexts.length > 0) {
                if (allToolUses.length > 0 || allToolResults.length > 0) {
                    text += `   ┌─💬 消息 ─${'─'.repeat(contentWidth - 8)}┐\n`;
                }
                for (const line of allTexts) {
                    const lines = line.split('\n');
                    for (const l of lines) {
                        const truncated = l.length > contentWidth - 4
                            ? l.substring(0, contentWidth - 7) + '...'
                            : l;
                        if (allToolUses.length > 0 || allToolResults.length > 0) {
                            text += `   │ ${truncated.padEnd(contentWidth - 4)}│\n`;
                        }
                        else {
                            text += `   ${truncated}\n`;
                        }
                    }
                }
                if (allToolUses.length > 0 || allToolResults.length > 0) {
                    text += `   └${'─'.repeat(contentWidth - 2)}┘\n\n`;
                }
                else {
                    text += '\n';
                }
            }
            // 3. 工具调用
            if (allToolUses.length > 0) {
                text += `   ┌─🔧 工具调用 ─${'─'.repeat(contentWidth - 11)}┐\n`;
                for (const line of allToolUses) {
                    const truncated = line.length > contentWidth - 4
                        ? line.substring(0, contentWidth - 7) + '...'
                        : line;
                    text += `   │ ${truncated.padEnd(contentWidth - 4)}│\n`;
                }
                text += `   └${'─'.repeat(contentWidth - 2)}┘\n\n`;
            }
            // 4. 工具结果
            if (allToolResults.length > 0) {
                text += `   ┌─📋 工具结果 ─${'─'.repeat(contentWidth - 11)}┐\n`;
                for (const line of allToolResults) {
                    const truncated = line.length > contentWidth - 4
                        ? line.substring(0, contentWidth - 7) + '...'
                        : line;
                    text += `   │ ${truncated.padEnd(contentWidth - 4)}│\n`;
                }
                text += `   └${'─'.repeat(contentWidth - 2)}┘\n\n`;
            }
            // 5. 其他类型
            if (allOthers.length > 0) {
                text += `   ┌─📎 其他 ─${'─'.repeat(contentWidth - 9)}┐\n`;
                for (const line of allOthers) {
                    const truncated = line.length > contentWidth - 4
                        ? line.substring(0, contentWidth - 7) + '...'
                        : line;
                    text += `   │ ${truncated.padEnd(contentWidth - 4)}│\n`;
                }
                text += `   └${'─'.repeat(contentWidth - 2)}┘\n\n`;
            }
            // 消息块分隔
            if (b < blocks.length - 1) {
                text += `   ···\n\n`;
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