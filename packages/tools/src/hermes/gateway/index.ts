/**
 * Hermes Gateway — barrel export
 *
 * Re-exports all gateway platform adapters and core infrastructure.
 */

// Core types and base class
export {
  MessageType,
  Platform,
  BasePlatformAdapter,
  type SessionSource,
  type MessageEvent,
  type SendResult,
  type PlatformConfig,
  type HomeChannel,
  type SessionResetPolicy,
  type MessageHandler,
  type FatalErrorHandler,
  DEFAULT_RESET_POLICY,
  createMessageEvent,
  describeSource,
  localCliSource,
  isCommand,
  getCommand,
  getCommandArgs,
  defaultPlatformConfig,
  cacheMediaFromBytes,
  cleanupCache,
  isRetryableError,
} from './platform-adapter'

// Platform adapters (Hermes-only — not overlapping with OpenClaw extensions)
export { DingTalkAdapter } from './dingtalk-adapter'
export { WeComAdapter } from './wecom-adapter'
export { EmailAdapter } from './email-adapter'
export { SmsAdapter } from './sms-adapter'
export { WebhookAdapter } from './webhook-adapter'
export { HomeAssistantAdapter } from './homeassistant-adapter'
export { FeishuAdapter } from './feishu-adapter'

// Gateway core
export { DeliveryRouter, parseDeliveryTarget, MAX_PLATFORM_OUTPUT, type DeliveryTarget } from './delivery'
export { GatewayRunner, type GatewayConfig, type PlatformStatus } from './gateway-runner'
