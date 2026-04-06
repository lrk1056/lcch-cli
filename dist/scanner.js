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
//# sourceMappingURL=scanner.js.map