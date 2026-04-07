import { z } from 'zod/v4'
import {
	type EXIT_REASONS as CORE_EXIT_REASONS,
	type HOOK_EVENTS as CORE_HOOK_EVENTS,
	AccountInfoSchema,
	AgentDefinitionSchema,
	AgentInfoSchema,
	ApiKeySourceSchema,
	AsyncHookJSONOutputSchema,
	ConfigChangeHookInputSchema,
	CwdChangedHookInputSchema,
	ElicitationHookInputSchema,
	ElicitationResultHookInputSchema,
	FileChangedHookInputSchema,
	HookInputSchema,
	HookJSONOutputSchema,
	InstructionsLoadedHookInputSchema,
	McpServerConfigForProcessTransportSchema,
	McpServerStatusSchema,
	ModelInfoSchema,
	ModelUsageSchema,
	NotificationHookInputSchema,
	PermissionDeniedHookInputSchema,
	PermissionModeSchema,
	PermissionRequestHookInputSchema,
	PermissionResultSchema,
	PermissionUpdateSchema,
	PostCompactHookInputSchema,
	PostToolUseFailureHookInputSchema,
	PostToolUseHookInputSchema,
	PreCompactHookInputSchema,
	PreToolUseHookInputSchema,
	PromptRequestSchema,
	PromptResponseSchema,
	RewindFilesResultSchema,
	SDKAssistantMessageErrorSchema,
	SDKAssistantMessageSchema,
	SDKCompactBoundaryMessageSchema,
	SDKMessageSchema,
	SDKPartialAssistantMessageSchema,
	SDKPermissionDenialSchema,
	SDKPostTurnSummaryMessageSchema,
	SDKRateLimitInfoSchema,
	SDKResultMessageSchema,
	SDKSessionInfoSchema,
	SDKStatusMessageSchema,
	SDKStatusSchema,
	SDKSystemMessageSchema,
	SDKToolProgressMessageSchema,
	SDKUserMessageReplaySchema,
	SDKUserMessageSchema,
	SessionEndHookInputSchema,
	SessionStartHookInputSchema,
	SetupHookInputSchema,
	StopFailureHookInputSchema,
	StopHookInputSchema,
	SubagentStartHookInputSchema,
	SubagentStopHookInputSchema,
	SyncHookJSONOutputSchema,
	TaskCompletedHookInputSchema,
	TaskCreatedHookInputSchema,
	TeammateIdleHookInputSchema,
	UserPromptSubmitHookInputSchema,
} from './coreSchemas.js'

// Restored from the schema source of truth because the generated snapshot is missing.

export type AccountInfo = z.infer<ReturnType<typeof AccountInfoSchema>>
export type AgentDefinition = z.infer<ReturnType<typeof AgentDefinitionSchema>>
export type AgentInfo = z.infer<ReturnType<typeof AgentInfoSchema>>
export type ApiKeySource = z.infer<ReturnType<typeof ApiKeySourceSchema>>
export type AsyncHookJSONOutput = z.infer<
	ReturnType<typeof AsyncHookJSONOutputSchema>
>
export type ConfigChangeHookInput = z.infer<
	ReturnType<typeof ConfigChangeHookInputSchema>
>
export type CwdChangedHookInput = z.infer<
	ReturnType<typeof CwdChangedHookInputSchema>
>
export type ElicitationHookInput = z.infer<
	ReturnType<typeof ElicitationHookInputSchema>
>
export type ElicitationResultHookInput = z.infer<
	ReturnType<typeof ElicitationResultHookInputSchema>
>
export type ExitReason = (typeof CORE_EXIT_REASONS)[number]
export type FileChangedHookInput = z.infer<
	ReturnType<typeof FileChangedHookInputSchema>
>
export type HookEvent = (typeof CORE_HOOK_EVENTS)[number]
export type HookInput = z.infer<ReturnType<typeof HookInputSchema>>
export type HookJSONOutput = z.infer<ReturnType<typeof HookJSONOutputSchema>>
export type InstructionsLoadedHookInput = z.infer<
	ReturnType<typeof InstructionsLoadedHookInputSchema>
>
export type McpServerConfigForProcessTransport = z.infer<
	ReturnType<typeof McpServerConfigForProcessTransportSchema>
>
export type McpServerStatus = z.infer<ReturnType<typeof McpServerStatusSchema>>
export type ModelInfo = z.infer<ReturnType<typeof ModelInfoSchema>>
export type ModelUsage = z.infer<ReturnType<typeof ModelUsageSchema>>
export type NotificationHookInput = z.infer<
	ReturnType<typeof NotificationHookInputSchema>
>
export type PermissionDeniedHookInput = z.infer<
	ReturnType<typeof PermissionDeniedHookInputSchema>
>
export type PermissionMode = z.infer<ReturnType<typeof PermissionModeSchema>>
export type PermissionRequestHookInput = z.infer<
	ReturnType<typeof PermissionRequestHookInputSchema>
>
export type PermissionResult = z.infer<ReturnType<typeof PermissionResultSchema>>
export type PermissionUpdate = z.infer<ReturnType<typeof PermissionUpdateSchema>>
export type PostCompactHookInput = z.infer<
	ReturnType<typeof PostCompactHookInputSchema>
>
export type PostToolUseFailureHookInput = z.infer<
	ReturnType<typeof PostToolUseFailureHookInputSchema>
>
export type PostToolUseHookInput = z.infer<
	ReturnType<typeof PostToolUseHookInputSchema>
>
export type PreCompactHookInput = z.infer<
	ReturnType<typeof PreCompactHookInputSchema>
>
export type PreToolUseHookInput = z.infer<
	ReturnType<typeof PreToolUseHookInputSchema>
>
export type PromptRequest = z.infer<ReturnType<typeof PromptRequestSchema>>
export type PromptResponse = z.infer<ReturnType<typeof PromptResponseSchema>>
export type RewindFilesResult = z.infer<
	ReturnType<typeof RewindFilesResultSchema>
>
export type SDKAssistantMessage = z.infer<
	ReturnType<typeof SDKAssistantMessageSchema>
>
export type SDKAssistantMessageError = z.infer<
	ReturnType<typeof SDKAssistantMessageErrorSchema>
>
export type SDKCompactBoundaryMessage = z.infer<
	ReturnType<typeof SDKCompactBoundaryMessageSchema>
>
export type SDKMessage = z.infer<ReturnType<typeof SDKMessageSchema>>
export type SDKPartialAssistantMessage = z.infer<
	ReturnType<typeof SDKPartialAssistantMessageSchema>
>
export type SDKPermissionDenial = z.infer<
	ReturnType<typeof SDKPermissionDenialSchema>
>
export type SDKPostTurnSummaryMessage = z.infer<
	ReturnType<typeof SDKPostTurnSummaryMessageSchema>
>
export type SDKRateLimitInfo = z.infer<
	ReturnType<typeof SDKRateLimitInfoSchema>
>
export type SDKResultMessage = z.infer<
	ReturnType<typeof SDKResultMessageSchema>
>
export type SDKSessionInfo = z.infer<ReturnType<typeof SDKSessionInfoSchema>>
export type SDKStatus = z.infer<ReturnType<typeof SDKStatusSchema>>
export type SDKStatusMessage = z.infer<
	ReturnType<typeof SDKStatusMessageSchema>
>
export type SDKSystemMessage = z.infer<
	ReturnType<typeof SDKSystemMessageSchema>
>
export type SDKToolProgressMessage = z.infer<
	ReturnType<typeof SDKToolProgressMessageSchema>
>
export type SDKUserMessage = z.infer<ReturnType<typeof SDKUserMessageSchema>>
export type SDKUserMessageReplay = z.infer<
	ReturnType<typeof SDKUserMessageReplaySchema>
>
export type SessionEndHookInput = z.infer<
	ReturnType<typeof SessionEndHookInputSchema>
>
export type SessionStartHookInput = z.infer<
	ReturnType<typeof SessionStartHookInputSchema>
>
export type SetupHookInput = z.infer<ReturnType<typeof SetupHookInputSchema>>
export type StopFailureHookInput = z.infer<
	ReturnType<typeof StopFailureHookInputSchema>
>
export type StopHookInput = z.infer<ReturnType<typeof StopHookInputSchema>>
export type SubagentStartHookInput = z.infer<
	ReturnType<typeof SubagentStartHookInputSchema>
>
export type SubagentStopHookInput = z.infer<
	ReturnType<typeof SubagentStopHookInputSchema>
>
export type SyncHookJSONOutput = z.infer<
	ReturnType<typeof SyncHookJSONOutputSchema>
>
export type TaskCompletedHookInput = z.infer<
	ReturnType<typeof TaskCompletedHookInputSchema>
>
export type TaskCreatedHookInput = z.infer<
	ReturnType<typeof TaskCreatedHookInputSchema>
>
export type TeammateIdleHookInput = z.infer<
	ReturnType<typeof TeammateIdleHookInputSchema>
>
export type UserPromptSubmitHookInput = z.infer<
	ReturnType<typeof UserPromptSubmitHookInputSchema>
>
