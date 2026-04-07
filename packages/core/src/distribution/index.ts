/**
 * Distribution module barrel export.
 * OTA update checks + build metadata for the distribution pipeline.
 */

export {
  checkForUpdate,
  applyPendingUpdate,
  shouldSkipOta,
} from './ota-check.js'

export type { OtaConfig } from './ota-check.js'
export {
  verifySignedManifest,
  resetManifestKeyCache,
} from './manifest.js'
export type {
  UpdateManifest,
  SignedUpdateManifest,
  UpdateProduct,
  ManifestVerifyResult,
} from './manifest.js'
