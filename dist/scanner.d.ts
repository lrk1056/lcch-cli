/**
 * 扫描器模块 - 负责检测无效项目
 */
import { ClaudeConfig, ScanResult, ProjectConfig } from './types';
/**
 * 获取 Claude 配置文件路径
 */
export declare function getConfigPath(): string;
/**
 * 读取 Claude 配置文件
 */
export declare function readConfig(): Promise<ClaudeConfig>;
/**
 * 写入 Claude 配置文件
 */
export declare function writeConfig(config: ClaudeConfig): Promise<void>;
/**
 * 扫描项目，检查路径是否存在
 */
export declare function scanProjects(config: ClaudeConfig): Promise<ScanResult>;
/**
 * 获取项目的详细信息
 */
export declare function getProjectInfo(config: ClaudeConfig, projectPath: string): ProjectConfig | undefined;
/**
 * 从配置中删除项目
 */
export declare function removeProjects(config: ClaudeConfig, projectPaths: string[]): void;
/**
 * 构建项目树结构
 */
export declare function buildProjectTree(projectPaths: string[]): Map<string, any>;
/**
 * 打印项目树
 */
export declare function printProjectTree(tree: Map<string, any>, prefix?: string, isLast?: boolean, validProjects?: Set<string>, invalidProjects?: Set<string>): void;
/**
 * 格式化日期
 */
export declare function formatDate(date: Date): string;
//# sourceMappingURL=scanner.d.ts.map