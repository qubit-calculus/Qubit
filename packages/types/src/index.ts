export type PackageTier =
  | 'foundation'
  | 'execution'
  | 'state'
  | 'integration'
  | 'surface';

export interface RuntimeEnvelope<TPayload = unknown> {
  channel: string;
  sessionId: string;
  actorId: string;
  payload: TPayload;
}

export interface SourceTraceability {
  source: 'openclaw' | 'claude-code' | 'hermes-agent' | 'picoclaw';
  path: string;
  rationale: string;
}

export interface PackageBoundary {
  name: string;
  tier: PackageTier;
  owns: string[];
  forbids: string[];
}