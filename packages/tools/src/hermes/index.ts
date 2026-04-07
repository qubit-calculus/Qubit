/**
 * Hermes Tools — Barrel export for all Hermes tool transcriptions.
 *
 * Wave 1 (Critical — full implementations):
 * - BrowserTool: Playwright/camofox browser automation
 * - CodeExecutionTool: Sandboxed Python/JS script execution
 * - VisionTool: Image analysis via multimodal LLMs
 * - DelegationTool: Sub-agent task delegation
 * - TtsTool: Text-to-speech synthesis
 *
 * Wave 2 (Stubs — tool registration + TODO body):
 * - ImageGenerationTool: Multi-backend image generation
 * - TranscriptionTool: Audio-to-text transcription
 * - UrlSafetyTool: SSRF protection utility
 * - HomeAssistantTool: Smart home control via HA REST API
 * - CheckpointManager: Filesystem snapshots via shadow git repos
 */

// Wave 1 — Full implementations
export { BrowserTool } from './browser-tool.js'
export type { BrowserSession } from './browser-tool.js'

export { CodeExecutionTool } from './code-execution-tool.js'

export { VisionTool } from './vision-tool.js'

export { DelegationTool } from './delegation-tool.js'
export type { DelegationTask, DelegationResult } from './delegation-tool.js'

export { TtsTool } from './tts-tool.js'
export type { TtsProvider } from './tts-tool.js'

// Wave 2 — Stubs with tool registration
export { ImageGenerationTool } from './image-generation-tool.js'

export { TranscriptionTool } from './transcription-tool.js'
export type { TranscriptionProvider } from './transcription-tool.js'

export { UrlSafetyTool, isUrlSafe, isUrlSafeSync } from './url-safety.js'

export { HomeAssistantTool } from './home-assistant-tool.js'

export { CheckpointManager } from './checkpoint-manager.js'
export type { CheckpointInfo } from './checkpoint-manager.js'

// Wave 3 — Infrastructure utilities
export { stripAnsi } from './ansi-strip.js'
export { setInterrupt, isInterrupted, getInterruptSignal } from './interrupt.js'
export { registerEnvPassthrough, isEnvPassthrough, getAllPassthrough, clearEnvPassthrough } from './env-passthrough.js'
export { isUrlSafe as isUrlSafeCore, isUrlSafeSync as isUrlSafeSyncCore } from './url-safety-core.js'
export { checkWebsiteAccess, WebsitePolicyError, resetPolicyCache } from './website-policy.js'
export { detectDangerousCommand, approveCommand, isApproved, clearApprovals, clearAllApprovals } from './approval.js'
export type { DangerousMatch } from './approval.js'
export { fuzzyFindAndReplace } from './fuzzy-match.js'
export type { FuzzyResult } from './fuzzy-match.js'
export { parseV4aPatch, applyV4aOperations, OperationType } from './patch-parser.js'
export type { PatchOperation, Hunk, HunkLine, ParseResult } from './patch-parser.js'
export { ProcessRegistry, getProcessRegistry } from './process-registry.js'
export type { ProcessInfo } from './process-registry.js'
export { DebugSession } from './debug-helpers.js'

// Wave 3 — Tool classes
export { MemoryTool, MemoryStore, getMemoryDir } from './memory-tool.js'
export { TodoTool, TodoStore } from './todo-tool.js'
export type { TodoItem } from './todo-tool.js'
export { SendMessageTool } from './send-message-tool.js'
export { ClarifyTool } from './clarify-tool.js'
export { CronjobTool, CronJobStore } from './cronjob-tool.js'
export type { CronJob } from './cronjob-tool.js'
export { SessionSearchTool } from './session-search-tool.js'
export { MixtureOfAgentsTool } from './mixture-of-agents-tool.js'

// Wave 3 — Security
export { scanSkill, shouldAllowInstall, formatScanReport, TRUSTED_REPOS } from './skills-guard.js'
export type { ScanResult, Finding, Verdict, TrustLevel } from './skills-guard.js'

// Gateway platform adapters + core (M2/S6)
export * from './gateway/index.js'

// Advanced Systems (M2/S7)
export { getQubitHome, getOptionalSkillsDir, getQubitDir, displayQubitHome, parseReasoningEffort, VALID_REASONING_EFFORTS, OPENROUTER_BASE_URL, AI_GATEWAY_BASE_URL, NOUS_API_BASE_URL } from './hermes-paths.js'
export type { ReasoningConfig } from './hermes-paths.js'
export { getTimezoneName, now, formatTime, shortTime, resetTimezoneCache } from './hermes-time.js'
export { SessionDB } from './session-store.js'
export type { SessionRecord, MessageRecord, SearchResult } from './session-store.js'
export { QUBIT_CORE_TOOLS, getToolset, resolveToolset, getToolsetNames, registerToolset, isToolInToolset } from './toolset-registry.js'
export type { ToolsetDef } from './toolset-registry.js'
export { getDistribution, listDistributions, sampleToolsets, registerDistribution } from './toolset-distributions.js'
export type { DistributionDef } from './toolset-distributions.js'
export { ContextCompressor, SUMMARY_PREFIX, estimateTokens, estimateMessagesTokens } from './context-compressor.js'
export type { CompressorConfig, CompressorStatus, CompressResult, Message as CompressorMessage } from './context-compressor.js'
export { TrajectoryCompressor, DEFAULT_TRAJECTORY_CONFIG } from './trajectory-compressor.js'
export type { TrajectoryCompressionConfig, TrajectoryTurn, TrajectoryMetrics, AggregateMetrics } from './trajectory-compressor.js'
