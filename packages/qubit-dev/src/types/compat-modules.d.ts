declare module '*.md' {
  const content: string
  export default content
}

declare module '@ant/computer-use-mcp' {
  export type ComputerUseSessionContext = any
  export type CuCallToolResult = any
  export type CuPermissionRequest = any
  export type CuPermissionResponse = any
  export type ScreenshotDims = any
  export type ComputerExecutor = any
  export type DisplayGeometry = any
  export type FrontmostApp = any
  export type InstalledApp = any
  export type ResolvePrepareCaptureResult = any
  export type RunningApp = any
  export type ScreenshotResult = any
  export const DEFAULT_GRANT_FLAGS: any
  export const API_RESIZE_PARAMS: any
  export const targetImageSize: any
  export const bindSessionContext: any
  export const buildComputerUseTools: any
  export const createComputerUseMcpServer: any
}

declare module '@ant/computer-use-mcp/types' {
  export type ComputerUseHostAdapter = any
  export type Logger = any
  export type CoordinateMode = any
  export type CuSubGates = any
  export type CuPermissionRequest = any
  export type CuPermissionResponse = any
  export const DEFAULT_GRANT_FLAGS: any
}

declare module '@ant/computer-use-mcp/sentinelApps' {
  export const getSentinelCategory: any
}

declare module '@ant/claude-for-chrome-mcp' {
  export type ClaudeForChromeContext = any
  export type Logger = any
  export type PermissionMode = any
  export const BROWSER_TOOLS: any[]
  export const createClaudeForChromeMcpServer: any
}

declare module '@anthropic-ai/mcpb' {
  export type McpbManifest = any
  export type McpbUserConfigurationOption = any
  export const McpbManifestSchema: any
  export const getMcpConfigForManifest: any
}

declare module '@anthropic-ai/sandbox-runtime' {
  export type FsReadRestrictionConfig = any
  export type FsWriteRestrictionConfig = any
  export type IgnoreViolationsConfig = any
  export type NetworkHostPattern = any
  export type NetworkRestrictionConfig = any
  export type SandboxAskCallback = any
  export type SandboxDependencyCheck = any
  export type SandboxRuntimeConfig = any
  export type SandboxViolationEvent = any
  export const SandboxManager: any
  export const SandboxRuntimeConfigSchema: any
  export const SandboxViolationStore: any
}

declare module '@anthropic-ai/claude-agent-sdk' {
  export type PermissionMode = any
}

declare module '@anthropic-ai/bedrock-sdk' {
  export const AnthropicBedrock: any
}

declare module '@anthropic-ai/foundry-sdk' {
  export const AnthropicFoundry: any
}

declare module '@anthropic-ai/vertex-sdk' {
  export const AnthropicVertex: any
}

declare module '@ant/computer-use-swift' {
  export type ComputerUseAPI = any
  const moduleValue: any
  export = moduleValue
}

declare module '@ant/computer-use-input' {
  export type ComputerUseInput = any
  const moduleValue: any
  export = moduleValue
}

declare module 'audio-capture-napi' {
  const moduleValue: any
  export = moduleValue
}

declare module 'image-processor-napi' {
  const moduleValue: any
  export = moduleValue
}

declare module 'url-handler-napi' {
  const moduleValue: any
  export = moduleValue
}

declare module '*server/sessionManager.js' {
  export class SessionManager {
    constructor(...args: any[])
    destroyAll(): Promise<void>
  }
}

declare module '*server/backends/dangerousBackend.js' {
  export class DangerousBackend {
    constructor(...args: any[])
  }
}

declare module '*server/serverLog.js' {
  export function createServerLogger(): any
}

declare module '*server/server.js' {
  export function startServer(
    ...args: any[]
  ): { port?: number; stop(force?: boolean): void }
}

declare module '*server/serverBanner.js' {
  export function printBanner(...args: any[]): void
}

declare module '*server/lockfile.js' {
  export function writeServerLock(...args: any[]): Promise<void>
  export function removeServerLock(...args: any[]): Promise<void>
  export function probeRunningServer(...args: any[]): Promise<any>
}

declare module '*server/connectHeadless.js' {
  export function runConnectHeadless(...args: any[]): Promise<void>
}

declare module '*tools/WorkflowTool/WorkflowTool.js' {
  export const WorkflowTool: any
}

declare module '*tools/WorkflowTool/WorkflowPermissionRequest.js' {
  export const WorkflowPermissionRequest: any
}

declare module '*tools/WorkflowTool/createWorkflowCommand.js' {
  const createWorkflowCommand: any
  export { createWorkflowCommand }
  export default createWorkflowCommand
}

declare module '*tools/ReviewArtifactTool/ReviewArtifactTool.js' {
  export const ReviewArtifactTool: any
}

declare module '*tools/MonitorTool/MonitorTool.js' {
  export const MonitorTool: any
}

declare module '*tools/OverflowTestTool/OverflowTestTool.js' {
  export const OVERFLOW_TEST_TOOL_NAME: string
  export const OverflowTestTool: any
}

declare module '*tools/WebBrowserTool/WebBrowserPanel.js' {
  const WebBrowserPanel: any
  export { WebBrowserPanel }
  export default WebBrowserPanel
}

declare module '*components/agents/SnapshotUpdateDialog.js' {
  export const SnapshotUpdateDialog: any
}

declare module '*components/tasks/WorkflowDetailDialog.js' {
  export const WorkflowDetailDialog: any
}

declare module '*WorkflowDetailDialog.js' {
  const moduleValue: any
  export = moduleValue
}

declare module '*utils/ccshareResume.js' {
  export function parseCcshareId(input: string): string | null
  export function loadCcshare(id: string): Promise<any>
}

declare module '*UserGitHubWebhookMessage.js' {
  const moduleValue: any
  export = moduleValue
}

declare module '*UserForkBoilerplateMessage.js' {
  const moduleValue: any
  export = moduleValue
}

declare module '*UserCrossSessionMessage.js' {
  const moduleValue: any
  export = moduleValue
}

declare module '*ReviewArtifactPermissionRequest.js' {
  const moduleValue: any
  export = moduleValue
}

declare module '*MonitorPermissionRequest.js' {
  const moduleValue: any
  export = moduleValue
}

declare module '*MonitorMcpDetailDialog.js' {
  const moduleValue: any
  export = moduleValue
}

declare module '*messages/SnipBoundaryMessage.js' {
  const moduleValue: any
  export = moduleValue
}

declare module '*memoryShapeTelemetry.js' {
  const moduleValue: any
  export = moduleValue
}

declare module '*jobs/classifier.js' {
  const moduleValue: any
  export = moduleValue
}

declare module '*useAntOrgWarningNotification.js' {
  const moduleValue: any
  export = moduleValue
}

declare module '*devtools.js' {
  const moduleValue: any
  export = moduleValue
}

declare module '*daemon/workerRegistry.js' {
  const moduleValue: any
  export = moduleValue
}

declare module '*daemon/main.js' {
  const moduleValue: any
  export = moduleValue
}

declare module '*self-hosted-runner/main.js' {
  const moduleValue: any
  export = moduleValue
}

declare module '*environment-runner/main.js' {
  const moduleValue: any
  export = moduleValue
}

declare module '*commands/workflows/index.js' {
  const moduleValue: any
  export = moduleValue
}

declare module '*commands/peers/index.js' {
  const moduleValue: any
  export = moduleValue
}

declare module '*commands/fork/index.js' {
  const moduleValue: any
  export = moduleValue
}

declare module '*commands/buddy/index.js' {
  const moduleValue: any
  export = moduleValue
}

declare module '*commands/assistant/assistant.js' {
  const moduleValue: any
  export = moduleValue
}

declare module '*cli/handlers/templateJobs.js' {
  const moduleValue: any
  export = moduleValue
}

declare module '*cli/bg.js' {
  const moduleValue: any
  export = moduleValue
}

declare module '*bridge/webhookSanitizer.js' {
  const moduleValue: any
  export = moduleValue
}

declare module '*bridge/peerSessions.js' {
  const moduleValue: any
  export = moduleValue
}

declare module '*assistant/gate.js' {
  const moduleValue: any
  export = moduleValue
}

declare module '*AssistantSessionChooser.js' {
  const moduleValue: any
  export = moduleValue
}

declare module '*attributionTrailer.js' {
  const moduleValue: any
  export = moduleValue
}

declare module '*coordinator/workerAgent.js' {
  const moduleValue: any
  export = moduleValue
}

declare module '*useFrustrationDetection.js' {
  const moduleValue: any
  export = moduleValue
}

declare module '*utils/sessionDataUploader.js' {
  const moduleValue: any
  export = moduleValue
}

declare module '*utils/sdkHeapDumpMonitor.js' {
  const moduleValue: any
  export = moduleValue
}

declare module '*utils/eventLoopStallDetector.js' {
  const moduleValue: any
  export = moduleValue
}

declare module '*utils/systemThemeWatcher.js' {
  const moduleValue: any
  export = moduleValue
}

declare module '*components/UserGitHubWebhookMessage.js' {
  const moduleValue: any
  export = moduleValue
}

declare module '*components/UserForkBoilerplateMessage.js' {
  const moduleValue: any
  export = moduleValue
}

declare module '*components/UserCrossSessionMessage.js' {
  const moduleValue: any
  export = moduleValue
}

declare module 'src/hooks/useQubitDevHintRecommendation.js' {
  const moduleValue: any
  export = moduleValue
}

declare module 'src/components/QubitDevHint/PluginHintMenu.js' {
  const moduleValue: any
  export = moduleValue
}

declare module 'src/cli/up.js' {
  const moduleValue: any
  export = moduleValue
}

declare module 'src/cli/rollback.js' {
  const moduleValue: any
  export = moduleValue
}