export type SecurityDecision = 'allow' | 'deny' | 'ask';

export interface PermissionRequest {
  action: string;
  resource?: string;
  reason?: string;
}

export interface PermissionResult {
  decision: SecurityDecision;
  reason?: string;
}

export interface SecretRedactionRule {
  name: string;
  pattern: RegExp;
  replacement?: string;
}