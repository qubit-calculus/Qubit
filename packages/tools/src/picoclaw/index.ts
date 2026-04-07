// ─── Picoclaw Feature Modules ─────────────────────────────────────────────────
// Ported from picoclaw/pkg/ (Go → TypeScript)

// Token estimation
export {
  estimateMessageTokens,
  estimateToolDefsTokens,
  estimateTokens,
  type ChatMessage,
  type ToolDefinition,
  type MessagePart,
  type ToolCall,
} from './tokenizer.js'

// Canonical user identity
export {
  canonicalId,
  parseCanonicalId,
  matchAllowed,
  type Sender,
} from './identity.js'

// Health check server (K8s probes)
export {
  HealthServer,
  createHealthServer,
  type HealthCheck,
  type CheckFn,
  type StatusResponse,
} from './health.js'

// Heartbeat service
export {
  HeartbeatService,
  USER_TASKS_MARKER,
  type HeartbeatConfig,
  type HeartbeatHandler,
  type HeartbeatResult,
} from './heartbeat.js'

// PKCE OAuth + token storage
export {
  generatePKCE,
  generateState,
  buildAuthorizeUrl,
  exchangeCodeForTokens,
  refreshAccessToken,
  pollDeviceCode,
  loadStore,
  saveStore,
  getCredential,
  setCredential,
  deleteCredential,
  isExpired,
  needsRefresh,
  type OAuthProviderConfig,
  type PKCECodes,
  type AuthCredential,
  type DeviceCodeResponse,
} from './auth.js'

// AES-256-GCM credential encryption
export {
  encrypt,
  decrypt,
  resolveCredential,
  isAllowedSshKeyPath,
  type ResolverConfig,
} from './credential.js'

// Self-updater (GitHub releases + SHA256 verification)
export {
  fetchRelease,
  selectAsset,
  findChecksumAsset,
  downloadAndVerify,
  extractArchive,
  findBinary,
  applyUpdate,
  updateSelf,
  getReleasesUrl,
  getLatestReleaseUrl,
  getTagReleaseUrl,
  type Release,
  type ReleaseAsset,
  type UpdateResult,
} from './updater.js'
