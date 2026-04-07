/**
 * License module barrel export.
 * Exposes the DRM & Licensing system for CLI boot integration.
 */

export type {
  LicenseTier,
  LicenseStatus,
  LicenseToken,
  LicenseVerifyResult,
  LicenseCacheEntry,
  DegradationMode,
  LicenseConfig,
} from './types.js'

export { verifyLicenseToken, parseLicenseClaims, resetKeyCache } from './verifier.js'
export { LicenseCache } from './cache.js'
export { LicenseGate } from './gate.js'
export type { LicenseState, FetchLicenseFn } from './gate.js'
